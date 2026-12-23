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
-- 23 Dec 2026 (Blue): Undead Siege waves. wave 20 = got through all 20 (reinf: with reinforcements or not), 1-19 = burned at that wave
alter table public.ev_fb add column if not exists wave smallint check (wave between 1 and 20);
alter table public.ev_fb add column if not exists reinf boolean;
-- 23 Dec 2026 (Blue): a member's battle report screenshot for an Undead Siege (public URL in the 'guides' bucket, battle/...)
alter table public.ev_fb add column if not exists shot text;
