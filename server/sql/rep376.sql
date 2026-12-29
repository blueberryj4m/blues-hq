-- Server 376's reports and blacklist (server/discord/rep.ts). Only the server itself can read these.
create table if not exists public.rep_case (
  id bigint generated always as identity primary key, gid text not null, kind text not null check (kind in ('sanc','cara','cov')), by_id text not null, by_name text not null, by_tag text not null default '', lang text not null default 'en',
  hit text not null, who text not null, who_tag text not null, who_uid text, note text not null default '', pics int not null default 0, at timestamptz not null default now(),
  card text, thread text, thr jsonb not null default '{}', dm jsonb not null default '{}', told timestamptz, answered timestamptz, answered_by text, sorted timestamptz, sorted_by text);
create table if not exists public.rep_gen (
  id bigint generated always as identity primary key, gid text not null, by_id text not null, by_name text not null, who text not null, who_tag text not null default '', what text not null, when_txt text not null default '',
  pics int not null default 0, at timestamptz not null default now(), card text, sorted timestamptz, sorted_by text);
create table if not exists public.rep_black (
  id bigint generated always as identity primary key, gid text not null, uid text, name text not null, tag text not null default '', why text not null default '', old text[] not null default '{}', draft boolean not null default true,
  by_name text not null default '', at timestamptz not null default now(), off_at timestamptz, off_by text);
-- every player on the server, from the tracker: so a blacklisted player is picked from a list and followed by their number when the name changes
create table if not exists public.rep_city (gid text not null, uid text not null, name text not null, k text not null, tag text not null default '', might bigint not null default 0, sanct int not null default 0, seen timestamptz not null default now(), primary key (gid, uid));
create index if not exists rep_city_k on public.rep_city (gid, k);
alter table public.rep_case enable row level security; alter table public.rep_gen enable row level security; alter table public.rep_black enable row level security; alter table public.rep_city enable row level security;
revoke all on public.rep_case, public.rep_gen, public.rep_black, public.rep_city from anon, authenticated;
grant select, insert, update on public.rep_case, public.rep_gen, public.rep_black, public.rep_city to service_role;
-- Do nothing until the report bot is switched on. The week ends with the server's Sunday (Monday 02:00 UTC).
select cron.schedule('rep376-due', '* * * * *', $$select private.lang_op('{"a":"repdue"}')$$);
select cron.schedule('rep376-week', '10 2 * * 1', $$select private.lang_op('{"a":"repweek"}')$$);
