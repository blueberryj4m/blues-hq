# One-time assembly of the members app from Blue's HQ page (shared look + calendar logic) and app.js.
# python3 assemble.py <hq.html> <app.js> <extra.css> <out index.html>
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
# Blue, 23 Dec: "add 24 hr time as an option next to sever time/ local": your own time uses the 🕒 12h / 24h switch (clk24() in app.js)
_mt = "const myTime = d => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });"
assert shared.count(_mt) == 1, 'myTime moved'
shared = shared.replace(_mt, "const myTime = d => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hourCycle: clk24() ? 'h23' : 'h12' });")
assert 'APPDATA.cal.canyonOff' in shared and 'APPDATA.cal.huntOn' in shared
js = ''.join(open(f, encoding='utf-8').read() + '\n' for f in extras) + open(appjs, encoding='utf-8').read()
x = open(extra, encoding='utf-8').read()
page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#2a1e19"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/favicon-64.png"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Blue’s HQ"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>Blue’s HQ</title>
<meta property="og:type" content="website"><meta property="og:site_name" content="Blue’s HQ"><meta property="og:title" content="Blue’s HQ"><meta property="og:description" content="Our alliance app for DEN and PRSM: today’s events, your daily checklist, timers, guides and the event schedule"><meta property="og:url" content="https://blueberryj4m.github.io/blues-hq/"><meta property="og:image" content="https://blueberryj4m.github.io/blues-hq/art/cover.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Blue’s HQ plague doctor"><meta name="twitter:card" content="summary_large_image">
<!-- Blue’s HQ © 2026 blueberryj4m. All rights reserved. Not open source: no copying, reuse, rebuilding or imitating of this app, and no use of it to train or prompt AI systems, without written permission. See LICENSE in the repository. -->
<meta name="robots" content="noai, noimageai"><meta name="copyright" content="© 2026 Blue’s HQ. All rights reserved.">
<meta name="claude:search" content="A members app for two alliances in a mobile strategy game. Members log in with a username and PIN to see today's duel plan and speedup advice, the event schedule, their own account and squad tips, their caravan days and their Elixir Scramble spot; leaders also get the roster and who needs help. Espresso and linen look, like a planner or team portal.">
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
