// ---------- p8: event sign-ups, schedule changes by Blue or the Goddess, what only each role can do ----------

// ---- schedule changes (docs k 'sched': {ch: [{id, k, op: 'move'|'off'|'add', n, h, e, note, by}]}) ----
// Blue, 21 Dec: "goddess should also be able to adjust event schedule if needed, but let me know if they do"
const schedDoc = (srv = SET.srv) => { const f = FS[srv], d = f && f.docs && f.docs.sched; return d && d.v && Array.isArray(d.v.ch) ? d : { v: { ch: [] }, rev: d ? d.rev : undefined }; };
const srvOfCfg = cfg => Object.keys(SRV).find(x => SRV[x] === cfg);
const EV0 = events;
events = function (cfg, k) { // eslint-disable-line no-global-assign
  const r = EV0(cfg, k), s = srvOfCfg(cfg); if (!s || typeof FS === 'undefined' || !FS[s]) return r;
  const ch = schedDoc(s).v.ch.filter(c => c && c.k === k); if (!ch.length) return r;
  let rows = r.rows.slice(), tags = r.tags.slice();
  for (const c of ch) {
    const hit = x => x.n === c.n && (c.from == null || x.h === c.from);
    if (c.op === 'off') { const was = rows.some(hit) || tags.some(x => x.n === c.n); rows = rows.filter(x => !hit(x)); tags = tags.filter(x => x.n !== c.n); if (was) tags.push({ e: '🚫', n: `${c.n}${c.from == null ? '' : ' ' + hm(c.from)}: not on today`, off: true }); }
    else if (c.op === 'move') rows = rows.map(x => !x.moved && hit(x) ? { ...x, h: c.h, note: `moved from ${hm(x.h)}`, moved: true } : x);
    else if (c.op === 'add') { if (typeof c.h === 'number') rows.push({ h: c.h, e: c.e || '📌', n: c.n, note: c.note || '', added: true }); else tags.push({ e: c.e || '📌', n: c.n, note: c.note || '', added: true }); }
  }
  rows.sort((a, b) => a.h - b.h);
  return { ...r, rows, tags };
};
const canSched = () => ONLINE && !!S && (S.role === 'king' || (isLead() && ((S.jobs && S.jobs[SET.srv]) || []).includes('goddess')));
const SCH_ADD = [['🧀', 'Cheese Thief 1'], ['🧀', 'Cheese Thief 2'], ['🧟', 'Undead Siege'], ['🎯', 'Hunt Battle'], ['💎', 'Crystal Cluster Valley'], ['👑', 'Royal City Scramble'], ['🧪', 'Elixir Scramble'], ['🏜️', 'Canyon Conquest'], ['⚔️', 'KvK battle'], ['📌', 'Other']];
let schOpen = '', schBusy = false, schMsg = '';
const schBtn = k => canSched() ? ` <button class="lk sm schb" data-schd="${k}" aria-expanded="${schOpen === k}">${schOpen === k ? 'Done' : '✏️ Change'}</button>` : '';
function schEd(k) {
  if (!canSched() || schOpen !== k) return '';
  const cfg = SRV[SET.srv], base = EV0(cfg, k), ch = schedDoc().v.ch.filter(c => c.k === k), chOf = (n, h) => ch.find(c => c.n === n && c.op !== 'add' && (c.from ?? null) === h);
  const row = (label, n, h) => { const c = chOf(n, h), off = c && c.op === 'off', mv = c && c.op === 'move', id = esc(n + '|' + (h ?? ''));
    return `<div class="schr${off ? ' off' : ''}"><span class="scn">${label}</span>${h != null && !off ? `<input type="time" step="300" value="${hm(mv ? c.h : h)}" data-scht="${id}" aria-label="New time for ${esc(n)}"><button class="btn sm" data-schm="${id}">Move</button>` : ''}<button class="btn sm${off ? ' on' : ''}" data-scho="${id}">${off ? 'Put back' : 'Off today'}</button>${mv ? `<button class="lk sm" data-schx="${esc(c.id)}">Undo move</button>` : ''}</div>`; };
  const adds = ch.filter(c => c.op === 'add');
  return `<div class="sched-ed"><p class="small muted" style="margin:0 0 6px">Changes for ${DF[dow(k)]} only, in server time. Everyone sees them straight away${S.role === 'king' ? '' : ' and Blue gets a ping'}. Reminders follow them.</p>
${base.rows.map(r => row(`${r.e} ${esc(r.n)} <small>${hm(r.h)}</small>`, r.n, r.h)).join('')}${base.tags.map(g => row(`${g.e} ${esc(g.n)}${g.note ? ` <small>${esc(g.note)}</small>` : ''}`, g.n, null)).join('')}
${adds.map(c => `<div class="schr"><span class="scn">${c.e || '📌'} ${esc(c.n)} <small>${typeof c.h === 'number' ? hm(c.h) : 'all day'}${c.note ? ' · ' + esc(c.note) : ''}</small> <span class="tag us">added</span></span><button class="lk sm" data-schx="${esc(c.id)}">Remove</button></div>`).join('')}
<div class="scha"><select data-scha-n aria-label="Event to add">${SCH_ADD.map(([e, n]) => `<option value="${esc(n)}">${e} ${esc(n)}</option>`).join('')}</select><input data-scha-o placeholder="Name" aria-label="Event name" hidden><input type="time" step="300" data-scha-h aria-label="Start time (leave empty for all day)"><input data-scha-note placeholder="Note (optional)" maxlength="60" aria-label="Note"><button class="btn sm pri" data-scha="${k}">+ Add</button></div>
${schMsg ? `<p class="err small">${esc(schMsg)}</p>` : ''}</div>`;
}
const tH = v => { const m = /^(\d\d?):(\d\d)$/.exec(v || ''); return m ? +m[1] + (+m[2]) / 60 : null; };
const dayTxt = k => `${DN[dow(k)]} ${kd(k).getUTCDate()} ${MN[kd(k).getUTCMonth()]}`;
async function schSave(ch, say) {
  const f = F(); if (!f) return; f.docs = f.docs || {};
  const cur = schedDoc(), old = cur.v.ch, keep = add(today(), -14);
  const v = { ch: ch.filter(c => c.k >= keep).slice(-200) };
  f.docs.sched = { ...cur, v }; schMsg = ''; render();
  schBusy = true;
  try { const r = await api('put', { srv: SET.srv, k: 'sched', v, rev: cur.rev, say }); f.docs.sched.rev = r.rev; }
  catch (e) { schMsg = e.message; f.docs.sched = { ...cur, v: { ch: old } }; try { const g = await api('doc', { srv: SET.srv, k: 'sched' }); f.docs.sched = g.v ? { v: g.v, rev: g.rev } : { v: { ch: [] }, rev: g.rev }; } catch {} }
  schBusy = false; render();
}
function onClickS(b) {
  const d = b.dataset;
  if ('schd' in d) { schOpen = schOpen === d.schd ? '' : d.schd; schMsg = ''; render(); return true; }
  if (!canSched() || !schOpen) return false;
  if (schBusy && ('schm' in d || 'scho' in d || 'schx' in d || 'scha' in d)) return true;
  const k = schOpen, ch = schedDoc().v.ch.slice(), id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by = S.n || S.u;
  const rid = v => { const i = v.lastIndexOf('|'), f = v.slice(i + 1); return { n: v.slice(0, i), from: f === '' ? null : +f }; }, same = (c, r) => c.k === k && c.n === r.n && c.op !== 'add' && (c.from ?? null) === r.from;
  if ('schm' in d) { const r = rid(d.schm), inp = b.parentElement.querySelector('[data-scht]'), h = tH(inp && inp.value); if (h == null) { schMsg = 'Pick a time first.'; render(); return true; }
    schSave(ch.filter(c => !same(c, r)).concat([{ id: id(), k, op: 'move', n: r.n, from: r.from, h, by }]), `${r.n}${r.from == null ? '' : ' (' + hm(r.from) + ')'} on ${dayTxt(k)} moved to ${hm(h)} server time.`); return true; }
  if ('scho' in d) { const r = rid(d.scho), was = ch.find(c => same(c, r) && c.op === 'off'), at = r.from == null ? '' : ' ' + hm(r.from);
    schSave(was ? ch.filter(c => !same(c, r)) : ch.filter(c => !same(c, r)).concat([{ id: id(), k, op: 'off', n: r.n, from: r.from, by }]), was ? `${r.n}${at} is back on for ${dayTxt(k)}.` : `${r.n}${at} is off on ${dayTxt(k)}.`); return true; }
  if ('schx' in d) { const c = ch.find(x => x.id === d.schx); if (!c) return true; schSave(ch.filter(x => x.id !== d.schx), c.op === 'add' ? `${c.n} on ${dayTxt(c.k)} was removed.` : `${c.n} on ${dayTxt(c.k)} is back at its usual time.`); return true; }
  if ('scha' in d) { const box = b.parentElement, sel = box.querySelector('[data-scha-n]').value, other = box.querySelector('[data-scha-o]').value.trim(), h = tH(box.querySelector('[data-scha-h]').value), note = box.querySelector('[data-scha-note]').value.trim().slice(0, 60);
    const n = (sel === 'Other' ? other : sel).slice(0, 40); if (!n) { schMsg = 'Give the event a name.'; render(); return true; }
    const e = (SCH_ADD.find(x => x[1] === sel) || ['📌'])[0];
    schSave(ch.concat([{ id: id(), k, op: 'add', n, e, ...(h == null ? {} : { h }), ...(note ? { note } : {}), by }]), `${n} added on ${dayTxt(k)}${h == null ? '' : ' at ' + hm(h) + ' server time'}.`); return true; }
  return false;
}
document.addEventListener('change', e => { const t = e.target; if (t && 'schaN' in t.dataset) { const o = t.parentElement.querySelector('[data-scha-o]'); if (o) o.hidden = t.value !== 'Other'; } });

