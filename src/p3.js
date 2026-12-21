// ---------- Leaders' duty board (Blue, 20 Dec): today's leader jobs, who owns each one, who's on it and what's done ----------
// Jobs come from the role duties plus today's events. Leaders tap a job to say "I'll do it" or "Done". Anyone can help out:
// it then reads "X is helping out", never as someone falling behind. Only Blue sees the history (op 'dutyhist'), with a search.
const DJ = (id, role, e, t, more, auto) => ({ id, role, e, t, more, auto });
function dutyJobs(c) {
  const ev = c.ev, has = n => ev.tags.some(t => t.n.startsWith(n)) || ev.rows.some(r => r.n.startsWith(n)), tag = n => ev.tags.find(t => t.n.startsWith(n));
  const timed = ev.rows.map(r => `${tx(c.k, r.h)} ${r.n}`).join(', ');
  const j = [
    DJ('mail', 'manager', '📮', 'Daily mail and notice', 'Post the daily mail at reset and pin today’s notice. 📣 Posts has them ready to copy.', autoJob('mail')),
    DJ('remind', 'manager', '🔔', 'Event reminders', timed ? `Today: ${timed}. Remind in ${dcOn('events') ? 'mail and notices' : 'mail, Discord and notices'} before each one.` : 'Nothing timed today. Remind people about today’s events in chat.', autoJob('remind')),
    DJ('car', 'goddess', '🐪', 'Caravan coachman', `The coachman is picked at ${pickTxt(c.cfg, c.k)} server time. Check 🐪 Caravan, post who it is and mark no-shows.`, autoJob('car')),
    DJ('recruit', 'recruiter', '👋', 'Welcome new members', 'Accept applications, welcome each new member, explain the rules and share the Discord. Be around in kingdom chat.', autoJob('recruit')),
    DJ('rally', 'progresstracker', '⚔️', 'Rallies and duel points', 'Watch rallies through the day. If someone isn’t rallying right, check in kindly. Keep an eye on duel points.'),
    DJ('diplo', 'diplomat', '🕊️', 'Plunders, attacks and server news', 'Follow up any plunders or attacks on us, and catch up on server chat and Discord.'),
    DJ('tech', 'shapeshifter', '🏛️', 'Alliance tech and donations', `Check the tech being researched and remind people to donate. Encourage daily rallies.${techNextTxt()} Leaders → 🏛️ Tech keeps the levels.`, autoJob('tech')),
    DJ('chat', 'guide', '💬', 'Questions in chat and notices', 'Answer questions in alliance chat, repost guides when needed and remove old notices. Shout out good effort.'),
  ];
  if (c.cheese) j.push(DJ('cheese', 'goddess', '🧀', 'Cheese Thief', 'Lead the rallies at 16:00 and 22:00 server time. Main squad until the damage target, then one weak hero for the offliners.', autoJob('cheese')));
  if (has('Hunt Battle')) j.push(DJ('hunt', 'goddess', '🎯', 'Hunt Battle', 'Organise and lead the Hunt Battle.'));
  if (has('Undead Siege')) j.push(DJ('siege', 'goddess', '🧟', 'Undead Siege', 'Organise and lead the Undead Siege.'));
  const solo = ['Gold Thieves', 'Pandemic Experience', 'Celia'].filter(has);
  if (solo.length) j.push(DJ('solo', 'goddess', '🎪', 'Solo events', `On today: ${solo.join(', ').replace('Celia', 'Celia’s Hunting Day')}. Remind people and see who’s joining.`));
  const cc = tag('Canyon Conquest'); if (cc) j.push(DJ('canyon', 'godofwar', '🏜️', `Canyon Conquest${cc.note ? ` (${cc.note})` : ''}`, cc.note === 'sign-ups' ? 'Get the sign-ups in today.' : 'Run today’s round and keep the team on track.'));
  const ex = tag('Elixir Scramble'); if (ex) j.push(DJ('elixir', 'godofwar', '🧪', `Elixir Scramble ${ex.note ? `(${ex.note})` : ''}`.trim(), 'Chase sign-ups and set the teams in 🧪 Elixir.', autoJob('elixir')));
  if (c.d === 6) j.push(DJ('kvk', 'godofwar', '🏰', 'KvK battle', 'Share the plan and keep the alliance together for the battle.'));
  const gs = allG().filter(g => g.ev.some(x => has(x)));
  if (gs.length) { const gj = DJ('guides', 'guide', '📘', `Post the ${gs.length > 1 ? 'guides' : 'guide'} for today`, `Repost ${gs.map(g => g.t).join(', ')} in notices and Discord so everyone has it before the event.`); gj.g = gs; j.push(gj); }
  return j;
}
let dOpen = '', dHist = null, dq = '', dMsg = '';
function dutyView() {
  const c = ctx(today()), R = rolesDoc(), f = F() || {}, rows = f.duty || [], me = S.u, nm = u => R.names[u] || u;
  const jobs = dutyJobs(c), mine = new Set(((S.jobs || {})[SET.srv]) || []);
  const st = j => { const r = rows.filter(x => x.task === j.id), owners = R.who[j.role] || [], help = u => owners.length && !owners.includes(u);
    const done = r.find(x => x.state === 'done'), on = r.filter(x => x.state === 'mine');
    const who = x => `${esc(x.who || nm(x.username))}${help(x.username) ? ' is helping out 🩵' : ''}`;
    return { done: !!done, on, txt: done ? `Done ✓ ${esc(r.filter(x => x.state === 'done').map(x => x.who || nm(x.username)).join(', '))}${help(done.username) ? ' (helping out 🩵)' : ''}` : on.length ? on.map(x => `${who(x)}${help(x.username) ? '' : ' is on it'}`).join(' · ') : '', mineOn: r.some(x => x.username === me && x.state === 'mine'), mineAny: r.some(x => x.username === me) }; };
  const list = jobs.map(j => ({ j, s: st(j) })).sort((a, b) => (a.s.done - b.s.done) || ((mine.has(b.j.role) ? 1 : 0) - (mine.has(a.j.role) ? 1 : 0)));
  const nDone = list.filter(x => x.s.done).length;
  const def = id => R.defs.find(d => d.id === id);
  const rowH = ({ j, s }) => { const d = def(j.role), owners = (R.who[j.role] || []).map(nm), o = dOpen === j.id;
    return `<div class="dj${s.done ? ' done' : ''}${mine.has(j.role) ? ' mine' : ''}"><button class="djh" data-dopen="${j.id}" aria-expanded="${o}"><span class="dje">${s.done ? '✅' : j.e}</span><span class="djt"><b>${esc(j.t)}${j.auto ? ' <span class="djauto" title="Partly automatic">🤖</span>' : ''}</b><span class="small muted">${d ? `${roleE(d.name)} ${esc(d.name)}${owners.length ? ': ' + owners.map(esc).join(', ') : ''}` : 'Anyone'}</span>${s.txt ? `<span class="small djs">${s.txt}</span>` : ''}</span><span class="djc">${o ? '▴' : '▾'}</span></button>
${o ? `<div class="djb"><p class="small" style="margin:0 0 8px">${esc(j.more)}</p>${j.auto ? `<p class="pw small djap">🤖 <b>Already automatic:</b> ${esc(j.auto)}</p>` : ''}<div class="chips">${(j.g || []).map(g => `<button class="chip gbtn" data-guide="${g.id}">📘 ${esc(g.t)}</button>`).join('')}${s.done ? (s.mineAny ? `<button class="chip gbtn" data-dset="${j.id}|">↩︎ Not done yet</button>` : '') : `${s.mineOn ? `<button class="chip gbtn" data-dset="${j.id}|">Not me after all</button>` : `<button class="chip gbtn" data-dset="${j.id}|mine">🙋 I’ll do it</button>`}<button class="chip gbtn on" data-dset="${j.id}|done">✓ Done</button>`}</div></div>` : ''}</div>`; };
  const king = S.role === 'king';
  return `<section class="card"><h2>✅ Today’s duties <small>${esc(SRV[SET.srv].al)} · ${nDone} of ${list.length} done</small></h2><div class="dbar"><span style="width:${list.length ? Math.round(nDone / list.length * 100) : 0}%"></span></div>
<div class="djl">${list.map(rowH).join('')}</div><p class="note">Tap a job for details. 🤖 marks jobs the app already does part of, so you only do the rest. Anyone can pick up a job, so jump in if you see one open.</p>${dMsg ? `<p class="err">${esc(dMsg)}</p>` : ''}${king ? `<button class="btn alt sm" data-dhist style="margin-top:8px">📜 History (only you see this)</button>` : ''}</section>${king && dHist ? dutyHist() : ''}`;
}
function dutyHist() {
  const q = dq.trim().toLowerCase(), J = {};
  for (const r of dHist) { const k = r.day + '|' + r.srv; (J[k] = J[k] || []).push(r); }
  const days = Object.keys(J).sort().reverse(), lab = id => { const j = dutyJobs(ctx(today())).find(x => x.id === id); return j ? j.t : (typeof planLab === 'function' && planLab(id)) || id; };
  const hit = r => !q || [r.who, r.username, lab(r.task), r.task, r.day, SRV[r.srv] ? SRV[r.srv].al : r.srv].some(x => String(x || '').toLowerCase().includes(q));
  const out = days.map(k => { const rs = J[k].filter(hit); if (!rs.length) return ''; const [day, srv] = k.split('|');
    return `<details class="role"${q ? ' open' : ''}><summary><b>${fd(day)}</b><span class="rn">${esc(SRV[srv] ? SRV[srv].al : srv)} · ${rs.filter(r => r.state === 'done').length} done</span></summary><ul class="plain small">${rs.map(r => `<li>${r.state === 'done' ? '✅' : '🙋'} <b>${esc(r.who || r.username)}</b> · ${esc(lab(r.task))}${r.helping ? ' · helping out' : ''}</li>`).join('')}</ul></details>`; }).join('');
  return `<section class="card"><h2>📜 Duty history <small>last 90 days</small></h2><input type="search" class="srch" id="dq" data-dq placeholder="Search a name, job or date" value="${esc(dq)}"><div style="margin-top:8px">${out || '<p class="muted small">Nothing found.</p>'}</div></section>`;
}
function onClick3(b) {
  const d = b.dataset;
  if (d.dopen) { dOpen = dOpen === d.dopen ? '' : d.dopen; render(); return true; }
  if (d.dset) { const [task, state] = d.dset.split('|'); dMsg = ''; act(async () => { const r = await api('dutyset', { srv: SET.srv, task, state }); const f = F(); if (f) f.duty = r.duty; }, m => { dMsg = m; }); return true; }
  if ('dhist' in d) { if (dHist) { dHist = null; render(); return true; } act(async () => { dHist = (await api('dutyhist')).rows || []; }, m => { dMsg = m; }); return true; }
  return false;
}
function onInput3(e) { if ('dq' in e.target.dataset) { dq = e.target.value; render(); return true; } return false; }

