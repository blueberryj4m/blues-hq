-- Blue's HQ, 24 Dec 2026 (Blue: "gimme the option to say another leader finished a task, or that the leader allocated did").
-- A leader can mark a job done for someone else: the duty row is that leader's (their credit), set_by is who ticked it.
alter table public.duty add column if not exists set_by text;
