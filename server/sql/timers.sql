-- Members' own timers (Covert Ops, ministers ...). Each member sees only their own; the tick pings their phone at ping_at.
-- Only the Edge Function (service_role) reads and writes.
create table if not exists public.timers (
  id bigint generated always as identity primary key,
  username text not null,
  srv text not null,
  kind text not null,
  label text not null,
  ends_at timestamptz not null,
  ping_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.timers enable row level security;
revoke all on public.timers from anon, authenticated;
grant select, insert, update, delete on public.timers to service_role;
create index if not exists timers_user on public.timers (username, ends_at);
create index if not exists timers_ping on public.timers (ping_at) where ping_at is not null;
