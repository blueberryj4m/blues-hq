-- which language each person on Server 376 picked (by = 'self' from #welcome, or 'setup' from the 25 Dec list)
create table if not exists public.lang_pick (
  gid text not null, discord_id text not null, lang text not null check (lang ~ '^[a-z]{2}$'),
  by text not null default 'self', at timestamptz not null default now(), primary key (gid, discord_id));
alter table public.lang_pick enable row level security;
revoke all on public.lang_pick from anon, authenticated;
grant select, insert, update, delete on public.lang_pick to service_role;
