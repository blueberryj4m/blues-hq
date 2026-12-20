# Makes site/lead.js: the leaders' Caravan, Elixir and Elixir team builder, built into Blue's HQ (no separate page).
# python3 build/leadmods.py site/lead-376.html site/lead-402.html site/lead.js
# Takes the three tools (mountCar, mountEli, mountOpt) and their styles out of the two alliances' leadership pages.
# The tools' code is the same for both alliances (402's copy also knows a pick window, e.g. 17:45–18:00), so it is kept once
# and each alliance's settings (CFG) are passed in. Styles are kept only where they are scoped to the tools (#car, #eli, #opt);
# where PRSM's colours differ from DEN's, PRSM's rule is added under #ltool.s402.
import json, re, sys

def parts(path):
    s = open(path, encoding='utf-8').read()
    o = '<script type="text/plain" id="app">'
    i = s.index(o); j = s.index('</script>', i); app = s[i + len(o):j]
    a = app.index('function mountCar(ctx) {'); b = app.index('// ---------- one record per server')
    h = app.index('const $ = (s, r = document)')  # the small helpers the tools use (dates, storage, escaping)
    m = re.search(r'const CFG = (\{.*?\}), P = CFG\.pal, K = CFG\.al\.toLowerCase\(\);\n', app)
    mini = re.search(r'const BLUE_MINI = "(data:[^"]+)";', app)
    ci = s.index('<style id="css">'); cj = s.index('</style>', ci)
    if not (m and mini): sys.exit(f'STOP: {path}: settings or picture not found')
    return app[h:a] + app[a:b], json.loads(m.group(1)), mini.group(1), s[ci + 16:cj]

def rules(css):
    """Top-level rules as (prelude, body) in order; @media bodies are split again by the caller."""
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0: break
        pre = css[i:j].strip(); depth = 1; k = j + 1
        while k < n and depth:
            if css[k] == '{': depth += 1
            elif css[k] == '}': depth -= 1
            k += 1
        out.append((pre, css[j + 1:k - 1])); i = k
    return out

TOOL = re.compile(r'^(#car|#eli|#opt)\b')
GEN = {'.note', '.th', 'h1', 'h2', 'h3', '*'}  # page-wide rules the tools lean on, kept inside #ltool
def sel(x, s402):
    box = '#ltool.s402' if s402 else '#ltool'
    if TOOL.match(x): return ('#ltool.s402 ' if s402 else '') + x
    if x == ':root': return box  # colours (PRSM's accent differs)
    if x in GEN: return box + ' ' + x
    return None
def scoped(pre, body, s402=False):
    if pre.startswith('@keyframes'): return f'{pre}{{{body}}}'
    if pre.startswith('@media') or pre.startswith('@supports'):
        inner = ''.join(scoped(p, b, s402) for p, b in rules(body))
        return f'{pre}{{{inner}}}' if inner else ''
    if pre.startswith('@'): return ''
    keep = [k for k in (sel(x.strip(), s402) for x in pre.split(',')) if k]
    body = body.replace('color-scheme:light;', '')
    return f'{",".join(keep)}{{{body}}}' if keep else ''

m1, c1, mini1, css1 = parts(sys.argv[1]); m2, c2, mini2, css2 = parts(sys.argv[2])
if c1.get('srv') != '376' or c2.get('srv') != '402': sys.exit('STOP: give the DEN page first, then PRSM')
strip = lambda m: re.sub(r'data:image/[a-z]+;base64,[A-Za-z0-9+/=]+', '', m)
if 'PICKW' not in m2: sys.exit('STOP: PRSM tool code is not the newer copy')
# Inside Blue's HQ there's no Claude to read screenshots (leaders paste or type names), and the optimizer is Elixir's team builder
PATCH = [
    ("Add screenshots of who's online (the alliance member list). Claude reads the names and matches them to your players.",
     "Paste who's online (names from the alliance member list) and they're matched to your players."),
    ("${IMG ? '' : ' (screenshots need Claude, which this view can’t reach)'}", ""),
    ('<h2 class="th">🧮 Elixir optimizer</h2>', '<h2 class="th">✨ Team builder</h2>'),
    ('aria-label="Optimizer sections"', 'aria-label="Team builder sections"'),
]
for a, b in PATCH:
    if m2.count(a) != 1: sys.exit(f'STOP: tool text changed, check PATCH: {a[:50]}')
    m2 = m2.replace(a, b)
r1, r2 = rules(css1), rules(css2)
css = ''.join(scoped(p, b) for p, b in r1)
if len(r1) == len(r2):
    css += ''.join(scoped(p2, b2, True) for (p1, b1), (p2, b2) in zip(r1, r2) if (p1, b1) != (p2, b2))
else: sys.exit('STOP: the two pages\' styles no longer line up')
js = f'''// Made by build/leadmods.py from the leadership pages (site/lead-376.html, site/lead-402.html). Do not edit here.
// The leaders' Caravan, Elixir and Elixir team builder, run inside Blue's HQ (src/p7.js mounts them).
window.BHQ_LEAD = (() => {{
const BLUE_MINI = {json.dumps(mini1)};
const CFGS = {json.dumps({'376': c1, '402': c2}, ensure_ascii=False)};
const CSS = {json.dumps(css, ensure_ascii=False)};
function make(CFG) {{
'use strict';
const P = CFG.pal, K = CFG.al.toLowerCase();
{m2}
return {{ mountCar, mountEli, mountOpt }};
}}
return {{ CFGS, CSS, make }};
}})();
'''
open(sys.argv[3], 'w', encoding='utf-8').write(js)
print(sys.argv[3], len(js.encode()), 'bytes; css', len(css), 'chars')
