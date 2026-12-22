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
TLOCK_CARD = r'''function tlockCard(P) {
  const L = wR(W).tlock;
  if (L) return `<section class="card"><div class="eyebrow">Step 2 · Wednesday 17:00</div><h2>Final teams for ${TT[L.pair[0]]} + ${TT[L.pair[1]]}</h2><p class="note">Times locked ${fAt(L.at)} server time. The poll is closed now: anyone signed up in game for one of these times counts as main, unless they voted sub. Add sign-up changes since the times were posted under Sign-ups, tap Regenerate, then Lock in below for the team list and positions to post at Thursday reset.</p><div class="row"><button class="btn alt sm" data-oa="tunlock">Unlock the times</button></div></section>`;
  const pr = P ? P.pair : null;
  return `<section class="card"><div class="eyebrow">Step 1 · Wednesday reset</div><h2>Pick the 2 times</h2><p class="note">${pr ? `This plan picks ${TT[pr[0]]} + ${TT[pr[1]]}. To use another pair, tap Use under All three pairs. ` : 'Generate the plan first. '}Locking the times saves them for the app and Discord, closes the poll, and moves this to step 2 for the 17:00 final teams.</p>${pr ? `<div class="row"><button class="btn sm" data-oa="tlock">🔒 Lock these times (${TT[pr[0]]} + ${TT[pr[1]]})</button></div>` : ''}</section>`;
}
'''
TLOCK_ACT = r'''  else if (a === 'tlock') { const P0 = wR(W).plan; if (P0) { const pair = P0.pair.slice(); view = 'plan'; ss.set('opt-view', view); change(() => { const w = wW(W); w.tlock = { pair, at: Date.now() }; w.force = pair; w.plan = build(W, pair); }); try { document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair } })); } catch (e) {} } }
  else if (a === 'tunlock') { change(() => { delete wW(W).tlock; }); try { document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair: null } })); } catch (e) {} }
'''
PATCH = [
    ("Add screenshots of who's online (the alliance member list). Claude reads the names and matches them to your players.",
     "Add screenshots of who's online (the alliance member list), or paste the names. Screenshots are read on this phone and matched to your players."),
    ("${IMG ? '' : ' (screenshots need Claude, which this view can’t reach)'}", ""),
    ('<h2 class="th">🧮 Elixir optimizer</h2>', '<h2 class="th">✨ Team builder</h2>'),
    ('aria-label="Optimizer sections"', 'aria-label="Team builder sections"'),
    # Blue's 21 Dec posting schedule: Elixir times are decided at Wednesday reset (step 1, then posted), and teams are finalised at
    # Wednesday 17:00 (step 2: no poll, just who signed up in game) for the team list and plan pictures posted at Thursday reset.
    ("${MN[kd(add(W, -2)).getUTCMonth()]} 08:00</small>", "${MN[kd(add(W, -2)).getUTCMonth()]} 17:00</small>"),
    ("d === 4 || d === 5 || (d === 3 && h >= 8) ? 'plan'", "d === 4 || d === 5 || (d === 3 && h >= 0) ? 'plan'"),
    ('<nav class="osub" aria-label="Team builder sections">${VIEWS.map(',
     '<nav class="osub" aria-label="Team builder sections">${VIEWS.filter(([k]) => !(k === \'poll\' && w.tlock)).map('),
    ("function intents(k, pid) {\n  const w = wR(k), r = w.reg[pid] || [], v = w.poll[pid] || [], out = {};\n",
     "function intents(k, pid) {\n  const w = wR(k), r = w.reg[pid] || [], v = w.poll[pid] || [], out = {};\n"
     "  if (w.tlock) { for (const [s] of SL) out[s] = !r.includes(s) ? null : v.includes(s + 's') && !v.includes(s) ? { role: 'sub', why: 'voted sub' } : { role: 'main', why: v.includes(s) ? 'voted main' : 'signed up in game' }; return out; } // step 2: poll closed\n"),
    ("function build(k, force) {\n", "function build(k, force) {\n  if (wR(k).tlock) force = wR(k).tlock.pair; // step 2 keeps the times already posted\n"),
    ("function vPlan() {\n", TLOCK_CARD + "function vPlan() {\n"),
    ('if (!P) return `<section class="card ohero"><h2>Generate the plan</h2>', 'if (!P) return tlockCard(P) + `<section class="card ohero"><h2>Generate the plan</h2>'),
    ('return `<section class="card ohero"><div class="eyebrow">Recommended · ${fDay(W)}</div>', 'return tlockCard(P) + `<section class="card ohero"><div class="eyebrow">Recommended · ${fDay(W)}</div>'),
    ("  else if (a === 'lock') lockIn();\n", TLOCK_ACT + "  else if (a === 'lock') lockIn();\n"),
    # Blue, 22 Dec: "i wanna be able to edit prev caravan people": ✏️ Edit on each week of Past coachmen opens that week in the leader tools
    ('<h3>Week of ${fRange(x.w, add(x.w, 6))}</h3>',
     '<h3 class="row" style="justify-content:space-between">Week of ${fRange(x.w, add(x.w, 6))}${ART && !RO ? ` <button class="btn alt sm" data-act="hed" data-v="${x.w}" aria-label="Edit the week of ${fRange(x.w, add(x.w, 6))}">✏️ Edit</button>` : \'\'}</h3>'),
    ("  else if (a === 'histall') {",
     "  else if (a === 'hed') { edOpen = true; ls.set(K + '-caravan-ed', '1'); edWeek = b.dataset.v; tab = 'plan'; ls.set(K + '-caravan-tab', 'plan'); gsOpen = ''; render(); setTimeout(() => { const e = ctx.root.querySelector('.card.ed'); if (e) e.scrollIntoView({ block: 'start' }); }, 50); }\n  else if (a === 'histall') {"),
    # Blue, 22 Dec: no Leader tools switch; every leader gets ✏️ buttons on each caravan section, each opening its editor in place
    ('  ctx.root.innerHTML = `<div class="wrap">${hdr()}${todayCard(t)}${weekCard(w, \'This week\')}${hasNext ? weekCard(nw, \'Next week\') : \'\'}${guardCard(t)}${picCard()}${histCard(t)}${turnsCard(t)}${ART && !RO ? `<p class="row" style="justify-content:center;margin-top:24px"><button class="btn alt sm" data-act="ed">${edOpen ? \'Hide leader tools\' : \'✏️ Leader tools\'}</button></p>` : \'\'}${ART && edOpen && !RO ? editor() : \'\'}</div>`;',
     '  // Blue, 22 Dec: "don\'t even have it as leader tools, just make it so all leaders can press buttons to edit certain sections".\n  // No Leader tools switch: each section has its own ✏️ button for leaders, and its editor opens right under it.\n  const ED = ART && !RO, pw = edWeek < w ? \'hist\' : edWeek === w ? \'w\' : \'nw\';\n  const on = (tb, at) => ED && edOpen && tab === tb && (tb !== \'plan\' || pw === at);\n  const eb = (tb, at, wk, label) => ED ? `<p class="row edrow"><button class="btn sm${on(tb, at) ? \'\' : \' alt\'}" data-act="${on(tb, at) ? \'eddone\' : \'edgo\'}" data-v="${tb}" data-w="${wk}">${on(tb, at) ? \'✓ Done\' : \'✏️ \' + label}</button></p>` : \'\';\n  const sec = (html, tb, at, wk, label) => { if (!html) return \'\'; const i = html.lastIndexOf(\'</section>\'), b = eb(tb, at, wk, label);\n    return (i < 0 ? html + b : html.slice(0, i) + b + html.slice(i)) + (on(tb, at) ? edIn(tb) : \'\'); };\n  ctx.root.innerHTML = `<div class="wrap">${hdr()}${sec(todayCard(t), \'online\', \'\', \'\', \'Who’s online today\')}${sec(weekCard(w, \'This week\'), \'plan\', \'w\', w, \'Edit this week\')}${hasNext || ED ? sec(weekCard(nw, \'Next week\'), \'plan\', \'nw\', nw, \'Edit next week\') : \'\'}${guardCard(t)}${sec(picCard(), \'posts\', \'\', \'\', \'Edit the posts\')}${histCard(t)}${on(\'plan\', \'hist\') ? edIn(\'plan\') : \'\'}${sec(turnsCard(t), \'players\', \'\', \'\', \'Edit players\')}</div>`;'),
    ('// ---------- editor ----------\nfunction editor() {',
     '// ---------- editor ----------\n// One section\'s editor, opened by its ✏️ button (no tabs: Blue, 22 Dec).\nconst edIn = tb => `<section class="card ed">${tb === \'plan\' ? edPlan() : tb === \'online\' ? edOnline() : tb === \'players\' ? edPlayers() : edPosts()}<p class="row" style="justify-content:center;margin-top:12px"><button class="btn sm" data-act="eddone">✓ Done</button></p></section>`;\nfunction editor() {'),
    ("  else if (a === 'hed') {",
     "  else if (a === 'edgo') { edOpen = true; tab = b.dataset.v; ls.set(K + '-caravan-tab', tab); edWeek = b.dataset.w || wk(today()); gsOpen = ''; render(); setTimeout(() => { const e = ctx.root.querySelector('.card.ed'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 50); }\n  else if (a === 'eddone') { edOpen = false; edWeek = wk(today()); render(); }\n  else if (a === 'hed') {"),
    ("let edOpen = ls.get(K + '-caravan-ed') === '1'",
     'let edOpen = false'),
    ('sw = ART && edOpen && !RO',
     'sw = ART && !RO'),
]
for a, b in PATCH:
    if m2.count(a) != 1: sys.exit(f'STOP: tool text changed, check PATCH: {a[:50]}')
    m2 = m2.replace(a, b)
# screenshots are read on the phone in Blue's HQ (p7.js LT_SMP), not by Claude (Blue, 22 Dec: "why can’t i add elixir teams and results by screenshot anymore")
if '(the first time, Claude asks if this page may use it)' not in m2: sys.exit('STOP: tool text changed, check the screenshot wording')
m2 = m2.replace('(the first time, Claude asks if this page may use it)', '(the first time takes a little longer)')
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
