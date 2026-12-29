// ---------- ⏱️ My timers (Today tab): Covert Ops, ministers and anything else, with phone pings, calendar files and a screenshot reader ----------
// Saved on the server (only the member sees them; the server pings their phone at the chosen time). The Claude preview and
// no-connection saves stay on this phone only. The screenshot reader runs on the phone itself (Tesseract, in site/ocr/), no Claude needed.
const TK = [['claim', '🎁', 'Covert Ops Claim'], ['help', '🤝', 'Covert Ops Help'], ['plunder', '💰', 'Covert Ops Plunder'], ['minister', '👑', 'Minister'], ['other', '⏱️', 'Other']];
const tkOf = k => TK.find(x => x[0] === k) || TK[4];
let TM = { list: null, at: 0, loading: false, msg: '', busy: false }, TF = null, OCR = { state: '', found: [], msg: '', base: 0 };
const tmKey = () => 'bhq.tmr.' + ((S && S.u) || '');
function tmLocal() { if (TM.list) return TM.list; try { TM.list = JSON.parse(localStorage.getItem(tmKey()) || '[]') || []; } catch { TM.list = []; } return TM.list; }
function tmSave() { try { localStorage.setItem(tmKey(), JSON.stringify((TM.list || []).filter(t => Date.parse(t.ends_at) > now() - 864e5))); } catch {} }
const tmOnline = () => typeof ONLINE !== 'undefined' && ONLINE && typeof TOK !== 'undefined' && !!TOK;
async function tmLoad() {
  if (!tmOnline() || TM.loading) return;
  TM.loading = true; TM.at = Date.now();
  try { const r = await api('timers'); TM.list = (r.timers || []).concat(tmLocal().filter(t => t.loc)); tmSave(); }
  catch {} finally { TM.loading = false; render(); }
}
function parseLeft(t) {
  const s = String(t || '').toLowerCase().replace(/,/g, ' ').trim(); if (!s) return null;
  let ms = 0, hit = false; const u = { d: 864e5, h: 36e5, m: 6e4, s: 1e3 };
  const dm = s.match(/(\d+)\s*d(?:ays?)?\b/); if (dm) { ms += +dm[1] * u.d; hit = true; }
  const clock = s.match(/(\d{1,3}):(\d{2})(?::(\d{2}))?/);
  if (clock) { ms += clock[3] != null ? (+clock[1] * 3600 + +clock[2] * 60 + +clock[3]) * 1e3 : (+clock[1] * 60 + +clock[2]) * 1e3; hit = true; }
  else for (const [k, v] of [['h', u.h], ['m', u.m], ['s', u.s]]) { const m = s.match(new RegExp('(\\d+)\\s*' + k + '(?:\\w*)?\\b')); if (m && !(k === 'm' && /\d+\s*mo/.test(s))) { ms += +m[1] * v; hit = true; } }
  return hit && ms > 0 && ms < 8 * 864e5 ? ms : null;
}
const tWhen = ms => { const d = new Date(ms); if (SET.local) return `${myDay(d)} ${myTime(d)}`; const x = new Date(ms - 72e5); return `${DN[x.getUTCDay()]} ${hm(x.getUTCHours() + x.getUTCMinutes() / 60)} server`; };
// Covert Ops ping CO_MIN minutes before (Blue, 22 Dec: "It should be set for 3 mins before the time recorded on the screen"; 23 Dec: "make the covert op timers finish 2 mins before. 3 mins too much"),
// the rest 5 minutes before. Covert Ops start on "2 min before" until someone picks another option.
const CO_MIN = 2;
// ⏰ alarm links on (iPhone, alarms on in Me) and 📳 Ping only off (Blue, 29 Dec: "silent alarms if needed"): one switch for every timer button
const alOn = () => !!(DEV.alarm && IOS && !DEV.tbuzz);
const earlyMin = kind => ['claim', 'help', 'plunder'].includes(kind) ? CO_MIN : 5;
const pingOf = (kind, p, end) => p === 'none' ? null : p === 'early' && end - earlyMin(kind) * 6e4 > now() ? end - earlyMin(kind) * 6e4 : end;
const pingDef = kind => DEV.tping || (['claim', 'help', 'plunder', 'minister'].includes(kind) ? 'early' : 'end');

// Blue, 21 Dec: "i want the timers to say what they are and what server": every timer's name ends with its alliance and server
// (e.g. "Covert Ops claim · 2 h op · PRSM S402"), so the list, the 🔔 ping, the ⏰ alarm and the 📅 calendar entry all say it.
// Blue, 23 Dec: "make sure the first thing the timers say is SERVER NUMBER: HELP/CLAIM blab blah": names start with the server number,
// then the Covert Ops action in capitals, e.g. "402: CLAIM 2 h op", "376: HELP AlphaUr · UR", "402: Survival Battle training round".
const tmTag = s => `${s === '376' ? 'DEN' : s === '402' ? 'PRSM' : ''} S${s}`.trim();
const TM_ACT = [[/^Covert Ops claim\b(\s*·\s*)?/i, 'CLAIM'], [/^Covert Ops help\b(\s*·\s*)?/i, 'HELP'], [/^Covert Ops plunder\b(\s*·\s*)?/i, 'PLUNDER']];
const tmBare = label => { let l = String(label || 'Timer').trim().replace(/^\d{3}: /, '').replace(/ · (?:[A-Za-z]+ )?S\d{3}$/, ''); // old names ended "· PRSM S402"
  for (const [re, w] of TM_ACT) if (re.test(l)) { const rest = l.replace(re, '').trim(); l = w + (rest ? ' ' + rest : ''); break; }
  return l || 'Timer'; };
const tmName = (label, s) => `${s || SET.srv}: ${tmBare(label)}`.slice(0, 60);
const isLab = (x, lab) => { const a = tmBare(x), b = tmBare(lab); return a === b || a.startsWith(b + ' · '); }; // old and new names both match
async function tmAdd(kind, label, end, ping) {
  if (TM.busy) return; TM.busy = true; TM.msg = ''; label = tmName(label, SET.srv);
  const silent = !!ping && DEV.tsilent === true; // Blue, 24 Dec: "can u make it so i can choose whether a timer is silent or not" (new timers follow the last pick)
  const loc = { id: 'L' + now().toString(36) + Math.random().toString(36).slice(2, 5), srv: SET.srv, kind, label, ends_at: new Date(end).toISOString(), ping_at: ping ? new Date(ping).toISOString() : null, silent, loc: 1 };
  try {
    if (tmOnline()) {
      try { const r = await api('timer', { kind, label, end: loc.ends_at, ping: loc.ping_at, silent }); tmLocal().push(r.timer); TM.msg = ping ? `⏱️ Added. Your phone gets a ${silent ? 'silent ' : ''}ping ${ping < end ? `${Math.round((end - ping) / 6e4)} minutes before` : 'when it ends'}.` : '⏱️ Added.'; }
      catch (e) { if (/connection/i.test(e.message)) { tmLocal().push(loc); TM.msg = 'No connection, so it’s saved on this phone only and won’t ping. 📅 adds it to your calendar instead.'; } else { TM.msg = e.message; return false; } }
    } else { tmLocal().push(loc); TM.msg = '⏱️ Added on this phone. Tap 📅 to get a calendar alert.'; }
    tmSave(); return true;
  } finally { TM.busy = false; render(); }
}
// 🔔 / 🔕 on a running timer: the ping makes a sound or comes silently
async function tmSil(id) {
  const t = tmLocal().find(x => String(x.id) === String(id)); if (!t || t.loc || !tmOnline()) return;
  try { const r = await api('tsilent', { id: t.id, silent: !t.silent }); t.silent = r.silent === true; tmSave(); TM.msg = t.silent ? '🔕 That ping comes without a sound now.' : '🔔 That ping makes a sound again.'; }
  catch (e) { TM.msg = e.message; }
  render();
}
async function tmDel(id) {
  const L = tmLocal(), t = L.find(x => String(x.id) === String(id)); if (!t) return;
  if (!t.loc && tmOnline()) { try { await api('untimer', { id: t.id }); } catch (e) { TM.msg = e.message; render(); return; } }
  TM.list = L.filter(x => x !== t); tmSave(); render();
}
// Blue, 27 Dec: "i wanna get the timer 1 or 2 mins before. not just the ping": an early ping (10 or 5 min) is followed by the timer itself
// TM_LAST minutes before the end: a second push (server), the ⏰ phone alarm, and a calendar alert
const TM_LAST = 2;
const tmAlerts = t => { const e = t.ping_at ? Math.round((Date.parse(t.ends_at) - Date.parse(t.ping_at)) / 6e4) : 0; return e > TM_LAST ? [e, TM_LAST] : [TM_LAST, 0]; };
function tmIcs(ts) { saveIcs(ts.map(t => ({ s: Date.parse(t.ends_at), n: tmName(t.label, t.srv), mins: 5, alarms: tmAlerts(t) })), ts.length > 1 ? 'blues-hq-timers' : 'blues-hq-timer'); }

