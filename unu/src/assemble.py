# Assembly of Unu HQ from the shared HQ page (look + calendar logic) and app.js.
# python3 assemble.py <hq.html> <app.js> <extra.css> <out index.html> u0.js p1.js … p7.js u1.js
# The name, colours and logo shown here are only the first paint: the R5's Settings (op 'look') replace them at run time.
import sys, re
hq, appjs, extra, out = sys.argv[1:5]
extras = sys.argv[5:]  # p1.js, p2.js ... loaded before app.js
h = open(hq, encoding='utf-8').read()
css = re.search(r'<style>(.*?)</style>', h, re.S).group(1)
css = css.replace("/* VOICE: Blue's own game cockpit: calm, editorial, never naggy", "/* VOICE: the alliance's own game companion: calm, editorial, never naggy")
a = h.index("const $ = s => document.querySelector(s);")
b = h.index("const pickTxt = (cfg, k) =>")
b = h.index('\n', b) + 1
shared = h[a:b]
# Blue's daily task list, roundsTxt and the duel-day prep/jobs helpers (checklist + prep for tomorrow)
t0 = h.index("const TASKS = ["); t1 = h.index("\n];", t0) + 3
r0 = h.index("const roundsTxt = "); r1 = h.index('\n', r0) + 1
p0 = h.index("const PREP = {"); p1 = h.index("return j; };", p0) + len("return j; };")
shared += '\n' + h[t0:t1] + '\n' + h[r0:r1] + h[p0:p1] + '\n'
# drop Blue's daily-list leftovers that sit between events() and pickH (none expected) and her account ids
shared = re.sub(r", uid: '\d+' \}", " }", shared)
shared = shared.replace("const CANYON_OFF = window.__CANYON_OFF || {", "const CANYON_OFF = (window.APPDATA && APPDATA.cal && APPDATA.cal.canyonOff) || window.__CANYON_OFF || {")
shared = shared.replace("const HUNT_ON = {", "const HUNT_ON = (window.APPDATA && APPDATA.cal && APPDATA.cal.huntOn) || {")
assert 'APPDATA.cal.canyonOff' in shared and 'APPDATA.cal.huntOn' in shared
# UnU's copy: only server 376 in UnU's name (u0.js sets the R5's names and colours at run time); no links to Blue's own pages or accounts
import re as _re
shared, n = _re.subn(r"\n  '376': \{ al: 'DEN', name: 'DEN OF ROGUES',(.*?), page: '[^']*'(?:, uid: '\d*')? \},\n  '402': \{[^\n]*\}\n", lambda m: "\n  '376': { al: 'UnU', name: 'UnU'," + m.group(1) + ", page: '', uid: '' }\n", shared)
assert n == 1, 'SRV block changed in hq.html: check assemble.py'
shared = shared.replace("// ---------- events (from Blue's PRSM and DEN schedule) ----------", "// ---------- events (server 376 schedule) ----------")
# Blue, 21 Dec: UnU doesn't get Blue's event timetable. Its R5 adds UnU's own events in Settings (u0.js unuEvents), so the
# day's events, Cheese Thief days and the Undead Siege job all come from that list.
shared, n = _re.subn(r"\nfunction events\(cfg, k\) \{\n.*?\n\}\n", "\nfunction events(cfg, k) { return { ...unuEvents(k), wt: weekType(cfg, k) }; }\n", shared, count=1, flags=_re.S)
assert n == 1, 'events() changed in hq.html: check assemble.py'
_a = "const cheeseDay = (cfg, k) => Math.round((kd(k) - kd(cfg.cheese0)) / 864e5) % 2 === 0;"
assert shared.count(_a) == 1, 'cheeseDay changed in hq.html: check assemble.py'
shared = shared.replace(_a, "const cheeseDay = (cfg, k) => { const e = unuEvents(k); return e.rows.concat(e.tags).some(r => /cheese/i.test(r.n)); };")
shared, n = _re.subn(r"\['timed', 'undead', 'Set Undead Siege', c => [^\n]*?\],\n", "['timed', 'undead', 'Set Undead Siege', c => c.ev.rows.some(r => /undead/i.test(r.n)), c => c.ev.rows.filter(r => /undead/i.test(r.n)).map(r => tx(c.k, r.h)).join(' · ')],\n", shared, count=1)
assert n == 1, 'Undead Siege job changed in hq.html: check assemble.py'
shared = _re.sub(r"Dates Blue has confirmed go in HUNT_ON \([^)]*\)", "Confirmed dates go in HUNT_ON (leaders set them in the app)", shared)
css = css.replace("DEN burgundy / PRSM sage green as the server accents", "the R5's accent colour")
js = ''.join(open(f, encoding='utf-8').read() + '\n' for f in extras) + open(appjs, encoding='utf-8').read()
x = open(extra, encoding='utf-8').read()
page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#2a1e19" id="mtheme"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/favicon-64.png" id="mfav"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="UnU HQ" id="mapt"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>UnU HQ</title>
<meta name="claude:search" content="A members app for one alliance in a mobile strategy game. Members log in with a username and PIN to see today's duel plan, the event schedule, their own account, their caravan days and their Elixir Scramble spot; leaders also get the roster, and the alliance's R5 sets the name, colours, logo and logins. Clean planner look in the colours the R5 picks.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Jost:wght@400;500;600&display=swap" rel="stylesheet">
<style>{css}{x}</style></head>
<body>
<div class="top" id="hdr"></div>
<main id="main"><section class="card"><p class="muted">Loading…</p></section></main>
<nav class="bnav" id="nav" aria-label="Sections"></nav>
<div id="ov"></div>
<script src="data.js"></script>
<script>
'use strict';
{{
{shared}
{js}
}}
</script>
</body></html>
'''
open(out, 'w', encoding='utf-8').write(page)
print(len(page))
