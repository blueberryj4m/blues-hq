// ---------- Blue's HQ online: the GitHub site talks to the Supabase server (logins, notices, mailbox, picks, notifications, roles) ----------
// The public data.js (v2) is sealed. After login the server hands this member the keys for their own alliance, their own
// account and (leaders) the leader data. The Claude preview keeps the old PIN-locked data (v1) and works offline only.
const API = 'https://xclgbsqjrkzkzysrnsbs.supabase.co/functions/v1/api';
const ONLINE = !!(window.APPDATA && window.APPDATA.v === 2);
let TOK = '', FS = {}, fAt = 0, net = '', LG = null, lgBusy = false, rpArm = '', mbMsg = '', pcMsg = '', ibOpen = '', rlEdit = null, rlMsg = '', sgOpen = '', pushMsg = '', acMsg = '', cq = '';
let mb = { kind: 'idea', subject: '', body: '', lead: false }, pc = { kind: '', title: '', body: '', days: '3', urgent: false, all: false };
const F = () => FS[SET.srv] || null;

async function api(op, body = {}) {
  let r;
  try { r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, tok: TOK || undefined, srv: SET.srv, ...body }) }); }
  catch { net = 'off'; throw new Error('No connection right now. Check your internet and try again.'); }
  net = '';
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && op !== 'login') { sessionEnded(); throw new Error('Your login has ended. Log in again.'); }
  if (!r.ok) throw new Error(j.err || 'Something went wrong. Try again in a minute.');
  return j;
}
function sessionEnded() { TOK = ''; S = null; DEV.tok = null; DEV.c2 = null; saveDev(); try { sessionStorage.removeItem('bhq.tok'); } catch {} lerr = 'Your login has ended on this device. Log in again.'; }

// open the sealed boxes with the keys the server gave us
async function unlock2(me, k) {
  const s = { u: me.u, n: me.n, role: me.role, srvs: me.srvs, jobs: me.jobs || {}, council: me.council || [], prefs: me.prefs || {}, own: me.own, me: {}, AL: {}, LD: {}, KG: null, built: 0 };
  if (k && k.built === APP.built) {
    const id = hex(await sha('lasylum-app|id|' + me.u)).slice(0, 24);
    if (APP.me[id]) try { s.me = (await openBox(ub64(k.mk), APP.me[id])).me || {}; } catch {}
    for (const [sv, x] of Object.entries(k.ak || {})) if (APP.al[sv]) try { s.AL[sv] = await openBox(ub64(x), APP.al[sv]); } catch {}
    for (const [sv, x] of Object.entries(k.lk || {})) if (APP.ld[sv]) try { s.LD[sv] = await openBox(ub64(x), APP.ld[sv]); } catch {}
    s.built = k.built;
  }
  return s;
}
// Caravan and Elixir come live from the leaders' saved record (so a leader's change shows straight away); last copy kept for offline
let LIVE = (() => { try { return JSON.parse(localStorage.getItem('bhq.live') || '{}') || {}; } catch { return {}; } })();
function applyLive(srv) {
  const L = LIVE[srv]; if (!S || !L || L.u !== S.u) return;
  if (L.al && S.AL[srv]) Object.assign(S.AL[srv], L.al);
  if (L.me && S.me[srv]) Object.assign(S.me[srv], L.me);
  if (L.lead && S.LD[srv]) Object.assign(S.LD[srv], L.lead);
}
async function loadLive(srv) {
  try {
    const r = await api('live', { srv });
    if (!S || r.none) return;
    LIVE[srv] = { u: S.u, al: r.al, me: r.me, lead: r.lead, rev: r.rev };
    try { localStorage.setItem('bhq.live', JSON.stringify(LIVE)); } catch {}
    applyLive(srv); render();
  } catch {}
}
const slimFeed = b => ({ srv: b.srv, week: b.week, posts: b.posts, sent: b.sent, myPicks: b.myPicks, picks: b.picks, inbox: b.inbox, docs: b.docs, duty: b.duty, sugg: b.sugg, rem: b.rem, codes: b.codes, auto: b.auto, dcsent: b.dcsent, dcplan: b.dcplan });
async function applyBoot(b) {
  FS[b.srv] = slimFeed(b); fAt = Date.now();
  if (!S || S.u !== b.me.u || (b.keys && S.built !== b.keys.built)) { const keep = S && S.u === b.me.u ? null : 1; S = await unlock2(b.me, b.keys); startSession(S); if (keep) tab = 'notices'; }
  else Object.assign(S, { role: b.me.role, srvs: b.me.srvs, jobs: b.me.jobs || {}, council: b.me.council || [], prefs: b.me.prefs || {}, own: b.me.own });
  if (DEV.tok) { DEV.c2 = { me: b.me, keys: b.keys || (DEV.c2 && DEV.c2.keys), feed: { [b.srv]: FS[b.srv] } }; saveDev(); }
  for (const sv of S.srvs) applyLive(sv);
  loadLive(b.srv);
}
async function doLogin2(u, pin, keep) {
  busy = true; lerr = ''; render();
  try {
    const r = await api('login', { u: uname(u), pin: String(pin).trim(), dev: (IOS ? 'iPhone/iPad' : navigator.platform || 'browser').slice(0, 40) });
    TOK = r.tok; DEV.tok = keep ? r.tok : null; DEV.keep = null; saveDev();
    try { sessionStorage.setItem('bhq.tok', r.tok); } catch {}
    S = null; await applyBoot(await api('boot', { built: APP.built })); tab = 'notices';
  } catch (e) { lerr = e.message; }
  finally { busy = false; render(); pageTo(0); }
}
async function refresh2(force) {
  if (!ONLINE || !TOK || (!force && Date.now() - fAt < 60e3)) return;
  fAt = Date.now();
  try { await applyBoot(await api('boot', { built: APP.built })); } catch {}
  render();
}
async function start2() {
  TOK = DEV.tok || (() => { try { return sessionStorage.getItem('bhq.tok') || ''; } catch { return ''; } })();
  if (!TOK) return;
  const c = DEV.c2;
  if (c && c.me) { S = await unlock2(c.me, c.keys); FS = c.feed || {}; startSession(S); for (const sv of S.srvs) applyLive(sv); render(); }
  try { await applyBoot(await api('boot', { built: APP.built })); } catch {}
  render();
}
function logout2() { LIVE = {}; try { localStorage.removeItem('bhq.live'); localStorage.removeItem('bhq.bb.v1'); } catch {} const t = TOK; if (t) api('logout').catch(() => {}); TOK = ''; S = null; DEV.tok = null; DEV.c2 = null; FS = {}; LG = null; saveDev(); try { sessionStorage.removeItem('bhq.tok'); } catch {} tab = 'notices'; render(); }

