// ---------- Unu HQ: the R5's controls, login requests, the wishlist for Blue, the duel-opponent card and the app guides ----------
// Everything here runs on Unu's own server function (no Claude): the R5 can rename, recolour and reshape the app, add and remove
// logins, make leaders and co-R5s, approve requests, and send Blue wishes for anything the app can't do yet.
let stD = null, stMsg = '', stBusy = false, lgMsg = '', lgNew = null, lgShowGone = false, JN = null, jnAt = 0, jnBusy = false;
let WSH = null, wshBusy = false, wf = { area: 'look', title: '', body: '' }, wMsg = '', wOpen = '', opD = null, opMsg = '', ugSel = '', jf = { open: false, name: '', note: '', msg: '' };
const isKing = () => !!S && S.role === 'king';
const okm = m => m ? `<p class="${/^✓/.test(m) ? 'okm' : 'err'}" role="status">${esc(m)}</p>` : '';
const DM0 = 'hey! we’ve got our own alliance app now: {app} 🎉\n\n{link}\n\nusername: **{user}**\npin: **{pin}** (u can change it under “Me” whenever).\n\nhave a look around and tell us what u think 🫶';
const jfAsked = () => { try { return !!localStorage.getItem('unu.join.asked'); } catch (e) { return false; } };
const jfMark = () => { try { localStorage.setItem('unu.join.asked', String(Date.now())); } catch (e) {} };
const DMPIN = '\n\n🔒 once ur in, change ur pin under 👤 Me so only u know it';
const lgDm = () => dmText(lgNew.u, lgNew.pin) + (lgNew.join ? DMPIN : '');
const dmText = (u, pin) => String(BR.dm || DM0).replace(/\{app\}/g, BRAND).replace(/\{link\}/g, APP_URL).replace(/\{user\}/g, u).replace(/\{pin\}/g, pin).replace(/\{al\}/g, BR.al || BR.tag);

// ---------- "Ask for a login" (login screen, no login needed) ----------
function joinCard() {
  if (!ONLINE) return '';
  if (!jf.open && jfAsked()) return `<section class="card"><p class="small" style="margin:0">${jf.msg ? esc(jf.msg) : `✓ You’ve asked for a login. The ${esc(BR.r5 || 'R5')} or the Recruiter will DM you in game.`} When you get it, change your PIN under 👤 Me.</p></section>`;
  if (!jf.open) return `<section class="card"><p class="small" style="margin:0">New to ${esc(BR.al || BR.tag)} and no login yet? <button class="lk" data-joinopen>Ask for one</button></p>${jf.msg ? okm(jf.msg) : ''}</section>`;
  return `<section class="card"><h2>👋 Ask for a login</h2><p class="small muted" style="margin:0 0 8px">The ${esc(BR.r5 || 'R5')} or the Recruiter gets your request and sends your username and PIN in game.</p>
<form id="jnf" class="lform"><label>Your in-game name<input id="jnn" data-jf="name" maxlength="40" required value="${esc(jf.name)}" autocomplete="off"></label>
<label>Anything they should know? (optional)<input data-jf="note" maxlength="300" value="${esc(jf.note)}" placeholder="e.g. I joined yesterday"></label>
<p class="small muted" style="margin:0">You can only ask once. When you get your login, change your PIN under 👤 Me.</p>
${okm(jf.msg)}<button class="btn" type="submit">Send request</button></form></section>`;
}

