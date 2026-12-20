-- Leaders' record helpers for the daily update and the full refresh (run with the Supabase execute_sql tool, never from the app).
-- Schema "private" is not served by the Data API, and nobody but the database owner may run these.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- carmerge.py's merge, in the database: new tracker member rows -> the players list (exact name keeps history, uid keeps renames,
-- new names added with on:false, missing -> gone (never deleted), returning -> back). Days, guards, no-shows, hand-set players untouched.
create or replace function private.lead_merge_state(st jsonb, rows jsonb, today text, now_ms bigint)
returns jsonb language plpgsql as $f$
declare
  ps jsonb := coalesce(st->'players', '[]'::jsonb);
  objs jsonb[] := '{}'; ids text[] := '{}'; matched boolean[] := '{}';
  by_uid jsonb := '{}'; by_name jsonb := '{}'; seen jsonb := '{}';
  r jsonb; u jsonb; nm text; rk text; idx int; q jsonb; i int; nid text; nn int;
  rep_up int := 0; rep_new jsonb := '[]'; rep_ren jsonb := '[]'; rep_left jsonb := '[]'; rep_back jsonb := '[]';
  outp jsonb;
begin
  for i in 0 .. jsonb_array_length(ps) - 1 loop
    objs := array_append(objs, ps->i); ids := array_append(ids, ps->i->>'id'); matched := array_append(matched, false);
    if coalesce(ps->i->'uid', 'null') not in ('null', '0', '""', 'false') then by_uid := by_uid || jsonb_build_object(ps->i->>'uid', i + 1); end if;
    by_name := by_name || jsonb_build_object(coalesce(ps->i->>'name', ''), i + 1);
  end loop;
  for r in select e.value from jsonb_array_elements(rows) with ordinality e(value, o) order by e.o loop
    u := r->0;
    nm := regexp_replace(normalize(coalesce(r->>1, ''), NFC), '^\s+|\s+$', '', 'g');
    if nm = '' or seen ? nm then continue; end if;
    seen := seen || jsonb_build_object(nm, true);
    idx := null;
    if u is not null and jsonb_typeof(u) <> 'null' and by_uid ? (u #>> '{}') then idx := (by_uid->>(u #>> '{}'))::int; end if;
    if idx is null and by_name ? nm then
      i := (by_name->>nm)::int; q := objs[i];
      if (coalesce(q->'uid', 'null') in ('null', '0', '""', 'false') or q->'uid' = u) and not matched[i] then idx := i; end if;
    end if;
    if idx is null then
      loop nid := 'p' || lpad(to_hex(floor(random() * 1048575)::int), 5, '0'); exit when not (nid = any(ids)); end loop;
      ids := array_append(ids, nid);
      objs := array_append(objs, jsonb_build_object('id', nid, 'name', nm, 'rank', '', 'pw', null, 'sq', null, 'act', null, 'on', false, 'gone', false));
      matched := array_append(matched, false);
      idx := array_length(objs, 1);
      rep_new := rep_new || to_jsonb(nm);
    else
      q := objs[idx];
      if coalesce(q->>'name', '') <> nm then rep_ren := rep_ren || to_jsonb(coalesce(q->>'name', '') || ' → ' || nm); q := q || jsonb_build_object('name', nm); end if;
      if coalesce(q->'gone' = 'true'::jsonb, false) then rep_back := rep_back || to_jsonb(nm); end if;
      rep_up := rep_up + 1;
      objs[idx] := q;
    end if;
    q := objs[idx];
    rk := substring(upper(regexp_replace(normalize(coalesce(r->>2, ''), NFC), '^\s+|\s+$', '', 'g')) from '^R\d(?!\d)');
    q := q || jsonb_build_object('rank', coalesce(rk, ''), 'pw', r->3, 'sq', r->5, 'act', r->4);
    if coalesce(q->'gone' = 'true'::jsonb, false) then q := q || '{"man": false}'::jsonb; end if;
    q := q || jsonb_build_object('gone', false, 'uid', u);
    objs[idx] := q; matched[idx] := true;
  end loop;
  nn := coalesce(array_length(objs, 1), 0);
  for i in 1 .. nn loop
    if not coalesce(objs[i]->'gone' = 'true'::jsonb, false) and not matched[i] then
      objs[i] := objs[i] || '{"gone": true}'::jsonb; rep_left := rep_left || to_jsonb(objs[i]->>'name');
    end if;
  end loop;
  select coalesce(jsonb_agg(t.o order by t.n), '[]') into outp from unnest(objs) with ordinality t(o, n);
  return jsonb_build_object('state', st || jsonb_build_object('players', outp, 'noAct', false, 'listAt', today, 'updated', now_ms),
    'report', jsonb_build_object('updated', rep_up, 'new', rep_new, 'renamed', rep_ren, 'left', rep_left, 'back', rep_back));
end $f$;

-- full refresh: merge one alliance's tracker rows into its leaders' record and save it (locks the row; leaders saving meanwhile get "reload")
create or replace function private.lead_merge(p_srv text, p_rows jsonb, p_today text)
returns jsonb language plpgsql as $f$
declare d record; m jsonb; nr int;
begin
  if p_srv not in ('376', '402') then raise exception 'unknown alliance %', p_srv; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) < 40 then raise exception 'only % tracker rows (tracker hiccup?): nothing changed', coalesce(jsonb_array_length(p_rows), 0); end if;
  if p_today !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'date must be YYYY-MM-DD'; end if;
  select v, rev into d from public.docs where srv = p_srv and k = 'lead' for update;
  if not found then raise exception 'no leaders record for %', p_srv; end if;
  m := private.lead_merge_state(d.v, p_rows, p_today, (extract(epoch from clock_timestamp()) * 1000)::bigint);
  nr := d.rev + 1;
  update public.docs set v = m->'state', rev = nr, updated_by = 'refresh', updated_at = now() where srv = p_srv and k = 'lead';
  insert into public.doc_log (srv, k, v, by) values (p_srv, 'lead', m->'state', 'refresh');
  return (m->'report') || jsonb_build_object('srv', p_srv, 'rev', nr, 'players', jsonb_array_length(m->'state'->'players'));
