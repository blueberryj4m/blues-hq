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

// ---------- ⏰ Alarms that ring on silent (iPhone Shortcut) ----------
// Blue, 21 Dec: "is there the option to choose that some notifications make a sound even when my phone is on silent"
// → "yah add the shortcut thing as an option". Web pings follow the silent switch; a Clock alarm doesn't.
// The "Blues HQ Alarm" shortcut takes "HH:MM|label" (Split Text by | → Create Alarm). A Clock alarm is a time of day,
// so ⏰ only shows for things in the next 23.5 h (further out it would ring a day early).
const ALARM_SC = 'Blues HQ Alarm';
const ALARM_GET = 'https://www.icloud.com/shortcuts/78ad88849aeb4346a6356eb443730ca8'; // Blue's shortcut (she tested it, 21 Dec)
const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const alarmUrl = (ms, label) => `shortcuts://run-shortcut?name=${encodeURIComponent(ALARM_SC)}&input=text&text=${encodeURIComponent(hhmm(ms) + '|' + String(label).replace(/\|/g, '/').slice(0, 60))}`;
function alarmBtn(ms, label, cls = 'al') {
  if (!DEV.alarm || !IOS) return '';
  const d = ms - now(); if (!(d > 60e3 && d < 23.5 * 36e5)) return '';
  return `<a class="${cls}" href="${esc(alarmUrl(ms, label))}" aria-label="Set a phone alarm for ${esc(hhmm(ms))}" title="Alarm at ${esc(hhmm(ms))}">⏰</a>`;
}
function alarmCard() {
  if (!S) return '';
  if (!IOS) return `<section class="card"><h2>⏰ Alarms on silent</h2><p class="small muted" style="margin:0">On iPhone and iPad, a ⏰ button can put a real alarm in the Clock app, so it rings even on silent. On Android, tap 📅 next to a timer to add a calendar alert instead.</p></section>`;
  const on = !!DEV.alarm;
  return `<section class="card" id="alarms"><h2>⏰ Alarms on silent</h2>
<p class="small" style="margin:0 0 8px">Pings follow your silent switch. Alarms don’t. With the free <b>Blues HQ Alarm</b> shortcut, one tap on ⏰ next to a timer or event puts an alarm in your Clock app.</p>
<ol class="small alo">
<li>${ALARM_GET ? `<a class="btn sm" href="${esc(ALARM_GET)}" target="_blank" rel="noopener">Get the shortcut</a> then tap <b>Add Shortcut</b>.` : 'Blue is finishing the shortcut. The button to get it will show up here.'}</li>
<li><label><input type="checkbox" data-alarmon${on ? ' checked' : ''}> Show ⏰ alarm buttons</label></li>
${on ? '<li><button class="btn alt sm" data-alarmtest>Test it</button> <span class="muted">sets an alarm 2 minutes from now. Tap <b>Open</b> if your iPhone asks.</span></li>' : ''}
</ol>
<p class="small muted" style="margin:0">⏰ shows for things in the next 24 hours. Clear old alarms in the Clock app now and then.</p>
<p class="small" style="margin:8px 0 0"><a class="btn alt sm" href="clock-alarm://">🔔 Change the alarm sound</a> <span class="muted">opens your Clock app’s alarms. Tap Edit, tap an alarm, then Sound.</span></p></section>`;
}
document.addEventListener('change', e => { if (!e.target.dataset || !('alarmon' in e.target.dataset)) return; DEV.alarm = e.target.checked ? 1 : 0; saveDev(); render(); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-alarmtest]'); if (!b) return; e.preventDefault(); location.href = alarmUrl(now() + 2 * 6e4, 'Blue’s HQ test'); });

// ---------- 🌍 External guides (Guides tab switch) ----------
// Blue, 21 Dec: "blues clues guides are fine to add. you can also add a tab that says external guides and add the best ones
// you’ve seen from reviewing them all. keep it updated if possible". The list is site/xguides.json (master copy:
// /mnt/project-files/guides/external-guides.json, shared with Unu's app), fetched when the tab opens and kept on the phone.
// The daily refresh adds new good guides to it. Blue's Clues stays the first and default view.
let GTAB = 'bc', XEXT = null, xextGot = false, xextBusy = false;
// Blue, 22 Dec: "get rid of the video guides ... i only want image guides to be there and it needs to be very clear what the guide is about",
// "im also happy with guide websites", "no random docs either". Her list is its own (guides/external-guides-blue.json), sorted under her
// Discord forum tags like the guides tab; Leaders' guides only for leaders.
const XK = { image: ['🖼️', 'Image guide'], web: ['🌐', 'Website'] };
function xextLoad() {
  if (!XEXT) try { XEXT = JSON.parse(localStorage.getItem('bhq.xext') || 'null'); } catch {}
  if (xextGot || xextBusy) return;
  xextBusy = true;
  fetch('xguides.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    if (j && Array.isArray(j.groups)) { XEXT = j; try { localStorage.setItem('bhq.xext', JSON.stringify(j)); } catch {} }
  }).catch(() => {}).finally(() => { xextBusy = false; xextGot = true; if (tab === 'guides' && GTAB === 'ext') render(); });
}
const okUrl = u => /^https:\/\/[^\s"'<>]+$/.test(u || '');
function extRow(x) {
  const [ic, kn] = XK[x.k] || ['🔗', 'Link'], link = okUrl(x.url);
  const inner = `<span class="xk" aria-hidden="true">${ic}</span><span class="xt"><b>${esc(x.t)}</b><small><span>${kn}</span> · <span translate="no">${esc(x.by || '')}</span></small><small class="xw">${esc(x.why || '')}</small>${link ? '' : `<small class="xw"><span>Find it in the Last Asylum Discord: #player-guide, search</span> <b translate="no">“${esc(x.find || x.t)}”</b></small>`}</span>`;
  return link ? `<a class="xgr" href="${esc(x.url)}" target="_blank" rel="noopener">${inner}<span class="xgo" aria-hidden="true">↗</span></a>` : `<div class="xgr">${inner}</div>`;
}
function extView() {
  xextLoad();
  const d = XEXT;
  if (!d) return `<section class="card" id="xguides"><h2>🌍 External guides</h2><p class="small muted" style="margin:0">${xextGot ? 'Couldn’t load the list. Check your connection and try again.' : 'Loading…'}</p></section>`;
  const c = ctx(today()), names = c.ev.tags.map(t => t.n).concat(c.ev.rows.map(r => r.n));
  const G = d.groups.map(g => ({ ...g, items: (g.items || []).filter(x => XK[x.k]) })).filter(g => g.items.length && (g.k !== 'lead' || isLead()));
  const all = G.flatMap(g => g.items), on = all.filter(x => (x.ev || []).some(e => names.some(n => n.startsWith(e))));
  return `<section class="card" id="xguides"><h2>🌍 External guides <small>${all.length} picks</small></h2><p class="small muted" style="margin:0 0 8px">The best picture guides and guide websites by other players, from the Last Asylum community. Updated ${esc(dShort(d.updated))}.</p>
${on.length ? `<h3 class="gh">On today</h3><div class="xgl">${on.map(extRow).join('')}</div>` : ''}
${all.length < 6 ? `<div class="xgl">${all.map(extRow).join('')}</div>` : G.map(g => `<details class="xg"><summary>${esc(g.e)} ${esc(g.k === 'lead' ? 'Leaders’ guides' : g.n)} <small class="muted">${g.items.length}</small></summary><div class="xgl">${g.items.map(extRow).join('')}</div></details>`).join('')}
<p class="small muted" style="margin:10px 0 0">Know a great guide? Send it in from 👤 Me → 📮 Mailbox → Send in a guide.</p></section>`;
}
{ const GV0 = guidesView;
  guidesView = function () {
    const sw = `<div class="chips gsw" role="tablist">${[['bc', '📘 Our guides'], ['ext', '🌍 External guides']].map(([k, l]) => `<button class="chip${GTAB === k ? ' on' : ''}" data-gtab="${k}" role="tab" aria-selected="${GTAB === k}">${l}</button>`).join('')}</div>`;
    return sw + (GTAB === 'ext' ? extView() : GV0());
  }; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gtab]'); if (!b) return; e.preventDefault(); GTAB = b.dataset.gtab === 'ext' ? 'ext' : 'bc'; render(); });

// ---------- 🤖 Discord automation (Blue, 21 Dec) ----------
// "add big updates to the den and prsm discord server channels (daily at most) - channels are called blues hq updates.
//  also would it be possible to automate certain announcements on discord? and then whatever is automated will say so on the app too"
// Blue (king only) pastes a webhook link per channel; the server posts by itself (server op 'hook', table hooks).
// Links never come back to the phone. feed.auto = { srv: [kinds that post by themselves] } drives the 🤖 notes.
let DCH = null, DCLIVE = false, DCUPD = false, DCPLAN = false, dcBusy = false, dcMsg = '', dcOpen = false, dcDel = '';
const alOf = s => s === '376' ? 'DEN' : s === '402' ? 'PRSM' : s;
const DTL = [['events', '📅 Event reminders, 10 min before'], ['duel', '⚔️ Duel (League) plan after reset'], ['reset', '⏰ 30 min before reset'], ['rem', '🔔 Leaders’ scheduled reminders'], ['posts', '📣 Announcements posted in the app']];
const AUL = { events: 'event reminders 10 min before', duel: 'the Duel plan after reset', reset: 'the 30-minute reset warning', rem: 'leaders’ scheduled reminders', posts: 'announcements posted in the app' };
const autoOn = () => { const f = FS[SET.srv] || {}; return ((f.auto || {})[SET.srv]) || []; };
function dcLoad() {
  if (dcBusy) return; dcBusy = true;
  api('hook', { a: 'get' }).then(r => { DCH = r.rows || []; DCLIVE = !!r.live; DCUPD = !!r.upd; DCPLAN = !!r.plan; }).catch(e => { dcMsg = e.message || 'Couldn’t load the Discord settings.'; }).finally(() => { dcBusy = false; render(); });
}
function discordCard() {
  if (!ONLINE || !S || S.role !== 'king') return '';
  const s = SET.srv, al = alOf(s);
  if (dcOpen && !DCH && !dcBusy) setTimeout(dcLoad, 0);
  const row = k => (DCH || []).find(r => r.srv === s && r.k === k);
  const st = r => !r ? '<span class="muted">Not set up</span>' : r.err ? `<span class="err">⚠️ Last post failed (${esc(r.err)})${/^(401|404)$/.test(r.err) ? '. The webhook was deleted in Discord: paste a new link.' : ''}</span>` : '<span class="okm">✅ Connected</span>';
  const ch = (k, name, what) => { const r = row(k);
    return `<div class="dch"><p class="small" style="margin:0 0 6px"><b>${name}</b> · ${st(r)}<br><span class="muted">${what}</span></p>
<div class="dcf"><input type="url" id="dcu-${k}" placeholder="${r ? 'Paste a new link to replace it' : 'Paste the webhook link'}" autocomplete="off" spellcheck="false" aria-label="${name} webhook link"><button class="btn sm" data-dcset="${k}">Save</button></div>
${k === 'ann' ? `<p class="small" style="margin:8px 0 4px">Post these by themselves:</p><div class="tg">${DTL.map(([t, l]) => `<label class="kp"><input type="checkbox" data-dct="${t}"${r && (r.topics || []).includes(t) ? ' checked' : ''}> ${l}</label>`).join('')}</div>` : ''}
${r ? `<div class="dcb">${k === 'ann' ? '<button class="btn sm" data-dcset="ann" data-dconly>Save what posts</button>' : ''}<button class="btn alt sm" data-dctest="${k}">Send a test</button><button class="btn alt sm" data-dcdel="${k}">${dcDel === k ? 'Tap again to remove' : 'Remove'}</button></div>` : ''}</div>`; };
  return `<details class="card dcc"${dcOpen ? ' open' : ''}><summary data-dcopen><b>🤖 Discord automation</b><span class="small muted">${al}</span></summary>
${dcMsg ? `<p class="small tmsg">${esc(dcMsg)}</p>` : ''}
<p class="small" style="margin:8px 0">Blue’s HQ can post in ${al}’s Discord by itself, with no Claude needed. <b>One link per channel:</b> make a webhook in each channel and paste it in its own box below. Only you can set them, and the links never show in the app.</p>
<p class="small muted" style="margin:0 0 8px">This is ${al}’s setup. Switch alliance at the top to set up the other one.</p>
<details class="small dch"><summary>How to get a webhook link</summary><ol class="alo">
<li>In ${al}’s Discord, open the channel’s ⚙️ <b>Edit Channel</b> → <b>Integrations</b> → <b>Webhooks</b>. You need the Manage Webhooks permission.</li>
<li>Tap <b>New Webhook</b>, name it <b>Blue’s HQ</b>, then <b>Copy Webhook URL</b>.</li>
<li>Paste it in that channel’s box below, tap Save, then Send a test (tests don’t ping anyone). Keep the link private: anyone who has it can post in that channel.</li></ol></details>
${DCH ? `<div class="dch"><p class="small" style="margin:0 0 6px">${DCLIVE ? '<span class="okm">▶️ Posting is on</span> for both alliances.' : (DCUPD ? '<b>⏸️ Reminders paused.</b> Only #blues-hq-updates posts for now (your launch). Reminders and app posts start when you tap Start posting.' : '<b>⏸️ Paused:</b> nothing posts in Discord until you turn it on (Send a test still works). Turn it on when you launch.')}</p><button class="btn sm${DCLIVE ? ' alt' : ''}" data-dclive="${DCLIVE ? 0 : 1}">${DCLIVE ? '⏸️ Pause posting' : '▶️ Start posting'}</button></div>
<div class="dch"><p class="small" style="margin:0 0 6px"><b>🗓️ Your posting schedule</b> · ${DCPLAN ? '<span class="okm">▶️ On</span>' : '<span class="muted">Off</span>'}<br><span class="muted">${DCPLAN ? 'Discord gets your schedule’s posts: the reset post, 17:00 reminders, coachman tags, caravan, event alerts 1 hour and 10 minutes before, and the leaders’ job list in leadership chat. The old reminders above stop, so nothing doubles up.' : 'Look first: Leaders → ✅ Today → 👀 Preview the next reset. When it looks right, turn it on. Until then the reminders above keep posting as they do now.'}</span></p><button class="btn sm${DCPLAN ? ' alt' : ''}" data-dcplan="${DCPLAN ? 0 : 1}">${DCPLAN ? '⏸️ Stop the schedule posts' : '▶️ Start the schedule posts'}</button>${!DCLIVE && !DCPLAN ? '<p class="small muted" style="margin:6px 0 0">Posting is paused above, so nothing goes out until that’s on too.</p>' : ''}</div>` + ch('ann', '1️⃣ #announcements', 'Paste the webhook from your announcements channel. The reminders you tick post here with @everyone, marked 🤖 automatic. Members see in the app what posts by itself.') + ch('upd', '2️⃣ #blues-hq-updates', 'Paste the webhook from your blues hq updates channel. Only big Blue’s HQ updates go here, once a day at most. The first one (the launch post) pings @everyone; later ones don’t.') + ch('news', '3️⃣ #news', 'Paste the webhook from your news channel. Server news you post in the app goes here as its own thread instead of #announcements, without @everyone.') + ch('lead', '4️⃣ Leadership chat', 'Paste the webhook from your leadership chat. Each reset, the day’s leader jobs post here with every leader’s name in their own colour, plus who’s covering for anyone on leave.') + ch('chat', '5️⃣ Alliance chat', 'Paste the webhook from your main alliance chat. Short reminders your schedule sends to the regular chat (like Monday’s Demon Blight reminder) go here. Without it they go to #announcements.') : `<p class="small muted">${dcBusy ? 'Loading…' : ''}</p>`}
</details>`;
}
async function dcDo(body, ok) {
  try { const r = await api('hook', Object.assign({ srv: SET.srv }, body)); dcMsg = typeof ok === 'function' ? ok(r) : ok; DCH = null; dcLoad(); }
  catch (e) { dcMsg = e.message || 'That didn’t work. Try again.'; render(); }
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dcopen],[data-dcset],[data-dctest],[data-dcdel],[data-dclive],[data-dcplan]'); if (!b) return;
  e.preventDefault();
  if ('dcopen' in b.dataset) { dcOpen = !dcOpen; dcMsg = ''; render(); return; }
  if (b.dataset.dcset) {
    const k = b.dataset.dcset, inp = document.getElementById('dcu-' + k), url = 'dconly' in b.dataset ? '' : ((inp && inp.value) || '').trim();
    const topics = [...document.querySelectorAll('[data-dct]:checked')].map(x => x.dataset.dct);
    if (!url && !('dconly' in b.dataset)) { dcMsg = 'Paste the webhook link first.'; render(); return; }
    dcDel = ''; dcDo({ a: 'set', k, url, topics }, url ? '✓ Saved. Tap Send a test to check it.' : '✓ Saved what posts by itself.'); return;
  }
  if (b.dataset.dclive) { const on = b.dataset.dclive === '1'; dcDel = ''; dcDo({ a: 'live', on }, on ? '✓ Posting is on. Blue’s HQ now posts in Discord by itself.' : '✓ Paused. Nothing posts in Discord now.'); return; }
  if (b.dataset.dcplan) { const on = b.dataset.dcplan === '1'; dcDel = ''; dcDo({ a: 'plan', on }, on ? '✓ Your schedule posts are on. The next one goes out at its time.' : '✓ Schedule posts stopped. The old reminders post again.'); return; }
  if (b.dataset.dctest) { dcDel = ''; dcDo({ a: 'test', k: b.dataset.dctest }, r => r.ok ? '✓ Test sent. Check the channel in Discord.' : `The test didn’t go through${r.err ? ` (${r.err})` : ''}. Check the link, or paste a new one.`); return; }
  if (b.dataset.dcdel) { const k = b.dataset.dcdel; if (dcDel !== k) { dcDel = k; render(); return; } dcDel = ''; dcDo({ a: 'del', k }, '✓ Removed. Nothing posts in that channel now.'); }
});
// what posts by itself shows in the app too
// Blue, 21 Dec: "also make sure in responsibilities you consider what is automated". Role cards and duty board jobs say what the app
// (and, once posting is on, Discord) already does, so leaders only do the rest. App pings are on now; Discord lines follow feed.auto.
const dcOn = t => autoOn().includes(t);
function autoJob(id) {
  const d = dcOn('events') ? ' and in #announcements on Discord' : '';
  return ({
    mail: dcOn('posts') ? 'announcements you post in the app also go to Discord by themselves. The in-game mail and notice are still by hand.' : '',
    remind: `members get an app ping 10 minutes before each event${d}. The Duel plan after reset and the 30-minute reset warning go out by themselves too.`,
    car: 'whoever has the caravan today gets an app ping 15 minutes before the coachman pick.',
    recruit: 'members can tap 🔑 Get my login in our Discord. You get a ping, OK them in 🔑 Logins, and the bot sends their login.',
    tech: 'the 30-minute reset warning reminds everyone to donate to alliance tech.',
    cheese: 'everyone who picked a trap in 🙋 Are you in? gets an app ping 15 minutes before it.',
    elixir: 'once the teams are saved in 🧪 Elixir, each player and sub gets an app ping 30 minutes before their game.'
  })[id] || '';
}
const AUTO_ROLE = {
  manager: () => `App pings 10 minutes before every event, the Duel plan after reset and the 30-minute reset warning${dcOn('events') ? '. The same reminders post in #announcements on Discord' : ''}. Still by hand: in-game mail and notices${dcOn('events') ? '' : ', and Discord'}.`,
  goddess: () => 'Cheese Thief players get a ping 15 minutes before the trap they picked, the caravan driver gets a ping before the coachman pick, and event reminders go out by themselves.',
  godofwar: () => 'Once Elixir teams are saved, each player and sub gets a ping 30 minutes before their game.',
  recruiter: () => 'Members can get their login from the 🔑 button in Discord. You just OK each one in 🔑 Logins.',
  shapeshifter: () => 'The 30-minute reset warning reminds everyone to donate to alliance tech.',
  progresstracker: () => 'The Duel plan for the day goes out by itself after reset.'
};
const autoHtml = id => AUTO_ROLE[id] ? `<p class="pw small au"><b>🤖 Already automatic:</b> ${esc(AUTO_ROLE[id]())}</p>` : '';
{ const DV0 = dutyView;
  dutyView = function () { const a = autoOn().map(t => AUL[t]).filter(Boolean);
    return (a.length ? `<section class="card dcn"><p class="small" style="margin:0">🤖 <b>Posting by itself in ${alOf(SET.srv)}’s Discord:</b> ${a.join(', ')}. No need to post these by hand.</p></section>` : '') + DV0(); }; }
{ const EV0 = eventsView;
  eventsView = function () { return (autoOn().includes('events') ? '<section class="card dcn"><p class="small" style="margin:0">🤖 Event reminders also post by themselves in our Discord, 10 minutes before.</p></section>' : '') + EV0(); }; }
{ const CC0 = composerCard;
  composerCard = function () { const h = CC0(); return h && autoOn().includes('posts') ? h.replace('</summary>', '</summary><p class="small muted" style="margin:8px 0 0">🤖 What you post here also goes to the alliance Discord by itself.</p>') : h; }; }

