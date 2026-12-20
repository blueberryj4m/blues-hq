-- 21 Dec 2026: gift codes (members mark worked / didn't work), recap + official posts, language / reward / rank mailbox kinds
alter table public.posts drop constraint posts_kind_check;
alter table public.posts add constraint posts_kind_check check (kind = any (array['blue','leader','auto','news','rogue','recap','official']));
alter table public.sendbox drop constraint sendbox_kind_check;
alter table public.sendbox add constraint sendbox_kind_check check (kind = any (array['idea','help','safehouse','guide','lang','reward','rank']));
create table if not exists public.code_marks (
  code text not null,
  username text not null,
  mark text not null check (mark in ('ok','bad')),
  at timestamptz not null default now(),
  primary key (code, username)
);
alter table public.code_marks enable row level security;
revoke all on public.code_marks from anon, authenticated;
grant select, insert, update, delete on public.code_marks to service_role;