// ⚡ Quick Covert Ops (Blue, 21 Dec: "automatic alarms for covert ops could be like 1:57 (because most are 2 hrs long) and then also
// higher lvl ones are 4 hours long"): one tap = a 2 h or 4 h timer with a ping CO_MIN minutes before it ends, and a ⏰ alarm then if alarms are on.
const QOPS = [2, 4];
const qLab = h => `Covert Ops claim · ${h} h op`, qShow = h => `🕵️ ${h} h op · ${h - 1}:${60 - CO_MIN}`;
function quickOp(h, a) {
  if (!QOPS.includes(h)) return;
  const end = now() + h * 36e5, ping = end - CO_MIN * 6e4, lab = qLab(h); // the timer runs to the real end; ping and alarm come at 1:58 / 3:58
  tmAdd('claim', lab, end, tmOnline() ? ping : null);
  if (a) a.href = alarmUrl(ping, tmName(lab + `, ${CO_MIN} min left`, SET.srv)); // the link opens the alarm shortcut once this click is done
}
// Blue, 21 Dec schedule: "add a bubble timer option - custom, but also times just under the shield durations you can buy from the ad shop".
// Known shield lengths: 8 h (the free ones) and 24 h. Other Alliance Duel shop lengths aren't confirmed yet, so "Other" covers them.
const QSH = [8, 24], shLab = h => `Shield · ${h} h`, shShow = h => `🛡️ ${h} h shield · ${h - 1}:55`;
function shieldOp(h, a) {
  if (!QSH.includes(h)) return;
  const end = now() + h * 36e5, ping = end - 5 * 6e4, lab = shLab(h);
  tmAdd('other', lab, end, tmOnline() ? ping : null);
  if (a) a.href = alarmUrl(end - TM_LAST * 6e4, tmName(lab + `, ${TM_LAST} min left`, SET.srv));
}
// ⚔️ Survival Battle round (Blue, 23 Dec: "set it up so i can auto press a timer that goes off 5 or 10 mins before the end of training SB no
// matter what time it is", "also i want it to say how much time between that time"; 24 Dec: "with the training timer ending before sb ends. can u
// just change that to be the current sb round. add in whatever sb round is currently happening"): one tap = a timer to the end of the round
// that's on now, whatever it is, named after it (e.g. "376: SB Train Soldiers round ⚔️"), ping 5 or 10 minutes before. Once that ping time
// has passed it moves on to the next round.
const QSB = [10, 5], sbLabOf = r => `SB ${SBN[r][1]} round ${SBN[r][0]}`;
function sbCur(mins) {
  const n = now(), t0 = kd(today()).getTime();
  for (let i = 0; i < 3; i++) { const k = dk(new Date(t0 + i * 864e5)), L = SB[dow(k)];
    for (let j = 0; j < L.length; j++) { const start = Date.parse(k + 'T00:00:00Z') + (j * 4 + 2) * 36e5, end = start + 4 * 36e5; if (end - mins * 6e4 > n) return { start, end, r: L[j] }; } } // server time is UTC-2
  return null;
}
function sbOp(mins, a) {
  if (!QSB.includes(mins)) return;
  const R = sbCur(mins); if (!R) return;
  const ping = R.end - mins * 6e4, have = tmLocal().some(t => t.srv === SET.srv && /^(\d{3}: )?(SB |Survival Battle)/.test(t.label) && Date.parse(t.ends_at) === R.end && Date.parse(t.ping_at || 0) === ping);
  if (have) { TM.msg = 'That round already has this timer.'; render(); return; }
  tmAdd('other', sbLabOf(R.r), R.end, tmOnline() ? ping : null);
  if (a) a.href = alarmUrl(R.end - TM_LAST * 6e4, tmName(`SB ${SBN[R.r][1]}, ${TM_LAST} min left`, SET.srv));
}
// ⏱️ next to each event on the Events tab (Blue, 23 Dec: "have the option to set timers next to the individual events for 5 or 10 mins before"):
// tap ⏱️, then 10 or 5 min: a timer to the event's start with its ping that many minutes before (and a ⏰ alarm on iPhone if alarms are on)
let EVT_OPEN = '';
const evtLab = r => `${r.e} ${r.n}`.slice(0, 44);
const evtHas = (start, lab, mins) => tmLocal().some(t => t.srv === SET.srv && isLab(t.label, lab) && Date.parse(t.ends_at) === start && (t.ping_at ? Date.parse(t.ping_at) === start - mins * 6e4 : mins === 10));
function evtRow(k, r) {
  const start = +at(k, r.h), lab = evtLab(r);
  return `<li class="evtm"><span class="small">⏱️ Timer, ping me before it starts:</span>${[10, 5].filter(m => start - m * 6e4 > now()).map(m => { const has = evtHas(start, lab, m), t = `${has ? '✓ ' : ''}${m} min`;
    return alOn() && !has ? `<a class="chip tk" href="#" data-evtm="${k}|${r.h}|${m}">${t}</a>` : `<button class="chip tk${has ? ' on' : ''}" data-evtm="${k}|${r.h}|${m}"${has ? ' disabled' : ''}>${t}</button>`; }).join('')}</li>`;
}
function evtOp(key, a) {
  const [k, hs, ms] = String(key).split('|'), h = +hs, mins = +ms, r = events(SRV[SET.srv], k).rows.find(x => x.h === h) || (h === pickH(SRV[SET.srv]) ? { e: '🐪', n: 'Caravan coachman picked' } : null);
  if (!r || ![5, 10].includes(mins)) return;
  const start = +at(k, h), ping = start - mins * 6e4, lab = evtLab(r);
  if (ping <= now() || evtHas(start, lab, mins)) { render(); return; }
  tmAdd('other', lab, start, tmOnline() ? ping : null);
  if (a) a.href = alarmUrl(start - TM_LAST * 6e4, tmName(`${r.n}, ${TM_LAST} min`, SET.srv));
}
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-tquick]'); if (a) quickOp(+a.dataset.tquick, a); const b = e.target.closest && e.target.closest('a[data-tshield]'); if (b) shieldOp(+b.dataset.tshield, b); const c = e.target.closest && e.target.closest('a[data-tsb]'); if (c) sbOp(+c.dataset.tsb, c); const v = e.target.closest && e.target.closest('a[data-evtm]'); if (v) evtOp(v.dataset.evtm, v); });
function timersCard() {
  if (!S) return '';
  if (tmOnline() && !TM.loading && Date.now() - TM.at > 120e3) setTimeout(tmLoad, 0);
  const n = now(), all = tmLocal().filter(t => ![...CYC_LAB].some(l => isLab(t.label, l))).sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  const run = all.filter(t => Date.parse(t.ends_at) > n), done = all.filter(t => Date.parse(t.ends_at) <= n);
  const row = t => { const e = Date.parse(t.ends_at), [, ic] = tkOf(t.kind), over = e <= n;
    return `<div class="tmr${over ? ' done' : ''}"><span class="ti2">${over ? '✅' : ic}</span><span class="tl"><b>${esc(tmName(t.label, t.srv))}</b><small>${esc(tmTag(t.srv))} · ${over ? 'Finished' : `${esc(tWhen(e))}`}${t.ping_at && !over ? (t.silent ? ' · 🔕 silent' : ' · 🔔') : ''}${t.loc ? ' · this phone only' : ''}</small></span>${over ? '' : `<span class="cd">${inTxt(e - n)}</span>`}<span class="tb">${!over && t.ping_at && !t.loc && tmOnline() ? `<button class="ib" data-tsil="${esc(String(t.id))}" aria-label="${t.silent ? 'Ping with sound' : 'Make the ping silent'}">${t.silent ? '🔕' : '🔔'}</button>` : ''}${over ? '' : alarmBtn(e, tmName(t.label, t.srv), 'ib al')}${over ? '' : `<button class="ib" data-tmics="${esc(String(t.id))}" aria-label="Add to calendar">📅</button>`}<button class="ib" data-tmdel="${esc(String(t.id))}" aria-label="Remove">✕</button></span></div>`; };
  const noPush = tmOnline() && !(DEV.push && DEV.push.on);
  return `<section class="card" id="timers"><h2>⏱️ My timers</h2>
${TM.msg ? `<p class="small tmsg">${esc(TM.msg)}</p>` : ''}
${run.length ? run.map(row).join('') : `<p class="small muted" style="margin:0 0 8px">No timers running. Add one so you never miss a claim, a plunder or your minister turn.</p>`}
${done.length ? `<details class="tdone"><summary class="small muted">${done.length} finished</summary>${done.map(row).join('')}<button class="btn alt sm" data-tmclear style="margin-top:6px">Clear finished</button></details>` : ''}
${run.length > 1 ? `<button class="btn alt sm" data-tmicsall style="margin:6px 0 0">📅 Add all to my calendar</button>` : ''}
<div class="tquick"><span class="small">⚡ Started a Covert Op? Tap its length for a ping 2 minutes before it ends.</span>${QOPS.map(h => alOn() ? `<a class="chip tk" href="#" data-tquick="${h}">${qShow(h)}</a>` : `<button class="chip tk" data-tquick="${h}">${qShow(h)}</button>`).join('')}${alOn() ? '<span class="small muted">⏰ It sets a phone alarm too.</span>' : DEV.alarm && IOS ? '<span class="small muted">📳 <span>Ping only, no phone alarm</span></span> <button class="chip" data-tfbuzz>⏰ <span>Set an alarm too</span></button>' : IOS ? `<span class="small muted">Pings only.</span> ${alGo('Turn on phone alarms')}` : ''}</div>
${(() => { const R = sbCur(5); if (!R) return ''; const [e, nm] = SBN[R.r];
  return `<div class="tquick" id="tsb"><span class="small">${e} <span>Survival Battle round: tap for a ping before it ends.</span></span><span class="small muted"><span>${R.start <= now() ? 'On now:' : 'Next:'}</span> <b>${esc(nm)}</b> <span>ends</span> <span>${esc(tWhen(R.end))}</span> · <b class="cd">${inTxt(R.end - now())}</b> <span>to go</span></span>${QSB.map(m => alOn() ? `<a class="chip tk" href="#" data-tsb="${m}">${e} <span>${m} min before</span></a>` : `<button class="chip tk" data-tsb="${m}">${e} <span>${m} min before</span></button>`).join('')}</div>`; })()}
<div class="tquick"><span class="small">🛡️ Shield up? Tap its length for a ping 5 minutes before it drops. Other lengths: use Other below.</span>${QSH.map(h => alOn() ? `<a class="chip tk" href="#" data-tshield="${h}">${shShow(h)}</a>` : `<button class="chip tk" data-tshield="${h}">${shShow(h)}</button>`).join('')}</div>
<div class="tkinds">${TK.map(([k, ic, nm]) => `<button class="chip tk${TF && TF.kind === k ? ' on' : ''}" data-tmk="${k}">${ic} ${k === 'other' ? 'Other' : esc(nm.replace('Covert Ops ', ''))}</button>`).join('')}</div>
${TF ? tmForm() : `<p class="small muted" style="margin:6px 0 0">Pick one to add a timer${tmOnline() ? `. Your phone gets a ping when it’s time. If that ping comes early, the timer goes off again ${TM_LAST} minutes before the end` : ''}.</p>`}
${noPush ? `<p class="note">Pings need notifications on. Turn them on in 👤 Me → 🔔 Notifications.</p>` : ''}
</section>`;
}
// Blue, 24 Dec: "also add a timers tab in the today tab": ✅ My day keeps one line that opens ⏱️ Timers, with how many are running
function tmPeek() {
  if (!S) return '';
  const n = now(), run = tmLocal().filter(t => Date.parse(t.ends_at) > n && ![...CYC_LAB].some(l => isLab(t.label, l))).sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at)), nx = run[0];
  return `<section class="card tpeek"><button class="tpk" data-sub="today|timers"><span class="tpi" aria-hidden="true">⏱️</span><span class="tpt"><b>My timers</b><small>${run.length ? `<span>${run.length === 1 ? 'One running' : `${run.length} running`}</span> · <span class="tpn">${esc(nx.label)}</span> <span>${inTxt(Date.parse(nx.ends_at) - n)}</span>` : '<span>Nothing running. Tap to set one</span>'}</small></span><span class="tpa" aria-hidden="true">›</span></button></section>`;
}
// ---------- 🔁 Repeating timers (Today tab), the timed buttons from Blue's old HQ ----------
// Blue, 21 Dec: "i want all my older buttons back pls … just the timed buttons". Tap Collected and it counts down to the next one.
// Kept per account (alliance) on this phone; with pings on, each one is also a server timer (label "<name> ready") so the phone
// gets a ping and other devices pick it up. Hours are the ones from her old HQ.
const CYC = [['stam', '⚡ Stamina', 4, 'twice a day, 4 h apart'], ['tav', '🍺 Tavern free recruit', 58, 'about every 58 h'], ['falc', '🦅 Falcon Quests', 6, 'cash in on Mon, Wed and Fri'],
  ['sanc', '🏯 Sanctuary rewards', 7, 'idle rewards stop at 7 h'], ['expl', '⛺ Explorer Camp', 7, 'idle rewards stop at 7 h'], ['gens', '🏭 Generators', 7, 'collect resources every 7 h'],
  // Blue, 28 Dec: "you gotta donate to alliance tech every 6 hours so make it unchecked every 6 hours and add it to the timed ones",
  // then "same thing" for the allies' covert ops, Plunder 4 caravans and the enemy covert ops lines (6 hours like the donation)
  // Blue, 29 Dec, about the allies' covert ops row: "this doesn’t need to be a timer", so it's a plain tick again
  ['donate', '🏛️ Alliance tech donation', 6, 'every 6 hours'],
  ['plunder', '🐪 Caravan plunders', 6, 'every 6 hours'], ['enemyops', '🎯 Enemy covert ops check', 6, 'every 6 hours']];
