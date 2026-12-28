-- Blue, 28 Dec 2026: quiet hours for the automatic double dip pings, per phone: { "f": from hour, "t": to hour, "tz": the phone's time zone }
alter table public.push_subs add column if not exists quiet jsonb;
