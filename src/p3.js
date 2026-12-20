// ---------- Leaders' duty board (Blue, 20 Dec): today's leader jobs, who owns each one, who's on it and what's done ----------
// Jobs come from the role duties plus today's events. Leaders tap a job to say "I'll do it" or "Done". Anyone can help out:
// it then reads "X is helping out", never as someone falling behind. Only Blue sees the history (op 'dutyhist'), with a search.
const DJ = (id, role, e, t, more) => ({ id, role, e, t, more });
function dutyJobs(c) {
  const ev = c.ev, has = n => ev.tags.some(t => t.n.startsWith(n)) || ev.rows.some(r => r.n.startsWith(n)), tag = n => ev.tags.find(t => t.n.startsWith(n));
  const timed = ev.rows.map(r => `${tx(c.k, r.h)} ${r.n}`).join(', ');
  const j = [
    DJ('mail', 'manager', '📮', 'Daily mail and notice', 'Post the daily mail at reset and pin today’s notice. 📣 Posts has them ready to copy.'),
    DJ('remind', 'manager', '🔔', 'Event reminders', timed ? `Today: ${timed}. Remind in mail, Discord and notices before each one.` : 'Nothing timed today. Remind people about today’s events in chat.'),
    DJ('car', 'goddess', '🐪', 'Caravan coachman', `The coachman is picked at ${pickTxt(c.cfg, c.k)} server time. Check 🐪 Caravan, post who it is and mark no-shows.`),
    DJ('recruit', 'recruiter', '👋', 'Welcome new members', 'Accept applications, welcome each new member, explain the rules and share the Discord. Be around in kingdom chat.'),
    DJ('rally', 'progresstracker', '⚔️', 'Rallies and duel points', 'Watch rallies through the day. If someone isn’t rallying right, check in kindly. Keep an eye on duel points.'),
    DJ('diplo', 'diplomat', '🕊️', 'Plunders, attacks and server news', 'Follow up any plunders or attacks on us, and catch up on server chat and Discord.'),
    DJ('tech', 'shapeshifter', '🏛️', 'Alliance tech and donations', `Check the tech being researched and remind people to donate. Encourage daily rallies.${techNextTxt()} Leaders → 🏛️ Tech keeps the levels.`),
    DJ('chat', 'guide', '💬', 'Questions in chat and notices', 'Answer questions in alliance chat, repost guides when needed and remove old notices. Shout out good effort.'),
  ];
  if (c.cheese) j.push(DJ('cheese', 'goddess', '🧀', 'Cheese Thief', 'Lead the rallies at 16:00 and 22:00 server time. Main squad until the damage target, then one weak hero for the offliners.'));
  if (has('Hunt Battle')) j.push(DJ('hunt', 'goddess', '🎯', 'Hunt Battle', 'Organise and lead the Hunt Battle.'));
  if (has('Undead Siege')) j.push(DJ('siege', 'goddess', '🧟', 'Undead Siege', 'Organise and lead the Undead Siege.'));
  const solo = ['Gold Thieves', 'Pandemic Experience', 'Celia'].filter(has);
  if (solo.length) j.push(DJ('solo', 'goddess', '🎪', 'Solo events', `On today: ${solo.join(', ').replace('Celia', 'Celia’s Hunting Day')}. Remind people and see who’s joining.`));
  const cc = tag('Canyon Conquest'); if (cc) j.push(DJ('canyon', 'godofwar', '🏜️', `Canyon Conquest${cc.note ? ` (${cc.note})` : ''}`, cc.note === 'sign-ups' ? 'Get the sign-ups in today.' : 'Run today’s round and keep the team on track.'));
  const ex = tag('Elixir Scramble'); if (ex) j.push(DJ('elixir', 'godofwar', '🧪', `Elixir Scramble ${ex.note ? `(${ex.note})` : ''}`.trim(), 'Chase sign-ups and set the teams in 🧪 Elixir.'));
  if (c.d === 6) j.push(DJ('kvk', 'godofwar', '🏰', 'KvK battle', 'Share the plan and keep the alliance together for the battle.'));
  const gs = GUIDES.filter(g => g.ev.some(x => has(x)));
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
    return `<div class="dj${s.done ? ' done' : ''}${mine.has(j.role) ? ' mine' : ''}"><button class="djh" data-dopen="${j.id}" aria-expanded="${o}"><span class="dje">${s.done ? '✅' : j.e}</span><span class="djt"><b>${esc(j.t)}</b><span class="small muted">${d ? `${roleE(d.name)} ${esc(d.name)}${owners.length ? ': ' + owners.map(esc).join(', ') : ''}` : 'Anyone'}</span>${s.txt ? `<span class="small djs">${s.txt}</span>` : ''}</span><span class="djc">${o ? '▴' : '▾'}</span></button>
${o ? `<div class="djb"><p class="small" style="margin:0 0 8px">${esc(j.more)}</p><div class="chips">${(j.g || []).map(g => `<button class="chip gbtn" data-guide="${g.id}">📘 ${esc(g.t)}</button>`).join('')}${s.done ? (s.mineAny ? `<button class="chip gbtn" data-dset="${j.id}|">↩︎ Not done yet</button>` : '') : `${s.mineOn ? `<button class="chip gbtn" data-dset="${j.id}|">Not me after all</button>` : `<button class="chip gbtn" data-dset="${j.id}|mine">🙋 I’ll do it</button>`}<button class="chip gbtn on" data-dset="${j.id}|done">✓ Done</button>`}</div></div>` : ''}</div>`; };
  const king = S.role === 'king';
  return `<section class="card"><h2>✅ Today’s duties <small>${esc(SRV[SET.srv].al)} · ${nDone} of ${list.length} done</small></h2><div class="dbar"><span style="width:${list.length ? Math.round(nDone / list.length * 100) : 0}%"></span></div>
<div class="djl">${list.map(rowH).join('')}</div><p class="note">Tap a job for details. Anyone can pick up a job, so jump in if you see one open.</p>${dMsg ? `<p class="err">${esc(dMsg)}</p>` : ''}${king ? `<button class="btn alt sm" data-dhist style="margin-top:8px">📜 History (only you see this)</button>` : ''}</section>${king && dHist ? dutyHist() : ''}`;
}
function dutyHist() {
  const q = dq.trim().toLowerCase(), J = {};
  for (const r of dHist) { const k = r.day + '|' + r.srv; (J[k] = J[k] || []).push(r); }
  const days = Object.keys(J).sort().reverse(), lab = id => { const j = dutyJobs(ctx(today())).find(x => x.id === id); return j ? j.t : id; };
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
const guidesFor = name => GUIDES.filter(g => g.ev.some(n => String(name || '').startsWith(n)));
const gChip = name => guidesFor(name).map(g => `<button class="chip gbtn gch" data-guide="${g.id}">📘 Guide</button>`).slice(0, 1).join('');
let gView = '';
function guidesView() {
  const c = ctx(today()), names = c.ev.tags.map(t => t.n).concat(c.ev.rows.map(r => r.n)), now = GUIDES.filter(g => names.some(n => g.ev.some(x => n.startsWith(x))));
  const card = g => `<button class="gcard" data-guide="${g.id}"><img src="guides/${g.id}-t.webp" alt="" loading="lazy" width="150" height="225"><span>${g.e} ${esc(g.t)}</span></button>`;
  return `<section class="card"><h2>📘 Blue’s Clues guides <small>${GUIDES.length} guides</small></h2><p class="small muted" style="margin:0 0 10px">Made by Blue. Tap one to open it, then pinch to zoom.</p>${now.length ? `<h3 class="gh">On today</h3><div class="gg">${now.map(card).join('')}</div><h3 class="gh">All guides</h3>` : ''}<div class="gg">${GUIDES.filter(g => !now.includes(g)).map(card).join('')}</div></section>`;
}
function guideOpen(id) {
  const g = GUIDES.find(x => x.id === id); if (!g) return;
  let ov = document.getElementById('gov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'gov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); document.body.append(ov);
    ov.addEventListener('click', e => { if (e.target.closest('[data-gclose]')) { ov.hidden = true; document.documentElement.classList.remove('leadopen'); } }); }
  ov.innerHTML = `<div class="lobar"><button class="btn alt sm" data-gclose>← Back</button><b>${g.e} ${esc(g.t)}</b></div><div class="gimg"><img src="guides/${g.id}.webp" alt="${esc(g.t)} guide by Blue"></div>`;
  ov.hidden = false; document.documentElement.classList.add('leadopen'); ov.querySelector('.gimg').scrollTop = 0;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-guide]'); if (b) { e.preventDefault(); guideOpen(b.dataset.guide); } });
