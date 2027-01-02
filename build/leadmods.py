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
  if (L) return `<section class="card"><div class="eyebrow">Step 2 · Wednesday 17:00</div><h2>Final ${L.pair.length > 1 ? 'teams' : 'team'} for ${pTxt(L.pair)}</h2><p class="note">Times locked ${fAt(L.at)} server time. The poll is closed now: anyone signed up in game for ${L.pair.length > 1 ? 'one of these times' : 'this time'} counts as main, unless they voted sub. Add sign-up changes since the times were posted under Sign-ups, tap Regenerate, then Lock in below for the team list and positions to post at Thursday reset.</p>${P && tmOpen ? timesBlock(P) + '<p class="note">This changes the app’s pings and Friday’s Discord alerts straight away. If the times are already posted, let everyone know.</p>' : ''}<div class="row">${P ? `<button class="btn sm" data-oa="tmopen" aria-expanded="${tmOpen}">${tmOpen ? 'Done' : '✏️ Change teams or times'}</button>` : ''}<button class="btn alt sm" data-oa="tunlock">Unlock the times</button></div></section>`;
  const pr = P ? P.pair : null;
  return `<section class="card"><div class="eyebrow">Step 1 · Wednesday reset</div><h2>Pick the teams and times</h2><p class="note">${pr ? `This plan picks ${pTxt(pr)}. Change it here, or tap Use under All three ${a2(P) ? 'pairs' : 'times'}. ` : 'Generate the plan and it picks the best times. Not enough people for two teams? Tap 1 team. '}Locking the times saves them for the app and Discord, closes the poll, and moves this to step 2 for the 17:00 final teams.</p>${timesBlock(P)}${pr ? `<div class="row" style="margin-top:12px"><button class="btn sm" data-oa="tlock">🔒 Lock ${a2(P) ? 'these times' : 'this time'} (${pTxt(pr)})</button></div>` : ''}</section>`;
}
'''
TLOCK_ACT = r'''  else if (a === 'tlock') { const P0 = wR(W).plan; if (P0) { const pair = P0.pair.slice(); view = 'plan'; ss.set('opt-view', view); change(() => { const w = wW(W); w.tlock = { pair, at: Date.now() }; w.force = pair; w.plan = build(W, pair); }); try { document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair } })); } catch (e) {} } }
  else if (a === 'tunlock') { change(() => { delete wW(W).tlock; }); try { document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair: null } })); } catch (e) {} }