// ---- 🙋 Are you in? (Blue, 21 Dec: "i want everyone to be able to press which cheese they are gonna join for the next cheese. as well as other optional events") ----
const OPT = [
  { id: 'cheese', e: '🧀', n: 'Cheese Thief', is: r => /^Cheese Thief [12]$/.test(r.n) },
  { id: 'siege', e: '🧟', n: 'Undead Siege', is: r => r.n === 'Undead Siege' },
  { id: 'hunt', e: '🎯', n: 'Hunt Battle', is: r => r.n === 'Hunt Battle' && r.note !== 'once a month' },
  { id: 'royal', e: '👑', n: 'Royal City Scramble', is: r => r.n === 'Royal City Scramble' },
  { id: 'crystal', e: '💎', n: 'Crystal Cluster Valley', is: r => r.n === 'Crystal Cluster Valley' }
];
// Canyon Conquest has no 🙋 button (Blue, 21 Dec: "canyon conquest doesn’t need an i’m in button. just needs a reminder to press edit squad before u log off"):
// a 'Before you log off' checklist line Wednesday to Sunday of Canyon weeks (Blue's 21 Dec schedule: "reminder to update/edit squad before reset"),
// (Monday's "Register for Canyon Conquest" comes from the HQ day jobs)
// Blue, 21 Dec: "You get gems when you like the top players in the arenas daily"
TASKS.push(['reset', 'arenalike', 'Like the top players in the arenas', () => true, () => 'Free gems every day']);
// Blue, 24 Dec: the button is "Edit troop" and each round is fought at 19:00 server time, so it has to be pressed before then (not just before reset)
TASKS.push(['off', 'canyonsq', 'Canyon Conquest: press Edit Troop before 19:00', c => (c.d >= 3 || c.d === 0) && canyonOn(c.srv, c.k),
  c => c.d === 4 ? 'It’s hero day, so press it once your hero upgrades are done, before the battle at 19:00 server time' : 'Canyon Conquest uses your squad as it was when you last saved it, so save it after any upgrades, before the battle at 19:00 server time']);
