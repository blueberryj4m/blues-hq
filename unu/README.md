# UnU HQ

A copy of Blue's HQ for UnU (server 376), Blue's closest allies. Own link, logins and data, kept apart from DEN and PRSM.
Lives at https://blueberryj4m.github.io/blues-hq/unu/ (the `unu/` folder of the `site` branch).

UnU's R5 runs it: names, colours, logo, rank names, features, rules, logins, roles and join requests are all in the app
(Leaders → ⚙️ Settings, 🔑 Logins). None of that needs Claude. Anything Settings can't do goes on the R5's 🌟 Wishlist, which
reaches Blue (her `maker` login sees only the wishlist).

## Folders
- `src/`: the app. `u0.js` (the R5's look, applied before anything draws), `p1.js`…`p7.js` (forked from Blue's HQ), `u1.js`
  (Settings, Logins, login requests, Wishlist, the app's own player/leader/R5 guides, External guides), `app.js`, `extra.css`, `i18n.tsv`.
- `site/`: files served next to `index.html`: service worker (only touches `unu-hq*` caches: Blue's HQ is on the same site),
  manifest, icons (`icons/mkicon.py`), `i18n.js`, `lead.js` (the leaders' Caravan/Elixir tools, made by `build/unulead.py`),
  `xguides.json` (External guides, copied from the shared `/mnt/project-files/guides/external-guides.json`).
  The Blue's Clues pictures and the screenshot reader are Blue's HQ's own copies one folder up (`../guides/`, `../ocr/`).
- `server/`: the Supabase Edge Function `unu-api` (`index.ts`) and its tables (`sql/`, all `unu_*`, RLS-locked; bucket `unu-guides`).
- `build/`: the daily data build (`build.mjs`, `daily.py`, `pull.js`, `export.sql`) and `unulead.py`.
- `t/`: `live.mjs` runs the real server code on a stand-in database (`fake-sb.mjs`, `fake-push.mjs`) with the app in Chromium
  at 320, iPhone SE and Pixel 7 sizes. Test logins get random PINs at run time.

## Build the page
```
python3 unu/src/assemble.py <Blue's HQ hq.html> unu/src/app.js unu/src/extra.css <out>/index.html \
  unu/src/u0.js unu/src/p1.js unu/src/p2.js unu/src/p3.js unu/src/p4.js unu/src/p5.js unu/src/p6.js unu/src/p7.js unu/src/u1.js
cp -r unu/site/. <out>/
python3 unu/build/unulead.py site/lead.js unu/site/lead.js   # only when Blue's leaders' tools change
```
Test: `ESBUILD=<path to esbuild> node unu/t/live.mjs <out> <build out dir> <master.key> <shots dir>`.

## Server
- Deploy `server/index.ts` as Edge Function `unu-api`, verify_jwt off. Tables: `server/sql/unu_tables.sql`, `unu_lead.sql`.
- Master secret in `unu_app_kv` 'master' (and `/mnt/project-files/alliance-app/unu/private/master.key` for the build). Never in a migration.
- pg_cron: `unu-hq-tick` every 5 min and `unu-hq-timers` every minute call `unu-api` op tick (secret in `unu_app_kv` 'tick_secret').
- Logins: the build adds a login for each new player on the tracker and switches off players who leave (`gone_by` 'build').
  It never changes a role or a PIN, and never brings back a login a leader removed.

## Daily update (part of Blue's HQ daily update, after her own steps)
1. Tracker: in the built-in browser open `https://lastasylumtracker.com/alliance/67159381` (UnU), wait ~15 s, then run `build/pull.js`.
   Write `window.__unu` to `<dir>/ls.jsonstr` and decode it to `<dir>/lists.json` (same way as Blue's `lists.json`).
2. Supabase `execute_sql`: `build/export.sql` → `<dir>/members.json` (and look.json / opp.json from the second query).
3. `python3 -I /mnt/project-files/alliance-app/unu/build/daily.py <dir> <sha from pull.js>`. A STOP line means nothing changed.
4. Run `private/members-pending.sql` with `execute_sql`; only if it worked, `daily.py --synced`.
   Caravan player list (light, no squad pulls): daily.py writes `<dir>/car-merge.sql` (rows `[uid, name, rank, might, activity, null]`
   and the server date); run it with `execute_sql`. It refuses fewer than 10 rows and returns {updated, new, renamed, left, back, n}.
5. In the site clone (Blue's step 6b), copy `unu/site-dist/{data.js,ver.json,xguides.json}` into `unu/` before the one fresh commit.
6. In the breakdown for Blue: new UnU logins (the R5 DMs them from 🔑 Logins), leavers, and new wishes from the R5.
