// ---------- Alliance tech (docs row 'research': leaders save, everyone reads) ----------
// Default order = the Alliance Tech rotation in the guide library (guides-progression.md): two passes over six nodes
// to Lv 3 then 6, then the Phase 2 nodes, then the first six to 8 and 10. Leaders can change the order (Edit plan).
const TECH_P1 = ['Research Speedup', 'Enhance Help', 'Fast Build', 'Fast Training', 'Rally Attack', 'Gathering Speedup'];
const TECH_DEF = [...TECH_P1.map(n => [n, 3]), ...TECH_P1.map(n => [n, 6]), ['Coordinates Training', 5], ['Heal Aid', 5], ['Crafting Techniques', 3], ['Troop March', 5], ['Garrison ATK & HP', 3], ['Barracks Expansion', 5], ...TECH_P1.map(n => [n, 8]), ...TECH_P1.map(n => [n, 10])];
const TECH_DEVN = new Set(['Auto Rally', 'Fast Build', 'Enhance Help', 'Gathering Speedup', 'Grain Output', 'Timber Output', 'Herb Output', 'Research Speedup', 'Research Upgrade', 'Grain Protection', 'Timber Protection', 'Herb Protection', 'Crafting Speedup', 'Crafting Techniques', 'Construction Cost']);
let tEdit = false, tMsg = '', tBusy = false, tAgain = false;
const techDoc = () => { const f = F(), d = f && f.docs && f.docs.research; return d && d.v ? d : null; };
function techState(v) {
  v = v || {}; const plan = Array.isArray(v.plan) && v.plan.length ? v.plan : TECH_DEF, lv = v.lv || {};
  const at = n => +lv[n] || 0, i = plan.findIndex(([n, to]) => at(n) < to);
  return { plan, lv, at, i, next: i < 0 ? null : plan[i], done: i < 0 ? plan.length : i };
}
const techNextTxt = () => { const d = techDoc(); if (!d) return ''; const s = techState(d.v); return s.next ? ` Next on the plan: ${s.next[0]} to Lv ${s.next[1]} (now Lv ${s.at(s.next[0])}).` : ''; };
function techCard() { // members: Alliance tab
  const d = techDoc(); if (!d) return ''; const s = techState(d.v);
  return `<section class="card"><h2>🏛️ Alliance tech</h2>${s.next ? `<p style="margin:0">We’re researching ⭐ <b>${esc(s.next[0])}</b> (Lv ${s.at(s.next[0])} → ${s.next[1]}).</p>` : '<p style="margin:0">Everything on our plan is done 🎉</p>'}<p class="note">Donate to alliance tech every day: it all goes into the ⭐ one. Leaders pick the order.</p></section>`;
}
function techView() { // leaders: Leaders → Tech
  const d = techDoc(), s = techState(d && d.v), can = ONLINE && isLead(), names = [...new Set(s.plan.map(p => p[0]).concat(Object.keys(s.lv)))];
  const tile = n => { const st = s.plan.filter(p => p[0] === n), top = st.length ? Math.max(...st.map(p => p[1])) : 0, on = s.next && s.next[0] === n;
    return `<div class="tt${on ? ' on' : ''}${top && s.at(n) >= top ? ' fin' : ''}"><b>${on ? '⭐ ' : ''}${esc(n)}</b><span class="small">Lv ${s.at(n)}${top ? ` <span class="muted">· plan ${top}</span>` : ''}</span>${can ? `<div class="tst"><button class="ib" data-tlv="${esc(n)}|-1" aria-label="${esc(n)} down one level"${s.at(n) ? '' : ' disabled'}>−</button><button class="ib" data-tlv="${esc(n)}|1" aria-label="${esc(n)} up one level">+</button></div>` : ''}</div>`; };
  const grp = (h, l) => l.length ? `<h3 class="sh">${h}</h3><div class="tgrid">${l.map(tile).join('')}</div>` : '';
  const pct = Math.round(100 * s.done / s.plan.length);
  const edit = tEdit ? `<div class="tedit"><label class="small" for="tplan">One step per line: name, level. Top line goes first.</label><textarea id="tplan" rows="10">${esc(s.plan.map(p => `${p[0]}, ${p[1]}`).join('\n'))}</textarea><div class="chips"><button class="btn sm" data-tsave>Save plan</button><button class="chip gbtn" data-tdef>Use the guide’s order</button><button class="chip gbtn" data-tedit>Cancel</button></div></div>` : '';
  return `<section class="card"><h2>🏛️ Alliance tech <small>${esc(SRV[SET.srv].al)}</small></h2>
${s.next ? `<div class="tnext">⭐ Next: <b>${esc(s.next[0])}</b> to Lv ${s.next[1]} <span class="muted small">now Lv ${s.at(s.next[0])}</span></div>` : '<div class="tnext">🎉 The whole plan is done.</div>'}
<div class="dbar" role="img" aria-label="${s.done} of ${s.plan.length} steps done"><i style="width:${pct}%"></i></div><p class="small muted" style="margin:4px 0 8px">${s.done} of ${s.plan.length} steps done${d && d.by ? ` · last change by ${esc((rolesDoc().names || {})[d.by] || d.by)}` : ''}</p>
<p class="small" style="margin:0 0 6px">Put the in-game ⭐ Recommended star on the ⭐ one. When a level finishes, tap + on it and the next step shows for everyone.${d ? '' : ' Set the levels you already have first.'}</p>${tMsg ? `<p class="small" style="color:var(--no)">${esc(tMsg)}</p>` : ''}
${grp('Development', names.filter(n => TECH_DEVN.has(n)))}${grp('War', names.filter(n => !TECH_DEVN.has(n)))}
<details class="tpl"><summary>Plan order (${s.plan.length} steps)</summary><ol class="small">${s.plan.map(([n, to], k) => `<li class="${s.at(n) >= to ? 'muted' : ''}${k === s.i ? ' on' : ''}">${s.at(n) >= to ? '✓ ' : k === s.i ? '⭐ ' : ''}${esc(n)} → Lv ${to}</li>`).join('')}</ol>${can && !tEdit ? '<button class="chip gbtn" data-tedit>✏️ Edit plan</button>' : ''}</details>${edit}
<p class="note">The tracker can’t see alliance tech, so levels here are what leaders enter. Default order from the alliance tech rotation in the guides.</p></section>`;
}
function techSave(v) {
  const f = F(); if (!f) return; f.docs = f.docs || {}; const cur = f.docs.research || { rev: undefined };
  f.docs.research = { ...cur, v, by: S.u }; tMsg = ''; render();
  if (tBusy) { tAgain = true; return; }
  tBusy = true;
  (async () => {
    try { const r = await api('put', { k: 'research', v: f.docs.research.v, rev: cur.rev }); f.docs.research.rev = r.rev; }
    catch (e) { tMsg = e.message; tAgain = false; try { const g = await api('doc', { k: 'research' }); f.docs.research = g.v ? { v: g.v, rev: g.rev, by: g.by } : undefined; } catch {} }
    tBusy = false; if (tAgain) { tAgain = false; techSave(f.docs.research.v); } else render();
  })();
}
function techClick(b) {
  const d = b.dataset;
  if (d.tlv) { const [n, s] = d.tlv.split('|'), v = JSON.parse(JSON.stringify((techDoc() || { v: {} }).v)); v.lv = v.lv || {}; v.lv[n] = Math.max(0, (+v.lv[n] || 0) + (+s)); techSave(v); return true; }
  if ('tedit' in d) { tEdit = !tEdit; render(); return true; }
  if ('tdef' in d) { const v = JSON.parse(JSON.stringify((techDoc() || { v: {} }).v)); delete v.plan; tEdit = false; techSave(v); return true; }
  if ('tsave' in d) { const plan = [], bad = []; for (const ln of ($('#tplan').value || '').split('\n')) { const t = ln.trim(); if (!t) continue; const m = t.match(/^(.+?)[\s,→>-]+(?:lv\.?\s*)?(\d{1,2})$/i); if (m) plan.push([m[1].trim().slice(0, 40), +m[2]]); else bad.push(t); }
    if (bad.length || !plan.length) { tMsg = bad.length ? `I couldn’t read: ${bad.slice(0, 3).join(' · ')}. Write each line as name, level.` : 'The plan is empty.'; render(); return true; }
    const v = JSON.parse(JSON.stringify((techDoc() || { v: {} }).v)); v.plan = plan.slice(0, 120); tEdit = false; techSave(v); return true; }
  return false;
}