// ---------- 🔑 Get my login: the Discord bot (server function 'discord') ----------
// Blue pastes the bot token once (Leaders → 🔑 Discord login button). Members tap the button in Discord; the first time,
// Blue or that alliance's Recruiter OKs who they are in 🔑 Logins, then the bot DMs them. The token never comes back to a phone.
const DURL = API.replace(/\/api$/, '/discord');
let DBOT = null, dbBusy = false, dbMsg = '', dbOpen = false, DREQ = null, drBusy = false, drMsg = '', drOpen = false;
async function dapi(op, body = {}) {
  let r;
  try { r = await fetch(DURL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, tok: TOK || undefined, ...body }) }); }
  catch { throw new Error('No connection right now. Check your internet and try again.'); }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401) { sessionEnded(); throw new Error('Your login has ended. Log in again.'); }
  if (!r.ok) throw new Error(j.err || 'Something went wrong. Try again in a minute.');
  return j;
}
function dbLoad() {
  if (dbBusy) return; dbBusy = true;
  dapi('dget').then(r => { DBOT = r; }).catch(e => { dbMsg = e.message; DBOT = { app: null, posts: {} }; }).finally(() => { dbBusy = false; render(); });
}
function botCard() {
  if (!ONLINE || !S || S.role !== 'king') return '';
  if (dbOpen && !DBOT && !dbBusy) setTimeout(dbLoad, 0);
  const s = SET.srv, al = alOf(s), a = DBOT && DBOT.app, p = DBOT && (DBOT.posts || {})[s];
  const inv = a ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(a.id)}&scope=bot%20applications.commands&permissions=3072` : '';
  return `<details class="card dcc"${dbOpen ? ' open' : ''}><summary data-dbopen><b>🔑 Discord login button</b><span class="small muted">${al}</span></summary>
