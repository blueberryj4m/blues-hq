# Blue’s HQ

The alliance app for DEN (376) and PRSM (402): notices, today’s plan, events, caravan, Elixir and each member’s own account, behind a username + PIN login. Installable as a Home Screen app, with phone notifications.

## Layout
- `src/`: the app’s code (`app.js`, `p1.js`, `p2.js` for the online parts: login, notices, mailbox, picks, notifications, roles, leaders’ tools, and `p3.js` for the leaders’ duty board and the Guides tab, `p4.js` for Alliance tech and Stats, `p5.js` for My timers and the screenshot reader, `p6.js` for languages, `p7.js` for the leaders’ Caravan and Elixir pages, `p8.js` for event sign-ups, the Goddess’s schedule changes, role powers, time off, recaps and the ROGUE banner, `p9.js` for gift codes, official game news, language and rank requests and Discord polls, `p10.js` for the posting schedule planner, the leaders’ job board, the reset preview and the Undead Siege walls check, `p11.js` for the how-to pages behind the ? button), styles (`extra.css`) and `assemble.py`, which builds `index.html` from the shared HQ look and timing code plus these files.
- `site/`: static files served next to `index.html`: service worker, manifest, icons, art, the Blue’s Clues guide images (`guides/`), the leaders’ Caravan and Elixir tools (`lead.js`, made by `build/leadmods.py` from `lead-<srv>.html`; `p7.js` runs them inside the Leaders tab, with the optimizer as Elixir’s Team builder) and Posts (`hq.html`, from `build/hqpage.py`), and the on-phone screenshot reader (`ocr/`, Tesseract.js, loaded only when someone reads a screenshot).
- `build/`: the daily data build. `build.mjs` makes the sealed `data.js` (it only opens with keys the server gives a logged-in member); `daily.py` wraps it with safety checks; `pull.js` reads the tracker’s member lists and `kvk.js` who it saw at Saturday’s KvK battle.
- `server/api/`: the server (a Supabase Edge Function) for logins, posts, the mailbox, picks, roles, members’ timers and notifications. `server/sql/` holds the table set-ups. Its data tables are locked so only this function can read them.
- `t/`: Playwright checks at phone sizes (`test.mjs`, `live.mjs` against a stand-in server) and the Home Screen app checks (`pwa.mjs`).

- `howto/`: the how-to pages (the ? button and the thread in each Discord's Notices), and the leaders' ones (`lead-pages.mjs`: behind ? for leaders only, and a thread in each Discord's R4 guides; `node howto/shoot.mjs both '' lead` takes their pictures). `pages.mjs` holds the words and what each arrow points at, `demo.mjs` builds a made-up app with invented players, `shoot.mjs` takes the pictures into `site/howto/` and `text.mjs` writes `site/howto/pages.json` (or prints the Discord messages). After an app change that members can see: `node howto/shoot.mjs && node howto/text.mjs`.
- `demo/`: a demo to send to leaders outside the alliance. `node demo/make.mjs <out folder>` builds the real app with `howto/demo.mjs`'s invented players (alliance renamed DEMO, always the same Wednesday) and runs the stand-in server from `t/live.mjs` inside the visitor's browser, so it needs no login and never talks to Supabase. `demo.js` holds the welcome, the 12-step tour and the Member | Leader switch. It strips the code's comments, the tip card and links to real pages, and only the guides in `FULL` open in full.

## Branches
- `main`: source.
- `site`: what GitHub Pages serves (`index.html`, `data.js` and `site/` files). Rebuilt on each daily update, history not kept.

Logins and PINs are never stored in this repository.
- Languages (English, Русский, Español, 日本語): the words live in `src/i18n.tsv` (English key, then ru, es, ja). Run `python3 build/i18n.py` after editing it to make `site/i18n.js`, which the app loads only for members who pick another language. Game names (Alliance Duel, Raven, event names) stay in English on purpose.