// ---------- Logins: add, approve requests, roles, remove and restore ----------
async function loadJN(force) { if (jnBusy || (!force && JN && Date.now() - jnAt < 60e3)) return; jnBusy = true; try { JN = (await api('joins')).rows || []; jnAt = Date.now(); } catch (e) { lgMsg = e.message; } jnBusy = false; render(); }
function loginsView2() {
  if (!LG) { loadLG(); return '<section class="card"><p class="muted">Loading logins…</p></section>'; }
  loadJN();
  const king = isKing(), q = uname(kq), t = today(), all = LG.filter(x => x.on !== false), gone = LG.filter(x => x.on === false);
  const list = all.filter(x => !q || uname(x.n).includes(q) || (x.login || x.u).includes(q));
  const roleTxt = r => r === 'king' ? (BR.r5 || 'R5') : r === 'leader' ? 'leader' : '';
  const row = x => {
    const u = x.login || x.u, fresh = x.made >= add(t, -3), me = x.u === S.u;
    const roleSel = king && !me ? `<select class="rsel" data-lgrole="${esc(x.u)}" aria-label="Role for ${esc(x.n)}">${[['member', 'Member'], ['leader', 'Leader'], ['king', BR.r5 || 'R5']].map(([k, l]) => `<option value="${k}"${x.role === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>` : '';
    const canDrop = !me && x.role !== 'king' && (king || x.role === 'member');
    return `<div class="lg"><div><b>${esc(x.n)}</b>${fresh ? ' <span class="tag us">new</span>' : ''}${x.used ? '' : ' <span class="tag">not used yet</span>'}<div class="small muted">${esc(rankName(x.rank || ''))}${roleTxt(x.role) ? ` · ${esc(roleTxt(x.role))}` : ''}${me ? ' · you' : ''}</div>${roleSel}</div>
<div class="cred"><code>${esc(u)}</code>${x.own ? '<code class="own">own PIN</code>' : `<code>${esc(x.pin || '')}</code>`}</div>
<div class="lgb">${x.own ? '' : `<button class="btn sm" data-copy="lg:${esc(u)}" aria-label="Copy login DM for ${esc(x.n)}">${copied === 'lg:' + u ? '✓' : 'Copy'}</button>`}${!me && (x.role !== 'king' || king) ? `<button class="lk" data-reset="${esc(x.u)}">${rpArm === x.u ? 'Tap again to reset' : 'New PIN'}</button>` : ''}${canDrop ? `<button class="lk" data-lgdrop="${esc(x.u)}">${rpArm === 'd:' + x.u ? 'Tap again to remove' : 'Remove'}</button>` : ''}</div></div>`;
  };
  const jn = (JN || []).map(j => `<div class="mbi"><div><b>${esc(j.name)}</b><span class="small muted"> · ${ago(j.created_at)}</span></div>${j.note ? `<p class="small" style="margin:4px 0 0">“${esc(j.note)}”</p>` : ''}<div class="chips" style="margin-top:6px"><button class="chip gbtn" data-jnok="${j.id}">✓ Make their login</button><button class="chip gbtn" data-jnno="${j.id}">${rpArm === 'j:' + j.id ? 'Tap again to decline' : 'Decline'}</button></div></div>`).join('');
  const made = !lgNew ? '' : lgNew.own ? `<section class="card you"><h2>✓ ${esc(lgNew.n)} already has a login</h2><div class="cred"><code>${esc(lgNew.u)}</code></div><p class="small muted">They changed their PIN themselves, so it isn’t shown here. Send them their username, or tap New PIN next to their name below if they’ve forgotten it.</p></section>`
    : `<section class="card you"><h2>✓ ${lgNew.had ? `${esc(lgNew.n)} already has a login` : `Login ready for ${esc(lgNew.n)}`}</h2>${lgNew.had ? '<p class="small muted" style="margin:0 0 6px">Here it is again to send them.</p>' : ''}<div class="cred"><code>${esc(lgNew.u)}</code><code>${esc(lgNew.pin)}</code></div><p class="dmt">${esc(lgDm())}</p><div class="pbar"><span class="small muted">Send this in game</span><button class="btn sm" data-copy="lgn:${esc(lgNew.u)}">${copied === 'lgn:' + lgNew.u ? 'Copied ✓' : 'Copy'}</button></div></section>`;
  return `<section class="card"><h2>🔑 Logins <small>${all.length} people · ${king ? 'you and the Recruiter' : `you and the ${esc(BR.r5 || 'R5')}`} see this</small></h2>
<p class="small muted" style="margin:0 0 8px">Copy gives the in-game DM with the link, username and PIN. “own PIN” means they changed it themselves; tap New PIN if they forget it. New members on the tracker get a login at the next daily update (marked new). You can also add someone yourself below.</p>
<div class="chips"><button class="chip gbtn" data-kcopyall>${copied === 'all' ? 'Copied ✓' : 'Copy list'}</button><button class="chip gbtn" data-lgreload>↻ Refresh</button></div>
<input type="search" class="srch" id="kq" data-kq placeholder="Search names" value="${esc(kq)}" style="margin-top:8px">${okm(lgMsg)}</section>
${made}${jn ? `<section class="card"><h2>👋 Login requests <small>${JN.length}</small></h2>${jn}</section>` : ''}
<details class="card"><summary><h2 style="display:inline">➕ Add a login</h2></summary><form id="lgaf" class="lform" style="margin-top:8px"><label>In-game name (exactly as in game)<input id="lgan" maxlength="40" required autocomplete="off"></label>${king ? `<label>Role<select id="lgar"><option value="member">Member</option><option value="leader">Leader</option><option value="king">${esc(BR.r5 || 'R5')} (full control)</option></select></label>` : ''}<button class="btn sm" type="submit">Make login</button></form><p class="note">The username is made from their name. They can change it, and their PIN, under 👤 Me.</p></details>
<section class="card"><div class="lgl">${list.map(row).join('') || '<p class="muted small">No one matches.</p>'}</div>${king ? `<p class="note">Leaders get the ⭐ Leaders tab. ${esc(BR.r5 || 'R5')} gives full control, the same as you. Council and job roles are set in Leaders → 🧭 Roles.</p>` : ''}</section>
${gone.length ? `<details class="card"${lgShowGone ? ' open' : ''}><summary data-lggone><h2 style="display:inline">🚪 Removed <small>${gone.length}</small></h2></summary><div class="lgl" style="margin-top:8px">${gone.map(x => `<div class="lg"><div><b>${esc(x.n)}</b><div class="small muted">removed ${x.gone ? fd(x.gone) : ''}</div></div><div class="cred"><code>${esc(x.login || x.u)}</code></div><div class="lgb"><button class="lk" data-lgback="${esc(x.u)}">Restore</button></div></div>`).join('')}</div><p class="note">Removed people can’t log in. Restoring brings back the same username and PIN.</p></details>` : ''}`;
}

// ---------- ⚙️ Settings (the R5 only): names, look, ranks, texts, caravan time, features, tip link ----------
function stStart() { stD = JSON.parse(JSON.stringify({ ...BR0, ...BR, ev: BR.ev || [], ranks: { ...(BR.ranks || {}) }, feat: { ...(BR.feat || {}) }, tip: { ...BR0.tip, ...(BR.tip || {}) } })); stMsg = ''; evF = null; evI = -1; }
function settingsView() {
  if (!stD) stStart();
  const d = stD, inp = (k, label, max, ph, hint) => `<label>${label}<input data-st="${k}" maxlength="${max}" value="${esc(d[k] || '')}"${ph ? ` placeholder="${esc(ph)}"` : ''}>${hint ? `<small class="muted">${hint}</small>` : ''}</label>`;
  const area = (k, label, max, rows, ph) => `<label>${label}<textarea data-st="${k}" maxlength="${max}" rows="${rows}"${ph ? ` placeholder="${esc(ph)}"` : ''}>${esc(d[k] || '')}</textarea></label>`;
  const th = Object.entries(THEMES).map(([k, [n, acc, v]]) => `<button type="button" class="thm${d.theme === k ? ' on' : ''}" data-sttheme="${k}" aria-pressed="${d.theme === k}" style="--a:${v.esp};--b:${v.bg};--c:${acc}"><i></i><span>${n}</span></button>`).join('');
  const acc = /^#[0-9a-f]{6}$/i.test(d.accent || '') ? d.accent : (THEMES[d.theme] || THEMES.espresso)[1];
  return `<section class="card"><h2>⚙️ Settings <small>only you · changes show for everyone</small></h2><p class="small muted" style="margin:0">Everything here saves straight to the app. Nothing here needs Blue. For anything else you’d like changed, use 🌟 Wishlist.</p></section>
<section class="card"><h2>🏷️ Names</h2><div class="lform">${inp('app', 'App name', 30, 'Unu HQ', 'Shows at the top and on the Home Screen once it’s added again.')}${inp('al', 'Alliance name', 40, 'Unu')}${inp('tag', 'Alliance tag', 8, 'Unu')}${inp('motto', 'Line under the app name (optional)', 60, `${d.al || 'Unu'} · server 376`)}${inp('r5', 'What to call the R5', 20, 'R5', 'For example R5, Leader, Queen or Boss.')}${inp('r5n', 'Sign posts and replies as (optional)', 30, 'your name')}${inp('greet', 'What to call members in caravan posts (optional)', 30, 'Unu fam')}</div></section>
<section class="card"><h2>🎨 Look</h2><div class="lbl">Colours</div><div class="thms">${th}</div>
<div class="lform" style="margin-top:10px"><label>Highlight colour<span class="accrow"><input type="color" data-stacc value="${esc(acc)}" aria-label="Highlight colour"><button type="button" class="lk" data-staccx>Use the theme’s</button></span></label></div>
<div class="lbl" style="margin-top:10px">Logo</div><div class="logorow">${d.logo ? `<img src="${esc(d.logo)}" alt="Current logo" width="64" height="64">` : '<span class="tlogo" aria-hidden="true">🛡️</span>'}<label class="btn alt sm">${stBusy ? 'Uploading…' : d.logo ? 'Change logo' : 'Add a logo'}<input type="file" accept="image/*" data-stlogo class="vh"></label>${d.logo ? '<button type="button" class="lk" data-stlogox>Remove</button>' : ''}</div><p class="note">A square picture works best. It’s shown at the top, in the tour and as the browser icon.</p></section>
<section class="card"><h2>🎖️ Rank names</h2><p class="small muted" style="margin:0 0 8px">Leave blank to show R5, R4… Members see these names on their account and in the roster.</p><div class="lform rk">${['R5', 'R4', 'R3', 'R2', 'R1'].map(r => `<label>${r}<input data-strank="${r}" maxlength="20" value="${esc((d.ranks || {})[r] || '')}" placeholder="${r}"></label>`).join('')}</div></section>
<section class="card"><h2>✍️ Words</h2><div class="lform">${area('welcome', 'Welcome message on the login screen (optional)', 400, 3, 'Welcome to Unu! Log in with the username and PIN you got in game.')}${area('rules', 'Alliance rules (optional, shown on the Alliance tab)', 2000, 6, 'One rule per line')}${area('dm', 'Login DM (what Copy gives you on the Logins tab)', 600, 7, DM0)}<p class="note" style="margin-top:-4px">In the login DM, {user}, {pin}, {link} and {app} are filled in for each person. Leave it blank for the standard one.</p>${inp('discord', 'Discord invite link (optional)', 300, 'https://discord.gg/…')}</div></section>
<section class="card"><h2>🐪 Caravan</h2><div class="lform"><label>Coachman picked at (server time)<input type="time" data-st="pick" value="${esc(d.pick || '17:00')}"></label><label>Picking ends at (optional)<input type="time" data-st="pickEnd" value="${esc(d.pickEnd || '')}"></label></div>
</section>
${evCard(d)}
<section class="card"><h2>🧩 Features <small>untick to hide</small></h2><div class="tg">${FEATS.map(([k, l]) => `<label class="kp"><input type="checkbox" data-stfeat="${k}"${(d.feat || {})[k] === false ? '' : ' checked'}> ${l}</label>`).join('')}<label class="kp"><input type="checkbox" data-stblue${d.blueGuides ? ' checked' : ''}> 📘 Show Blue’s Clues guides (made by Blue, shared with ${esc(d.al || 'Unu')})</label></div></section>
<section class="card"><h2>💛 Tip link <small>optional</small></h2><div class="lform"><label class="kp"><input type="checkbox" data-sttip="on"${d.tip.on ? ' checked' : ''}> Show a small tip card at the bottom of each tab</label><label>Tip page link<input data-sttip="url" maxlength="300" value="${esc(d.tip.url || '')}" placeholder="https://ko-fi.com/…"></label><label>Card text<textarea data-sttip="text" maxlength="300" rows="3">${esc(d.tip.text || '')}</textarea></label></div></section>
<section class="card sticky-save"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-stsave>Save settings</button><button class="btn alt" data-stundo>Undo changes</button></div>${okm(stMsg)}<p class="note">Roles and jobs: Leaders → 🧭 Roles. Logins, leaders and co-${esc(BR.r5 || 'R5')}s: 🔑 Logins.</p></section>`;
}
const EVDN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], EVDO = [1, 2, 3, 4, 5, 6, 0];
let evF = null, evI = -1; // the event being added (evI -1) or edited (its index in stD.ev)
const evNew = () => ({ e: '', n: '', t: '', rep: 'wk', days: [], from: today(), note: '' });
const evWhen = x => (x.rep === 'once' ? fd(x.from) : x.rep === '2d' ? `every 2nd day (one is ${fd(x.from)})` : EVDO.filter(d => (x.days || []).includes(d)).map(d => EVDN[d]).join(', ')) + (x.t ? ` · ${x.t}` : ' · all day');
function evCard(d) {
  const L = d.ev || [], f = evF;
  const row = (x, i) => `<li class="evr"><span><b>${esc(x.e || '📅')} ${esc(x.n)}</b><small class="muted">${esc(evWhen(x))}${x.note ? ' · ' + esc(x.note) : ''}</small></span><span class="evb"><button type="button" class="chip gbtn" data-evedit="${i}">Edit</button><button type="button" class="chip gbtn" data-evdel="${i}">${rpArm === 'ev:' + i ? 'Tap again' : 'Remove'}</button></span></li>`;
  const form = f ? `<div class="lform evf" style="margin-top:10px"><div class="lbl">${evI < 0 ? 'New event' : 'Edit event'}</div>
<div class="evr2"><label>Emoji<input data-ef="e" maxlength="4" value="${esc(f.e)}" placeholder="🧀" style="width:4.2em"></label><label style="flex:1">Name<input data-ef="n" maxlength="40" value="${esc(f.n)}" placeholder="e.g. Cheese Thief 1"></label></div>
<label>Time (server time, leave empty for all day)<input type="time" data-ef="t" value="${esc(f.t)}"></label>
<label>Repeats<select data-ef="rep">${Object.entries(EVREP).map(([k, l]) => `<option value="${k}"${f.rep === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
${f.rep === 'wk' ? `<div class="lbl">On</div><div class="tg">${EVDO.map(n => `<label class="kp"><input type="checkbox" data-efday="${n}"${f.days.includes(n) ? ' checked' : ''}> ${EVDN[n]}</label>`).join('')}</div>` : `<label>${f.rep === '2d' ? 'A day it runs (server day)' : 'Date (server day)'}<input type="date" data-ef="from" value="${esc(f.from)}"></label>`}
<label>Note (optional)<input data-ef="note" maxlength="60" value="${esc(f.note)}" placeholder="e.g. rally at the hive"></label>
<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-evok>${evI < 0 ? 'Add to the list' : 'Keep changes'}</button><button type="button" class="btn alt sm" data-evx>Cancel</button></div>${okm(evF.msg || '')}</div>` : `<button type="button" class="btn sm" data-evnew style="margin-top:10px">＋ Add an event</button>`;
  return `<section class="card" id="evcard"><h2>📅 Events <small>server time · everyone sees them</small></h2><p class="small muted" style="margin:0">${esc(d.al || 'Your alliance')}’s own timetable: it shows on Today and Events, in the daily checklist and leaders’ jobs, and members with event pings get one 10 minutes before. Name an event “Cheese Thief…” to turn on Cheese Thief picks that day.</p>
${L.length ? `<ul class="evl">${L.map(row).join('')}</ul>` : '<p class="note">No events yet. Add the ones your alliance runs.</p>'}${form}<p class="note">Then tap <b>Save settings</b> at the bottom.</p></section>`;
}
async function stLogo(file) {
  const img = await new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => no(new Error('That file isn’t a picture.')); i.src = u; });
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), s = Math.min(img.width, img.height);
  x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, n, n);
  const r = await api('logo', { img: c.toDataURL('image/webp', 0.9) });
  stD.logo = r.url;
}