${dbMsg ? `<p class="small tmsg">${esc(dbMsg)}</p>` : ''}
<p class="small" style="margin:8px 0">Members tap <b>🔑 Get my login</b> in Discord and see their own username and PIN (nobody else sees it). The first time, they type their in-game name and you or the ${al} Recruiter OK it once in 🔑 Logins. Then the bot DMs them their login.</p>
${!DBOT ? '<p class="small muted">Loading…</p>' : `<div class="dch"><p class="small" style="margin:0 0 6px"><b>1. The bot</b> · ${a ? `<span class="okm">✅ ${esc(a.name || 'Connected')}</span>${a.ep ? '' : ' <span class="err">⚠️ Discord didn’t take the button link yet. Paste the token again.</span>'}` : '<span class="muted">Not set up</span>'}</p>
<details class="small"><summary>How to make the bot (about 5 minutes, once)</summary><ol class="alo">
<li>On a computer, open <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">discord.com/developers</a> and sign in.</li>
<li>Tap <b>New Application</b>, name it <b>Blue’s HQ</b>, tick the box, then <b>Create</b>.</li>
<li>Open <b>Bot</b> on the left, tap <b>Reset Token</b>, then <b>Copy</b>.</li>
<li>Paste it here and tap Save. Blue’s HQ sets up the rest. Keep the token private: it’s the bot’s password.</li></ol></details>
<div class="dcf" style="margin-top:8px"><input type="password" id="dbtok" placeholder="${a ? 'Paste a new token to replace it' : 'Paste the bot token'}" autocomplete="off" spellcheck="false" aria-label="Bot token"><button class="btn sm" data-dbsave>Save</button></div></div>
${a ? `<div class="dch"><p class="small" style="margin:0 0 6px"><b>2. Add the bot to ${al}’s Discord</b></p><a class="btn alt sm" href="${inv}" target="_blank" rel="noopener">➕ Add the bot</a><p class="small muted" style="margin:6px 0 0">Pick ${al}’s server, then Authorize. Do it once for each Discord.</p></div>
<div class="dch"><p class="small" style="margin:0 0 6px"><b>3. Post the button</b> · ${p ? `<span class="okm">✅ Posted ${esc(ago(new Date(p.at).toISOString()))}</span>` : '<span class="muted">Not posted yet</span>'}</p>
<p class="small muted" style="margin:0 0 6px">In ${al}’s Discord, right-click or long-press the channel (welcome or rules works well) → Copy Link, then paste it here.</p>
<div class="dcf"><input type="url" id="dbch" placeholder="Paste the channel link" autocomplete="off" spellcheck="false" aria-label="Channel link"><button class="btn sm" data-dbpost>${p ? 'Post again' : 'Post'}</button></div></div>` : ''}`}
</details>`;
}
function drLoad() {
  if (drBusy) return; drBusy = true;
  dapi('dreq').then(r => { DREQ = r.rows || []; }).catch(e => { drMsg = e.message; DREQ = []; }).finally(() => { drBusy = false; render(); });
}
function dreqCard() {
  if (!ONLINE || !canLogins()) return '';
  if (!DREQ && !drBusy) setTimeout(drLoad, 0);
  if (!DREQ) return '';
  const inSrv = r => ksrv === 'all' || r.srv === ksrv;
  const pend = DREQ.filter(r => r.st === 'pending' && inSrv(r)), done = DREQ.filter(r => r.st === 'ok' && inSrv(r));
  if (!pend.length && !done.length && !drMsg) return '';
  const who = u => { const m = (LG || []).find(x => x.u === u); return m ? m.n : u; };
  const linkedTo = (r, u) => DREQ.find(x => x.st === 'ok' && x.srv === r.srv && x.u === u && x.id !== r.id);
  const opts = r => { const ms = (LG || []).filter(m => m.role !== 'king' && m.srvs.includes(r.srv)).sort((a, b) => a.n.localeCompare(b.n));
    return `<option value="">Pick who they are…</option>` + ms.map(m => `<option value="${esc(m.u)}"${m.u === r.u ? ' selected' : ''}>${esc(m.n)}</option>`).join(''); };
  const row = r => { const dup = r.u && linkedTo(r, r.u);
    return `<div class="dr"><p class="small" style="margin:0"><b>${esc(r.dname || 'Someone')}</b> <span class="muted">on ${alOf(r.srv)}’s Discord · ${esc(ago(r.at))}</span><br>Says they’re <b>${esc(r.typed || '?')}</b>${r.u ? '' : ' <span class="muted">(no exact match, pick them below)</span>'}</p>