const CANYON_JOB = /press Edit (Squad|Troop) in Canyon Conquest/i;
const weekLeft = k => { const out = [k]; while (dow(out[out.length - 1]) !== 0 && out.length < 7) out.push(add(out[out.length - 1], 1)); return out; }; // today to Sunday: picks reset each Monday
const chKey = k => 'ch' + k.replace(/-/g, '');
// the next Cheese Thief day that isn't over yet (over = the last trap of that day has started)
function nextCheese(c) {
  const now = Date.now();
  for (let i = 0; i < 8; i++) { const k = add(c.k, i), rs = events(c.cfg, k).rows.filter(r => /^Cheese Thief [12]$/.test(r.n));
    if (rs.length && rs.some(r => at(k, r.h).getTime() > now)) return { k, rs }; }
  return null;
}
function optRows(c, soon) {
  const days = weekLeft(c.k), out = [];
  for (const o of OPT) {
    if (o.id === 'cheese') {
      const nc = nextCheese(c); if (!nc || (soon && nc.k > add(c.k, 1))) continue;
      const t = i => { const x = nc.rs.find(y => y.n === 'Cheese Thief ' + i); return x ? ' · ' + tx(nc.k, x.h) : ''; };
      out.push({ ...o, pk: chKey(nc.k), when: nc.k === c.k ? 'today' : DF[dow(nc.k)], ch: [['c1', '🧀 1st' + t(1)], ['c2', '🧀 2nd' + t(2)], ['off', '💤 Joining offline'], ['no', 'Can’t make it']] });
      continue;
    }
    const hits = []; for (const k of days) { const e = events(c.cfg, k); for (const r of (o.tag ? e.tags : e.rows)) if (o.is(r)) hits.push({ k, h: r.h, n: r.n, note: r.note }); }
    if (!hits.length || (soon && !hits.some(x => x.k <= add(c.k, 1)))) continue;
    const k0 = hits[0].k, dset = [...new Set(hits.map(x => x.k))];
    let ch = [['in', '✋ I’m in'], ['no', 'Can’t make it']], when = dset.map(k => k === c.k ? 'today' : DN[dow(k)]).join(', ');
    // Blue, 24 Dec: "say it’s for sunday" (then "i lie, you can show all the events for the whole week there"): Crystal Cluster Valley shows all week,
    // with its day in full
    if (o.id === 'crystal') { const sl = hits.filter(x => x.k === k0); ch = sl.map((x, i) => ['s' + (i + 1), `Slot ${i + 1} · ${tx(k0, x.h)}`]).concat([['no', 'Can’t make it']]); when = k0 === c.k ? `${DF[dow(k0)]} (today)` : DF[dow(k0)]; }
    else if (!o.tag) { const x = hits[0]; when += ' · ' + tx(x.k, x.h); }
    out.push({ ...o, ch, when });
  }
  return out;
}
// the day goes first in bold, then the time (Blue, 24 Dec: "make sure the day its on is in bold letters")
const whenB = w => { const [d0, ...rest] = String(w || '').split(' · '); return `<b class="od">${esc(d0.charAt(0).toUpperCase() + d0.slice(1))}</b>${rest.length ? ' · ' + esc(rest.join(' · ')) : ''}`; };
function signupCard(c, soon, only) {
  const f = F(); if (!ONLINE || !f) return '';
  const rows = optRows(c, soon).filter(r => !only || r.id === only); if (!rows.length) return '';
  const mine = f.myPicks || {};
  const lsum = r => { if (!isLead() || !f.picks) return ''; const ps = f.picks.filter(p => p.event === (r.pk || r.id)); if (!ps.length) return '<p class="small muted" style="margin:4px 0 0">Leaders: nobody has answered yet.</p>';
    const by = k => ps.filter(p => p.choice === k).map(p => p.who);
    return `<details class="small lsum"><summary>Leaders: ${r.ch.filter(([k]) => by(k).length).map(([k, l]) => `${l.split(' · ')[0]} ${by(k).length}`).join(' · ')}</summary>${r.ch.map(([k, l]) => by(k).length ? `<p style="margin:4px 0 0"><b>${esc(l.split(' · ')[0])}</b>: ${by(k).map(esc).join(', ')}</p>` : '').join('')}</details>`; };
  return `<section class="card"${only ? '' : ' id="signups"'}><h2>${only ? '🧀 Cheese Thief' : '🙋 Are you in?'} <small>${only ? esc(rows[0].when) : soon ? 'today and tomorrow' : 'this week'}</small></h2><p class="small muted" style="margin:0 0 4px">Tap what you’ll join so leaders can plan. Tap again to undo. Cheese Thief picks are for the next one only and clear once it’s over; the rest reset each Monday.</p>
${rows.map(r => `<div class="opt"><p class="ot"><b>${r.e} ${esc(r.n)}</b> <span class="small muted">${whenB(r.when)}</span></p><div class="seg wrap" role="group" aria-label="${esc(r.n)}">${r.ch.map(([k, l]) => `<button class="${mine[r.pk || r.id] === k ? 'on' : ''}" aria-pressed="${mine[r.pk || r.id] === k}" data-pick="${r.pk || r.id}|${k}">${esc(l)}</button>`).join('')}</div>${lsum(r)}</div>`).join('')}</section>`;
}

