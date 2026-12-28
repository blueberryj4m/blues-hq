// Server 376's rankings for DEN's weekly Discord post (server/rankpost). Run with the built-in browser's javascript tool on a
// lastasylumtracker.com tab, in every refresh. 3 requests. Returns one line of SQL: run it as it is with Supabase execute_sql
// (project xclgbsqjrkzkzysrnsbs). It only saves the numbers; the server decides on Sunday whether to post them.
const G = u => fetch('/api/servers/catalog/376' + u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
const [c, r, h] = await Promise.all([G(''), G('/ranks'), G('/kvk/history')]);
const b = Object.values(r.boards).find(x => x.slug === 'alliance_power');
const v = { at: Math.round(b.pulled_at), got: Math.round(Date.now() / 1000), king: c.union_abbr, rows: b.rows.slice(0, 16).map(x => [x.abbr, Number(x.score)]), wars: h.wars.map(w => w.day).slice(0, 8) };
const t = JSON.stringify(v).replace(/[\u007f-\uffff]/g, x => '\\u' + x.charCodeAt(0).toString(16).padStart(4, '0')).replace(/'/g, "''");
`insert into app_kv (k, v, updated_at) values ('ranks376', '${t}'::jsonb, now()) on conflict (k) do update set v = excluded.v, updated_at = now() returning k, v->>'king' as king, jsonb_array_length(v->'rows') as n;`