// and "add the timed ones to the list and make them look like the rest, just make it so when u tick it, it sends u notification when its
// ready again and unchecks itself": they're rows of ✅ Today's checklist now (p1). A tick starts the countdown and the ping; when it's
// ready again the row is unticked by itself. Tapping a ticked row takes the tick and its ping away.
const CYC_CK = { stam: 'Collect stamina', tav: 'Free recruit in the Tavern', falc: 'Falcon Quests', sanc: 'Collect Sanctuary rewards', expl: 'Collect Explorer Camp rewards', gens: 'Collect from the generators' };
const cycLab = n => n + ' ready', CYC_LAB = new Set(CYC.map(c => cycLab(c[1])));
const cyKey = () => `bhq.cyc.${(S && S.u) || ''}.${SET.srv}`;
let CYM = '';
function cyGet() { try { return JSON.parse(localStorage.getItem(cyKey()) || '{}') || {}; } catch { return {}; } }
function cyPut(o) { try { localStorage.setItem(cyKey(), JSON.stringify(o)); } catch {} }
// when it was last collected: this phone's tap, or a server timer from another device (its end minus the hours)
const cyOf = id => CYC.find(x => x[0] === id), cyNext = c => { const l = cyLast(c); return l ? l + c[2] * 36e5 : 0; }, cyOn = c => cyNext(c) > now();
function cyLast(c) { let t = cyGet()[c[0]] || 0; for (const x of tmLocal()) if (isLab(x.label, cycLab(c[1])) && x.srv === SET.srv) t = Math.max(t, Date.parse(x.ends_at) - c[2] * 36e5); return t; }
// Blue, 28 Dec: "i want all of the “timers” that I SET to actually be timers": on iPhone with ⏰ alarms on, ticking a timed checklist row
// also sets the phone alarm, 2 minutes before it's ready again (like the quick timers). The collect runs after the click, so the link can open first.
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-ckal]'); if (!a) return; const cy = cyOf(a.dataset.ck); if (!cy) { e.preventDefault(); return; }
  a.href = alarmUrl(now() + cy[2] * 36e5 - TM_LAST * 6e4, tmName(`${cy[1]} ready, ${TM_LAST} min left`, SET.srv)); setTimeout(() => cyCollect(cy[0]), 0); });