// ---------- Stats (leaders): from the daily build's roster ----------
function statsView() {
  const L = S.LD[SET.srv], R = (L && L.roster) || [], cfg = SRV[SET.srv]; if (!R.length) return '<section class="card"><p class="muted">No roster yet.</p></section>';
  const mi = R.map(r => +r[3] || 0).sort((a, b) => a - b), mid = mi[Math.floor(mi.length / 2)], sum = mi.reduce((a, b) => a + b, 0);
  const g7 = R.filter(r => r[7] != null), grow = g7.reduce((a, r) => a + r[7], 0), act = R.filter(r => (+r[5] || 0) > 0).length;
  const top = (l, f, n = 5) => l.filter(r => f(r) != null && f(r) > 0).sort((a, b) => f(b) - f(a)).slice(0, n);
  const li = (l, f, fmt) => l.length ? `<ol class="small sl">${l.map(r => `<li><span>${esc(r[1])}</span><b>${fmt(f(r))}</b></li>`).join('')}</ol>` : '<p class="small muted" style="margin:0">No numbers yet.</p>';
  const don = r => (r[15] || [])[1], hon = r => (r[15] || [])[0], quiet = R.filter(r => !(+r[5] > 0)), ranks = [5, 4, 3, 2, 1].map(k => [k, R.filter(r => String(r[2]).startsWith('R' + k)).length]);
  const hasDon = R.some(r => don(r) != null || hon(r) != null);
  return `<section class="card"><h2>📊 ${esc(cfg.al)} at a glance <small>${fd(today())}</small></h2><div class="kgrid">${kt(R.length, 'members')}${kt(fm(sum), 'total might')}${kt(fm(mid), 'middle player')}${kt(g7.length ? (grow >= 0 ? '+' : '') + fm(grow) : '–', 'might in 7 days')}${kt(`${act}/${R.length}`, 'active this week')}${kt(ranks.map(x => x[1]).slice(0, 2).join(' / '), 'R5 / R4')}</div><p class="small muted" style="margin:8px 0 0">Ranks: ${ranks.map(([k, n]) => `R${k} ${n}`).join(' · ')}</p></section>
<section class="card"><h2>📈 Biggest growth <small>might, last 7 days</small></h2>${li(top(R, r => r[7]), r => r[7], x => '+' + fm(x))}</section>
${hasDon ? `<section class="card"><h2>🏛️ Top donors <small>today, at the last update</small></h2><div class="sg"><div><h3 class="sh">Alliance tech</h3>${li(top(R, don), don, nf)}</div><div><h3 class="sh">Honor</h3>${li(top(R, hon), hon, nf)}</div></div><p class="note">The tracker only gives today’s totals, so this resets each day.</p></section>` : ''}
<section class="card"><h2>⚔️ Strongest <small>might</small></h2>${li(top(R, r => +r[3]), r => +r[3], fm)}</section>
<section class="card"><details><summary><b>😴 No activity this week (${quiet.length})</b></summary><p class="small" style="margin:8px 0 0">${quiet.length ? quiet.sort((a, b) => b[3] - a[3]).map(r => esc(r[1])).join(', ') : 'Everyone has done something this week 🎉'}</p></details><p class="note">The tracker can’t see duel, KvK or event points, so contribution here means might growth, activity and donations.</p></section>`;
}

// ---------- Battle Builder hand-off ----------
// The Battle Builder (blueberryj4m.github.io/battle-builder) is on the same site, so it shares this device's storage. It reads
// bhq.bb.v1 and fills a save's hero levels and stars from it (its v29). Only the logged-in member's own accounts go in.
const BB_URL = 'https://blueberryj4m.github.io/battle-builder/';
function bbSync() {
  if (!S || !S.me) return;
  const accs = {};
  for (const [sv, m] of Object.entries(S.me)) if (m && m.bb && m.bb.uid && Array.isArray(m.bb.sq) && m.bb.sq.length) accs[sv] = { uid: String(m.bb.uid), name: m.name, srv: sv, at: m.bb.at || S.built || null, sq: m.bb.sq };
  if (!Object.keys(accs).length) return;
  const v = JSON.stringify({ v: 1, at: S.built || null, cur: SET.srv, accs });
  try { if (localStorage.getItem('bhq.bb.v1') !== v) localStorage.setItem('bhq.bb.v1', v); } catch {}
}
