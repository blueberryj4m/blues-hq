-- UnU HQ daily build input: the logins (no PINs). Run with Supabase execute_sql and Write the json value to <dir>/members.json.
select coalesce(jsonb_agg(jsonb_build_object('u', username, 'login', login_name, 'name', name, 'role', role, 'active', active, 'uids', uids, 'rank', rank, 'gone_by', gone_by) order by username), '[]'::jsonb) as json from public.unu_members;
-- and the R5's settings + leaders' week settings (Write each v to look.json / opp.json; skip if null):
-- select (select v from public.unu_docs where srv = 'all' and k = 'look') as look, (select v from public.unu_docs where srv = '376' and k = 'opp') as opp;
