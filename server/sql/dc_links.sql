-- Blue's HQ: Discord accounts linked to member logins (the 🔑 Get my login button).
-- One row per Discord user per alliance. A leader (Blue or that alliance's Recruiter) turns 'pending' into 'ok'.
create table if not exists public.dc_links (
  discord_id text not null,
  srv text not null check (srv in ('376', '402')),
  username text,
  typed text,
  dname text,
  status text not null default 'pending' check (status in ('pending', 'ok', 'no')),
  at timestamptz not null default now(),
  by text,
  primary key (discord_id, srv)
);
create index if not exists dc_links_user on public.dc_links (srv, username) where status = 'ok';
alter table public.dc_links enable row level security;
revoke all on public.dc_links from public, anon, authenticated;
grant select, insert, update on public.dc_links to service_role;