async function cyCollect(id) {
  const c = CYC.find(x => x[0] === id); if (!c) return;
  const o = cyGet(); o[id] = now(); cyPut(o); CYM = ''; render();
  if (!tmOnline()) return;
  const lab = cycLab(c[1]), end = now() + c[2] * 36e5;
  try {
    for (const t of tmLocal().filter(x => isLab(x.label, lab) && x.srv === SET.srv && !x.loc)) { await api('untimer', { id: t.id }).catch(() => {}); TM.list = tmLocal().filter(x => x !== t); }
    const r = await api('timer', { kind: 'other', label: tmName(lab, SET.srv), end: new Date(end).toISOString(), ping: new Date(end).toISOString() });
    tmLocal().push(r.timer); tmSave();
  } catch (e) { CYM = e.message || 'Couldn’t set the ping. The timer still counts down here.'; }
  render();
}
async function cyUndo(id) {
  const c = cyOf(id); if (!c) return;
  const o = cyGet(); delete o[id]; cyPut(o); CYM = '';
  const lab = cycLab(c[1]), mine = tmLocal().filter(x => isLab(x.label, lab) && x.srv === SET.srv);
  TM.list = tmLocal().filter(x => !mine.includes(x)); tmSave(); render();
  for (const t of mine.filter(x => !x.loc)) await api('untimer', { id: t.id }).catch(() => {});
}
// 👑 Minister turns (Blue, 24 Dec: "wanna be able to set minister timers via screenshot for a certain time. also read the minister name /
// i want it to say (SERVER): Minister of xxxx 🔨(emoji that suits)"). A screenshot of the post (after closing and opening it again) shows its
// title at the top and "Your expected appointment time is 2026-12-24 11:56:10" at the bottom. That time is the phone's own time (the game's
// "Local Time"), checked on hers: 33 in the queue × 5 min from 09:11 = 11:56. The timer runs to that time and is named after the post.
const MIN_POSTS = [['Minister of Construction', '🔨', /minister\W*of\W*constr/i], ['Minister of Development', '🔬', /minister\W*of\W*devel/i], ['Minister of War', '⚔️', /minister\W*of\W*war\b/i],
  ['Minister of Strategy', '🩹', /minister\W*of\W*strat/i], ['Minister of the Inner Court', '🌾', /inner\W*court/i], ['Chief of Affairs', '🏛️', /chief\W*of\W*affair/i], ['Chief of War', '🛡️', /chief\W*of\W*war\b/i], ['Queen', '👑', /\bqueen\b/i]];