end $f$;

-- daily update: just what the build needs from each leaders' record (players' names and ids, caravan days around now, recent Elixir games),
-- as text plus its md5, so the copy written to a file can be checked
create or replace function private.lead_build()
returns table(srv text, rev int, s text, h text) language sql stable as $f$
  with t as (select ((now() at time zone 'utc') - interval '2 hours')::date as d),
  x as (
    select dd.srv, dd.rev, jsonb_build_object(
      'players', coalesce((select jsonb_agg(jsonb_build_object('id', p->'id', 'name', p->'name', 'uid', p->'uid', 'gone', p->'gone', 'on', p->'on') order by e.o)
                           from jsonb_array_elements(dd.v->'players') with ordinality e(p, o)), '[]'),
      'car', jsonb_build_object('days', coalesce((select jsonb_object_agg(kv.k, kv.val) from jsonb_each(dd.v->'car'->'days') kv(k, val), t
                                                  where kv.k >= (t.d - 14)::text and kv.k <= (t.d + 21)::text), '{}')),
      'eli', jsonb_build_object('games', coalesce((select jsonb_agg(g.g order by g.o) from jsonb_array_elements(dd.v->'eli'->'games') with ordinality g(g, o), t
                                                   where g.g->>'date' >= (t.d - 21)::text), '[]')),
      'listAt', dd.v->'listAt', 'updated', dd.v->'updated')::text as s
    from public.docs dd where dd.k = 'lead')
  select x.srv, x.rev, x.s, md5(x.s) from x order by x.srv;
$f$;

revoke all on function private.lead_merge_state(jsonb, jsonb, text, bigint) from public, anon, authenticated;
revoke all on function private.lead_merge(text, jsonb, text) from public, anon, authenticated;
revoke all on function private.lead_build() from public, anon, authenticated;