// ---------- Guides: Blue's Clues guides only (Blue, 20 Dec: "don't add any guides that aren't blues clues") ----------
// Images live in site/guides (name.webp + name-t.webp thumbnail). ev = event names that link to the guide.
const GUIDES = [
  { id: 'elixir-signup', t: 'Elixir Scramble: how to sign up', e: '🧪', ev: ['Elixir Scramble'] },
  { id: 'elixir-team', t: 'Elixir Scramble: team plan', e: '🧪', ev: ['Elixir Scramble'] },
  { id: 'canyon', t: 'Canyon Conquest: how to sign up', e: '🏜️', ev: ['Canyon Conquest'] },
  { id: 'crystal', t: 'Crystal Cluster Valley', e: '💎', ev: ['Crystal Cluster'] },
  { id: 'hunt', t: 'Hunt Battle', e: '🎯', ev: ['Hunt Battle'] },
  { id: 'pandemic', t: 'Pandemic Experience', e: '🧬', ev: ['Pandemic Experience'] },
  { id: 'excavation', t: 'Alliance Excavation etiquette', e: '⛏️', ev: ['Excavation'] },
  { id: 'dwarven-mine', t: 'Dwarven Mine', e: '💰', ev: ['Dwarven Mine'] },
  { id: 'might', t: 'Boost your might', e: '💪', ev: [] },
  { id: 'ladder', t: 'Ladder troop training', e: '🪜', ev: [] },
];
const guidesFor = name => allG().filter(g => g.ev.some(n => String(name || '').startsWith(n)));
const gChip = name => guidesFor(name).map(g => `<button class="chip gbtn gch" data-guide="${g.id}">📘 Guide</button>`).slice(0, 1).join('');
let gView = '';
function guidesView() {
  xgLoad();
  return bcView() + xgSection();
}
function bcView() {
  const c = ctx(today()), names = c.ev.tags.map(t => t.n).concat(c.ev.rows.map(r => r.n)), now = GUIDES.filter(g => names.some(n => g.ev.some(x => n.startsWith(x))));
  const card = g => `<button class="gcard" data-guide="${g.id}"><img src="guides/${g.id}-t.webp" alt="" loading="lazy" width="150" height="225"><span>${g.e} ${esc(g.t)}</span></button>`;
  return `<section class="card"><h2>📘 Blue’s Clues guides <small>${GUIDES.length} guides</small></h2><p class="small muted" style="margin:0 0 10px">Made by Blue. Tap one to open it, then pinch to zoom.</p>${now.length ? `<h3 class="gh">On today</h3><div class="gg">${now.map(card).join('')}</div><h3 class="gh">All guides</h3>` : ''}<div class="gg">${GUIDES.filter(g => !now.includes(g)).map(card).join('')}</div></section>`;
}
function guideOpen(id) {
  const g = allG().find(x => x.id === id); if (!g) return;
  let ov = document.getElementById('gov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'gov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); document.body.append(ov);
    ov.addEventListener('click', e => { if (e.target.closest('[data-gclose]')) { gDel = ''; ov.hidden = true; document.documentElement.classList.remove('leadopen'); } }); }
  const pics = gPics(g), tools = g.by ? `<div class="gtools"><span class="small">Added by</span> <b translate="no">${esc(g.by)}</b>${XGcan.includes(g.srv) ? `<button class="btn alt sm" data-gedit="${esc(g.id)}">✏️ Edit</button><button class="btn alt sm" data-gdel="${esc(g.id)}">${gDel === g.id ? 'Tap again to remove' : '🗑️ Remove'}</button>` : ''}</div>` : '';
  ov.innerHTML = `<div class="lobar"><button class="btn alt sm" data-gclose>← Back</button><b>${esc(g.e)} ${esc(g.t)}</b></div>${tools}${lang() !== 'en' && gPics(g).length ? gTrHelp() : ''}<div class="gimg">${g.body ? `<div class="gbody" translate="no">${gText(g.body)}</div>` : ''}${pics.map((p, i) => `${pics.length > 1 ? `<div class="gpn">${i + 1} / ${pics.length}</div>` : ''}<img src="${esc(p.img)}" alt="${esc(g.t)}${pics.length > 1 ? ' ' + (i + 1) : ''}, guide by ${esc(g.by || 'Blue')}"${i ? ' loading="lazy"' : ''}>`).join('')}</div>`;
  ov.hidden = false; document.documentElement.classList.add('leadopen'); ov.querySelector('.gimg').scrollTop = 0;
  try { i18nApply(ov); } catch {}
}
// Guide pictures in other languages (Blue, 21 Dec: "make sure that images can also be translate, so that guides and everything make sense").
// The phone's own picture translation does it: Live Text on iPhone (iOS 15+, Apple support 120004), Google Lens on Android.
// Google is retiring Lens's link-by-URL endpoint, so the app gives steps instead of a link.
const gTrHelp = () => `<details class="gtr"><summary>🌐 Translate the pictures</summary><p><b>iPhone:</b> Touch and hold the words on a picture, then tap Translate. If that doesn’t show, take a screenshot, open it in Photos, tap the text button in the corner, then tap Translate.</p><p><b>Android:</b> Take a screenshot, open it in Google Photos, tap Lens, then tap Translate.</p></details>`;
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-guide]'); if (b) { e.preventDefault(); guideOpen(b.dataset.guide); } });

