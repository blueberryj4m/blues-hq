-- DEN's weekly server rankings (28 Dec 2026): calls the Edge Function "rankpost" (server/rankpost). Migration "rank_op_function".
create or replace function private.rank_op(b jsonb default '{}'::jsonb) returns bigint language sql security definer set search_path to '' as $f$
  select net.http_post(url := 'https://xclgbsqjrkzkzysrnsbs.supabase.co/functions/v1/rankpost',
    headers := jsonb_build_object('content-type','application/json','x-guidepost',(select v->>'secret' from public.app_kv where k = 'guidepost')),
    body := b, timeout_milliseconds := 60000) $f$;
revoke all on function private.rank_op(jsonb) from public, anon, authenticated;
-- hourly, Sunday to Wednesday UTC (server Sunday to Tuesday); the function posts once a week at most
-- select cron.schedule('den-rankings', '7 * * * 0-3', 'select private.rank_op()');   stop it: select cron.unschedule('den-rankings');
