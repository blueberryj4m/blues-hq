// ---------- Alliance tech (docs row 'research': leaders save, everyone reads) ----------
// Default order = the alliance research guide (guides/prompts/alliance-tech-plan.json, 23 Dec): Auto Rally, six nodes to Lv 3 then 6,
// the Phase 2 nodes, all 13 to Lv 8 and 10, then the other 16 to 10. Leaders can change the order (Edit plan).
// All 30 in-game names, in the in-game tree order (Blue's DEN screenshots, 23 Dec: "it doesn’t seem to have all the options on the app").
const TECH_DEV = ["Auto Rally", "Fast Build", "Enhance Help", "Gathering Speedup", "Grain Output", "Timber Output", "Herb Output", "Research Speedup", "Research Upgrade", "Grain Protection", "Timber Protection", "Herb Protection", "Crafting Speedup", "Crafting Technique", "Construction Cost"];
const TECH_WAR = ["Troop Load", "Fast Training", "Coordinated Training", "Garrison Speedup", "March Aid", "Quick Garrison", "Troop March", "Rally HP", "Rally Attack", "Rally Defense", "Heal Aid", "Garrison HP", "Garrison Attack", "Garrison Defense", "Barracks Expansion"];
const TECH_DEF = [["Auto Rally", 1], ["Research Speedup", 3], ["Enhance Help", 3], ["Construction Cost", 3], ["Fast Build", 3], ["Fast Training", 3], ["Rally Attack", 3], ["Gathering Speedup", 3], ["Research Speedup", 6], ["Enhance Help", 6], ["Construction Cost", 6], ["Fast Build", 6], ["Fast Training", 6], ["Rally Attack", 6], ["Gathering Speedup", 6], ["Coordinated Training", 5], ["Heal Aid", 5], ["Crafting Technique", 3], ["Troop March", 5], ["Garrison Attack", 3], ["Garrison HP", 3], ["Barracks Expansion", 5], ["Research Speedup", 8], ["Enhance Help", 8], ["Construction Cost", 8], ["Fast Build", 8], ["Fast Training", 8], ["Rally Attack", 8], ["Gathering Speedup", 8], ["Coordinated Training", 8], ["Heal Aid", 8], ["Crafting Technique", 8], ["Troop March", 8], ["Garrison Attack", 8], ["Garrison HP", 8], ["Barracks Expansion", 8], ["Research Speedup", 10], ["Enhance Help", 10], ["Construction Cost", 10], ["Fast Build", 10], ["Fast Training", 10], ["Rally Attack", 10], ["Gathering Speedup", 10], ["Coordinated Training", 10], ["Heal Aid", 10], ["Crafting Technique", 10], ["Troop March", 10], ["Garrison Attack", 10], ["Garrison HP", 10], ["Barracks Expansion", 10], ["Herb Output", 10], ["Research Upgrade", 10], ["Rally HP", 10], ["Rally Defense", 10], ["Garrison Defense", 10], ["Quick Garrison", 10], ["Grain Output", 10], ["Timber Output", 10], ["Crafting Speedup", 10], ["Troop Load", 10], ["March Aid", 10], ["Garrison Speedup", 10], ["Herb Protection", 10], ["Timber Protection", 10], ["Grain Protection", 10]];
const TECH_DEVN = new Set(TECH_DEV), TECH_MAX = n => n === 'Auto Rally' ? 1 : 10;
// names the app used before 23 Dec → the in-game names (one old tile was two techs)
const TECH_REN = { 'Coordinates Training': ['Coordinated Training'], 'Crafting Techniques': ['Crafting Technique'], 'Garrison ATK & HP': ['Garrison Attack', 'Garrison HP'] };
function techNorm(v) {
  v = JSON.parse(JSON.stringify(v || {})); const lv = v.lv = v.lv || {};
  for (const [o, ns] of Object.entries(TECH_REN)) if (o in lv) { ns.forEach(n => { if (!(n in lv)) lv[n] = lv[o]; }); delete lv[o]; }
  if (Array.isArray(v.plan)) v.plan = v.plan.flatMap(([n, to]) => (TECH_REN[n] || [n]).map(m => [m, to]));
  return v;
}
let tEdit = false, tMsg = '', tBusy = false, tAgain = false;
const techDoc = () => { const f = F(), d = f && f.docs && f.docs.research; return d && d.v ? d : null; };
function techState(v) {
  v = techNorm(v); const plan = Array.isArray(v.plan) && v.plan.length ? v.plan : TECH_DEF, lv = v.lv;
  const at = n => +lv[n] || 0, i = plan.findIndex(([n, to]) => at(n) < to);
  return { plan, lv, at, i, next: i < 0 ? null : plan[i], done: i < 0 ? plan.length : i };
}
const techNextTxt = () => { const d = techDoc(); if (!d) return ''; const s = techState(d.v); return s.next ? ` Next on the plan: ${s.next[0]} to Lv ${s.next[1]} (now Lv ${s.at(s.next[0])}).` : ''; };
// the alliance research guide, once it's in the app (Blue's picture, or a leader's upload with that title)
const techGuide = () => (typeof allG === 'function' ? allG() : []).find(g => g.id === 'alliance-research' || /alliance (research|tech)/i.test(g.t || g.title || ''));
function techCard() { // short version: the 👍 one and the donate reminder
  const d = techDoc(), s = techState(d && d.v);
  return `<section class="card"><h2>🏛️ Alliance tech</h2>${d && s.next ? `<p style="margin:0">We’re researching 👍 <b>${esc(s.next[0])}</b> (Lv ${s.at(s.next[0])} → ${s.next[1]}).</p>` : d ? '<p style="margin:0">Everything on our plan is done 🎉</p>' : '<p class="small muted" style="margin:0">Leaders haven’t put our tech levels in yet.</p>'}<p class="note">Donate to alliance tech every day: give to the one with the red 👍 in game.</p></section>`;
}
function techView() { // Leaders → Tech (with + and −) and Alliance → Tech (read only for members)
  const d = techDoc(), s = techState(d && d.v), can = ONLINE && isLead(), tg = techGuide();
  const extra = [...new Set(s.plan.map(p => p[0]).concat(Object.keys(s.lv)))].filter(n => !TECH_DEVN.has(n) && !TECH_WAR.includes(n));
  const tile = n => { const st = s.plan.filter(p => p[0] === n), top = st.length ? Math.max(...st.map(p => p[1])) : 0, on = s.next && s.next[0] === n, mx = TECH_MAX(n);
    return `<div class="tt${on ? ' on' : ''}${s.at(n) >= mx ? ' fin' : ''}"><b>${on ? '👍 ' : ''}${esc(n)}</b><span class="small">Lv ${s.at(n)}${s.at(n) >= mx ? ' <span class="muted">· max</span>' : top && top < mx ? ` <span class="muted">· plan ${top}</span>` : ''}</span>${can ? `<div class="tst"><button class="ib" data-tlv="${esc(n)}|-1" aria-label="${esc(n)} down one level"${s.at(n) ? '' : ' disabled'}>−</button><button class="ib" data-tlv="${esc(n)}|1" aria-label="${esc(n)} up one level"${s.at(n) >= mx ? ' disabled' : ''}>+</button></div>` : ''}</div>`; };
  const grp = (h, l) => l.length ? `<h3 class="sh">${h}</h3><div class="tgrid">${l.map(tile).join('')}</div>` : '';
  const pct = Math.round(100 * s.done / s.plan.length);
  const edit = tEdit ? `<div class="tedit"><label class="small" for="tplan">One step per line: name, level. Top line goes first.</label><textarea id="tplan" rows="10">${esc(s.plan.map(p => `${p[0]}, ${p[1]}`).join('\n'))}</textarea><div class="chips"><button class="btn sm" data-tsave>Save plan</button><button class="chip gbtn" data-tdef>Use the guide’s order</button><button class="chip gbtn" data-tedit>Cancel</button></div></div>` : '';
  const how = can ? `In game, recommend the 👍 one (the red thumbs-up). When a level finishes, tap + on it and the next step shows for everyone.${d ? '' : ' Put in the levels you already have first.'}` : 'Donate to alliance tech every day and give to the one with the red 👍 in game. Leaders move the 👍 along as each level finishes.';
  return `<section class="card"><h2>🏛️ Alliance tech <small>${esc(SRV[SET.srv].al)}</small></h2>
${!d && !can ? '<p class="small muted" style="margin:0 0 8px">Leaders haven’t put our tech levels in yet, so this is the guide’s order from the start.</p>' : ''}${s.next ? `<div class="tnext">👍 Next: <b>${esc(s.next[0])}</b> to Lv ${s.next[1]} <span class="muted small">now Lv ${s.at(s.next[0])}</span></div>` : '<div class="tnext">🎉 The whole plan is done.</div>'}
<div class="dbar" role="img" aria-label="${s.done} of ${s.plan.length} steps done"><i style="width:${pct}%"></i></div><p class="small muted" style="margin:4px 0 8px">${s.done} of ${s.plan.length} steps done${d && d.by ? ` · last change by ${esc((rolesDoc().names || {})[d.by] || d.by)}` : ''}</p>
<p class="small" style="margin:0 0 6px">${how}</p>${tg ? `<div class="chips" style="margin:0 0 6px"><button class="chip gbtn gch" data-guide="${esc(tg.id)}">📘 Alliance tech guide</button></div>` : ''}${tMsg ? `<p class="small" style="color:var(--no)">${esc(tMsg)}</p>` : ''}
${grp('Development', TECH_DEV)}${grp('War', TECH_WAR)}${grp('Other', extra)}
<details class="tpl"><summary>Plan order (${s.plan.length} steps)</summary><ol class="small">${s.plan.map(([n, to], k) => `<li class="${s.at(n) >= to ? 'muted' : ''}${k === s.i ? ' on' : ''}">${s.at(n) >= to ? '✓ ' : k === s.i ? '👍 ' : ''}${esc(n)} → Lv ${to}</li>`).join('')}</ol>${can && !tEdit ? '<button class="chip gbtn" data-tedit>✏️ Edit plan</button>' : ''}</details>${edit}
<p class="note">${can ? 'The tracker can’t see alliance tech, so levels here are what leaders enter. ' : ''}Order from the alliance tech guide.</p></section>`;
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
  if (d.tlv) { const [n, s] = d.tlv.split('|'), v = techNorm((techDoc() || { v: {} }).v); v.lv[n] = Math.min(TECH_MAX(n), Math.max(0, (+v.lv[n] || 0) + (+s))); techSave(v); return true; }
  if ('tedit' in d) { tEdit = !tEdit; render(); return true; }
  if ('tdef' in d) { const v = techNorm((techDoc() || { v: {} }).v); delete v.plan; tEdit = false; techSave(v); return true; }
  if ('tsave' in d) { const plan = [], bad = []; for (const ln of ($('#tplan').value || '').split('\n')) { const t = ln.trim(); if (!t) continue; const m = t.match(/^(.+?)[\s,→>-]+(?:lv\.?\s*)?(\d{1,2})$/i); if (m) plan.push([m[1].trim().slice(0, 40), +m[2]]); else bad.push(t); }
    if (bad.length || !plan.length) { tMsg = bad.length ? `I couldn’t read: ${bad.slice(0, 3).join(' · ')}. Write each line as name, level.` : 'The plan is empty.'; render(); return true; }
    const v = techNorm((techDoc() || { v: {} }).v); v.plan = techNorm({ plan }).plan.slice(0, 120); tEdit = false; techSave(v); return true; }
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
${growCard(L, R)}
${allyMight(L)}
${hasDon ? `<section class="card"><h2>🏛️ Top donors <small>today, at the last update</small></h2><div class="sg"><div><h3 class="sh">Alliance tech</h3>${li(top(R, don), don, nf)}</div><div><h3 class="sh">Honor</h3>${li(top(R, hon), hon, nf)}</div></div><p class="note">The tracker only gives today’s totals, so this resets each day.</p></section>` : ''}
<section class="card"><h2>⚔️ Strongest <small>might</small></h2>${li(top(R, r => +r[3]), r => +r[3], fm)}</section>
<section class="card"><details><summary><b>😴 No activity this week (${quiet.length})</b></summary><p class="small" style="margin:8px 0 0">${quiet.length ? quiet.sort((a, b) => b[3] - a[3]).map(r => esc(r[1])).join(', ') : 'Everyone has done something this week 🎉'}</p></details><p class="note">The tracker can’t see AD, KvK or event points, so contribution here means might growth, activity and donations.</p></section>`;
}

// ---------- Squads over time (Blue, 30 Dec: "yes" to the last seen date, what went up, who grew the most and a might graph) ----------
// The tracker only updates a squad when it sees it, so each squad carries its own date (build.mjs: mains[n].seen, unix s).
const seenDay = t => { const d = new Date(t * 1000); return SET.local ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : dk(new Date(t * 1000 - 72e5)); };
const seenAgo = k => { const l = new Date(), t = SET.local ? `${l.getFullYear()}-${p2(l.getMonth() + 1)}-${p2(l.getDate())}` : today(), n = Math.max(0, Math.round((kd(t) - kd(k)) / 864e5)); return n < 1 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
const seenLine = t => t ? `<p class="small sqseen">👀 <span>Last seen ${fd(seenDay(t))}</span> <span class="muted">(${seenAgo(seenDay(t))})</span></p>` : '';
// the squads that aren't on show, each with its power and its own date
const otherSq = (m, sel) => { const l = m.sq.filter(q => q[0] !== sel && q[1] > 0), at = n => ((m.mains || {})[n] || {}).seen;
  return l.length ? `<ul class="plain osq">${l.map(q => `<li><span>Squad ${q[0]}</span><b>${fm(q[1])}</b><span class="muted">${at(q[0]) ? `seen ${fd(seenDay(at(q[0])))}` : ''}</span></li>`).join('')}</ul>` : ''; };

// might by day, from one tracker list a day (m.mh: [first day, [days after it, might], …]). Tap or slide along the line to read a day; the numbers are in the list under it too.
function dayGraph(H, label, more) {
  const vs = H.map(x => x[1]), x0 = +kd(H[0][0]), xw = (+kd(H[H.length - 1][0]) - x0) || 1, lo = Math.min(...vs), hi = Math.max(...vs);
  const raw = Math.max(hi - lo, hi * 0.01) / 2, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(f => f >= raw);
  const y0 = Math.floor(lo / step) * step, top = Math.ceil(hi / step) * step, yw = (top - y0) || 1, X = k => (kd(k) - x0) / xw * 100, Y = v => 100 - (v - y0) / yw * 100;
  const tk = []; for (let v = y0; v <= top + step / 2; v += step) tk.push(v);
  const yl = v => v >= 1e9 ? +(v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? +(v / 1e6).toFixed(step < 1e5 ? 2 : 1) + 'M' : fm(v), pts = H.map(([k, v]) => `${X(k).toFixed(2)},${Y(v).toFixed(2)}`), sum = vs[vs.length - 1] - vs[0], sg = n => (n >= 0 ? '+' : '−') + fm(Math.abs(n));
  return `<p class="small mgr" data-mgout><b>${sg(sum)}</b> <span class="muted">since ${fd(H[0][0])}</span></p>
<div class="mg" data-mg="${esc(JSON.stringify(H.map(x => x.slice(0, 2))))}" tabindex="0" role="img" aria-label="${label}"><div class="mgy" aria-hidden="true">${tk.map(v => `<span style="top:${Y(v).toFixed(2)}%">${yl(v)}</span>`).join('')}</div><div class="mgp"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${tk.map(v => `<line class="gl" x1="0" x2="100" y1="${Y(v).toFixed(2)}" y2="${Y(v).toFixed(2)}"/>`).join('')}<polygon points="0,100 ${pts.join(' ')} 100,100"/><polyline points="${pts.join(' ')}"/></svg><i class="mgc" hidden></i><i class="mgd" style="left:100%;top:${Y(vs[vs.length - 1]).toFixed(2)}%"></i></div></div>
<div class="mgx small muted"><span>${fd(H[0][0])}</span><span>${fd(H[H.length - 1][0])}</span></div>
<details class="small mgt"><summary>Every day</summary><table>${H.slice().reverse().map((x, i, A) => `<tr><td>${fd(x[0])}</td><td class="n">${more ? fm(x[1]) : nf(x[1])}</td><td class="n muted">${A[i + 1] ? sg(x[1] - A[i + 1][1]) : ''}</td>${more ? more(x) : ''}</tr>`).join('')}</table></details>`;
}
function mightCard(m) {
  const H = (m.mh || []).slice(1).map(([d, v]) => [add(m.mh[0], d), v]).slice(-14); if (H.length < 2) return '';
  return `<section class="card"><h2>📈 Your might</h2>${dayGraph(H, 'Your might each day')}</section>`;
}
// the alliance's might, joiners and leavers by day (leaders, in 📊 Stats). L.hist: [[day, might, members, joined, left], …] from the tracker
function allyMight(L) {
  const H = L.hist || []; if (H.length < 2) return '';
  const wk7 = H.slice(-7), n = i => wk7.reduce((a, x) => a + x[i], 0);
  return `<section class="card"><h2>📈 Alliance might</h2>${dayGraph(H, 'Alliance might each day', x => `<td class="n">${x[2]} 👥</td><td class="n muted">${[x[3] ? `+${x[3]}` : '', x[4] ? `−${x[4]}` : ''].filter(Boolean).join(' ')}</td>`)}<p class="small" style="margin:8px 0 0"><span>Last 7 days</span>: <span>${n(3)} joined</span> · <span>${n(4)} left</span></p><p class="note">When people join or leave, their might goes with them, so a big jump is often that.</p></section>`;
}
function mgMove(el, i) {
  const H = JSON.parse(el.dataset.mg), p = el.querySelector('.mgp'), c = p.querySelector('.mgc'), d = p.querySelector('.mgd'), out = el.parentElement.querySelector('[data-mgout]');
  i = Math.max(0, Math.min(H.length - 1, i)); el.dataset.i = i;
  const [x, y] = p.querySelector('polyline').getAttribute('points').split(' ')[i].split(',');
  c.hidden = false; c.style.left = d.style.left = x + '%'; d.style.top = y + '%';
  out.innerHTML = `<b>${nf(H[i][1])}</b> <span class="muted">${fd(H[i][0])}</span>`; try { i18nApply(out); } catch {}
}
const mgAt = (el, cx) => { const b = el.querySelector('.mgp').getBoundingClientRect(), f = (cx - b.left) / b.width * 100, xs = el.querySelector('polyline').getAttribute('points').split(' ').map(q => +q.split(',')[0]); let n = 0; xs.forEach((x, i) => { if (Math.abs(x - f) < Math.abs(xs[n] - f)) n = i; }); return n; };
for (const ev of ['pointerdown', 'pointermove']) document.addEventListener(ev, e => { const g = e.target.closest && e.target.closest('.mg'); if (g) mgMove(g, mgAt(g, e.clientX)); }, { passive: true });
document.addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('.mg'); if (!g || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); mgMove(g, (g.dataset.i == null ? JSON.parse(g.dataset.mg).length : +g.dataset.i) + (e.key === 'ArrowLeft' ? -1 : 1)); });

// what went up between two looks at your squads (m.up from build.mjs gains(); star steps: 5 = one star)
function gainCard(m) {
  const U = m.up; if (!U) return ''; const any = U.s.length || U.k > 0;
  const st = n => stars(Math.floor(n / 5), n % 5);
  const hs = U.h.map(([n, l0, l1, s0, s1, h0, h1]) => `<li><b>${esc(n)}</b><div class="upv">${l1 > l0 ? `<span>lv ${l0} → ${l1}</span>` : ''}${s1 > s0 ? `<span translate="no">${st(s0)} → ${st(s1)}</span>` : ''}${h0 != null && h1 > h0 ? `<span>Honor ${h0} → ${h1}</span>` : ''}</div></li>`);
  return `<section class="card"><h2>⬆️ What went up <small>since ${fd(U.since)}</small></h2>${any ? `<div class="chips">${U.s.map(q => `<span class="chip"><span>Squad ${q[0]}</span> <b>+${fm(q[1])}</b></span>`).join('')}${U.k > 0 ? `<span class="chip"><span>⚔️ Kills</span> <b>+${fm(U.k)}</b></span>` : ''}</div>` : ''}${hs.length ? `<ul class="plain upl">${hs.join('')}</ul>` : ''}${any || hs.length ? '' : '<p class="small muted" style="margin:0">Nothing new in your squads yet.</p>'}<p class="note">Counted from when the tracker saw your squads, so something you just upgraded can take a few days to show.</p></section>`;
}

// your place on the whole server (m.rk: [might, kills, strongest squad])
function srvRanks(m) {
  const k = m.rk; if (!k) return '';
  return `<h3 class="sh">🏅 On server ${SET.srv}</h3><div class="kgrid k3">${[['might', k[0]], ['kills', k[1]], ['strongest squad', k[2]]].filter(x => x[1]).map(x => kt('#' + nf(x[1]), x[0])).join('')}</div>`;
}

// ---------- 🐪 Past caravans (Blue, 30 Dec: "yep add all the stuff u find too"). a.cv from build.mjs caravans(), newest first ----------
let cvAll = false, cvR = 'most';
function pastCaravans(a, meN) {
  const T = a.cv || []; if (!T.length) return '';
  const mine = n => `<b${n === meN ? ' class="mine"' : ''}>${esc(n)}</b>`, foe = x => `<b translate="no">${x[1] ? `[${esc(x[1])}] ` : ''}${esc(x[0])}</b>${x[2] ? ` <span class="muted">S${esc(x[2])}</span>` : ''}`;
  const one = ([t, road, c, g, role, w, raids]) => { const on = w.flat(), got = raids.filter(x => x[3]), not = raids.filter(x => !x[3]);
    return `<li class="cvt"><div class="cvh"><b>${fd(seenDay(t))}</b> <span class="muted">${tms(t * 1000)}</span>${road ? ' <span class="tag us">on the road</span>' : ''}</div>
<div><span class="muted">Coachman</span> ${c ? mine(c) : '–'}${g ? ` · <span class="muted">${role === 'vip' ? 'VIP guest' : 'Guard'}</span> ${mine(g)}` : ''}</div>
${got.length ? `<div class="cvx">💥 <span>Plundered by</span> ${got.map(foe).join(', ')}</div>` : road ? '' : '<div class="cvok">🛡️ <span>Nobody plundered it</span></div>'}${not.length ? `<div class="small muted"><span>Tried and failed</span>: ${not.map(foe).join(', ')}</div>` : ''}
<details class="small" data-keep="cv${t}"><summary><span><span>${on.length} aboard</span>${on.includes(meN) ? ' · <b class="mine">you were on it</b>' : ''}</span></summary><div class="cvw">${w.map((x, i) => `<div><span class="muted">Wagon ${i + 1}</span> ${x.map(n => n === meN ? `<b class="mine">${esc(n)}</b>` : esc(n)).join(', ')}</div>`).join('')}</div></details></li>`; };
  const L = isLead() && S.LD ? S.LD[SET.srv] : null;
  return `<section class="card" id="pastcv"><h2>🐪 Past caravans</h2><ul class="plain cvl">${T.slice(0, cvAll ? 99 : 4).map(one).join('')}</ul>${T.length > 4 ? `<button class="btn alt sm" data-cvall>${cvAll ? 'Show fewer' : `Show all ${T.length}`}</button>` : ''}${L ? ridesBox(L) : ''}<p class="note">From the tracker, at each update. It keeps the last 30 days.</p></section>`;
}
// leaders: who boards the most, and who hasn't been aboard
function ridesBox(L) {
  const X = L.rides; if (!X || X.n < 3) return ''; // too few caravans on record yet to say who's missing out
  const R = L.roster.map(r => [r[1], ...((X.v[r[0]]) || [0, 0, 0, null])]), on = R.filter(x => x[1]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), off = R.filter(x => !x[1]);
  return `<details class="cvr" data-keep="cvrides"><summary><b>🎟️ Who’s been aboard</b> <small class="muted">· leaders</small></summary><div class="chips"><button class="chip${cvR === 'most' ? ' on' : ''}" data-cvr="most">Aboard <b>${on.length}</b></button><button class="chip${cvR === 'none' ? ' on' : ''}" data-cvr="none">Not yet <b>${off.length}</b></button></div>${cvR === 'none' ? `<p class="small" style="margin:8px 0 0" translate="no">${off.map(x => esc(x[0])).join(', ') || '–'}</p>` : `<ol class="small sl" style="margin-top:8px">${on.map(x => `<li><span translate="no">${esc(x[0])}</span><b>${x[1]} of ${X.n}</b></li>`).join('')}</ol>`}</details>`;
}
function onClickCv(b) {
  const d = b.dataset;
  if ('cvall' in d) { cvAll = !cvAll; render(); return true; }
  if (d.cvr) { cvR = d.cvr; render(); return true; }
  return false;
}

// 📍 Cities away from the hive (leaders, in 📋 Roster). L.hive from build.mjs hive(): out = [[uid, x, y, tiles from the nearest hive city], …]
function hiveCard(L) {
  const H = L.hive; if (!H) return ''; const nm = Object.fromEntries(L.roster.map(r => [String(r[0]), r]));
  const l = H.out.filter(p => nm[p[0]]);
  return `<section class="card" id="hive"><h2>📍 Away from the hive <small>${l.length} of ${H.of}</small></h2>${l.length ? `<ul class="plain osq hvl">${l.map(([u, x, y, n]) => `<li><span translate="no">${esc(nm[u][1])}</span><b translate="no">${x}, ${y}</b><span class="muted">${nf(n)} tiles away</span></li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">Everyone is in the hive 🎉</p>'}<p class="note">The hive is around ${H.c[0]}, ${H.c[1]}. Cities were checked at the last update${H.at ? ` (${fd(seenDay(H.at))} ${tms(H.at * 1000)})` : ''}, so someone may have moved since.</p></section>`;
}

// 💪 Who grew the most (leaders, in 📊 Stats). L.grow.v[uid] = [squad power, hero levels, star steps, Hall of Honor levels, kills]
let gwK = 0, gwAll = false;
const GW = [['Squad power', x => '+' + fm(x)], ['Hero levels', x => '+' + nf(x)], ['Stars', x => '+' + +(x / 5).toFixed(1) + '★'], ['Honor', x => '+' + nf(x)], ['Kills', x => '+' + fm(x)]];
function growCard(L, R) {
  const G = L.grow; if (!G) return '';
  const l = R.map(r => [r, (G.v[r[0]] || [])[gwK] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), n = R.filter(r => G.v[r[0]]).length;
  return `<section class="card"><h2>💪 Who grew the most <small>since ${fd(G.since)}</small></h2><div class="chips">${GW.map(([t], i) => `<button class="chip${gwK === i ? ' on' : ''}" data-gwk="${i}" aria-pressed="${gwK === i}">${t}</button>`).join('')}</div>${l.length ? `<ol class="small sl" style="margin-top:8px">${l.slice(0, gwAll ? 999 : 10).map(([r, v]) => `<li><span>${esc(r[1])}</span><b>${GW[gwK][1](v)}</b></li>`).join('')}</ol>` : '<p class="small muted" style="margin:8px 0 0">Nothing new yet.</p>'}${l.length > 10 ? `<button class="btn alt sm" data-gwall style="margin-top:8px">${gwAll ? 'Show the top 10' : `Show all ${l.length}`}</button>` : ''}<p class="note">${gwK === 4 ? 'How much everyone’s kill count went up since then.' : `All of someone’s squads added up, for the ${n} members the tracker had squads for both times. It only updates a squad when it sees it, so some growth shows up late.`}</p></section>`;
}
// one line for a member's row in 📋 Roster
function rankTxt(L, uid) {
  const k = (L.rk || {})[uid]; if (!k) return '';
  return `<div class="small muted"><span>🏅 On the server</span>: ${[['might', k[0]], ['kills', k[1]], ['strongest squad', k[2]]].filter(x => x[1]).map(x => `<span>#${nf(x[1])} ${x[0]}</span>`).join(' · ')}</div>`;
}
function growTxt(L, uid) {
  const g = L.grow && L.grow.v[uid]; if (!g) return '';
  const p = [g[0] > 0 ? `squads +${fm(g[0])}` : '', g[1] ? `hero levels +${g[1]}` : '', g[2] ? `stars +${+(g[2] / 5).toFixed(1)}` : '', g[3] ? `Honor +${g[3]}` : '', g[4] ? `kills +${fm(g[4])}` : ''].filter(Boolean);
  return p.length ? `<div class="small muted"><span>⬆️ Since ${fd(L.grow.since)}</span>: ${p.map(x => `<span>${x}</span>`).join(' · ')}</div>` : '';
}

// ---------- 📈 Activity (Blue, 28 Dec: "i also want an activity tracker on the leaders page") ----------
// Members: this week's activity from the tracker, the last day it went up (the build keeps one tracker list a day for 14 days),
// and when they last opened Blue's HQ (op 'activity'). Leaders: each one's jobs this week and last, for Blue only (like 📜 History).
let acD = {}, acBusy = '', acErr = '', acF = 'all', acLd = '';
function acLoad(srv) {
  if (!ONLINE || acBusy) return; acBusy = srv; acErr = '';
  api('activity', { srv }).then(r => { acD[srv] = r; }, e => { acErr = e.message || String(e); acD[srv] = { seen: [], fail: true }; }).finally(() => { acBusy = ''; if (lsub === 'activity' || lsub === 'kvk') render(); });
}
// the last list day this player's number went up (or was above 0 again after the weekly reset), and the first day we have
function acGame(vals, days) {
  let prev = null, last = null, first = null;
  vals.forEach((v, i) => { if (v == null) return; if (first == null) first = days[i]; if (prev != null && (v > prev || (v < prev && v > 0))) last = days[i]; prev = v; });
  return { last, first };
}
const acAgo = (k, k0) => { const n = Math.round((kd(k0) - kd(k)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
function acSeen(iso) {
  if (!iso) return null; const h = (now() - Date.parse(iso)) / 36e5;
  return h < 24 ? 'today' : h < 48 ? 'yesterday' : `${Math.floor(h / 24)} days ago`;
}
function acMembers(L, srv) {
  const R = L.roster || [], A = L.act || { days: [], v: {} }, days = A.days || [], k0 = days[days.length - 1] || today(), D = acD[srv];
  const by = {}; for (const x of (D && D.seen) || []) by[x.uid] = x;
  const rows = R.map(r => {
    const uid = String(r[0]), g = acGame((A.v || {})[uid] || [], days), x = by[uid], app = x ? acSeen(x.at) : null, appDays = x && x.at ? (now() - Date.parse(x.at)) / 864e5 : 1e9;
    const quietDays = g.last ? Math.round((kd(k0) - kd(g.last)) / 864e5) : g.first ? Math.round((kd(k0) - kd(g.first)) / 864e5) : 0;
    const quiet = !(+r[5] > 0) || (!g.last && days.length >= 3 && quietDays >= 2) || (g.last && quietDays >= 2);
    const away = x && typeof awayOn === 'function' && awayOn(srv, x.u, today());
    return { r, g, x, app, appDays, quiet, quietDays, away, noApp: !!D && !D.fail && (!x || !x.at || appDays >= 7) };
  });
  return { rows, days, k0 };
}
function acLeaders(srv, duty) {
  const R = rolesDoc(srv), nm = u => R.names[u] || u, k0 = today(), m0 = planMon(k0), P = {}, weeks = [[m0, k0], [add(m0, -7), add(m0, -1)]];
  const got = (k, id) => duty.filter(r => r.day === k && r.task === id && r.state === 'done');
  weeks.forEach(([a, b], w) => {
    for (let k = a; k <= b; k = add(k, 1)) {
      let ts = []; try { ts = planDay(srv, k, planX(srv, k)).tasks.filter(t => t.role !== 'any'); } catch { continue; }
      for (const t of ts) {
        const W = taskWho(t, srv, k), d = got(k, t.id), doers = d.map(r => r.username);
        for (const u of W.users) { const p = (P[u] ||= { u, n: [0, 0], done: [0, 0], mine: [0, 0], help: [0, 0], open: [] }); p.n[w]++; if (d.length) p.done[w]++; else if (w === 0 && k < k0) p.open.push(`${fd(k).replace(/^\S+ /, '')}: ${t.e} ${t.t}`); if (doers.includes(u)) p.mine[w]++; }
        for (const u of doers) if (!W.users.includes(u)) (P[u] ||= { u, n: [0, 0], done: [0, 0], mine: [0, 0], help: [0, 0], open: [] }).help[w]++;
      }
    }
  });
  const pc = (a, b) => b ? Math.round(a / b * 100) : null;
  const list = Object.values(P).filter(p => p.n[0] + p.n[1] + p.help[0] + p.help[1] > 0).sort((a, b) => (pc(a.done[0], a.n[0]) ?? 101) - (pc(b.done[0], b.n[0]) ?? 101) || nm(a.u).localeCompare(nm(b.u)));
  const roles = u => R.defs.filter(d => (R.who[d.id] || []).includes(u)).map(d => d.name).join(', ') || (u === 'blue' ? 'R5' : '');
  const wkTxt = (p, w) => p.n[w] ? `${p.done[w]} of ${p.n[w]} done${p.mine[w] < p.done[w] ? ` (${p.mine[w]} by them)` : ''}` : 'no jobs';
  const row = p => `<details class="role acld"${acLd === p.u ? ' open' : ''}><summary><b>${esc(nm(p.u))}</b><span class="rn">${p.n[0] ? pc(p.done[0], p.n[0]) + '% this week' : 'no jobs this week'}</span></summary><p class="small" style="margin:6px 0 0">${esc(roles(p.u))}</p><ul class="plain small"><li>This week: ${wkTxt(p, 0)}${p.help[0] ? `, helped with ${p.help[0]} more 🩵` : ''}</li><li>Last week: ${wkTxt(p, 1)}${p.help[1] ? `, helped with ${p.help[1]} more 🩵` : ''}</li>${p.open.length ? `<li>Not done this week: ${esc(p.open.slice(-8).join(' · '))}${p.open.length > 8 ? ` and ${p.open.length - 8} more` : ''}</li>` : ''}</ul></details>`;
  return `<section class="card"><h2>👑 Leaders’ jobs <small>only you see this</small></h2>${list.length ? list.map(row).join('') : '<p class="small muted" style="margin:0">No jobs yet.</p>'}<p class="note">From ✅ Today’s ticks, Monday to today and the week before. A job counts as done when anyone ticked it. Jobs on leave pass to whoever covered them.</p></section>`;
}
function activityView() {
  const srv = SET.srv, L = S.LD[srv]; if (!L) return '';
  if (ONLINE && !acD[srv] && !acBusy) setTimeout(() => acLoad(srv), 0);
  const D = acD[srv], { rows, days, k0 } = acMembers(L, srv), n = rows.length;
  const act = rows.filter(x => +x.r[5] > 0).length, quiet = rows.filter(x => x.quiet), noApp = rows.filter(x => x.noApp), away = rows.filter(x => x.away);
  const F2 = { all: rows, quiet, noapp: noApp, away }[acF] || rows;
  const ord = F2.slice().sort((a, b) => (b.quiet - a.quiet) || (b.quietDays - a.quietDays) || ((+a.r[5] || 0) - (+b.r[5] || 0)));
  const game = x => !(+x.r[5] > 0) ? '😴 nothing this week' : x.g.last ? `🎮 up ${acAgo(x.g.last, k0)}` : days.length > 1 ? `🎮 no change since ${fd(x.g.first || days[0])}` : '🎮 active this week';
  const app = x => !D ? '' : D.fail ? '' : !x.x ? ' · 📱 no login' : x.app ? ` · 📱 ${x.app}` : ' · 📱 never opened';
  const chip = (k, l, c) => `<button class="chip${acF === k ? ' on' : ''}" data-acf="${k}">${l} <b>${c}</b></button>`;
  const one = x => `<li class="acr${x.quiet ? ' acq' : ''}"><div><b>${esc(x.r[1])}</b> <span class="muted">${esc(String(x.r[2]).slice(0, 2))}</span>${x.away ? ' <span title="On time off">🏖️</span>' : ''}</div><div class="acn">${nf(+x.r[5] || 0)}</div><div class="small muted acs">${game(x)}${app(x)}</div></li>`;
  return `<section class="card"><h2>📈 Activity <small>${esc(SRV[srv].al)} · ${days.length ? 'tracker list ' + fd(k0) : 'today'}</small></h2><div class="kgrid">${kt(`${act}/${n}`, 'active this week')}${kt(String(quiet.length), 'gone quiet')}${D && !D.fail ? kt(String(n - noApp.length), 'used the app this week') : ''}${kt(String(away.length), 'on time off')}</div>
<div class="chips">${chip('all', 'Everyone', n)}${chip('quiet', '😴 Quiet', quiet.length)}${D && !D.fail ? chip('noapp', '📵 Not in the app', noApp.length) : ''}${chip('away', '🏖️ Time off', away.length)}</div>
${ord.length ? `<ul class="plain acl">${ord.map(one).join('')}</ul>` : '<p class="small muted">Nobody here 🎉</p>'}
<p class="note">The number is this week’s activity from the tracker. 🎮 is the last day it went up, from one tracker list a day${days.length < 3 ? ` (tracking started ${fd(days[0] || k0)}, so this fills in over the next few days)` : ''}. Quiet means nothing this week, or no change for 2 days or more. 📱 is when they last opened Blue’s HQ, to within a few hours.${acBusy ? ' Loading app visits…' : ''}</p>${acErr ? `<p class="err">${esc(acErr)}</p>` : ''}</section>${S.role === 'king' && D && D.duty ? acLeaders(srv, D.duty) : ''}`;
}
window.__acSet = act => { const L = S && S.LD[SET.srv]; if (!L) return []; if (act) { L.act = act; render(); } return L.roster.map(r => [String(r[0]), r[1], +r[5] || 0]); }; // for the tests
function onClickAc(b) {
  const d = b.dataset;
  if (d.acf) { acF = acF === d.acf ? 'all' : d.acf; render(); return true; }
  if (d.gwk) { gwK = +d.gwk; gwAll = false; render(); return true; }
  if (onClickCv(b)) return true;
  if ('gwall' in d) { gwAll = !gwAll; render(); return true; }
  return false;
}

// ---------- 🏰 KvK attendance (Blue, 28 Dec: "yes pls" to a list from the tracker, updated at each refresh) ----------
// L.kvk (build.mjs kvkOut): one entry per KvK Saturday, newest first. The tracker looks at the ground around the Royal City every
// 5 minutes during the battle, so this says who stood there and for how long, never who fought.
let kvD = '', kvF = 'all';
const KV_Z = { 1: 'in the Cursed Land', 2: 'near the Royal City' };
function kvkView() {
  const srv = SET.srv, L = S.LD[srv]; if (!L) return '';
  const B = L.kvk || [], b = B.find(x => x.k === kvD) || B[0], al = esc(SRV[srv].al);
  if (!b) return `<section class="card"><h2>🏰 KvK attendance <small>${al}</small></h2><p class="small muted" style="margin:0">No battle here yet. It fills in at the first refresh after a KvK Saturday.</p></section>` + pastKvk(L);
  if (ONLINE && !acD[srv] && !acBusy) setTimeout(() => acLoad(srv), 0);
  const R = Object.fromEntries((L.roster || []).map(r => [String(r[0]), r])), un = {}; for (const x of (acD[srv] && acD[srv].seen) || []) un[x.uid] = x.u;
  const off = uid => !!un[uid] && typeof awayOn === 'function' && awayOn(srv, un[uid], b.k), t = s => tms(s * 1000);
  // with more than one battle: how many of the ones they were in the alliance for they came to
  const past = uid => { let m = 0, c = 0; for (const x of B) { if (x.rows.some(r => r[0] === uid)) { m++; c++; } else if (x.miss.some(r => r[0] === uid) || x.early.some(r => r[0] === uid)) m++; } return m > 1 ? ` · ${c} of ${m} battles` : ''; };
  const seen = b.rows.map(r => ({ uid: r[0], n: r[1], in: r[6], c: r[2], s: `📍 ${r[3].map(z => KV_Z[z] || '').filter(Boolean).join(' and ')} · ${r[4] === r[5] ? t(r[4]) : `${t(r[4])} to ${t(r[5])}`}` })).sort((x, y) => y.c - x.c || x.n.localeCompare(y.n));
  const miss = b.early.map(r => ({ uid: r[0], n: r[1], in: r[3], c: 0, s: `🕒 only before the start (${t(r[2])})` })).concat(b.miss.map(r => ({ uid: r[0], n: r[1], in: 1, c: 0, s: 'not seen there' }))).sort((x, y) => ((R[y.uid] || [])[3] || 0) - ((R[x.uid] || [])[3] || 0));
  const all = seen.concat(miss), away = all.filter(x => off(x.uid)), F2 = { all, seen, miss, away }[kvF] || all, whole = seen.filter(x => x.c === b.n).length;
  const chip = (k, l, c) => `<button class="chip${kvF === k ? ' on' : ''}" data-kvf="${k}">${l} <b>${c}</b></button>`;
  const one = x => `<li class="acr kvr"><div><b>${esc(x.n)}</b> <span class="muted">${x.in ? esc(String((R[x.uid] || [])[2] || '').slice(0, 2)) : 'left since'}</span>${off(x.uid) ? ' <span title="On time off">🏖️</span>' : ''}</div><div class="acn">${x.c ? `${x.c}/${b.n}` : '–'}</div><div class="small muted acs">${x.s}${past(x.uid)}</div></li>`;
  const res = `${b.side === 'att' ? `We attacked server ${esc(b.foe)}` : `Server ${esc(b.foe)} attacked us`}${b.won == null ? '' : `, and ${b.won ? 'we' : 'they'} won at ${t(b.end)}`}`;
  return `<section class="card"><h2>🏰 KvK attendance <small>${al} · ${fd(b.k)}</small></h2>${B.length > 1 ? `<div class="chips">${B.map(x => `<button class="chip${x === b ? ' on' : ''}" data-kvd="${x.k}">${fd(x.k)}</button>`).join('')}</div>` : ''}
<p class="small" style="margin:6px 0 8px">${res}${SET.local ? '' : ' server time'}</p><div class="kgrid">${kt(`${seen.length}/${b.of}`, 'seen there')}${kt(String(whole), 'there the whole time')}</div>
<div class="chips">${chip('all', 'Everyone', all.length)}${chip('seen', '📍 Seen', seen.length)}${chip('miss', 'Not seen', miss.length)}${away.length ? chip('away', '🏖️ Time off', away.length) : ''}</div>
${F2.length ? `<ul class="plain acl">${F2.map(one).join('')}</ul>` : '<p class="small muted">Nobody here</p>'}
<p class="note">Use this as a guide only. The tracker looks at the ground around the Royal City every 5 minutes, from the start until someone wins, and ${b.n}/${b.n} means they were there at every look. It can’t tell who fought: someone shielded or gathering there counts too, and someone who helped from anywhere else shows as not seen.${b.gone ? ` ${b.gone} more who weren’t seen have left since.` : ''} Anyone who joined after the battle isn’t listed.</p></section>` + pastKvk(L);
}
// who we've faced, newest first. L.kvh: [[Saturday, opponent, we defended, we won the battle], …] from the tracker
function pastKvk(L) {
  const H = L.kvh || []; if (!H.length) return '';
  return `<section class="card" id="pastkvk"><h2>📜 Past KvKs</h2><ul class="plain osq kvh">${H.map(([k, foe, def, won]) => `<li><span>${fd(k)}</span><b>Server ${esc(foe)}</b><span class="muted"><span>${def ? '🛡️ defended' : '⚔️ attacked'}</span>${won == null ? '' : ` · <span>${won ? 'won' : 'lost'}</span>`}</span></li>`).join('')}</ul><p class="note">Whole server, from the tracker: whether we attacked or defended, and who won the Saturday battle.</p></section>`;
}
window.__kvSet = v => { const L = S && S.LD[SET.srv]; if (!L) return null; if (v) { L.kvk = v; kvD = ''; kvF = 'all'; render(); } return L.roster.map(r => [String(r[0]), r[1]]); }; // for the tests
function onClickKv(b) {
  const d = b.dataset;
  if (d.kvd) { kvD = d.kvd; render(); return true; }
  if (d.kvf) { kvF = kvF === d.kvf ? 'all' : d.kvf; render(); return true; }
  return false;
}

// ---------- Battle Builder hand-off ----------
// The Battle Builder (blueberryj4m.github.io/battle-builder) is on the same site, so it shares this device's storage. It reads
// bhq.bb.v1 and fills a save's hero levels and stars from it (its v29), Honor (v50), and Sanctuary, soldiers, squads and today's events (v51). Only the logged-in member's own accounts go in.
const BB_URL = 'https://blueberryj4m.github.io/battle-builder/';
const BB_EV = { 'Triangular Arena': 'tri', 'Gold Thieves': 'thief', 'Pandemic Experience': 'pandemic', "Celia's Hunting Day": 'celia', 'Shadow Blight': 'shadow', 'Wandering Phantom': 'phantom', 'Raid': 'raid' };
// {server day: [events the Battle Builder has a plan for]} for the next 8 days, so it can open on today's
function bbEvents(sv) { const o = {}; try { for (let i = 0; i < 8; i++) { const k = add(today(), i), l = events(SRV[sv], k).tags.map(t => BB_EV[t.n]).filter(Boolean); if (l.length) o[k] = l; } } catch {} return o; }
function bbSync() {
  if (!S || !S.me) return;
  const accs = {};
  for (const [sv, m] of Object.entries(S.me)) if (m && m.bb && m.bb.uid && Array.isArray(m.bb.sq) && m.bb.sq.length) accs[sv] = { uid: String(m.bb.uid), name: m.name, srv: sv, at: m.bb.at || S.built || null, sq: m.bb.sq, sanc: m.bb.sanc || 0, st: m.bb.st || [], ev: bbEvents(sv) };
  if (!Object.keys(accs).length) return;
  const v = JSON.stringify({ v: 1, at: S.built || null, cur: SET.srv, accs });
  try { if (localStorage.getItem('bhq.bb.v1') !== v) localStorage.setItem('bhq.bb.v1', v); } catch {}
}