${dup ? `<p class="small err" style="margin:6px 0 0">⚠️ ${esc(who(r.u))} is already linked to ${esc(dup.dname || 'another Discord')}. OK-ing this unlinks that one.</p>` : ''}
<div class="dcf" style="margin-top:6px"><select id="drs-${esc(r.id)}-${r.srv}" aria-label="Who is ${esc(r.dname || '')}">${opts(r)}</select></div>
<div class="dcb"><button class="btn sm" data-drok="${esc(r.id)}|${r.srv}">✅ That’s them</button><button class="btn alt sm" data-drno="${esc(r.id)}|${r.srv}">Not them</button></div></div>`; };
  return `<section class="card drc"><h2>🔑 Discord login requests <small>${pend.length ? pend.length + ' waiting' : 'none waiting'}</small></h2>
${drMsg ? `<p class="small tmsg">${esc(drMsg)}</p>` : ''}
${pend.length ? '<p class="small muted" style="margin:0 0 6px">They tapped Get my login in Discord. Check it’s really them, then OK it once. The bot DMs them their login.</p>' + pend.map(row).join('') : ''}
${done.length ? `<details class="small dch"${drOpen ? ' open' : ''}><summary data-dropen>✅ Linked (${done.length})</summary>${done.map(r => `<div class="drl"><span><b>${esc(r.dname || '?')}</b> → ${esc(who(r.u))}</span><button class="btn alt sm" data-drno="${esc(r.id)}|${r.srv}" data-drun>Unlink</button></div>`).join('')}</details>` : ''}
</section>`;
}
{ const LV0 = loginsView; loginsView = function () { return dreqCard() + LV0(); }; }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dbopen],[data-dbsave],[data-dbpost],[data-drok],[data-drno],[data-dropen]'); if (!b) return;
  e.preventDefault();
  if ('dbopen' in b.dataset) { dbOpen = !dbOpen; dbMsg = ''; render(); return; }
  if ('dropen' in b.dataset) { drOpen = !drOpen; render(); return; }
  if ('dbsave' in b.dataset) {
    const v = ((document.getElementById('dbtok') || {}).value || '').trim();
    if (!v) { dbMsg = 'Paste the bot token first.'; render(); return; }
    dbMsg = 'Checking the token with Discord…'; render();
    dapi('dsetup', { bot: v }).then(r => { dbMsg = r.ep ? `✓ ${r.name || 'The bot'} is set up${r.cmd ? ' (and /login works too)' : ''}. Next: add it to the Discord.` : `✓ Token saved, but Discord didn’t take the button link (${r.epErr || '?'}). Tap Save again in a minute.`; DBOT = null; dbLoad(); })
      .catch(err => { dbMsg = err.message; render(); });
    return;
  }
  if ('dbpost' in b.dataset) {
    const v = ((document.getElementById('dbch') || {}).value || '').trim();
    if (!v) { dbMsg = 'Paste the channel link first.'; render(); return; }
    dapi('dpost', { srv: SET.srv, link: v }).then(() => { dbMsg = `✓ Posted in ${alOf(SET.srv)}’s Discord. Tap it there to try it.`; DBOT = null; dbLoad(); })
      .catch(err => { dbMsg = err.message; render(); });
    return;
  }
  const [id, srv] = (b.dataset.drok || b.dataset.drno || '').split('|');
  if (b.dataset.drok) {
    const sel = document.getElementById(`drs-${id}-${srv}`), u = sel ? sel.value : '';
    if (!u) { drMsg = 'Pick who they are first.'; render(); return; }
    dapi('ddecide', { id, srv, ok: true, u }).then(r => { drMsg = r.dm ? '✓ Linked. The bot DMed them their login.' : '✓ Linked. Their DMs are closed, so they’ll see their login when they tap the button again.'; DREQ = null; drLoad(); })
      .catch(err => { drMsg = err.message; render(); });
    return;
  }
  if (b.dataset.drno) {
    dapi('ddecide', { id, srv, ok: false }).then(() => { drMsg = 'drun' in b.dataset ? '✓ Unlinked. They’ll need a leader’s OK again.' : '✓ Turned down. They can ask again in 30 minutes, or message a leader.'; DREQ = null; drLoad(); })
      .catch(err => { drMsg = err.message; render(); });
  }
});

// ---------- 🏆 Event levels, might needed, ratings and comments (server function 'events') ----------
// Blue, 21 Dec: "it would be good for events to have the level we did (like undead siege, cheese) and the might needed (undead siege) -
// maybe cheese has a rating for members afterwards based on the level (easy, alright, hard) + a comments section. I really want to have
// members contribute and be as involved as possible". Leaders set the level (planned before, done after); everyone rates and comments.
const EURL = API.replace(/\/api$/, '/events');
const EVT = { 'Cheese Thief 1': 'ch1', 'Cheese Thief 2': 'ch1', 'Undead Siege': 'siege', 'Hunt Battle': 'hunt' }; // Blue: "cheese 1 and 2 are always gonna be the same level": one row a day
// Undead Siege enemy might per level: only these three are known (guides). The rest come from leaders or Blue's screenshot of the level list.
const SIEGE_M = { 1: '2.4M', 3: '4.9M', 10: '24.5M' };
const RATEL = [['easy', '😌 Easy'], ['ok', '🙂 Alright'], ['hard', '😤 Hard']];
let EVD = {}, EVAT = {}, evBusy = {}, evMsg = '', evOpen = '', evEdit = '', evOld = false, evBurn = '', evShots = '', evUp = '', evLater = false;
async function eapi(op, body = {}) {
  let r;
  try { r = await fetch(EURL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, tok: TOK || undefined, srv: SET.srv, ...body }) }); }
  catch { throw new Error('No connection right now. Check your internet and try again.'); }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401) { sessionEnded(); throw new Error('Your login has ended. Log in again.'); }
  if (!r.ok) throw new Error(j.err || 'Something went wrong. Try again in a minute.');
  return j;
}
function evLoad(s) {
  if (evBusy[s]) return; evBusy[s] = true;
  eapi('evget', { srv: s }).then(r => { EVD[s] = r.ev || {}; EVAT[s] = Date.now(); }).catch(() => { EVD[s] = EVD[s] || {}; EVAT[s] = Date.now(); }).finally(() => { evBusy[s] = false; render(); });
}
function evRuns(from, to) { // levelled alliance events from day offset from..to around today (server days)
  const cfg = SRV[SET.srv], t = today(), d = EVD[SET.srv] || {}, out = [];
  for (let i = from; i <= to; i++) { const k = add(t, i);
    for (const r of events(cfg, k).rows) { const id = EVT[r.n]; if (!id) continue; const key = id + '-' + k;
      if (id === 'hunt' && r.note !== 'scheduled' && !d[key]) continue;
      const same = out.find(o => o.key === key); if (same) { same.h2 = r.h; same.n = 'Cheese Thief 1 & 2'; continue; }
      out.push({ id, key, k, h: r.h, e: r.e, n: r.n, start: at(k, r.h).getTime() }); } }
  return out;
}
const evMost = x => { const tot = x.easy + x.ok + x.hard; if (tot < 3) return ''; const top = RATEL.map(([k]) => k).sort((a, b) => x[b] - x[a])[0];
  return { easy: '🔥 Most of you said it was easy. Time to go a level higher? 💪', ok: '👍 Most of you said it was about right.', hard: '😤 Most of you said it was hard. Great effort, everyone!' }[top]; };
// Undead Siege (Blue, 23 Dec: "leave a review of the level ... + whether you were able to get through all 20 waves without reinforcement.
// If you had garrisoned, but burned before hitting wave 20, please let us know what wave you burned at and send us a screenshot of the battle report")
function evWaves(x, k) {
  const burnt = !!x.myw && x.myw < 20, open = burnt || evBurn === k;
  const b = (v, l, n, on) => `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-evwave="${k}|${v}">${l}${n ? ` <span class="evn">${n}</span>` : ''}</button>`;
  return `<p class="small evq">🧟 Did you get through all 20 waves?</p><div class="evrate evw" role="group" aria-label="All 20 waves?">${b('20|0', '✅ All 20 on my own', x.w20, x.myw === 20 && !x.myr)}${b('20|1', '🤝 All 20 with reinforcements', x.w20r, x.myw === 20 && !!x.myr)}${b('burn', '🔥 I burned before wave 20', x.wb, open)}</div>` +
    (open ? `<div class="dcf" style="margin-top:6px"><input id="evw-${k}" type="number" inputmode="numeric" min="1" max="19" placeholder="Wave you burned at" value="${burnt ? x.myw : ''}" aria-label="Wave you burned at"><button class="btn sm" data-evwsave="${k}">Save</button></div>` +
      (burnt ? '<p class="small evh">Thank you! Please upload a screenshot of your battle report in 📎 Battle reports below, so we can pick the right level 🩵</p>' : '') : '') +
    (isLead() && (x.wl || []).length ? `<p class="small muted" style="margin:4px 0 0">Leaders: burned ${x.wl.map(w => `${esc(w.n)} (wave ${w.w})`).join(', ')}</p>` : '');
}
// Blue, 23 Dec: "allow members to upload screenshots of their battle report. but have it so you have to click it to open comments,
// and attachments separately so it doesn’t take up all the space at first glance": its own fold, next to 💬 Comments
function evShotsBox(x, k, key) {
  const s = x.s || [];
  return `<details class="small evc"${evShots === key ? ' open' : ''}><summary data-evshots="${k}">📎 Battle reports <span class="evn">${s.length}</span></summary>
