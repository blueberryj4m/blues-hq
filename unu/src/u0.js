// ---------- Unu HQ (forked from Blue's HQ, 21 Dec 2026): the R5's look and names, applied before anything draws ----------
// The R5 changes them in the app (Leaders → ⚙️ Settings); the server keeps them in docs 'all'/'look' and hands them out to
// everyone, even before login (op 'look'). The last copy is kept on the phone so the app opens in the right colours straight away.
const THEMES = {
  espresso: ['Espresso', '#7a2e3a', { bg: '#f2ece3', card: '#fbf8f2', ink: '#2a1e19', soft: '#7b6b60', line: '#e2d7c9', sky: '#4a3328', skyd: '#3a2820', skyt: '#ede4d8', esp: '#2a1e19', cream: '#efe6da', gold: '#c8a97e' }],
  midnight: ['Midnight', '#3d5a9e', { bg: '#eceff5', card: '#f9fafc', ink: '#161c2b', soft: '#5f6880', line: '#d9deea', sky: '#26314d', skyd: '#1b2440', skyt: '#e1e6f1', esp: '#141a2c', cream: '#e6e9f2', gold: '#9fb3e0' }],
  forest: ['Forest', '#4f6b47', { bg: '#ebf0e6', card: '#f8faf5', ink: '#1d2a1d', soft: '#5e6e5c', line: '#d6e0cf', sky: '#2f4a2f', skyd: '#233a23', skyt: '#e0e9d9', esp: '#1c2b1c', cream: '#e4ecdc', gold: '#b7c98f' }],
  ocean: ['Ocean', '#1f6f86', { bg: '#e7f0f3', card: '#f7fbfc', ink: '#13262e', soft: '#557079', line: '#cfe0e5', sky: '#1f4b5b', skyd: '#163c49', skyt: '#dbeaef', esp: '#10303b', cream: '#e0edf1', gold: '#8ccbd9' }],
  rose: ['Rose', '#a3405a', { bg: '#f6ecee', card: '#fdf8f9', ink: '#2e1a20', soft: '#82646d', line: '#ecd8dd', sky: '#6b2c3e', skyd: '#561f31', skyt: '#f3e2e6', esp: '#3a1622', cream: '#f5e5e9', gold: '#e2a6b6' }],
  sand: ['Sand', '#9a6b12', { bg: '#f4efe2', card: '#fdfaf2', ink: '#2d2615', soft: '#7c7155', line: '#e7dcc1', sky: '#6b5626', skyd: '#57461c', skyt: '#efe6cf', esp: '#3a2f12', cream: '#f1e8d2', gold: '#d8b866' }],
  slate: ['Slate', '#4d6170', { bg: '#eef0f1', card: '#fafbfb', ink: '#22272b', soft: '#69737b', line: '#dde1e4', sky: '#3c464e', skyd: '#2e373e', skyt: '#e5e9ec', esp: '#22292f', cream: '#e9ecee', gold: '#b4bec6' }],
  plum: ['Plum', '#6b3f8e', { bg: '#f1ecf4', card: '#fbf8fc', ink: '#251a2e', soft: '#75677f', line: '#e2d9e8', sky: '#4b2e62', skyd: '#3c2350', skyt: '#ebe2f1', esp: '#2a1a38', cream: '#eee6f3', gold: '#c4a6dd' }]
};
// what each part of the app is called, and what can be switched off (Settings → Features)
const FEATS = [['caravan', '🐪 Caravan'], ['elixir', '🧪 Elixir Scramble'], ['cheese', '🧀 Cheese Thief picks'], ['checklist', '✅ Daily checklist'], ['minister', '👑 Minister timing'], ['timers', '⏱️ My timers'], ['repeat', '🔁 Repeating timers'], ['guides', '📘 Guides tab'], ['xguides', '🌐 External guides'], ['bb', '⚔️ Battle Builder link'], ['tech', '🏛️ Alliance tech'], ['stats', '📊 Leaders’ stats'], ['help', '🧑‍🏫 Who needs help']];
const BR0 = { app: 'UnU HQ', al: 'UnU', tag: 'UnU', r5: 'R5', r5n: '', greet: '', motto: '', welcome: '', rules: '', pick: '17:00', pickEnd: '', cheese0: '', ev: [], theme: 'espresso', accent: '', logo: '', discord: '', ranks: {}, feat: {}, tip: { on: false, url: '', text: '' }, blueGuides: true, lang: '' };
let BR = (() => { try { return { ...BR0, ...(JSON.parse(localStorage.getItem('uhq.look') || '{}') || {}) }; } catch { return { ...BR0 }; } })(), BR_REV = 0;
let BRAND = BR.app;
const feat = k => !(BR.feat && BR.feat[k] === false);
const r5Who = () => BR.r5n || `the ${BR.r5 || 'R5'}`; // "the R5", or the name they picked
const rankName = r => { const k = (String(r || '').match(/^R\d/) || [''])[0]; return (k && BR.ranks && BR.ranks[k]) || k || r || ''; };
function mixHex(a, b, w) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v * (1 - w) + y[i] * w).toString(16).padStart(2, '0')).join(''); }
function applyLook(v, rev) {
  if (v) { BR = { ...BR0, ...v, tip: { ...BR0.tip, ...(v.tip || {}) } }; try { localStorage.setItem('uhq.look', JSON.stringify(BR)); } catch {} }
  if (rev != null) BR_REV = rev;
  BRAND = BR.app || BR0.app;
  const th = THEMES[BR.theme] || THEMES.espresso, acc = /^#[0-9a-f]{6}$/i.test(BR.accent || '') ? BR.accent : th[1], rs = document.documentElement.style;
  for (const [k, x] of Object.entries(th[2])) rs.setProperty('--' + k, x);
  for (const k of Object.keys(SRV)) if (k !== '376') delete SRV[k];
  Object.assign(SRV['376'], { al: BR.tag || BR0.tag, name: BR.al || BR.tag || BR0.al, pick: BR.pick || '17:00', pickEnd: BR.pickEnd || '', color: acc, tint: mixHex(acc, '#ffffff', 0.88), page: '', uid: '' });
  if (BR.cheese0) SRV['376'].cheese0 = BR.cheese0;
  document.title = BRAND;
  const m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m) m.content = BRAND;
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = th[2].esp;
  if (BR.logo) { const ic = document.querySelector('link[rel="icon"]'), at = document.querySelector('link[rel="apple-touch-icon"]'); if (ic) ic.href = BR.logo; if (at) at.href = BR.logo; }
}
// leaders set this week's duel opponent, "no KvK" and Canyon/Hunt weeks (docs 'opp': {weeks: {<Sunday>: {s, noKvk, canyonOff, hunt}}})
function applyOpp(v) {
  const W = (v && v.weeks) || {};
  CANYON_OFF['376'] = Object.keys(W).filter(w => W[w].canyonOff).map(w => add(w, 2));
  HUNT_ON['376'] = Object.keys(W).filter(w => W[w].hunt).map(w => add(w, 2));
}
applyLook();
// ---------- the R5's event timetable (Settings → 📅 Events; Blue, 21 Dec: UnU starts blank and adds its own) ----------
// Each event: { id, e (emoji), n (name), t ('HH:MM' server time, or '' for all day), rep ('wk' on days 0–6 | '2d' every 2nd day from 'from' | 'once' on 'from'), note }.
// It feeds Today, Events, the daily checklist, Cheese Thief picks (any event named "Cheese…") and the build's event pings.
const EVREP = { wk: 'Every week', '2d': 'Every 2nd day', once: 'One day' };
function unuEvOn(x, k) {
  if (x.rep === 'once') return x.from === k;
  if (x.rep === '2d') { if (!x.from) return false; const n = Math.round((kd(k) - kd(x.from)) / 864e5); return ((n % 2) + 2) % 2 === 0; }
  return (x.days || []).includes(dow(k));
}
function unuEvents(k) {
  const tags = [], rows = [];
  for (const x of BR.ev || []) {
    if (!x || !x.n || !unuEvOn(x, k)) continue;
    const e = x.e || '📅', note = x.note || '';
    if (/^\d{1,2}:\d\d$/.test(x.t || '')) { const [h, m] = x.t.split(':').map(Number); rows.push({ h: h + m / 60, e, n: x.n, note }); } else tags.push({ e, n: x.n, note });
  }
  rows.sort((a, b) => a.h - b.h);
  return { tags, rows };
}
async function loadLook() {
  try { const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'look' }) }); const j = await r.json(); if (r.ok && j.look) { applyLook(j.look, j.rev); render(); } } catch {}
}
// the leaders' Caravan/Elixir tools (site/lead.js, Unu's copy) read the alliance's settings from here each time they open
const LEADPAL = { ink: '#4a2a0c', soft: '#86663f', tbd: '#bfa27a', bg1: '#fff7e2', bg2: '#ffe6b0', sun: 'rgba(255,200,40,.28)', acc: '#ffc828', onAcc: '#3d2400', main: '#d4600a', hill1: '#ffd98a', hill2: '#ffc760', cardT: '#fffbf0', line: '#f3dfb3', shadow: 'rgba(140,80,0,.14)', canopy: '#fff3d6', wheel: '#fff8e7', blush: '#ff9a6b' };
window.UNU_LEADCFG = () => ({ al: BR.tag || BR0.tag, srv: '376', brand: BRAND, logo: BR.logo || '', greet: BR.greet || 'everyone', other: '', pick: BR.pick || '17:00', pickEnd: BR.pickEnd || '', scene: 'dunes', week0date: '2026-12-06', week0: 'thief', cheese0: BR.cheese0 || SRV['376'].cheese0 || '2026-11-28', pal: { ...LEADPAL, main: (/^#[0-9a-f]{6}$/i.test(BR.accent || '') ? BR.accent : (THEMES[BR.theme] || THEMES.espresso)[1]) } });