const minPostOf = t => MIN_POSTS.find(x => x[0] === String(t || '').replace(/\s*\(.*$/, '').trim());
const minPost = () => (TF && minPostOf(TF.post)) || minPostOf((AD[dow(today())] || { buff: [''] }).buff[0]) || MIN_POSTS[1]; // today's pick to start
const minLab = P => `${P[0]} ${P[1]}`;
function ocrMinister(L, H, base) {
  const byY = L.filter(l => l.text).slice().sort((a, b) => ((a.bbox || {}).y0 || 0) - ((b.bbox || {}).y0 || 0));
  const fix = t => t.replace(/[0-9OoIl|:.\-]{6,}/g, m => m.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1')).replace(/\s+/g, ' ');
  const txt = fix(byY.map(l => l.text).join(' ')), top = fix(byY.filter(l => !l.bbox || l.bbox.y0 < H * 0.3).map(l => l.text).join(' ')); // the title is near the top
  const P = MIN_POSTS.find(x => x[2].test(top)) || MIN_POSTS.slice(0, -1).find(x => x[2].test(txt));
  const i = txt.search(/expected|appoint\w*\s*time|time\s*is\s*20\d\d/i), m = i < 0 ? null : /(20\d\d)\s*[-–.]\s*(\d{1,2})\s*[-–.]\s*(\d{1,2})\s+(\d{1,2})\s*[:.]\s*(\d{2})\s*[:.]\s*(\d{2})/.exec(txt.slice(i, i + 90));
  let at = 0;
  if (m) { const [Y, Mo, D, h, mi, sc] = m.slice(1).map(Number), loc = new Date(Y, Mo - 1, D, h, mi, sc).getTime(), srv = Date.UTC(Y, Mo - 1, D, h, mi, sc) + 2 * 36e5;
    const fits = t => t > base - 10 * 6e4 && t < base + 6 * 36e5; // a queue holds 50 people, 5 minutes each
    at = fits(loc) ? loc : fits(srv) ? srv : loc; }
  return { post: P ? P[0] : '', at };
}
function tmForm() {
  const [k, ic, nm] = tkOf(TF.kind);
  if (k === 'minister') {
    const q = Math.max(0, Math.min(99, +(TF.q != null ? TF.q : DEV.minQ || 0))), P = minPost(), at = TF.at && TF.at > now() ? TF.at : 0;
    return `<div class="tform"><b>${ic} Minister: my turn</b>
<label class="fl"><span>Post</span> <select id="tfpost" data-tf="post" translate="no">${MIN_POSTS.map(x => `<option value="${esc(x[0])}"${x === P ? ' selected' : ''}>${x[1]} ${esc(x[0])}</option>`).join('')}</select></label>
<div class="pbtns" style="margin:6px 0"><label class="btn alt sm shot">📷 Read a screenshot<input type="file" accept="image/*" data-tshot hidden></label></div>
${tmOcrView()}
${at ? `<p class="small tfound" id="minfound"><span>📷 Your expected appointment:</span> <b>${esc(tWhen(at))}</b> · <span class="cd">in ${inTxt(at - now())}</span> <button class="chip" data-tfmq>Use the queue count instead</button></p>`
  : `<p class="small muted" style="margin:0 0 4px">📷 Screenshot your post once it shows “Your expected appointment time” (close it and open it again), and I’ll time it to that.</p>
<label class="fl"><span>Or: people in the queue ahead of you</span> <input id="tfq" type="number" inputmode="numeric" min="0" max="99" value="${q}" data-tf="q"></label>
<p class="small muted" style="margin:4px 0">Each minister holds the post for 5 minutes, so your turn is in about <b>${q * 5} min</b>. To get pinged before a speedup round instead, use 🔔 in 👑 Minister timing.</p>`}
${tmPing()}
<div class="pbtns">${addBtn('data-tfadd', 'Add timer', !!(at || q))}<button class="btn alt sm" data-tfx>Cancel</button></div>${alNote(at || q)}</div>`;
  }
  const ms = parseLeft(TF.left), base = OCR.base && TF.fromShot ? OCR.base : now();
  return `<div class="tform"><b>${ic} ${esc(nm)}</b>
<div class="pbtns" style="margin:6px 0"><label class="btn alt sm shot">📷 Read a screenshot<input type="file" accept="image/*" data-tshot hidden></label></div>
${tmOcrView()}
<label class="fl">Time left <input id="tfl" type="text" inputmode="text" autocomplete="off" placeholder="e.g. 2:14:05 or 1d 3h" maxlength="30" value="${esc(TF.left || '')}" data-tf="left"></label>
${TF.left && !ms ? `<p class="small bad" style="margin:2px 0">Type it like 2:14:05, 45:10, 1d 03:22:10 or 2h 5m.</p>` : ms ? `<p class="small muted" style="margin:2px 0">Ends <b>${esc(tWhen(base + ms))}</b>${base < now() - 6e4 ? ` (counted from when the screenshot was saved, ${inTxt(now() - base)} ago)` : ''}.</p>` : ''}
<label class="fl">${k === 'other' ? 'What’s it for?' : 'Note (optional)'} <input id="tfn" type="text" maxlength="40" placeholder="${k === 'other' ? 'e.g. Shield ends' : 'e.g. UR op'}" value="${esc(TF.note || '')}" data-tf="note"></label>
${tmPing()}
<div class="pbtns">${addBtn('data-tfadd', 'Add timer', !!ms && (k !== 'other' || !!(TF.note || '').trim() || alOn()))}<button class="btn alt sm" data-tfx>Cancel</button></div>${alNote(ms)}</div>`;
}
function tmPing() {
  if (!tmOnline()) return '';
  const p = TF.ping || pingDef(TF.kind);
  return `<div class="tping small">🔔 Ping me ${[['end', 'when it ends'], ['early', `${earlyMin(TF.kind)} min before`], ['none', 'no ping']].map(([v, t]) => `<button class="chip${p === v ? ' on' : ''}" data-tfp="${v}">${t}</button>`).join('')}${p === 'none' ? '' : `<button class="chip${DEV.tsilent ? ' on' : ''}" data-tfsil>🔕 Silent</button>`}</div>`;
}
function tmOcrView() {
  if (OCR.state === 'load') return `<p class="small tmsg">📷 Reading the screenshot… ${OCR.first ? 'The first time takes a little longer while the reader downloads (about 5 MB).' : ''}</p>`;
  if (OCR.msg) return `<p class="small bad">${esc(OCR.msg)}</p>`;
  if (OCR.ops && OCR.ops.length) {
    const f = OCR.f, L = opsShown(), sel = L.filter(o => o.on), RC = { UR: 'ur', SSR: 'ssr', SR: 'sr' };
    if (OCR.map) return `<div class="tfound small" id="opsfound"><b>Found ${OCR.ops.length} timers on the map.</b> <span>Pick which ones to time:</span>
<ul class="opl">${OCR.ops.map((o, i) => `<li><label><input type="checkbox" data-opon="${i}"${o.on ? ' checked' : ''}> <b>${esc(o.t)}</b> <span class="muted">${esc(tWhen((OCR.base || now()) + o.ms))}</span></label></li>`).join('')}</ul>
<div class="pbtns">${addBtn('data-opsadd', `Add ${OCR.ops.filter(o => o.on).length} timer${OCR.ops.filter(o => o.on).length === 1 ? '' : 's'}`, OCR.ops.some(o => o.on))}</div>${alNote(OCR.ops.some(o => o.on), OCR.ops.filter(o => o.on).length)}
<p class="muted" style="margin:4px 0 0">${tmOnline() ? 'Each one pings you 2 minutes before it ends. ' : ''}A timer half hidden behind a pop-up can’t be read, so close pop-ups first. Check the times match your screen.</p></div>`;
    return `<div class="tfound small" id="opsfound"><b>Found ${OCR.ops.length} ops on your screenshot.</b> <span>Pick which ones to time:</span>
<div class="pbtns" style="margin-top:6px"><button class="chip${f.up ? ' on' : ''}" data-opf="up">👍 only</button>${['UR', 'SSR', 'SR'].map(r => `<button class="chip${f.r.includes(r) ? ' on' : ''}" data-opf="${r}">${r}</button>`).join('')}</div>
${L.length ? `<ul class="opl">${L.map(o => `<li><label><input type="checkbox" data-opon="${o.i}"${o.on ? ' checked' : ''}> ${o.rar ? `<span class="rar ${RC[o.rar]}">${o.rar}</span>` : ''}<b translate="no">${esc(o.name || 'No name read')}</b>${o.up ? ' 👍' : ''} <span class="muted">${esc(o.t)}</span></label></li>`).join('')}</ul>` : '<p class="muted" style="margin:6px 0">None match. Tick another rarity or turn off 👍 only.</p>'}
<div class="pbtns">${addBtn('data-opsadd', `Add ${sel.length} timer${sel.length === 1 ? '' : 's'}`, !!sel.length)}${L.length > 1 ? (sel.length === L.length ? `<button class="btn alt sm" data-opsone>⭐ <span>Just the best one</span></button>` : `<button class="btn alt sm" data-opsall>☑️ <span>Tick them all</span></button>`) : ''}</div>${alNote(sel.length, sel.length)}${L.length > 1 && !OCR.all ? `<p class="muted" style="margin:4px 0 0"><span>Only the best one is ticked, so take a new screenshot when you go to claim it. Better ones may have shown up by then</span></p>` : ''}
<p class="muted" style="margin:4px 0 0">${tmOnline() ? 'Each one is named after the player and pings you 2 minutes before the time on your screen, so you’ve got time to open the game. Names and rarity are read from the picture, so check them.' : 'Each one is named after the player. Names and rarity are read from the picture, so check them.'}</p></div>`;
  }
  if (!OCR.found.length) return '';
  return `<div class="tfound small"><b>Found ${OCR.found.length} time${OCR.found.length > 1 ? 's' : ''}.</b> ${OCR.found.length > 1 ? 'Tap the one you want:' : 'Check it matches your screen:'}<div class="pbtns" style="margin-top:4px">${OCR.found.map((f, i) => `<button class="chip${TF && TF.left === f.t ? ' on' : ''}" data-tfo="${i}">${esc(f.t)}${f.ctx ? ` · ${esc(f.ctx)}` : ''}</button>`).join('')}</div></div>`;
}

// ---------- screenshot reader (on the phone) ----------
let OCRP = null;
function ocrWorker() {
  if (OCRP) return OCRP;
  const base = new URL('ocr/', location.href).href;
  OCRP = new Promise((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement('script'); s.src = base + 'tesseract.min.js'; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.appendChild(s); })
    .then(() => Tesseract.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base.slice(0, -1), langPath: base.slice(0, -1) }))
    .then(w => w.setParameters({ tessedit_pageseg_mode: '11' }).then(() => w))
    .catch(e => { OCRP = null; throw e; });
  return OCRP;
}
function ocrCanvas(img, light) {
  const W = img.width, H = img.height, sc = Math.min(W < 900 ? 2 : 1, 2240 / Math.max(W, H)), c = document.createElement('canvas'); // small pictures are enlarged: the reader misses digits in small text
  c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2], v = light ? (y > 170 ? 0 : 255) : y; p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0); return c;
}
// Blue, 23 Dec: "make sure the screenshot timer thing can read pics like this": Covert Ops on the map, white digits with a black outline
// over green ground, several at once. A map shot is spotted by how much of it is map green; then only near-white pixels are kept and
// the reader looks for digits and colons alone. A colon it takes for a digit is put back (01532:52 → 01:32:52, 00:22136 → 00:22:36).
function ocrIsMap(img) {
  const c = document.createElement('canvas'); c.width = 66; c.height = Math.max(1, Math.round(66 * img.height / img.width));
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
  const p = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 1] > p[i] + 15 && p[i + 1] > p[i + 2] + 10 && p[i + 1] > 60 && p[i + 1] < 200) n++;
  return n / (p.length / 4) > 0.3;
}
function ocrWhiteCanvas(img) {
  const c = ocrCanvas(img, false), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const mn = Math.min(p[i], p[i + 1], p[i + 2]), mx = Math.max(p[i], p[i + 1], p[i + 2]), v = mn > 200 && mx - mn < 40 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0); return c;
}
function ocrClock(raw) { // one reading of a map timer, or null
  const s = String(raw).replace(/\s+/g, ''); const m = s.match(/^(\d{1,2}):(\d\d):(\d\d)$/) || (s.length === 8 && s.includes(':') && s.match(/^(\d\d)[\d:](\d\d)[\d:](\d\d)$/));
  if (!m || +m[2] > 59 || +m[3] > 59 || +m[1] > 47) return null;
  const t = `${m[1].padStart(2, '0')}:${m[2]}:${m[3]}`; return { t, ms: parseLeft(t) };
}
function ocrMapTimes(L, H) {
  const out = [], seen = new Set();
  for (const l of L) { if (l.bbox && l.bbox.y1 < H * 0.045) continue;
    for (const tok of (l.text || '').match(/[\d:][\d: ]{5,9}\d/g) || []) { const c = ocrClock(tok); if (c && c.ms && !seen.has(c.t)) { seen.add(c.t); out.push({ ...c, ctx: '', y: l.bbox ? (l.bbox.y0 + l.bbox.y1) / 2 : 0 }); } } }
  return out.sort((a, b) => a.y - b.y);
}
const OCR_RX = [/(\d{1,2})\s*d\s*(\d{1,2})[:.](\d{2})[:.](\d{2})/g, /(\d{1,3})[:.](\d{2})[:.](\d{2})/g, /(\d{1,2})\s*d\s*(\d{1,2})\s*h(?:\s*(\d{1,2})\s*m)?/g, /(\d{1,2})\s*h\s*(\d{1,2})\s*m(?:\s*(\d{1,2})\s*s)?/g, /(\d{1,2})\s*m\s*(\d{1,2})\s*s/g];
function ocrTimes(lines, H) {
  const out = [], seen = new Set();
  lines.forEach((l, i) => {
    if (l.bbox && l.bbox.y1 < H * 0.045) return; // the phone's status bar (clock, battery)
    const txt = l.text.replace(/[0-9OoIl|:.]{4,}/g, m => m.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1'));
    const taken = [];
    for (const rx of OCR_RX) {
      rx.lastIndex = 0; let m;
      while ((m = rx.exec(txt))) {
        if (taken.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
        const t = m[0].replace(/\s+/g, ' ').replace(/\./g, ':').trim(), ms = parseLeft(t);
        if (!ms || /^\d{1,2}:\d{2}$/.test(t)) continue;
        taken.push([m.index, m.index + m[0].length]);
        if (seen.has(t)) continue; seen.add(t);
        const words = s => (s || '').replace(/[^A-Za-z0-9 '&-]+/g, ' ').replace(/\s+/g, ' ').trim();
        let ctx = words(txt.slice(0, m.index));
        if (!/[A-Za-z]{3}/.test(ctx) && i > 0) { const p = lines[i - 1]; if (!p.bbox || !l.bbox || l.bbox.y0 - p.bbox.y1 < 3 * (l.bbox.y1 - l.bbox.y0)) ctx = words(p.text); }
        out.push({ t, ms, ctx: /[A-Za-z]{3}/.test(ctx) ? ctx.slice(0, 32) : '' });
      }
    }
  });
  return out;
}
// Blue, 22 Dec (Covert Ops › Alliance Members Quest screenshot): "the option to choose only ... the ops with thumbs up, UR only, (highest on the list first
// obvi), SSR ... also their name would help. ... It should be set for 3 mins before the time recorded on the screen. give a chance to go to the app".
// Each timer on the list sits in a row with the player's name above it, the rarity (UR gold, SR blue; SSR read as the other colour or the letters) to
// the right of the name, and sometimes a red 👍 badge on the picture's top-left corner. Sizes are fractions of the screenshot's width, measured on hers.
const OPS_R = { UR: 0, SSR: 1, SR: 2 };
function ocrOps(L, W, H, col) {
  const px = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 4; return [col[i], col[i + 1], col[i + 2]]; };
  const hueOf = (x0, x1, y0, y1) => { const hs = []; for (let y = Math.max(0, y0); y < Math.min(H, y1); y += 2) for (let x = Math.max(0, x0); x < Math.min(W, x1); x += 2) { const [r, g, b] = px(x, y), mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 90) continue; let h = mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn); h = (h * 60 + 360) % 360; hs.push(h); } hs.sort((a, b) => a - b); return hs.length > 20 ? hs[hs.length >> 1] : null; };
  const thumb = (x0, x1, y0, y1) => { let n = 0, a = 1e9, b = -1, c = 1e9, d = -1; for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) { const [r, g, bb] = px(x, y); if (r > 170 && g < 100 && bb < 100) { n++; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } } const bw = b - a + 1, bh = d - c + 1; return n > 0 && bw > 0.033 * W && bw >= 0.75 * bh && n > 0.2 * bw * bh; };
  const out = [];
  L.forEach(l => {
    if (!l.bbox || l.bbox.y1 < H * 0.045) return;
    for (const t of ocrTimes([l], H)) {
      const th = Math.max(8, l.bbox.y1 - l.bbox.y0), cy = (l.bbox.y0 + l.bbox.y1) / 2;
      const nm = L.filter(n => n !== l && n.bbox && /[A-Za-z]{2}/.test(n.text) && !ocrTimes([n], H).length && n.bbox.x0 > 0.1 * W && n.bbox.x0 < 0.6 * W && (n.bbox.y0 + n.bbox.y1) / 2 < cy - 0.6 * th && (n.bbox.y0 + n.bbox.y1) / 2 > cy - 5 * th).sort((a, b) => b.bbox.y1 - a.bbox.y1)[0];
      const ny0 = nm ? nm.bbox.y0 : cy - 3.4 * th, nh = nm ? Math.max(8, nm.bbox.y1 - nm.bbox.y0) : th;
      const words = nm ? ((nm.words && nm.words.length ? nm.words.filter(w => w.bbox && w.bbox.x1 < 0.68 * W).map(w => w.text) : [nm.text])).join(' ') : '';
      const name = words.replace(/[^A-Za-z0-9_~\-. ]+/g, ' ').replace(/\s+(S?S?R|UR)\b.*$/, '').replace(/\s+/g, ' ').trim().slice(0, 24);
      const rTxt = nm ? (nm.words || []).filter(w => w.bbox && w.bbox.x0 >= 0.66 * W && w.bbox.x1 < 0.83 * W).map(w => w.text).join(' ') : '';
      const h = hueOf(Math.round(0.69 * W), Math.round(0.81 * W), Math.round(ny0 - 0.3 * nh), Math.round(ny0 + 1.3 * nh));
      const rar = /SSR/.test(rTxt) ? 'SSR' : h == null ? '' : h >= 15 && h <= 70 ? 'UR' : h >= 180 && h <= 255 ? 'SR' : 'SSR';
      const up = thumb(Math.round(0.02 * W), Math.round(0.11 * W), Math.round(ny0 - 0.5 * nh), Math.round(ny0 + 2.5 * nh));
      out.push({ t: t.t, ms: t.ms, name, rar, up, y: cy, on: true });
    }
  });
  return out.sort((a, b) => a.y - b.y);
}
const OPS_KIND = ['claim', 'help', 'plunder'];
// which ops the picker shows: 👍 only (or any), and the rarities ticked (UR + SSR to start); UR first, then SSR, SR, each in screen order
const opsShown = () => { const f = OCR.f || { up: false, r: ['UR', 'SSR'] }; return (OCR.ops || []).map((o, i) => Object.assign({ i }, o)).filter(o => (!f.up || o.up) && (!o.rar || f.r.includes(o.rar))).sort((a, b) => (OPS_R[a.rar] ?? 3) - (OPS_R[b.rar] ?? 3) || (b.up ? 1 : 0) - (a.up ? 1 : 0) || a.y - b.y); }; // best first: rarity, then 👍, then screen order
// ticks only the best op shown (Blue, 28 Dec), or every shown op after ☑️ Tick them all (OCR.all); map timers have no rarity, so they all stay ticked
const opsPick = () => { if (!OCR.ops || OCR.map) return; const L = opsShown(), keep = new Set(OCR.all ? L.map(o => o.i) : L.length ? [L[0].i] : []); OCR.ops.forEach((o, i) => { o.on = keep.has(i); }); };
async function ocrRead(file) {
  OCR = { state: 'load', found: [], msg: '', base: 0, first: !OCRP, f: OCR.f };
  const lm = file.lastModified || 0; OCR.base = lm && lm < now() && lm > now() - 6 * 36e5 ? lm : now();
  render();
  try {
    const img = await (window.createImageBitmap ? createImageBitmap(file) : new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); }));
    const w = await ocrWorker();
    const read = async light => { const c = ocrCanvas(img, light), r = await w.recognize(c, {}, { blocks: true, text: true }); const L = [];
      (r.data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => L.push({ text: l.text || '', bbox: l.bbox, words: (l.words || []).map(x => ({ text: x.text || '', bbox: x.bbox })) }))));
      if (!L.length) (r.data.text || '').split('\n').forEach(t => L.push({ text: t })); return { L, c }; };
    const lines = async light => { const { L, c } = await read(light); return ocrTimes(L, c.height); };
    if (TF && TF.kind === 'minister') { // a minister post: its title and "Your expected appointment time is …"
      let M = { post: '', at: 0 };
      for (const light of [false, true]) { const { L, c } = await read(light), r = ocrMinister(L, c.height, OCR.base); M = { post: M.post || r.post, at: r.at }; if (r.at) break; }
      OCR.state = '';
      if (M.post) TF.post = M.post;
      if (M.at > now() + 3e4) { TF.at = M.at; TF.fromShot = 1; }
      else OCR.msg = M.at ? 'That appointment time has already passed.' : 'I couldn’t find “Your expected appointment time” in that picture. Close the post and open it again so it shows, then take the screenshot.';
      render(); return;
    }
    const isOp = TF && OPS_KIND.includes(TF.kind), map = ocrIsMap(img);
    let found = [];
    if (map) { // Covert Ops on the map: digits only, then back to the reader's usual settings
      await w.setParameters({ tessedit_char_whitelist: '0123456789:' });
      try { const c = ocrWhiteCanvas(img), r = await w.recognize(c, {}, { blocks: true, text: true }), L = [];
        (r.data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => L.push({ text: l.text || '', bbox: l.bbox }))));
        found = ocrMapTimes(L, c.height); }
      finally { await w.setParameters({ tessedit_char_whitelist: '' }); }
      if (isOp && found.length > 1) { OCR.ops = found.map((x, i) => ({ t: x.t, ms: x.ms, name: `map op ${i + 1}`, rar: '', up: false, y: x.y, on: true })); OCR.map = 1; OCR.f = OCR.f || { up: false, r: ['UR', 'SSR'] }; }
    }
    if (isOp && !map) { // the Covert Ops list: names, rarity and 👍 too (the plain picture reads the dark names best)
      const { L, c } = await read(false), cc = document.createElement('canvas'); cc.width = c.width; cc.height = c.height;
      const g = cc.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, cc.width, cc.height);
      const ops = ocrOps(L, cc.width, cc.height, g.getImageData(0, 0, cc.width, cc.height).data);
      if (ops.length > 1) { OCR.ops = ops; OCR.f = OCR.f || { up: false, r: ['UR', 'SSR'] }; opsPick(); }
      found = ocrTimes(L, c.height);
    }
    if (!found.length) found = await lines(true);
    if (!found.length) found = await lines(false);
    OCR.found = found; OCR.state = '';
    if (!found.length) OCR.msg = 'I couldn’t find a timer in that picture. Type the time left instead.';
    else if (found.length === 1 && TF && !OCR.ops) { TF.left = found[0].t; TF.fromShot = 1; if (!TF.note && found[0].ctx && TF.kind !== 'minister') TF.note = found[0].ctx; }
  } catch (e) { OCR.state = ''; OCR.msg = e && e.message === 'load' ? 'The screenshot reader didn’t load. Check your connection and try again.' : 'I couldn’t read that picture. Type the time left instead.'; }
  render();
}

