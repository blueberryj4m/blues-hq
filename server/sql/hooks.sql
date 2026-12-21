-- Discord webhooks for Blue's HQ (migration "discord_hooks", 21 Dec 2026)
create table if not exists public.hooks (
  srv text not null,
  k text not null check (k in ('ann','upd','news')), -- 'news' added 21 Dec (migration hooks_news_channel)
  url text not null,
  topics text[] not null default '{}',
  last bigint not null default 0,
  err text,
  posted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (srv, k)
);
alter table public.hooks enable row level security;
revoke all on public.hooks from anon, authenticated;
grant all on public.hooks to service_role;
-- app_kv 'dc_on' = '1' turns posting on (Blue taps Start posting in the app). Missing or '0' = paused.