${s.length ? `<div class="evpics">${s.map(p => `<figure><a href="${esc(p.url)}" target="_blank" rel="noopener"><img src="${esc(p.url)}" alt="Battle report from ${esc(p.n)}" loading="lazy"></a><figcaption>${esc(p.n)}${p.w && p.w < 20 ? ` · wave ${p.w}` : ''}${isLead() && p.u !== S.u ? ` <button class="lk sm" data-evhidepic="${k}|${esc(p.u)}">Hide</button>` : ''}</figcaption></figure>`).join('')}</div>` : '<p class="muted" style="margin:4px 0">No screenshots yet.</p>'}
<label class="btn sm alt evup">${evUp === key ? 'Uploading…' : x.mys ? '📷 Change my screenshot' : '📷 Upload my battle report'}<input type="file" accept="image/*" data-evshot="${k}" hidden${evUp ? ' disabled' : ''}></label><p class="muted" style="margin:4px 0 0">One each. Uploading again changes yours.</p></details>`;
}
async function evShotPic(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('That file isn’t a picture.');
  let src; try { src = await createImageBitmap(file); } catch {
    src = await new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => no(new Error('Couldn’t open that picture.')); im.src = u; }); }
  const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight, z = Math.min(1, 1600 / Math.max(sw, sh)), c = document.createElement('canvas');
  c.width = Math.round(sw * z); c.height = Math.round(sh * z); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  let u = c.toDataURL('image/jpeg', 0.82); if (u.length > 3.6e6) u = c.toDataURL('image/jpeg', 0.6); if (u.length > 3.9e6) throw new Error('That picture is too big. Try a smaller one.');
  return u;
}
document.addEventListener('change', async e => {
  const inp = e.target.closest && e.target.closest('input[data-evshot]'); if (!inp || !inp.files || !inp.files[0]) return;
  const key = inp.dataset.evshot; evUp = key; evShots = key; evMsg = ''; render();
  try { const img = await evShotPic(inp.files[0]); await evDo('evshot', { key, img }, '✓ Screenshot uploaded. Thank you!'); }
  catch (er) { evMsg = er.message; render(); }
  finally { evUp = ''; render(); }
});
function evRow(r, d) {
  const x = Object.assign({ easy: 0, ok: 0, hard: 0, mine: null, myc: '', c: [] }, d[r.key] || {}), started = now() >= r.start, tot = x.easy + x.ok + x.hard, k = esc(r.key);
  const info = [x.lvl ? `<span>${started ? '🏆 We did:' : '🗓️ Planned:'} <b>Lv ${x.lvl}</b></span>` : `<span class="muted">${started ? 'Level not added yet' : 'Level not set yet'}</span>`,
    x.might ? `<span>💪 Might needed: <b>${esc(x.might)}</b></span>` : r.id === 'siege' && SIEGE_M[x.lvl] ? `<span>💪 Enemy might: <b>${SIEGE_M[x.lvl]}</b></span>` : '', x.sanc ? `<span>🏰 Sanctuary Lv <b>${x.sanc}</b>+</span>` : '', x.note ? `<span>${esc(x.note)}</span>` : ''].filter(Boolean).join(' · ');
  const most = started ? evMost(x) : '';
  const rate = started ? `<div class="evrate" role="group" aria-label="How was it?">${RATEL.map(([v, l]) => `<button class="${x.mine === v ? 'on' : ''}" aria-pressed="${x.mine === v}" data-evrate="${k}|${v}">${l}${x[v] ? ` <span class="evn">${x[v]}</span>` : ''}</button>`).join('')}</div>` : '';
  const wv = started && r.id === 'siege' ? evWaves(x, k) : '', pics = started && r.id === 'siege' ? evShotsBox(x, k, r.key) : '';
  const com = started ? `<details class="small evc"${evOpen === r.key ? ' open' : ''}><summary data-evopen="${k}">💬 Comments <span class="evn">${x.c.length}</span></summary>
