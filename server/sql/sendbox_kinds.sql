-- 28 Dec: the Guides tab's "Ask for a guide" and "Share a tip" (Blue: "have an option where people can ask for guides and another where
-- people can submit tips and advice") go to the mailbox as their own kinds, greq and tip. Applied as migration sendbox_kinds_greq_tip.
alter table public.sendbox drop constraint sendbox_kind_check;
alter table public.sendbox add constraint sendbox_kind_check check (kind = any (array['idea','help','safehouse','guide','lang','reward','rank','greq','tip']::text[]));