'''
TEAMS_JS = r'''// ---------- which teams play, and when ----------
const TM = P => P.B && P.B.s ? ['A', 'B'] : ['A'], a2 = P => TM(P).length > 1; // the teams in a plan: two, or only Team A
const pTxt = pr => pr.map(s => TT[s]).join(' + ');
let tmOpen = false;
// Team A and Team B trade times: everyone stays with their time, only the letters change (spots set by hand too)
function flipPlan(P) {
  const Q = JSON.parse(JSON.stringify(P)), was = P.pair.join(), pr = P.pair.slice().reverse();
  Q.pair = pr; [Q.A, Q.B] = [Q.B, Q.A]; for (const f of ['pos', 'why', 'hand']) if (Q[f]) Q[f] = { A: Q[f].B, B: Q[f].A };
  if (Q.hand) for (const t of ['A', 'B']) if (!Q.hand[t]) delete Q.hand[t];
  for (const a of Q.alt) if (a.pair.join() === was) { a.pair = pr.slice(); [a.mA, a.mB] = [a.mB, a.mA]; }
  if (Q.best.join() === was) Q.best = pr.slice();
  Q.pins = (Q.pins || []).map(([id, t, r]) => [id, t === 'A' ? 'B' : 'A', r]);
  return Q;
}
// spots a leader set by hand stay when that time still has exactly the same people
function keepHand(P0, P) {
  const same = (x, y) => x.slice().sort().join() === y.slice().sort().join(), lost = [];
  for (const t0 of P0 && P0.hand ? TM(P0).filter(t => P0.hand[t]) : []) {
    const t = TM(P).find(t => P[t].s === P0[t0].s); if (!t) continue;
    if (same(P[t].m, P0[t0].m) && same(P[t].sb, P0[t0].sb)) { P.pos[t] = JSON.parse(JSON.stringify(P0.pos[t0])); P.why[t] = Object.assign({}, P0.why[t0]); P.hand = Object.assign({}, P.hand, { [t]: true }); }
    else lost.push(t);
  }
  return lost;
}
// pair = [Team A's time, Team B's time], or [the one time]. Locked times change along with it, for the app and Discord
function setTimes(pair) {
  const P0 = wR(W).plan, lk = !!wR(W).tlock; if (!P0) return;
  if (pair.join() === P0.pair.join()) return;
  let lost = [];
  change(() => {
    const w = wW(W); if (pair.length < 2) { w.one = true; if (a2(P0)) w.two = P0.pair.slice(); } else delete w.one;
    w.force = pair.slice(); if (w.tlock) w.tlock = { pair: pair.slice(), at: now() };
    if (pair.length > 1 && pair.slice().reverse().join() === P0.pair.join()) w.plan = flipPlan(P0);
    else { const P = build(W, pair.slice()); lost = keepHand(P0, P); w.plan = P; }
  });
  if (lk) lockEvt(pair);
  const P = wR(W).plan;
  flash = [a2(P) ? `✓ Team A plays at ${TT[P.A.s]}, Team B at ${TT[P.B.s]}.` : `✓ One team this week, at ${TT[P.A.s]}.`, flash,
    lost.length ? `Different people are in Team ${lost.join(' and ')} now, so the spots you set there are the tool’s pick again.` : '',
    lk ? 'The app’s pings and Friday’s Discord alerts use this too.' : ''].filter(Boolean).join(' ');
  render();
}
function lockEvt(pair) { try { document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair } })); } catch (e) {} }
function setTeams(n) {
  const w0 = wR(W), P0 = w0.plan;
  if (!P0) { change(() => { const w = wW(W); delete w.force; if (n < 2) w.one = true; else delete w.one; }); return; }
  if (TM(P0).length === n) return;
  const top = l => l.reduce((b, r) => better(r, b, .25) ? r : b).pair, score = prs => { const all = cands(W); return prs.map(pr => solve(W, pr, all)); };
  SC.clear();
  if (n < 2) setTimes(top(score((w0.tlock ? P0.pair : SL.map(s => s[0])).map(s => [s])))); // times already posted: one of those two
  else setTimes((w0.two || []).includes(P0.A.s) ? w0.two.slice() : top(score(PAIRS.filter(pr => pr.includes(P0.A.s)))));
}
function setTime(t, s) {
  const P = wR(W).plan; if (!P || P[t].s === s) return;
  if (!a2(P)) return setTimes([s]);
  const o = P[t === 'A' ? 'B' : 'A'].s; // the other team's time: they trade
  setTimes(s === o ? P.pair.slice().reverse() : t === 'A' ? [s, o] : [o, s]);
}
function timesBlock(P) {
  const n = P ? TM(P).length : wR(W).one ? 1 : 2, btn = (oa, v, s, on, l, al) => `<button class="tg${on ? ' on' : ''}" data-oa="${oa}" data-v="${v}"${s ? ` data-s="${s}"` : ''} aria-pressed="${on}"${al ? ` aria-label="${al}"` : ''}>${l}</button>`;
  return `<div class="lbl">Teams this week</div><div class="otg">${btn('tnum', 2, '', n === 2, '2 teams')}${btn('tnum', 1, '', n === 1, '1 team')}</div>
${P ? TM(P).map(t => `<div class="lbl">Team ${t} plays at</div><div class="otg">${SL.map(([s, l]) => btn('tset', t, s, P[t].s === s, l, `Team ${t} at ${l}`)).join('')}</div>`).join('') : ''}
${P && a2(P) ? '<p class="note">Pick the other team’s time and the two teams trade times.</p>' : ''}`;
}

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
    # Elixir pairs (Blue, 24 Dec, on Kat's ideas): Migration Portal pair -> War Relic, Observatory pair -> Cursed Altar
    ('// after 10 mins the Migration Portal pair takes the Cursed Altar and the Alchemy 1 pair the War Relic',
     "// after 10 mins the Migration Portal pair takes the War Relic and the Observatory pair the Cursed Altar (Blue, 24 Dec, on Kat's idea: so they can keep the buildings they hold)"),
    ("XTRA = ['mig', 'al1', 'ht1', 'ht2', 'obs', 'al2'], cnt",
     "XTRA = ['mig', 'obs', 'al1', 'ht1', 'ht2', 'al2'], cnt"),
    ('pos.alt = [pos.mig[0], pos.mig[1]]; pos.rel = [pos.al1[0], pos.al1[1]];',
     'pos.rel = [pos.mig[0], pos.mig[1]]; pos.alt = [pos.obs[0], pos.obs[1]];'),
    ('if (pos.alt && pos.mig) pos.alt = [pos.mig[0], pos.mig[1]];\n  if (pos.rel && pos.al1) pos.rel = [pos.al1[0], pos.al1[1]];',
     'if (pos.rel && pos.mig) pos.rel = [pos.mig[0], pos.mig[1]];\n  if (pos.alt && pos.obs) pos.alt = [pos.obs[0], pos.obs[1]];'),
    ('alt: pos.alt && eq(pos.alt, [pos.mig[0], pos.mig[1]]), rel: pos.rel && eq(pos.rel, [pos.al1[0], pos.al1[1]])',
     'alt: pos.alt && eq(pos.alt, [pos.obs[0], pos.obs[1]]), rel: pos.rel && eq(pos.rel, [pos.mig[0], pos.mig[1]])'),
    ('if (sync.alt) pos.alt = [pos.mig[0], pos.mig[1]]; if (sync.rel) pos.rel = [pos.al1[0], pos.al1[1]];',
     'if (sync.alt) pos.alt = [pos.obs[0], pos.obs[1]]; if (sync.rel) pos.rel = [pos.mig[0], pos.mig[1]];'),
    ('Second and third people go to Migration Portal, Alchemy 1, the Healing Tents, Observatory, then Alchemy 2.',
     'Second and third people go to Migration Portal, Observatory, Alchemy 1, the Healing Tents, then Alchemy 2.'),
    ('After 10 mins the Migration Portal pair takes the Cursed Altar and the Alchemy 1 pair takes the War Relic.',
     'After 10 mins the Migration Portal pair takes the War Relic and the Observatory pair takes the Cursed Altar.'),
    ("const XTRA = ['mig', 'al1', 'ht1', 'ht2', 'obs', 'al2']; // who gets a 2nd (then 3rd) person first: Migration and Alchemy 1 become the Altar and Relic pairs, then the tents",
     "const XTRA = ['mig', 'obs', 'al1', 'ht1', 'ht2', 'al2']; // who gets a 2nd (then 3rd) person first: Migration and Observatory become the Relic and Altar pairs, then Alchemy 1 and the tents"),
    ('Castle, Altar and Relic follow the Hitters, Migration and Alchemy 1 spots',
     'Castle, Relic and Altar follow the Hitters, Migration and Observatory spots'),
]
# Blue, 24 Dec (a DEN leader saw every Team A starter as a no-show): "an option where we can add if a member has let us know they can't come
# so it doesn't affect their reliability score". 🙋 told us on a no-show or a sign-up; results ticked with nobody saved make no no-shows.
PATCH += [
    ("function statusOf(g, id) {\n  const s = g.su.find(x => x.id === id), p = g.pl.find(x => x.id === id);\n  if (s && !s.sub) return p ? 'played' : g.res ? 'noshow' : 'waiting';",
     '// Blue, 24 Dec: "an option where we can add if a member has let us know they can\'t come so it doesn\'t affect their reliability score"\n// g.ex = ids of starters who told a leader they couldn\'t come: not a no-show, left out of show rate and reliability.\n// Results only count once someone is saved: "Results are in" ticked with nobody saved used to make every starter a no-show.\nconst told = (g, id) => (g.ex || []).includes(id);\nconst resIn = g => !!g.res && (g.pl.length + (g.unk || []).length) > 0;\nfunction statusOf(g, id) {\n  const s = g.su.find(x => x.id === id), p = g.pl.find(x => x.id === id);\n  if (s && !s.sub) return p ? \'played\' : told(g, id) ? \'excused\' : resIn(g) ? \'noshow\' : \'waiting\';'),
    ('  return { st, sb, unk, played: g.pl.length + unk.length, noshow: g.res ? st.filter(x => !g.pl.some(p => p.id === x.id)) : [],',
     '  const miss = st.filter(x => !g.pl.some(p => p.id === x.id));\n  return { st, sb, unk, played: g.pl.length + unk.length, noshow: resIn(g) ? miss.filter(x => !told(g, x.id)) : [], ex: miss.filter(x => told(g, x.id)),'),
    ('    for (const x of g.su) { const e = r(x.id); if (x.sub) e.subs++; else e.signed++; }',
     '    for (const x of g.su) { const e = r(x.id); if (x.sub) e.subs++; else if (told(g, x.id) && !g.pl.some(p => p.id === x.id)) e.told = (e.told || 0) + 1; else e.signed++; }'),
    ('    if (g.res) for (const x of g.su) if (!x.sub) { const e = r(x.id);',
     '    if (resIn(g)) for (const x of g.su) if (!x.sub && !(told(g, x.id) && !g.pl.some(p => p.id === x.id))) { const e = r(x.id);'),
    ("    const st = p ? (role === 'sub' ? 'subin' : 'played') : !res ? 'waiting' : role === 'main' ? 'noshow' : mainMiss ? 'submiss' : 'subidle';",
     "    const st = p ? (role === 'sub' ? 'subin' : 'played') : role === 'main' && told(g, pid) ? 'excused' : !res ? 'waiting' : role === 'main' ? 'noshow' : mainMiss ? 'submiss' : 'subidle';"),
    ('    const res = hasRes(g), mainMiss = res ? g.su.filter(x => !x.sub && !g.pl.some(y => y.id === x.id)).length : 0;',
     '    const res = hasRes(g), mainMiss = res ? g.su.filter(x => !x.sub && !told(g, x.id) && !g.pl.some(y => y.id === x.id)).length : 0;'),
    ("waiting: ['', 'Waiting for results'],",
     "waiting: ['', 'Waiting for results'], excused: ['', 'Couldn’t come, told us'],"),
    ("    `No-shows: ${s.noshow.map(nm).join(', ') || 'none 🎉'}`,",
     "    `No-shows: ${s.noshow.map(nm).join(', ') || 'none 🎉'}`,\n    s.ex.length ? `Told us they couldn’t come: ${s.ex.map(nm).join(', ')}` : '',"),
    ('<div class="stat no"><b>${g.res ? s.noshow.length : \'–\'}</b><span>no-shows</span></div>',
     '<div class="stat no"><b>${resIn(g) ? s.noshow.length : \'–\'}</b><span>no-shows</span></div>'),
    ('<div class="lbl">No-shows (signed up, didn\'t play)</div>${chipsFor(s.noshow, \'no\')}',
     '${resIn(g) ? `<div class="lbl">No-shows (signed up, didn\'t play)</div>${s.noshow.length ? `<div class="chips">${s.noshow.map(x => `<span class="chip no">${esc(nameOf(x.id))}${editable() ? `<button data-act="exc" data-g="${g.id}" data-v="${x.id}" title="They told us they couldn’t come, so it won’t count against them">🙋 told us</button>` : \'\'}</span>`).join(\'\')}</div>${editable() ? \'<p class="note">Someone told you before the game that they couldn’t come? Tap 🙋 told us next to their name and it won’t count against them.</p>\' : \'\'}` : \'<p class="note">Nobody.</p>\'}` : `<p class="msg">Results are ticked, but nobody’s saved yet, so nobody counts as a no-show.${editable() ? \' Tap ✏️ Edit, then add the results screenshot in 3 · Results.\' : \'\'}</p>`}\n${s.ex.length ? `<div class="lbl">Told us they couldn’t come <small class="note">(doesn’t count against them)</small></div><div class="chips">${s.ex.map(x => `<span class="chip ex">${esc(nameOf(x.id))}${editable() ? `<button data-act="exc" data-g="${g.id}" data-v="${x.id}" title="Undo" aria-label="Undo">↩︎</button>` : \'\'}</span>`).join(\'\')}</div>` : \'\'}'),
    ('  : `<div class="lbl">Signed up</div>${chipsFor(s.st, \'\')}',
     '  : `<div class="lbl">Signed up</div>${chipsFor(s.st.filter(x => !told(g, x.id)), \'\')}${s.ex.length ? `<div class="lbl">Told us they can’t come</div>${chipsFor(s.ex, \'ex\')}` : \'\'}'),
    ('${x.sub ? \' <small>sub</small>\' : \'\'}<button data-act="subt" ',
     '${x.sub ? \' <small>sub</small>\' : told(g, x.id) ? \' <small>told us</small>\' : \'\'}${x.sub ? \'\' : `<button data-act="exc" data-g="${g.id}" data-v="${x.id}" title="${told(g, x.id) ? \'Undo\' : \'They told us they can’t come\'}" aria-label="${told(g, x.id) ? \'Undo told us\' : \'Told us they can’t come\'}">${told(g, x.id) ? \'↩︎\' : \'🙋\'}</button>`}<button data-act="subt" '),
    ("  else if (a === 'subt') change(() => {",
     "  else if (a === 'exc') change(() => { const e = new Set(g.ex || []); if (e.has(v)) e.delete(v); else e.add(v); if (e.size) g.ex = [...e]; else delete g.ex; });\n  else if (a === 'subt') change(() => {"),
]
# Blue, 24 Dec: "can u change all the posts and auto stuff to not have so many questions? its always like, can't make it?? it just scsreams ai".
PATCH += [
    ('"» NOT ON WHEN IT\'S YOUR DAY? You lose your spot, unless you let us know beforehand"',
     '"» IF YOU\'RE NOT ON FOR YOUR DAY, you lose your spot unless you let us know beforehand"'),
    ('"Not on when it\'s your day? You lose your spot, unless you let us know beforehand"',
     '"If you\'re not on for your day, you lose your spot unless you let us know beforehand"'),
    ("L.push('Can’t make it? Message a leader before the game.');",
     "L.push('If you can’t make it, message a leader before the game.');"),
    ("'- Signed up in game but skipped the poll? We go off your past games to work out Main or Sub.'",
     "'- If you signed up in game but skipped the poll, we go off your past games to work out Main or Sub.'"),
    ("missing one as a Sub. Can’t make it? Tell us before teams are set and it doesn’t count.'",
     "missing one as a Sub. If you can’t make it, tell us before teams are set and it doesn’t count.'"),
]
RU_PAINT = r"""
const RU_FNT = (w, s) => `${w} ${s}px Nunito, system-ui, sans-serif`;
function ruWipe(cx, x0, y0, x1, y1, R = 14) {
  const w = x1 - x0, h = y1 - y0, top = cx.getImageData(x0, y0 - 3, w, 3).data, bot = cx.getImageData(x0, y1, w, 3).data, d = cx.createImageData(w, h);
  const row = (a, r) => { const o = []; for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let m = 0; for (let k = 0; k < r; k++) m += a[(k * w + x) * 4 + c]; o.push(m / r); } return o; };
  const sm = a => { const o = new Array(a.length); for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let t = 0, n = 0; for (let k = Math.max(0, x - R); k <= Math.min(w - 1, x + R); k++) { t += a[k * 3 + c]; n++; } o[x * 3 + c] = t / n; } return o; };
  const T = sm(row(top, 3)), Bt = sm(row(bot, 3));
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const f = (y + .5) / h, i = (y * w + x) * 4; for (let c = 0; c < 3; c++) d.data[i + c] = T[x * 3 + c] + (Bt[x * 3 + c] - T[x * 3 + c]) * f; d.data[i + 3] = 255; }
  cx.putImageData(d, x0, y0);
}
function ruText(cx, L, cxm, cy, maxW, size, o) {
  let s = size; const fit = () => { cx.font = RU_FNT(o.w || 900, s); return Math.max(...L.map(l => cx.measureText(l).width)); }; while (fit() > maxW && s > 10) s -= .5;
  const gap = s * (o.lh || 1.08); cx.textAlign = o.align || 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
  L.forEach((l, i) => { const y = cy + (i - (L.length - 1) / 2) * gap; if (o.stroke) { cx.strokeStyle = o.stroke; cx.lineWidth = o.sw || s * .22; cx.strokeText(l, cxm, y); } cx.fillStyle = o.fill; cx.fillText(l, cxm, y); });
}
const RU_SHEET = [
  { box: [374, 106, 540, 159], R: 30, L: ['КОМАНДА'], at: [457, 133], w: 164, s: 40, o: { fill: '#4a2a5e' } },
  { box: [232, 198, 885, 266], R: 20, L: ['Игроки низкого уровня: снимите', 'отряды СО СТЕН до начала!'], at: [566, 232], w: 640, s: 32, o: { fill: '#fff', stroke: '#8a1f33', sw: 5 } },
  { box: [300, 606, 724, 662], L: ['ПЕРВЫЕ 10 МИНУТ'], at: [512, 634], w: 410, s: 42, o: { fill: '#ffe48a', stroke: '#5a2a6e', sw: 7 } },
  { box: [330, 1149, 702, 1203], L: ['ПОСЛЕ 10 МИНУТ'], at: [516, 1176], w: 360, s: 40, o: { fill: '#ffe48a', stroke: '#5a2a6e', sw: 7 } },
  { box: [180, 1043, 482, 1116], L: [], at: [0, 0] },
  { L: ['Атакующие врага'], at: [184, 1065], w: 296, s: 34, o: { fill: '#4a2a5e', align: 'left' } },
  { L: ['Телепортируйтесь и бейте!'], at: [186, 1100], w: 292, s: 22, o: { fill: '#4a2a5e', align: 'left', w: 700 } },
  { plaque: [222, 1433, 858, 1521], L: ['Все остальные: оставайтесь на своих', 'зданиях и захватите как можно больше!'], at: [546, 1475], w: 590, s: 31, o: { fill: '#fff', stroke: '#5a2a6e', sw: 5 } }
];
function ruPlaque(cx, x0, y0, x1, y1) {
  const r = (y1 - y0) / 2.6, path = () => { cx.beginPath(); cx.roundRect ? cx.roundRect(x0, y0, x1 - x0, y1 - y0, r) : cx.rect(x0, y0, x1 - x0, y1 - y0); };
  const g = cx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#b06abb'); g.addColorStop(.5, '#8f4a9e'); g.addColorStop(1, '#7a3889');
  cx.save(); cx.shadowColor = 'rgba(60,20,70,.35)'; cx.shadowBlur = 8; cx.shadowOffsetY = 2; path(); cx.fillStyle = g; cx.fill(); cx.restore();
  path(); cx.lineWidth = 4; cx.strokeStyle = '#f2cf8e'; cx.stroke();
}
function ruPaint(cx) { for (const r of RU_SHEET) { if (r.plaque) ruPlaque(cx, ...r.plaque); if (r.box) ruWipe(cx, ...r.box, r.R); if (r.L.length) ruText(cx, r.L, r.at[0], r.at[1], r.w, r.s, r.o); } }
"""
# Blue, 24 Dec: "can u have the option to make a russian version of the elixir plan" ("I feel like it'll be nice to make him a russian plan", for a PRSM player
# who doesn't read English). 🇷🇺 on each team sheet: the template's English instructions are wiped and written again in Russian (Nunito has Cyrillic,
# Fredoka doesn't), and the Discord post and notice come in Russian. Building names stay in English, like the app's Russian (the game's own Russian names
# aren't confirmed). The English sheet and its automatic Discord post don't change.
RU_JS = r"""
// Russian team sheet (Blue, 24 Dec): English instructions wiped off the template and written again in Russian; building names stay in English
const sheetRu = new Set();
let ruFontP = null;
const ruFonts = () => ruFontP || (ruFontP = (async () => {
  if (!document.querySelector('link[data-ru-font]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.ruFont = '1'; l.href = 'https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;900&display=swap'; document.head.appendChild(l); await new Promise(r => { l.onload = l.onerror = r; setTimeout(r, 2000); }); }
  if (document.fonts) await Promise.race([Promise.all(['900 30px Nunito', '700 30px Nunito', '600 30px Nunito'].map(f => document.fonts.load(f, 'Привет'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
})());
"""
RU_JS += RU_PAINT + r"""
const DFR = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const RU_B = { hit: 'Атакующие врага' }, RU_NOTE = { hit: 'Телепортируйтесь и бейте!' };
function postsRu(g) {
  const when = g.time ? `${DFR[dow(g.date)]}, ${g.time} по серверному времени` : '', nm = b => RU_B[b.id] || b.name;
  const dl = b => `${b.emo} **${nm(b)}:** ${posNames(g, b).map(dc).join(' • ') || '—'}`, gl = b => `» ${nm(b)}: ${posNames(g, b).join(', ') || '-'}`;
  const D = [`# 🧪 ELIXIR SCRAMBLE: КОМАНДА ${g.team}`]; if (when) D.push(`🕐 ${when}`);
  D.push('⚠️ **Игроки низкого уровня:** снимите отряды СО СТЕН до начала!', '', '**⏱️ ПЕРВЫЕ 10 МИНУТ**');
  B.filter(b => b.sec === 1).forEach(b => { D.push(dl(b)); if (RU_NOTE[b.id]) D.push(RU_NOTE[b.id], '*Действуйте по ситуации*'); });
  D.push('', '**🏰 ПОСЛЕ 10 МИНУТ**'); B.filter(b => b.sec === 2).forEach(b => D.push(dl(b)));
  D.push('', '**Все остальные:** оставайтесь на своих зданиях и захватите как можно больше! 💪');
  const N = [`ELIXIR SCRAMBLE - КОМАНДА ${g.team}`]; if (when) N.push(when);
  N.push('◆ Игроки низкого уровня: снимите отряды СО СТЕН до начала!', '', '★ ПЕРВЫЕ 10 МИНУТ ★');
  B.filter(b => b.sec === 1).forEach(b => N.push(gl(b) + (RU_NOTE[b.id] ? ` (${RU_NOTE[b.id]})` : '')));
  N.push('', '★ ПОСЛЕ 10 МИНУТ ★'); B.filter(b => b.sec === 2).forEach(b => N.push(gl(b)));
  N.push('', 'Все остальные: оставайтесь на своих зданиях и захватите как можно больше!');
  return { discord: D.join('\n'), notice: N.join('\n') };
}
"""
PATCH += [
    ("const FNT = s => `600 ${s}px Fredoka, system-ui, sans-serif`;\n",
     "const FNT = s => `600 ${s}px Fredoka, Nunito, system-ui, sans-serif`;\n" + RU_JS),
    ("function posts(g) {\n  const when",
     "function posts(g, ru) {\n  if (ru) return postsRu(g);\n  const when"),
    ("async function sheet(g) {\n  const sig = JSON.stringify([g.team, B.map(b => posNames(g, b))]), c = sheets.get(g.id);\n  if (c && c.sig === sig) return c;\n  const img = await tpl(); await fontsReady;\n",
     "async function sheet(g, ru) {\n  const key = ru ? g.id + '~ru' : g.id, sig = JSON.stringify([g.team, B.map(b => posNames(g, b))]), c = sheets.get(key);\n  if (c && c.sig === sig) return c;\n  const img = await tpl(); await fontsReady; if (ru) await ruFonts();\n"),
    ("cx.drawImage(img, 0, 0, 1024, 1536); cx.fillStyle = '#4a2a6e'; cx.textAlign = 'center'; cx.textBaseline = 'middle';\n  if (g.team.length <= 3)",
     "cx.drawImage(img, 0, 0, 1024, 1536); if (ru) ruPaint(cx); cx.fillStyle = '#4a2a6e'; cx.textAlign = 'center'; cx.textBaseline = 'middle';\n  if (g.team.length <= 3)"),
    ("  const old = sheets.get(g.id); if (old && old.sig !== sig) URL.revokeObjectURL(old.url);\n  const v = { sig, blob, url: URL.createObjectURL(blob) }; sheets.set(g.id, v); return v;",
     "  const old = sheets.get(key); if (old && old.sig !== sig) URL.revokeObjectURL(old.url);\n  const v = { sig, blob, url: URL.createObjectURL(blob) }; sheets.set(key, v); return v;"),
    ("const g = game(im.dataset.sheet); if (g) sheet(g).then(",
     "const g = game(im.dataset.sheet); if (g) sheet(g, !!im.dataset.ru).then("),
    ("  const P = editable() ? posts(g) : null, nb = P ? new TextEncoder().encode(P.notice).length : 0;\n  return `<div class=\"lbl\">Team sheet</div><img class=\"sheet\" data-sheet=\"${g.id}\" alt=\"Team ${esc(g.team)} positions for ${fDay(g.date)}\">",
     "  const ru = sheetRu.has(g.id), P = editable() ? posts(g, ru) : null, nb = P ? new TextEncoder().encode(P.notice).length : 0;\n  return `<div class=\"lbl\">Team sheet${ru ? ' · in Russian' : ''}</div><img class=\"sheet\" data-sheet=\"${g.id}\"${ru ? ' data-ru=\"1\"' : ''} alt=\"Team ${esc(g.team)} positions for ${fDay(g.date)}${ru ? ', in Russian' : ''}\">"),
    ("${DL ? `<button class=\"btn alt sm\" data-act=\"spic\" data-v=\"${g.id}\">Save picture</button>` : ''}${latest ? '' : `<button class=\"btn alt sm\" data-act=\"sheet\" data-v=\"${g.id}\">Hide</button>`}</div>",
     "${DL ? `<button class=\"btn alt sm\" data-act=\"spic\" data-v=\"${g.id}\">Save picture</button>` : ''}<button class=\"btn alt sm\" data-act=\"sru\" data-v=\"${g.id}\" title=\"${ru ? 'Back to the English sheet' : 'The same sheet, with the instructions in Russian'}\">${ru ? '🇬🇧 English' : '🇷🇺 Russian'}</button>${latest ? '' : `<button class=\"btn alt sm\" data-act=\"sheet\" data-v=\"${g.id}\">Hide</button>`}</div>"),
    ("  else if (a === 'sheet') { if (sheetOpen.has(v))",
     "  else if (a === 'sru') { if (sheetRu.has(v)) sheetRu.delete(v); else sheetRu.add(v); render(); }\n  else if (a === 'sheet') { if (sheetOpen.has(v))"),
    ("  else if (a === 'full') { const c = await sheet(g); if (c) { fullG = v; render(); } }",
     "  else if (a === 'full') { const ru = sheetRu.has(v), c = await sheet(g, ru); if (c) { fullG = ru ? v + '~ru' : v; render(); } }"),
    ("  else if (a === 'cpic') { const c = await sheet(g).catch(() => null);",
     "  else if (a === 'cpic') { const c = await sheet(g, sheetRu.has(v)).catch(() => null);"),
    ("  else if (a === 'spic') { const c = await sheet(g).catch(() => null); if (c && DL) { try { await DL.save({ filename: `elixir-team-${g.team}-${g.date}.png`",
     "  else if (a === 'spic') { const c = await sheet(g, sheetRu.has(v)).catch(() => null); if (c && DL) { try { await DL.save({ filename: `elixir-team-${g.team}-${g.date}${sheetRu.has(v) ? '-ru' : ''}.png`"),
    # Blue, 25 Dec: "keep it all in the plan part. but have it automatically create the new game with the info. in games": every plan made or
    # changed in the team builder goes into 🧪 Games & results by itself (same as 🔒 Lock in). A team with results, or one a leader changed by
    # hand in Games & results since, is left alone (never lose data); 🔒 Lock in again still replaces it on purpose.
    ("const change = fn => ctx.change(fn);\n",
     "let autoBusy = false;\nconst change = fn => { ctx.change(fn); if (!autoBusy) autoLock(); };\n"),
    ("function lockIn() {\n  const P = wR(W).plan; if (!P) return; const kept = [];\n  change(() => {\n    const w = wW(W), E = ROOT().eli; E.games = E.games || []; const L = { at: now(), pair: P.pair.slice(), pos: {}, gids: {}, mail: mailParts(W, P) };\n    for (const t of ['A', 'B']) {\n      const T = P[t]; let g = E.games.find(x => x.date === W && x.team === t);\n      if (g && (g.res || g.pl.length)) { kept.push(t); continue; }\n",
     "const planSig = P => JSON.stringify([P.pair, P.A && [P.A.s, P.A.m, P.A.sb], P.B && [P.B.s, P.B.m, P.B.sb], P.pos]);\n"
     "const lockSig = L => L.sig || JSON.stringify([L.pair, L.A && [L.A.s, L.A.m, L.A.sb], L.B && [L.B.s, L.B.m, L.B.sb], L.pos]);\n"
     "const suOf = T => [...T.m.map(id => ({ id, sub: false })), ...T.sb.map(id => ({ id, sub: true }))];\n"
     "// the game is still exactly what the last lock wrote (nobody changed it in Games & results since)\n"
     "const asLocked = (g, L0, t) => !!(L0 && L0[t]) && g.time === HM[L0[t].s] && JSON.stringify(g.su) === JSON.stringify(suOf(L0[t])) && JSON.stringify(g.pos || {}) === JSON.stringify((L0.pos || {})[t] || {});\n"
     "function autoLock() { // after every change: a plan that isn't in Games & results yet, or changed since, goes in\n"
     "  const w = wR(W), P = w.plan; if (!P || !P.A || !P.B || (w.lock && lockSig(w.lock) === planSig(P))) return;\n"
     "  autoBusy = true; try { lockIn(true); } finally { autoBusy = false; }\n"
     "}\n"
     "const sameAsPlan = (g, P, t) => g.time === HM[P[t].s] && JSON.stringify(g.su) === JSON.stringify(suOf(P[t])) && JSON.stringify(g.pos || {}) === JSON.stringify(P.pos[t] || {});\n"
     "function lockIn(auto) {\n  const P = wR(W).plan; if (!P) return; const kept = [], hand = []; let n = 0;\n"
     "  if (auto) { const L0 = wR(W).lock || null, todo = ['A', 'B'].filter(t => { const g = games().find(x => x.date === W && x.team === t); return !(g && (g.res || (g.pl || []).length)) && !(g && !asLocked(g, L0, t)) && !(g && sameAsPlan(g, P, t)); }); if (!todo.length) return; }\n"
     "  change(() => {\n    const w = wW(W), E = ROOT().eli; E.games = E.games || []; const L0 = w.lock || null, L = { at: now(), pair: P.pair.slice(), pos: {}, gids: {}, mail: mailParts(W, P) };\n"
     "    const keep = t => { if (L0 && L0[t]) { L[t] = L0[t]; L.pos[t] = (L0.pos || {})[t]; L.gids[t] = (L0.gids || {})[t]; } }; // a team left as is keeps its earlier roster\n"
     "    for (const t of ['A', 'B']) {\n      const T = P[t]; let g = E.games.find(x => x.date === W && x.team === t);\n      if (g && (g.res || g.pl.length)) { kept.push(t); keep(t); continue; }\n"
     "      if (auto && g && !asLocked(g, L0, t) && !sameAsPlan(g, P, t)) { hand.push(t); keep(t); continue; }\n      n++;\n"),
    ("      L[t] = { s: T.s, m: T.m.slice(), sb: T.sb.slice() }; L.pos[t] = JSON.parse(JSON.stringify(P.pos[t])); L.gids[t] = g.id;\n    }\n    w.lock = L;\n",
     "      L[t] = { s: T.s, m: T.m.slice(), sb: T.sb.slice() }; L.pos[t] = JSON.parse(JSON.stringify(P.pos[t])); L.gids[t] = g.id;\n    }\n    if (!hand.length) L.sig = planSig(P); // with a team left out, the card keeps saying the plan isn't all in\n    w.lock = L;\n"),
    ("  flash = kept.length ? `Locked in. Team ${kept.join(' and ')} already had results in the Elixir tab, so ${kept.length > 1 ? 'they were' : 'it was'} left as is.` : 'Locked in ✓ Both teams are in the Elixir tab with positions.';\n",
     "  flash = [n ? `✓ ${n === 2 ? 'Both teams are' : 'Team ' + ['A', 'B'].find(t => !kept.includes(t) && !hand.includes(t)) + ' is'} in 🧪 Games & results with times, subs and positions.` : '',\n"
     "    kept.length ? `Team ${kept.join(' and ')} already had results, so ${kept.length > 1 ? 'they were' : 'it was'} left as is.` : '',\n"
     "    hand.length ? `Team ${hand.join(' and ')} was changed in Games & results, so ${hand.length > 1 ? 'they were' : 'it was'} left as is. Tap 🔒 Lock in again to replace ${hand.length > 1 ? 'them' : 'it'} with this plan.` : ''].filter(Boolean).join(' ');\n"),
    ("<section class=\"card\"><h2>Lock in</h2>${L && L.pos && JSON.stringify(L.pos) !== JSON.stringify(P.pos) ? '<p class=\"owarn\">Spots changed since you locked in. Lock in again to update the Elixir tab.</p>' : ''}<p class=\"note\">Saves both teams, subs and positions to the Elixir tab’s record book, and keeps this roster in the archive.${L ? ' Locking in again replaces the earlier roster unless results are already in.' : ''}</p><div class=\"row\"><button class=\"btn\" data-oa=\"lock\">🔒 ${L ? 'Lock in again' : 'Lock in these teams'}</button>${L ? '<button class=\"btn alt\" data-oa=\"toeli\">Open Elixir tab</button>' : ''}</div></section>",
     "<section class=\"card\"><h2>🧪 Games & results</h2>${!L || lockSig(L) !== planSig(P) ? '<p class=\"owarn\">This plan isn’t in Games & results yet. Tap 🔒 Lock in again to put it there.</p>' : ''}<p class=\"note\">Whenever you make or change the plan, both teams go into Games & results by themselves, with times, subs and positions, and the roster is kept in the archive. A team that already has results, or that was changed in Games & results, is left as is. 🔒 Lock in again replaces it with this plan, unless results are in.</p><div class=\"row\"><button class=\"btn alt\" data-oa=\"lock\">🔒 Lock in again</button><button class=\"btn\" data-oa=\"toeli\">Open Games & results</button></div></section>"),
    # 25 Dec: the team builder's history uses told() since 24 Dec (🙋 told us), but it only lived in Elixir, so a plan with any
    # results saved stopped with "told is not defined" (Update now, Generate). The team builder gets its own copy.
    ("const hasRes = g => ",
     "const told = (g, id) => (g.ex || []).includes(id); // the same as Elixir's (🙋 told us)\nconst hasRes = g => "),
    # 28 Dec: the size of a team (these two were typed straight into site/lead.js at first; kept here so a rebuild doesn't lose them)
    ("const caps = () => ({ m: num(O.cfg.cap) || 0, s: num(O.cfg.subCap) || 0 });",
     "const caps = () => ({ m: num(O.cfg.cap) || 20, s: num(O.cfg.subCap) || 10 }); // Blue confirmed 28 Dec: 20 a team plus 10 subs"),
    ("The team size limit isn’t confirmed yet, so there’s no cap unless you set one. Extra mains", "Each team has 20 main spots and 10 sub spots. Extra mains"),
    ('value="${esc(O.cfg.cap ?? \'\')}" placeholder="no limit"', 'value="${esc(O.cfg.cap ?? \'\')}" placeholder="20"'),
    ('value="${esc(O.cfg.subCap ?? \'\')}" placeholder="no limit"', 'value="${esc(O.cfg.subCap ?? \'\')}" placeholder="10"'),
    # 31 Dec, a PRSM leader: "the app auto makes team A 0900 and team B 1800 and i dont know how to change that". Leaders pick how
    # many teams play (2 or 1) and which time each one gets, also once the times are locked. A plan's pair is [Team A's time, Team B's time]
    # in any order, or [the one time] with an empty Team B (s: '').
    ("// ---------- the plan ----------\n", TEAMS_JS + "// ---------- the plan ----------\n"),
    ("Bm: mA + mB ? Math.abs(mA - mB) / (mA + mB) : 0, Bc: Math.abs(T.A.m.length - T.B.m.length),",
     "Bm: pair.length > 1 && mA + mB ? Math.abs(mA - mB) / (mA + mB) : 0, Bc: pair.length > 1 ? Math.abs(T.A.m.length - T.B.m.length) : 0,"),
    ("  const all = cands(k), res = PAIRS.map(pr => solve(k, pr, all));\n",
     "  const one = force ? force.length < 2 : !!wR(k).one, set = pr => pr.slice().sort().join();\n"
     "  const all = cands(k), res = (one ? SL.map(([s]) => [s]) : PAIRS).map(pr => solve(k, pr, all));\n"),
    ("  const pick = force ? res.find(r => r.pair.join() === force.join()) || best : best;\n"
     "  const T = pick.T, ids = l => l.map(c => c.id);\n"
     "  const A = { s: pick.pair[0], m: ids(T.A.m), sb: ids(T.A.s) }, Bt = { s: pick.pair[1], m: ids(T.B.m), sb: ids(T.B.s) };\n"
     "  const pA = posFor(A.m, A.sb), pB = posFor(Bt.m, Bt.sb);\n",
     "  const pick = force ? res.find(r => set(r.pair) === set(force)) || best : best;\n"
     "  const rev = !!force && force.length > 1 && force[0] > force[1], pair = rev ? pick.pair.slice().reverse() : pick.pair, prOf = r => r === pick ? pair : r.pair; // rev: Team A plays the later time\n"
     "  const T = rev ? { A: pick.T.B, B: pick.T.A } : pick.T, ids = l => l.map(c => c.id);\n"
     "  const A = { s: pair[0], m: ids(T.A.m), sb: ids(T.A.s) }, Bt = { s: pair[1] || '', m: ids(T.B.m), sb: ids(T.B.s) };\n"
     "  const pA = posFor(A.m, A.sb), pB = Bt.s ? posFor(Bt.m, Bt.sb) : { pos: {}, why: {} };\n"),
    ("    at: now(), sig: sigOf(k), pair: pick.pair, forced: !!force && best !== pick, best: best.pair,",
     "    at: now(), sig: sigOf(k), pair, forced: !!force && best !== pick, best: prOf(best),"),
    ("    alt: res.map(r => ({ pair: r.pair, n: r.n,", "    alt: res.map(r => ({ pair: prOf(r), n: r.n,"),
    ("Bm: +r.Bm.toFixed(3), mA: r.mA, mB: r.mB,", "Bm: +r.Bm.toFixed(3), mA: rev && r === pick ? r.mB : r.mA, mB: rev && r === pick ? r.mA : r.mB,"),
    # texts
    ("  const L = ['ELIXIR TEAMS', fDay(k), ''];\n  for (const t of ['A', 'B']) {", "  const L = [TM(P).length > 1 ? 'ELIXIR TEAMS' : 'ELIXIR TEAM', fDay(k), ''];\n  for (const t of TM(P)) {"),
    ("  const L = ['How Elixir times and teams are picked',\n    '- We play 2 of the 3 times (9:00, 18:00, 23:00 server time) and pick the 2 that get the most people actually playing.',\n",
     "  const one = !!P && TM(P).length < 2;\n  const L = ['How Elixir times and teams are picked',\n"
     "    one ? '- This week we play 1 of the 3 times (9:00, 18:00, 23:00 server time) and pick the one that gets the most people actually playing.' : '- We play 2 of the 3 times (9:00, 18:00, 23:00 server time) and pick the 2 that get the most people actually playing.',\n"),
    ("    '- Everyone plays once. If you can make both times, you go wherever keeps the two teams even.',\n",
     "    ...(one ? [] : ['- Everyone plays once. If you can make both times, you go wherever keeps the two teams even.']),\n"),
    ("    '- After attendance we split Might evenly so both teams have a real shot. Rank only breaks ties.',\n",
     "    ...(one ? [] : ['- After attendance we split Might evenly so both teams have a real shot. Rank only breaks ties.']),\n"),
    ("  if (P) L.push('', `This week: ${TT[P.A.s]} (Team A) and ${TT[P.B.s]} (Team B), ",
     "  if (P) L.push('', `This week: ${one ? `one team at ${TT[P.A.s]}` : `${TT[P.A.s]} (Team A) and ${TT[P.B.s]} (Team B)`}, "),
    ("`${TT[P.A.s]} Team A + ${TT[P.B.s]} Team B${P.forced ? ' (picked by you)' : ''}`, '', 'Why these times'];",
     "`${TM(P).map(t => `${TT[P[t].s]} Team ${t}`).join(' + ')}${P.forced ? ' (picked by you)' : ''}`, '', TM(P).length > 1 ? 'Why these times' : 'Why this time'];"),
    ("L.push(`- ${TT[a.pair[0]]} + ${TT[a.pair[1]]}: ${a.n} in", "L.push(`- ${pTxt(a.pair)}: ${a.n} in"),
    ("  if (P.forced) L.push(`- The tool’s pick was ${TT[P.best[0]]} + ${TT[P.best[1]]}.`);\n", "  if (P.forced) L.push(`- The tool’s pick was ${pTxt(P.best)}.`);\n"),
    ("if (r && Math.abs(r.P1 - ch.P1) <= .25) L.push(`- ${TT[r.pair[0]]} + ${TT[r.pair[1]]} was level", "if (r && a2(P) && Math.abs(r.P1 - ch.P1) <= .25) L.push(`- ${pTxt(r.pair)} was level"),
    ("  L.push('', 'Team split', `- Might:", "  if (!a2(P)) L.push('', `Might ${fM(mA)}, average reliability ${ra(P.A.m)}`);\n  else L.push('', 'Team split', `- Might:"),
    ("`, ${a.left.length} only signed up for the other time`", "`, ${a.left.length} only signed up for ${a2(P) ? 'the other time' : 'other times'}`"),
    ("  if (team) { if (!P) return { bad: raw, why: 'Generate a plan first so Team A and B have times' }; ",
     "  if (team) { if (!P) return { bad: raw, why: 'Generate a plan first so Team A and B have times' }; if (!P[team].s) return { bad: raw, why: 'There’s only one team this week' }; "),
    ("(w.plan ? `planned ${TT[w.plan.pair[0]]} + ${TT[w.plan.pair[1]]}` : 'sign-ups only')", "(w.plan ? `planned ${pTxt(w.plan.pair)}` : 'sign-ups only')"),
    ("Plan: ${TT[w.plan.pair[0]]} + ${TT[w.plan.pair[1]]}${L ?", "Plan: ${pTxt(w.plan.pair)}${L ?"),
    ("    `- Teams are set ${DN[dow(add(k, -2))]} 08:00 server time.`];", "    `- Teams are set ${DN[dow(add(k, -2))]} 17:00 server time.`];"),
    # the plan page
    ("<td>${TT[a.pair[0]]} + ${TT[a.pair[1]]}${a.pair.join() === P.best.join()", "<td>${pTxt(a.pair)}${a.pair.join() === P.best.join()"),
    ("<td class=\"n\">${a.mA + a.mB ? Math.round(a.mA / (a.mA + a.mB) * 100) + '/' + Math.round(a.mB / (a.mA + a.mB) * 100) : '–'}</td>",
     "<td class=\"n\">${!a2(P) ? fM(a.mA) : a.mA + a.mB ? Math.round(a.mA / (a.mA + a.mB) * 100) + '/' + Math.round(a.mB / (a.mA + a.mB) * 100) : '–'}</td>"),
    ("<h2 class=\"obig\">${TT[P.A.s]} <span>+</span> ${TT[P.B.s]}</h2>", "<h2 class=\"obig\">${TM(P).map(t => TT[P[t].s]).join(' <span>+</span> ')}</h2>"),
    ("`Picked by you (the tool’s pick was ${TT[P.best[0]]} + ${TT[P.best[1]]}). `", "`Picked by you (the tool’s pick was ${pTxt(P.best)}). `"),
    ("expected to show. Might ${Math.round(mA / tot * 100)}/${Math.round(mB / tot * 100)}.</p>", "expected to show. ${a2(P) ? `Might ${Math.round(mA / tot * 100)}/${Math.round(mB / tot * 100)}` : 'One team this week'}.</p>"),
    ("<h2>All three pairs</h2>", "<h2>${a2(P) ? 'All three pairs' : 'All three times'}</h2>"),
    ("<th class=\"n\">Might A/B</th>", "<th class=\"n\">${a2(P) ? 'Might A/B' : 'Might'}</th>"),
    (" Ties go to the more even Might split, then rank.</p>", "${a2(P) ? ' Ties go to the more even Might split, then rank.' : ''}</p>"),
    ("<div class=\"oteams\">${teamCard(P, 'A')}${teamCard(P, 'B')}</div>", "<div class=\"oteams\">${TM(P).map(t => teamCard(P, t)).join('')}</div>"),
    ("Whenever you make or change the plan, both teams go into Games & results by themselves, with times, subs and positions, and the roster is kept in the archive.",
     "Whenever you make or change the plan, it goes into Games & results by itself, with times, subs and positions, and the roster is kept in the archive."),
    ("<p class=\"note\">Why this pair and split beat the others.</p>", "<p class=\"note\">Why this pick beat the others.</p>"),
    (".map(s => TT[s]).join('')} (no team this week)`", ".map(s => TT[s]).join(' or ')} (no team this week)`"),
    ("<div class=\"otg ow\">${['A', 'B'].flatMap(t => ['main', 'sub']", "<div class=\"otg ow\">${TM(P).flatMap(t => ['main', 'sub']"),
    # into Games & results: with one team, Team B's game goes away again if it's still just what this plan wrote
    ("let autoBusy = false;\nconst change = fn => { ctx.change(fn); if (!autoBusy) autoLock(); };\n",
     "let autoBusy = false;\nconst change = fn => { ctx.change(fn, autoBusy); if (!autoBusy) autoLock(); }; // autoBusy: part of the change just made, so one Undo takes back both\n"),
    ("todo = ['A', 'B'].filter(t => { const g = games().find(x => x.date === W && x.team === t); return !(g && (g.res",
     "todo = ['A', 'B'].filter(t => { const g = games().find(x => x.date === W && x.team === t); if (!P[t].s) return !!g && !g.res && !(g.pl || []).length && asLocked(g, L0, t); return !(g && (g.res"),
    ("const kept = [], hand = []; let n = 0;\n", "const kept = [], hand = [], gone = []; let n = 0;\n"),
    ("      const T = P[t]; let g = E.games.find(x => x.date === W && x.team === t);\n",
     "      const T = P[t]; let g = E.games.find(x => x.date === W && x.team === t);\n"
     "      if (!T.s) { if (g) { if (g.res || g.pl.length) { kept.push(t); keep(t); } else if (auto && !asLocked(g, L0, t)) { hand.push(t); keep(t); } else { E.games.splice(E.games.indexOf(g), 1); gone.push(t); } } continue; } // not playing this week\n"),
    ("    hand.length ? `Team ${hand.join(' and ')} was changed",
     "    gone.length ? `Team ${gone.join(' and ')} is taken out of Games & results.` : '',\n    hand.length ? `Team ${hand.join(' and ')} was changed"),
    ("  else if (a === 'force') { const pr = v.split(','); change(",
     "  else if (a === 'tnum') setTeams(+v);\n  else if (a === 'tset') setTime(v, b.dataset.s);\n  else if (a === 'tmopen') { tmOpen = !tmOpen; render(); }\n"
     "  else if (a === 'force' && wR(W).tlock) setTimes(v.split(','));\n  else if (a === 'force') { const pr = v.split(','); change("),
    # Blue, 2 Jan: "maybe put the 1/2 at the end of the msg, not the start" (same as the daily mail, p10 mailParts)
    ("out.map((c, i) => `(${i + 1}/${out.length})\\n` + c.join('\\n').trim());", "out.map((c, i) => c.join('\\n').trim() + `\\n\\n(${i + 1}/${out.length})`);"),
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
# the app's own .tg (a list of tick boxes in extra.css) made these buttons a grid, so their words sat at the top
css += '#opt .tg{display:inline-flex;align-items:center;justify-content:center}'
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
