-- The text of the 140 translated copies that were deleted in the Server 376 tidy-up (29 Dec 2026). Only the server itself can read it.
create table if not exists public.mv_bak (
  gid text not null, mid text primary key, ch text not null, th text, lang text not null, orig text not null, by text, at timestamptz, body text, files jsonb, more jsonb);
alter table public.mv_bak enable row level security;
revoke all on public.mv_bak from anon, authenticated;
grant select, insert, update, delete on public.mv_bak to service_role;