// ---- what only each role can do (Blue, 21 Dec: "it could be good to add for a specific leader what permissions u have that others dont") ----
const POWERS = {
  recruiter: ['Open 🔑 Logins to copy a member’s login message or reset their PIN'],
  guide: ['Add, edit and remove guides in 📘 Guides'],
  goddess: ['Change the event schedule in 📅 Events (Blue gets a ping)']
};
const KING_POWERS = ['Pick who holds each role and who’s on the Council', 'Say yes or no to leaders’ role suggestions', 'See the duty board history', 'Read Safe House reports about leaders', 'See every login and change the schedule'];
const powersHtml = (id, who) => (POWERS[id] || []).length ? `<p class="pw small"><b>🔑 Only ${who} and Blue can:</b> ${POWERS[id].map(esc).join('; ')}.</p>` : '';
const kingCard = () => ONLINE && S && S.role === 'king' ? `<details class="card you kpw"><summary><b>👑 Only you can</b> <span class="small muted">tap to see</span></summary><ul class="plain small">${KING_POWERS.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="small muted" style="margin:6px 0 0">Every leader can post announcements, edit Caravan and Elixir, tick the duty board and set reminders.</p></details>` : '';

// ---- 🏖️ Time off (Blue, 21 Dec: "a time off/planned inactivity calendar"; the refresh also adds what people post in each Discord's #timeoff) ----
let awBusy = false, awMsg = '', awOpen = false;
const awayRows = () => { const f = F(), d = f && f.docs && f.docs.away; return (d && d.v && d.v.rows) || []; };
const dShort = k => `${DN[dow(k)]} ${kd(k).getUTCDate()} ${MN[kd(k).getUTCMonth()]}`;
function awayCard() {
  if (!ONLINE || !F()) return '';
  // Blue, 23 Dec: "don’t let everyone see players time off. just leaders": a member only ever sees their own (the server sends no one else's)
  const lead = isLead(), t = today(), rows = awayRows().filter(r => r.to >= t && (lead || r.u === S.u)), now = rows.filter(r => r.from <= t), soon = rows.filter(r => r.from > t);
  const line = r => `<li class="awr"><span><b>${esc(r.n)}</b> <span class="small muted">${r.from === r.to ? dShort(r.from) : `${dShort(r.from)} – ${dShort(r.to)}`}${r.note ? ' · ' + esc(r.note) : ''}${r.src === 'discord' ? ' · from Discord' : ''}</span></span>${r.u === S.u || isLead() ? `<button class="lk sm" data-awdel="${esc(r.id)}" aria-label="Remove ${esc(r.n)}’s time off">Remove</button>` : ''}</li>`;
  return `<section class="card" id="away"><h2>${lead ? '🏖️ Time off <small>planned inactivity</small>' : '🏖️ My time off <small>only leaders see it</small>'}</h2>
${now.length ? `<p class="small" style="margin:0 0 4px"><b>Away now</b></p><ul class="plain aw">${now.map(line).join('')}</ul>` : ''}${soon.length ? `<p class="small" style="margin:8px 0 4px"><b>Coming up</b></p><ul class="plain aw">${soon.map(line).join('')}</ul>` : ''}${rows.length ? '' : `<p class="small muted" style="margin:0">${lead ? 'Nobody has time off coming up.' : 'You have no time off coming up.'}</p>`}
${awOpen ? `<form id="awf" class="awf"><label>First day away<input type="date" name="from" min="${t}" value="${t}" required></label><label>Last day away<input type="date" name="to" min="${t}" value="${t}" required></label><input name="note" maxlength="120" placeholder="Note, e.g. holiday, low activity, shield up"><div class="btnrow"><button class="btn pri" type="submit">Save</button><button class="btn" type="button" data-awopen>Cancel</button></div></form>` : `<button class="btn sm" data-awopen>+ Add my time off</button>`}
${awMsg ? `<p class="err small">${esc(awMsg)}</p>` : ''}<p class="note">${lead ? 'Only leaders see everyone’s time off. Members see just their own, on their Me tab. ' : 'So leaders know you’re not inactive. '}Posts in your Discord’s #timeoff get added here at each refresh.</p></section>`;
}
async function awaySend(body) {
  if (awBusy) return; awBusy = true; awMsg = '';
  try { const r = await api('away', { srv: SET.srv, ...body }); const f = F(); f.docs = f.docs || {}; f.docs.away = { v: { rows: r.rows }, rev: r.rev }; awOpen = false; }
  catch (e) { awMsg = e.message; }
  awBusy = false; render();
}
function onClickA(b) {
  const d = b.dataset;
  if ('awopen' in d) { awOpen = !awOpen; awMsg = ''; render(); return true; }
  if ('awdel' in d) { awaySend({ a: 'del', id: d.awdel }); return true; }
  return false;
}
document.addEventListener('submit', e => { if (e.target && e.target.id === 'awf') { e.preventDefault(); e.stopImmediatePropagation(); const fd = new FormData(e.target); awaySend({ a: 'add', from: fd.get('from'), to: fd.get('to'), note: fd.get('note') }); } }, true);