${x.c.map(c => `<p class="evcm"><b>${esc(c.n)}</b> ${c.r ? RATEL.find(([v]) => v === c.r)[1].split(' ')[0] + ' ' : ''}<span>${esc(c.t)}</span>${isLead() && c.u !== S.u ? ` <button class="lk sm" data-evhide="${k}|${esc(c.u)}">Hide</button>` : ''}</p>`).join('')}
<div class="dcf"><input id="evc-${k}" maxlength="400" placeholder="Add a comment" value="${esc(x.myc)}" aria-label="Your comment"><button class="btn sm" data-evsay="${k}">Send</button></div><p class="muted" style="margin:4px 0 0">One comment each. Sending again changes yours.</p></details>` : '';
  const ed = isLead() ? `<details class="small evc"${evEdit === r.key ? ' open' : ''}><summary data-evedit="${k}">✏️ ${x.lvl ? 'Change' : 'Set'} the level${started ? '' : ' (planned)'}</summary>
<div class="evf"><input id="evl-${k}" type="number" inputmode="numeric" min="1" max="99" placeholder="Level" value="${x.lvl || ''}" aria-label="Level"><input id="evm-${k}" maxlength="20" placeholder="Might needed, e.g. 9.8M" value="${esc(x.might || '')}" aria-label="Might needed">${r.id === 'siege' ? `<input id="evs-${k}" type="number" inputmode="numeric" min="1" max="99" placeholder="Lowest Sanctuary Lv" value="${x.sanc || ''}" aria-label="Lowest Sanctuary level">` : ''}<input id="evn-${k}" maxlength="120" placeholder="Note (optional)" value="${esc(x.note || '')}" aria-label="Note"><button class="btn sm" data-evsave="${k}">Save</button></div>
${r.id === 'siege' ? '<p class="muted" style="margin:4px 0 0">Lv 1, 3 and 10 fill in their enemy might by themselves (2.4M, 4.9M, 24.5M). For other levels, add the might from the game.</p>' : ''}${tot >= 3 ? `<p class="muted" style="margin:4px 0 0">Leaders: ${x.easy} easy, ${x.ok} alright, ${x.hard} hard.</p>` : ''}</details>` : '';
  return `<div class="evr"><p class="ot"><b>${r.e} ${esc(r.n)}</b> <span class="small muted">${dShort(r.k)} · ${tx(r.k, r.h)}${r.h2 != null ? ' & ' + tx(r.k, r.h2) : ''}</span></p><p class="small evi">${info}</p>${most ? `<p class="small evh">${most}</p>` : ''}${rate}${wv}${com}${pics}${ed}</div>`;
}
function evCard(mode) {
  if (!ONLINE || !S) return '';
  const s = SET.srv;
  if ((!EVD[s] || Date.now() - (EVAT[s] || 0) > 300e3) && !evBusy[s]) setTimeout(() => evLoad(s), 0);
  const d = EVD[s] || {}, t = today(), n = now();
  let runs;
  if (mode === 'today') runs = evRuns(-1, 0).filter(r => r.k === t || (n - r.start < 20 * 3600e3 && !(d[r.key] || {}).mine));
  else { const all = evRuns(-6, isLead() ? 7 : 1); runs = all.filter(r => r.start > n).concat(all.filter(r => r.start <= n).reverse()); }
  if (!runs.length) return '';
  // Blue: "try to make everything more condensed so people don't have to scroll as much": the last 2 days show, older ones fold away
  const old = mode === 'today' ? [] : runs.filter(r => r.k < add(t, -1)); runs = runs.filter(r => !old.includes(r));
  // Blue, 23 Dec: the Goddess (and other leaders) can set the level, might and lowest Sanctuary level at any point: the rest of the week folds away
  const later = mode === 'today' ? [] : runs.filter(r => r.k > add(t, 1)); runs = runs.filter(r => !later.includes(r));
  return `<section class="card" id="evlv"><h2>🏆 ${mode === 'today' ? 'Tonight’s events' : 'Event levels'} <small>${mode === 'today' ? 'rate how it went' : 'last 7 days and next up'}</small></h2>
