-- which language each person on Server 376 picked (by = 'self' from #welcome, or 'setup' from the 25 Dec list)
create table if not exists public.lang_pick (
  gid text not null, discord_id text not null, lang text not null check (lang ~ '^[a-z]{2}$'),
  by text not null default 'self', at timestamptz not null default now(), primary key (gid, discord_id));
alter table public.lang_pick enable row level security;
alter table public.lang_pick add column if not exists hid text[] not null default '{}'; -- English channels we hid for this person
alter table public.lang_pick add column if not exists named text[] not null default '{}'; -- those of them where an admin had added the person by name (given back with the English one)
revoke all on public.lang_pick from anon, authenticated;
grant select, insert, update, delete on public.lang_pick to service_role;

-- Keeps language roles matched to normal roles (someone who loses R5/R4 loses the R5/R4 copies too).
-- Does nothing while the picker is off. 'repair' also finishes anyone whose switch was cut off half way.
select cron.schedule('lang376-sync', '*/10 * * * *', $$select private.lang_op('{"a":"sync","repair":true}')$$);

-- BabelBot's copies don't ping. While English is hidden, this repeats each ping under the copy. Its first run only notes where every chat is.
select cron.schedule('lang376-pings', '* * * * *', $$select private.lang_op('{"a":"pings"}')$$);

-- New people are tagged in the picker channel, so choosing a language is one of the first things they see. Its first run only notes the time.
select cron.schedule('lang376-greet', '* * * * *', $$select private.lang_op('{"a":"greet"}')$$);

-- Older messages on their way into the language channels (old.ts). Private chats: only the server itself can read these tables.
create table if not exists public.lang_old (mid text primary key, ch text not null, th text not null default '', thname text not null default '', at timestamptz not null,
  who text not null, re text not null default '', body text not null default '', pics text[] not null default '{}', skip text[] not null default '{}');
create table if not exists public.lang_old_tr (mid text not null, lang text not null, body text not null, by text not null default 'auto', at timestamptz not null default now(), primary key (mid, lang));
alter table public.lang_old_tr add column if not exists sent text; -- the post it went into
alter table public.lang_old_tr add column if not exists pick int[]; -- which of the message's pictures this language gets (empty = all)
alter table public.lang_old enable row level security;
alter table public.lang_old_tr enable row level security;
revoke all on public.lang_old, public.lang_old_tr from anon, authenticated;
grant select, insert, update, delete on public.lang_old, public.lang_old_tr to service_role;