// ---- 🗞️ Server recaps for leaders (Blue, 21 Dec: written at each refresh from the Discord servers, also posted in each Discord's #recaps) ----
function recapsView() {
  const f = F(), rs = ((f && f.posts) || []).filter(p => p.kind === 'recap').sort((a, b) => a.at < b.at ? 1 : -1);
  return `<section class="card"><h2>🗞️ Server recaps <small>leaders only</small></h2><p class="small muted" style="margin:0">What’s been happening on the server and in Discord, with next steps. The same recap goes in each Discord’s #recaps. Reply in the main leadership chat, not in #recaps, so the recaps stay easy to read.</p></section>${rs.length ? rs.map(postHtml).join('') : '<section class="card"><p class="muted" style="margin:0">No recaps yet. The first one comes with the next refresh.</p></section>'}`;
}

// ---- 💋 a new edition of ROGUE shows at the top of Notices until it's opened (Blue, 21 Dec) ----
function rogueNew() {
  if (SET.srv !== '376') return '';
  const f = F(), r = ((f && f.posts) || []).filter(p => p.kind === 'rogue').sort((a, b) => a.at < b.at ? 1 : -1)[0];
  if (!r || Date.now() - Date.parse(r.at) > 7 * 864e5) return '';
  let seen = ''; try { seen = localStorage.getItem('bhq.rogue') || ''; } catch {}
  return String(r.id) === seen ? '' : `<button class="card rogue-new" data-rogue="${esc(String(r.id))}"><b>💋 New edition of ROGUE is out</b>${r.title ? ` <span class="small">${esc(r.title)}</span>` : ''}<span class="small muted"> · tap to read</span></button>`;
}
function onClickR(b) {
  if (!('rogue' in b.dataset)) return false;
  try { localStorage.setItem('bhq.rogue', b.dataset.rogue); } catch {}
  render(); setTimeout(() => { const h = document.getElementById('rogue'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
  return true;
}