// ---------- events ----------
function timerClick(b) {
  const d = b.dataset;
  if (d.tmk) { TF = TF && TF.kind === d.tmk ? null : { kind: d.tmk }; OCR = { state: '', found: [], msg: '', base: 0 }; TM.msg = ''; render(); return true; }
  if ('tfx' in d) { TF = null; OCR = { state: '', found: [], msg: '', base: 0 }; render(); return true; }
  if (d.tfp) { TF.ping = d.tfp; DEV.tping = d.tfp; saveDev(); render(); return true; }
  if ('tfsil' in d) { DEV.tsilent = !DEV.tsilent; saveDev(); render(); return true; }
  if ('tfbuzz' in d) { DEV.tbuzz = DEV.tbuzz ? 0 : 1; saveDev(); render(); return true; }
  if ('goalarm' in d) { goAlarm('alarms'); return true; }
  if ('goquiet' in d) { goAlarm('alquiet'); return true; }
  if (d.opf) { const f = OCR.f || (OCR.f = { up: false, r: ['UR', 'SSR'] }); if (d.opf === 'up') f.up = !f.up; else f.r = f.r.includes(d.opf) ? f.r.filter(x => x !== d.opf) : f.r.concat(d.opf); opsPick(); render(); return true; }
  if ('opsadd' in d) { opsAdd(); return true; }
  if ('opsall' in d) { OCR.all = 1; opsPick(); render(); return true; }
  if ('opsone' in d) { OCR.all = 0; opsPick(); render(); return true; }
  if ('tfmq' in d) { if (TF) { TF.at = 0; TF.fromShot = 0; } OCR = { state: '', found: [], msg: '', base: 0 }; render(); return true; }
  if (d.tfo) { const f = OCR.found[+d.tfo]; if (f && TF) { TF.left = f.t; TF.fromShot = 1; if (f.ctx && !TF.noteTyped) TF.note = f.ctx; } render(); return true; }
  if ('tfadd' in d) { tfGo(); return true; }
  if (d.tquick) { quickOp(+d.tquick, null); return true; }
  if (d.tshield) { shieldOp(+d.tshield, null); return true; }
  if (d.tsb) { sbOp(+d.tsb, null); return true; }
  if (d.evt) { EVT_OPEN = EVT_OPEN === d.evt ? '' : d.evt; render(); return true; }
  if (d.evtm) { evtOp(d.evtm, null); return true; }
  if (d.cyc) { cyCollect(d.cyc); return true; }
  if (d.tmdel) { tmDel(d.tmdel); return true; }
  if (d.tsil) { tmSil(d.tsil); return true; }
  if (d.tmics) { const t = tmLocal().find(x => String(x.id) === d.tmics); if (t) tmIcs([t]); return true; }
  if ('tmicsall' in d) { tmIcs(tmLocal().filter(t => Date.parse(t.ends_at) > now())); return true; }
  if ('tmclear' in d) { tmLocal().filter(t => Date.parse(t.ends_at) <= now()).forEach(t => tmDel(t.id)); return true; }
  if (d.tmin) { const [ms, r, t] = d.tmin.split('|'), P = minPostOf(t), end = +ms; if (end > now() + 3e4) tmAdd('minister', P ? `${minLab(P)} · apply now` : `Minister: apply now (${r} round)`, end, tmOnline() ? end : null).then(() => { tab = 'today'; render(); }); return true; }
  return false;
}
// what Add timer would save, worked out without saving, so an iPhone alarm link can be set in the same tap
function tfPlan() {
  if (!TF) return null;
  const [k, , nm] = tkOf(TF.kind), p = TF.ping || pingDef(TF.kind);
  let end, label;
  if (k === 'minister') { const q = Math.max(0, Math.min(99, +(TF.q != null ? TF.q : DEV.minQ || 0))); if (TF.at && TF.at > now()) end = TF.at; else if (q) end = now() + q * 5 * 6e4; else return null; label = minLab(minPost()); }
  else { const ms = parseLeft(TF.left); if (!ms) return null; end = (OCR.base && TF.fromShot ? OCR.base : now()) + ms; const note = (TF.note || '').trim(); label = k === 'other' ? note : nm + (note ? ' · ' + note : ''); if (!label) return null; }
  return { k, p, end, label: label.slice(0, 60) };
}
function tfGo() {
  const P = tfPlan(); if (!P) return;
  if (P.end <= now() + 3e4) { TM.msg = 'That timer has already finished.'; render(); return; }
  tmAdd(P.k, P.label, P.end, tmOnline() ? pingOf(P.k, P.p, P.end) : null).then(ok => { if (ok) { if (OCR.found.length > 1) { TF = { kind: TF.kind, ping: TF.ping }; } else { TF = null; OCR = { state: '', found: [], msg: '', base: 0 }; } render(); } });
}
// Blue, 29 Dec: "my help screenshot stuff hasnt been setting timers automatically, its just giving me pings". On iPhone with ⏰ alarms on,
// Add timer and Add N timers (typed or read from a screenshot) are links that also run the alarm shortcut, 2 min before the end
// (the soonest one when several are added at once, since the shortcut sets one alarm a tap)
// Blue, 29 Dec: "i want the option to have them be silent alarms if needed", "like just haptics". The alarm shortcut can't pick an alarm's sound
// (Create Alarm only takes a time and a label), so 📳 Ping only (DEV.tbuzz) skips the alarm and keeps the ping, which only buzzes when the phone is on silent
const addBtn = (attr, txt, on) => alOn() && on ? `<a class="btn sm" href="#" ${attr}>${txt}</a>` : `<button class="btn sm" ${attr}${on ? '' : ' disabled'}>${txt}</button>`;
const alNote = (on, n) => !(IOS && on) ? '' : !DEV.alarm
  ? `<p class="small muted" style="margin:4px 0 0"><span>This only pings you. Want a phone alarm that rings even on silent?</span> ${alGo('Turn on phone alarms')}</p>`
  : DEV.tbuzz
  ? `<p class="small muted" style="margin:4px 0 0"><span>📳 Ping only, no phone alarm. On silent the ping just buzzes</span> <button class="chip" data-tfbuzz>⏰ <span>Set an alarm too</span></button> <button class="chip" data-goquiet>🔔 <span>Alarm that only vibrates</span></button></p>`
  : `<p class="small muted" style="margin:4px 0 0"><span>${n > 1 ? '⏰ It sets a phone alarm for the soonest one too, 2 minutes before it ends' : '⏰ It sets a phone alarm too, 2 minutes before it ends'}</span> <button class="chip" data-tfbuzz>📳 <span>Ping only</span></button> <button class="chip" data-goquiet>🔔 <span>Alarm that only vibrates</span></button></p>`;
