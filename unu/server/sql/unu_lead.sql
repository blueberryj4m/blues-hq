-- Unu HQ: the leaders' record helpers (caravan player list), same as Blue's private.lead_merge but on unu_docs.
-- Run only with the Supabase execute_sql tool from the daily update, never from the app. Reuses private.lead_merge_state.
create or replace function private.unu_lead_merge(p_rows jsonb, p_today text)
returns jsonb language plpgsql as $f$
declare d record; m jsonb; nr int;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) < 10 then raise exception 'only % tracker rows (tracker hiccup?): nothing changed', coalesce(jsonb_array_length(p_rows), 0); end if;
  if p_today !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'date must be YYYY-MM-DD'; end if;
  insert into public.unu_docs (srv, k, v, rev, updated_by) values ('376', 'lead', '{"players": [], "car": {"days": {}}, "eli": {"games": []}, "opt": {}}'::jsonb, 1, 'setup')
  on conflict (srv, k) do nothing;
  select v, rev into d from public.unu_docs where srv = '376' and k = 'lead' for update;
  m := private.lead_merge_state(d.v, p_rows, p_today, (extract(epoch from clock_timestamp()) * 1000)::bigint);
  nr := d.rev + 1;
  update public.unu_docs set v = m->'state', rev = nr, updated_by = 'refresh', updated_at = now() where srv = '376' and k = 'lead';
  insert into public.unu_doc_log (srv, k, v, by) values ('376', 'lead', m->'state', 'refresh');
  return (m->'report') || jsonb_build_object('srv', '376', 'rev', nr, 'players', jsonb_array_length(m->'state'->'players'));
end $f$;
revoke all on function private.unu_lead_merge(jsonb, text) from public, anon, authenticated;
