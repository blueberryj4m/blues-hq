// ---------- p9: gift codes, official game news, language and rank requests, Discord polls for leaders (Blue, 21 Dec) ----------

// ---- 🎁 Gift codes. Codes only redeem in game, so nothing outside can check them: members mark ✅ worked / ❌ didn't,
// and everyone sees the counts. A screenshot of what a code gave goes to Blue's mailbox; the refresh writes the rewards in.
let gcBusy = '', gcMsg = '', gcNote = '';
const gcData = () => { const f = F(); return (f && f.codes) || { rows: [], n: {}, mine: {} }; };
function codesNudge() {
  if (!ONLINE) return '';
  const d = gcData(), left = d.rows.filter(r => !d.mine[r.c]);
  return left.length ? `<button class="card gcn" data-gcgo><b>🎁 ${left.length} gift code${left.length > 1 ? 's' : ''} to try</b><span class="small muted"> · Alliance tab</span></button>` : '';
}
function gcRow(r, d, done) {
  const n = d.n[r.c] || [0, 0], m = d.mine[r.c] || '', busy = gcBusy === r.c, dead = n[1] >= 3 && n[1] > n[0];
  const counts = `<span class="small muted">${n[0] || n[1] ? `✅ ${n[0]} · ❌ ${n[1]}` : 'Nobody’s tried it yet'}</span>`;
  const marks = `<div class="gcb"><button class="chip${m === 'ok' ? ' on' : ''}" data-gcm="${esc(r.c)}|ok"${busy ? ' disabled' : ''}>✅ Worked</button><button class="chip${m === 'bad' ? ' on' : ''}" data-gcm="${esc(r.c)}|bad"${busy ? ' disabled' : ''}>❌ Didn’t work</button>${m ? `<button class="lk sm" data-gcm="${esc(r.c)}|"${busy ? ' disabled' : ''}>Undo</button>` : ''}</div>`;
  const rew = `<details class="gcr"><summary>🎁 Rewards</summary>${r.r ? `<p class="small" style="margin:4px 0">${esc(r.r)}</p>` : `<p class="small muted" style="margin:4px 0">Not added yet. Send a screenshot of what you got and it goes in at the next reset.</p>`}<label class="btn alt sm gcup">📷 Send a rewards screenshot<input type="file" accept="image/*" data-gcshot="${esc(r.c)}" hidden></label></details>`;
  return `<div class="gc${done ? ' gcd' : ''}"><div class="gct"><code class="gcc" translate="no">${esc(r.c)}</code><button class="btn alt sm" data-gccopy="${esc(r.c)}">Copy</button>${counts}</div>${dead ? '<p class="small" style="margin:2px 0;color:var(--bad,#a33)">⚠️ Might have expired</p>' : ''}${done ? '' : rew}${marks}</div>`;
}
function codesCard() {
  if (!ONLINE) return '';
  const d = gcData(), todo = d.rows.filter(r => !d.mine[r.c]), done = d.rows.filter(r => d.mine[r.c]);
  return `<section class="card" id="codes"><h2>🎁 Gift codes</h2><p class="small muted" style="margin:0 0 6px">Redeem in game: your profile picture (top left) → Settings → Gift Code. Codes are case-sensitive. Mark how it went so everyone knows which ones still work.</p>
${todo.length ? todo.map(r => gcRow(r, d, false)).join('') : `<p class="small muted">${d.rows.length ? 'You’ve tried every code on the list 🎉' : 'No codes right now. New ones get added at each refresh.'}</p>`}
${done.length ? `<details class="gcdone"><summary>Tried (${done.length})</summary>${done.map(r => gcRow(r, d, true)).join('')}</details>` : ''}
${isLead() ? `<details class="gcadd"><summary>＋ Add a code <small class="muted">· leaders</small></summary><form id="gcf" class="lform"><label>Code<input name="c" maxlength="40" autocapitalize="characters" autocomplete="off" required pattern="[A-Za-z0-9]{3,40}"></label><label>Rewards <small>(optional)</small><input name="r" maxlength="300" placeholder="e.g. 100 Diamonds, 5m Speedup ×12"></label><button class="btn sm">Add code</button></form>${d.rows.length ? `<p class="small muted" style="margin:6px 0 0">To take a dead code off the list:</p><div class="chips">${d.rows.map(r => `<button class="chip" data-gcgone="${esc(r.c)}">✕ ${esc(r.c)}</button>`).join('')}</div>` : ''}</details>` : ''}
${gcNote ? `<p class="small ok">${esc(gcNote)}</p>` : ''}${gcMsg ? `<p class="err small">${esc(gcMsg)}</p>` : ''}</section>`;
}
async function gcDo(body, after) {
  gcBusy = body.c || '?'; gcMsg = ''; gcNote = ''; render();
  try { const r = await api('code', { srv: SET.srv, ...body }); const f = F(); if (f && r.codes) f.codes = r.codes; if (after) after(); }
  catch (e) { gcMsg = e.message; }
  gcBusy = ''; render();
}
function onClickGC(b) {
  const d = b.dataset;
  if ('gcm' in d) { const [c, m] = d.gcm.split('|'); gcDo({ a: 'mark', c, m }); return true; }
  if ('gccopy' in d) { (navigator.clipboard ? navigator.clipboard.writeText(d.gccopy) : Promise.reject()).then(() => { gcNote = `Copied ${d.gccopy}`; render(); }).catch(() => {}); return true; }
  if ('laopen' in d) { laOpen = !laOpen; laMsg = ''; render(); return true; }
  if ('gcgone' in d) { gcDo({ a: 'set', c: d.gcgone, gone: true }); return true; }
  if ('gcgo' in d) { const t = document.querySelector('[data-tab="alliance"]'); if (t) t.click(); setTimeout(() => { const el = document.getElementById('codes'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); return true; }
  return false;
}
document.addEventListener('change', async e => {
  const t = e.target; if (!t || !t.dataset || !('gcshot' in t.dataset) || !t.files || !t.files[0]) return;
  const c = t.dataset.gcshot; gcBusy = c; gcMsg = ''; gcNote = 'Sending your screenshot…'; render();
  try { const p = await gPic(t.files[0]); await api('code', { srv: SET.srv, a: 'shot', c, img: p.img }); gcNote = 'Thanks! The rewards go in at the next reset.'; }
  catch (er) { gcNote = ''; gcMsg = er.message; }
  gcBusy = ''; render();
});
document.addEventListener('submit', e => {
  if (!e.target || e.target.id !== 'gcf') return;
  e.preventDefault(); e.stopImmediatePropagation();
  const fd = new FormData(e.target), c = String(fd.get('c') || '').trim();
  gcDo({ a: 'set', c, r: String(fd.get('r') || '') }, () => { gcNote = `Added ${c}. Everyone gets a ping.`; });
}, true);

// ---- 🎮 News from the official Last Asylum: Plague Discord (posts kind 'official', added at each refresh) ----
function officialNews() {
  const f = F(), rows = ((f && f.posts) || []).filter(p => p.kind === 'official' && !p.urgent);
  return rows.length ? `<h3 class="sh">🎮 Official game news <small>from the Last Asylum: Plague Discord</small></h3>${rows.map(postHtml).join('')}` : '';
}

// ---- 🌐 Ask for another language (Me tab) ----
let laOpen = false, laMsg = '';
function langAsk() {
  if (!ONLINE || !S) return '';
  return laOpen ? `<form id="laf" class="laf"><input name="l" maxlength="40" placeholder="Which language?" required><button class="btn sm">Ask</button><button type="button" class="lk sm" data-laopen>Cancel</button></form>`
    : `<p class="small muted" style="margin:4px 0 0">${laMsg ? esc(laMsg) : 'Don’t see your language?'} ${laMsg ? '' : '<button class="lk sm" data-laopen>Ask for it</button>'}</p>`;
}
document.addEventListener('submit', async e => {
  if (!e.target || e.target.id !== 'laf') return;
  e.preventDefault(); e.stopImmediatePropagation();
  const l = String(new FormData(e.target).get('l') || '').trim(); if (!l) return;
  try { await api('send', { kind: 'lang', subject: 'Language: ' + l, body: `Please add ${l} to Blue’s HQ.` }); laOpen = false; laMsg = 'Thanks! Blue will see your request.'; }
  catch (er) { laMsg = er.message; }
  render();
}, true);

// ---- 🗳️ Discord polls for leaders: the refresh writes doc (srv,'polls') {rows:[{id, t, ch, until}]} and they show as jobs on Today's duties ----
function pollJobs() {
  const f = F(), d = f && f.docs && f.docs.polls, now = Date.now();
  return ((d && d.v && d.v.rows) || []).filter(p => !p.until || Date.parse(p.until) > now).map(p =>
    ({ id: 'poll-' + p.id, role: 'any', e: '🗳️', t: 'Vote: ' + p.t, more: `Poll in ${p.ch || 'Discord'}${p.until ? ', open until ' + new Date(p.until).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''}. Vote if you can see that channel (some are R4/R5 or R5 only).` }));
}
{ const DJ0 = dutyJobs; dutyJobs = function (c) { return DJ0(c).concat(pollJobs()); }; }