// Blue, 29 Dec: "have it take me directly to where i can do that if i press it": alarms off on iPhone = a button to the switch in Me
const alGo = txt => `<button class="chip" data-goalarm>⏰ <span>${txt}</span></button>`;
function goAlarm(id) { tab = 'me'; render(); setTimeout(() => { const n = document.getElementById(id) || document.getElementById('alarms'); if (n) { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); n.classList.add('qsflash'); setTimeout(() => n.classList.remove('qsflash'), 1800); } }, 80); }
const alAt = end => end - TM_LAST * 6e4 > now() ? end - TM_LAST * 6e4 : end;
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-tfadd], a[data-opsadd]'); if (!a) return;
  if ('tfadd' in a.dataset) {
    const P = tfPlan(); if (!P || P.end <= now() + 3e4) { e.preventDefault(); if (!P && TF && tkOf(TF.kind)[0] === 'other') { TM.msg = 'Type what it’s for first.'; render(); } else tfGo(); return; }
    a.href = alarmUrl(alAt(P.end), tmName(`${P.label}, ${TM_LAST} min left`, SET.srv)); setTimeout(tfGo, 0); return;
  }
  const base = OCR.base || now(), L = (OCR.map ? (OCR.ops || []).filter(o => o.on) : opsShown().filter(o => o.on)).map(o => ({ o, end: base + o.ms })).filter(x => x.end > now() + 3e4).sort((x, y) => x.end - y.end);
  if (!TF || !L.length) { e.preventDefault(); opsAdd(); return; }
  a.href = alarmUrl(alAt(L[0].end), tmName([tkOf(TF.kind)[2], L[0].o.name || 'op', L[0].o.rar].filter(Boolean).join(' · ') + `, ${TM_LAST} min left`, SET.srv)); setTimeout(opsAdd, 0);
});
document.addEventListener('change', e => { const i = e.target.dataset && e.target.dataset.opon; if (i == null || !OCR.ops || !OCR.ops[+i]) return; OCR.ops[+i].on = e.target.checked; render(); });
// one timer per ticked op: "Covert Ops Help · <player> · UR", running to the time on the screenshot, ping CO_MIN minutes before it
// test hook (t/live.mjs): show the picker for a made-up list, since the test can't carry a real screenshot with players' names
window.bhqOpsTest = (kind, ops) => { TF = { kind }; OCR = { state: '', found: [], msg: '', base: Date.now(), f: { up: false, r: ['UR', 'SSR'] }, ops }; opsPick(); render(); };
async function opsAdd() {
  if (!TF || !OCR.ops) return;
  const [k, , nm] = tkOf(TF.kind), base = OCR.base || now(), L = OCR.map ? OCR.ops.filter(o => o.on) : opsShown().filter(o => o.on);
  let n = 0, late = 0;
  for (const o of L) {
    const end = base + o.ms; if (end <= now() + 3e4) { late++; continue; }
    const ping = end - CO_MIN * 6e4 > now() ? end - CO_MIN * 6e4 : end;
    const ok = await tmAdd(k, [nm, o.name || 'op', o.rar].filter(Boolean).join(' · '), end, tmOnline() ? ping : null); if (ok === false) break; if (ok) n++;
  }
  TM.msg = n ? `⏱️ Added ${n} timer${n === 1 ? '' : 's'}${tmOnline() ? ', each pinging 2 minutes before' : ''}.${late ? ` ${late} had already finished.` : ''}` : late ? 'Those have already finished.' : TM.msg;
  if (n) { TF = null; OCR = { state: '', found: [], msg: '', base: 0, f: OCR.f }; }
  render();
}
document.addEventListener('input', e => {
  const f = e.target.dataset && e.target.dataset.tf; if (!f || !TF) return;
  TF[f] = e.target.value; if (f === 'left') TF.fromShot = 0; if (f === 'note') TF.noteTyped = 1; if (f === 'q') { DEV.minQ = e.target.value; saveDev(); }
  if (f === 'left' || f === 'q') { const id = e.target.id, pos = e.target.selectionStart; render(); const n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }
  else { const btn = document.querySelector('[data-tfadd]'); if (btn && TF.kind === 'other') btn.disabled = !(TF.note || '').trim() || !parseLeft(TF.left); }
});
document.addEventListener('change', e => { if (e.target.dataset && 'tshot' in e.target.dataset && e.target.files && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; ocrRead(f); } });