// ---------- roles (Blue's own, from the roles doc; in-game titles are ignored) ----------
const RID = n => n.toLowerCase().replace(/[^a-z]/g, '');
const DEF_DEFS = Object.keys(ROLE_INFO).filter(k => k !== 'Council').map(k => ({ id: RID(k), name: k, duties: ROLE_INFO[k] }));
function rolesDoc(srv = SET.srv) {
  const d = FS[srv] && FS[srv].docs && FS[srv].docs.roles, v = (d && d.v) || {};
  return { defs: v.defs && v.defs.length ? v.defs : DEF_DEFS, who: v.who || {}, council: v.council || [], names: v.names || {}, rev: d ? d.rev : undefined, saved: !!d };
}
const roleE = name => ROLE_E[name] || '🛡️';
function myJobs(srv = SET.srv) { if (!S) return []; const R = rolesDoc(srv), ids = (S.jobs && S.jobs[srv]) || []; return R.defs.filter(d => ids.includes(d.id)); }
const isCouncil = (srv = SET.srv) => !!(S && S.council && S.council.includes(srv));
function title2(m) {
  if (!S) return '';
  if (S.role === 'king') return 'King · R5';
  const j = myJobs().map(d => d.name), r = m ? rankOf(m.rank) : '';
  if (j.length) return `${j.join(' & ')}${r ? ' · ' + r : ''}`;
  if (isCouncil()) return `Council${r ? ' · ' + r : ''}`;
  return r;
}
const canLogins = () => !!S && (ONLINE ? (S.role === 'king' || ((S.jobs && S.jobs[SET.srv]) || []).includes('recruiter')) : !!S.KG);
const canRogue = () => !!S && SET.srv === '376' && (isLead() || ((S.jobs && S.jobs['376']) || []).includes('rogue'));
const canPost = () => !!S && (isLead() || canRogue());
function rolesCard2() {
  const R = rolesDoc(), a = myAl(), nm = u => R.names[u] || u;
  const r5 = a && a.leaders ? a.leaders.filter(x => x[1] === 'R5').map(x => x[0]) : [];
  const named = new Set(Object.values(R.who).flat().map(nm).concat(R.council.map(nm)));
  const r4 = a && a.leaders ? a.leaders.filter(x => x[1] === 'R4' && !named.has(x[0])).map(x => x[0]) : [];
  const row = (e, label, names, duties, note, id) => `<details class="role"><summary><span class="re">${e}</span><b>${esc(label)}</b><span class="rn">${names.length ? names.map(esc).join(', ') : '<i class="muted">not picked yet</i>'}</span></summary>${duties ? `<ul class="plain small">${duties.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="small muted" style="margin:6px 0 0">${note}</p>`}${id ? autoHtml(id) + powersHtml(id, 'they') : ''}</details>`;
  return `<section class="card"><h2>🧭 Who does what</h2>${r5.length ? row('👑', 'Leader (R5)', r5, null, 'Runs the alliance.') : ''}${R.defs.map(d => row(roleE(d.name), d.name, (R.who[d.id] || []).map(nm), d.duties, '', d.id)).join('')}${r4.length ? row('🛡️', 'R4', r4, null, 'Leaders without a set role yet.') : ''}${row('🪶', 'Council', R.council.map(nm), ROLE_INFO.Council)}<p class="note">Tap a role to see what they look after. Ask them first for anything in their area.</p></section>`;
}
function myRoleCard2() {
  const j = myJobs(); if (!j.length && !isCouncil()) return '';
  const list = j.concat(isCouncil() ? [{ name: 'Council', duties: ROLE_INFO.Council }] : []);
  return list.map(d => `<section class="card you"><h2>${roleE(d.name)} Your role: ${esc(d.name)}</h2><ul class="plain">${d.duties.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${autoHtml(d.id)}${powersHtml(d.id, 'you')}</section>`).join('');
}

// ---------- Notices: posts from Blue, leaders, server news and ROGUE ----------
const ago = iso => { const m = Math.max(0, (now() - Date.parse(iso)) / 6e4); return m < 60 ? `${Math.round(m) || 1} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
function postHtml(p) {
  const rm = p.mine || (S && S.role === 'king') ? `<button class="lk" data-unpost="${p.id}">Remove</button>` : '';
  const head = p.kind === 'blue' ? 'from Blue' : p.kind === 'news' ? `📰 server news · ${esc(p.by)}` : p.kind === 'official' ? '🎮 official Last Asylum news' : p.kind === 'rogue' ? `💋 ROGUE · ${esc(p.by)}` : `📣 ${esc(p.by)} · leader`;
  const cls = p.urgent ? 'note-b urgent' : p.kind === 'blue' ? 'note-b' : p.kind === 'rogue' ? 'rogue' : p.kind === 'news' || p.kind === 'official' ? 'newsp' : 'leadp';
  return `<section class="card ${cls}"><div class="eyebrow">${p.urgent ? '<span>❗ Urgent</span> · ' : ''}<span>${head}</span> · <span>${ago(p.at)}</span></div>${p.title ? `<h2>${esc(p.title)}</h2>` : ''}<p style="margin:0;white-space:pre-line">${esc(p.body)}</p>${rm ? `<div class="pact">${rm}</div>` : ''}</section>`;
}
function postsTop() { const f = F(); if (!f) return ''; return rogueNew() + (f.posts || []).filter(p => p.urgent || p.kind === 'blue' || p.kind === 'leader').sort((a, b) => (b.urgent - a.urgent) || (a.at < b.at ? 1 : -1)).map(postHtml).join(''); }
function postsMore() {
  const f = F(); if (!f) return '';
  const official = officialNews(), news = (f.posts || []).filter(p => !p.urgent && p.kind === 'news'), rogue = SET.srv === '376' ? (f.posts || []).filter(p => !p.urgent && p.kind === 'rogue') : [];
  return official + (news.length ? `<h3 class="sh">📰 Server news</h3>${news.map(postHtml).join('')}` : '') + (rogue.length ? `<h3 class="sh rg" id="rogue">💋 ROGUE <small>by Booms</small></h3>${rogue.map(postHtml).join('')}` : '');
}
function composerCard() {
  if (!canPost()) return '';
  const king = S.role === 'king', lead = isLead();
  const kinds = [].concat(lead ? [[king ? 'blue' : 'leader', king ? '📣 From Blue' : '📣 Announcement'], ['news', '📰 Server news']] : [], canRogue() ? [['rogue', '💋 ROGUE']] : []);
  if (!kinds.some(k => k[0] === pc.kind)) pc.kind = kinds[0][0];
  return `<details class="card pc"${pc.open ? ' open' : ''}><summary data-pcopen><h2 style="display:inline">✏️ Post to Notices</h2></summary>
<form id="pcf" class="lform" style="margin-top:10px"><div class="seg" role="group">${kinds.map(([k, l]) => `<button type="button" class="${pc.kind === k ? 'on' : ''}" data-pck="${k}">${l}</button>`).join('')}</div>
<label>Title (optional)<input id="pct" data-pc="title" maxlength="120" value="${esc(pc.title)}"></label>
<label>Message<textarea id="pcb" data-pc="body" rows="4" maxlength="2000" required>${esc(pc.body)}</textarea></label>
<label>Show it for<select data-pc="days">${[['1', '1 day'], ['3', '3 days'], ['7', '1 week'], ['0', 'Until I remove it']].map(([v, l]) => `<option value="${v}"${pc.days === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
${king ? `<label class="kp"><input type="checkbox" data-pc="urgent"${pc.urgent ? ' checked' : ''}> ❗ Urgent (shows first, pings everyone with urgent alerts on, and uses @everyone on Discord)</label><label class="kp"><input type="checkbox" data-pc="all"${pc.all ? ' checked' : ''}> Both alliances</label>` : ''}
${pcMsg ? `<p class="${/^✓/.test(pcMsg) ? 'okm' : 'err'}">${esc(pcMsg)}</p>` : ''}<button class="btn" type="submit">Post</button></form>
<p class="note">Members with announcement alerts on get a notification. ${king ? 'Your posts show as “from Blue”.' : 'Your posts show with your name.'}</p></details>`;
}

// ---------- main squad pick (Me tab): saved on the server (prefs.main) and on this phone ----------
function mainPicks() { let l = {}; try { l = JSON.parse(localStorage.getItem('bhq.main') || '{}') || {}; } catch { /* none */ } return { ...l, ...((typeof S !== 'undefined' && S && S.prefs && S.prefs.main) || {}) }; }
const mainPick = srv => Number(mainPicks()[srv]) || 0;

// ---------- Cheese Thief picks (this week) ----------
function cheeseDays(c) { const w0 = wk(c.k), out = []; for (let i = 0; i < 7; i++) { const k = add(w0, i); if (k >= c.k && cheeseDay(c.cfg, k)) out.push(k); } return out; }
const CH = [['c1', '🧀 1st', 16], ['c2', '🧀 2nd', 22], ['both', 'Both'], ['no', 'Not this week']];
function cheeseCard(c) {
  if (typeof signupCard === 'function') { const r = optRows(c, true).filter(x => x.id === 'cheese'); return r.length ? signupCard(c, true, 'cheese') : ''; }
  const f = F(); if (!f || !cheeseDays(c).length) return '';
  const mine = (f.myPicks || {}).cheese || '', ks = cheeseDays(c);
  let lead = '';
  if (isLead() && f.picks) { const ps = f.picks.filter(p => p.event === 'cheese'), by = k => ps.filter(p => p.choice === k).map(p => p.who);
    lead = `<details class="small" style="margin-top:8px"><summary>Leaders: ${ps.length} answered · 1st ${by('c1').length + by('both').length} · 2nd ${by('c2').length + by('both').length}</summary>${CH.map(([k, l]) => by(k).length ? `<p style="margin:6px 0 0"><b>${l}</b>: ${by(k).map(esc).join(', ')}</p>` : '').join('')}</details>`; }
  return `<section class="card"><h2>🧀 Cheese Thief this week <small>${ks.map(k => DN[dow(k)]).join(', ')}</small></h2><p class="small" style="margin:0 0 8px">Which one will you join? 1st starts ${tx(ks[0], 16)}, 2nd ${tx(ks[0], 22)}. ${mine && mine !== 'no' ? 'You’ll get a ping 15 minutes before if Cheese Thief alerts are on.' : ''}</p>
<div class="seg wrap" role="group">${CH.map(([k, l]) => `<button class="${mine === k ? 'on' : ''}" aria-pressed="${mine === k}" data-pick="cheese|${k}">${l}</button>`).join('')}</div>${lead}</section>`;
}

// ---------- Mailbox (send box) ----------
const MB_K = { idea: ['💡', 'Idea or feedback', 'Tell Blue what you’d like added or changed in the app or the alliance.'], help: ['🙋', 'Ask for help', 'Your alliance’s leaders see this and can reply here.'], safehouse: ['🏠', 'Safe House', 'For a problem with another player. Leaders only see the topic, never your message. If it’s about a leader, tick the box and only Blue sees it.'], guide: ['📘', 'Send in a guide', 'Paste your guide or a link to it. Blue reviews it before it goes in.'],
  // Blue, 28 Dec: "have an option where people can ask for guides and another where people can submit tips and advice"
  greq: ['🙋', 'Ask for a guide', 'Tell Blue which guide you’d like and what you’re stuck on. Your alliance’s leaders can see it too.'], tip: ['💡', 'Tips and advice', 'Share a tip or some advice for everyone. Blue reads them all and the best ones go into the guides.'], rank: ['🎖️', 'Rank or leadership', 'Ask for a rank change, or say you’d like to help lead. Blue and your alliance’s Recruiter see this and can reply here.'] };
const ST = { new: 'Sent', seen: 'Read', working: 'Being sorted', done: 'Sorted ✓' };
function mailboxCard() {
  const f = F(), k = MB_K[mb.kind];
  const sent = ((f && f.sent) || []).slice(0, 8).map(x => `<div class="mbi"><div><b>${MB_K[x.kind] ? MB_K[x.kind][0] : '✉️'} ${esc(x.subject || MB_K[x.kind][1])}</b><span class="small muted"> · ${ago(x.created_at)}</span></div><span class="chip${x.status === 'done' ? ' okc' : ''}">${ST[x.status] || x.status}</span>${x.reply ? `<p class="rep"><b>${x.kind === 'help' || x.kind === 'rank' ? 'Reply' : 'Blue'}:</b> ${esc(x.reply)}</p>` : ''}</div>`).join('');
  return `<section class="card" id="mailbox"><h2>📮 Mailbox <small>to Blue and the leaders</small></h2>
<p class="small muted mbup" style="margin:0 0 8px">🛠️ Blue’s HQ is always being updated and changed. Your ideas help decide what comes next.</p>
<div class="seg wrap" role="group">${Object.entries(MB_K).map(([id, [e, l]]) => `<button class="${mb.kind === id ? 'on' : ''}" data-mbk="${id}">${e} ${l}</button>`).join('')}</div>
<p class="small muted" style="margin:8px 0">${k[2]}</p>
<form id="mbf" class="lform"><label>${mb.kind === 'safehouse' ? 'Topic (leaders can see this)' : 'Subject'}<input id="mbs" data-mb="subject" maxlength="140" value="${esc(mb.subject)}"></label>
<label>Message<textarea id="mbb" data-mb="body" rows="4" maxlength="4000" required>${esc(mb.body)}</textarea></label>
${mb.kind === 'safehouse' ? `<label class="kp"><input type="checkbox" data-mb="lead"${mb.lead ? ' checked' : ''}> It’s about a leader (only Blue will see it)</label>` : ''}
${mbMsg ? `<p class="${/^✓/.test(mbMsg) ? 'okm' : 'err'}" role="status">${esc(mbMsg)}</p>` : ''}<button class="btn" type="submit">Send</button></form>
${sent ? `<h3 class="sh">What you’ve sent</h3>${sent}` : ''}</section>`;
}

// ---------- notifications ----------
// Blue, 24 Dec: "for me personally, can u make it so i dont get the same notifications twice for my servers. maybe ppl who have two servers
// have a joint notifications option": anyone in two alliances gets 🔗 One notification for both alliances (on unless 'split' is saved).
const PUSH_T = [['urgent', '❗ Urgent notices from Blue'], ['news', '📣 New announcements'], ['duel', '⚔️ Alliance Duel (League) plan after reset'], ['caravan', '🐪 Your caravan day'], ['cheese', '🧀 Your Cheese Thief'], ['elixir', '🧪 Your Elixir Scramble game'], ['events', '📅 Every event, 10 min before'], ['reset', '🌅 30 min before reset'], ['blight', '👹 Shadow Blight Sundays: each blight as it shows up, and a reminder to collect'], ['dd', '✨ Double dip rounds: a ping as each one starts, every duel day']];
const PUSH_DEF = ['urgent', 'news', 'duel', 'caravan', 'cheese', 'elixir'];
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushTopics = () => (DEV.push && DEV.push.topics) || PUSH_DEF.concat(isLead() ? ['leader'] : [], S && S.role === 'king' ? ['inbox'] : []);
const ub64u = s => ub64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const QTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };
async function pushSub(topics, quiet) {
  if (!pushOK()) throw new Error('This browser can’t get notifications.');
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked. Allow them for Blue’s HQ in your phone’s settings, then try again.');
  const reg = await navigator.serviceWorker.ready, { key } = await api('vapid');
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub64u(key) });
  const q = quiet && quiet.f !== quiet.t ? { f: quiet.f, t: quiet.t, tz: QTZ() } : null;
  await api('sub', { sub: sub.toJSON(), topics, quiet: q });
  DEV.push = { on: 1, topics, ep: sub.endpoint, quiet: q ? { f: q.f, t: q.t } : null }; saveDev();
}
// once a session: take this phone's topics and quiet hours from the server, so one turned on for you there shows here (and Save keeps it)
let pushSynced = 0;
async function pushSync() { if (pushSynced || !DEV.push || !DEV.push.on || !DEV.push.ep) return; pushSynced = 1;
  try { const r = await api('subget', { endpoint: DEV.push.ep }); if (r && Array.isArray(r.topics)) { DEV.push.topics = r.topics; DEV.push.quiet = r.quiet ? { f: r.quiet.f, t: r.quiet.t } : null; saveDev(); if (tab === 'me') render(); } } catch (e) {} }
