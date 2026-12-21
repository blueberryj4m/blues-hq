-- Blue's HQ events: level and might per event run (leaders), and members' ratings and comments.
-- key = ch1|ch2|siege|hunt + '-' + server date, e.g. ch1-2026-12-21
create table if not exists public.ev_res (
  srv text not null check (srv in ('376', '402')),
  key text not null,
  lvl int,
  might text,
  note text,
  by text,
  at timestamptz not null default now(),
  primary key (srv, key)
);
create table if not exists public.ev_fb (
  srv text not null check (srv in ('376', '402')),
  key text not null,
  username text not null,
  rate text check (rate in ('easy', 'ok', 'hard')),
  comment text,
  at timestamptz not null default now(),
  primary key (srv, key, username)
);
alter table public.ev_res enable row level security;
alter table public.ev_fb enable row level security;
revoke all on public.ev_res, public.ev_fb from public, anon, authenticated;
grant select, insert, update on public.ev_res, public.ev_fb to service_role;