<p class="small muted" style="margin:0 0 4px">Leaders add the level we did. After each one, tap how it felt and leave a comment, so we pick the right level next time.</p>
${evMsg ? `<p class="small tmsg">${esc(evMsg)}</p>` : ''}${!EVD[s] ? '<p class="small muted">Loading…</p>' : (later.length ? `<details class="evold"${evLater ? ' open' : ''}><summary data-evlater class="small">✏️ Later this week <span class="evn">${later.length}</span></summary>${evLater ? later.map(r => evRow(r, d)).join('') : ''}</details>` : '') + runs.map(r => evRow(r, d)).join('') +
  (old.length ? `<details class="evold"${evOld ? ' open' : ''}><summary data-evold class="small">Earlier this week <span class="evn">${old.length}</span></summary>${evOld ? old.map(r => evRow(r, d)).join('') : ''}</details>` : '')}</section>`;
}
async function evDo(op, body, ok) {
  try { const r = await eapi(op, body); EVD[SET.srv] = r.ev || {}; EVAT[SET.srv] = Date.now(); evMsg = ok || ''; }
  catch (e) { evMsg = e.message; }
  render();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-evrate],[data-evopen],[data-evedit],[data-evsay],[data-evsave],[data-evhide],[data-evold],[data-evwave],[data-evwsave],[data-evshots],[data-evhidepic],[data-evlater]'); if (!b) return;
  e.preventDefault();
  if ('evold' in b.dataset) { evOld = !evOld; render(); return; }
  if ('evlater' in b.dataset) { evLater = !evLater; render(); return; }
  if (b.dataset.evshots) { evShots = evShots === b.dataset.evshots ? '' : b.dataset.evshots; render(); return; }
  if (b.dataset.evhidepic) { const [key, u] = b.dataset.evhidepic.split('|'); evDo('evhide', { key, u, what: 'shot' }, '✓ Screenshot hidden.'); return; }
  if (b.dataset.evopen) { evOpen = evOpen === b.dataset.evopen ? '' : b.dataset.evopen; render(); return; }
  if (b.dataset.evedit) { evEdit = evEdit === b.dataset.evedit ? '' : b.dataset.evedit; render(); return; }
  if (b.dataset.evrate) { const [key, v] = b.dataset.evrate.split('|'), cur = ((EVD[SET.srv] || {})[key] || {}).mine; evDo('evfb', { key, rate: cur === v ? null : v }); return; }
  if (b.dataset.evsay) { const key = b.dataset.evsay, inp = document.getElementById('evc-' + key); evOpen = key; evDo('evfb', { key, comment: inp ? inp.value : '' }, inp && inp.value.trim() ? '✓ Comment saved. Thanks!' : '✓ Comment removed.'); return; }
  if (b.dataset.evsave) { const key = b.dataset.evsave, v = id => ((document.getElementById(id + key) || {}).value || '').trim();
    evEdit = ''; evDo('evset', { key, lvl: v('evl-'), might: v('evm-'), sanc: v('evs-'), note: v('evn-') }, '✓ Level saved. Everyone sees it now.'); return; }
  if (b.dataset.evwave) { const [key, a, r] = b.dataset.evwave.split('|'), x = (EVD[SET.srv] || {})[key] || {};
    if (a === 'burn') { if (x.myw && x.myw < 20) { evBurn = ''; evDo('evfb', { key, wave: 0 }, '✓ Removed.'); } else { evBurn = evBurn === key ? '' : key; render(); } return; }
    const same = x.myw === 20 && !!x.myr === (r === '1'); evBurn = ''; evDo('evfb', { key, wave: same ? 0 : 20, reinf: r === '1' }, same ? '✓ Removed.' : '✓ Saved, thank you!'); return; }
  if (b.dataset.evwsave) { const key = b.dataset.evwsave, n = Math.round(Number((document.getElementById('evw-' + key) || {}).value));
    if (!(n >= 1 && n <= 19)) { evMsg = 'The wave needs to be a number from 1 to 19.'; render(); return; }
    evBurn = ''; evShots = key; evDo('evfb', { key, wave: n }, '✓ Saved. Please upload a screenshot of your battle report below 🩵'); return; }
  if (b.dataset.evhide) { const [key, u] = b.dataset.evhide.split('|'); evDo('evhide', { key, u }, '✓ Comment hidden.'); }
});

// ---------- Bottom bar that floats up while scrolling (Blue, 22 Dec, iPhone Home Screen app) ----------
// Bottom bar in the iPhone Home Screen app (Blue, 22 Dec: "bar still jumps"). iOS 26 moves position:fixed bars with the page
// while it scrolls (WebKit bug 301172, Apple forum thread 800154), and nudging the bar back was not enough. So in the installed
// app the page scrolls inside #scr and the bar sits under it in the normal flow: nothing fixed is left to drift.
// A browser tab keeps the old layout and the nudge below.
const APP_SHELL = (() => {
  const on = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  const h = document.getElementById('hdr'), m = document.getElementById('main');
  if (!on || !h || !m) return false;
  document.documentElement.classList.add('app');
  const s = document.createElement('div'); s.id = 'scr'; h.before(s); s.append(h, m);
  // The page itself never scrolls now, so if iOS leaves it pushed up after the keyboard closes, put it back.
  const typing = () => { const a = document.activeElement; return !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)); };
  const back = () => setTimeout(() => { if (!typing() && (window.scrollY || window.scrollX)) window.scrollTo(0, 0); }, 300);
  document.addEventListener('focusout', back);
  if (window.visualViewport) visualViewport.addEventListener('resize', back);
  return true;
})();
// Browser tab only. iOS 26 WebKit bug 297779: after the keyboard closes, the page's layout height can stay short while the screen is full height, so a
// bar pinned to the bottom sits too high and the page shows under it. When the visible screen reaches lower than the layout bottom
// and nobody is typing, move the bar down by the difference; a tiny scroll after typing also makes Safari measure again.
(() => {
  if (APP_SHELL) return;
  const vv = window.visualViewport; if (!vv) return;
  let raf = 0;
  const typing = () => { const a = document.activeElement; return !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)); };
  const fix = () => { raf = 0; const n = document.getElementById('nav'); if (!n) return;
    const d = Math.round(vv.offsetTop + vv.height - window.innerHeight);
    const t = !typing() && vv.scale <= 1.01 && d > 2 && d < 400 ? `translateY(${d}px)` : '';
    if (n.style.transform !== t) n.style.transform = t; };
  const soon = () => { if (!raf) raf = requestAnimationFrame(fix); };
  vv.addEventListener('resize', soon); vv.addEventListener('scroll', soon);
  window.addEventListener('scroll', soon, { passive: true }); window.addEventListener('pageshow', soon); window.addEventListener('orientationchange', () => setTimeout(fix, 400));
  document.addEventListener('focusout', () => setTimeout(() => { if (!typing()) { window.scrollTo(window.scrollX, window.scrollY + 1); window.scrollTo(window.scrollX, window.scrollY - 1); } fix(); }, 350));
  window.bhqNavFix = fix;
})();

// 🪎 Booty alert (Blue, 23 Dec: "can we have a booty button? maybe it looks like a treasure chest at the top right of the page next to the ?
// it should send a msg to the chat ... make it say BOOTY ALERT 🪎 and add the image attached. when you press it, it should say:
// send booty alert to main chat? and you can press confirm or not"). The server posts it to that alliance's main chat (hook 'chat').
let BOOTY = null; // null | 'ask' | 'busy' | { ok } | { err }
const BOOTY_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 10V8.6C4 6.6 6 5 8.5 5h7C18 5 20 6.6 20 8.6V10z" fill="#a8714a"/><path d="M3 10h18v8.6c0 .8-.6 1.4-1.4 1.4H4.4c-.8 0-1.4-.6-1.4-1.4z" fill="#8a5a3b"/><path d="M3 9.4h18v2.2H3z" fill="#e0b04a"/><rect x="10.4" y="9" width="3.2" height="5.4" rx=".9" fill="#e0b04a"/><rect x="11.45" y="11.4" width="1.1" height="1.7" rx=".4" fill="#5a3a26"/><path d="M6 5.4v14.6M18 5.4v14.6" stroke="#e0b04a" stroke-width="1.2"/></svg>';
const bootyBtn = () => S && ONLINE ? `<button class="hb hbooty" data-booty aria-label="Booty alert">${BOOTY_SVG}</button>` : '';
function bootyView() {
  if (!BOOTY) return '';
  const done = BOOTY.ok, err = BOOTY.err;
  const body = BOOTY === 'busy' ? '<p class="small muted" style="margin:0">Sending…</p>'
    : done ? '<p style="margin:0">🪎 Sent to main chat.</p>'
    : err ? `<p class="small" style="margin:0;color:var(--no)">${esc(err)}</p>`
    : '<p class="small muted" style="margin:0">Posts “BOOTY ALERT 🪎” with the treasure picture in your alliance’s main chat on Discord.</p>';
  const btns = BOOTY === 'ask' ? '<button class="btn alt sm" data-bootyx>Not now</button><button class="btn sm" data-bootygo>Confirm</button>'
    : BOOTY === 'busy' ? '' : '<span></span><button class="btn sm" data-bootyx>OK</button>';
  return `<div class="tut" id="booty" role="dialog" aria-modal="true" aria-labelledby="bootyh"><div class="tutc"><h2 id="bootyh" style="margin:0 0 6px">${done ? 'Booty alert sent' : 'Send booty alert to main chat?'}</h2>${body}<div class="tutn">${btns}</div></div></div>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-booty],[data-bootyx],[data-bootygo]'); if (!b) return;
  e.preventDefault();
  if (b.hasAttribute('data-booty')) { BOOTY = 'ask'; render(); return; }
  if (b.hasAttribute('data-bootyx')) { BOOTY = null; render(); return; }
  if (BOOTY !== 'ask') return;
  BOOTY = 'busy'; render();
  try { await api('booty', { srv: SET.srv }); BOOTY = { ok: 1 }; } catch (x) { BOOTY = { err: x.message || 'That didn’t send. Try again in a minute.' }; }
  render();
});


// ---- 🗓️ the alliance's two-week event schedule picture, last on the Events tab (Blue, 23 Dec: "can u put these schedules (and change
// them with updates) on the event page pls at the end? so we can save them"). The daily refresh remakes the pictures from the calendar
// (build/schedpics.py), so the dates move on by themselves.
function schedPicCard() {
  const srv = String(SET.srv); if (!['376', '402'].includes(srv)) return '';
  const al = (SRV[srv] || {}).al || srv, v = typeof APP !== 'undefined' && APP && APP.built ? '?v=' + APP.built : '';
  return `<section class="card" id="schedpic"><h2>🗓️ Event schedule <small>${esc(al)}</small></h2><p class="small muted" style="margin:0 0 8px">Tap and hold the picture to save it or share it.</p><img class="schedpic" src="art/schedule-${srv}.jpg${v}" alt="${esc(al)} event schedule" loading="lazy" width="1080" height="2186"><p style="margin:8px 0 0"><a class="btn sm alt" href="art/schedule-${srv}-full.jpg${v}" target="_blank" rel="noopener">⬇️ Full-size picture</a></p></section>`;
}