// Blue, 28 Dec: "have the option to have timers not be set within certain times (aka 9pm-9am do not disturb)": quiet hours for the double dip pings
const hrL = h => { try { return new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' }); } catch (e) { return h + ':00'; } };
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-qf]')) { const t = document.querySelector('[data-qt]'); if (t) t.disabled = +e.target.value < 0; } });
function quietRow() { const q = (DEV.push && DEV.push.quiet) || null, f = q ? q.f : -1, t = q ? q.t : -1;
  const opt = (sel, none) => (none ? `<option value="-1"${sel < 0 ? ' selected' : ''}>${none}</option>` : '') + Array.from({ length: 24 }, (_, h) => `<option value="${h}"${h === sel ? ' selected' : ''}>${esc(hrL(h))}</option>`).join('');
  return `<div class="qh" style="margin-top:8px"><div class="small"><b>🌙 <span>Quiet hours for double dip pings</span></b></div><div class="qhr"><label class="small"><span>From</span> <select data-qf>${opt(f, 'Off')}</select></label> <label class="small"><span>to</span> <select data-qt${f < 0 ? ' disabled' : ''}>${opt(t < 0 ? 9 : t)}</select></label></div><p class="note" style="margin:2px 0 0">No double dip pings between these times, in your phone’s time. Tap Save after you change them.</p></div>`; }
async function pushOff() { try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await api('unsub', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch {} DEV.push = { on: 0, topics: pushTopics() }; saveDev(); }
function notifCard() {
  const on = !!(DEV.push && DEV.push.on), ts = pushTopics(); if (on) setTimeout(pushSync, 0);
  const extra = [].concat(isLead() ? [['leader', '⭐ Leaders: help requests']] : [], S.role === 'king' ? [['inbox', '📮 New mail (only you)']] : []);
  let body;
  if (!ON_WEB) body = '<p class="small muted" style="margin:0">Notifications work in the Blue’s HQ app on your phone, not in this preview.</p>';
  else if (IOS && !STANDALONE) body = '<p class="small" style="margin:0">On iPhone and iPad, add Blue’s HQ to your Home Screen first (Safari: <b>Share</b>, then <b>Add to Home Screen</b>). Open it from there and turn notifications on here.</p>';
  else if (!pushOK()) body = '<p class="small muted" style="margin:0">This browser can’t get notifications. Try Chrome or Safari.</p>';
  else body = `<p class="small" style="margin:0 0 8px">${on ? 'On for this phone. Pick what you get:' : 'Get a ping for the things you pick:'}</p><div class="tg">${PUSH_T.concat(extra).map(([k, l]) => `<label class="kp"><input type="checkbox" data-pt="${k}"${ts.includes(k) ? ' checked' : ''}> ${l}</label>`).join('')}</div>
${quietRow()}${S.srvs.length > 1 ? `<label class="kp jt" style="margin-top:8px"><input type="checkbox" data-joint${ts.includes('split') ? '' : ' checked'}> 🔗 One notification for both alliances</label><p class="note" style="margin:2px 0 0">When both your alliances send the same thing at the same time, you get it once.</p>` : ''}
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${on ? '<button class="btn sm" data-push="save">Save</button><button class="btn alt sm" data-push="test">Send a test</button><button class="btn alt sm" data-push="off">Turn off</button>' : '<button class="btn sm" data-push="on">Turn on notifications</button>'}</div>`;
  return `<section class="card" id="notif"><h2>🔔 Notifications</h2>${body}${ON_WEB ? '<p class="small muted" style="margin:8px 0 0">Want a ping at an exact time? Tap ⏱️ next to any event in 📅 Events, or use ⏱️ My timers on 🏠 Today.</p>' : ''}${pushMsg ? `<p class="${/^✓/.test(pushMsg) ? 'okm' : 'err'}" style="margin-top:8px">${esc(pushMsg)}</p>` : ''}</section>`;
}

// ---------- account: avatar, username, PIN ----------
const AVS = [['blue', 'Blue'], ['cheer', 'Blue cheering'], ['rat', 'Sir Cheddar']];
const avatarOf = () => S && S.prefs && SPK[S.prefs.avatar] ? SPK[S.prefs.avatar][0] : '';
function accountCard() {
  const av = (S.prefs && S.prefs.avatar) || '';
  return `<section class="card" id="acct"><h2>🙂 Your account</h2>${langPicker()}${langAsk()}<div class="lbl">Your picture</div><div class="avs">${AVS.map(([k, l]) => `<button class="av${av === k ? ' on' : ''}" data-av="${k}" aria-pressed="${av === k}" aria-label="${l}"><img src="${SPK[k][0]}" alt="" width="52" height="52"></button>`).join('')}<button class="av none${av ? '' : ' on'}" data-av="" aria-pressed="${!av}">None</button></div>
<details style="margin-top:10px"><summary>Change your username</summary><form id="unf" class="lform" style="margin-top:8px"><label>New username<input id="un1" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="24" required></label><button class="btn sm" type="submit">Save username</button></form></details>
<details style="margin-top:6px"><summary>Change your PIN</summary><form id="pnf" class="lform" style="margin-top:8px"><label>Current PIN<input id="pn0" type="password" inputmode="numeric" autocomplete="current-password" maxlength="12" required></label><label>New PIN (6 to 12 numbers)<input id="pn1" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12" required></label><button class="btn sm" type="submit">Save PIN</button></form></details>
${acMsg ? `<p class="${/^✓/.test(acMsg) ? 'okm' : 'err'}" style="margin-top:8px">${esc(acMsg)}</p>` : ''}
<p class="note">Forgot your PIN? Ask Blue or the Recruiter for a new one.</p></section>`;
}

// ---------- Logins (Blue and the Recruiter) ----------
async function loadLG() { if (lgBusy) return; lgBusy = true; try { LG = (await api('logins')).logins; } catch (e) { msg = e.message; } lgBusy = false; render(); }
// same shape as the old list: [username, pin, name, "376+402", role, made, rank, ownPin, id]
const lgRows = () => (LG || []).map(x => [x.login || x.u, x.pin || '', x.n, x.srvs.join('+'), x.role, x.made, x.rank || '', !!x.own, x.u]);

// ---------- Leaders' Room: inbox and roles ----------
const IB_ST = [['seen', 'Read'], ['working', 'Working on it'], ['done', 'Sorted']];
function inboxView() {
  const f = F(), rows = (f && f.inbox) || [], king = S.role === 'king';
  if (!rows.length) return '<section class="card"><p class="muted small" style="margin:0">Nothing in the mailbox yet.</p></section>';
  return `<section class="card"><p class="small muted" style="margin:0">${king ? 'Everything members send. Safe House reports about leaders only ever show here for you.' : 'Help requests from your alliance. Safe House reports only show their topic, and Blue handles them.'}</p></section>` + rows.map(r => {
    const [e, l] = MB_K[r.kind] || ({ lang: ['🌐', 'Language request'], reward: ['🎁', 'Gift code rewards'] })[r.kind] || ['✉️', r.kind];
    if (!r.full) return `<section class="card ib"><div class="eyebrow">${e} ${l} · ${ago(r.at)}</div>${r.subject ? `<p style="margin:0"><b>${esc(r.subject)}</b></p>` : ''}<p class="small muted" style="margin:4px 0 0">${r.kind === 'safehouse' ? 'Private: only Blue reads these.' : 'For Blue.'} Status: ${ST[r.status] || r.status}</p></section>`;
    const open = ibOpen === String(r.id);
    return `<section class="card ib${r.status === 'new' ? ' nw' : ''}"><div class="eyebrow">${e} ${l}${r.aboutLeader ? ' · about a leader' : ''} · ${esc(r.who)}${r.srv ? ' · ' + SRV[r.srv].al : ''} · ${ago(r.at)}</div>${r.subject ? `<h2>${esc(r.subject)}</h2>` : ''}${r.kind === 'reward' && /^https:\/\/[a-z0-9]+\.supabase\.co\//.test(r.body) ? `<a href="${esc(r.body)}" target="_blank" rel="noopener"><img class="ibimg" src="${esc(r.body)}" alt="Rewards screenshot for ${esc(r.subject || '')}" loading="lazy"></a>` : `<p style="margin:0;white-space:pre-line">${esc(r.body)}</p>`}
${r.reply ? `<p class="rep"><b>Reply sent:</b> ${esc(r.reply)}</p>` : ''}
<div class="chips" style="margin-top:8px">${IB_ST.map(([k, lb]) => `<button class="chip gbtn${r.status === k ? ' on' : ''}" data-ibst="${r.id}|${k}">${lb}</button>`).join('')}<button class="chip gbtn" data-ibopen="${r.id}">${open ? 'Close' : 'Reply'}</button>${king && r.kind !== 'idea' ? `<button class="chip gbtn" data-ibai="${r.id}">${copied === 'ai:' + r.id ? 'Copied ✓' : '📋 Prompt for Claude'}</button>` : ''}</div>
${open ? `<form class="lform ibf" data-ibid="${r.id}" style="margin-top:8px"><textarea id="ibr${r.id}" rows="3" maxlength="2000" placeholder="Your reply (they get it in their Mailbox)">${esc(r.reply || '')}</textarea><button class="btn sm" type="submit">Send reply</button></form>` : ''}</section>`;
  }).join('');
}
const aiPrompt = r => `I lead an alliance in a mobile strategy game (Last Asylum: Plague). A member sent this through our alliance app's ${MB_K[r.kind][1]} box${r.aboutLeader ? ' (it is about one of my leaders)' : ''}. Help me sort it out kindly and fairly: what to check first, what to say to them (short, friendly, lowercase in-game style), and how to stop it happening again.\n\nTopic: ${r.subject || '(none)'}\nMessage: ${r.body}`;
function rolesView() {
  const king = S.role === 'king', R = rolesDoc(), f = F();
  if (king && rlEdit) return rolesEditor();
  const sg = ((f && f.sugg) || []).map(s => `<div class="mbi"><div><b>${esc(s.v.name || s.v.role)}</b>${s.v.del ? ' <span class="chip warn">remove</span>' : ''}<span class="small muted"> · ${esc(s.who)} · ${ago(s.created_at)}</span></div>${s.v.duties.length ? `<ul class="plain small">${s.v.duties.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${s.note ? `<p class="small" style="margin:4px 0 0">“${esc(s.note)}”</p>` : ''}${king ? `<div class="chips" style="margin-top:6px"><button class="chip gbtn" data-sgok="${s.id}">✓ Approve</button><button class="chip gbtn" data-sgno="${s.id}">Decline</button></div>` : '<p class="small muted" style="margin:4px 0 0">Waiting for Blue</p>'}</div>`).join('');
  const list = R.defs.map(d => { const o = sgOpen === d.id; return `<details class="role"${o ? ' open' : ''}><summary><span class="re">${roleE(d.name)}</span><b>${esc(d.name)}</b><span class="rn">${(R.who[d.id] || []).map(u => esc(R.names[u] || u)).join(', ') || '<i class="muted">not picked yet</i>'}</span></summary><ul class="plain small">${d.duties.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
${king ? '' : o ? `<form class="lform sgf" data-sgid="${d.id}" style="margin-top:6px"><label>Suggested jobs (one per line)<textarea id="sgd" rows="5">${esc(d.duties.join('\n'))}</textarea></label><label>Why (optional)<input id="sgn" maxlength="300"></label><button class="btn sm" type="submit">Send to Blue</button></form>` : `<button class="lk" data-sgopen="${d.id}">Suggest a change</button>`}</details>`; }).join('');
  return `<section class="card"><h2>🧭 Roles <small>${esc(SRV[SET.srv].al)}</small></h2>${list}${row2('🪶', 'Council', R.council.map(u => R.names[u] || u))}
${king ? `<button class="btn sm" data-rledit style="margin-top:10px">✏️ Edit roles and people</button>` : '<p class="note">Suggestions only change anything once Blue approves them.</p>'}${rlMsg ? `<p class="${/^✓/.test(rlMsg) ? 'okm' : 'err'}">${esc(rlMsg)}</p>` : ''}</section>${sg ? `<section class="card"><h2>✏️ Suggestions</h2>${sg}</section>` : ''}`;
}
// names go on their own line under the label (Blue, 22 Dec: "council text is funny": five names ran over the word Council)
const row2 = (e, label, names) => `<div class="role"><div class="rs"><span class="re">${e}</span><b>${esc(label)}</b></div><div class="rcn">${names.length ? names.map(esc).join(', ') : '<i class="muted">none yet</i>'}</div></div>`;
function rolesEditor() {
  if (!LG) { loadLG(); return '<section class="card"><p class="muted">Loading members…</p></section>'; }
  const E = rlEdit, srv = SET.srv, mem = LG.filter(x => x.srvs.includes(srv)), leads = mem.filter(x => x.role !== 'member');
  const q = uname(cq), pool = mem.filter(x => x.role === 'member' && (q ? uname(x.n).includes(q) : /R3/.test(x.rank || '') || E.council.includes(x.u)));
  const pick = (id, xs) => `<div class="pk">${xs.map(x => `<label class="kp"><input type="checkbox" data-rlwho="${id}|${x.u}"${(E.who[id] || []).includes(x.u) ? ' checked' : ''}> ${esc(x.n)}</label>`).join('') || '<span class="small muted">No leaders found.</span>'}</div>`;
  return `<section class="card"><h2>✏️ Edit roles <small>${esc(SRV[srv].al)} · only you</small></h2><p class="small muted" style="margin:0">Tick who holds each role. Edit the name and jobs (one per line). Anyone without a role shows as R4.</p></section>
${E.defs.map((d, i) => `<section class="card rle"><div class="rlh"><input class="rln" data-rlname="${i}" value="${esc(d.name)}" aria-label="Role name"><button class="lk" data-rldel="${i}">Delete</button></div>${pick(d.id, leads)}<label class="small">Jobs<textarea data-rlduty="${i}" rows="${Math.min(12, d.duties.length * 2 + 1)}">${esc(d.duties.join('\n'))}</textarea></label></section>`).join('')}
<section class="card"><button class="btn alt sm" data-rladd>+ Add a role</button></section>
<section class="card"><h2>🪶 Council <small>R3s you pick: they get leader access</small></h2><input type="search" class="srch" id="cq" data-cq placeholder="Search any member" value="${esc(cq)}"><div class="pk" style="margin-top:8px">${pool.map(x => `<label class="kp"><input type="checkbox" data-rlcouncil="${x.u}"${E.council.includes(x.u) ? ' checked' : ''}> ${esc(x.n)} <span class="small muted">${esc(x.rank || '')}</span></label>`).join('') || '<span class="small muted">No one matches.</span>'}</div></section>
${srv === '376' ? `<section class="card"><h2>💋 ROGUE writer <small>can post ROGUE in DEN</small></h2>${(() => { const ws = E.who.rogue || []; const qq = uname(cq), list = mem.filter(x => ws.includes(x.u) || (qq && uname(x.n).includes(qq))); return `<div class="pk">${list.map(x => `<label class="kp"><input type="checkbox" data-rlwho="rogue|${x.u}"${ws.includes(x.u) ? ' checked' : ''}> ${esc(x.n)}</label>`).join('') || '<span class="small muted">Search above to find Booms.</span>'}</div>`; })()}</section>` : ''}
<section class="card"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-rlsave>Save</button><button class="btn alt" data-rlcancel>Cancel</button></div>${rlMsg ? `<p class="${/^✓/.test(rlMsg) ? 'okm' : 'err'}">${esc(rlMsg)}</p>` : ''}</section>`;
}
function rlStart() { const R = rolesDoc(); rlEdit = JSON.parse(JSON.stringify({ defs: R.defs, who: R.who, council: R.council })); rlMsg = ''; cq = ''; }
async function rlSave(v0) {
  const v = v0 || rlEdit, names = {}, R = rolesDoc();
  Object.values(v.who).flat().concat(v.council).forEach(u => { const x = (LG || []).find(y => y.u === u); names[u] = x ? x.n : (R.names[u] || u); });
  v.defs = v.defs.map(d => ({ id: d.id, name: String(d.name).trim() || 'Role', duties: d.duties.map(s => String(s).trim()).filter(Boolean) }));
  Object.keys(v.who).forEach(id => { if (id !== 'rogue' && !v.defs.some(d => d.id === id)) delete v.who[id]; });
  const r = await api('put', { k: 'roles', v: { defs: v.defs, who: v.who, council: v.council, names }, rev: R.rev });
  const f = F(); f.docs = f.docs || {}; f.docs.roles = { v: { defs: v.defs, who: v.who, council: v.council, names }, rev: r.rev };
}
async function sgDecide(id, ok) {
  const f = F(), s = ((f && f.sugg) || []).find(x => x.id === id); if (!s) return;
  if (ok) { if (!LG) await loadLG(); const R = rolesDoc(), v = { defs: JSON.parse(JSON.stringify(R.defs)), who: R.who, council: R.council }, i = v.defs.findIndex(d => d.id === s.v.role);
    if (s.v.del) { if (i >= 0) v.defs.splice(i, 1); } else if (i >= 0) { if (s.v.name) v.defs[i].name = s.v.name; if (s.v.duties.length) v.defs[i].duties = s.v.duties; } else v.defs.push({ id: RID(s.v.name || 'role') + s.id, name: s.v.name || 'New role', duties: s.v.duties });
    await rlSave(v); }
  await api('decide', { id, ok, applied: true }); f.sugg = f.sugg.filter(x => x.id !== id);
}

// ---------- event handlers for the online parts (return true when handled) ----------
async function act(fn, setMsg) { try { await fn(); } catch (e) { setMsg(e.message); } render(); }
function onClick2(b) {
  const d = b.dataset;
  if (d.pick) { const [ev, ch] = d.pick.split('|'), f = F(); if (!f) return true; const prev = (f.myPicks || {})[ev]; const v = prev === ch ? '' : ch; f.myPicks = { ...(f.myPicks || {}), [ev]: v }; if (f.picks) { const me = S.n; f.picks = f.picks.filter(p => !(p.event === ev && p.who === me)); if (v) f.picks.push({ event: ev, who: me, choice: v }); } render(); api('pick', { event: ev, choice: v }).catch(e => { msg = e.message; render(); }); return true; }
  if (d.mbk) { mb.kind = d.mbk; mbMsg = ''; render(); return true; }
  if (d.pck) { pc.kind = d.pck; render(); return true; }
  if (d.unpost) { act(async () => { await api('unpost', { id: +d.unpost }); const f = F(); f.posts = f.posts.filter(p => p.id !== +d.unpost); }, m => { msg = m; }); return true; }
  if (d.push) { const v = d.push; pushMsg = ''; act(async () => {
    if (v === 'on' || v === 'save') { const jt = document.querySelector('[data-joint]'), ts = [...document.querySelectorAll('[data-pt]')].filter(x => x.checked).map(x => x.dataset.pt).concat(jt && !jt.checked ? ['split'] : []), qf = document.querySelector('[data-qf]'), qt = document.querySelector('[data-qt]'), f = qf ? +qf.value : -1; await pushSub(ts, f >= 0 && qt ? { f, t: +qt.value } : null); pushMsg = v === 'on' ? '✓ Notifications are on. Send yourself a test to check.' : '✓ Saved.'; }
    else if (v === 'test') { const r = await api('testpush'); pushMsg = r.sent ? '✓ Sent. It should pop up in a few seconds.' : 'Nothing was sent. Turn notifications off and on again.'; }
    else if (v === 'off') { await pushOff(); pushMsg = '✓ Turned off on this phone.'; } }, m => { pushMsg = m; }); return true; }
  if (d.mainsq) { const n = +d.mainsq, mp = { ...mainPicks(), [SET.srv]: n }; try { localStorage.setItem('bhq.main', JSON.stringify(mp)); } catch { /* full */ }
    if (S) S.prefs = { ...(S.prefs || {}), main: mp }; render();
    if (ONLINE && S) api('prefs', { prefs: { main: { [SET.srv]: n } } }).catch(() => {}); return true; }
  if ('av' in d) { const v = d.av; S.prefs = { ...(S.prefs || {}), avatar: v }; render(); api('prefs', { prefs: { avatar: v } }).catch(e => { acMsg = e.message; render(); }); return true; }
  if (d.askhelp) { tab = 'me'; mb = { kind: 'help', subject: 'Help with: ' + d.askhelp, body: '', lead: false }; mbMsg = ''; render(); setTimeout(() => { const n = $('#mailbox'); if (n) n.scrollIntoView({ behavior: 'smooth' }); const t = $('#mbb'); if (t) t.focus(); }, 50); return true; }
  if (d.reset) { const u = d.reset; if (rpArm !== u) { rpArm = u; render(); return true; } rpArm = ''; act(async () => { const r = await api('resetpin', { u }); const x = LG.find(y => y.u === u); if (x) { x.pin = r.pin; x.own = false; } }, m => { msg = m; }); return true; }
  if (d.ibst) { const [id, st] = d.ibst.split('|'); act(async () => { await api('reply', { id: +id, status: st }); const r = F().inbox.find(x => x.id === +id); if (r) r.status = st; }, m => { msg = m; }); return true; }
  if (d.ibopen) { ibOpen = ibOpen === d.ibopen ? '' : d.ibopen; render(); return true; }
  if (d.ibai) { const r = F().inbox.find(x => x.id === +d.ibai); if (r) copyText(aiPrompt(r), 'ai:' + r.id); return true; }
  if (d.sgopen) { sgOpen = d.sgopen; render(); return true; }
  if ('rledit' in d) { rlStart(); render(); return true; }
  if ('rlcancel' in d) { rlEdit = null; rlMsg = ''; render(); return true; }
  if ('rladd' in d) { rlEdit.defs.push({ id: 'r' + Date.now().toString(36), name: 'New role', duties: [] }); render(); return true; }
  if (d.rldel) { const i = +d.rldel; if (rpArm !== 'rl' + i) { rpArm = 'rl' + i; b.textContent = 'Tap again to delete'; return true; } rpArm = ''; const id = rlEdit.defs[i].id; rlEdit.defs.splice(i, 1); delete rlEdit.who[id]; render(); return true; }
  if ('rlsave' in d) { act(async () => { await rlSave(); rlEdit = null; rlMsg = '✓ Saved. Everyone sees the new roles straight away.'; }, m => { rlMsg = m; }); return true; }
  if (d.sgok || d.sgno) { act(async () => { await sgDecide(+(d.sgok || d.sgno), !!d.sgok); rlMsg = d.sgok ? '✓ Approved and saved.' : '✓ Declined.'; }, m => { rlMsg = m; }); return true; }
  if ('refresh' in d) { refresh2(true); return true; }
  return false;
}
function onInput2(e) {
  const t = e.target, d = t.dataset;
  if (d.mb) { mb[d.mb] = t.type === 'checkbox' ? t.checked : t.value; return true; }
  if (d.pc) { pc[d.pc] = t.type === 'checkbox' ? t.checked : t.value; return true; }
  if ('cq' in d) { cq = t.value; render(); return true; }
  if (rlEdit && d.rlname) { rlEdit.defs[+d.rlname].name = t.value; return true; }
  if (rlEdit && d.rlduty) { rlEdit.defs[+d.rlduty].duties = t.value.split('\n'); return true; }
  if (rlEdit && d.rlwho) { const [id, u] = d.rlwho.split('|'), l = rlEdit.who[id] = (rlEdit.who[id] || []).filter(x => x !== u); if (t.checked) l.push(u); return true; }
  if (rlEdit && d.rlcouncil) { const u = d.rlcouncil; rlEdit.council = rlEdit.council.filter(x => x !== u); if (t.checked) rlEdit.council.push(u); return true; }
  return false;
}
function onSubmit2(e) {
  const f = e.target;
  if (f.id === 'mbf') { e.preventDefault(); mbMsg = ''; act(async () => { if (!mb.body.trim()) throw new Error('Write a message first.'); await api('send', { kind: mb.kind, subject: mb.subject, body: mb.body, aboutLeader: mb.kind === 'safehouse' && mb.lead }); mb = { kind: mb.kind, subject: '', body: '', lead: false }; mbMsg = '✓ Sent. You’ll see the answer here.'; fAt = 0; await refresh2(true); }, m => { mbMsg = m; }); return true; }
  if (f.id === 'pcf') { e.preventDefault(); pcMsg = ''; act(async () => { if (!pc.body.trim()) throw new Error('Write a message first.'); const r = await api('post', { kind: pc.kind, title: pc.title, body: pc.body, days: +pc.days, urgent: pc.urgent, srv: pc.all ? 'all' : SET.srv }); pc = { kind: pc.kind, title: '', body: '', days: pc.days, urgent: false, all: false, open: true }; pcMsg = `✓ Posted.${r.sent ? ` ${r.sent} phone${r.sent > 1 ? 's' : ''} pinged.` : ''}`; await refresh2(true); }, m => { pcMsg = m; }); return true; }
  if (f.id === 'unf') { e.preventDefault(); acMsg = ''; const v = uname($('#un1').value); act(async () => { const r = await api('setname', { name: v }); acMsg = `✓ From now on you log in as “${r.login}”.`; DEV.lastU = r.login; saveDev(); }, m => { acMsg = m; }); return true; }
  if (f.id === 'pnf') { e.preventDefault(); acMsg = ''; const a = $('#pn0').value.trim(), b2 = $('#pn1').value.trim(); act(async () => { if (!/^\d{6,12}$/.test(b2)) throw new Error('Your new PIN needs 6 to 12 numbers.'); await api('setpin', { old: a, pin: b2 }); acMsg = '✓ PIN changed. Other devices have been logged out.'; }, m => { acMsg = m; }); return true; }
  if (f.classList.contains('ibf')) { e.preventDefault(); const id = +f.dataset.ibid, t = f.querySelector('textarea').value; act(async () => { await api('reply', { id, reply: t, status: 'done' }); const r = F().inbox.find(x => x.id === id); if (r) { r.reply = t; r.status = 'done'; } ibOpen = ''; }, m => { msg = m; }); return true; }
  if (f.classList.contains('sgf')) { e.preventDefault(); const id = f.dataset.sgid, d = rolesDoc().defs.find(x => x.id === id); act(async () => { await api('suggest', { role: id, name: d ? d.name : '', duties: $('#sgd').value.split('\n').map(s => s.trim()).filter(Boolean), note: $('#sgn').value }); sgOpen = ''; rlMsg = '✓ Sent to Blue.'; await refresh2(true); }, m => { rlMsg = m; }); return true; }
  return false;
}

// ---------- Leaders' tools: Caravan, Elixir and Optimizer (the old leadership pages, now run inside Blue's HQ) ----------
// lead-<srv>.html sits in a full-screen layer on top of the app (so the app's redraws never reload it). Its record is the
// Supabase doc 'lead' for that alliance; it asks for it and saves it through these helpers, with the doc's rev against clashes.
window.bhqLead = {
  canEdit: s => !!S && isLead() && (S.srvs || []).includes(s),
  doc: s => api('doc', { srv: s, k: 'lead' }),
  put: async (s, v, rev) => { try { return await api('put', { srv: s, k: 'lead', v, rev }); } catch (e) { if (/someone else/i.test(e.message)) e.conflict = true; throw e; } },
  // hq.html (Blue's old HQ page, Posts tab for leaders): its documents by path
  hq: (a, path, v) => api('hq', { srv: SET.srv, a, path, v }),
  who: () => S ? { u: S.u, king: S.role === 'king', srvs: S.srvs || [] } : null,
};
const LPART = { posts: '📣 Posts' }; // Caravan and Elixir are part of the Leaders tab now (p7.js)
let LOV = null;
function closeLead() { if (LOV) LOV.hidden = true; document.documentElement.classList.remove('leadopen'); if (ONLINE && S) loadLive(SET.srv); } // leaders' changes show in Blue's HQ straight away
function openLead(srv, part) {
  if (!LPART[part] || !SRV[srv]) return;
  if (!LOV) {
    LOV = document.createElement('div'); LOV.id = 'leadov'; LOV.hidden = true;
    LOV.innerHTML = '<div class="lobar"><button class="btn alt sm" data-leadclose>← Blue’s HQ</button><b></b></div><iframe title="Leaders’ tools"></iframe>';
    document.body.append(LOV);
    LOV.querySelector('[data-leadclose]').addEventListener('click', closeLead);
  }
  const posts = part === 'posts', fr = LOV.querySelector('iframe'), url = posts ? `hq.html#posts-${srv}` : `lead-${srv}.html#${part}`, key = posts ? 'posts-' + srv : srv;
  if (LOV.dataset.srv !== key || posts) { fr.src = url; LOV.dataset.srv = key; }
  else { try { fr.contentWindow.location.hash = part; } catch { fr.src = url; } }
  LOV.querySelector('b').textContent = `${SRV[srv].al} · ${LPART[part]}`;
  LOV.hidden = false; document.documentElement.classList.add('leadopen');
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-leadopen]'); if (b && ONLINE && isLead()) { e.preventDefault(); openLead(SET.srv, b.dataset.leadopen); } });