// ---------- 🌟 Wishlist: the R5 asks Blue for changes the app can't do by itself ----------
const W_AREA = [['look', '🎨 Look and names'], ['feature', '✨ A new feature'], ['lead', '⭐ Leaders’ tools'], ['members', '👥 Members and logins'], ['data', '📊 Stats and data'], ['bug', '🐞 Something’s broken'], ['other', '💬 Something else']];
const W_ST = { new: ['Sent', ''], seen: ['Seen', ''], planned: ['Planned', 'okc'], doing: ['Being built', 'okc'], done: ['Done ✓', 'okc'], no: ['Not possible', 'warn'] };
async function loadWSH() { if (wshBusy) return; wshBusy = true; try { WSH = (await api('wishes')).rows || []; } catch (e) { wMsg = e.message; } wshBusy = false; render(); }
function wishView() {
  if (!WSH) { loadWSH(); return '<section class="card"><p class="muted">Loading the wishlist…</p></section>'; }
  const maker = S.role === 'maker';
  const item = w => { const [stl, stc] = W_ST[w.status] || [w.status, ''], o = wOpen === String(w.id), ar = (W_AREA.find(a => a[0] === w.area) || [, '💬'])[1];
    return `<section class="card ib${w.status === 'new' ? ' nw' : ''}"><div class="eyebrow">${esc(ar)} · ${maker ? esc(w.who) + ' · ' : ''}${ago(w.created_at)}</div><h2>${esc(w.title)}</h2>${w.body ? `<p style="margin:0;white-space:pre-line">${esc(w.body)}</p>` : ''}
<div class="chips" style="margin-top:8px"><span class="chip ${stc}">${stl}</span>${!maker && w.status === 'new' ? `<button class="chip gbtn" data-wdel="${w.id}">${rpArm === 'w:' + w.id ? 'Tap again to take back' : 'Take back'}</button>` : ''}</div>
${w.reply ? `<p class="rep"><b>Blue:</b> ${esc(w.reply)}</p>` : ''}
${maker ? `<div class="chips" style="margin-top:8px">${Object.keys(W_ST).filter(k => k !== 'new').map(k => `<button class="chip gbtn${w.status === k ? ' on' : ''}" data-wst="${w.id}|${k}">${W_ST[k][0]}</button>`).join('')}<button class="chip gbtn" data-wopen="${w.id}">${o ? 'Close' : 'Reply'}</button></div>${o ? `<form class="lform wrf" data-wid="${w.id}" style="margin-top:8px"><textarea rows="3" maxlength="2000">${esc(w.reply || '')}</textarea><button class="btn sm" type="submit">Send reply</button></form>` : ''}` : ''}</section>`; };
  const form = maker ? '' : `<section class="card"><h2>🌟 Wishlist <small>straight to Blue</small></h2><p class="small" style="margin:0 0 8px">Anything you’d love to change that Settings, Roles and Logins can’t do: a new feature, a different layout, a new tool for leaders, a fix. Blue reads every one and answers here. You’ll get a notification when she does (if notifications are on).</p>
<form id="wsf" class="lform"><label>What’s it about?<select data-wf="area">${W_AREA.map(([k, l]) => `<option value="${k}"${wf.area === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Your wish, in a few words<input data-wf="title" maxlength="120" required value="${esc(wf.title)}" placeholder="e.g. A page for KvK plans"></label><label>Details (optional)<textarea data-wf="body" rows="4" maxlength="3000" placeholder="What should it do? Who uses it? Screenshots can go to Blue in game.">${esc(wf.body)}</textarea></label>${okm(wMsg)}<button class="btn" type="submit">Send to Blue</button></form></section>`;
  const head = maker ? `<section class="card"><h2>🌟 ${esc(BRAND)} wishes <small>${WSH.length}</small></h2><p class="small muted" style="margin:0">From the ${esc(BR.r5 || 'R5')}. Set a status and reply: they get a notification.</p>${okm(wMsg)}</section>` : '';
  return head + form + (WSH.length ? (maker ? '' : '<h3 class="sh">Your wishes</h3>') + WSH.map(item).join('') : `<section class="card"><p class="muted small" style="margin:0">No wishes yet.</p></section>`);
}

// ---------- duel opponent and KvK for this week and next (leaders; everyone sees the result) ----------
function oppDoc() { const f = F(), d = f && f.docs && f.docs.opp; return { v: (d && d.v) || { weeks: {} }, rev: d ? d.rev : undefined }; }
function oppCard() {
  const W = oppDoc().v.weeks || {}, w0 = wk(today()), wks = [w0, add(w0, 7)];
  if (!opD) opD = Object.fromEntries(wks.map(w => [w, { s: '', noKvk: false, canyonOff: false, hunt: false, ...(W[w] || {}) }]));
  const blk = (w, i) => { const x = opD[w] || {}; return `<div class="opw"><div class="lbl">${i ? 'Next week' : 'This week'} · ${fd(w)}</div><div class="lform"><label>Duel opponent (server number)<input inputmode="numeric" maxlength="4" data-op="${w}|s" value="${esc(x.s || '')}" placeholder="e.g. 402"></label></div>
<div class="tg"><label class="kp"><input type="checkbox" data-op="${w}|noKvk"${x.noKvk ? ' checked' : ''}> No KvK this week</label></div></div>`; };
  return `<details class="card"><summary><h2 style="display:inline">⚔️ Duel and KvK <small>leaders</small></h2></summary><p class="small muted" style="margin:8px 0">What you set here shows for everyone on Today, Events and Alliance.</p>${wks.map(blk).join('')}<button class="btn sm" data-opsave style="margin-top:8px">Save</button>${okm(opMsg)}</details>`;
}

// ---------- 📖 App guides (player, leader, R5) ----------
// **bold** is allowed; {app}, {r5}, {al} and {tag} are filled in with the R5's names.
const UG = {
  player: ['👤', 'Player guide', 'Everything a member can do', [
    ['Getting started', [
      'Your **username and PIN** come in an in-game DM from the {r5} or the Recruiter. Type them on the login screen. Tick “Keep me logged in” and you only log in once on each phone.',
      'No login yet? On the login screen, tap **Ask for one**. Your request goes to the {r5} and the Recruiter, and they DM you in game. You can only ask once. When you get your login, change your PIN under 👤 Me.',
      '**Put {app} on your Home Screen.** iPhone: open the link in Safari, tap Share (the square with an arrow), then Add to Home Screen. Android: in Chrome tap ⋮, then Install app. It then opens like a normal app, and notifications need it.',
      'Change your **username or PIN** any time under 👤 Me → Your account. Changing your PIN logs out your other devices.',
      'Times show in **server time** by default. Tap 🕒 at the top to switch to your own time zone, and again to switch back.']],
    ['📣 Notices', [
      'The first tab you see. Posts from the {r5} and the leaders sit at the top, urgent ones first.',
      'Below that: **what’s just for you today** (your caravan turn, your Elixir spot, your squad tips), your Cheese Thief pick, what starts soon, and the Alliance Duel theme for today.',
      '**Cheese Thief picks:** on Cheese Thief days, tap which rally you’ll join (1st, 2nd or both). Leaders see the counts, and you get a ping 15 minutes before if Cheese Thief alerts are on.',
      'Server news (📰) is further down the page.']],
    ['☀️ Today', [
      'The **Alliance Duel plan**: today’s theme, which speedups to use (YES, If needed, NO) and the best Survival Battle rounds to use them in, so they count twice.',
      '**Speedup rounds:** when each Survival Battle round is on next. ✨ means it also scores in the duel. Tap ⓘ for how to plan for it.',
      '**Prep for tomorrow:** what to save and set up tonight.',
      '**👑 Minister timing:** type how many people are in the queue ahead of you. Each person holds the title for about 5 minutes, so the app tells you when to apply to get it right as the round starts. ⏰ Remind me sets a timer.',
      '**⏱️ My timers:** add a Covert Ops claim, help or plunder timer, a minister turn or anything else. Type the time left (like 2:14:05 or 1d 3h), or read it straight from a screenshot. You get a ping when it ends, or 5 minutes before. 📅 adds it to your phone’s calendar too.',
      '**🔁 Repeating timers:** stamina, tavern recruit, Falcon Quests, Sanctuary and more. Tap Collected and it counts down to the next one.',
      '**✅ Checklist:** the daily jobs in order. Ticks are saved on your phone and clear at reset. Tap a line for a tip, or Ask for help.']],
    ['📅 Events', [
      'This week and next, day by day, with {al}’s events. The {r5} adds and changes them in Settings.',
      'Your caravan days and Elixir games are marked on the days they fall.',
      'Tap 📅 next to any event to add it to your phone’s calendar with a reminder.']],
    ['📘 Guides', [
      'This player guide, the leader guide (for leaders) and the alliance’s own guides, added by the {r5} and the Guide.',
      'Events with a guide show a 📘 Guide button on Today and Events.']],
    ['🛡️ Alliance', [
      'The alliance’s might, member count, this week’s duel opponent and whether there’s KvK.',
      'The **caravan** coachmen for this week and next, the **Elixir Scramble** teams and positions, the alliance **tech** being researched, the alliance rules and the Discord link (if the {r5} added them).']],
    ['👤 Me', [
      'Your account from the tracker: might, last 7 days, Sanctuary, your rank by might, activity this week, kills and donations.',
      '**Main squad:** pick which squad is your main if you have more than one. Your tips follow it.',
      '**💡 Tips for you:** real steps for your squad (heroes to level, who to star up, troops to fill).',
      '**⚔️ Battle Builder:** opens on this phone with your heroes’ levels and stars already filled in.',
      '**🐪 Caravan:** your next coachman day, turns so far and no-shows. Coachmen rotate fairly, fewest turns first. Can’t make your day? Tell a leader before it’s picked.',
      '**🧪 Elixir Scramble:** your team, time and spot for the last two weeks of games.']],
    ['📮 Mailbox', [
      '**💡 Idea or feedback:** goes to the {r5}.',
      '**🙋 Ask for help:** the leaders see it and reply here.',
      '**🎖️ Rank request:** ask for a rank change or a leadership spot.',
      '**🏠 Safe House:** for a problem with another player. Leaders only see the topic, never your message. If it’s about a leader, tick the box and only the {r5} sees it.',
      '**📘 Send in a guide:** paste your guide or a link. The {r5} or the Guide reviews it.',
      'Replies show under “What you’ve sent”, and you get a notification if they’re on.']],
    ['🔔 Notifications', [
      'Under 👤 Me → Notifications. On iPhone, add the app to your Home Screen first and turn them on from there.',
      'Pick what you get: urgent notices, announcements, the duel plan after reset, your caravan day, your Cheese Thief, your Elixir game, every event 10 minutes before, 30 minutes before reset.',
      'Tap **Send a test** to check it works.']],
    ['🌐 Language', ['Pick English, Русский, Español or 日本語 on the login screen or under 👤 Me. Game and event names stay in English so they match the game.']],
    ['❓ Questions', [
      '**Where do my numbers come from?** The tracker, updated once a day just before reset. Changes in game show up the next day.',
      '**“No tracker data for your account yet”?** New members show up after the next daily update.',
      '**Forgot your PIN?** Ask the {r5} or the Recruiter for a new one.',
      '**Something looks wrong?** Send it through 📮 Mailbox as an idea or feedback.']]
  ]],
  leader: ['⭐', 'Leader guide', 'The Leaders tab, step by step', [
    ['Who’s a leader', [
      'Anyone the {r5} marks as a leader on the Logins tab, plus the Council (R3s the {r5} picks in 🧭 Roles). You get the ⭐ Leaders tab.',
      'Your own role and its jobs sit at the top of the Leaders tab. Everything here is shared live with the other leaders.']],
    ['✅ Today (duty board)', [
      'Today’s leader jobs, built from everyone’s roles and today’s events: daily mail, reminders, caravan, recruiting, rallies, diplomacy, tech, chat, plus jobs for that day’s events (from the {r5}’s timetable), Elixir and KvK.',
      'Tap a job, then **I’ll do it** or **Done**. If you do a job that belongs to someone else, it shows as you helping out, never as them falling behind.',
      'The {r5} can see the history for the last 90 days.']],
    ['📮 Mailbox', [
      'Help and rank requests from members land here in full. Reply and set the status (Read, Working on it, Sorted). The member sees your reply in their Mailbox.',
      'Ideas, guides and Safe House reports go to the {r5}. You only see their type and status (and a Safe House report’s topic).']],
    ['🧭 Roles', [
      'Who does what, with each role’s jobs. Tap Suggest a change to send the {r5} a new job list or a new role. Nothing changes until the {r5} approves it.']],
    ['🐪 Caravan', [
      'Plan the coachmen for the week. The list puts whoever has had the fewest turns first. Re-pick if someone’s offline, mark no-shows and save the picture to post in game or on Discord.',
      'Members see their days straight away on Today, Events and Me, and get a ping 15 minutes before if caravan alerts are on.',
      'The player list updates from the tracker every day: new members are added, people who leave are marked gone (their history stays).']],
    ['🧪 Elixir', [
      '**✨ Team builder:** sign-ups, poll votes and the best times, then Team A and B with positions.',
      '**🧪 Games & results:** team sheets to post, then results and no-shows after the game.',
      'Players on a team get a ping 30 minutes before their game if Elixir alerts are on.']],
    ['💾 Saving', [
      'Caravan and Elixir save for everyone a few seconds after your last tap. The bar at the bottom has Undo and Save now.',
      'If two leaders save at once, the app says so and loads the newer one. Anything you lost is kept on your phone.']],
    ['🧑‍🏫 Who needs help', [
      'Members whose main squad is low for their might (20% or more under the alliance’s middle player), weekly activity, drops in might and more, worst first.',
      'Each one has real steps and a friendly in-game DM ready to copy.']],
    ['Roster, 📊 Stats and 🏛️ Tech', [
      '**Roster:** everyone’s might, rank, Sanctuary, main squad, last 7 days and activity. Tap a name for their squads. Sort by any column.',
      '**Stats:** members, total and middle might, growth this week, who’s active, top growers, top donors today and who’s gone quiet.',
      '**Tech:** the alliance tech plan. Set the levels as you research, and star the one everyone should donate to (it shows on the Alliance tab).']],
    ['✏️ Posting to Notices', [
      'On the Notices tab, open ✏️ Post to Notices. Pick Announcement or Server news, add a title and message, and how long it stays.',
      'Members with announcement alerts on get a notification. You can remove your own posts.']],
    ['⚔️ Duel and KvK', [
      'On the Alliance tab, leaders can set this week’s and next week’s duel opponent and “no KvK”. Everyone sees it on Today, Events and Alliance.']],
    ['Extra jobs', [
      '**Recruiter:** also gets the 🔑 Logins tab: add logins, answer login requests, copy login DMs, reset PINs and remove members who leave.',
      '**Guide:** can add, edit and remove guides in 📘 Guides (pictures and text, linked to events).']]
  ]],
  r5: ['👑', '{r5} guide', 'Running {app}: settings, people and approvals', [
    ['Your first day', [
      '**1.** Leaders → ⚙️ Settings: check the app name, alliance name and tag, pick colours, add a logo, set the caravan time and add your events (📅 Events). Save.',
      '**2.** Leaders → 🧭 Roles → Edit roles and people: rename the roles to fit {al}, change their jobs, tick who holds each one, and pick your Council.',
      '**3.** 🔑 Logins: make your leaders Leaders, and copy each person’s login DM to send in game. New members on the tracker get a login every day by themselves.',
      '**4.** Post a welcome on Notices (✏️ Post to Notices, tick Urgent if everyone should get a ping).',
      '**5.** Read the leader guide too: you have every leader tool as well.']],
    ['⚙️ Settings', [
      '**Names:** the app name, alliance name, tag, the line under the app name, what to call the R5 (R5, Leader, Queen…), the name to sign posts with, and what to call members in caravan posts.',
      '**Look:** 8 colour themes, a highlight colour and your logo. Changes show for everyone the next time they open the app.',
      '**Rank names:** give R1 to R5 your own names. Members see them on their account and in the roster.',
      '**Words:** a welcome message on the login screen, the alliance rules (Alliance tab), the login DM text and your Discord link.',
      '**Caravan:** when the coachman is picked.',
      '**📅 Events:** {al}’s own timetable, in server time. Each event repeats every week on the days you tick, every 2nd day (like Cheese Thief), or runs on one day. Leave the time empty for an all-day event. Events show on Today and Events, in the checklist and leaders’ jobs, and members with event pings get one 10 minutes before. Name an event “Cheese Thief…” to turn on Cheese Thief picks that day. It starts empty: nothing is copied from Blue’s alliances.',
      '**Features:** untick anything {al} doesn’t use (caravan, Elixir, Cheese Thief picks, checklist, minister timing, timers, guides, Battle Builder, tech, stats, who needs help). It disappears for everyone.',
      '**Tip link:** optional, off unless you turn it on.']],
    ['👥 People and logins', [
      '**Add a login:** 🔑 Logins → Add a login. Type their in-game name exactly. You get a username and PIN with the DM ready to copy.',
      '**Login requests:** people can ask for a login from the login screen (once each). You and the Recruiter get a notification; tap Make their login or Decline. If they already have a login, it shows that one again to copy. The copied DM reminds them to change their PIN under 👤 Me. Declined someone by mistake? Add them yourself with Add a login.',
      '**Roles:** the drop-down on each login: Member, Leader or {r5}. Making someone {r5} gives them full control, the same as you (use it for a co-R5 or when you hand over). There always has to be at least one.',
      '**New PIN:** if someone forgets theirs. Their old PIN stops working and they’re logged out everywhere.',
      '**Remove:** for people who leave. They can’t log in any more. Restore brings back the same username and PIN.',
      'The Recruiter can do all of this for members (not leaders).']],
    ['🧭 Roles and Council', [
      'Edit role names and jobs (one per line), add or delete roles, and tick who holds each. Jobs feed the leaders’ daily duty board.',
      'Keep a role called **Recruiter** (it unlocks 🔑 Logins) and one called **Guide** (it unlocks adding guides).',
      '**Council:** R3s you pick. They get leader access.',
      'Leaders can suggest changes. They show at the top of 🧭 Roles for you to approve or decline.']],
    ['✅ Approvals and your inbox', [
      '**📮 Mailbox:** you see everything members send: ideas, help, rank requests, guides and every Safe House report, including ones about leaders. Reply, set a status, or copy it as a prompt for any AI helper.',
      '**Role suggestions** from leaders: approve or decline in 🧭 Roles.',
      '**Guides:** you get a ping when someone adds one, and you can edit or remove any guide.',
      '**Duty history:** Leaders → ✅ Today → History shows who did which job for the last 90 days.']],
    ['📣 Posting', [
      'Your posts show with 👑 and your title. Tick **Urgent** to put it first and ping everyone with urgent alerts on (only you can).']],
    ['🌟 Wishlist (what needs Blue)', [
      'Settings, Roles, Logins and posts are all yours and never need Blue.',
      'For anything else (a new feature, a new page, a different layout, a fix, a new stat), send a wish from Leaders → 🌟 Wishlist. Blue reads every one, sets a status (Seen, Planned, Being built, Done, Not possible) and replies. You get a notification.',
      'Wishes you haven’t had an answer to can be taken back.']],
    ['🔄 What updates by itself', [
      'Every day just before reset: members’ might, squads, activity and tips from the tracker, new members’ logins, the caravan player list, and the event reminders.',
      'Everything leaders change (caravan, Elixir, tech, posts, roles, settings) shows straight away.']],
    ['🔒 Keeping it safe', [
      'Never post PINs in group chats. Send each person their own login DM.',
      'Only make people {r5} that you trust with everything: they can change settings, logins and roles.',
      'If a leader steps down, change them back to Member on 🔑 Logins.']]
  ]]
};
const ugTxt = s => esc(tutTxt(s).replace(/\{tag\}/g, BR.tag || '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function appGuidesCard() {
  const can = k => k === 'player' || (k === 'leader' && (isLead() || S.role === 'maker')) || (k === 'r5' && (isKing() || S.role === 'maker'));
  const keys = Object.keys(UG).filter(can);
  if (ugSel && !can(ugSel)) ugSel = '';
  const chips = keys.map(k => `<button class="chip gbtn${ugSel === k ? ' on' : ''}" data-ug="${k}">${UG[k][0]} ${esc(tutTxt(UG[k][1]))}</button>`).join('');
  const g = ugSel && UG[ugSel];
  return `<section class="card"><h2>📖 How to use ${esc(BRAND)}</h2><div class="chips">${chips}</div>${g ? '' : '<p class="small muted" style="margin:8px 0 0">Tap a guide to open it.</p>'}</section>`
    + (g ? `<section class="card ug"><h2>${g[0]} ${esc(tutTxt(g[1]))} <small>${esc(tutTxt(g[2]))}</small></h2>${g[3].map(([h, items], i) => `<details class="ugs"${i === 0 ? ' open' : ''}><summary><b>${ugTxt(h)}</b></summary><ul class="plain">${items.map(x => `<li>${ugTxt(x)}</li>`).join('')}</ul></details>`).join('')}<button class="btn alt sm" data-ug="" style="margin-top:10px">Close the guide</button></section>` : '');
}

// ---------- events ----------
function onClickU(b) {
  const d = b.dataset;
  if ('gosettings' in d) { tab = 'lead'; lsub = 'settings'; stD = null; render(); scrollTo(0, 0); return true; }
  if ('joinopen' in d) { jf.open = true; jf.msg = ''; render(); setTimeout(() => { const n = $('#jnn'); if (n) n.focus(); }, 30); return true; }
  if ('gtab' in d) { gTab = d.gtab === 'ext' ? 'ext' : 'ours'; render(); scrollTo(0, 0); return true; }
  if ('xgtretry' in d) { xgtErr = ''; xgtLoad(); render(); return true; }
  if ('ug' in d) { ugSel = d.ug; render(); if (ugSel) setTimeout(() => { const n = document.querySelector('.ug'); if (n) n.scrollIntoView({ behavior: 'smooth' }); }, 30); return true; }
  if (!S) return false;
  if (d.lsub === 'settings') { stD = null; return false; }
  if ('lgreload' in d) { LG = null; JN = null; lgMsg = ''; render(); return true; }
  if (d.lgdrop) { const u = d.lgdrop; if (rpArm !== 'd:' + u) { rpArm = 'd:' + u; render(); return true; } rpArm = ''; act(async () => { await api('droplogin', { u }); const x = LG.find(y => y.u === u); if (x) { x.on = false; x.gone = today(); } lgMsg = '✓ Removed. They can’t log in now.'; }, m => { lgMsg = m; }); return true; }
  if (d.lgback) { act(async () => { await api('undrop', { u: d.lgback }); const x = LG.find(y => y.u === d.lgback); if (x) { x.on = true; x.gone = null; } lgMsg = '✓ Restored with the same username and PIN.'; }, m => { lgMsg = m; }); return true; }
  if (d.jnok) { const j = (JN || []).find(x => x.id === +d.jnok); if (!j) return true; act(async () => { const r = await api('addlogin', { name: j.name, join: j.id }); lgNew = { ...r, join: true }; JN = JN.filter(x => x.id !== j.id); LG = null; lgMsg = ''; }, m => { lgMsg = m; }); return true; }
  if (d.jnno) { const id = +d.jnno; if (rpArm !== 'j:' + id) { rpArm = 'j:' + id; render(); return true; } rpArm = ''; act(async () => { await api('joinno', { id }); JN = JN.filter(x => x.id !== id); }, m => { lgMsg = m; }); return true; }
  if (d.copy && d.copy.startsWith('lgn:') && lgNew) { copyText(lgDm(), d.copy); return true; }
  if (d.sttheme) { stD.theme = d.sttheme; render(); return true; }
  if ('staccx' in d) { stD.accent = ''; render(); return true; }
  if ('stlogox' in d) { stD.logo = ''; render(); return true; }
  if ('evnew' in d) { evF = evNew(); evI = -1; render(); return true; }
  if (d.evedit) { const x = (stD.ev || [])[+d.evedit]; if (!x) return true; evI = +d.evedit; evF = { ...evNew(), ...x, days: [...(x.days || [])], from: x.from || today() }; render(); setTimeout(() => { const n = document.querySelector('.evf'); if (n) n.scrollIntoView({ block: 'center' }); }, 30); return true; }
  if (d.evdel) { const i = +d.evdel; if (rpArm !== 'ev:' + i) { rpArm = 'ev:' + i; render(); return true; } rpArm = ''; stD.ev = (stD.ev || []).filter((_, j) => j !== i); evF = null; evI = -1; render(); return true; }
  if ('evx' in d) { evF = null; evI = -1; render(); return true; }
  if ('evok' in d) { const f = evF; if (!f) return true; f.n = f.n.trim(); f.msg = '';
    if (!f.n) f.msg = 'Give the event a name.'; else if (f.rep === 'wk' && !f.days.length) f.msg = 'Tick the days it runs.'; else if (f.rep !== 'wk' && !/^\d{4}-\d\d-\d\d$/.test(f.from || '')) f.msg = 'Pick a date.'; else if ((stD.ev || []).length >= 40 && evI < 0) f.msg = 'That’s the most events the app holds (40).';
    if (f.msg) { render(); return true; }
    const x = { id: evI >= 0 && stD.ev[evI].id ? stD.ev[evI].id : 'e' + Date.now().toString(36), e: f.e.trim(), n: f.n, t: f.t || '', rep: f.rep, days: f.rep === 'wk' ? [...f.days].sort() : [], from: f.rep === 'wk' ? '' : f.from, note: f.note.trim() };
    stD.ev = [...(stD.ev || [])]; if (evI >= 0) stD.ev[evI] = x; else stD.ev.push(x); evF = null; evI = -1; stMsg = 'Not saved yet: tap Save settings.'; render(); return true; }
  if ('stundo' in d) { stStart(); render(); return true; }
  if ('stsave' in d) { act(async () => { const r = await api('setlook', { v: stD, rev: BR_REV }); applyLook(r.look, r.rev); stD = null; stStart(); stMsg = '✓ Saved. Everyone sees it the next time they open the app.'; }, m => { stMsg = m; if (/someone else/i.test(m)) { loadLook(); stD = null; } }); return true; }
  if (d.wdel) { const id = +d.wdel; if (rpArm !== 'w:' + id) { rpArm = 'w:' + id; render(); return true; } rpArm = ''; act(async () => { await api('wishdel', { id }); WSH = WSH.filter(x => x.id !== id); }, m => { wMsg = m; }); return true; }
  if (d.wst) { const [id, st] = d.wst.split('|'); act(async () => { await api('wishreply', { id: +id, status: st }); const w = WSH.find(x => x.id === +id); if (w) w.status = st; }, m => { wMsg = m; }); return true; }
  if (d.wopen) { wOpen = wOpen === d.wopen ? '' : d.wopen; render(); return true; }
  if ('opsave' in d) { act(async () => { const cur = oppDoc(), W = { ...(cur.v.weeks || {}) }, keep = add(wk(today()), -21);
    for (const [w, x] of Object.entries(opD)) W[w] = { s: String(x.s || '').replace(/\D/g, '').slice(0, 4), noKvk: !!x.noKvk, canyonOff: !!x.canyonOff, hunt: !!x.hunt };
    Object.keys(W).forEach(w => { if (w < keep) delete W[w]; });
    const r = await api('put', { k: 'opp', v: { weeks: W }, rev: cur.rev }); const f = F(); f.docs = f.docs || {}; f.docs.opp = { v: { weeks: W }, rev: r.rev }; applyOpp({ weeks: W }); opD = null; opMsg = '✓ Saved for everyone.'; }, m => { opMsg = m; if (/someone else/i.test(m)) { opD = null; refresh2(true); } }); return true; }
  return false;
}
function onInputU(e) {
  const t = e.target, d = t.dataset;
  if (d.jf) { jf[d.jf] = t.value; return true; }
  if (!S) return false;
  if (d.lgrole || 'stlogo' in d) return true; // handled on 'change' below
  if (evF && d.ef) { evF[d.ef] = t.value; if (d.ef === 'rep') render(); return true; }
  if (evF && d.efday) { const n = +d.efday; evF.days = t.checked ? [...new Set([...evF.days, n])] : evF.days.filter(x => x !== n); return true; }
  if (stD && d.st) { stD[d.st] = t.value; return true; }
  if (stD && d.strank) { stD.ranks = { ...(stD.ranks || {}), [d.strank]: t.value }; return true; }
  if (stD && d.stfeat) { stD.feat = { ...(stD.feat || {}), [d.stfeat]: t.checked }; return true; }
  if (stD && 'stblue' in d) { stD.blueGuides = t.checked; return true; }
  if (stD && d.sttip) { stD.tip = { ...stD.tip, [d.sttip]: t.type === 'checkbox' ? t.checked : t.value }; return true; }
  if (stD && 'stacc' in d) { stD.accent = t.value; return true; }
  if (d.wf) { wf[d.wf] = t.value; return true; }
  if (d.op) { const [w, k] = d.op.split('|'); opD[w] = { ...(opD[w] || {}), [k]: t.type === 'checkbox' ? t.checked : t.value }; return true; }
  return false;
}
function onSubmitU(e) {
  const f = e.target;
  if (f.id === 'jnf') { e.preventDefault(); jf.msg = ''; act(async () => { if (!jf.name.trim()) throw new Error('Type your in-game name.'); await api('join', { name: jf.name, note: jf.note }); jfMark(); jf = { open: false, name: '', note: '', msg: `✓ Sent. The ${BR.r5 || 'R5'} or the Recruiter will DM you in game.` }; }, m => { jf.msg = m; if (/already asked/.test(m)) { jfMark(); jf.open = false; } }); return true; }
  if (!S) return false;
  if (f.id === 'lgaf') { e.preventDefault(); const name = $('#lgan').value.trim(), role = $('#lgar') ? $('#lgar').value : 'member'; lgMsg = ''; act(async () => { if (!name) throw new Error('Type their in-game name.'); lgNew = await api('addlogin', { name, role }); LG = null; }, m => { lgMsg = m; }); return true; }
  if (f.id === 'wsf') { e.preventDefault(); wMsg = ''; act(async () => { if (!wf.title.trim()) throw new Error('Give your wish a short title.'); await api('wish', wf); wf = { area: wf.area, title: '', body: '' }; wMsg = '✓ Sent to Blue. Her answer shows here.'; WSH = null; }, m => { wMsg = m; }); return true; }
  if (f.classList.contains('wrf')) { e.preventDefault(); const id = +f.dataset.wid, t = f.querySelector('textarea').value; act(async () => { await api('wishreply', { id, reply: t }); const w = WSH.find(x => x.id === id); if (w) { w.reply = t; if (w.status === 'new') w.status = 'seen'; } wOpen = ''; }, m => { wMsg = m; }); return true; }
  return false;
}
// a role drop-down and the logo picker act once, on 'change'
document.addEventListener('change', e => {
  const t = e.target, d = (t && t.dataset) || {};
  if (!S) return;
  if (d.lgrole) { const u = d.lgrole, role = t.value; act(async () => { await api('setrole', { u, role }); const x = LG.find(y => y.u === u); if (x) x.role = role; lgMsg = `✓ ${x ? x.n : u} is now ${role === 'king' ? (BR.r5 || 'R5') : role === 'leader' ? 'a leader' : 'a member'}. They see it the next time the app refreshes.`; }, m => { lgMsg = m; LG = null; }); }
  else if (stD && 'stlogo' in d && t.files && t.files[0]) { const f = t.files[0]; t.value = ''; stBusy = true; render(); act(async () => { await stLogo(f); stBusy = false; stMsg = 'Logo ready. Tap Save settings to use it.'; }, m => { stBusy = false; stMsg = m; }); }
});

// ---------- 🌐 External guides (Blue, 21 Dec: "add a tab that says external guides ... the best ones you've seen ... keep it updated") ----------
// The list is shared with Blue's HQ: /mnt/project-files/guides/external-guides.json, copied to site/xguides.json at each refresh.
// {updated, groups: [{id, e, n, items: [{t, by, k: video|web|sheet|doc|discord, url | find, why, ev?}]}]}
let gTab = 'ours', XGT = null, xgtBusy = false, xgtErr = '';
const XK = { video: '▶️', web: '🌐', sheet: '📊', doc: '📄', discord: '💬' };
function xgtLoad() {
  if (XGT || xgtBusy) return; xgtBusy = true;
  fetch('xguides.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(j => { XGT = j; xgtErr = ''; })
    .catch(() => { xgtErr = 'Couldn’t load the list. Check your connection and try again.'; }).finally(() => { xgtBusy = false; if (tab === 'guides') render(); });
}
function guideTabs() {
  if (!feat('xguides')) { gTab = 'ours'; return ''; }
  return `<div class="chips gtabs" role="tablist">${[['ours', '📘 Guides'], ['ext', '🌐 External guides']].map(([k, l]) => `<button class="chip gbtn${gTab === k ? ' on' : ''}" role="tab" aria-selected="${gTab === k}" data-gtab="${k}">${l}</button>`).join('')}</div>`;
}
function extGuidesView() {
  if (!XGT) { xgtLoad(); return `<section class="card"><p class="muted">${xgtErr ? esc(xgtErr) + ' <button class="lk" data-xgtretry>Try again</button>' : 'Loading the guides…'}</p></section>`; }
  const ok = u => /^https:\/\//.test(String(u || ''));
  const item = x => `<li class="xg"><span class="xk" aria-hidden="true">${XK[x.k] || '📎'}</span><div><b translate="no">${ok(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)}</a>` : esc(x.t)}</b> <span class="muted small">by <span translate="no">${esc(x.by || '')}</span></span>
<p class="small" style="margin:2px 0 0">${esc(x.why || '')}</p>${!ok(x.url) && x.find ? `<p class="small muted" style="margin:2px 0 0">In the game’s Discord, open #player-guide and search “${esc(x.find)}”.</p>` : ''}</div></li>`;
  const all = (XGT.groups || []).flatMap(g => g.items || []);
  const c = ctx(today()), names = c.ev.tags.map(t => t.n).concat(c.ev.rows.map(r => r.n));
  const now = all.filter(x => (x.ev || []).some(e => names.some(n => n.startsWith(e))));
  const upd = XGT.updated ? `Updated ${fd(XGT.updated)}.` : '';
  return `<section class="card"><h2>🌐 External guides <small>${all.length} picks</small></h2><p class="small muted" style="margin:0">The best guides by other players, picked from hundreds on YouTube, the game’s Discord and community sites. ${upd} Links open outside the app.</p></section>
${now.length ? `<section class="card"><h2>On today</h2><ul class="xgl">${now.map(item).join('')}</ul></section>` : ''}
${(XGT.groups || []).map(g => `<section class="card"><details${now.length ? '' : ' open'}><summary class="xgs"><span>${esc(g.e || '')} ${esc(g.n || '')}</span> <small>${(g.items || []).length}</small></summary><ul class="xgl">${(g.items || []).map(item).join('')}</ul></details></section>`).join('')}`;
}