// ---------- Guides added in Blue's HQ (Blue, 21 Dec: "i want my guide to be able to add guides to the app too") ----------
// Blue and whoever holds the Guide job can add, edit and remove them (server ops guides/guideadd/guideedit/guidepic/guidedel).
// A guide is a thread (Blue: "guides should be able to be threads for multiple screenshots or added text"): title, optional text, up to 12 pictures in order.
// They sit in their own "Alliance guides" card under Blue's Clues guides, and link to events like hers do.
const GEV = ['Cheese Thief', 'Undead Siege', 'Elixir Scramble', 'Canyon Conquest', 'Crystal Cluster', 'Hunt Battle', 'Pandemic Experience', 'Excavation', 'Dwarven Mine', 'Gold Thieves', 'KvK battle', 'Demon Blight', 'Royal City Scramble', 'Celia’s Hunting Day', 'Thief Hunt', 'Quiz of Wisdom'];
const GMAX = 12;
let XG = (() => { try { const v = JSON.parse(localStorage.getItem('bhq.xg') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } })();
let XGcan = [], xgAt = 0, xgBusy = false, gf = null, gfMsg = '', gfBusy = false, gfProg = '', gDel = '', gNote = '';
const allG = () => GUIDES.concat(XG);
const gPics = g => g.pics ? g.pics : g.img ? [{ img: g.img, th: g.th }] : g.by ? [] : [{ img: `guides/${g.id}.webp`, th: `guides/${g.id}-t.webp` }];
const gTh = g => (gPics(g)[0] || {}).th || '';
const gText = t => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const gSrvName = x => x === 'all' ? 'Both alliances' : x === '376' ? 'DEN only' : 'PRSM only';
function xgSave() { try { localStorage.setItem('bhq.xg', JSON.stringify(XG)); } catch { /* full */ } }
function xgLoad(force) {
  if (!ONLINE || !S || xgBusy || (!force && Date.now() - xgAt < 600e3)) return;
  xgBusy = true; xgAt = Date.now();
  api('guides').then(r => { XG = r.rows || []; XGcan = r.can || []; xgSave(); }).catch(() => {}).finally(() => { xgBusy = false; if (tab === 'guides' && !gfBusy) render(); });
}
function xgSection() {
  const can = XGcan.length > 0;
  if (!XG.length && !can) return '';
  const c = ctx(today()), names = c.ev.tags.map(t => t.n).concat(c.ev.rows.map(r => r.n)), on = g => names.some(n => g.ev.some(x => n.startsWith(x)));
  const list = XG.slice().sort((a, b) => on(b) - on(a));
  const card = g => { const th = gTh(g), n = gPics(g).length;
    return `<button class="gcard" data-guide="${esc(g.id)}">${th ? `<img src="${esc(th)}" alt="" loading="lazy" width="150" height="225">` : `<span class="gtx" translate="no"><i>${esc(g.e)}</i>${esc((g.body || '').slice(0, 140))}</span>`}${n > 1 ? `<b class="gcount">📷 ${n}</b>` : ''}<span>${esc(g.e)} ${esc(g.t)}</span><small class="gby">${on(g) ? '<em>On today</em> ' : ''}<span>Added by</span> <b translate="no">${esc(g.by)}</b></small></button>`; };
  return `<section class="card" id="xg"><h2>🧭 Alliance guides <small>${list.length}</small></h2><p class="small muted" style="margin:0 0 10px">Added by your alliance’s Guide. Tap one to open it.</p>`
    + (gNote && can ? `<p class="small" style="margin:0 0 10px;color:var(--ok,#2e6b3a);font-weight:600">${esc(gNote)}</p>` : '')
    + (can ? (gf ? gForm() : `<p style="margin:0 0 10px"><button class="btn sm" data-gadd>➕ Add a guide</button></p>`) : '')
    + (list.length ? `<div class="gg">${list.map(card).join('')}</div>` : (can ? '<p class="small muted">No guides added yet. Add the first one!</p>' : '')) + '</section>';
}
function gForm() {
  const f = gf, opts = XGcan.map(x => `<option value="${x}"${f.for === x ? ' selected' : ''}>${gSrvName(x)}</option>`).join('');
  const pics = f.pics.map((p, i) => `<div class="gpic"><img src="${esc(p.th)}" alt="Picture ${i + 1}"><span class="gn">${i + 1}</span><span class="gpa">${i ? `<button type="button" data-gpl="${i}" aria-label="Move picture ${i + 1} earlier">◀</button>` : ''}<button type="button" data-gpx="${i}" aria-label="Remove picture ${i + 1}">✕</button></span></div>`).join('');
  return `<form id="gaf" class="lform gaf" translate="no"><h3 class="gh">${f.id ? '✏️ Edit guide' : '➕ Add a guide'}</h3>`
    + `<label>Title<input data-gf="t" maxlength="80" value="${esc(f.t)}" placeholder="e.g. Cheese Thief rally tips"></label>`
    + `<div class="glab">Pictures <small>(screenshots, in order, up to ${GMAX})</small></div><div class="gpics">${pics}${f.pics.length < GMAX ? `<label class="gpic gplus">${f.busyPic ? '<i>⏳</i><span>Getting them ready…</span>' : `<i>➕</i><span>${f.pics.length ? 'Add more' : 'Add pictures'}</span>`}<input type="file" accept="image/*" multiple data-gfile class="vh"></label>` : ''}</div>`
    + `<label>Text <small>(optional: steps, tips, links)</small><textarea data-gf="body" rows="5" maxlength="4000" placeholder="Anything that goes with the pictures">${esc(f.body)}</textarea></label>`
    + `<div class="g2"><label>Emoji<input data-gf="e" maxlength="8" value="${esc(f.e)}" placeholder="📗"></label><label>Shows on<select data-gf="ev"><option value="">No event</option>${GEV.map(n => `<option${f.ev === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>`
    + `<label>Who sees it<select data-gf="for">${opts}</select></label>`
    + `<p class="small muted" style="margin:0">Picking an event puts a 📘 Guide button on that event and on the leaders’ jobs for the day.</p>`
    + `<div class="hrow"><button class="btn"${gfBusy || f.busyPic ? ' disabled' : ''}>${gfBusy ? (gfProg || 'Saving…') : f.id ? 'Save' : 'Add guide'}</button><button type="button" class="btn alt" data-gcancel>Cancel</button></div>`
    + (gfMsg ? `<p class="small" style="margin:0;color:var(--bad,#a33)">${esc(gfMsg)}</p>` : '') + '</form>';
}
const gUrl = (c, q) => { let u = c.toDataURL('image/webp', q); if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/jpeg', q); return u; };
async function gPic(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('That file isn’t a picture.');
  let src;
  try { src = await createImageBitmap(file); } catch {
    src = await new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => no(new Error('Couldn’t open that picture.')); im.src = u; });
  }
  const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight, k = Math.min(1, 2000 / Math.max(sw, sh)), W = Math.round(sw * k), H = Math.round(sh * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(src, 0, 0, W, H);
  let img = gUrl(c, 0.85); if (img.length > 4.4e6) img = gUrl(c, 0.7); if (img.length > 4.6e6) throw new Error('That picture is too big. Try a smaller one.');
  const t = document.createElement('canvas'); t.width = 300; t.height = 450; const z = Math.max(300 / W, 450 / H);
  t.getContext('2d').drawImage(c, (300 - W * z) / 2, 0, W * z, H * z);
  return { nw: true, img, th: gUrl(t, 0.8), w: W, h: H };
}
function gScroll() { requestAnimationFrame(() => { const f = document.getElementById('gaf'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); }
function gClose() { const ov = document.getElementById('gov'); if (ov) ov.hidden = true; document.documentElement.classList.remove('leadopen'); }
function onClickG(b) {
  const d = b.dataset;
  if ('gadd' in d) { gNote = ''; gf = { t: '', e: '', ev: '', body: '', pics: [], for: XGcan.includes('all') ? 'all' : XGcan[0] }; gfMsg = ''; render(); gScroll(); return true; }
  if ('gcancel' in d) { gf = null; gfMsg = ''; render(); return true; }
  if (d.gpx && gf) { gf.pics.splice(+d.gpx, 1); render(); return true; }
  if (d.gpl && gf) { const i = +d.gpl; [gf.pics[i - 1], gf.pics[i]] = [gf.pics[i], gf.pics[i - 1]]; render(); return true; }
  if (d.gedit) { const g = XG.find(x => x.id === d.gedit); if (!g) return true;
    gf = { id: g.id, t: g.t, e: g.e, ev: g.ev[0] || '', body: g.body || '', for: g.srv, pics: gPics(g).map(p => ({ k: p.k, th: p.th })) }; gfMsg = ''; gDel = ''; gNote = '';
    gClose(); tab = 'guides'; render(); gScroll(); return true; }
  if (d.gdel) {
    if (gDel !== d.gdel) { gDel = d.gdel; b.textContent = 'Tap again to remove'; return true; }
    const id = d.gdel; gDel = ''; b.disabled = true; b.textContent = 'Removing…';
    api('guidedel', { id }).then(() => { XG = XG.filter(x => x.id !== id); xgSave(); gClose(); render(); })
      .catch(() => { b.disabled = false; b.textContent = 'Couldn’t remove. Tap to try again'; });
    return true;
  }
  return false;
}
function onInputG(e) { const k = e.target.dataset && e.target.dataset.gf; if (!k || !gf) return false; gf[k] = e.target.value; return true; }
document.addEventListener('change', e => {
  if (!e.target.dataset || !('gfile' in e.target.dataset) || !gf) return;
  const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
  const f = gf; f.busyPic = true; gfMsg = ''; render();
  (async () => {
    for (const file of files) {
      if (f.pics.length >= GMAX) { gfMsg = `That’s ${GMAX} pictures. Start a new guide for more.`; break; }
      try { f.pics.push(await gPic(file)); if (!f.t) f.t = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').slice(0, 80); } catch (err) { gfMsg = err.message; }
    }
  })().finally(() => { f.busyPic = false; if (gf === f) render(); });
});
// guideadd/guideedit first, then each new picture on its own (guidepic), then the order if new ones were moved between old ones.
// A picture that's uploaded is marked as saved straight away, so pressing Save again after an error never sends it twice.
async function gSave(f) {
  const base = { t: f.t.trim(), e: f.e.trim(), ev: f.ev ? [f.ev] : [], for: f.for, body: f.body.trim() };
  let row = f.id ? (await api('guideedit', { id: f.id, ...base, order: f.pics.filter(p => !p.nw).map(p => p.k) })).row : (await api('guideadd', base)).row;
  f.id = row.id;
  const news = f.pics.filter(p => p.nw); let n = 0;
  for (const p of news) {
    gfProg = `Uploading picture ${++n} of ${news.length}…`; render();
    row = (await api('guidepic', { id: row.id, img: p.img, th: p.th, w: p.w, h: p.h })).row;
    const got = row.pics[row.pics.length - 1]; Object.assign(p, { nw: false, k: got.k, th: got.th, img: undefined });
  }
  const want = f.pics.map(p => p.k);
  if (news.length && want.join('|') !== row.pics.map(p => p.k).join('|')) row = (await api('guideedit', { id: row.id, ...base, order: want })).row;
  return row;
}
function onSubmitG(e) {
  if (e.target.id !== 'gaf') return false;
  e.preventDefault(); if (gfBusy || !gf) return true;
  const f = gf, wasEdit = !!f.id; gfMsg = '';
  if (!f.t.trim()) { gfMsg = 'Give the guide a title.'; render(); return true; }
  if (!f.pics.length && !f.body.trim()) { gfMsg = 'Add a picture or some text first.'; render(); return true; }
  gfBusy = true; gfProg = ''; render();
  gSave(f).then(row => { XG = [row].concat(XG.filter(x => x.id !== row.id)); xgSave(); gf = null; gNote = wasEdit ? 'Saved ✓' : 'Guide added ✓ everyone can see it now'; })
    .catch(err => { gfMsg = err.message; if (f.id) XG = XG.filter(x => x.id !== f.id); }).finally(() => { gfBusy = false; gfProg = ''; render(); if (!gf) xgLoad(true); });
  return true;
}
