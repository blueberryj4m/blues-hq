# Unu HQ's copy of the leaders' Caravan, Elixir and team builder tools.
# python3 unu/build/unulead.py site/lead.js unu/site/lead.js
# Takes Blue's HQ's site/lead.js (made by build/leadmods.py) and swaps her alliances' fixed settings for Unu's live ones:
# the R5's Settings (name, greeting, caravan pick time, Cheese Thief day, logo) come from window.UNU_LEADCFG (src/u0.js).
# Blue's mascot and "Blue's Clues" badge come off the share pictures; the R5's logo and app name go on instead.
import re, sys
src, out = sys.argv[1:3]
s = open(src, encoding='utf-8').read()
def sub(pat, rep, n=1, flags=0):
    global s
    s2, k = re.subn(pat, rep, s, flags=flags)
    if k != n: sys.exit(f'STOP: expected {n} match(es) for {pat!r}, found {k}. lead.js changed: check this script.')
    s = s2
sub(r"^// Made by build/leadmods\.py.*\n// The leaders' Caravan.*\n", "// Unu HQ's copy of the leaders' tools, made by unu/build/unulead.py from Blue's HQ's site/lead.js. Do not edit here.\n", flags=re.M)
sub(r'const BLUE_MINI = "data:image/webp;base64,[A-Za-z0-9+/=]+";', 'const BLUE_MINI = "";')
sub(r'const CFGS = \{.*?\}\};\n', "const CFGS = { get '376'() { return window.UNU_LEADCFG(); } };\n", flags=re.S)
sub(r"K = CFG\.al\.toLowerCase\(\);", "K = 'unu-' + CFG.srv;")
sub(r"try \{ const m = await imgOf\(BLUE_MINI\);", "if (CFG.logo) try { const m = await imgOf(CFG.logo);", n=2)
sub(r'x\.fillText\("Blue\'s Clues", 98, 68\);', "x.fillText(CFG.brand, CFG.logo ? 98 : 36, 68);", n=2)
for bad in ('Rogues', 'Prismlings', '"DEN"', '"PRSM"', "Blue's Clues"):
    if bad in s: sys.exit(f'STOP: {bad} still in the Unu copy')
open(out, 'w', encoding='utf-8').write(s)
print(len(s))
