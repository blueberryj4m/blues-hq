-- Server 376: who is in which alliance (confirmed by their leaders or a mod) and who speaks for it. Only the server itself can read these.
create table if not exists public.hq_ally (
  gid text not null, tag text not null, rank int not null default 999, boss text, kvk boolean not null default false, blocked boolean not null default false, primary key (gid, tag));
create table if not exists public.hq_people (
  gid text not null, discord_id text not null, tag text not null default '', rank text not null default 'M' check (rank in ('M','R4','R5')), name text not null, ok boolean not null default false, lead boolean not null default false,
  ptag text, prank text check (prank in ('M','R4','R5')), card text, at timestamptz not null default now(), primary key (gid, discord_id));
alter table public.hq_ally enable row level security;
alter table public.hq_people enable row level security;
revoke all on public.hq_ally, public.hq_people from anon, authenticated;
grant select, insert, update, delete on public.hq_ally, public.hq_people to service_role;
-- Does nothing until the home page is switched on.
select cron.schedule('hq376-sync', '*/5 * * * *', $$select private.lang_op('{"a":"hqsync"}')$$);
