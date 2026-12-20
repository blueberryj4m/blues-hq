-- Blue's old Claude HQ page runs inside Blue's HQ; its documents live here by path (posts/402, checks/402-2026-12-21, server/data ...).
-- Only the Edge Function (service_role) reads and writes; rules are in index.ts hqCan().
create table if not exists public.hq_docs (
  path text primary key,
  v jsonb,
  rev int not null default 1,
  updated_by text,
  updated_at timestamptz not null default now()
);
create table if not exists public.hq_log (
  id bigint generated always as identity primary key,
  path text not null,
  v jsonb,
  by text,
  at timestamptz not null default now()
);
alter table public.hq_docs enable row level security;
alter table public.hq_log enable row level security;
revoke all on public.hq_docs, public.hq_log from anon, authenticated;
grant select, insert, update, delete on public.hq_docs, public.hq_log to service_role;
create index if not exists hq_log_at on public.hq_log (at);
