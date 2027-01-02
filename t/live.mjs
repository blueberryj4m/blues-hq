// End-to-end check of the live (v2) site against a stand-in for the Supabase api (same rules, in memory).
// node live.mjs <site dir> <members.sql> <master.key> <shots dir>
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createHmac, randomBytes } from 'node:crypto';
const [dir, sqlF, keyF, shots] = process.argv.slice(2);
fs.mkdirSync(shots, { recursive: true });
const M = Buffer.from(fs.readFileSync(keyF, 'utf8').trim(), 'base64');
const derive = l => createHmac('sha256', M).update(l).digest('base64');
const mem = {};
for (const r of fs.readFileSync(sqlF, 'utf8').matchAll(/\('([^']*)','((?:[^']|'')*)','(\w+)','\{([^}]*)\}',(\w+),'(\d+)','?([^,']*)'?,/g)) mem[r[1]] = { u: r[1], n: r[2].replace(/''/g, "'"), role: r[3], srvs: r[4].split(','), pin: r[6], rank: r[7] === 'null' ? '' : r[7], prefs: {}, login: null };
const DB = { booty: [], hooks: [], dtests: [], schedSay: [], ses: {}, posts: [], box: [], picks: [], docs: {}, sugg: [], duty: [], timers: [], id: 1, codes: [{ c: 'TESTCODE1', r: '100 Diamonds, 5m Speedup ×12' }, { c: 'TESTCODE2' }], cmarks: {}, shots: [],
  guides: [{ id: 'seed1', title: 'Cheese Thief basics', emoji: '🧀', ev: ['Cheese Thief'], srv: 'all', cat: 'events', img: 'guides/canyon.webp', thumb: 'guides/canyon-t.webp', w: 1024, h: 1536, by_user: 'blue', by_name: 'Blue', at: '2026-12-20T00:00:00Z' },
    { id: 'lead1', title: 'Leaders only guide', emoji: '👑', ev: [], srv: 'all', cat: 'lead', body: 'How we run the duty board.', by_user: 'blue', by_name: 'Blue', at: '2026-12-20T00:00:00Z' },
    { id: 'p402', title: 'PRSM only guide', emoji: '📗', ev: [], srv: '402', cat: 'process', img: 'guides/crystal.webp', thumb: 'guides/crystal-t.webp', w: 1024, h: 1536, by_user: 'ojisan', by_name: 'Ojisan', at: '2026-12-20T00:00:00Z' }] };
const sday = () => new Date(Date.now() - 72e5).toISOString().slice(0, 10);
for (const s of ['376', '402']) { const f = path.join(path.dirname(sqlF), `lead${s}.json`); if (fs.existsSync(f)) DB.docs[s] = { lead: { v: JSON.parse(fs.readFileSync(f, 'utf8')), rev: 1 } }; }
const LEADSAVES = [];
// stand-in for the 'discord' function (Get my login button): same rules as server/discord/index.ts
const DPM = Object.values(mem).find(m => m.role === 'member' && m.srvs.includes('402'));
DB.bot = { app: null, posts: {}, links: [{ id: '111111111111', srv: '402', u: DPM.u, typed: '[PRSM] ' + DPM.n, dname: 'TestDiscordName', st: 'pending', at: new Date(Date.now() - 5 * 6e4).toISOString() }] };
// stand-in for the 'events' function (levels, ratings, comments): same rules as server/events/index.ts
DB.ev = {};
function ehandle(b) {
  const u = DB.ses[b.tok]; if (!u) throw new Fail(401, 'login');
  const me = withRoles(mem[u]), srv = me.srvs.includes(b.srv) ? b.srv : me.srvs[0], lead = ['leader', 'king'].includes(me.role);
  const E = (DB.ev[srv] = DB.ev[srv] || {}), e = k => (E[k] = E[k] || { fb: {} });
  const out = () => { const o = {}; for (const [k, v] of Object.entries(E)) { const x = o[k] = { easy: 0, ok: 0, hard: 0, mine: null, myc: '', c: [], w20: 0, w20r: 0, wb: 0, wl: [], myw: null, myr: null, s: [], mys: '', ...(v.res || {}) };
    for (const [w, f] of Object.entries(v.fb)) { const n = (mem[w] || { n: w }).n; if (f.rate) x[f.rate]++; if (w === u) { x.mine = f.rate || null; x.myc = f.comment || ''; x.myw = f.wave || null; x.myr = f.reinf ?? null; x.mys = f.shot || ''; } if (f.comment) x.c.push({ u: w, n, t: f.comment, r: f.rate, at: new Date().toISOString() });
      if (f.wave >= 20) { if (f.reinf) x.w20r++; else x.w20++; } else if (f.wave) { x.wb++; if (lead) x.wl.push({ n, w: f.wave }); }
      if (f.shot) x.s.push({ u: w, n, url: f.shot, w: f.wave || null }); } } return { ev: o }; };
  if (b.op === 'evget') return out();
  if (!/^(ch1|ch2|siege|hunt)-\d{4}-\d\d-\d\d$/.test(b.key || '')) throw new Fail(400, 'That event is too old or not one we track.');
  if (b.op === 'evset') { if (!lead) throw new Fail(403, 'Only leaders can set the level.'); e(b.key).res = { lvl: +b.lvl || null, might: b.might || null, note: b.note || null }; return out(); }
  if (b.op === 'evfb') { if ('wave' in b && !b.key.startsWith('siege-')) throw new Fail(400, 'Waves are only for Undead Siege.');
    const wv = 'wave' in b ? (+b.wave ? Math.round(+b.wave) : null) : undefined; if (wv != null && !(wv >= 1 && wv <= 20)) throw new Fail(400, 'The wave needs to be a number from 1 to 20.');
    const f = (e(b.key).fb[u] = e(b.key).fb[u] || {}); if ('rate' in b) f.rate = b.rate; if ('comment' in b) f.comment = String(b.comment || '').trim() || null; if (wv !== undefined) { f.wave = wv; f.reinf = wv === 20 ? !!b.reinf : null; } return out(); }
  if (b.op === 'evshot') { if (!b.key.startsWith('siege-')) throw new Fail(400, 'Battle reports are only for Undead Siege.'); if (!/^data:image\/(jpeg|png|webp);base64,/.test(b.img || '')) throw new Fail(400, 'Pick a picture first.');
    const f = (e(b.key).fb[u] = e(b.key).fb[u] || {}); f.shot = 'https://example.invalid/battle/' + b.key + '-' + u + '.jpg'; return out(); }
  if (b.op === 'evhide') { if (!lead) throw new Fail(403, 'Leaders only.'); const f = e(b.key).fb[b.u]; if (f) { if (b.what === 'shot') f.shot = null; else f.comment = null; } return out(); }
  throw new Fail(400, 'Unknown request.');
}
function dhandle(b) {
  const u = DB.ses[b.tok]; if (!u) throw new Fail(401, 'login');
  const me = withRoles(mem[u]), king = () => { if (me.role !== 'king') throw new Fail(403, 'Only Blue can set up the Discord bot.'); };
  const canL = s => me.role === 'king' || (me.role === 'leader' && (me.jobs[s] || []).includes('recruiter'));
  switch (b.op) {
    case 'dget': king(); return { app: DB.bot.app, posts: DB.bot.posts };
    case 'dsetup': king(); if (!/^[\w-]{18,40}\.[\w-]{4,12}\.[\w-]{20,80}$/.test(b.bot || '')) throw new Fail(400, 'That doesn’t look like a bot token. In the Developer Portal open Bot → Reset Token, then copy the new one.');
      DB.bot.tok = b.bot; DB.bot.app = { id: '1300000000000000000', name: 'Blue’s HQ', ep: true }; return { ok: true, name: 'Blue’s HQ', id: DB.bot.app.id, cmd: true, ep: true };
    case 'dpost': king(); if (!/^https:\/\/discord\.com\/channels\/\d{3,25}\/\d{3,25}$/.test(b.link || '')) throw new Fail(400, 'Paste a channel link: in Discord, right-click or long-press the channel → Copy Link.'); DB.bot.posts[b.srv] = { gid: '1', ch: '2', at: Date.now() }; return { ok: true };
    case 'dreq': { const mine = ['376', '402'].filter(canL); if (!mine.length) throw new Fail(403, 'Only Blue and the Recruiter can see these.'); return { rows: DB.bot.links.filter(l => mine.includes(l.srv) && l.st !== 'no') }; }
    case 'ddecide': { if (!canL(b.srv)) throw new Fail(403, 'Only Blue and the Recruiter can do this.'); const l = DB.bot.links.find(x => x.id === b.id && x.srv === b.srv); if (!l) throw new Fail(404, 'That request is gone. Refresh.');
      if (!b.ok) { l.st = 'no'; return { ok: true }; } const m = mem[b.u]; if (!m || m.role === 'king') throw new Fail(400, 'Pick a member from the list.'); l.st = 'ok'; l.u = b.u; return { ok: true, dm: true }; }
  }
  throw new Fail(400, 'Unknown request.');
}
// hq.html (Blue's old HQ, Posts for leaders): documents by path, same rules as the server's hqCan()
const HQD = {}; for (const s of ['376', '402']) { const f = path.join(path.dirname(sqlF), `posts${s}.json`); if (fs.existsSync(f)) HQD['posts/' + s] = { v: JSON.parse(fs.readFileSync(f, 'utf8')), rev: 1 }; }
function hqCan(me, p, write) {
  if (!/^[a-z]+\/[A-Za-z0-9._-]{1,60}$/.test(p)) return false; if (me.role === 'king') return true; if (!['leader', 'king'].includes(me.role)) return false;
  const m = p.match(/^(posts|minmight)\/(\d{3})$/) || p.match(/^checks\/(\d{3})-\d{4}-\d\d-\d\d$/); if (m) return me.srvs.includes(m[2] || m[1]);
  if (write) return false; const r = p.match(/^(tags|cities)\/(\d{3})$/) || p.match(/^kvk\/(\d{3})-\d{4}-\d\d-\d\d$/); return p === 'server/data' || (!!r && me.srvs.includes(r[2] || r[1]));
}
// members' game ids (members.sql uids) and the build's leadInfo, so the stand-in 'live' answers like the server
const UIDS = {}; for (const ln of fs.readFileSync(sqlF, 'utf8').split('\n')) { const a = /^\('([^']*)'/.exec(ln), b = /'(\{[^']*\})'::jsonb\)/.exec(ln); if (a && b) UIDS[a[1]] = JSON.parse(b[1]); }
const BSRC = fs.readFileSync(process.env.BHQ_BUILD || new URL('../build/build.mjs', import.meta.url), 'utf8');
const LI = new Function(BSRC.slice(BSRC.indexOf('const ELIB ='), BSRC.indexOf('\n}\n', BSRC.indexOf('function leadInfo(')) + 3) + '; return { leadInfo, sDay };')();
const wk = () => { const t = new Date(Date.now() - 72e5), d = (t.getUTCDay() + 6) % 7; return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - d)).toISOString().slice(0, 10); };
function withRoles(m) {
  const me = { u: m.u, n: m.n, role: m.role, srvs: m.srvs, own: !m.pin, jobs: {}, council: [], prefs: m.prefs };
  for (const s of m.srvs) { const v = (DB.docs[s] && DB.docs[s].roles && DB.docs[s].roles.v) || null; if (!v) continue; me.jobs[s] = Object.keys(v.who || {}).filter(id => v.who[id].includes(m.u)); if ((v.council || []).includes(m.u)) me.council.push(s); }
  if (me.role === 'member' && me.council.length) me.role = 'leader';
  return me;
}
const lead = me => me.role === 'leader' || me.role === 'king';
const canG = (me, s) => me.role === 'king' || (lead(me) && (s === 'all' ? Object.values(me.jobs).some(j => j.includes('guide')) : me.srvs.includes(s) && (me.jobs[s] || []).includes('guide')));
const gPicsOf = g => g.pics && g.pics.length ? g.pics : g.img ? [{ p: g.img, t: g.thumb, w: g.w, h: g.h, img: g.img }] : [];
const gHam = (a, b) => { let n = 0; for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } } return n; };
const gOut = g => { const ps = gPicsOf(g); return { id: g.id, t: g.title, e: g.emoji, ev: g.ev, srv: g.srv, cat: g.cat, body: g.body || '', pics: ps.map(x => ({ k: x.p, img: x.img, th: x.t, w: x.w, h: x.h, d: x.d || null })), img: ps[0] ? ps[0].img : '', th: ps[0] ? ps[0].t : '', by: g.by_name, bu: g.by_user, at: g.at }; };
class Fail extends Error { constructor(c, m) { super(m); this.code = c; } }
function codesOut(me) { const live = DB.codes.filter(r => !r.gone), n = {}, mine = {};
  for (const [k, m] of Object.entries(DB.cmarks)) { const [c, u] = k.split('|'); const x = n[c] || (n[c] = [0, 0]); x[m === 'ok' ? 0 : 1]++; if (u === me.u) mine[c] = m; }
  return { rows: live, n, mine }; }
function feed(me, srv) {
  const out = { me, srv, week: wk(), posts: DB.posts.filter(p => !p.del && (p.srv === srv || p.srv === 'all')).map(p => ({ ...p, by: mem[p.author].n, mine: p.author === me.u })).reverse(),
    sent: DB.box.filter(b => b.u === me.u).map(b => ({ id: b.id, kind: b.kind, subject: b.subject, status: b.status, reply: b.reply, created_at: b.at })).reverse(),
    myPicks: Object.fromEntries(DB.picks.filter(p => p.u === me.u && p.srv === srv).map(p => [p.event, p.choice])), codes: codesOut(me),
    auto: !DB.dclive ? {} : Object.fromEntries(DB.hooks.filter(h => h.k === 'ann' && me.srvs.includes(h.srv) && h.topics.length).map(h => [h.srv, h.topics])) };
  if (lead(me)) {
    out.picks = DB.picks.filter(p => p.srv === srv).map(p => ({ event: p.event, who: mem[p.u].n, choice: p.choice }));
    out.inbox = DB.box.filter(r => me.role === 'king' || (!r.lead && r.srv === srv)).map(r => me.role === 'king' || r.kind === 'help' || r.kind === 'rank' || r.kind === 'greq' || r.kind === 'tip' ? { id: r.id, kind: r.kind, who: mem[r.u].n, srv: r.srv, subject: r.subject, body: r.body, status: r.status, reply: r.reply, at: r.at, aboutLeader: r.lead, full: true } : { id: r.id, kind: r.kind, status: r.status, at: r.at, subject: r.kind === 'safehouse' ? r.subject : undefined, full: false }).reverse();
  }
  return out;
}
function handle(b) {
  if (b.op === 'login') { const m = Object.values(mem).find(x => x.u === b.u || x.login === b.u); if (!m || m.pin !== b.pin) throw new Fail(403, 'That username and PIN don’t match. Check them against the message you got, or ask a leader.'); const tok = randomBytes(24).toString('base64url'); DB.ses[tok] = m.u; return { tok, me: withRoles(m) }; }
  if (b.op === 'vapid') return { key: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U', topics: [] };
  const u = DB.ses[b.tok]; if (!u) throw new Fail(401, 'login');
  const me = withRoles(mem[u]), srv = me.srvs.includes(b.srv) ? b.srv : me.srvs[0];
  switch (b.op) {
    case 'boot': { const o = feed(me, srv); o.docs = Object.fromEntries(Object.entries(DB.docs[srv] || {}).filter(([k]) => k !== 'lead').map(([k, d]) => [k, k === 'away' && !lead(me) ? { v: { rows: d.v.rows.filter(r => r.u === me.u) }, rev: d.rev } : d])); if (b.built) { o.keys = { built: b.built, ak: {}, lk: {}, mk: derive(`me|${me.u}|${b.built}`) }; for (const s of me.srvs) { o.keys.ak[s] = derive(`al|${s}|${b.built}`); if (lead(me)) o.keys.lk[s] = derive(`ld|${s}|${b.built}`); } } if (lead(me)) { o.dcsent = []; o.dcplan = !!DB.dcplan; o.duty = DB.duty.filter(r => r.srv === srv && r.day === sday()); o.sugg = DB.sugg.filter(s => s.srv === srv && s.status === 'new' && (me.role === 'king' || s.by === me.u)).map(s => ({ ...s, who: mem[s.by].n })); o.rem = []; } return o; }
    case 'logout': delete DB.ses[b.tok]; return { ok: true };
    case 'hook': { if (me.role !== 'king') throw new Fail(403, 'Only Blue can set up Discord.');
      if (b.a === 'get') return { rows: DB.hooks.map(({ url, ...r }) => r), live: !!DB.dclive };
      if (b.a === 'live') { DB.dclive = !!b.on; return { ok: true, live: DB.dclive }; }
      let r = DB.hooks.find(h => h.srv === b.srv && h.k === b.k);
      if (b.a === 'set') { if (b.url && !/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]{20,}$/.test(b.url)) throw new Fail(400, 'That isn’t a Discord webhook link.'); if (!r) { if (!b.url) throw new Fail(400, 'Paste the webhook link first.'); r = { srv: b.srv, k: b.k, topics: [], err: null }; DB.hooks.push(r); } if (b.url) r.url = b.url; if (b.k === 'ann') r.topics = b.topics || []; return { ok: true }; }
      if (!r) throw new Fail(404, 'That channel isn’t set up yet.');
      if (b.a === 'test') { DB.dtests.push(b.k); return { ok: true }; }
      if (b.a === 'del') { DB.hooks = DB.hooks.filter(h => h !== r); return { ok: true }; } }
    case 'code': { const c = String(b.c || '');
      if (b.a === 'mark') { if (b.m) DB.cmarks[c + '|' + me.u] = b.m; else delete DB.cmarks[c + '|' + me.u]; return { codes: codesOut(me) }; }
      if (b.a === 'shot') { if (!/^data:image\//.test(String(b.img))) throw new Fail(400, 'Pick a picture first.'); DB.shots.push({ c, u: me.u }); return { ok: true }; }
      if (b.a === 'set') { if (!lead(me)) throw new Fail(403, 'Leaders only.'); const r = DB.codes.find(x => x.c === c); if (r) Object.assign(r, b.gone != null ? { gone: b.gone } : {}, b.r != null ? { r: b.r } : {}); else DB.codes.unshift({ c, r: b.r || '' }); return { codes: codesOut(me) }; }
      throw new Fail(400, 'Unknown action.'); }
    case 'booty': { if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.'); // same rules as server booty()
      const l = DB.booty.filter(x => x.srv === srv).pop(); if (l && Date.now() - l.at < 10 * 60e3) throw new Fail(429, 'A booty alert went out 1 min ago. Try again in a few minutes.');
      DB.booty.push({ srv, by: me.u, at: Date.now() }); return { ok: true }; }
    case 'away': { const d = (DB.docs[srv] = DB.docs[srv] || {}); const cur = d.away || { v: { rows: [] }, rev: 0 }; let rows = cur.v.rows.slice();
      if (b.a === 'add') { if (!b.from || !b.to || b.to < b.from) throw new Fail(400, 'Pick the days you’ll be away.'); rows.push({ id: 'a' + DB.id++, u: me.u, n: mem[me.u].n, from: b.from, to: b.to, note: b.note || '', src: 'app' }); }
      else if (b.a === 'del') { const r = rows.find(x => x.id === b.id); if (!r || (r.u !== me.u && !lead(me))) throw new Fail(403, 'Only your own.'); rows = rows.filter(x => x !== r); }
      d.away = { v: { rows }, rev: cur.rev + 1 }; return { rows: lead(me) ? rows : rows.filter(x => x.u === me.u), rev: d.away.rev }; }
    case 'post': { if (!lead(me) && !(b.kind === 'rogue' && (me.jobs['376'] || []).includes('rogue'))) throw new Fail(403, 'Only leaders can post announcements.'); const kind = b.kind === 'recap' && lead(me) ? 'recap' : me.role === 'king' ? (['news', 'rogue', 'official'].includes(b.kind) ? b.kind : 'blue') : (['news', 'rogue'].includes(b.kind) ? b.kind : 'leader'); const p = { id: DB.id++, srv: b.srv === 'all' && me.role === 'king' ? 'all' : srv, author: me.u, kind, title: b.title || null, body: b.body, urgent: me.role === 'king' && !!b.urgent, at: new Date().toISOString() }; DB.posts.push(p); return { id: p.id, sent: 0 }; }
    case 'unpost': { const p = DB.posts.find(x => x.id === b.id); if (!p || (p.author !== me.u && me.role !== 'king')) throw new Fail(403, 'You can only remove your own posts.'); p.del = true; return { ok: true }; }
    case 'send': { if (!String(b.body || '').trim()) throw new Fail(400, 'Write something first.'); DB.box.push({ id: DB.id++, u: me.u, srv, kind: b.kind, lead: b.kind === 'safehouse' && !!b.aboutLeader, subject: b.subject || null, body: b.body, status: 'new', reply: null, at: new Date().toISOString() }); return { id: DB.id - 1 }; }
    case 'reply': { const r = DB.box.find(x => x.id === b.id); if (!(me.role === 'king' || (me.role === 'leader' && r.kind === 'help'))) throw new Fail(403, 'Only Blue can answer this one.'); if (b.status) r.status = b.status; if (b.reply !== undefined) r.reply = b.reply; return { ok: true }; }
    case 'pick': { DB.picks = DB.picks.filter(p => !(p.u === me.u && p.srv === srv && p.event === b.event)); if (b.choice) DB.picks.push({ u: me.u, srv, event: b.event, choice: b.choice }); return { ok: true }; }
    case 'prefs': { Object.assign(mem[me.u].prefs, b.prefs); return { prefs: mem[me.u].prefs }; }
    case 'logins': { const all = me.role === 'king', mine = ['376', '402'].filter(s => all || (me.jobs[s] || []).includes('recruiter')); if (!mine.length) throw new Fail(403, 'Only Blue and the Recruiter can see logins.'); return { logins: Object.values(mem).filter(m => all || (m.role !== 'king' && m.srvs.some(x => mine.includes(x)))).map(m => ({ u: m.u, login: m.login, n: m.n, role: m.role, srvs: m.srvs, pin: m.pin, own: false, rank: m.rank, made: '2026-12-01' })) }; }
    case 'resetpin': { const m = mem[b.u]; m.pin = String(100000 + Math.floor(Math.random() * 9e5)); return { pin: m.pin }; }
    case 'setname': { if (!/^[a-z0-9]{3,24}$/.test(b.name)) throw new Fail(400, 'Use 3 to 24 letters or numbers.'); mem[me.u].login = b.name; return { ok: true, login: b.name }; }
    case 'setpin': { if (b.old !== mem[me.u].pin) throw new Fail(403, 'Your current PIN isn’t right.'); mem[me.u].pin = b.pin; return { ok: true }; }
    case 'live': { if (!me.srvs.includes(String(b.srv))) throw new Fail(403, 'That isn’t your alliance.'); const d = (DB.docs[srv] || {}).lead; if (!d) return { none: true }; const li = LI.leadInfo(d.v, LI.sDay(Date.now())); const uid = (UIDS[me.u] || {})[srv] || '', pid = uid ? li.pidByUid.get(uid) : null, cx = pid ? li.per[pid] : null;
      return { srv, rev: d.rev, al: { listAt: li.listAt, car: li.car, eli: li.eg, guards: li.guards }, me: uid ? { car: cx ? { turns: cx.turns, ns: cx.ns, days: cx.days.sort() } : { turns: 0, ns: 0, days: [] }, eli: pid ? li.eliOf(pid) : [], inCar: !!pid } : null, lead: lead(me) ? { noShows: li.noShows, turns: li.turns } : null }; }
    case 'dutyset': { if (!lead(me)) throw new Fail(403, 'Leaders only.'); const day = /^\d{4}-\d\d-\d\d$/.test(String(b.day)) ? String(b.day) : sday(), task = String(b.task), state = String(b.state || '');
      const by = String(b.by || ''); if (by && by !== me.u) { if (!mem[by] || !mem[by].srvs.includes(srv)) throw new Fail(400, 'That leader isn’t in this alliance.');
        if (state === 'done') { DB.duty = DB.duty.filter(r => !(r.srv === srv && r.day === day && r.task === task && (r.u === by || (r.u === me.u && r.state === 'mine')))); DB.duty.push({ srv, day, task, u: by, username: by, who: mem[by].n, state: 'done', helping: false, set_by: me.u, byn: me.n }); }
        else if (!state) DB.duty = DB.duty.filter(r => !(r.srv === srv && r.day === day && r.task === task && r.u === by && r.state === 'done' && (r.set_by === me.u || me.role === 'king')));
        return { duty: DB.duty.filter(r => r.srv === srv) }; }
      DB.duty = DB.duty.filter(r => !(r.srv === srv && r.day === day && r.task === task && r.u === me.u));
      if (state) { const others = DB.duty.some(r => r.srv === srv && r.day === day && r.task === task); DB.duty.push({ srv, day, task, u: me.u, username: me.u, who: me.n, state, helping: others }); if (state === 'done') DB.duty.forEach(r => { if (r.srv === srv && r.day === day && r.task === task) r.state = 'done'; }); }
      return { duty: DB.duty.filter(r => r.srv === srv) }; }
    case 'activity': { if (!lead(me)) throw new Fail(403, 'Leaders only.'); const on = new Set(Object.values(DB.ses));
      const seen = Object.values(mem).filter(m => UIDS[m.u] && UIDS[m.u][srv]).map(m => ({ u: m.u, uid: String(UIDS[m.u][srv]), on: true, at: on.has(m.u) ? new Date().toISOString() : null }));
      return me.role === 'king' ? { seen, duty: DB.duty.filter(r => r.srv === srv).map(r => ({ day: r.day, task: r.task, username: r.username || r.u, state: r.state, set_by: r.set_by || null })) } : { seen }; }
    case 'dutyhist': { if (me.role !== 'king') throw new Fail(403, 'Only Blue can see the history.'); return { rows: DB.duty.slice() }; }
    case 'hq': { const a = String(b.a), pa = String(b.path || '');
      if (a === 'list') { if (me.role !== 'king') throw new Fail(403, 'Only Blue can open this.'); return { items: Object.entries(HQD).filter(([k]) => k.startsWith(pa + '/')).map(([k, d]) => [k.slice(pa.length + 1), d.v]) }; }
      if (!hqCan(me, pa, a !== 'get')) throw new Fail(403, 'Leaders only.');
      if (a === 'get') return HQD[pa] ? { exists: true, v: HQD[pa].v, rev: HQD[pa].rev } : { exists: false, rev: 0 };
      if (a === 'del') { delete HQD[pa]; return { ok: true }; }
      HQD[pa] = { v: b.v, rev: ((HQD[pa] || {}).rev || 0) + 1 }; return { rev: HQD[pa].rev }; }
    case 'doc': { if (String(b.srv) !== srv) throw new Fail(403, 'That isn’t your alliance.'); if (b.k === 'lead' && !lead(me)) throw new Fail(403, 'Only leaders can open this.'); const d = (DB.docs[srv] || {})[b.k]; return d ? { v: d.v, rev: d.rev } : { v: null, rev: 0 }; }
    case 'put': { if (b.k === 'roles' && me.role !== 'king') throw new Fail(403, 'Only Blue can change roles.'); if (b.k === 'sched' && !(me.role === 'king' || (me.jobs[srv] || []).includes('goddess'))) throw new Fail(403, 'Only Blue and the alliance’s Goddess can change the schedule.'); if (b.k === 'sched' && me.role !== 'king') DB.schedSay.push(b.say); if (b.k === 'lead' && (!lead(me) || String(b.srv) !== srv)) throw new Fail(403, 'Only that alliance’s leaders can save this.'); if (b.k === 'lead') LEADSAVES.push({ srv, rev: b.rev }); const d = (DB.docs[srv] = DB.docs[srv] || {}), cur = d[b.k]; if (cur && b.rev !== undefined && b.rev !== cur.rev) throw new Fail(409, 'Someone else just saved this.'); d[b.k] = { v: b.v, rev: (cur ? cur.rev : 0) + 1 }; return { rev: d[b.k].rev }; }
    case 'suggest': { DB.sugg.push({ id: DB.id++, srv, k: 'roles', v: { role: b.role, name: b.name, duties: b.duties, del: !!b.del }, note: b.note, by: me.u, status: 'new', created_at: new Date().toISOString() }); return { id: DB.id - 1 }; }
    case 'decide': { const s = DB.sugg.find(x => x.id === b.id); s.status = b.ok ? 'ok' : 'no'; return { ok: true }; }
    case 'timers': return { timers: DB.timers.filter(t => t.username === me.u).map(({ username, ...t }) => t) };
    case 'timer': { const end = Date.parse(b.end); if (!(end > Date.now() && end < Date.now() + 8 * 864e5)) throw new Fail(400, 'Pick a time in the next 8 days.'); const t = { id: DB.id++, username: me.u, srv, kind: b.kind, label: b.label, ends_at: new Date(end).toISOString(), ping_at: b.ping || null, silent: b.silent === true }; DB.timers.push(t); const { username, ...o } = t; return { timer: o }; }
    case 'elisigs': { if (!lead(me)) throw new Fail(403, 'Only leaders can do this.'); return { sigs: Object.fromEntries((DB.elipics || []).filter(x => x.srv === String(b.srv)).map(x => [x.gid, x.sig])) }; }
    case 'elipic': { if (!lead(me)) throw new Fail(403, 'Only leaders can do this.');
      if (typeof b.img !== 'string' || b.img.length < 1000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b.img) || !b.sig || !b.gid) throw new Fail(400, 'That picture didn’t come through.');
      DB.elipics = (DB.elipics || []).filter(x => !(x.srv === String(b.srv) && x.gid === b.gid)); DB.elipics.push({ srv: String(b.srv), gid: b.gid, sig: b.sig, kind: b.kind, n: b.img.length, jpeg: b.img.startsWith('/9j/') }); DB.elin = (DB.elin || 0) + 1; return { ok: true }; }
    case 'tsilent': { const t = DB.timers.find(t => t.id === Number(b.id) && t.username === me.u); if (!t) throw new Fail(404, 'That timer is gone.'); t.silent = b.silent === true; return { ok: true, silent: t.silent }; }
    case 'untimer': DB.timers = DB.timers.filter(t => !(t.id === b.id && t.username === me.u)); return { ok: true };
    case 'guides': return { rows: DB.guides.filter(g => lead(me) || g.cat !== 'lead').map(gOut), can: ['all', '376', '402'].filter(x => canG(me, x)), lead: lead(me) };
    case 'guideadd': case 'guideedit': case 'guidedel': case 'guidepic': {
      DB.gcalls = (DB.gcalls || []).concat(b.op);
      const old = b.op === 'guideadd' ? null : DB.guides.find(g => g.id === b.id);
      if (b.op !== 'guideadd' && !old) throw new Fail(404, 'That guide was removed.');
      if (old && !canG(me, old.srv)) throw new Fail(403, 'Only Blue and the alliance’s Guide can change guides.');
      if (b.op === 'guidedel') { DB.guides = DB.guides.filter(g => g !== old); return { ok: true }; }
      if (b.op === 'guidepic') {
        if (!/^data:image\/(webp|jpeg|png);base64,/.test(b.img || '') || !/^data:image\//.test(b.th || '')) throw new Fail(400, 'That picture didn’t come through. Try again.');
        old.pics = gPicsOf(old).slice(); if (old.pics.length >= 12) throw new Fail(400, 'A guide can have up to 12 pictures.');
        old.n = (old.n || old.pics.length) + 1;
        if (/^[0-9a-f]{16}$/.test(b.d || '')) for (const g of DB.guides) for (const x of gPicsOf(g)) if (x.d && gHam(x.d, b.d) <= 8) throw new Fail(409, `That picture is already in “${g.title}”.`);
        old.pics.push({ p: `${old.id}-${old.n}.webp`, t: b.th, w: b.w, h: b.h, d: b.d || null, img: b.img, size: b.img.length }); return { row: gOut(old) };
      }
      const gs = me.role === 'king' ? 'all' : ['all', '376', '402'].includes(b.for) ? b.for : 'all'; if (!canG(me, gs)) throw new Fail(403, 'Only Blue and the alliance’s Guide can add guides.');
      if (!String(b.t || '').trim()) throw new Fail(400, 'Give the guide a title.');
      const cat = ['events', 'process', 'kvk', 'dev', 'lead', 'squad'].includes(b.cat) ? b.cat : old && old.cat ? old.cat : ''; if (!cat) throw new Fail(400, 'Pick a category first.');
      if (old) {
        let ps = gPicsOf(old);
        if (Array.isArray(b.order)) ps = b.order.map(k => ps.find(x => x.p === k)).filter(Boolean);
        Object.assign(old, { title: b.t, emoji: b.e || '📗', ev: b.ev || [], srv: gs, cat, body: String(b.body || ''), pics: ps }); return { row: gOut(old) };
      }
      const g = { id: 'g' + DB.id++, title: b.t, emoji: b.e || '📗', ev: b.ev || [], srv: gs, cat, body: String(b.body || ''), pics: [], by_user: me.u, by_name: me.n, at: new Date().toISOString() };
      DB.guides.unshift(g); return { row: gOut(g) }; }
    case 'sub': case 'unsub': return { ok: true };
    case 'testpush': return { sent: 1 };
  }
  throw new Fail(400, 'Unknown request.');
}

const ct = f => f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'text/html';
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': ct(f) }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, r));
const url = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch();
const results = [], errs = [];
const ok = (c, m) => { results.push((c ? 'ok   ' : 'FAIL ') + m); };
async function phone(name, ua) {
  const ctx = await b.newContext({ viewport: { width: 320, height: 720 }, serviceWorkers: 'block', ...(ua ? { userAgent: ua } : {}) });
  // On a real Pandemic last day (a Friday) its pop-up covers the whole app, so pages start with today's pop-up already seen.
  // The Pandemic test clears these keys itself before it checks the pop-up.
  await ctx.addInitScript(() => { const d = new Date(Date.now() - 2 * 3600e3).toISOString().slice(0, 10); for (const s of ['376', '402']) try { localStorage.setItem('bhq.panpop.' + s + '.' + d, '1'); } catch {} });
  await ctx.route('https://xclgbsqjrkzkzysrnsbs.supabase.co/functions/v1/api', async rt => {
    const body = JSON.parse(rt.request().postData() || '{}');
    try { await rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(handle(body)) }); }
    catch (e) { await rt.fulfill({ status: e.code || 500, contentType: 'application/json', body: JSON.stringify({ err: e.message }) }); }
  });
  await ctx.route('https://xclgbsqjrkzkzysrnsbs.supabase.co/functions/v1/events', async rt => {
    const body = JSON.parse(rt.request().postData() || '{}');
    try { await rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ehandle(body)) }); }
    catch (e) { await rt.fulfill({ status: e.code || 500, contentType: 'application/json', body: JSON.stringify({ err: e.message }) }); }
  });
  await ctx.route('https://xclgbsqjrkzkzysrnsbs.supabase.co/functions/v1/discord', async rt => {
    const body = JSON.parse(rt.request().postData() || '{}');
    try { await rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dhandle(body)) }); }
    catch (e) { await rt.fulfill({ status: e.code || 500, contentType: 'application/json', body: JSON.stringify({ err: e.message }) }); }
  });
  const p = await ctx.newPage();
  p.on('console', m => m.type() === 'error' && !/favicon|fonts\.g|status of 40[039]|Estimating resolution/.test(m.text()) && !(/ERR_FAILED/.test(m.text()) && /crystal\.jpg/.test((m.location() || {}).url || '')) && errs.push(name + ': ' + m.text()));
  p.on('pageerror', e => errs.push(name + ': ' + e.message));
  await p.goto(url);
  return { ctx, p };
}
const login = async (p, u, pin) => { await p.fill('#lu', u); await p.fill('#lp', pin); await p.click('#lf button[type=submit]'); await p.waitForSelector('#nav button', { timeout: 15000 }); await p.waitForTimeout(300); };
const subTo = async (p, t, k) => { if (!(await p.$(`[data-sub="${t}|${k}"]`))) await tabTo(p, t); await p.click(`.subnav [data-sub="${t}|${k}"]`); await p.waitForTimeout(250); };
const tabTo = async (p, t) => { await p.click(`#nav [data-tab="${t}"]`); await p.waitForTimeout(250);
  // on a real Undead Siege day Sir Cheddar's reminder covers Events: tap Later unless a test is looking at it
  if (t === 'events' && await p.$('#undpop') && !(await p.evaluate(() => window.bhqUndeadTest))) { await p.click('#undpop [data-undpop]'); await p.waitForTimeout(150); } };
const noSide = async p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const txt = async p => p.textContent('#main');
const close = async p => { if (await p.isVisible('.tut')) { await p.click('[data-tut="done"]'); await p.waitForTimeout(150); } };
const mainSq = async (p, u) => { // main squad pick (a player, 21 Dec: "My main squad is actually my squad 2")
  await tabTo(p, 'me');
  // last seen, what went up and the might graph (Blue, 30 Dec); a player the tracker has only just found has fewer of them
  const T0 = await txt(p); ok(/Last seen/.test(T0), `${u}: the squad says when the tracker last saw it`);
  if (await p.$('.mg')) { ok(/Your might/.test(T0) && await p.$$eval('.mg polyline, .mg polygon', a => a.length === 2 && a.every(x => !/NaN|undefined/.test(x.getAttribute('points')))), `${u}: might graph draws`);
    await p.locator('.mg').focus(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(100); ok(await noSide(p), `${u}: the might graph takes the arrow keys and fits`); }
  if (await p.$('.upl')) ok(/What went up/.test(T0) && !/NaN|undefined/.test(T0), `${u}: What went up shows`);
  // server ranks and past caravans (Blue, 30 Dec: "yep add all the stuff u find too")
  if (await p.$('.kgrid.k3')) ok(/On server (376|402)/.test(T0) && await p.$$eval('.kgrid.k3 > *', a => a.length > 0 && a.every(x => /^#[\d,]+/.test(x.textContent.trim()))), `${u}: server ranks show`);
  await subTo(p, 'alliance', 'caravan'); if (await p.$('#pastcv')) { const C = await p.textContent('#pastcv'); ok(/Past caravans/.test(C) && /Coachman/.test(C) && /\d+ aboard/.test(C) && !/NaN|undefined|null/.test(C), `${u}: past caravans show`);
    await p.click('#pastcv .cvt summary'); ok(/Wagon 1/.test(await p.textContent('#pastcv .cvt')) && await noSide(p), `${u}: the wagons open and fit`); }
  await tabTo(p, 'me');
  const btns = await p.$$('[data-mainsq]');
  if (btns.length < 2) { ok(true, `${u} has one squad: no main squad picker`); return; }
  const on = await p.$eval('[data-mainsq].on', b => +b.dataset.mainsq), other = await p.$eval('[data-mainsq]:not(.on)', b => +b.dataset.mainsq);
  await p.click(`[data-mainsq="${other}"]`); await p.waitForTimeout(300);
  const saved = Object.values((mem[u].prefs || {}).main || {}), local = Object.values(JSON.parse(await p.evaluate(() => localStorage.getItem('bhq.main')) || '{}'));
  ok(new RegExp(`Main squad \\(Squad ${other}\\)`).test(await txt(p)) && saved.includes(other) && local.includes(other), `${u} picks Squad ${other} as their main (was ${on}); saved on the server and the phone`);
  await p.screenshot({ path: shots + `/${u}-mainsq.png`, fullPage: true });
  ok(await noSide(p), 'main squad picker fits 320 px');
  await p.reload(); await p.waitForSelector('#nav button', { timeout: 15000 }); await p.waitForTimeout(500); await close(p); await tabTo(p, 'me');
  ok(new RegExp(`Main squad \\(Squad ${other}\\)`).test(await txt(p)), 'the main squad pick stays after a reload');
  await p.click(`[data-mainsq="${on}"]`); await p.waitForTimeout(200);
};

try {
// 1) a member
let { ctx, p } = await phone('member');
await p.fill('#lu', 'farmiwwwa'); await p.fill('#lp', '000000'); await p.click('#lf button[type=submit]'); await p.waitForSelector('.err');
ok(/don’t match/.test(await p.textContent('.err')), 'wrong PIN shows a clear message');
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
ok(await p.isVisible('.who b'), 'member logged in, header shows name: ' + (await p.textContent('.who')).replace(/\s+/g, ' ').slice(0, 60));
await p.waitForTimeout(500);
await tabTo(p, 'me'); ok(/turns so far/.test(await txt(p)) && !/not on the caravan list/.test(await txt(p)) && await p.evaluate(() => { try { return !!JSON.parse(localStorage.getItem('bhq.live'))['376'].al.car.length; } catch { return false; } }), 'caravan and Elixir arrive live from the leaders’ record'); await tabTo(p, 'notices');
ok(!(await p.isVisible('#nav [data-tab="lead"]')), 'member has no Leaders tab');
ok(!(await p.isVisible('#nav [data-tab="logins"]')), 'member has no Logins tab');
ok(!(await p.isVisible('#pcf')) && !(await p.isVisible('.pc')), 'member has no post box');
ok(await p.evaluate(async () => { try { await window.bhqLead.doc('376'); return false; } catch (e) { return true; } }), 'a member can’t read the leaders’ record');
await p.screenshot({ path: shots + '/m-notices.png', fullPage: true });
ok(await noSide(p), 'member Notices fits 320 px');
// Blue, 21 Dec: claim Falcon Quests on Mon/Wed/Fri and hold them on other days under the Falcon Tower limit; only antitoxin counts in Monday's Enhance Heroes rounds; "don’t press the hammer above your construction upgrades yet", not "save building speedups"
{ const src = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok(/only antitoxin counts for AD/.test(src) && /Claim all your Falcon Quests/.test(src) && /Falcon Tower limit so none go to waste/.test(src), 'game fixes present: claim Falcon Quests, Falcon Tower limit, only antitoxin on Monday');
  // Blue, 22 Dec: "leave antitoxin upgrades til the last SB ... antitoxin is the push, otherwise it can be saved for thursday"
  ok(/leave it for the last Enhance Heroes round, and if Raven items already have us ahead, save it for Thursday/.test(src) && /Antitoxin is the push: leave it for the last Heroes round/.test(src), 'Monday antitoxin: keep it for the last Heroes round, save it for Thursday if we’re ahead');
  // Blue, 22 Dec (DEN): "triangular arena started at reset started, it says 13 days and 1 and a half hour left"
  ok(/const TRI_ON = \{ '376': \['2026-12-21', '2027-01-03'\] \}/.test(src) && /G\('🔺', 'Triangular Arena'/.test(src) && /Triangular Arena is on, so it’s 30 challenges today/.test(src), 'Triangular Arena dates for DEN: on the calendar and the arena task says 30 challenges');
  ok(/const BAZAAR_ON = \{ '376': \['2026-12-29', '2027-01-03'\] \}/.test(src) && /G\('🪙', 'Strange Bazaar'/.test(src) && /'bazaar', 'Spend any Strange Coins in the Strange Bazaar'/.test(src) && /bazaar: 'strange-bazaar'/.test(src), 'Strange Bazaar on DEN from 29 Dec to 3 Jan: Events tag, My day row and its guide button');
  ok(/if \(id === 'exped' && \[0, 2, 4\]\.includes\(c\.d\)\) name = 'New Expedition round today: complete your levels'/.test(src) && /exped: 'New rounds start on Sunday, Tuesday and Thursday at reset'/.test(src), 'Expedition row says when a new round starts (Sun, Tue, Thu)');
  ok(!/\['Construction speedups', \[2, 5, 6\]\]/.test(src) && /press the hammer above your construction upgrades/.test(src), 'hammer line instead of saving construction speedups'); }
await tabTo(p, 'me');
await mainSq(p, 'farmiwwwa');
{ // 🙋 Are you in? (Blue, 21 Dec: everyone picks which cheese / optional events they'll join). Events tab only (Blue, 23 Dec:
  // "i think the events are you in? should be in events tab")
  await tabTo(p, 'today'); ok(!(await p.$('#signups')), 'Are you in? is not on Today');
  // Blue, 23 Dec: 🪎 booty button next to ?, "send booty alert to main chat?" → confirm or not
  { await p.click('[data-booty]'); await p.waitForTimeout(150); const q = await p.textContent('#booty').catch(() => '');
    ok(/Send booty alert to main chat\?/.test(q) && !!(await p.$('#booty [data-bootygo]')) && !!(await p.$('#booty [data-bootyx]')) && await noSide(p), 'the 🪎 button asks “Send booty alert to main chat?” with Confirm and Not now');
    await p.click('#booty [data-bootyx]'); await p.waitForTimeout(150); const n0 = DB.booty.length;
    await p.click('[data-booty]'); await p.waitForTimeout(150); await p.click('#booty [data-bootygo]'); for (let i = 0; i < 20 && DB.booty.length === n0; i++) await p.waitForTimeout(100); await p.waitForTimeout(150);
    ok(!(await p.$('#booty [data-bootyx]')) || /Sent to main chat/.test(await p.textContent('#booty')), 'Confirm sends it') ; ok(DB.booty.length === n0 + 1 && DB.booty[n0].by === 'farmiwwwa', 'one booty alert sent, by the member who confirmed');
    await p.screenshot({ path: shots + '/m-booty.png' }); await p.click('#booty [data-bootyx]'); await p.waitForTimeout(150);
    await p.click('[data-booty]'); await p.waitForTimeout(150); await p.click('#booty [data-bootygo]'); await p.waitForTimeout(500);
    ok(/Try again in a few minutes/.test(await p.textContent('#booty')) && DB.booty.length === n0 + 1, 'a second alert within 10 minutes is turned away'); await p.click('#booty [data-bootyx]'); await p.waitForTimeout(150); }
  await tabTo(p, 'notices'); ok(!(await p.$('#signups')), 'Are you in? is not on Notices');
  await tabTo(p, 'events'); ok(!(await p.$('#signups [data-pick^="canyon|"]')), 'Canyon Conquest has no I’m in button (Blue: Edit Squad reminder instead)');
  // Blue, 23 Dec: "can u put these schedules (and change them with updates) on the event page pls at the end? so we can save them"
  await subTo(p, 'events', 'week');
  { const last = await p.$eval('#main, main, body', m => { const cs = [...m.querySelectorAll('section.card')]; return cs.length ? cs[cs.length - 1].id : ''; }).catch(() => '');
    await p.$eval('#schedpic img', i => i.scrollIntoView()).catch(() => {}); await p.waitForTimeout(600);
    const im = await p.$eval('#schedpic img', i => [i.getAttribute('src'), i.naturalWidth, Math.round(i.getBoundingClientRect().width)]).catch(() => ['', 0, 0]);
    const full = await p.$eval('#schedpic a', a => a.getAttribute('href')).catch(() => '');
    ok(last === 'schedpic' && /^art\/schedule-(376|402)\.jpg/.test(im[0]) && im[1] === 1080 && /^art\/schedule-(376|402)-full\.jpg/.test(full) && await noSide(p), `the event schedule picture is the last card on Events, loads and fits the screen (${im.join(' ')})`);
    await p.screenshot({ path: shots + '/m-schedpic.png' }); }
  await subTo(p, 'events', 'today');
  if (await p.$('#signups')) {
    ok(await p.$eval('#signups', e => !e.previousElementSibling || !e.previousElementSibling.matches('section.card')), 'Are you in? is the first card on Events');
    const btn = await p.$('#signups [data-pick]'), [ev, ch] = (await btn.getAttribute('data-pick')).split('|');
    await btn.click(); for (let i = 0; i < 20 && !DB.picks.some(x => x.event === ev && x.u === 'farmiwwwa'); i++) await p.waitForTimeout(100);
    ok(DB.picks.some(x => x.event === ev && x.choice === ch && x.u === 'farmiwwwa') && await p.$eval(`#signups [data-pick="${ev}|${ch}"]`, b => b.classList.contains('on')), `member signs up for ${ev} (${ch}) on the Events tab`);
    await p.screenshot({ path: shots + '/m-signups.png' });
    ok(await noSide(p), 'sign-ups fit 320 px');
    ok(!(await p.$('[data-schd]')), 'members can’t change the schedule');
  } else ok(true, 'no optional events left this week: no sign-up card');
  await tabTo(p, 'me');
}
ok(await p.isVisible('#mailbox'), 'Me has the Mailbox');
await p.click('[data-mbk="idea"]'); await p.fill('#mbs', 'Dark mode please'); await p.fill('#mbb', 'Could the app have a dark mode for night owls?'); await p.click('#mbf button[type=submit]'); await p.waitForTimeout(600);
ok(/✓ Sent/.test(await txt(p)) && /Dark mode please/.test(await txt(p)), 'member sent an idea and sees it listed');
await tabTo(p, 'today');
// Blue, 24 Dec: "also add a timers tab in the today tab"
ok(await p.isVisible('.subnav [data-sub="today|timers"]') && !(await p.$('#timers')) && await p.isVisible('.tpeek [data-sub="today|timers"]') && /My timers/.test(await p.textContent('.tpeek')), 'Today has a ⏱️ Timers section, and My day has a line to it');
await p.click('.tpeek [data-sub="today|timers"]'); await p.waitForTimeout(250);
ok(await p.isVisible('#timers') && !(await p.$('#cyc')) && !(await p.$('.ck')), '⏱️ Timers holds My timers (the repeating ones are rows of the checklist now)');
await p.click('[data-tmk="claim"]'); await p.fill('#tfl', '2:14:05'); await p.waitForTimeout(150);
ok(/Ends /.test(await p.textContent('.tform')), 'typing the time left shows when it ends');
await p.click('[data-tfadd]'); await p.waitForTimeout(500);
let t1 = DB.timers.find(t => t.username === 'farmiwwwa' && t.kind === 'claim');
ok(t1 && /^(376|402): CLAIM$/.test(t1.label) && Date.parse(t1.ends_at) - Date.parse(t1.ping_at) === 12e4 && Math.abs(Date.parse(t1.ends_at) - Date.now() - 8045e3) < 15e3, 'Claim timer saved on the server, pinging 2 minutes before (Covert Ops default), named with its alliance and server');
ok(/(376|402): CLAIM/.test(await p.textContent('#timers')) && /2h 1[3-5]m/.test(await p.textContent('#timers')), 'the timer shows with its countdown: ' + (await p.textContent('#timers .tmr')).replace(/\s+/g, ' ').slice(0, 80));
// Blue, 24 Dec: "can u make it so i can choose whether a timer is silent or not"
ok(t1 && !t1.silent && await p.isVisible(`[data-tsil="${t1.id}"]`), 'a running timer with a ping has a 🔔 sound switch, and pings with sound by default');
await p.click(`[data-tsil="${t1.id}"]`); await p.waitForTimeout(400);
ok(t1.silent === true && /🔕/.test(await p.textContent(`[data-tsil="${t1.id}"]`)) && /silent/.test(await p.textContent('#timers .tmr')), 'tapping it makes that ping silent, on the server too');
await p.click(`[data-tsil="${t1.id}"]`); await p.waitForTimeout(400);
ok(t1.silent === false && /🔔/.test(await p.textContent(`[data-tsil="${t1.id}"]`)), 'tapping again turns the sound back on');
await p.click('[data-tmk="other"]'); await p.waitForTimeout(150);
ok(await p.isVisible('[data-tfsil]'), 'the new timer form has a 🔕 Silent choice'); await p.click('[data-tfsil]'); await p.waitForTimeout(150);
ok(await p.evaluate(() => document.querySelector('[data-tfsil]').classList.contains('on')), '🔕 Silent shows as picked'); await p.click('[data-tfsil]'); await p.click('[data-tfx]'); await p.waitForTimeout(150);
// screenshot reader: a made-up game panel with an op name and a timer
const shot = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 720; c.height = 1400; const g = c.getContext('2d');
  g.fillStyle = '#1d2b44'; g.fillRect(0, 0, 720, 1400); g.fillStyle = '#2f4f7a'; g.fillRect(40, 500, 640, 200);
  g.font = 'bold 40px sans-serif'; g.fillStyle = '#fff'; g.fillText('Secret Supply Run', 80, 570);
  g.font = 'bold 46px sans-serif'; g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText('05:42:17', 80, 650); g.fillText('05:42:17', 80, 650);
  g.font = '26px sans-serif'; g.fillText('11:02', 30, 40); return c.toDataURL('image/png').split(',')[1]; });
await p.click('[data-tmk="plunder"]'); await p.waitForTimeout(150);
await p.setInputFiles('[data-tshot]', { name: 'shot.png', mimeType: 'image/png', buffer: Buffer.from(shot, 'base64') });
await p.waitForFunction(() => /Found|couldn/.test(document.querySelector('#timers').textContent), null, { timeout: 60000 });
ok((await p.inputValue('#tfl')) === '05:42:17', 'screenshot reader found the timer: ' + (await p.inputValue('#tfl')) + ' / ' + (await p.inputValue('#tfn')));
await p.click('[data-tfp="early"]'); await p.click('[data-tfadd]'); await p.waitForTimeout(500);
t1 = DB.timers.find(t => t.username === 'farmiwwwa' && t.kind === 'plunder');
ok(/(DEN S376|PRSM S402)/.test(await p.textContent('#timers')), 'My timers shows each timer’s alliance and server');
// Blue, 23 Dec: "make sure the first thing the timers say is SERVER NUMBER: HELP/CLAIM blab blah"
ok(await p.evaluate(() => { const b = [...document.querySelectorAll('#timers .tmr .tl b')].map(x => x.textContent); return b.length > 0 && b.every(x => /^(376|402): /.test(x)) && b.some(x => /^(376|402): (CLAIM|PLUNDER|HELP)\b/.test(x)); }), 'every timer starts with its server number, then CLAIM, HELP or PLUNDER for Covert Ops');
ok(t1 && /^(376|402): PLUNDER/.test(t1.label) && Date.parse(t1.ends_at) - Date.parse(t1.ping_at) === 12e4, 'Plunder timer from the screenshot pings 2 minutes early: ' + (t1 && t1.label));
// Blue, 23 Dec: "make sure the screenshot timer thing can read pics like this" (Covert Ops on the map: white outlined digits on green, several at once)
{ const map = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1950; const g = c.getContext('2d');
    g.fillStyle = '#4f7a4a'; g.fillRect(0, 0, 900, 1950); g.fillStyle = '#8a6a3c'; for (const [x, y] of [[260, 260], [300, 900], [560, 1650]]) g.fillRect(x, y, 300, 220);
    g.font = 'bold 46px sans-serif'; g.lineWidth = 8; g.strokeStyle = '#111'; g.fillStyle = '#fff';
    for (const [t, x, y] of [['01:32:52', 330, 180], ['00:53:55', 330, 290], ['01:17:32', 330, 880], ['00:22:36', 580, 1600]]) { g.strokeText(t, x, y); g.fillText(t, x, y); }
    g.font = '26px sans-serif'; g.fillText('2:39', 60, 50); return c.toDataURL('image/png').split(',')[1]; });
  await p.click('[data-tmk="help"]'); await p.waitForTimeout(150);
  await p.setInputFiles('[data-tshot]', { name: 'map.png', mimeType: 'image/png', buffer: Buffer.from(map, 'base64') });
  await p.waitForFunction(() => /Found|couldn/.test(document.querySelector('#timers').textContent), null, { timeout: 90000 });
  const tx = await p.textContent('#timers'), got = ['01:32:52', '00:53:55', '01:17:32', '00:22:36'].filter(t => tx.includes(t));
  ok(/Found \d timers on the map/.test(tx) && got.length >= 3, `a Covert Ops map screenshot lists its timers to pick from (${got.join(', ')})`);
  const n0 = DB.timers.length; await p.click('#opsfound [data-opsadd]'); await p.waitForTimeout(800);
  const add = DB.timers.slice(n0);
  ok(add.length === got.length && add.every(t => /^(376|402): HELP map op \d$/.test(t.label) && Date.parse(t.ends_at) - Date.parse(t.ping_at) === 2 * 6e4), 'Add makes one HELP timer per map timer, each pinging 2 minutes before: ' + add.map(t => t.label).join(' / '));
  for (const t of add) await p.evaluate(id => { const b = document.querySelector(`[data-tmdel="${id}"]`); if (b) b.click(); }, String(t.id)); await p.waitForTimeout(400); }
// Blue, 22 Dec: Covert Ops list screenshot → pick which to time (👍 only, UR, SSR, SR), UR first, named after the player, ping 2 min before (23 Dec: "3 mins too much").
// The reader's result is set directly here (made-up names; the reading itself was checked on her screenshot outside the repo).
{ await p.evaluate(() => { const t = (h, m, s) => ({ t: `0${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, ms: ((h * 60 + m) * 60 + s) * 1e3 });
    window.bhqOpsTest('help', [
      { ...t(0, 50, 0), name: 'SrPlayer', rar: 'SR', up: true, y: 100, on: true }, { ...t(0, 36, 32), name: 'AlphaUr', rar: 'UR', up: true, y: 200, on: true },
      { ...t(1, 13, 16), name: 'BetaSsr', rar: 'SSR', up: false, y: 300, on: true }, { ...t(0, 57, 44), name: 'GammaUr', rar: 'UR', up: false, y: 400, on: true }]); });
  const names = async () => p.$$eval('#opsfound .opl b', bs => bs.map(b => b.textContent).join(','));
  ok(/Found 4 ops/.test(await p.textContent('#opsfound')) && await names() === 'AlphaUr,GammaUr,BetaSsr' && /Add 1 timer\b/.test(await p.textContent('#opsfound [data-opsadd]')), 'ops picker: UR + SSR to start, UR first, SR left out: ' + await names());
  // Blue, 28 Dec: "just to set a timer for the first one. the best one" ... "have that be the default, able to click if u want them all"
  ok(await p.isChecked('#opsfound input[data-opon="1"]') && !(await p.isChecked('#opsfound input[data-opon="3"]')) && /Only the best one is ticked/.test(await p.textContent('#opsfound')) && !!(await p.$('#opsfound [data-opsall]')), 'only the best op (UR with 👍) is ticked to start, with ☑️ Tick them all');
  await p.click('#opsfound [data-opf="up"]'); await p.waitForTimeout(100);
  ok(await names() === 'AlphaUr' && /Add 1 timer\b/.test(await p.textContent('#opsfound [data-opsadd]')), '👍 only leaves the thumbs-up UR');
  await p.click('#opsfound [data-opf="SR"]'); await p.waitForTimeout(100);
  ok(await names() === 'AlphaUr,SrPlayer', 'SR adds the SR one, after the UR');
  await p.click('#opsfound [data-opf="up"]'); await p.waitForTimeout(100);
  ok(/Add 1 timer\b/.test(await p.textContent('#opsfound [data-opsadd]')), 'changing the filters still ticks just the best one');
  await p.click('#opsfound [data-opsall]'); await p.waitForTimeout(100);
  ok(/Add 4 timers/.test(await p.textContent('#opsfound [data-opsadd]')) && !!(await p.$('#opsfound [data-opsone]')) && !/Only the best one is ticked/.test(await p.textContent('#opsfound')), '☑️ Tick them all ticks all 4, and ⭐ Just the best one takes it back');
  await p.uncheck('#opsfound input[data-opon="3"]'); await p.waitForTimeout(100);
  ok(/Add 3 timers/.test(await p.textContent('#opsfound [data-opsadd]')), 'unticking one leaves 3');
  ok(await noSide(p), 'ops picker fits 320 px'); await (await p.$('#timers')).screenshot({ path: shots + '/timers-ops.png' });
  const n0 = DB.timers.length; await p.click('#opsfound [data-opsadd]'); for (let i = 0; i < 30 && DB.timers.length < n0 + 3; i++) await p.waitForTimeout(150);
  const add = DB.timers.slice(n0), a = add.find(x => /AlphaUr/.test(x.label));
  ok(add.length === 3 && !add.some(x => /GammaUr/.test(x.label)) && !!a && /^(376|402): HELP AlphaUr · UR$/.test(a.label) && Date.parse(a.ends_at) - Date.parse(a.ping_at) === 12e4 && Math.abs(Date.parse(a.ends_at) - Date.now() - 2192e3) < 15e3,
    'Add makes one timer per op, named after the player with rarity, pinging 2 minutes before the time on the screen: ' + add.map(x => x.label).join(' / '));
  ok(/Added 3 timers/.test(await p.textContent('#timers')) && !(await p.$('#opsfound')), 'the picker closes and says how many were added');
  for (const x of add) DB.timers = DB.timers.filter(t => t !== x); }
await p.click('[data-tmk="minister"]'); await p.fill('#tfq', '3'); await p.waitForTimeout(150); await p.click('[data-tfadd]'); await p.waitForTimeout(500);
t1 = DB.timers.find(t => t.username === 'farmiwwwa' && t.kind === 'minister');
ok(t1 && /^(376|402): (Minister of [A-Za-z ]+|Chief of \w+|Queen) \S+$/.test(t1.label) && Math.abs(Date.parse(t1.ends_at) - Date.now() - 9e5) < 15e3, 'Minister timer counts 5 minutes per person ahead, named after the post: ' + (t1 && t1.label));
// Blue, 24 Dec: "wanna be able to set minister timers via screenshot for a certain time. also read the minister name / i want it to say (SERVER): Minister of xxxx 🔨"
{ const want = Date.now() + 65 * 6e4 + 20e3, d = new Date(want), two = n => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  const before = new Date(want - 5 * 6e4), st0 = `${before.getFullYear()}-${two(before.getMonth() + 1)}-${two(before.getDate())} ${two(before.getHours())}:${two(before.getMinutes())}:${two(before.getSeconds())}`;
  const shotM = await p.evaluate(([a, b]) => { const c = document.createElement('canvas'); c.width = 900; c.height = 1950; const g = c.getContext('2d');
    g.fillStyle = '#1d2b44'; g.fillRect(0, 0, 900, 1950); g.fillStyle = '#c9d6e6'; g.fillRect(30, 320, 840, 1300);
    g.font = 'bold 44px sans-serif'; g.fillStyle = '#fff'; g.fillText('Minister of War', 60, 290);
    g.fillStyle = '#26303d'; g.font = '34px sans-serif'; g.fillText('#376 [WDY] SomePlayer', 200, 520); g.fillText('Time in office: 00:02:12', 260, 570);
    g.fillText('#376 [ABC] Another', 190, 1000); g.fillText(b, 190, 1060);
    g.fillStyle = '#5b6878'; g.fillText('Your expected appointment', 240, 1450); g.fillText('time is ' + a, 240, 1500);
    g.fillStyle = '#fff'; g.font = '26px sans-serif'; g.fillText('9:11', 60, 50); return c.toDataURL('image/png').split(',')[1]; }, [stamp, st0]);
  await p.click('[data-tmk="minister"]'); await p.waitForTimeout(150);
  await p.setInputFiles('[data-tshot]', { name: 'minister.png', mimeType: 'image/png', buffer: Buffer.from(shotM, 'base64') });
  await p.waitForFunction(() => document.querySelector('#minfound') || /couldn|passed/.test(document.querySelector('#timers').textContent), null, { timeout: 90000 });
  ok(/Your expected appointment/.test(await p.textContent('#timers')) && (await p.inputValue('#tfpost')) === 'Minister of War', 'a minister screenshot gives the expected appointment time and the post: ' + (await p.textContent('.tform')).replace(/\s+/g, ' ').slice(0, 160));
  const n0 = DB.timers.length; await p.click('[data-tfadd]'); await p.waitForTimeout(500); const m = DB.timers.slice(n0)[0];
  ok(!!m && /^(376|402): Minister of War ⚔️$/.test(m.label) && Math.abs(Date.parse(m.ends_at) - want) < 1500, 'the timer runs to that time, named "<server>: Minister of War ⚔️": ' + (m && m.label + ' ' + (Date.parse(m.ends_at) - want)));
  if (m) DB.timers = DB.timers.filter(t => t !== m); }
const dl = p.waitForEvent('download'); await p.click('#timers [data-tmics]'); const ics = fs.readFileSync(await (await dl).path(), 'utf8');
ok(/TRIGGER:-PT2M/.test(ics) && /TRIGGER:(PT0S|-PT\d+M)[\s\S]*TRIGGER:(PT0S|-PT\d+M)/.test(ics) && /SUMMARY:(376|402): /.test(ics), 'calendar file alerts 2 minutes before the end, and at the ping or the end' + (/PT2M/.test(ics) ? '' : ' ' + ics.replace(/\r?\n/g, ' | ').slice(0, 400)));
const nT = DB.timers.length; await p.click('#timers [data-tmdel]', { timeout: 8000 }); await p.waitForTimeout(400);
ok(DB.timers.length === nT - 1, 'a timer can be removed');
// ⚡ Quick Covert Ops (Blue, 21 Dec: "like 1:57 (because most are 2 hrs long) and then also higher lvl ones are 4 hours long")
ok(/Started a Covert Op\?/.test(await p.textContent('#timers')) && /2 h op · 1:58/.test(await p.textContent('#timers')) && /4 h op · 3:58/.test(await p.textContent('#timers')), 'My timers has the quick 2 h (1:58) and 4 h (3:58) Covert Ops buttons');
// Blue, 23 Dec: "add timers a little higher up so i dont have to struggle to find them": ⏱️ My timers comes before signups, events and the duel
ok(await p.evaluate(() => { const t = document.getElementById('timers'), cards = [...document.querySelectorAll('#main > section.card')], i = cards.indexOf(t); return i >= 0 && i <= 4 && !cards.slice(0, i).some(c => c.id === 'evlv'); }), '⏱️ My timers sits near the top of Today, before Tonight’s events');
{ const t0 = Date.now(); await p.click('#timers button[data-tquick="2"]'); await p.waitForTimeout(400);
  const q = DB.timers.find(t => t.username === 'farmiwwwa' && /^(376|402): CLAIM 2 h op$/.test(t.label)), e = q && Date.parse(q.ends_at), pg = q && Date.parse(q.ping_at);
  ok(!!q && q.kind === 'claim' && Math.abs(e - t0 - 2 * 36e5) < 15e3 && e - pg === 2 * 6e4, 'one tap: a 2 h Covert Ops timer with its ping 2 minutes before the end (Blue, 23 Dec)');
  ok(await noSide(p), 'quick Covert Ops buttons fit 320 px'); await (await p.$('#timers')).screenshot({ path: shots + '/timers-quick.png' }); }
// Blue, 23 Dec: "set it up so i can auto press a timer that goes off 5 or 10 mins before the end of training SB no matter what time it is",
// "also i want it to say how much time between that time"
// 24 Dec: "with the training timer ending before sb ends. can u just change that to be the current sb round. add in whatever sb round is currently happening"
{ const tx = await p.textContent('#tsb').catch(() => '');
  const SBT = (0, eval)('(' + fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/const SB = (\{[^;]*\});/)[1] + ')'); // the app's SB rotation table
  const NM = { Build: 'Build Territory', Train: 'Train Soldiers', Tech: 'Technology Research', Raven: 'Enhance Raven', Heroes: 'Enhance Heroes' };
  const cur = (() => { const st = new Date(Date.now() - 72e5), k = st.toISOString().slice(0, 10), h = Math.floor(st.getUTCHours() / 4) * 4; return { r: SBT[new Date(k + 'T12:00Z').getUTCDay()][h / 4], end: Date.parse(k + 'T00:00Z') + (h + 6) * 36e5 }; })();
  ok(/Survival Battle round/.test(tx) && /10 min before/.test(tx) && /5 min before/.test(tx) && /(On now:|Next:)/.test(tx) && /\d+[mhd]\b.*to go/.test(tx) && (cur.end - Date.now() < 6e5 || tx.includes(NM[cur.r])), 'My timers has the Survival Battle round buttons (10 or 5 min before) for the round on now, with when it ends and a countdown: ' + tx.replace(/\s+/g, ' ').slice(0, 120));
  await p.click('#timers button[data-tsb="10"]'); await p.waitForTimeout(400);
  const q = DB.timers.find(t => t.username === 'farmiwwwa' && /^(376|402): SB .+ round \S+$/.test(t.label)), e = q && Date.parse(q.ends_at), pg = q && Date.parse(q.ping_at);
  const rd = !!q && (() => { const st = new Date(e - 4 * 36e5 - 72e5), k = st.toISOString().slice(0, 10); return st.getUTCMinutes() === 0 && st.getUTCHours() % 4 === 0 ? SBT[new Date(k + 'T12:00Z').getUTCDay()][st.getUTCHours() / 4] : ''; })();
  ok(!!q && e - pg === 10 * 6e4 && pg > Date.now() && !!rd && q.label.includes(NM[rd]) && (cur.end - 10 * 6e4 > Date.now() ? e === cur.end : e === cur.end + 4 * 36e5), 'one tap: a timer to the end of the round on now, named after it, ping 10 minutes before: ' + (q && q.label));
  const n1 = DB.timers.length; await p.click('#timers button[data-tsb="10"]'); await p.waitForTimeout(300);
  ok(DB.timers.length === n1 && /already has this timer/.test(await p.textContent('#timers')), 'tapping it twice doesn’t add the same timer again');
  ok(await noSide(p), 'Survival Battle round buttons fit 320 px'); await (await p.$('#timers')).screenshot({ path: shots + '/timers-sb.png' }); }
// Blue, 23 Dec: "add 24 hr time as an option next to sever time/ local": a 12h / 24h switch next to 🕒 for your own time
await subTo(p, 'today', 'day'); // the clock is on ✅ My day
{ const own = async () => (await p.textContent('#main .stat > div:nth-child(2) b')).trim(), b0 = (await p.textContent('#clk')).trim(), t0 = await own();
  await p.click('#clk'); await p.waitForTimeout(250); const b1 = (await p.textContent('#clk')).trim(), t1 = await own();
  await p.click('#clk'); await p.waitForTimeout(250); const b2 = (await p.textContent('#clk')).trim(), t2 = await own();
  const is24 = t => /^\d{1,2}:\d\d$/.test(t), is12 = t => /^\d{1,2}:\d\d\s?[ap]\.?\s?m\.?$/i.test(t);
  ok(/^(12|24)h$/.test(b0) && b1 !== b0 && b2 === b0 && t2 === t0 && (b1 === '24h' ? is24(t1) && is12(t0) : is12(t1) && is24(t0)) && JSON.parse(await p.evaluate(() => localStorage.getItem('allianceapp.v1') || '{}')).clk === (b0 === '24h' ? '24' : '12'),
    `the 12h / 24h switch next to 🕒 changes your own time (${t0} → ${t1}) and is remembered`);
  ok(await noSide(p), 'header with the 12h / 24h switch fits 320 px'); await (await p.$('.who')).screenshot({ path: shots + '/clk.png' }); }
// 🔁 Repeating timers are rows of ✅ Today's checklist (Blue, 28 Dec: "add the timed ones to the list and make them look like the rest, just make it so
// when u tick it, it sends u notification when its ready again and unchecks itself"), with the alliance tech donation every 6 hours
await subTo(p, 'today', 'day');
const ckT = async () => p.textContent('#main');
ok(/Every few hours/.test(await ckT()) && (await p.$$('[data-ck="stam"],[data-ck="tav"],[data-ck="sanc"],[data-ck="expl"],[data-ck="gens"]')).length === 5 && !!(await p.$('[data-ck="donate"]')) && /Collect stamina/.test(await ckT()), 'the checklist has an Every few hours part with the 5 repeating timers, plus the tech donation');
ok(!!(await p.$('[data-ck="allyops"]')) && !(await p.$('.ck:has([data-ck="allyops"]) .ckcy')) && !(await p.$('.ck:has([data-ck="allyops"]) a.al')), 'Check allies’ covert ops is a plain tick, no 6 h timer (Blue, 29 Dec)');
// Blue, 28 Dec: the Falcon claim row is the 6-hour timer on Falcon days; duel rows say when they count double
{ const sd = new Date(Date.now() - 72e5).getUTCDay();
  const inG = await p.evaluate(() => { const b = document.querySelector('[data-ck="falc"]'); let n = b && b.closest('.ck'); while (n && !n.classList.contains('lbl')) n = n.previousElementSibling; return n ? n.querySelector('.lbn').textContent : ''; });
  // Blue, 29 Dec: "don’t add falcon quests to the daily checklist on days that it’s not counted for ad. maybe say check falcon quest capacity"
  const cap = await p.evaluate(() => { const b = document.querySelector('[data-ck="falcap"]'); return b ? b.closest('.ck').textContent : ''; });
  if (cap) { await p.evaluate(() => { const b = document.querySelector('.ck [data-tip="falcap"]'); if (b) b.click(); }); await p.waitForTimeout(250); }
  const capTip = cap ? /claim a couple so new ones keep coming/.test(await ckT()) : false;
  ok([1, 3, 5].includes(sd) ? inG === 'Alliance Duel' && !cap : !inG && /Check your Falcon Quest capacity/.test(cap) && capTip, 'Falcon Quests: the 6-hour timed row sits under Alliance Duel on Falcon days, other days only have Check your Falcon Quest capacity (' + (inG || cap.slice(0, 40)) + ')');
  const dd = await p.$$eval('.ckdd', l => l.map(x => x.textContent));
  ok(sd === 0 ? !dd.length : dd.length > 0 && dd.every(x => /^✨ Double points \S/.test(x)), 'Alliance Duel rows say when they count double (' + (dd[0] || 'none') + ')');
  // Blue, 28 Dec: "on mondays after a certain day, we can open epigraph chests. on 376 we can" (this member is on 376)
  const ep = await p.evaluate(() => { const b = document.querySelector('[data-ck="adepi"]'); return b ? b.closest('.ck').textContent : ''; });
  // Blue, 28 Dec: "also on days with events like thief hunt, celia’s, pandemic. add it to their lists"
  { const D = {}; for (const k of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02', '2027-01-04', '2027-01-06', '2027-01-08']) D[k] = await p.evaluate(k => window.bhqCkTest(k), k);
    const has = (k, id) => D[k].ids.includes(id), wk = k => D[k].wt, ev = ['celia', 'pandemic', 'thief', 'thiefshop'];
    const want = k => { const d = new Date(k + 'T00:00:00Z').getUTCDay(), w = wk(k); return ev.filter(id => id === 'celia' ? w === 'pandemic' && (d === 1 || d === 2) : id === 'pandemic' ? w === 'pandemic' && d >= 3 && d <= 5 : id === 'thief' ? w === 'thief' && d >= 3 && d <= 5 : w === 'thief' && d === 5); };
    const bad = Object.keys(D).filter(k => ev.filter(id => has(k, id)).join() !== want(k).join());
    ok(!bad.length && ev.every(id => Object.keys(D).some(k => has(k, id))) && has('2026-12-28', 'adepi') && !has('2026-12-29', 'adepi') && Object.keys(D).every(k => has(k, 'wblight')), 'every day has Fight at least one Wandering Blight; event days add Celia’s rallies (Mon–Tue), Pandemic Experience (Wed–Fri), Gold Thieves (Wed–Fri) and the Lion Coin shop (Fri) to My day: ' + (bad.join(', ') || Object.keys(D).map(k => k.slice(5) + ':' + wk(k)[0] + ev.filter(id => has(k, id)).length).join(' '))); }
  ok(sd === 1 ? /Open your Epigraph Chests/.test(ep) : !ep, 'DEN’s Monday Alliance Duel list has Open your Epigraph Chests, and no other day does (' + (ep.slice(0, 40) || 'none') + ')'); }
// Blue, 28 Dec: "on the list, have it update ppl’s task to plunder caravans from (kvk server)"
{ const r = await p.evaluate(() => window.bhqPlunderTest('371'));
  ok(/Plunder 4 caravans from server 371/.test(r), 'the plunder row names this week’s KvK server once it’s in This week: ' + r.slice(0, 60)); }
await p.click('[data-ck="stam"]'); await p.waitForTimeout(500);
let c1 = DB.timers.find(t => t.username === 'farmiwwwa' && /^(376|402): ⚡ Stamina ready$/.test(t.label));
ok(c1 && c1.ping_at === c1.ends_at && Math.abs(Date.parse(c1.ends_at) - Date.now() - 4 * 36e5) < 15e3 && (await p.getAttribute('[data-ck="stam"]', 'aria-pressed')) === 'true', 'ticking Stamina ticks it and sets a 4 h ping on the server');
const stRow = async () => p.evaluate(() => document.querySelector('[data-ck="stam"]').closest('.ck').textContent);
ok(/Ready again/.test(await stRow()) && /[34]h/.test(await stRow()), 'a ticked timed row shows when it’s ready again');
await p.click('[data-ck="donate"]'); await p.waitForTimeout(500);
const dn = DB.timers.find(t => t.username === 'farmiwwwa' && /^(376|402): 🏛️ Alliance tech donation ready$/.test(t.label));
ok(dn && Math.abs(Date.parse(dn.ends_at) - Date.now() - 6 * 36e5) < 15e3, 'ticking the alliance tech donation sets a 6 h ping');
await p.click('[data-ck="stam"]'); await p.waitForTimeout(500);
ok(DB.timers.every(t => !(t.username === 'farmiwwwa' && /^(376|402): ⚡ Stamina ready$/.test(t.label))) && (await p.getAttribute('[data-ck="stam"]', 'aria-pressed')) === 'false', 'tapping a ticked timed row unticks it and takes its ping away');
await p.click('[data-ck="stam"]'); await p.waitForTimeout(500);
ok(DB.timers.filter(t => t.username === 'farmiwwwa' && /Stamina ready/.test(t.label)).length === 1, 'ticking again sets one ping (no doubles)');
ok(await noSide(p), 'checklist with timed rows fits 320 px'); await p.screenshot({ path: shots + '/m-timed.png', fullPage: true });
await subTo(p, 'today', 'timers');
await p.screenshot({ path: shots + '/m-timers.png', fullPage: true });
ok(await noSide(p), 'Today with timers fits 320 px');
await tabTo(p, 'me');
await p.click('[data-mbk="safehouse"]'); await p.fill('#mbs', 'Spam in chat'); await p.fill('#mbb', 'Someone keeps spamming alliance chat.'); await p.click('#mbf button[type=submit]'); await p.waitForTimeout(500);
await p.click('[data-mbk="safehouse"]'); await p.check('[data-mb="lead"]'); await p.fill('#mbs', 'Leader issue'); await p.fill('#mbb', 'A leader was rude to me.'); await p.click('#mbf button[type=submit]'); await p.waitForTimeout(500);
ok(await p.isVisible('[data-push="on"]') || /Home Screen|can’t get/.test(await txt(p)), 'Notifications card shows');
// Blue, 28 Dec: double dip pings (on/off) and quiet hours ("aka 9pm-9am do not disturb")
if (await p.isVisible('[data-push="on"]')) { ok(!!(await p.$('#notif [data-pt="dd"]')) && !(await p.isChecked('#notif [data-pt="dd"]')) && !!(await p.$('#notif [data-qf]')) && await p.isDisabled('#notif [data-qt]') && /Quiet hours for double dip pings/.test(await p.textContent('#notif')), 'Notifications: ✨ Double dip rounds (off to start) and 🌙 quiet hours, Off to start');
  await p.selectOption('#notif [data-qf]', '21'); await p.waitForTimeout(100);
  ok(!(await p.isDisabled('#notif [data-qt]')) && await p.inputValue('#notif [data-qt]') === '9' && await noSide(p), 'picking a From hour opens the To hour (9 to start), fits 320 px'); }
ok(!(await p.$('[data-joint]')), 'one alliance: no 🔗 both-alliances switch');
ok(await p.isVisible('#unf') !== null, 'Account card shows');
await p.click('[data-av="rat"]'); await p.waitForTimeout(300);
ok(await p.isVisible('.who .wav'), 'picked an avatar and it shows in the header');
await p.screenshot({ path: shots + '/m-me.png', fullPage: true });
ok(await noSide(p), 'member Me fits 320 px');
await tabTo(p, 'alliance'); ok(!/Who does what/.test(await txt(p)) && !/Diplomat/.test(await txt(p)), 'members don’t see who holds which R4 role');
// Blue, 22 Dec: a button everyone sees with the top 10 guard picks by main-squad might
ok(await p.isVisible('.gpk > summary') && /Top 10 guard picks/.test(await p.textContent('.gpk > summary')), 'members see 🛡️ Top 10 guard picks on the Caravan card');
await p.click('.gpk > summary'); await p.waitForTimeout(150);
{ const g = await p.$$eval('.gpl li', l => l.map(x => x.textContent)); ok(g.length === 10 && g.every(x => /\d(\.\d)?[MB]$/.test(x.trim())), 'it lists 10 players with their squad might'); }
ok(await noSide(p), 'guard picks fit 320 px'); await p.screenshot({ path: shots + '/m-guards.png', fullPage: true });
await tabTo(p, 'me');
{ const bb = await p.evaluate(() => JSON.parse(localStorage.getItem('bhq.bb.v1') || 'null')); const a0 = bb && Object.values(bb.accs)[0];
  ok(!!(a0 && a0.uid && a0.sq.length && a0.sq[0][1].length && typeof a0.sq[0][1][0][1] === 'number'), 'Battle Builder hand-off holds the member’s squads');
  ok(await p.isVisible('a[href*="battle-builder"]'), 'Me links to the Battle Builder'); }
ok(await p.evaluate(() => [...document.querySelectorAll('#nav button')].every(b => b.scrollWidth <= b.clientWidth + 1) && document.getElementById('nav').scrollWidth <= document.getElementById('nav').clientWidth + 1), 'member bottom bar fits 320 px');
await tabTo(p, 'guides');
for (let i = 0; i < 20 && !/PRSM only guide/.test(await p.textContent('#main')); i++) await p.waitForTimeout(150);
// Blue, 22 Dec: everything under her Discord forum tags (6+ guides), the other alliance's guides under "Other alliance guides", Leaders' guides for leaders only
// (25 Dec: + What to buy first, Alliance tech and Curios under Development, Royal City Scramble and Alliance Duel days 1 to 6 under Events, Raven Epigraphs under Squad Development)
// (28 Dec: Blue asked for more categories, so the tab has smaller sections; + her Coachman guide)
// (28 Dec batch 3: + Joy Multiplied, Rally guide, Finding good plunders, Claim Covert Ops fast, Low spender plan, and 5 leaders' setup guides)
const GC_ALL = 100; // 30 Dec: + Demon Blight; 30 Dec: Cheese Trap taken down (Blue: "it’s wrong"); 29 Dec: + Falcon Quests (in the Alliance Duel section); 28 Dec batch 4: + Warrior, Ranger, Big spender, Best team for each mode; batch 5: + Warlock squad, Hero skills, 18 heroes; 29 Dec: the last 13 heroes
ok((await p.$$('.gcard')).length === GC_ALL && (await p.$$('#gcat-duel .gcard')).length === 8 && (await p.$$('#gcat-team .gcard')).length === 13 && (await p.$$('#gcat-events .gcard')).length === 13 && (await p.$$('#gcat-kvk .gcard')).length === 2 && (await p.$$('#gcat-spend .gcard')).length === 6 && (await p.$$('#gcat-squad .gcard')).length === 9 && (await p.$$('#gcat-hero .gcard')).length === 31 && !!(await p.$('#gcat-tips [data-guide="ops-claim"]')) && !(await p.$('[data-guide$="-setup"]')) && !!(await p.$('#gcat-events [data-guide="rally-guide"]')) && !!(await p.$('#gcat-tips [data-guide="blues-hq"]')) && /Other alliance guides/.test(await p.textContent('#gcat-process')) && /PRSM only guide/.test(await p.textContent('#gcat-process')) && /Added by/.test(await p.textContent('#gcat-process')),
  'Guides: Blue’s Clues + both alliances’ guides, sorted into Events / Development / Processes, PRSM’s under Other alliance guides');
// Blue's AD day guides open from the AD & SB card on their own day (25 Dec: day 1 only so far)
{ const src = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok(src.includes("c.d >= 1 && typeof allG === 'function' ? allG().find(g => String(g.id).startsWith('duel-day-' + c.d + '-'))") && src.includes('data-guide="${esc(bgd.id)}">📘 Today’s AD guide</button>') && /id: 'duel-day-1-mon'/.test(src) && /id: 'duel-day-2-tue'/.test(src) && (await p.$$('[data-guide="duel-day-1-mon"]')).length === 1 && (await p.$$('[data-guide="duel-day-2-tue"]')).length === 1 && (await p.$$('[data-guide="duel-day-3-wed"]')).length === 1 && (await p.$$('[data-guide="duel-day-4-thu"]')).length === 1 && (await p.$$('[data-guide="duel-day-5-fri"]')).length === 1 && (await p.$$('[data-guide="duel-day-6-sat"]')).length === 1, 'Blue’s Alliance Duel day guides (all 6) are in Guides and open from the AD & SB card on their own day'); }
ok(!/Leaders only guide|Leaders’ guides/.test(await p.textContent('#main')) && !(await p.$('#gcat-lead')) && !(await p.$('[data-gadd]')), 'members don’t see Leaders’ guides or Add a guide');
ok(await p.evaluate(() => [...document.querySelectorAll('.gcat h2')].map(h => h.textContent.replace(/\s*\d+$/, '')).join('|')) === '⚔️ Alliance Duel and Survival Battle|🛡️ Alliance events|🎁 Other events|🎖️ KvK|🏗️ Building and research|🪖 Troops and battles|🛠️ Gear and curios|💎 Resources and spending|🧭 Handy tips|🥊 Squads|🦸 Heroes|⚡ Processes', 'the smaller sections, in order');
// Blue, 23 Dec: her new guide pictures, each with its description; Canyon lanes is for leaders only
ok(!(await p.$('[data-guide="canyon-lanes"]')) && !(await p.$('[data-guide="blues-hq-leaders"]')) && !(await p.$('[data-guide="alliance-research"]')) && !!(await p.$('#gcat-events [data-guide="celia"]')) && !!(await p.$('#gcat-kvk [data-guide="kvk-battle-day"]')), 'Blue’s new guides are in their categories, Canyon lanes and Alliance tech aren’t shown to members');
await p.click('#gcat-events [data-guide="celia"]'); await p.waitForTimeout(300);
ok(/rally Blights together/.test(await p.textContent('#gov .gbody')) && /guides\/celia\.jpg/.test(await p.getAttribute('#gov img.gfull', 'src')), 'a new guide opens with its description above the picture');
await p.click('[data-gclose]'); await p.waitForTimeout(150);
ok(await noSide(p), 'Guides fits 320 px');
// Blue, 28 Dec: a search bar at the top, sections that fold up, and asking for a guide / sharing a tip
await p.fill('#gq', 'undead'); await p.waitForTimeout(150);
{ const r = await p.evaluate(() => ({ vis: [...document.querySelectorAll('.gcard')].filter(x => !x.hidden && x.offsetParent).map(x => x.dataset.guide), secs: [...document.querySelectorAll('details.gcat')].filter(x => !x.hidden).map(x => x.dataset.sec), none: !document.getElementById('gnone').hidden }));
  ok(r.vis.includes('undead-siege') && r.vis.length < 10 && !r.none && r.secs.includes('team') && !r.secs.includes('kvk'), 'searching "undead" leaves only the matching guides and sections: ' + JSON.stringify(r)); }
await p.fill('#gq', 'qqzzxx'); await p.waitForTimeout(150);
ok(await p.isVisible('#gnone') && !(await p.$$eval('.gcard', xs => xs.some(x => !x.hidden))), 'a search with no match says so');
await p.fill('#gq', ''); await p.waitForTimeout(150);
ok(await p.$$eval('.gcard', xs => xs.every(x => !x.hidden)) && !(await p.isVisible('#gnone')), 'clearing the search shows every guide again');
await p.click('#gcat-duel > summary'); await p.waitForTimeout(150);
ok(!(await p.evaluate(() => document.getElementById('gcat-duel').open)) && await p.evaluate(() => JSON.parse(localStorage.getItem('bhq.gopen') || '{}').duel === 0), 'a section folds up with a tap and remembers it');
await tabTo(p, 'notices'); await tabTo(p, 'guides');
ok(!(await p.evaluate(() => document.getElementById('gcat-duel').open)) && await p.evaluate(() => document.getElementById('gcat-team').open), 'it stays folded after coming back, the rest stay open');
await p.click('[data-gfold="1"]'); await p.waitForTimeout(150);
ok(await p.$$eval('details.gcat', xs => xs.every(x => !x.open)) && /Open all sections/.test(await p.textContent('[data-gfold]')), 'Fold all sections folds them all');
await p.fill('#gq', 'coachman'); await p.waitForTimeout(150);
ok(await p.evaluate(() => document.getElementById('gcat-spend').open && !document.querySelector('[data-guide="coachman"]').hidden), 'a search opens the folded section with the match');
await p.fill('#gq', ''); await p.click('[data-gfold="0"]'); await p.waitForTimeout(150);
ok(await p.$$eval('details.gcat', xs => xs.every(x => x.open)), 'Open all sections opens them again');
ok(await noSide(p), 'Guides with search and fold buttons fits 320 px'); await p.screenshot({ path: shots + '/m-guides-search.png' });
await p.click('[data-gask="greq"]'); await p.waitForTimeout(400);
ok(await p.isVisible('#nav [data-tab="me"].on') && await p.isVisible('#mailbox [data-mbk="greq"].on') && /which guide you’d like/.test(await p.textContent('#mailbox')), 'Ask for a guide opens Me → Mailbox with it picked');
await p.fill('#mbs', 'Canyon lanes for members'); await p.fill('#mbb', 'Could we get one for members too?'); await p.click('#mbf button[type="submit"]'); await p.waitForTimeout(500);
ok(DB.box.length && DB.box[DB.box.length - 1].kind === 'greq', 'the guide request is sent as its own kind');
await tabTo(p, 'guides'); await p.click('[data-gask="tip"]'); await p.waitForTimeout(400);
ok(await p.isVisible('#mailbox [data-mbk="tip"].on'), 'Share a tip opens the Mailbox with Tips and advice picked');
// Blue, 28 Dec: "have a lil search tab at the top of the blues hq app so ppl can search stuff up if they can’t find it"
await tabTo(p, 'notices'); await p.click('#qsb'); await p.waitForTimeout(250);
ok(await p.isVisible('#qso') && await p.evaluate(() => document.activeElement && document.activeElement.id === 'qsi'), '🔍 in the header opens search, ready to type');
await p.fill('#qsi', 'gift'); await p.waitForTimeout(150);
ok(/Gift codes/.test(await p.textContent('#qso .qsres')) && /In the app/i.test(await p.textContent('#qso .qsres')), 'searching "gift" finds Gift codes');
ok(await noSide(p), 'search fits 320 px'); await p.screenshot({ path: shots + '/m-search.png' });
await p.click('#qso .qsr:has-text("Gift codes")'); await p.waitForTimeout(500);
ok(!(await p.isVisible('#qso')) && await p.isVisible('#nav [data-tab="alliance"].on') && !!(await p.$('#codes')) && await p.isVisible('a[href*="gevents.globallap.com/gamecode"]'), 'tapping it goes to Alliance → Codes, which has the redeem site button');
await p.click('#qsb'); await p.fill('#qsi', 'coachman'); await p.waitForTimeout(150);
await p.click('#qso [data-qsgo]:has-text("Coachman guide")'); await p.waitForTimeout(500);
ok(await p.isVisible('#gov') && /guides\/coachman\.jpg/.test(await p.getAttribute('#gov img.gfull', 'src')), 'a guide in the results opens straight away');
await p.click('[data-gclose]'); await p.waitForTimeout(150);
await p.click('#qsb'); await p.fill('#qsi', 'shops'); await p.waitForTimeout(150);
await p.click('#qso [data-qsgo]:has-text("Check the shops")'); await p.waitForTimeout(500);
ok(await p.isVisible('#nav [data-tab="today"].on') && !!(await p.$('.ck:has([data-ck="shops"]) [data-guide="shops"]')), 'a checklist result goes to that row, and Check the shops has the shop guide button');
ok(!!(await p.$('.ck:has([data-ck="wblight"]) [data-guide="rally-guide"]')), 'Fight at least one Wandering Blight has the rally guide button');
ok(!(await p.$('[data-ck="blight"]')) || !!(await p.$('.ck:has([data-ck="blight"]) [data-guide="demon-blight"]')), 'Hit the Demon Blight 10 times has the Demon Blight guide button (no row on Sundays)');
await p.click('#qsb'); await p.fill('#qsi', 'qqzzxx'); await p.waitForTimeout(150);
ok(/Nothing found/.test(await p.textContent('#qso .qsres')), 'no match says so'); await p.click('[data-qsclose]'); await p.waitForTimeout(150);
ok(!(await p.isVisible('#qso')), 'Close shuts search');
for (const t of ['notices', 'today', 'events', 'guides', 'alliance', 'me']) { await tabTo(p, t); ok(await p.locator('details.tipc').count() === 1 && !(await p.evaluate(() => document.querySelector('details.tipc').open)), `tip card folded at the bottom of ${t}`); }
await tabTo(p, 'guides');
await p.click('.gcard'); for (let i = 0; i < 20 && !(await p.evaluate(() => { const g = document.querySelector('#gov img.gfull'); return !!(g && g.complete && g.naturalWidth); })); i++) await p.waitForTimeout(200);
await p.waitForTimeout(400);
ok(await p.isVisible('#gov') && await p.evaluate(() => { const g = document.querySelector('#gov img.gfull'); return !!(g && g.naturalWidth > 500 && /\.jpg$/.test(g.src) && g.closest('.gfig.ok') && getComputedStyle(g).opacity === '1'); }), 'a guide opens full size (JPEG, shown once loaded): ' + await p.evaluate(() => { const g = document.querySelector('#gov img.gfull'); return g ? [g.naturalWidth, g.src.slice(-20), !!g.closest('.gfig.ok'), getComputedStyle(g).opacity].join(' ') : 'no img'; }));
await p.route('**/guides/crystal.jpg', r => r.abort()); await p.click('[data-gclose]'); await p.click('#gcat-team [data-guide="crystal"]');
for (let i = 0; i < 20 && !(await p.$('#gov .gfig.bad')); i++) await p.waitForTimeout(150);
ok(await p.isVisible('#gov .gfig.bad [data-gretry]') && await p.isVisible('#gov .gfig.bad a[href$="crystal.jpg"]') && await p.isVisible('#gov .gph'), 'a picture that can’t load shows its preview, Try again and Open it on its own');
await p.unroute('**/guides/crystal.jpg'); await p.click('#gov [data-gretry]');
for (let i = 0; i < 20 && !(await p.$('#gov .gfig.ok')); i++) await p.waitForTimeout(150);
ok(!!(await p.$('#gov .gfig.ok')) && !(await p.isVisible('#gov .gbad')), 'Try again loads it');
await p.click('[data-gclose]'); await p.click('.gcard'); await p.waitForTimeout(300);
await p.screenshot({ path: shots + '/m-guide.png' });
ok(!(await p.isVisible('#gov .gtr')), 'no translate steps in English');
await p.click('[data-gclose]'); ok(!(await p.isVisible('#gov')), 'guide closes');
// Blue, 22 Dec: on Undead Siege days, Events opens with Sir Cheddar's reminder; its tick is the same as the Today card's
{ await tabTo(p, 'events');
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('bhq.undpop.')) localStorage.removeItem(k); }); // earlier steps may have tapped Later on a real Undead day
  const pop = async () => { await p.evaluate(() => { window.bhqUndeadTest = 1; }); await tabTo(p, 'today'); await tabTo(p, 'events'); const on = !!(await p.$('#undpop')); return on; };
  ok(await pop() && /Sir Cheddar/.test(await p.textContent('#undpop')) && /Undead Siege today/.test(await p.textContent('#undpop')) && await noSide(p), 'Events shows Sir Cheddar’s Undead Siege reminder on Undead days');
  await p.screenshot({ path: shots + '/undead-pop.png' });
  await p.click('#undpop [data-undpop]'); await p.waitForTimeout(100);
  ok(!(await p.$('#undpop')) && !(await pop()), 'Later hides it for the rest of the day');
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('bhq.undpop.')) localStorage.removeItem(k); });
  ok(await pop(), 'it comes back on a new day (or phone)');
  const ev = await p.evaluate(() => window.bhqUndeadDay());
  await p.click('#undpop [data-pick]'); for (let i = 0; i < 30 && !DB.picks.some(x => x.u === 'farmiwwwa' && x.event === ev); i++) await p.waitForTimeout(100);
  ok(DB.picks.some(x => x.u === 'farmiwwwa' && x.event === ev && x.choice === 'y') && !(await pop()), 'ticking it in the pop-up ticks My squads are on my walls (same tick as the Today card)');
  await p.evaluate(() => { window.bhqUndeadTest = 0; }); DB.picks = DB.picks.filter(x => x.event !== ev); }
// Blue, 24 Dec: "add an option where u can select what level you did of pandemic and then also click when you’ve completed it. it should come up with a pop up at reset on the last day of the event. in the events tab"
{ await subTo(p, 'events', 'today'); // pick the section first: the pop-up covers the section tiles
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('bhq.panpop.')) localStorage.removeItem(k); window.bhqPanTest = 'last'; }); await tabTo(p, 'today'); await tabTo(p, 'events');
  ok(!!(await p.$('#panpop')) && /Sir Cheddar/.test(await p.textContent('#panpop')) && !!(await p.$('#pancard')) && await noSide(p), 'on Pandemic Experience’s last day, Events → Today has the 🧬 card and Sir Cheddar asks which level you did');
  await p.screenshot({ path: shots + '/pandemic-pop.png' });
  ok(await p.$eval('#panpop [data-pandone]', b => b.disabled), 'Completed waits until a level is in');
  await p.$eval('#panpop [data-panlv]', i => { i.value = '7'; i.dispatchEvent(new Event('change', { bubbles: true })); }); for (let i = 0; i < 30 && !DB.picks.some(x => x.u === 'farmiwwwa' && x.event === 'pandemic'); i++) await p.waitForTimeout(100);
  ok(DB.picks.some(x => x.u === 'farmiwwwa' && x.event === 'pandemic' && x.choice === 'L7'), 'putting in the level saves it');
  await p.click('#panpop [data-pandone]'); for (let i = 0; i < 30 && !DB.picks.some(x => x.u === 'farmiwwwa' && x.choice === 'L7d'); i++) await p.waitForTimeout(100);
  ok(DB.picks.some(x => x.u === 'farmiwwwa' && x.event === 'pandemic' && x.choice === 'L7d') && !(await p.$('#panpop')) && /Completed/.test(await p.textContent('#pancard')), 'ticking it saves Completed, closes the pop-up, and the card shows ✅ Completed');
  await p.evaluate(() => { window.bhqPanTest = 0; }); DB.picks = DB.picks.filter(x => x.event !== 'pandemic'); await tabTo(p, 'today'); }
await tabTo(p, 'events'); ok((await p.$$('.gch')).length > 0, 'Events links to guides');
await tabTo(p, 'today'); await subTo(p, 'today', 'day');
ok(await p.evaluate(() => { const cs = [...document.querySelectorAll('section.card')], i = cs.findIndex(x => x.querySelector('.ck')); return i >= 0 && i <= 2; }), 'checklist sits near the top of Today');
// Blue, 23 Dec: "put all the event stuff in “today” into events. in the relevant section"
// 24 Dec: "add the duel and survival battle tab to “today” instead of events"
ok(await p.evaluate(() => !document.querySelector('#main .rds, #main .hero') && !!document.querySelector('.subnav [data-sub="today|day"].on') && !!document.querySelector('.subnav [data-sub="today|duel"]') && !document.querySelector('[data-sub="events|duel"]') && !!document.querySelector('#main .evp')), 'Today opens on ✅ My day (no duel or SB cards), with a ⚔️ AD & SB tile and a line that opens Events');
await p.click('#main .evp'); await p.waitForTimeout(250);
ok(await p.evaluate(() => !!document.querySelector('.subnav [data-sub="events|today"].on') && !!document.querySelector('#main .wk.one')), 'that line opens Events → Today');
await subTo(p, 'today', 'duel');
ok(await p.evaluate(() => { const cs = [...document.querySelectorAll('#main section.card')]; return cs[0] && cs[0].matches('.hero') && cs.findIndex(x => x.querySelector('.rds')) === 1; }), 'Today → AD & SB: the AD plan, then the speedup rounds');
ok(await p.evaluate(() => { const on = document.querySelector('.rd.on'); return !on || /Next round/.test(on.textContent) && /in \d/.test(on.querySelector('.rnx').textContent); }), 'a live SB round also says when the next one starts');
ok(await noSide(p), 'AD & SB fits 320 px'); await p.screenshot({ path: shots + '/m-duelsb.png', fullPage: true });
await subTo(p, 'today', 'day');
// Blue, 23 Dec: the checklist's categories, lines taken out and moved, the garrison tip, and lines that open their tab
{ const lbls = await p.$$eval('#main .card .lbl', xs => xs.map(x => (x.querySelector('.lbn') || x).textContent.trim()));
  const txt = await p.evaluate(() => [...document.querySelectorAll('#main .ck .ckt')].map(x => x.textContent.trim()).join('|'));
  const order = ['Leaders', 'General', 'Every few hours', 'Start of the day', 'Alliance', 'Alliance Duel', 'Survival Battle', 'Events', 'KvK', 'When you can', 'Before you log off'];
  const inOrder = lbls.every((l, i) => i === 0 || order.indexOf(l) > order.indexOf(lbls[i - 1])) && lbls.every(l => order.includes(l));
  const grpOf = async name => p.evaluate(n => { const c = [...document.querySelectorAll('#main .ck')].find(x => x.querySelector('.ckt').textContent.trim().startsWith(n)); if (!c) return ''; let e = c; while (e && !e.classList.contains('lbl')) e = e.previousElementSibling; return e ? (e.querySelector('.lbn') || e).textContent.trim() : ''; }, name);
  ok(inOrder && lbls.includes('General') && lbls.includes('Start of the day') && lbls.includes('Alliance') && lbls.includes('When you can') && lbls.includes('Before you log off') && !lbls.includes('At set times') && !lbls.includes('Any time today'), 'checklist categories in Blue’s order: ' + lbls.join(' / '));
  ok(!/Set Cheese Thief|chests and diamonds|Check Survival Battle|Check today’s events|^Check mail$/m.test(txt.split('|').join('\n')), 'set cheese, chests and diamonds and Check Survival Battle are gone');
  ok(await grpOf('Read notices and mail') === 'Start of the day' && await grpOf('Send out covert ops') === 'Start of the day' && await grpOf('Jump on the alliance caravan') === 'Alliance' && await grpOf('Donate to alliance tech') === 'Alliance' && await grpOf('Claim alliance gift points') === 'Alliance'
    && await grpOf('Like the top players in the arena') === 'General' && await grpOf('Complete arena challenges') === 'General' && await grpOf('Dismantle gear') === 'When you can' && await grpOf('Attempt explorer camp levels') === 'When you can' && await grpOf('Check the shops') === 'When you can'
    && (!/Keep the construction queue/.test(txt) || await grpOf('Keep the construction queue') === 'Alliance Duel') && await grpOf('Organise minister titles') === 'Alliance Duel' && await grpOf('Send squads out gathering') === 'Before you log off' && (await p.isVisible('#nav [data-tab="lead"]') ? lbls[0] === 'Leaders' && await grpOf('Check the Leadership tab') === 'Leaders' && txt.startsWith('Check the Leadership tab') : !lbls.includes('Leaders') && !/Check the Leadership tab/.test(txt)),
    'each line sits in its category, and leaders start with Check the Leadership tab');
  // Blue, 28 Dec: "have an alliance duel list where it’s everything that helps get points for the whole day. and then a survival battle list that updates every 4 hrs"
  { const sp = await p.evaluate(() => { const L = [...document.querySelectorAll('#main .card .lbl')], at = n => L.find(x => (x.querySelector('.lbn') || x).textContent.trim() === n);
      const rows = l => { const out = []; let e = l && l.nextElementSibling; while (e && !e.classList.contains('lbl')) { if (e.matches('.ck')) out.push(e.querySelector('[data-ck]').dataset.ck); e = e.nextElementSibling; } return out; };
      const ad = at('Alliance Duel'), sb = at('Survival Battle'); return { ad: rows(ad), sb: rows(sb), adx: ad ? ad.textContent : '', sbx: sb ? sb.textContent : '' }; });
    ok(sp.ad.includes('minister') && sp.ad.some(x => /^ad\d$/.test(x)) && sp.sb.length === 1 && /^sbr[0-5]-[a-z]+$/.test(sp.sb[0]) && /·/.test(sp.adx) && /\d\d:\d\d–\d\d:\d\d/.test(sp.sbx), 'Alliance Duel list (minister + today’s duel steps) and a Survival Battle list with only the round on now: ' + JSON.stringify(sp)); }
  const tipOf = async id => p.evaluate(i => { const b = document.querySelector(`.ck [data-tip="${i}"]`); if (b) b.click(); return 1; }, id);
  await tipOf('gather'); await p.waitForTimeout(200);
  ok(/you must keep that squad at your sanctuary\. Don’t send it out to gather if you need reinforcements/.test(await p.textContent('#main')), 'Send squads out gathering has Blue’s garrison tip');
  await p.click('[data-ckopen^="evtab|"]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#nav [data-tab="events"].on') && await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('allianceapp.v1') || '{}'); return !!d.ticks && Object.keys(d.ticks.t || {}).some(x => x.endsWith(':evtab')); }), 'View the Events tab for today opens the Events tab and ticks itself');
  // ⏱️ next to each event: a ping 10 or 5 min before
  const ev = await p.$('#main .ev [data-evt]');
  if (ev) { const key = await ev.getAttribute('data-evt'); await ev.click(); await p.waitForTimeout(200);
    ok(await p.isVisible('#main li.evtm') && /Timer, ping me before it starts/.test(await p.textContent('#main li.evtm')), 'tapping ⏱️ next to an event shows 10 and 5 min buttons');
    const n0 = DB.timers.length; const b10 = await p.$(`#main li.evtm [data-evtm="${key}|10"]`); if (b10) { await b10.click(); await p.waitForTimeout(400); }
    const t = DB.timers[DB.timers.length - 1], [k, h] = key.split('|');
    ok(!!b10 && DB.timers.length === n0 + 1 && /^(376|402): /.test(t.label) && Date.parse(t.ends_at) - Date.parse(t.ping_at) === 10 * 6e4 && /✓ 10 min/.test(await p.textContent('#main li.evtm')), 'an event timer pings 10 minutes before it starts: ' + (t && t.label));
    ok(await noSide(p), 'Events tab with an event timer row fits 320 px'); await (await p.$('#main li.evtm')).screenshot({ path: shots + '/ev-timer.png' }); }
  else ok(true, 'no upcoming events to put a timer on right now');
  await tabTo(p, 'today'); }
const tipBtn = await p.$('.ck .ti'); if (tipBtn) { await tipBtn.click(); await p.waitForTimeout(150); const ah = await p.$('[data-askhelp]'); ok(!!ah, 'checklist tip has Ask for help'); if (ah) { await p.click('[data-askhelp]'); await p.waitForTimeout(300); ok((await p.inputValue('#mbs')).startsWith('Help with:'), 'Ask for help opens the Mailbox ready to send'); } }
await p.reload(); await p.waitForSelector('#nav button', { timeout: 15000 });
ok(await p.isVisible('.who b'), 'still logged in after reopening');
await ctx.close();

// 2) Blue
({ ctx, p } = await phone('blue'));
await login(p, 'blue', mem['blue'].pin); await close(p);
await mainSq(p, 'blue');
// Blue, 24 Dec: "where’s my 402 battle builder": her button opens her own copy with her saves
{ const href = await p.getAttribute('a.bbgo', 'href'), srv = (href.match(/#s(376|402)$/) || [])[1] || 'none';
  ok(href.startsWith('https://claude.ai/artifact/') && href.endsWith('#s' + srv) && new RegExp('Opens your ' + (srv === '402' ? 'PRSM' : 'DEN') + ' save').test(await p.textContent('.bbc')) && await p.isVisible('.bbc a[href*="battle-builder"]'), 'Blue’s Battle Builder button opens her own save for the alliance she’s on'); }
// Blue, 24 Dec: the Home Screen app kept an old version open. A newer ver.json makes it reload itself when it comes back to the screen
{ let seen = 0; await p.route('**/ver.json*', r => { seen++; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ built: 9e15 }) }); });
  const nav = p.waitForEvent('framenavigated', { timeout: 6000 }).then(() => true).catch(() => false);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(await nav && seen >= 1, 'a newer build makes the app reload itself when it comes back to the screen');
  await p.waitForLoadState('domcontentloaded'); await p.waitForTimeout(1200);
  seen = 0; const again = p.waitForEvent('framenavigated', { timeout: 2500 }).then(() => true).catch(() => false);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(!(await again) && seen >= 1, 'it reloads only once for the same build');
  await p.unroute('**/ver.json*'); await close(p); }
await tabTo(p, 'notices');
ok(/King · R5/.test(await p.textContent('.who')), 'Blue’s header says King · R5');
ok(await p.isVisible('#nav [data-tab="lead"]') && await p.isVisible('#nav [data-tab="logins"]'), 'Blue has Leaders and Logins');
// Blue, 24 Dec: "for me personally, can u make it so i dont get the same notifications twice for my servers"
await tabTo(p, 'me');
if (await p.isVisible('[data-push="on"]')) ok(await p.isVisible('[data-joint]') && await p.isChecked('[data-joint]') && /One notification for both alliances/.test(await txt(p)) && await noSide(p), 'two alliances: 🔗 One notification for both alliances, on by default');
else ok(/Home Screen|can’t get/.test(await txt(p)), 'two alliances: notifications can’t be turned on in this browser (switch not shown)');
await tabTo(p, 'notices');
await p.click('.pc summary'); await p.fill('#pct', 'Welcome to Blue’s HQ'); await p.fill('#pcb', 'Log in once and you stay logged in. Turn on notifications in Me.'); await p.check('[data-pc="urgent"]'); await p.check('[data-pc="all"]'); await p.click('#pcf button[type=submit]'); await p.waitForTimeout(600);
ok(/Welcome to Blue’s HQ/.test(await p.textContent('#main section.urgent')), 'Blue posted an urgent notice and it shows first');
await p.click('[data-pck="news"]'); await p.fill('#pct', 'S404 truce'); await p.fill('#pcb', 'Peace with 404 holds this week.'); await p.click('#pcf button[type=submit]'); await p.waitForTimeout(500);
ok(/Server news/.test(await txt(p)), 'server news section shows');
await p.screenshot({ path: shots + '/b-notices.png', fullPage: true });
ok(await noSide(p), 'Blue Notices fits 320 px');
ok(await p.evaluate(() => [...document.querySelectorAll('#nav button')].every(b => b.scrollWidth <= b.clientWidth + 1) && document.getElementById('nav').scrollWidth <= document.getElementById('nav').clientWidth + 1), 'Blue bottom bar fits 320 px');
await tabTo(p, 'lead');
// the leaders' tour shows on the first visit to the Leaders tab
ok(await p.isVisible('.tut') && /Welcome, leader!/.test(await p.textContent('.tut')), 'first visit to Leaders shows the leaders’ tour');
ok(await noSide(p), 'leaders’ tour fits 320 px'); await p.screenshot({ path: shots + '/b-ltour.png' });
let nL = 1; while (await p.isVisible('[data-tut="next"]') && nL < 20) { await p.click('[data-tut="next"]'); await p.waitForTimeout(80); nL++; }
ok(nL === 10 && /Tour/.test(await p.textContent('.tut')) && !/What’s new/.test(await p.textContent('.tut')), 'leaders’ tour has 10 steps, ends pointing at 🎓 Tour');
await p.click('[data-tut="done"]'); await p.waitForTimeout(150);
if (!globalThis.__wkT) { globalThis.__wkT = 1;
  // Blue, 22 Dec: "i want the info where we add our opponent and key information to be a lot more easily seen"
  ok(await p.evaluate(() => (document.querySelector('#main > :not(.banner)') || {}).id === 'wkb'), '🗓️ This week is the first card on the Leaders tab');
  ok(new Date(Date.now() - 72e5).getUTCDay() === 0 || (/Fill in This week/.test(await p.textContent('#wkb')) && /AD opponent/.test(await p.textContent('#wkb'))), 'This week is loud while the AD opponent is missing');
  ok(await p.evaluate(() => { const t = [...document.querySelectorAll('.lgrid .ltile')], w = new Set(t.map(x => Math.round(x.getBoundingClientRect().width))), h = new Set(t.map(x => Math.round(x.getBoundingClientRect().height))); return t.length >= 10 && w.size === 1 && h.size === 1; }), 'the leaders menu is a neat grid of same-size tiles');
  ok(await p.evaluate(() => { const a = [...document.querySelectorAll('#main > section, #main > details')], j = a.findIndex(x => x.querySelector('.lgrid')), i = a.findIndex(x => /Only you can/.test(x.textContent)); return j >= 0 && i > j; }), 'the 👑 Only you can card sits below the leaders menu');
  ok(await noSide(p), 'Leaders tab with This week fits 320 px'); await p.screenshot({ path: shots + '/b-lead-top.png' });
}
await tabTo(p, 'notices'); await tabTo(p, 'lead');
ok(!(await p.isVisible('.tut')), 'the leaders’ tour shows only once');
await p.click('[data-ltut]'); await p.waitForTimeout(150);
ok(await p.isVisible('.tut') && /Welcome, leader!/.test(await p.textContent('.tut')), '🎓 Tour opens it again'); await close(p);
// ❓ How to use Blue's HQ (p11.js): the ? button opens the wiki, with the tour inside it
const tourUp = async () => { await p.click('#help'); await p.waitForSelector('#hto [data-httour]'); await p.click('[data-httour]'); await p.waitForTimeout(150); };
{ await p.click('#help'); await p.waitForSelector('#hto .htr'); const HP = JSON.parse(fs.readFileSync(path.join(dir, 'howto/pages.json'), 'utf8')), al = HP.pages.DEN.length;
  ok(await p.locator('#hto .htr').count() >= al, `? lists all ${al} how-to pages`);
  const LP = JSON.parse(fs.readFileSync(path.join(dir, 'howto/lead.json'), 'utf8')), nl = await p.locator('#hto .htr[data-ht^="l-"]').count(), isL = !!(await p.$('#nav [data-tab="lead"]')); if (isL) await p.waitForSelector('#hto .htr[data-ht="l-tab"]');
  ok(isL ? await p.locator('#hto .htr[data-ht^="l-"]').count() >= LP.pages.DEN.length : nl === 0, `the leaders’ how-to pages are ${isL ? 'there for a leader' : 'not there for a member'}`);
  const lm = Object.entries({ DEN: '376', PRSM: '402' }).flatMap(([a, s]) => LP.pages[a].filter(x => x.w && !fs.existsSync(path.join(dir, 'howto/lead', s, x.id + '.webp'))).map(x => s + '/' + x.id)); ok(!lm.length, 'every leaders’ how-to picture is there ' + lm.join(', ')); ok(await noSide(p), 'how-to list fits 320 px'); await p.screenshot({ path: shots + '/m-howto.png' });
  const miss = Object.entries({ DEN: '376', PRSM: '402' }).flatMap(([a, s]) => HP.pages[a].filter(x => x.w && !fs.existsSync(path.join(dir, 'howto', s, x.id + '.webp'))).map(x => s + '/' + x.id)); ok(!miss.length, 'every how-to picture is there ' + miss.join(', '));
  let bad = []; for (const x of HP.pages.DEN) { await p.click(`#hto .htr[data-ht="${x.id}"]`); await p.waitForTimeout(40); if (!(await p.textContent('#hto .htp')).includes(x.h) || !(await noSide(p)) || !(await p.evaluate(() => { const b = document.querySelector('#hto .htb'); return b.scrollWidth <= b.clientWidth; }))) bad.push(x.id); await p.click('#hto .lobar [data-ht=""]'); }
  ok(!bad.length, 'each how-to page opens and fits 320 px ' + bad.join(', '));
  await p.click('#hto [data-htclose]'); ok(!(await p.isVisible('#hto')), 'Back closes the how-to pages'); }
await tourUp();
ok(/Welcome to Blue’s HQ!/.test(await p.textContent('.tut')), 'the how-to pages still open the members’ tour');
ok(await p.isVisible('[data-tutset="q"]') && await p.isVisible('[data-tutset="m"]'), 'the tour offers ⚡ Quick and 📖 Full');
ok(await noSide(p), 'tour choice fits 320 px'); await p.screenshot({ path: shots + '/m-tour0.png' });
{ const tsteps = async () => { const seen = []; let n = 1; seen.push(await p.textContent('.tut')); while (await p.isVisible('[data-tut="next"]') && n < 30) { await p.click('[data-tut="next"]'); await p.waitForTimeout(60); n++; seen.push(await p.textContent('.tut')); } return [n, seen.join(' ')]; };
  await p.click('[data-tutset="q"]'); await p.waitForTimeout(100);
  const [nq, tq] = await tsteps();
  ok(nq === 5 && /Add to Home Screen/.test(tq) && /Turn on notifications/.test(tq) && /Where things are/.test(tq), 'quick tour: 5 steps with Home Screen + notifications');
  await close(p); await tourUp();
  await p.click('[data-tutset="m"]'); await p.waitForTimeout(100);
  const [nf, tf] = await tsteps();
  ok(nf === 10 && /Add to Home Screen/.test(tf) && /Turn on notifications/.test(tf) && /gift codes/.test(tf), 'full tour: 10 steps with Home Screen + notifications');
  await close(p); }
ok(/Today’s jobs/.test(await txt(p)) && /At reset \(00:00\)/.test(await txt(p)), 'Leaders opens on Today’s jobs');
ok(/ready-made posts are only there to make it easier\. Use your own words/.test(await txt(p)), 'job board says leaders can use their own words');
ok(/Already automatic/.test(await txt(p)), 'job board says what is already automatic (🤖)');
{ const first = await p.$eval('.djh', e => e.dataset.plopen); await p.click('.djh'); await p.waitForTimeout(250);
  ok(await p.isVisible('.djb'), 'a job opens with its details');
  await p.click('.djb [data-plset$="|mine"]'); await p.waitForTimeout(400);
  ok(/is on it/.test(await txt(p)), 'a leader can take a job');
  await p.click('.djb [data-plset$="|done"]'); await p.waitForTimeout(400);
  ok(/1 of \d+ done/.test(await txt(p)) && /Done by/.test(await txt(p)), 'marking a job done counts it and says who');
  ok(DB.duty.some(r => r.state === 'done' && first.startsWith(r.day)), 'the tick saves for that day'); }
if (await p.$('.djb')) { await p.click('.djh[aria-expanded="true"]'); await p.waitForTimeout(150); }
if (await p.$('[data-plopen$="mail"]')) { await p.click('[data-plopen$="mail"]'); await p.waitForTimeout(250); ok(await p.isVisible('.djb .plbox') && /Mail/.test(await p.locator('.djb').innerText()), 'the daily mail job has copy-ready text'); await p.click('[data-plopen$="mail"]'); await p.waitForTimeout(150); }
ok(await noSide(p), 'job board fits 320 px');
await p.click('[data-plprev]'); await p.waitForTimeout(300);
const pv = await txt(p);
ok(/👀/.test(pv) && /Discord/.test(pv) && /daily mail/.test(pv) && /Leaders’ jobs/.test(pv), 'Preview the next reset shows posts, mails and jobs');
ok(await noSide(p), 'preview fits 320 px'); await p.screenshot({ path: shots + '/b-preview.png', fullPage: true });
ok(/once you turn on the new schedule posts/.test(pv), 'preview says the schedule’s Discord posts are off');
for (const on of [true, false]) { // the app has to keep what the server says about the schedule's Discord posts
  DB.dcplan = on; await p.reload(); await p.waitForSelector('#nav [data-tab="lead"]'); await p.waitForTimeout(900); await p.click('#nav [data-tab="lead"]'); await p.waitForTimeout(250); await p.click('[data-lsub="duty"]'); await p.waitForTimeout(250);
  if (on) { await p.click('[data-plprev]'); await p.waitForTimeout(300); const t = await txt(p); ok(/go out by themselves/.test(t) && !/once you turn on/.test(t), 'preview says they go out by themselves once they’re on'); await p.click('[data-plprev=""]'); await p.waitForTimeout(250); } }
await p.click('[data-plwk]'); await p.waitForTimeout(200);
ok(/This week/.test(await txt(p)) && await p.isVisible('#plw-ado'), 'This week card opens (on Sundays it fills in the week that starts then)'); ok(await noSide(p), 'This week fits 320 px');
{ const sd = new Date(Date.now() - 72e5).getUTCDay(), opts = await p.$$eval('#plw-sbl option', o => o.map(x => x.textContent)).catch(() => []); // Blue, 27 Dec: Sunday's blight event
  ok(sd === 0 || sd === 6 ? opts.join('|') === 'not known yet|Wandering Phantom|Shadow Blight' && /(Today|Tomorrow)’s blight event/.test(await txt(p)) : !opts.length, 'This week: Sunday blight picker on Saturday and Sunday only (' + opts.join('|') + ')'); }
{ // the planner on its own, the way the daily build runs it (no page needed)
  const { default: vm } = await import('node:vm'), src = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), cal = fs.readFileSync(path.join(dir, 'hq.html'), 'utf8');
  const a = cal.indexOf('const esc = '), b = cal.indexOf("// ---------- Blue's daily list ----------"), pa = src.indexOf('// <plan>'), pb = src.indexOf('// </plan>');
  const ctx = { noKvk: () => false, window: {}, Intl, Date, Math, JSON, String, Number, Object, Array, Set, Map, console }; vm.createContext(ctx);
  let su = [], mo = [];
  try { vm.runInContext(cal.slice(a, b) + '\n' + src.slice(pa, pb) + '\n;globalThis.__P = planDay; globalThis.__A = planAdTip; globalThis.__M = mailParts; globalThis.__PM = planMail; globalThis.__PN = planNote; globalThis.__L = planLinks;', ctx); su = ctx.__P('376', '2026-12-27').tasks; mo = ctx.__P('376', '2026-12-28').tasks; } catch (e) { console.log('  (planner: ' + e.message + ')'); }
  ok(su.some(t => t.id === 'carweek' && t.role === 'goddess' && t.slot === 'eod') && !mo.some(t => t.id === 'carweek'), 'Sunday has the Goddess’s weekly caravan roster job');
  let fr = [], fr2 = [];
  try { fr = ctx.__P('376', '2026-12-25', { gl: { raid: 'https://discord.com/channels/1/2' } }).posts; fr2 = ctx.__P('402', '2026-12-25', { gl: {} }).posts; } catch (e) { console.log('  (planner: ' + e.message + ')'); }
  ok(fr.some(p => p.id === 'raid' && p.at === 23 && p.b.includes('{{G:raid}}') && (p.need || []).includes('g:raid')) && !fr2.some(p => p.id === 'raid'), 'raid day post an hour before Saturday reset, only where there’s a raid guide');
  let om = null, km = null, ob = null;
  try { om = ctx.__P('402', '2026-12-28', { nokvk: true, ado: '405' }); km = ctx.__P('402', '2026-12-28', { nokvk: false, ado: '405', kvs: '401' }); ob = ctx.__P('402', '2027-01-02', { ph: 1 }); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
  ok(!!om && om.notices.some(n => n.id === 'ooc' && /^🌋 Origin of the Curse/.test(n.text) && /🩵 §S405§ 🩵 < click here to teleport/.test(n.text)) && !om.notices.some(n => /Kingdom War/.test(n.text)) && om.posts.find(p => p.id === 'reset').b.some(l => /Origin of the Curse this week/.test(l))
    && !!km && !km.notices.some(n => n.id === 'ooc') && km.notices.some(n => /^🏰 Kingdom War \(KvK\)/.test(n.text)), 'no-KvK weeks run the same drill with Origin of the Curse');
  ok(!!ob && ob.posts.find(p => p.id === 'reset').b.join('\n').includes('{{ooc}}• 🌋 {{T:ooc:Origin of the Curse}} rounds') && ob.tasks.some(t => t.id === 'oocres' && (t.need || []).includes('ooc')), 'the build marks Origin of the Curse lines for the server to keep only in no-KvK weeks');
  let e6 = null, e2 = null;
  try { e6 = ctx.__P('376', '2026-12-28', {}); e2 = ctx.__P('402', '2026-12-28', {}); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
  ok(!!e6 && e6.notices.find(n => n.id === 'ad').text.includes('UR epigraph shards score 1,125') && e6.mail.reset.some(l => /epigraph/.test(l)) && !!e2 && e2.notices.find(n => n.id === 'ad').text.includes('UR epigraph shards score 1,125'), 'DEN’s and PRSM’s Monday posts mention UR epigraph shards (402 has them since 1 Jan)');
  // Blue, 22 Dec: "the kingdom war notice is shit. i had a rlly good one before", "also the elixir poll. it was perfectly set up before", "put paragraph spaces between the notices too"
  let NL = [], mon = null;
  try { for (const sv of ['376', '402']) for (const k of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']) for (const X of [{ kvs: '401', ado: '405' }, { ph: 1 }, { nokvk: true, ado: '405' }]) NL.push(...ctx.__P(sv, k, X).notices); mon = ctx.__P('402', '2026-12-28', {}); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
  const badN = NL.filter(n => Buffer.byteLength(n.text) > 1000 || /^[-•] |\n[-•] /.test(n.text) || !/^\S+ [A-Z][a-z]/.test(n.text) || n.text.split('\n').some((l, i, a) => l.startsWith('» ') && a[i - 1] !== '') || !/\n» [A-Z]/.test(n.text));
  ok(NL.length > 30 && !badN.length && NL.find(n => n.id === 'kw').text.includes('This week’s KvK opponent is:\n\n🩵 §S401§ 🩵 < click here to teleport'), 'notices use Blue’s layout: title, opening line, » headings, ・ bullets, a blank line between parts, 1,000 bytes max' + (badN.length ? ' · ' + badN[0].id : ''));
  // Blue, 28 Dec: "if i haven’t put the AD or kvk opponent in, don’t add it" and "that thing surrounding the times looks stupid" ("just bold the letters")
  { let e = null, f = null, ph = '', ob = null; try { e = ctx.__P('402', '2026-12-28', {}); f = ctx.__P('402', '2026-12-28', { kvs: '401', ado: '405' }); ph = ctx.__P('402', '2026-12-28', { ph: 1 }).posts.find(p => p.id === 'reset').b.join('\n'); ob = ctx.__P('402', '2027-01-04', { nokvk: true }); } catch (x) { console.log('  (opponents: ' + x.message + ')'); }
    const em = e ? e.mail.reset.join('\n') + e.notices.map(n => n.text).join('\n') : 'x', fm = f ? f.mail.reset.join('\n') : '', om = ob ? ob.mail.reset.join('\n') + ob.notices.map(n => n.text).join('\n') + ob.posts.map(p => p.b.join('\n')).join('\n') : 'x';
    ok(!/opponent: server|opponent is|server …|§S…/.test(em) && /plunder caravans from the KvK server/.test(em) && /- Kingdom War opponent: server 401\n- Alliance Duel opponent: server 405/.test(fm) && /plunder caravans from server 401/.test(fm)
      && ph.includes('🏰 Kingdom War this week{{?kvs}}: server {{kvs}}{{/}}.{{?ado}} Alliance Duel opponent: server {{ado}}.{{/}}') && !/opponent: server|opponent is/.test(om), 'the KvK and AD opponents only show once a leader has put them in (posts, mails, notices)'); }
  { let all = ''; try { for (const sv of ['376', '402']) for (const k of ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']) all += JSON.stringify(ctx.__P(sv, k, { ph: 1 })) + JSON.stringify(ctx.__P(sv, k, {})); } catch (x) { console.log('  (times: ' + x.message + ')'); }
    ok(all.length > 1000 && !/⤷|ˎˊ˗|˚₊‧/.test(all) && /\*\*\d\d:\d\d\*\*/.test(all), 'times and days in posts are plain bold, no symbols around them'); }
  // Blue, 28 Dec: separate Cheese Thief and Undead Siege jobs; the Hunt Battle job says when to schedule it for
  { let wk = []; try { for (const sv of ['376', '402']) for (const k of ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']) wk.push(ctx.__P(sv, k, {})); } catch {}
    const lc = wk.flatMap(x => x.tasks).filter(t => t.id === 'lvls'), lu = wk.flatMap(x => x.tasks).filter(t => t.id === 'lvlu'), hs = wk.flatMap(x => x.tasks).filter(t => t.id === 'huntsched');
    ok(lc.length && lc.length === lu.length && lc.every(t => t.t === 'Set the next Cheese Thief') && lu.every(t => t.t === 'Set the next Undead Siege' && /48-hour cooldown/.test(t.more)), 'setting Cheese Thief and setting Undead Siege are separate jobs');
    ok(hs.length && hs.every(t => /Tuesday 17:00 server time/.test(t.t) && /Tuesday at 17:00 server time/.test(t.more)), 'the Hunt Battle job says to schedule it for Tuesday 17:00 server time (' + hs.length + ')'); }
  const ep = mon && mon.tasks.find(t => t.id === 'elipoll');
  ok(!!ep && ep.copy[0].text.startsWith('ELIXIR - Vote for every time you can make. You still need to sign up in game.\n\n○ 09:00\n○ 09:00 (sub)') && ep.copy[0].text.endsWith('○ 23:00 (sub)') && /Multiple choice, Public \(not anonymous\), open for 48 hours/.test(ep.more) && !mon.notices.some(n => n.id === 'eli2'), 'Monday’s Elixir time poll is Blue’s own (wording, reserves, settings)');
  ok(!!su && su.some(t => t.id === 'carweek' && t.carpic) && src.includes('data-plcarpic'), 'Sunday’s caravan roster job opens the weekly caravan picture');
  const cel = NL.find(n => n.id === 'celia');
  ok(!!cel && /Joining one doesn’t/.test(cel.text) && !/✏️/.test(cel.text), 'Celia’s Hunting Day notice says how it works (from Blue’s screenshots)');
  // Blue, 22 Dec: "this is how i want the dc ad update to look" (+ "it has a tip in there too")
  const ad = mon && mon.posts.find(p => p.id === 'adst');
  ok(!!ad && ad.t === '⚔️ AD UPDATE 🩵' && ad.b[0] === '\n**{{adst}}**' && ad.b[1] === '{{adtip}}' && /^\n\*Tomorrow: Territory Development\. Hold your .+[^.]\*$/.test(ad.b[2]), 'the AD update is Blue’s layout: title, blank line, bold status, tip, blank line, italic Tomorrow line: ' + (ad ? JSON.stringify(ad.b) : ''));
  ok(ctx.__A('push', 1) === 'Every point helps! Hero antitoxin will boost us today if you have no more raven items to contribute 🙂' && /^Keep scoring to stay ahead! .+🙂$/.test(ctx.__A('win', 2)) && /save your items for next week/.test(ctx.__A('gap', 3)), 'the AD tip matches Blue’s Monday post, and other days use their own line');
  // Blue, 22 Dec: "alliance duel update option: it’s a close one"
  ok(/close: 'It’s a close one in AD today'/.test(src) && /close: '🟡 It’s a close one'/.test(src) && /^Every point counts! .+🙂$/.test(ctx.__A('close', 2)), 'the AD update has a “close one” option');
  // Blue, 22 Dec: "make sure hunt battle text guide is accurate" (her guide picture: 1 player per Blight, 15 s there and 15 s back, no stats)
  { let hn = null; try { hn = ctx.__P('376', '2026-12-22', { ph: 1 }).notices.find(n => n.id === 'hunt'); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
    ok(!!hn && /Attack 1 at a time so everyone gets rewards/.test(hn.text) && /15 seconds there and 15 seconds back/.test(hn.text) && /red button in the top left/.test(hn.text) && !/Hit every Blight|Every wave has 30 Blights|5 times the Alliance Coins|always takes 15 seconds/.test(hn.text + cal), 'the Hunt Battle notice matches Blue’s guide in the app and her HQ'); }
  // Blue, 23 Dec: "add an emoji and make them seem friendlier ... don’t add a full stop at the end either. That goes for all posts and notices",
  // "none work on mail": two weeks of both alliances' posts, notices and mails
  { const dot = [], emo = []; let coach = '';
    for (const srv of ['376', '402']) for (let i = 0; i < 14; i++) {
      const k = new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10); let P = null;
      try { P = ctx.__P(srv, k, { kvs: '381', ado: '405', eli: '09:00 and 18:00' }); } catch (e) { dot.push(k + ' crashed: ' + e.message); continue; }
      for (const p of P.posts) for (const l of p.b.join('\n').split('\n')) if (/(?<![.…])\.\**\s*$/.test(l)) dot.push(p.id + ': ' + l);
      for (const n of P.notices) for (const l of n.text.split('\n')) if (/(?<![.…])\.\s*$/.test(l)) dot.push(n.id + ': ' + l);
      for (const x of ctx.__M(P.mail.reset).concat(ctx.__M(P.mail.eod))) { const L = x.split('\n'); // a line really ends where the next one is a new bullet, a heading, a blank or nothing (not a wrapped line)
        L.forEach((l, j) => { if (/(?!\u270F)\p{Extended_Pictographic}/u.test(l) || (/(?<![.…])\.\s*$/.test(l) && (L[j + 1] == null || /^(- |$|[A-Z0-9][A-Z0-9 ’'&:-]+$)/.test(L[j + 1])))) emo.push(l.slice(0, 90)); }); }
      for (const t of P.tasks) for (const c of t.copy || []) if (/^m/.test(c.k) && /(?!\u270F)\p{Extended_Pictographic}/u.test(c.text)) emo.push(t.id + ': ' + c.text.slice(0, 60));
      coach = coach || ((P.posts.find(p => p.id === 'coach') || {}).b || [''])[0]; }
    ok(!dot.length, 'no Discord post or notice line ends with a full stop' + (dot.length ? ` (${dot.length}) · ${dot[0]}` : ''));
    ok(!emo.length, 'mails have no emoji and no full stop at the end of a line' + (emo.length ? ` (${emo.length}) · ${emo[0]}` : ''));
    ok(/^Hey .+15 minutes, so please hop online 🩵$/.test(coach) && !/please be online/.test(src), 'the coachman post is friendlier: ' + coach); }
  // Blue, 23 Dec: "update the end of day mail to be something like this: We’re near the end of the day <3 / Some reminders: ..." with the Undead
  // and Cheese Thief review asks only when they ran for that alliance ("undead wasn’t on today on 402", "cheese didnt either")
  { let den = '', prsm = '', mon = '';
    try { den = ctx.__M(ctx.__P('376', '2026-12-22', { ph: 1 }).mail.eod).join('\n'); prsm = ctx.__M(ctx.__P('402', '2026-12-22', { ph: 1 }).mail.eod).join('\n'); mon = ctx.__M(ctx.__P('376', '2026-12-28', { ph: 1 }).mail.eod).join('\n'); } catch (e) { console.log('  (eod mail: ' + e.message + ')'); }
    ok(/^We’re near the end of the day <3\n\n» REMINDERS\n・ Hit Demon Blight all 10\n  times if you haven’t yet/.test(den) && /upload a screenshot of your battle report/.test(den.replace(/\s+/g, ' ')) && /rate Cheese Thief 1 and Undead Siege/.test(den.replace(/\s+/g, ' ')) && den.endsWith('\n\nSee you at reset! ʕ•́ᴥ•̀ʔっ♡') && prsm.endsWith('See you at reset! ʕ•́ᴥ•̀ʔっ♡'),
      'the end of day mail uses Blue’s layout and asks for Undead and Cheese reviews on DEN’s Undead day: ' + den.slice(0, 60));
    ok(!/Undead|Cheese/.test(prsm) && /If you did Cheese Thief 1 today, rate the level/.test(mon.replace(/\s+/g, ' ')) && !/Undead/.test(mon), 'no Undead or Cheese part when they didn’t run (PRSM 22 Dec), and a Cheese-only ask on a Cheese day without Undead'); }
  // Blue, 23 Dec: "don’t forget to remind people to donate to alliance tech at reset as part of mail"; and a mail part never starts
  // in the middle of a section (a heading stays with its bullets, a wrapped bullet stays whole)
  { const bad = []; let tech = 0, n = 0, split = 0;
    for (const srv of ['376', '402']) for (let i = 0; i < 14; i++) { const k = new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10); let P = null;
      try { P = ctx.__P(srv, k, { kvs: '381', ado: '405', eli: '09:00 and 18:00' }); } catch (e) { bad.push(k + ' crashed: ' + e.message); continue; }
      const ps = ctx.__M(P.mail.reset); n++; if (/» ALLIANCE TECH\n・ Don’t forget to donate to\n  alliance tech today/.test(ps.join('\n'))) tech++;
      for (const m of ['reset', 'eod']) ctx.__M(P.mail[m]).forEach((x, j, all) => { if (x.length > 1000) bad.push(`${srv} ${k} ${m} part ${j + 1} is ${x.length}`); if (j > 0 && /^(  |・ )/.test(x)) bad.push(`${srv} ${k} ${m} part ${j + 1} starts mid-section`);
        // Blue, 2 Jan: the (1/2) goes at the end of the mail, not the start
        if (/^\(\d/.test(x) || (all.length > 1 ? !x.endsWith(`\n\n(${j + 1}/${all.length})`) : /\(\d\/\d\)/.test(x))) bad.push(`${srv} ${k} ${m} part ${j + 1} of ${all.length} doesn’t end with its number`); if (all.length > 1) split++; }); }
    ok(tech === n && split && !bad.length, `every reset mail reminds people to donate to alliance tech (${tech}/${n}), and mail parts stay whole, under 1,000 and end with their number (${split})` + (bad.length ? ' · ' + bad[0] : '')); }
  // Blue, 23 Dec: her text symbols. "remove any invisible spacer characters (like the blank space before your ♡) first, as the notice
  // filter is stricter than alliance chat" and "stay consistent ... subheadings should always look the same. dot points etc."
  { const bad = [], SP = /[\u3164\u115F\u1160\uFFA0\u2800\u200B\u200C\u2060\uFEFF\u00AD]/, BOX = /[✧✦✩✰❥꒰꒱ᐟ૮ა]/;
    for (const srv of ['376', '402']) for (let i = 0; i < 14; i++) { const k = new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10); let P = null;
      try { P = ctx.__P(srv, k, { kvs: '381', ado: '405', eli: '09:00 and 18:00' }); } catch (e) { bad.push(k + ' crashed: ' + e.message); continue; }
      const mails = ['reset', 'eod'].flatMap(m => ctx.__M(P.mail[m])), notes = P.notices.map(n => n.text || '');
      for (const t of [...mails, ...notes]) for (const l of t.split('\n')) {
        if (SP.test(l) || BOX.test(l)) bad.push(`${srv} ${k} spacer or box symbol: ${l}`);
        if (/^[-•] /.test(l)) bad.push(`${srv} ${k} old bullet: ${l}`);
        if (/^>>|^[A-Z][A-Z ’:,0-9]+$/.test(l)) bad.push(`${srv} ${k} unmarked heading: ${l}`); } }
    let pm = '', pn = '';
    try { pm = ctx.__PM('KVK RESULT\n- We won ♥\nSee you at reset! \u3164♡\n▶ ⚠ 🩵'); pn = ctx.__PN({ t: '🧪 Test', lead: 'Hi\u3164 there', secs: [['Plan', ['one\u200B']]] }); } catch (e) { bad.push('helpers: ' + e.message); }
    ok(!bad.length && pm === '» KVK RESULT\n・ We won ♥\nSee you at reset! ♡\n▶ ⚠' && pn === '🧪 Test\n\nHi there\n\n» PLAN\n・ one',
      'mails and notices use » headings and ・ bullets (Blue: “the small dot points”), keep ♥ ▶ ⚠, and drop invisible spacers' + (bad.length ? ' · ' + bad[0] : ` · ${JSON.stringify(pm)}`)); }
  // Blue, 23 Dec: "you didn’t put the double dip times in the daily mail. always put the double dip times"
  { const bad = []; let n = 0;
    for (const srv of ['376', '402']) for (let i = 0; i < 14; i++) { const k = new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10), d = new Date(k + 'T12:00Z').getUTCDay(); let m = '';
      try { m = ctx.__M(ctx.__P(srv, k, { kvs: '381', ado: '405' }).mail.reset).join('\n').replace(/\n\(\d\/\d\)\n/g, '\n').replace(/\n {2}/g, ' '); } catch (e) { bad.push(k + ' crashed: ' + e.message); continue; }
      const has = /\n» DOUBLE DIP\n・ [A-Z][a-z]+ [A-Z][a-z]+: \d\d:00 to \d\d:00( and \d\d:00 to \d\d:00)? server time\n・ \S/.test(m);
      if (d >= 1 && d <= 6) { n++; if (!has) bad.push(`${srv} ${k} has no double dip times`); } else if (/DOUBLE DIP/.test(m)) bad.push(`${srv} ${k} has a double dip on a day without one`); }
    let wed = '', sat = ''; try { wed = ctx.__M(ctx.__P('376', '2026-12-23', {}).mail.reset).join('\n').replace(/\n {2}/g, ' '); sat = ctx.__M(ctx.__P('376', '2026-12-26', {}).mail.reset).join('\n').replace(/\n {2}/g, ' '); } catch (e) { /* counted above */ }
    // Saturday (DEN's 7 Day Plan): leftover speedups in the Build, Train and Tech rounds
    ok(n === 24 && !bad.length && /» DOUBLE DIP\n・ Technology Research: 04:00 to 08:00 server time\n・ Save your research speedups for this window so they count twice/.test(wed) && /» DOUBLE DIP\n・ Build Territory: 04:00 to 08:00 server time\n・ Leftover construction speedups count twice\n・ Train Soldiers: 08:00 to 12:00 server time\n・ Leftover training speedups count twice\n・ Technology Research: 12:00 to 16:00 server time\n・ Leftover research speedups count twice/.test(sat), `every AD day’s mail (Mon to Sat) has a » DOUBLE DIP part with the round times and what to use (${n})` + (bad.length ? ' · ' + bad[0] : '')); }
  // Blue, 22 Dec: "the links are too long. can't u tag the guides like #"
  { const m = /const planGTag = (\(name, u\) => \{.*?\});\n/.exec(src); let f = null; try { f = m && (0, eval)(m[1]); } catch (e) { console.log('  (gline: ' + e.message + ')'); }
    ok(!!f && f('Alliance Duel guide', 'https://discord.com/channels/1555/1570') === '<#1570>' && f('Cheese Thief guide', 'https://x.io/g.webp') === '[Cheese Thief guide](<https://x.io/g.webp>)', 'guide links in Discord posts are #tags (short named links for pictures)'); }
  // Blue, 23 Dec: "this is shockingly ugly. End of day reminder and daily mail to be done like this" (her template for the Discord posts)
  { let r = null, e = null; try { const P = ctx.__P('376', '2026-12-23', { ph: 1 }); r = P.posts.find(p => p.id === 'reset'); e = P.posts.find(p => p.id === 'eod'); } catch (x) { console.log('  (template: ' + x.message + ')'); }
    const b = r ? r.b.join('\n') : '', want = ['📅 · Wed 23 Dec', '\n⚔️ **AD day 3: Tech Research!**\n• Raven gear chests\n• Falcon Quests\n• Study Scrolls and research score today\n{{G:ad}}', '\n**🎯 Double dip:**\nTechnology Research rounds at **04:00**', '\n**On today**', '• 💰 {{T:thief:Thief Hunt}} (**Wednesday** to **Friday**)', '• 🏜️ {{T:canyon:Canyon Conquest}} round 1 of 5', '• 🧪 {{T:elixir:Elixir Scramble}} signups (⚠ last day ⚠)', '\n🐪 {{T:caravan:Alliance caravan}}\nCoachman: {{coachtag}}'];
    const miss = want.filter(w => !b.includes(w));
    ok(!!r && r.ch === 'mail' && (!e || e.ch === 'mail') && r.t === '# ‧˚ʚ Daily Mail ɞ˚‧｡' && !miss.length && !/G:blight|Thief Hunt is on this week/.test(b) && !!e && e.t === '# ‧˚ʚ End of Day ɞ˚‧｡' && /\*\*Before 19:00 server time\*\*\n• 🏜️ \{\{T:canyon:Canyon Conquest\}\}: press Edit Troop so your newest squad fights in today’s battle\n\n\*\*Before reset\*\*/.test(e.b.join('\n')), 'the daily and end of day Discord posts follow Blue’s template' + (miss.length ? ' · missing ' + JSON.stringify(miss[0]) : '')); }
  // Blue, 29 Dec: "make the truce poll go up today. 24 hrs": the AD truce poll is Tuesday's (job with a Copy per poll box), follow-up and agreement on Wednesday
  { let tue = null, wed = null, tj = [], wj = []; try { tue = ctx.__P('376', '2026-12-29', {}); wed = ctx.__P('376', '2026-12-30', {}); tj = tue.tasks; wj = wed.tasks; } catch (x) { console.log('  (truce: ' + x.message + ')'); }
    const rb = P => ((P && P.posts.find(p => p.id === 'reset')) || { b: [] }).b.join('\n'), tr = tj.find(t => t.id === 'truce');
    ok(/truce poll goes up in game today/.test(rb(tue)) && !/truce poll/.test(rb(wed)) && !!tr && tr.copy && /^Raid day truce with our Alliance Duel opponent/.test(tr.copy[0].text) && !wj.some(t => t.id === 'truce') && wj.some(t => t.id === 'trucefu') && wj.some(t => t.id === 'truceok'), 'the AD truce poll is on Tuesday (job with the poll to copy), follow-up and agreement on Wednesday'); }
  // Blue, 25 Dec: "@everyone for event announcements" + "i meant in prsm and den": the event alerts (1 hour and 10 minutes before) ping @everyone, the other posts don't (raid day's bubble checks already did)
  { const ev = [], other = []; try { for (const s of ['376', '402']) for (const k of ['2026-12-23', '2026-12-25', '2026-12-26', '2026-12-29']) for (const p of ctx.__P(s, k, {}).posts) (/^ev(60|10)-/.test(p.id) ? ev : other).push(p); } catch (x) { console.log('  (ping: ' + x.message + ')'); }
    ok(ev.length >= 8 && ev.every(p => p.ping === true) && ev.some(p => /^ev60-/.test(p.id)) && ev.some(p => /^ev10-/.test(p.id)) && other.length > 20 && other.every(p => !p.ping || /^bubble/.test(p.id)), `event alerts ping @everyone in DEN and PRSM (${ev.length} alerts), the other posts don't (${other.length}; raid day bubble checks already did)`); }
  // Blue, 2 Jan 2027: "make a separate channel for event announcements, have the announcements channel be for important stuff"
  { const ids = { evt: new Set(), ann: new Set() }; try { for (const s of ['376', '402']) for (let i = 0; i < 14; i++) for (const p of ctx.__P(s, new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10), { ph: 1 }).posts) if (ids[p.ch]) ids[p.ch].add(p.id.replace(/^(ev)\d+-.*/, '$1').replace(/[\d.]+$/, '')); } catch (x) { console.log('  (evt: ' + x.message + ')'); }
    const E = [...ids.evt].sort().join(), A = [...ids.ann].sort().join();
    ok(E === 'car,coach,eli,eliplans,eliteams,ev,sblcollect' && A === 'adst,bubble,kvkwhy,raid', `event posts go to event announcements (${E}), only important ones to #announcements (${A})`); }
  // Blue, 24 Dec: "usually i do my eod mail after this time. so if its before, add it. if its after, dont" (the Canyon Edit Troop line, battle at 19:00)
  { let th = [], tu = [];
    try { th = ctx.__P('376', '2026-12-24', { ph: 1 }).mail.eod; tu = ctx.__P('376', '2026-12-22', { ph: 1 }).mail.eod; } catch (e) { console.log('  (eod canyon: ' + e.message + ')'); }
    ok(th.includes('{{pre19}}- Press Edit Troop in Canyon Conquest before the 19:00 battle') && !tu.some(l => /Edit Troop/.test(l)) && /if \(l\.startsWith\('\{\{pre19\}\}'\)\) \{ if \(Date\.now\(\) >= at\(k, 19\)\.getTime\(\)\) return null; l = l\.slice\(9\); \}/.test(src), 'the end of day mail has the Canyon Edit Troop line on round days, only while it’s before 19:00 server time'); }
  // Blue, 24 Dec: "we need a post on thursdays from gow explaining how important kvk is, and then a poll about participation"
  { let th = null, fr = null, nk = null;
    try { th = ctx.__P('376', '2026-12-24', { ph: 1 }); fr = ctx.__P('376', '2026-12-25', { ph: 1 }); nk = ctx.__P('376', '2026-12-24', { nokvk: true }); } catch (e) { console.log('  (kvk thursday: ' + e.message + ')'); }
    const j = th && th.tasks.find(x => x.id === 'kvkwhy'), pp = th && th.posts.find(x => x.id === 'kvkwhy'), poll = j && j.copy.find(c => c.k === 'poll'), all = j ? [pp.t, ...pp.b, ...j.copy.map(c => c.text)].join('\n') : '';
    const nt = j && j.copy.find(c => c.k === 'n'), prsm = ctx.__P('402', '2026-12-24', { ph: 1 }).tasks.find(x => x.id === 'kvkwhy');
    ok(!!j && j.role === 'godofwar' && j.dc === 'kvkwhy' && !!pp && pp.auto === false && /^⚔ KvK starts Saturday at 12:00 server time 🩵\n\nKvK is the biggest event/.test(nt.text) && /as many DEN members in the top 100/.test(nt.text) && /as many PRSM members in the top 100/.test(prsm.copy.find(c => c.k === 'n').text) && /you must shield before it starts on Saturday$/.test(nt.text) && !/poll/i.test(all) && !poll && !/\?/.test(all) && !fr.tasks.some(x => x.id === 'kvkwhy') && !nk.tasks.some(x => x.id === 'kvkwhy'),
      'Thursday of a KvK week: the God of War posts why KvK matters (the poll is Tuesday now; not Fridays, not weeks without KvK)');
    // Blue, 28 Dec: "can we put on the poll on tuesdays (48 hrs) about kvk attendance"
    let tu = null, tn = null, mo = null; try { tu = ctx.__P('376', '2027-01-05', { ph: 1 }); tn = ctx.__P('376', '2027-01-05', { nokvk: true }); mo = ctx.__P('376', '2027-01-04', { ph: 1 }); } catch (e) { console.log('  (kvk poll: ' + e.message + ')'); }
    const tp = tu && tu.tasks.find(x => x.id === 'kvkpoll'), rs = tu ? tu.posts.find(x => x.id === 'reset').b.join('\n') : '';
    ok(!!tp && tp.role === 'godofwar' && /open for 48 hours/.test(tp.d || tp.note || JSON.stringify(tp)) && tp.copy[0].text === 'KvK attendance\n\n○ I’m in\n○ I can’t play, I’ll be shielded' && rs.includes('{{kw}}🗳️ The KvK attendance poll is up in game for 48 hours, so please vote before the end of Wednesday') && /POLL\n- KvK attendance poll is up in game for 48 hours/.test(tu.mail.reset.join('\n'))
      && !tn.tasks.some(x => x.id === 'kvkpoll') && !tn.mail.reset.join('\n').includes('KvK attendance') && !mo.tasks.some(x => x.id === 'kvkpoll'), 'Tuesday of a KvK week: God of War makes the 48-hour KvK attendance poll, and the reset post and mail mention it'); }
  // Blue, 22 Dec: "wdym send yours out that doesn’t make sense" (the 18:00 caravan post)
  { let cp = null; try { cp = ctx.__P('376', '2026-12-23', { ph: 1 }).posts.find(p => p.id === 'car'); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
    ok(!!cp && cp.t === '🐪 The caravan is set up' && cp.b.join(' ') === 'Jump on whenever you’re ready 🩵' && !/send yours/.test(src), 'the caravan post just says it’s set up, jump on'); }
  // Blue, 25 Dec: "make alllll the messages today christmas themed" (25 Dec server time only)
  { let x = null, y = null, z = null; try { x = ctx.__P('402', '2026-12-25', { ph: 1 }); y = ctx.__P('376', '2026-12-25', { ph: 1 }); z = ctx.__P('402', '2026-12-26', { ph: 1 }); } catch (e) { console.log('  (christmas: ' + e.message + ')'); }
    const fest = /🎄|🎁|❄️|⛄|🎅|✨/u, txt = p => [p.t, ...p.b].join('\n'), r = x && x.posts.find(p => p.id === 'reset'), e = x && x.posts.find(p => p.id === 'eod');
    const big = x ? x.notices.map(n => new TextEncoder().encode(n.text.replace(/§S(\d+)§/g, '<link=500&500&$1>S$1</link>')).length) : [];
    ok(!!r && r.t === '# ‧˚ʚ Christmas Daily Mail ɞ˚‧｡ 🎄' && /Merry Christmas, PRSM! /.test(r.b.join('\n')) && /Merry Christmas, DEN! /.test(txt(y.posts.find(p => p.id === 'reset')))
      && e.t === '# ‧˚ʚ Christmas End of Day ɞ˚‧｡ 🎄' && x.posts.every(p => fest.test(txt(p)) && !/🩵/.test(txt(p)) && !/\. \S+$/.test(p.b.join('\n')))
      && x.notices.every(n => /Merry Christmas everyone 🎁$/.test(n.text) && !/🩵/.test(n.text)) && Math.max(...big) <= 1000
      && x.tasks.filter(t => /^n-/.test(t.id)).every(t => t.copy[0].text === x.notices.find(n => 'n-' + n.id === t.id).text)
      && x.mail.reset[0] === '⋆˙⟡ Merry Christmas ⟡˙⋆' && x.mail.eod[0] === 'We’re near the end of Christmas Day <3' && x.mail.eod.at(-1) === 'Merry Christmas everyone ♡'
      && !z.posts.some(p => fest.test(txt(p))) && z.mail.reset[0] !== '⋆˙⟡ Merry Christmas ⟡˙⋆',
      'Christmas Day (25 Dec server time): every post, notice and mail gets a festive touch, notices stay under 1,000 bytes, other days are untouched'); }
  // Blue, 22 Dec: one-off events get a mail reminder on their last day (Strange Bazaar PRSM, Surprise Encounter DEN, until Sun 27 Dec)
  { let m1 = null, m2 = null, m0 = null; try { m1 = ctx.__P('402', '2026-12-27', { ph: 1 }).mail.reset.join('\n'); m2 = ctx.__P('376', '2026-12-27', { ph: 1 }).mail.reset.join('\n'); m0 = ctx.__P('402', '2026-12-26', { ph: 1 }).mail.reset.join('\n'); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
    ok(!!m1 && /STRANGE BAZAAR\n- Last day today/.test(m1) && !/SURPRISE ENCOUNTER/.test(m1) && /SURPRISE ENCOUNTER\n- Last day today\n- Do your free Encounter/.test(m2) && !/STRANGE BAZAAR/.test(m2) && !/STRANGE BAZAAR/.test(m0), 'one-off events get a last-day line in that alliance’s daily mail only'); }
  // Blue, 22 Dec: "add to say reset post to say if we’re attacking or defending"; Royal City "usually peaceful", troops to a gathering tile in the mud
  // Blue, 27 Dec: "add a post for sunday about alliance duel results"
  try { const sun = ctx.__P('376', '2027-01-03', {}), mon = ctx.__P('376', '2027-01-04', {}), tk = sun.tasks.find(t => t.id === 'adres');
    ok(!!tk && tk.slot === 'reset' && tk.role === 'manager' && tk.copy.length === 4 && tk.copy.some(c => c.k === 'dcwin' && /Alliance Duel results: we won this week\{\{\?ado\}\} against server \{\{ado\}\}\{\{\/\}\}!/.test(c.text)) && tk.copy.some(c => c.k === 'mlose' && /^» ALLIANCE DUEL RESULTS/.test(c.text) && !/\p{Extended_Pictographic}/u.test(c.text)) && !mon.tasks.some(t => t.id === 'adres'), 'Sunday: the Manager posts the Alliance Duel results (won or lost, Discord and mail), only on Sundays');
  } catch (e) { ok(false, 'Sunday duel results job: ' + e.message); }
  // Blue, 27 Dec: "stop doing the comment emoji it’s not landing"
  try { const all = []; for (const d of ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10']) for (const s of ['376', '402']) { const P = ctx.__P(s, d, { kvs: '401', ado: '403', eli: '18:00 and 23:00', nkvs: '399' }); all.push(...P.notices.map(n => n.text), ...P.tasks.flatMap(t => (t.copy || []).map(c => c.text))); }
    ok(all.length > 20 && !all.some(t => /Comment .{1,20} so (I|we) know|your fave emoji/.test(t)) && !all.some(t => /\n\s*$/.test(t)), 'no notice or copy text ends with the "Comment 🦙 so I know you’ve seen this" line any more (' + all.length + ' checked)');
  } catch (e) { ok(false, 'comment emoji line: ' + e.message); }
  // Blue, 27 Dec: "on sunday we actually know our kvk opponent so we can announce it now for next week"
  try { const ph = ctx.__P('402', '2027-01-03', { ph: 1 }), sv = ctx.__P('402', '2027-01-03', { nkvs: '399' }), sn = ctx.__P('402', '2027-01-03', {}), so = ctx.__P('402', '2027-01-03', { nnokvk: true }), mo = ctx.__P('402', '2027-01-04', { nkvs: '399' });
    const eod = ph.posts.find(p => p.id === 'eod'), nt = sv.notices.find(n => n.id === 'kvknext');
    ok(!!eod && eod.b.some(x => x.includes('🏰 This week’s KvK opponent: server {{nkvs}}')) && sv.mail.eod.some(x => x.includes('This week’s KvK opponent: server {{nkvs}}')) && !/Next week/.test(nt.text) && !!nt && nt.role === 'godofwar' && nt.text.includes('🩵 §S399§ 🩵 < click here to teleport') && /HOW TO EARN KVK POINTS/.test(nt.text) && Buffer.byteLength(nt.text) <= 1000 && sv.tasks.some(t => t.id === 'n-kvknext'), 'Sunday: 17:00 post and mail name this week’s KvK opponent (Blue: the week starts Sunday), and the God of War has its notice');
    ok(/✏️ Fill in this week’s KvK opponent/.test(sn.notices.find(n => n.id === 'kvknext').text) && !so.notices.some(n => n.id === 'kvknext') && !so.mail.eod.some(x => x.includes('{{nkvs}}')) && !mo.notices.some(n => n.id === 'kvknext'), 'Sunday KvK notice: asks for the opponent until it’s filled in, none in a No KvK week or on other days');
  } catch (e) { ok(false, 'Sunday next week’s KvK opponent: ' + e.message); }
  // Blue, 27 Dec: "this week, wandering blight is 376 and shadow blight is 402": Sunday's posts name the blight event leaders picked
  try { const ph = ctx.__P('376', '2027-01-03', { ph: 1 }), wa = ctx.__P('376', '2027-01-03', { sbl: 'Wandering Phantom', sbltip: 'Wandering Blights are all over the map, so join every rally you can' }), no = ctx.__P('402', '2027-01-03', {}), mo = ctx.__P('402', '2027-01-04', { ph: 1 });
    const rs = ph.posts.find(p => p.id === 'reset').b.join('\n'), wm = wa.mail.reset.join('\n'), nm = no.mail.reset.join('\n');
    ok(rs.includes('👻 {{sbl}} today. {{sbltip}}') && /👻 \{\{sbl\}\}/.test(rs.replace('👻 {{sbl}} today. {{sbltip}}', '')) && wm.includes('- Wandering Phantom today\n- Wandering Blights are all over the map') && nm.includes('- Blight event (Shadow Blight or Wandering Phantom) today') && !mo.posts.find(p => p.id === 'reset').b.join('\n').includes('{{sbl}}'), 'Sunday blight: the reset post leaves the name and tip for the server; the mail names the picked one, or both until it’s picked');
  } catch (e) { ok(false, 'Sunday blight: ' + e.message); }
  // Blue, 2 Jan 2027: "i wanna be able to select whether either has been agreed to as peaceful": 🕊️ ticks in This week (adp = AD raid day, kvp = KvK)
  try { const X = { kvs: '401', ado: '405', kside: 'defending', nkvs: '399' }, Y = { ...X, adp: true, kvp: true, nkvp: true }, D = ['2026-12-28', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
    const all = (d, x) => { const P = ctx.__P('376', d, x); return JSON.stringify([P.posts, P.mail, P.notices]); }, nt = (d, x, id) => ctx.__P('376', d, x).notices.find(n => n.id === id).text;
    const ph = ctx.__P('376', '2027-01-02', { ph: 1 }).posts.find(q => q.id === 'reset').b.join('\n'), on = nt('2027-01-02', Y, 'kvkpts'), off = nt('2027-01-02', X, 'kvkpts');
    ok(D.every(d => !/agreed/.test(all(d, X)) && /agreed/.test(all(d, Y))) && /\{\{\?adp\}\}🕊️ [^{]*\{\{ado\}\}[^{]*\{\{\/\}\}/.test(ph) && /\{\{\?kvp\}\} 🕊️ [^{]*\{\{kvs\}\}[^{]*\{\{\/\}\}/.test(ph), 'peaceful KvK or raid day: the posts, mails and notices say it only once it’s ticked');
    ok(/Displace enemy/.test(off) && !/Displace enemy|enemy city’s defence|anywhere else/.test(on) && /Royal City or a turret/.test(on) && D.every(d => ctx.__P('376', d, Y).notices.every(n => Buffer.byteLength(ctx.__L(n.text)) <= 1000)), 'a peaceful KvK’s notice leaves out the points for hitting their cities, and every notice still fits');
  } catch (e) { ok(false, 'peaceful ticks: ' + e.message); }
  let sat = null, satv = null, fri = null;
  try { sat = ctx.__P('402', '2027-01-02', { ph: 1 }); satv = ctx.__P('402', '2027-01-02', { kvs: '401', kside: 'defending' }); fri = ctx.__P('402', '2027-01-01', {}); } catch (e) { console.log('  (planner: ' + e.message + ')'); }
  ok(!!sat && sat.posts.find(p => p.id === 'reset').b.join('\n').includes('{{kw}}⚔️ KvK today{{?kside}}: we’re {{kside}}{{/}}{{?kvs}} against server {{kvs}}{{/}}') && satv.notices.some(n => n.id === 'kvkpts' && /and we’re defending 🩵/.test(n.text)) && !fri.tasks.some(t => t.id === 'kvkside') && satv.tasks.some(t => t.id === 'kvkside' && t.slot === 'reset') && /if \(d === 6 && !W\.nokvk && !W\.side\)/.test(src), 'Attacking or defending is only asked for from the Saturday reset (1 Jan: “we don’t know … til saturday reset”); the reset post, mail and KvK notice say it once it’s picked');
  ok(src.includes('Get points by sending your troops to a gathering tile in the mud') && src.includes('It’s usually peaceful') && !/breaking the NAP/.test(src) && satv.notices.some(n => n.id === 'kvkpts' && /Only mud tile attacks between us/.test(n.text) && !/✏️/.test(n.text) && Buffer.byteLength(n.text) <= 1000), 'Royal City: usually peaceful, troops to a gathering tile in the mud; only mud tile attacks on our server during Royal City and KvK');
  // Blue, 26 Dec: no "points stopped at reset" / 00:05 relocation / follow the plan; KvK starts at 12:00. 1 Jan: "don’t say how long they run for";
  // points from the game's Points Acquisition list
  ok(satv.notices.some(n => n.id === 'kvkpts' && /KvK starts at 12:00 server time\n/.test(n.text) && !/one kingdom wins/.test(n.text) && !/goes until one kingdom/.test(src) && /Displace enemy players’ cities/.test(n.text) && /Cursed Land/.test(n.text) && !/stopped at reset|00:05|relocation|Follow the KvK plan|assault/.test(n.text)), 'KvK notice: starts at 12:00 (no run time), points list from the game, no relocation times or plan line');
  ok(!/2 × 2 h/.test(src) && /'promote', 'Train Soldiers round: start promotions[^']*not collecting'/.test(src), 'training tip: start, claim, start again (no 2 × 2 h)');
}
{ const bx = await p.$$eval('#wkb .plck', l => l.map(x => { const i = x.querySelector('input').getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(x.lastChild); return [Math.round(i.width), Math.round(t.getBoundingClientRect().left - i.right)]; }));
  ok(bx.length === 3 && bx.every(([w, gap]) => w === 22 && gap < 16), 'the ticks in This week sit right beside their words (' + JSON.stringify(bx) + ')'); }
await p.fill('#plw-ado', '404'); await p.fill('#plw-kvs', '398'); await p.check('#plw-kvp'); await p.click('[data-plwsave]'); await p.waitForTimeout(400);
{ const wb = await p.textContent('#wkb'); ok(/KvK vs S398[^·]*🕊️ peaceful/.test(wb) && !/AD vs S404[^·]*peaceful/.test(wb), 'ticking 🕊️ Peaceful KvK shows on the card, for that opponent only');
  await p.click('#wkb [data-plwk]'); await p.waitForTimeout(200); ok(await p.isChecked('#plw-kvp') && !(await p.isChecked('#plw-adp')), 'the tick is still there when the card opens again'); await p.uncheck('#plw-kvp'); await p.click('[data-plwsave]'); await p.waitForTimeout(400); ok(!/peaceful/.test(await p.textContent('#wkb')), 'and it comes off again'); }
{ const wb = await p.textContent('#wkb'); ok(/AD vs S404/.test(wb) && /KvK vs S398/.test(wb) && !(await p.isVisible('#plw-ado')), 'saving This week closes it and the top card shows the opponents'); }
await p.click('[data-dhist]'); await p.waitForTimeout(400);
ok(/Duty history/.test(await txt(p)) && /✅ /.test(await txt(p)), 'Blue sees the duty history');
await p.fill('#dq', 'zzznobody'); await p.waitForTimeout(250); ok(/Nothing found/.test(await txt(p)), 'history search filters');
await p.screenshot({ path: shots + '/b-duty.png', fullPage: true });
await p.click('[data-lsub="inbox"]'); await p.waitForTimeout(300);
const ib = await txt(p);
ok(/Dark mode please/.test(ib) && /Leader issue/.test(ib) && /about a leader/.test(ib), 'Blue’s Mailbox shows the idea and the leader report');
await p.click('[data-ibopen]'); await p.fill('.ibf textarea', 'great idea, it’s on the list!'); await p.click('.ibf button[type=submit]'); await p.waitForTimeout(400);
ok(/Reply sent/.test(await txt(p)), 'Blue replied');
ok(await p.isVisible('[data-ibai]'), 'Prompt for Claude button on reports');
await p.screenshot({ path: shots + '/b-inbox.png', fullPage: true });
await p.click('[data-srv="376"]'); await p.waitForTimeout(600); await p.click('[data-lsub="roles"]'); await p.waitForTimeout(300); await p.click('[data-rledit]'); await p.waitForSelector('[data-rlsave]', { timeout: 8000 });
await p.check('[data-rlwho="diplomat|harvexter"]'); await p.check('[data-rlwho="recruiter|blankie"]');
await p.fill('#cq', mem.farmiwwwa.n.slice(0, 5)); await p.waitForTimeout(200); await p.check('[data-rlcouncil="farmiwwwa"]');
await p.screenshot({ path: shots + '/b-roles-edit.png', fullPage: true });
ok(await noSide(p), 'roles editor fits 320 px');
await p.click('[data-rlsave]'); await p.waitForTimeout(500);
ok(/✓ Saved/.test(await txt(p)), 'roles saved');
// Blue, 22 Dec: "council text is funny" (the names ran over the word Council)
ok(await p.evaluate(() => [...document.querySelectorAll('.role .rcn')].every(n => n.getBoundingClientRect().top >= n.previousElementSibling.getBoundingClientRect().bottom - 1)) && await p.isVisible('.role .rcn'), 'council names sit under the Council label');
await subTo(p, 'alliance', 'roles'); ok(/Diplomat/.test(await txt(p)) && /Council/.test(await txt(p)), 'Who does what shows the new roles');
ok(await p.$$eval('.role .pw.au', e => e.length) >= 4 && /Still by hand/.test(await p.$$eval('.role .pw.au', e => e.map(x => x.textContent).join(' '))), 'role cards say what is already automatic');
// Blue, 24 Dec: "gimme the option to say another leader finished a task, or that the leader allocated did"
{ await tabTo(p, 'lead'); await p.click('[data-lsub="duty"]'); await p.waitForTimeout(300);
  // today's own jobs only: a job carried over from yesterday drops off the list once it's ticked, so its "ticked by" line can't be read
  const ids0 = await p.$$eval('.dj:not(.done) .djh', e => e.map(x => x.dataset.plopen)), ids = ids0.filter(x => x && x.startsWith(sday())).length ? ids0.filter(x => x && x.startsWith(sday())) : ids0, id = ids[ids.length - 1];
  if (id) { await p.click(`[data-plopen="${id}"]`); await p.waitForTimeout(250); }
  const by = await p.$('.djb [data-plby]'); if (by) { await by.click(); await p.waitForTimeout(200); }
  const pick = await p.$$eval('.djb [data-plset*="|done|"]', e => e.map(x => x.dataset.plset));
  ok(!!id && !!by && pick.length >= 2 && await noSide(p), 'a job can be marked done by the leader it was given to or another leader (' + pick.length + ' choices), fitting 320 px');
  const v = pick[pick.length - 1], who = v.split('|')[3];
  if (v) { await p.click(`.djb [data-plset="${v}"]`); await p.waitForTimeout(400); }
  const row = DB.duty.find(r => r.task === v.split('|')[1] && r.state === 'done');
  ok(!!row && row.u === who && row.set_by === mem.blue.u && /ticked by Blue/.test(await txt(p)), 'it counts for that leader and says Blue ticked it: ' + (row ? row.u + ' / ' + row.set_by : 'no row'));
  const un = await p.$(`.djb [data-plset="${v.split('|').slice(0, 2).join('|')}||${who}"]`); if (un) { await un.click(); await p.waitForTimeout(400); }
  ok(!!un && !DB.duty.some(r => r.task === v.split('|')[1] && r.u === who && r.state === 'done'), '↩︎ Not done yet takes it back'); }
// Alliance tech (Leaders → Tech) and Stats
{ const RS = () => (DB.docs['376'] || {}).research, lvOf = () => ((RS() || { v: {} }).v.lv || {})['Research Speedup'] || 0, waitFor = async f => { for (let i = 0; i < 30 && !f(); i++) await p.waitForTimeout(150); };
  // Blue's DEN screenshots, 23 Dec: all 30 techs; levels saved under the app's old names carry over to the in-game names
  DB.docs['376'] = DB.docs['376'] || {}; DB.docs['376'].research = { v: { lv: { 'Garrison ATK & HP': 2, 'Coordinates Training': 4 } }, rev: 90 };
  await tabTo(p, 'lead'); await p.click('[data-lsub="tech"]'); await p.waitForTimeout(300);
  await p.click('[data-srv="376"]'); await p.waitForTimeout(600); // a server tap reloads everything from the server
  const tLv = n => p.$$eval('.tt', (ts, n) => { const t = ts.find(x => x.querySelector('b').textContent.replace('👍 ', '') === n); return t ? t.querySelector('span').textContent : ''; }, n);
  ok((await p.$$('.tt')).length === 30 && /Lv 2/.test(await tLv('Garrison Attack')) && /Lv 2/.test(await tLv('Garrison HP')) && /Lv 4/.test(await tLv('Coordinated Training')) && !/Garrison ATK|Coordinates/.test(await txt(p)), 'Tech shows all 30 techs and carries old names over');
  ok(/Next: Auto Rally to Lv 1/.test(await txt(p)) && (await p.$eval('[data-guide="alliance-research"]', b => b.textContent).catch(() => '')) === '📘 Alliance tech guide', 'Tech shows the guide’s first step and a button to Blue’s Alliance tech guide');
  await p.click('[data-tlv="Auto Rally|1"]'); await waitFor(() => ((RS() || { v: {} }).v.lv || {})['Auto Rally'] === 1);
  ok(RS().v.lv['Auto Rally'] === 1 && RS().v.lv['Garrison HP'] === 2 && !('Garrison ATK & HP' in RS().v.lv) && /Next: Research Speedup to Lv 3/.test(await txt(p)) && await p.$eval('[data-tlv="Auto Rally|1"]', b => b.disabled), 'Auto Rally stops at Lv 1 (max), saves with the in-game names, next is Research Speedup');
  await p.click('[data-tlv="Research Speedup|1"]'); await waitFor(() => lvOf() === 1);
  ok(lvOf() === 1, 'a tech level saves to the server');
  await p.click('[data-tlv="Research Speedup|1"]'); await p.click('[data-tlv="Research Speedup|1"]'); await waitFor(() => lvOf() === 3);
  ok(lvOf() === 3 && /Next: Enhance Help to Lv 3/.test(await txt(p)), 'quick taps all save and the next step moves on');
  ok(await noSide(p), 'Tech fits 320 px'); await p.screenshot({ path: shots + '/b-tech.png', fullPage: true });
  await p.click('.tpl summary'); await p.click('[data-tedit]'); await p.fill('#tplan', 'Troop March, 2\nFast Build 4'); await p.click('[data-tsave]'); await waitFor(() => RS() && Array.isArray(RS().v.plan));
  ok(RS().v.plan.length === 2 && /Next: Troop March to Lv 2/.test(await txt(p)), 'leaders can change the plan');
  await p.click('.tpl summary').catch(() => {}); if (!(await p.isVisible('[data-tedit]'))) await p.click('.tpl summary'); await p.click('[data-tedit]'); await p.click('[data-tdef]'); await waitFor(() => RS() && !RS().v.plan);
  ok(!RS().v.plan && /Next: Enhance Help/.test(await txt(p)), 'plan goes back to the guide’s order');
  await subTo(p, 'alliance', 'caravan'); ok(/We’re researching 👍 Enhance Help/.test(await txt(p)), 'Alliance tab shows the tech being researched');
  await subTo(p, 'alliance', 'tech'); ok((await p.$$('.tt')).length === 30 && /Next: Enhance Help/.test(await txt(p)), 'Alliance → Tech shows the whole tree'); ok(await noSide(p), 'Alliance → Tech fits 320 px'); await p.screenshot({ path: shots + '/m-tech.png', fullPage: true });
  await tabTo(p, 'lead'); await p.click('[data-lsub="stats"]'); await p.waitForTimeout(300);
  ok(/at a glance/.test(await txt(p)) && /Biggest growth/.test(await txt(p)), 'Stats shows');
  ok(/Who grew the most/.test(await txt(p)), 'Stats lists who grew the most'); for (const k of [1, 2, 3, ...(await p.$('[data-gwk="4"]') ? [4] : []), 0]) { await p.click(`[data-gwk="${k}"]`); await p.waitForTimeout(80); ok(await p.isVisible(`[data-gwk="${k}"].on`) && !/NaN|undefined/.test(await txt(p)), 'Who grew the most, list ' + k); }
  if (await p.$('.card:has(.mg)')) { const G = await p.textContent('.card:has(.mg)'); ok(/Alliance might/.test(G) && /\d+ joined/.test(G) && !/NaN|undefined/.test(G) && await p.$$eval('.mg polyline, .mg polygon', a => a.length === 2 && a.every(x => !/NaN|undefined/.test(x.getAttribute('points')))), 'alliance might graph draws'); }
  ok(await noSide(p), 'Stats fits 320 px'); await p.screenshot({ path: shots + '/b-stats.png', fullPage: true });
  // Blue, 28 Dec: "i also want an activity tracker on the leaders page"
  await p.click('[data-lsub="activity"]'); for (let i = 0; i < 40 && !/used the app this week/.test(await txt(p)); i++) await p.waitForTimeout(150);
  ok(/📈 Activity/.test(await txt(p)) && (await p.$$('.acr')).length > 20 && /📱 today/.test(await txt(p)) && /📱 (never opened|no login)/.test(await txt(p)) && /Leaders’ jobs/.test(await txt(p)), 'Activity lists every member with app visits, and Blue sees the leaders’ jobs');
  const acU = await p.evaluate(() => { const r = window.__acSet(), d = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'], v = {};
    const ix = r.map((x, i) => i).filter(i => r[i][2] > 0); r.forEach((x, i) => { v[x[0]] = i === ix[0] ? [50, 50, 50, 50] : i === ix[1] ? [10, 20, 20, 30] : [5, 1, 9, 12]; }); window.__acSet({ days: d, v }); return [r[ix[0]][1], r[ix[1]][1]]; });
  await p.click('[data-acf="quiet"]'); await p.waitForTimeout(150);
  ok((await txt(p)).includes(acU[0]) && /no change since Thu 24 Dec/.test(await txt(p)) && !(await txt(p)).includes(acU[1] + ' '), 'Quiet shows who hasn’t gone up for 2 days, not who went up today');
  await p.click('[data-acf="quiet"]'); await p.waitForTimeout(150); ok(/🎮 up today/.test(await txt(p)) && await noSide(p), 'Activity fits 320 px'); await p.screenshot({ path: shots + '/b-activity.png', fullPage: true });
  // KvK attendance (Blue, 28 Dec), with made-up battles on the real roster
  await p.click('[data-lsub="roster"]'); await p.waitForTimeout(250); if (await p.$('#hive')) { const V = await p.textContent('#hive'); ok(/Away from the hive/.test(V) && /around \d+, \d+/.test(V) && !/NaN|undefined/.test(V) && await noSide(p), 'Roster says who’s away from the hive'); }
  await p.click('[data-lsub="kvk"]'); await p.waitForTimeout(200); if (await p.$('#pastkvk')) { const K = await p.textContent('#pastkvk'); ok(/Server \d+/.test(K) && /(attacked|defended) · (won|lost)/.test(K) && !/NaN|undefined/.test(K), 'past KvKs show'); } if (/seen there/.test(await txt(p))) await p.screenshot({ path: shots + '/b-kvk-real.png', fullPage: true });
  const kvN = await p.evaluate(() => { const r = window.__kvSet(), t0 = Date.UTC(2026, 11, 26, 14) / 1000, at = m => t0 + m * 60, b = { foe: 999, start: t0, end: at(62), hold: [0, 6878417], n: 13, gone: 2 };
    const rows = [[...r[0], 13, [2], at(0), at(60), 1], [...r[1], 4, [1, 2], at(10), at(45), 1], ['1', 'GoneAway', 1, [2], at(5), at(5), 0]], miss = r.slice(3, 9);
    window.__kvSet([{ ...b, k: '2026-12-26', side: 'def', won: false, of: 12, rows, early: [[...r[2], at(-30), 1]], miss }, { ...b, k: '2026-12-19', foe: 998, side: 'att', won: true, of: 10, gone: 0, rows: rows.slice(0, 1), early: [], miss: r.slice(1, 9) }]); return r.map(x => x[1]); });
  const kvT = await txt(p); ok(/Server 999 attacked us, and they won at 13:02 server time/.test(kvT) && /3\/12/.test(kvT) && /13\/13/.test(kvT) && /near the Royal City · 12:00 to 13:00 · 2 of 2 battles/.test(kvT) && /Cursed Land and near the Royal City · 12:10 to 12:45 · 1 of 2 battles/.test(kvT) && /left since/.test(kvT) && /only before the start \(11:30\)/.test(kvT) && /2 more who weren’t seen have left since/.test(kvT), 'KvK attendance shows who was seen, where and how long');
  ok(await noSide(p), 'KvK attendance fits 320 px'); await p.screenshot({ path: shots + '/b-kvk.png', fullPage: true });
  await p.click('[data-kvf="miss"]'); await p.waitForTimeout(150); ok((await p.$$('.kvr')).length === 7 && (await txt(p)).includes(kvN[4]) && !(await txt(p)).includes('GoneAway'), 'Not seen lists only the ones who weren’t there');
  await p.click('[data-kvd="2026-12-19"]'); await p.waitForTimeout(150); ok(/We attacked server 998, and we won/.test(await txt(p)), 'KvK attendance keeps earlier battles');
  await p.evaluate(() => window.__kvSet([])); ok(/No battle here yet/.test(await txt(p)), 'KvK attendance says so when there’s no battle yet'); }
// leaders' tools: Caravan and Elixir (with the team builder inside) are pages of the Leaders tab and save through the server
await tabTo(p, 'lead');
ok(await p.isVisible('[data-lsub="caravan"]') && await p.isVisible('[data-lsub="elixir"]') && !(await p.$('[data-leadopen="optimizer"]')) && !(await p.$('[data-leadopen="caravan"]')), 'Leaders tab has Caravan and Elixir as its own pages');
await p.click('[data-lsub="caravan"]');
await p.locator('#ltool #car [data-act="edgo"]').first().waitFor({ timeout: 20000 });
const lt1 = await p.locator('#ltool').innerText();
ok(/Caravan/.test(lt1) && !(await p.isVisible('#leadov')) && !(await p.$('#ltool iframe')), 'DEN caravan opens in the page itself (no separate page)');
await p.screenshot({ path: shots + '/b-lead-caravan.png', fullPage: true });
// Blue, 22 Dec: "don’t even have it as leader tools, just make it so all leaders can press buttons to edit certain sections"
ok(!/leader tools/i.test(lt1) && await p.locator('#ltool [data-act="edgo"]').count() >= 4, 'Caravan: no Leader tools switch, each section has its own ✏️ button');
await p.locator('#ltool [data-act="edgo"][data-v="players"]').first().click(); await p.waitForTimeout(250);
ok(await p.locator('#ltool .card.ed').count() === 1 && await p.evaluate(() => { const e = document.querySelector('#ltool .card.ed'), prev = e && e.previousElementSibling; return !!prev && /Coachman turns/.test(prev.innerText); }), 'Caravan: ✏️ Edit players opens its editor right under that section');
await p.locator('#ltool .card.ed [data-act="eddone"]').first().click(); await p.waitForTimeout(200);
ok(await p.locator('#ltool .card.ed').count() === 0, 'Caravan: ✓ Done closes it');
// Blue, 22 Dec: "i want the weekly caravan schedule pic back"
await p.locator('#ltool [data-act="pick"][data-v="week"]').first().click();
ok(await p.locator('#ltool img#pic[src^="data:image/png"]').first().waitFor({ timeout: 10000 }).then(() => true, () => false), 'the weekly caravan schedule picture draws in the app');
await p.locator('#ltool img#pic').first().screenshot({ path: shots + '/b-carpic-week.png' });
// Blue, 22 Dec: "i wanna be able to edit prev caravan people"
await p.locator('#ltool [data-act="hed"]').first().click();
ok(await p.locator('#ltool .card.ed').first().waitFor({ timeout: 5000 }).then(() => true, () => false) && /A past week: pick who drove each day|Plan the rest of this week/.test(await p.locator('#ltool .card.ed').first().innerText()) && await p.locator('#ltool .card.ed select[data-act="c"]').count() === 7, 'Past coachmen: ✏️ Edit opens that week to change who drove');
await p.screenshot({ path: shots + '/b-car-pastedit.png', fullPage: true });
if (await p.locator('#ltool [data-act="wk"][data-v="0"]').count()) await p.locator('#ltool [data-act="wk"][data-v="0"]').first().click();
ok(await noSide(p), 'caravan fits 320 px');
const rev0 = DB.docs['376'].lead.rev;
if (!(await p.locator('#ltool [data-act="lock"]').count())) await p.locator('#ltool [data-act="edgo"][data-v="plan"]').first().click(); await p.locator('#ltool [data-act="lock"]').first().click(); await p.waitForTimeout(300);
ok(/Saving for everyone/.test(await p.locator('#ltool .ltbar').innerText()), 'a change shows the saving bar');
await p.click('#ltool [data-lt="save"]');
for (let i = 0; i < 30 && DB.docs['376'].lead.rev === rev0; i++) await p.waitForTimeout(200);
ok(DB.docs['376'].lead.rev === rev0 + 1 && LEADSAVES.at(-1).rev === rev0, 'a caravan change saved to the server with the right version');
await p.locator('#ltool .ltbar').getByText('Saved ✓').waitFor({ timeout: 5000 }).catch(() => {});
ok(/Saved ✓/.test(await p.locator('#ltool .ltbar').innerText()), 'caravan says Saved ✓');
await p.waitForTimeout(500); ok(await p.evaluate(r => { try { return JSON.parse(localStorage.getItem('bhq.live'))['376'].rev === r; } catch { return false; } }, DB.docs['376'].lead.rev), 'the change shows in Blue’s HQ straight away');
await p.evaluate(() => { document.querySelector('#ltool #car').dataset.keep = '1'; });
await p.click('[data-lsub="caravan"]'); await p.waitForTimeout(200);
ok(await p.evaluate(() => document.querySelector('#ltool #car').dataset.keep === '1'), 'redrawing the page keeps the caravan as it was');
await p.click('[data-lsub="elixir"]'); await p.waitForTimeout(200);
await p.click('[data-ltesub="eli"]'); await p.locator('#ltool #eli .top').first().waitFor({ timeout: 20000 });
ok(/Elixir Scramble/.test(await p.locator('#ltool').innerText()), 'Elixir opens');
await p.screenshot({ path: shots + '/b-lead-elixir.png', fullPage: true });
ok(await noSide(p), 'Elixir fits 320 px');
// Blue, 22 Dec: "why can’t i add elixir teams and results by screenshot anymore": screenshots are read on the phone now (no Claude in the app).
// The test makes its own results screenshot from three players in the record, so no names are stored here.
{
  const g0 = await p.evaluate(() => { const g = window.__LT['376'].ROOT.eli.games || []; return g.length ? g[g.length - 1].id : ''; });
  if (!(await p.$(`#ltool #eli input[data-act="shots"][data-v="${g0}"]`))) await p.locator(`#ltool #eli [data-act="edg"][data-v="${g0}"]`).first().click();
  await p.waitForTimeout(300);
  ok(!!(await p.$(`#ltool #eli input[data-act="shots"][data-v="${g0}"]`)) && /📷 Add results screenshots/.test(await p.locator('#ltool #eli').innerText()) && !/need Claude/.test(await p.locator('#ltool').innerText()), 'Elixir has 📷 Add results screenshots again');
  ok(!!(await p.$(`#ltool #eli input[data-act="sushots"]`)), '…and 📷 Add team list screenshots');
  const pick = await p.evaluate(() => window.__LT['376'].ROOT.players.filter(x => !x.gone && /^[A-Za-z][A-Za-z0-9 ]{5,13}$/.test(x.name)).slice(0, 3).map((x, i) => [x.name, 4810233 - i * 1234567]));
  const sp = await p.context().newPage(); await sp.setViewportSize({ width: 390, height: 600 });
  // laid out like the real Operation Results mail (Blue's screenshots, 22 Dec): rank, picture, the name with its points on the line under it,
  // light rows on a dark frame; plus one made-up name that isn't in the player list
  pick.push(['Quillfeatherz', 98765]);
  await sp.setContent(`<body style="margin:0;background:#2b3442;font:16px Helvetica,Arial,sans-serif"><div style="padding:14px;color:#fff;font-weight:700">[Elixir Scramble] Operation Results</div><div style="padding:4px;text-align:center;color:#334">Personal Points</div>${pick.map(([n, v], i) => `<div style="display:flex;gap:12px;align-items:center;margin:6px 8px;padding:8px 10px;border-radius:8px;background:#d5dee8;color:#2a3442"><b style="width:26px;text-align:center">${i + 1}</b><div style="width:44px;height:44px;border-radius:6px;background:linear-gradient(135deg,#7a4b2a,#c08a4a)"></div><div><div style="font-size:17px">${n}</div><div style="color:#56606c;font-weight:700;margin-top:6px">${v.toLocaleString('en-US')}</div></div></div>`).join('')}</body>`);
  const png = await sp.screenshot({ scale: 'device' }); await sp.close();
  await p.setInputFiles(`#ltool #eli input[data-act="shots"][data-v="${g0}"]`, { name: 'results.png', mimeType: 'image/png', buffer: png });
  await p.waitForFunction(() => /Read \d+ player|Couldn't find|Couldn’t/.test(document.querySelector('#ltool #eli').innerText), null, { timeout: 90000 }).catch(() => {});
  const got = await p.evaluate(() => [...document.querySelectorAll('#ltool #eli tr')].map(tr => [tr.querySelector('td') && tr.querySelector('td').textContent, ((s => s && s.selectedIndex >= 0 ? s.options[s.selectedIndex].text : '')(tr.querySelector('select[data-act="rp"]'))), (tr.querySelector('input[inputmode="numeric"]') || {}).value]).filter(r => r[0]));
  const readOk = pick.length === 4 && pick.slice(0, 3).every(([n, v]) => got.some(r => String(r[1]).split(' · ')[0] === n && String(r[2]).replace(/\D/g, '') === String(v)))
    && got.some(r => /Quillfeatherz/.test(r[0]) && String(r[2]).replace(/\D/g, '') === '98765');
  ok(readOk, 'a results screenshot is read on the phone: names matched, points from the line under each name, a new name kept' + (readOk ? '' : ' ' + (process.env.LT_DEBUG ? JSON.stringify({ pick, got: got.slice(0, 5) }) : JSON.stringify(got.slice(0, 5).map(r => [r[1] ? 'matched' : '?', r[2]])))));
  await p.screenshot({ path: shots + '/b-eli-read.png', fullPage: true });
  ok(await noSide(p) && await p.evaluate(() => [...document.querySelectorAll('#ltool .tw')].every(t => t.scrollWidth <= t.clientWidth + 1)), 'the read results fit 320 px with no sideways scrolling');
}
// Blue, 24 Dec (a DEN leader saw everyone in Team A as a no-show): "Results are in" with nobody saved doesn't make no-shows,
// and "🙋 told us" keeps a member who said they couldn't come out of the no-shows and the reliability score
{
  await p.evaluate(() => { const R = window.__LT['376'].ROOT, ids = R.players.filter(x => !x.gone).slice(0, 3).map(x => x.id);
    R.eli.games.push({ id: 'gtold1', date: '2026-12-18', team: 'A', time: '', su: ids.map(id => ({ id, sub: false })), pl: [], unk: [], res: true }); window.__told = ids; });
  await p.click('[data-ltesub="opt"]'); await p.waitForTimeout(300); await p.click('[data-ltesub="eli"]'); await p.locator('#ltool #card-gtold1').waitFor({ timeout: 20000 });
  const c1 = await p.locator('#ltool #card-gtold1').innerText();
  ok(/nobody’s saved yet, so nobody counts as a no-show/.test(c1) && !/No-shows \(signed up/.test(c1), 'results ticked with nobody saved: nobody counts as a no-show');
  await p.evaluate(() => { const g = window.__LT['376'].ROOT.eli.games.find(x => x.id === 'gtold1'); g.pl = [{ id: window.__told[0], pts: 1000 }]; });
  await p.click('[data-ltesub="opt"]'); await p.waitForTimeout(300); await p.click('[data-ltesub="eli"]'); await p.locator('#ltool #card-gtold1').waitFor({ timeout: 20000 });
  ok(await p.locator('#ltool #card-gtold1 .chip.no').count() === 2 && await p.locator('#ltool #card-gtold1 [data-act="exc"]').count() === 2, '…with one saved, the other two are no-shows, each with 🙋 told us');
  await p.locator('#ltool #card-gtold1 .chip.no [data-act="exc"]').first().click(); await p.waitForTimeout(400);
  const g1 = await p.evaluate(() => window.__LT['376'].ROOT.eli.games.find(x => x.id === 'gtold1').ex || []);
  const c2 = await p.locator('#ltool #card-gtold1').innerText();
  ok(g1.length === 1 && await p.locator('#ltool #card-gtold1 .chip.no').count() === 1 && /Told us they couldn’t come/i.test(c2) && /doesn’t count against them/i.test(c2), '🙋 told us moves them out of the no-shows');
  ok(await noSide(p), '…and it fits 320 px');
  await p.screenshot({ path: shots + '/b-eli-told.png', fullPage: true });
  await p.locator('#ltool #card-gtold1 .chip.ex [data-act="exc"]').first().click(); await p.waitForTimeout(400);
  ok(await p.locator('#ltool #card-gtold1 .chip.no').count() === 2 && !(await p.evaluate(() => 'ex' in window.__LT['376'].ROOT.eli.games.find(x => x.id === 'gtold1'))), '↩︎ undoes it');
  await p.locator('#ltool [data-act="edg"][data-v="gtold1"]').first().click(); await p.waitForTimeout(300);
  await p.locator('#ltool #card-gtold1 [data-act="delg"]').click(); await p.locator('#ltool #card-gtold1 [data-act="delg"]').click(); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => window.__LT['376'].ROOT.eli.games.some(x => x.id === 'gtold1'))), 'test game removed');
  await p.waitForTimeout(2500);
}
// Blue, 24 Dec: "for elixir plans. when turb updates them ... they should go in here" + "if it gets updated: delete the old one and repost":
// after a save, each game still to come with people in spots sends its team sheet up once (the server posts it to the team plan thread)
{
  DB.elipics = []; DB.elin = 0;
  await p.evaluate(() => { const R = window.__LT['376'].ROOT, ids = R.players.filter(x => !x.gone).slice(0, 4).map(x => x.id), d = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
    R.eli.games.push({ id: 'gplan1', date: d, team: 'A', time: '09:00', su: ids.map(id => ({ id, sub: false })), pos: { obs: [ids[0], ids[1]], mig: [ids[2], ids[3]] }, pl: [], unk: [] }); window.__pids = ids; });
  await p.evaluate(() => window.__ltEliPics(window.__LT['376'])); await p.waitForTimeout(500);
  const e1 = (DB.elipics || []).find(x => x.gid === 'gplan1');
  ok(!!e1 && e1.srv === '376' && e1.jpeg && e1.kind === 'image/jpeg' && /^[0-9a-f]{64}$/.test(e1.sig) && e1.n > 20000, 'a game still to come sends its team sheet up as a picture');
  await p.evaluate(() => window.__ltEliPics(window.__LT['376'])); await p.waitForTimeout(300);
  ok(DB.elin === 1, '…only once while it hasn’t changed');
  await p.evaluate(() => { const g = window.__LT['376'].ROOT.eli.games.find(x => x.id === 'gplan1'); g.pos.mig = [window.__pids[3], window.__pids[2]].slice(0, 1); });
  await p.evaluate(() => window.__ltEliPics(window.__LT['376'])); await p.waitForTimeout(500);
  const e2 = (DB.elipics || []).find(x => x.gid === 'gplan1');
  ok(DB.elin === 2 && e2 && e2.sig !== e1.sig, '…and again with a new picture once someone moves');
  await p.evaluate(() => { const g = window.__LT['376'].ROOT.eli.games.find(x => x.id === 'gplan1'); g.date = '2026-12-18'; g.pos.obs = [window.__pids[1]]; });
  await p.evaluate(() => window.__ltEliPics(window.__LT['376'])); await p.waitForTimeout(300);
  ok(DB.elin === 2, 'a game that’s been played sends nothing');
  await p.evaluate(() => { const R = window.__LT['376'].ROOT; R.eli.games = R.eli.games.filter(x => x.id !== 'gplan1'); });
}
// Blue, 24 Dec: "can u have the option to make a russian version of the elixir plan": 🇷🇺 on a team sheet gives the same sheet with Russian instructions
{
  await p.evaluate(() => { const R = window.__LT['376'].ROOT, ids = R.players.filter(x => !x.gone).slice(0, 4).map(x => x.id), d = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    R.eli.games.push({ id: 'gru1', date: d, team: 'B', time: '18:00', su: ids.map(id => ({ id, sub: false })), pos: { hit: [ids[0]], cas: [ids[0]], obs: [ids[1]], mig: [ids[2], ids[3]] }, pl: [], unk: [] }); });
  await p.click('[data-ltesub="opt"]'); await p.waitForTimeout(300); await p.click('[data-ltesub="eli"]'); await p.locator('#ltool #card-gru1').waitFor({ timeout: 20000 });
  if (await p.locator('#ltool #card-gru1 img.sheet').count() === 0) await p.locator('#ltool #card-gru1 [data-act="sheet"]').first().click();
  await p.locator('#ltool #card-gru1 img.sheet').waitFor({ timeout: 20000 });
  await p.waitForFunction(() => { const i = document.querySelector('#ltool #card-gru1 img.sheet'); return i && i.src.startsWith('blob:') && i.naturalWidth === 1024; }, null, { timeout: 20000 });
  const en = await p.evaluate(() => document.querySelector('#ltool #card-gru1 img.sheet').src);
  ok(await p.locator('#ltool #card-gru1 [data-act="sru"]').innerText() === '🇷🇺 Russian', 'each team sheet has a 🇷🇺 Russian button');
  await p.locator('#ltool #card-gru1 [data-act="sru"]').click();
  await p.waitForFunction(en => { const i = document.querySelector('#ltool #card-gru1 img.sheet[data-ru="1"]'); return i && i.src.startsWith('blob:') && i.src !== en && i.naturalWidth === 1024; }, en, { timeout: 20000 });
  const c = await p.locator('#ltool #card-gru1').innerText(), d = await p.locator('#ltool #card-gru1 textarea[id^="d-"]').inputValue(), n = await p.locator('#ltool #card-gru1 textarea[id^="n-"]').inputValue();
  ok(/Team sheet · in Russian/i.test(c), '…it shows the Russian sheet');
  ok(/КОМАНДА B/.test(d) && /ПЕРВЫЕ 10 МИНУТ/.test(d) && /Атакующие врага/.test(d) && /Observatory/.test(d), '…the Discord post comes in Russian (building names stay)');
  ok(/КОМАНДА B/.test(n) && /по серверному времени/.test(n), '…and the in-game notice too');
  const px = await p.evaluate(async () => { const g = window.__LT['376'].ROOT.eli.games.find(x => x.id === 'gru1'), a = await window.__EL.sheet(g), b = await window.__EL.sheet(g, true);
    const rd = async bl => { const im = await createImageBitmap(bl), cv = new OffscreenCanvas(1024, 1536), cx = cv.getContext('2d'); cx.drawImage(im, 0, 0); return cx.getImageData(400, 625, 1, 1).data.join(','); };
    return { same: a.sig === b.sig, en: await rd(a.blob), ru: await rd(b.blob), keys: [...new Set([a.url, b.url])].length }; });
  ok(px.same && px.keys === 2 && px.en !== px.ru, '…as its own picture, and the English one stays as it was');
  ok(await noSide(p), '…and it fits 320 px');
  await p.screenshot({ path: shots + '/b-eli-ru.png', fullPage: true });
  await p.locator('#ltool #card-gru1 [data-act="sru"]').click(); await p.waitForTimeout(300);
  ok(await p.locator('#ltool #card-gru1 img.sheet[data-ru="1"]').count() === 0 && /ELIXIR SCRAMBLE: TEAM B/.test(await p.locator('#ltool #card-gru1 textarea[id^="d-"]').inputValue()), '🇬🇧 English goes back');
  await p.evaluate(() => { const R = window.__LT['376'].ROOT; R.eli.games = R.eli.games.filter(x => x.id !== 'gru1'); });
}
await p.click('[data-ltesub="opt"]'); await p.locator('#ltool #opt .osub').first().waitFor({ timeout: 20000 });
ok(/Team builder/.test(await p.locator('#ltool').innerText()) && await p.isVisible('[data-ltesub="eli"]'), 'the team builder is part of Elixir');
await p.screenshot({ path: shots + '/b-lead-opt.png', fullPage: true });
ok(await noSide(p), 'team builder fits 320 px');
// Blue, 25 Dec: "keep it all in the plan part. but have it automatically create the new game with the info. in games"
{ const W = await p.evaluate(() => { const st = window.__LT['376'], R = st.ROOT, O = R.opt, W = st.m.opt.view().W, ids = R.players.filter(x => !x.gone).slice(0, 24).map(x => x.id);
    window.__eliKeep = R.eli.games.filter(g => g.date === W); R.eli.games = R.eli.games.filter(g => g.date !== W); window.__wKeep = O.weeks[W];
    O.weeks[W] = { reg: Object.fromEntries(ids.map((id, i) => [id, i % 2 ? ['09', '18'] : ['18', '23']])), poll: {}, pin: {}, adj: [] }; return W; });
  await p.click('[data-lsub="caravan"]'); await p.waitForTimeout(200); await p.click('[data-lsub="elixir"]'); await p.waitForTimeout(200); await p.click('[data-ltesub="opt"]'); await p.waitForTimeout(300);
  await p.click('#ltool #opt [data-oa="view"][data-v="plan"]'); await p.waitForTimeout(300);
  await p.click('#ltool #opt [data-oa="gen"]'); await p.waitForTimeout(500);
  const gs = () => p.evaluate(W => window.__LT['376'].ROOT.eli.games.filter(g => g.date === W).map(g => ({ t: g.team, time: g.time, n: g.su.length, pos: !!g.pos && Object.keys(g.pos).length > 0, src: g.src })).sort((a, b) => a.t < b.t ? -1 : 1), W);
  const a = await gs(), ot = await p.locator('#ltool #opt').innerText();
  ok(a.length === 2 && a[0].t === 'A' && a[1].t === 'B' && a.every(g => g.n > 0 && /^\d\d:00$/.test(g.time) && g.pos && g.src === 'opt') && /Both teams are in 🧪 Games & results/.test(ot) && !/isn’t in Games & results yet/.test(ot), 'making the plan puts both teams in Games & results by itself: ' + JSON.stringify(a));
  // a team a leader changed in Games & results is left alone when the plan changes; the other one follows the plan
  await p.evaluate(W => { const g = window.__LT['376'].ROOT.eli.games.find(x => x.date === W && x.team === 'A'); if (g) { g.su = g.su.slice(1); window.__handN = g.su.length; } }, W);
  const cur = await p.evaluate(W => (window.__LT['376'].ROOT.opt.weeks[W].plan || {}).pair.join(), W);
  const f = p.locator(`#ltool #opt [data-oa="force"]:not([data-v="${cur}"])`).first(), nf = await f.count(); // another pair of times, so the plan changes
  if (nf) { await f.click(); await p.waitForTimeout(500); }
  const b = await gs(), ot2 = await p.locator('#ltool #opt').innerText(), hn = await p.evaluate(() => window.__handN);
  ok(nf > 0 && b.length === 2 && !!hn && b[0].n === hn && /Team A was changed in Games & results, so it was left as is/.test(ot2), '…a team changed by hand in Games & results is left as is and the card says so: ' + JSON.stringify(b));
  await p.click('#ltool #opt [data-oa="lock"]'); await p.waitForTimeout(400);
  const c = await gs();
  ok(c.length === 2 && c[0].n !== hn && !/isn’t in Games & results yet/.test(await p.locator('#ltool #opt').innerText()), '…and 🔒 Lock in again replaces it with the plan');
  // 31 Dec, a PRSM leader: "the app auto makes team A 0900 and team B 1800 and i dont know how to change that": leaders pick each team's time, or one team
  const wkE = () => { const w = ((DB.docs['376'].week || {}).v || {}).w || {}, d = new Date(W + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 4); return ((w[d.toISOString().slice(0, 10)] || {}).eli || []).join(); };
  const wk0 = wkE(), pl = () => p.evaluate(W => { const w = window.__LT['376'].ROOT.opt.weeks[W], P = w.plan; return { pair: P.pair, A: JSON.stringify([P.A.m, P.A.sb, P.pos.A]), B: JSON.stringify([P.B.m, P.B.sb, P.pos.B]), lk: (w.tlock || {}).pair || null }; }, W);
  const tap = async s => { await p.click('#ltool #opt ' + s); await p.waitForTimeout(400); }, tset = (t, s) => `[data-oa="tset"][data-v="${t}"][data-s="${s}"]`;
  const e0 = await pl(); await tap(tset('A', e0.pair[1])); const e1 = await pl(), g1 = await gs();
  ok(e1.pair.join() === e0.pair.slice().reverse().join() && e1.A === e0.B && e1.B === e0.A && g1.find(g => g.t === 'A').time === e0.pair[1] + ':00' && g1.find(g => g.t === 'B').time === e0.pair[0] + ':00', 'Team A can have the later time: the teams trade, spots and all, also in Games & results: ' + JSON.stringify(g1));
  await tap('[data-oa="tlock"]'); const e2 = await pl();
  ok(e2.lk.join() === e1.pair.join() && e2.pair.join() === e1.pair.join() && wkE() === e0.pair.join(), 'locking keeps which team plays when, and the week has both times: ' + wkE());
  await tap('[data-oa="tmopen"]'); await tap('[data-oa="tnum"][data-v="1"]'); const e3 = await pl(), g3 = await gs(), t3 = await p.locator('#ltool #opt').innerText();
  ok(e3.pair.length === 1 && e0.pair.includes(e3.pair[0]) && e3.lk.join() === e3.pair.join() && wkE() === e3.pair[0] && g3.length === 1 && g3[0].t === 'A' && g3[0].time === e3.pair[0] + ':00' && !/undefined|NaN/.test(t3) && await p.locator('#ltool #oteam-B').count() === 0, 'one team, after the times are locked: Team B is gone from Games & results and the week has one time: ' + JSON.stringify([e3.pair, g3, wkE()]));
  await p.screenshot({ path: shots + '/b-lead-one-team.png', fullPage: true }); ok(await noSide(p), 'the team picker fits 320 px');
  if (await p.isVisible('[data-lt="undo"]')) { await p.click('[data-lt="undo"]'); await p.waitForTimeout(500); const e4 = await pl(), g4 = await gs(); ok(e4.pair.join() === e1.pair.join() && g4.length === 2 && wkE() === e0.pair.join(), 'one Undo brings Team B and both times back: ' + JSON.stringify([e4.pair, g4, wkE()])); }
  else { await tap('[data-oa="tnum"][data-v="2"]'); const e4 = await pl(); ok(e4.pair.join() === e1.pair.join() && (await gs()).length === 2, '2 teams goes back to the pair before'); }
  await p.evaluate(([W, eli]) => document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair: eli ? eli.split(',') : null } })), [W, wk0]); await p.waitForTimeout(300);
  await p.evaluate(W => { const R = window.__LT['376'].ROOT; R.eli.games = R.eli.games.filter(g => g.date !== W).concat(window.__eliKeep); const O = window.__LT['376'].ROOT.opt; if (window.__wKeep) O.weeks[W] = window.__wKeep; else delete O.weeks[W]; }, W);
}
// someone else saved in between. Blue, 25 Dec ("the update now button is not working"): a clash keeps both leaders' changes
// when they changed different things (here another leader added an Elixir game while this phone changed the caravan)
{ const other = JSON.parse(JSON.stringify(DB.docs['376'].lead.v)); other.eli = other.eli || { games: [] }; other.eli.games = (other.eli.games || []).concat([{ id: 'gother1', date: '2026-12-04', team: 'A', time: '', su: [], pl: [], res: false, unk: [] }]);
  await p.waitForFunction(() => !window.__LT['376'].saving && !window.__LT['376'].dirty, null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => window.__ltChange('376', R => { R.opt.cfg.clashMark = 'mine'; }));
  DB.docs['376'].lead = { v: other, rev: DB.docs['376'].lead.rev + 1 };
  await p.evaluate(() => window.__ltSave('376')); await p.waitForTimeout(1500);
  const sv = DB.docs['376'].lead, me = await p.evaluate(() => { const st = window.__LT['376']; return { rev: st.rev, dirty: st.dirty, g: st.ROOT.eli.games.some(g => g.id === 'gother1'), msg: st.msg }; });
  ok(sv.v.eli.games.some(g => g.id === 'gother1') && sv.v.opt.cfg.clashMark === 'mine' && me.rev === sv.rev && !me.dirty && me.g && /Both changes are kept|Saved/.test(me.msg), 'a clash keeps both leaders’ changes when they changed different things: ' + JSON.stringify(me)); }
// …and when both changed the very same thing, the newer copy wins and this phone says so
{ const other = JSON.parse(JSON.stringify(DB.docs['376'].lead.v)); other.opt.cfg.clashMark = 'theirs';
  await p.evaluate(() => window.__ltChange('376', R => { R.opt.cfg.clashMark = 'mine2'; }));
  DB.docs['376'].lead = { v: other, rev: DB.docs['376'].lead.rev + 1 };
  await p.evaluate(() => window.__ltSave('376')); await p.waitForTimeout(800);
  const msg = await p.evaluate(() => window.__LT['376'].msg);
  ok(/changed the same thing/.test(msg), 'a clash on the same thing says so: ' + msg);
  await p.waitForTimeout(1200);
  ok(await p.evaluate(r => { const st = window.__LT['376']; return st.rev === r && !st.dirty && st.ROOT.opt.cfg.clashMark === 'theirs'; }, DB.docs['376'].lead.rev), '…and loads the newer copy'); }
await p.click('[data-srv="402"]'); await p.waitForTimeout(600); await tabTo(p, 'lead');
ok(await p.evaluate(() => { const r = document.querySelector('.top .row'), hb = document.querySelector('.hbtns'); return r.scrollWidth <= r.clientWidth + 1 && hb.getBoundingClientRect().right <= innerWidth + 1 && !!document.getElementById('qsb'); }), 'header with 🔍, both alliances, the chest and ? fits 320 px');
await p.click('[data-lsub="elixir"]'); await p.waitForTimeout(200); await p.click('[data-ltesub="opt"]');
await p.locator('#ltool.s402 #opt .osub').first().waitFor({ timeout: 20000 });
ok(/PRSM leaders/.test(await txt(p)) && await p.evaluate(() => !!window.__LT['402'].m), 'switching to PRSM opens PRSM’s team builder');
ok(await noSide(p), 'PRSM team builder fits 320 px');
await p.click('[data-lsub="posts"]'); await p.waitForTimeout(400);
const ptxt = await txt(p);
ok(/📣 Posts/.test(ptxt) && /PRSM/.test(ptxt) && !(await p.isVisible('#leadov')), 'Posts opens in the Leaders tab (not the old HQ posts page)');
ok(await p.$('.dj .plbox') !== null && await p.$('.dj .plbox [data-plcopy]') !== null, 'Posts opens the one you need, ready to copy');
ok(/Your (post for now|next post)/.test(ptxt), 'Posts says which post is yours now');
ok(!/Today’s posts/.test(ptxt) && !(await p.$('textarea[data-pt]')), 'no posts from outside the schedule');
ok(await p.evaluate(() => [...document.querySelectorAll('.dj')].every(d => !!d.querySelector('[data-plopen]'))), 'every post on the page is a job from the schedule');
ok(await noSide(p), 'Posts fits 320 px');
await p.screenshot({ path: shots + '/b-lead-posts.png' });
{ const b = await p.$('.dj .plbox ~ .chips [data-plset$="|done"], .dj [data-plset$="|done"]'); const id = b && (await b.getAttribute('data-plset')).split('|')[1];
  if (b) { await b.click(); for (let i = 0; i < 20 && !DB.duty.some(r => r.task === id && r.state === 'done'); i++) await p.waitForTimeout(200); }
  ok(!!b && DB.duty.some(r => r.task === id && r.state === 'done'), 'ticking a post marks its job done'); }
await p.click('[data-srv="376"]'); await p.waitForTimeout(600);
await tabTo(p, 'logins'); await p.waitForTimeout(400);
ok((await p.$$('.lg')).length > 100, 'Logins lists everyone');
{ const rs = `[data-reset="${await p.getAttribute('.lg [data-reset]:not([data-reset="blue"])', 'data-reset')}"]`; // a player from the record, picked at run time
await p.click(rs); await p.waitForTimeout(150); ok(/Tap again/.test(await p.textContent(rs)), 'New PIN asks for a second tap'); await p.click(rs); await p.waitForTimeout(400); ok(!/Tap again/.test(await p.textContent(rs)), 'second tap resets the PIN'); }
await p.screenshot({ path: shots + '/b-logins.png' });
ok(await noSide(p), 'Logins fits 320 px');
await ctx.close();

// 3) a leader with a role
({ ctx, p } = await phone('leader'));
await login(p, 'harvexter', mem['harvexter'].pin); await close(p);
ok(/Diplomat/.test(await p.textContent('.who')), 'leader header shows their role: ' + (await p.textContent('.who span')));
await tabTo(p, 'lead'); ok(await p.isVisible('.tut'), 'a leader gets the leaders’ tour too'); await close(p);
ok(/Today’s jobs/.test(await txt(p)), 'leaders open on Today’s jobs');
await p.click('[data-lsub="inbox"]'); await p.waitForTimeout(300);
const li = await txt(p);
ok(!/A leader was rude/.test(li) && !/Leader issue/.test(li), 'leaders never see reports about leaders');
ok(/Spam in chat/.test(li) && !/keeps spamming/.test(li), 'leaders see only the Safe House topic');
ok(/Your role: Diplomat/.test(li), 'leader page shows their role');
await p.click('[data-lsub="roles"]'); await p.waitForTimeout(200); await p.click('details.role:has([data-sgopen="diplomat"]) summary'); await p.click('[data-sgopen="diplomat"]'); await p.fill('#sgn', 'add truce list'); await p.click('.sgf button[type=submit]'); await p.waitForTimeout(500);
ok(/Sent to Blue/.test(await txt(p)), 'leader sent a role suggestion');
await p.screenshot({ path: shots + '/l-roles.png', fullPage: true });
ok(!(await p.isVisible('#nav [data-tab="logins"]')), 'Diplomat has no Logins tab');
await ctx.close();

// 3b) the alliance's Guide adds, edits and removes guides (Blue, 21 Dec: "i want my guide to be able to add guides to the app too")
DB.docs['376'] = DB.docs['376'] || {}; DB.docs['376'].roles = DB.docs['376'].roles || { v: { who: {} }, rev: 1 };
DB.docs['376'].roles.v.who = { ...(DB.docs['376'].roles.v.who || {}), guide: ['harvexter'] };
({ ctx, p } = await phone('guide'));
await login(p, 'harvexter', mem['harvexter'].pin); await close(p);
await tabTo(p, 'guides'); for (let i = 0; i < 20 && !(await p.$('[data-gadd]')); i++) await p.waitForTimeout(150);
ok(await p.isVisible('[data-gadd]'), 'the Guide gets ➕ Add a guide');
// Blue, 23 Dec: a description beside each new guide. Picking a ready-made one fills in the title, text, category and event
{ await p.click('[data-gadd]'); await p.waitForTimeout(150);
  const opts = await p.$$eval('#gaf [data-gpre] option', o => o.map(x => x.value).filter(Boolean));
  const lead = !!(await p.$('#nav [data-tab="lead"]'));
  ok(opts.length >= 9 && opts.includes('celia') && opts.includes('canyon-lanes') === lead, `the add form offers the ready-made texts (Canyon lanes only for leaders, this Guide is ${lead ? '' : 'not '}a leader): ` + opts.join(', '));
  await p.selectOption('#gaf [data-gpre]', 'celia'); await p.waitForTimeout(150);
  const v = await p.evaluate(() => ({ t: document.querySelector('#gaf [data-gf="t"]').value, b: document.querySelector('#gaf [data-gf="body"]').value, c: document.querySelector('#gaf [data-gf="cat"]').value, ev: document.querySelector('#gaf [data-gf="ev"]').value, e: document.querySelector('#gaf [data-gf="e"]').value }));
  ok(v.t === 'Celia’s Hunting Day' && /rally Blights together/.test(v.b) && v.c === 'events' && v.ev === 'Celia’s Hunting Day' && v.e === '🏹', 'picking Celia fills the title, text, category, event and emoji: ' + JSON.stringify(v).slice(0, 160));
  await p.selectOption('#gaf [data-gpre]', 'curios'); await p.waitForTimeout(150);
  const w = await p.evaluate(() => ({ t: document.querySelector('#gaf [data-gf="t"]').value, b: document.querySelector('#gaf [data-gf="body"]').value, c: document.querySelector('#gaf [data-gf="cat"]').value, ev: document.querySelector('#gaf [data-gf="ev"]').value }));
  ok(/^Curios/.test(w.t) && !/rally Blights together/.test(w.b) && w.b.length > 50 && w.c === 'dev' && w.ev === '', 'picking another swaps them all: ' + JSON.stringify(w).slice(0, 120));
  await p.click('#gaf [data-gcancel]'); await p.waitForTimeout(150); }
await p.click('[data-gadd]');
await p.click('#gaf button.btn:not(.alt)'); await p.waitForTimeout(150);
ok(/Give the guide a title/.test(await p.textContent('#gaf')), 'a guide needs a title');
await p.fill('#gaf [data-gf="t"]', 'x'); await p.click('#gaf button.btn:not(.alt)'); await p.waitForTimeout(150);
ok(/Add a picture or some text first/.test(await p.textContent('#gaf')), 'and a picture or some text');
// made-up pictures (blocks in their own pattern), so they are not repeats of Blue's Clues pictures
const mkPic = async (w, h, seed) => ({ name: `pic${seed}.png`, mimeType: 'image/png', buffer: Buffer.from((await p.evaluate(([w, h, seed]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  let r = seed * 9301 + 49297; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${rnd() * 360},70%,${20 + rnd() * 60}%)`; g.fillRect(rnd() * w, rnd() * h, rnd() * w / 2, rnd() * h / 2); } return c.toDataURL('image/png'); }, [w, h, seed])).split(',')[1], 'base64') });
// Blue, 22 Dec: "avoid repeat pics": Blue's own Hunt Battle picture is refused
await p.setInputFiles('#gaf [data-gfile]', path.join(dir, 'guides/hunt.webp'));
for (let i = 0; i < 60 && !/already in/.test(await p.textContent('#gaf')); i++) await p.waitForTimeout(150);
ok(/That picture is already in “Hunt Battle”/.test(await p.textContent('#gaf')) && !(await p.$('#gaf .gpic img')), 'a picture that’s already in a guide isn’t added: ' + (await p.textContent('#gaf')).slice(0, 80));
await p.setInputFiles('#gaf [data-gfile]', [await mkPic(1024, 1536, 1), await mkPic(192, 192, 2)]);
for (let i = 0; i < 60 && (await p.$$('#gaf .gpic img')).length < 2; i++) await p.waitForTimeout(150);
ok((await p.$$('#gaf .gpic img')).length === 2 && /Add more/.test(await p.textContent('#gaf')), 'both pictures show in the form, numbered');
await p.click('#gaf [data-gpl="1"]'); await p.waitForTimeout(100);
const firstW = async () => p.evaluate(() => { const i = document.querySelector('#gaf .gpic img'); return i && i.naturalWidth; });
for (let i = 0; i < 20 && !(await firstW()); i++) await p.waitForTimeout(100);
ok((await firstW()) <= 300, '◀ moves the second picture to the front');
await p.fill('#gaf [data-gf="t"]', 'Hunt Battle rally spots'); await p.selectOption('#gaf [data-gf="ev"]', 'Hunt Battle');
await p.fill('#gaf [data-gf="body"]', 'Meet at the flag before the first wave.\nMap: https://example.com/hunt-map');
await p.click('#gaf button.btn:not(.alt)'); await p.waitForTimeout(150);
ok(/Pick a category first/.test(await p.textContent('#gaf')) && DB.guides.length === 3, 'a guide needs a category before it posts');
ok(await p.evaluate(() => [...document.querySelectorAll('#gaf [data-gf="cat"] option')].map(o => o.textContent).join('|')) === 'Pick a category…|🏆 Events|⚡ Processes|🎖️ KvK|✅ Development|👑 Leaders’ guides|🥊 Squad Development', 'categories are Blue’s Discord tags');
await p.selectOption('#gaf [data-gf="cat"]', 'events');
ok(await noSide(p), 'Add a guide form fits 320 px');
await p.screenshot({ path: shots + '/g-form.png', fullPage: true });
const nG = DB.guides.length; DB.gcalls = []; await p.click('#gaf button.btn:not(.alt)');
for (let i = 0; i < 60 && !(DB.guides.length > nG && (DB.guides[0].pics || []).length === 2 && !(await p.$('#gaf'))); i++) await p.waitForTimeout(150);
const g0 = DB.guides[0];
ok(DB.guides.length === nG + 1 && g0.title === 'Hunt Battle rally spots' && g0.ev[0] === 'Hunt Battle' && g0.srv === 'all' && /flag before/.test(g0.body) && g0.pics.length === 2 && g0.pics[0].w === 192 && g0.pics[1].w === 1024 && /^data:image\/jpeg/.test(g0.pics[1].img) && /^[0-9a-f]{16}$/.test(g0.pics[1].d || '') && g0.cat === 'events' && g0.pics[1].size < 4.6e6 && DB.gcalls.join() === 'guideadd,guidepic,guidepic', 'guide saved with text and 2 pictures in order: ' + (g0 && [g0.title, (g0.pics || []).map(x => x.w + 'x' + x.h).join('+'), DB.gcalls.join('>')].join(' / ')));
await p.waitForTimeout(300);
ok(await p.isVisible('.tut [data-gpop]') && /add this to our Discord guides/.test(await p.textContent('.tut')) && /Sir Cheddar/.test(await p.textContent('.tut')) && /Hunt Battle rally spots/.test(await p.textContent('.tut')), 'Sir Cheddar reminds the Guide to post it on Discord too');
await p.screenshot({ path: shots + '/g-cheddar.png' }); ok(await noSide(p), 'Sir Cheddar’s reminder fits 320 px');
await p.click('[data-gpop]'); await p.waitForTimeout(100); ok(!(await p.$('.tut')), 'Got it closes it');
ok(/Added by/.test(await p.textContent(`#gcat-events [data-guide="${g0.id}"]`)) && /Guide added/.test(await p.textContent('#gtop')) && /📷 2/.test(await p.textContent(`#gcat-events [data-guide="${g0.id}"]`)) && /Leaders only guide/.test(await p.textContent('#gcat-lead')) && /Leaders’ guides/.test(await p.textContent('#gcat-lead h2')), 'the new guide shows under Events with 📷 2; leaders see Leaders’ guides');
await p.screenshot({ path: shots + '/g-list.png', fullPage: true });
ok(await noSide(p), 'Guides with alliance guides fits 320 px');
await p.click(`#gcat-events [data-guide="${g0.id}"]`); for (let i = 0; i < 30 && !(await p.evaluate(() => [...document.querySelectorAll('#gov .gimg img.gfull')].every(g => g.complete && g.naturalWidth) && document.querySelectorAll('#gov .gimg img.gfull').length === 2)); i++) await p.waitForTimeout(200);
ok(await p.isVisible('#gov [data-gedit]') && /Added by/.test(await p.textContent('#gov')) && /flag before the first wave/.test(await p.textContent('#gov .gbody')) && !!(await p.$('#gov .gbody a[href="https://example.com/hunt-map"]')) && (await p.$$('#gov .gimg img.gfull')).length === 2 && /1 \/ 2/.test(await p.textContent('#gov')), 'it opens with the text (link tappable), then both pictures, with Edit and Remove');
await p.screenshot({ path: shots + '/g-open.png' });
await p.click('#gov [data-gedit]'); await p.waitForTimeout(200);
ok(!(await p.isVisible('#gov')) && /Edit guide/.test(await p.textContent('#gaf')) && (await p.$$('#gaf .gpic img')).length === 2 && /flag before/.test(await p.inputValue('#gaf [data-gf="body"]')), 'Edit opens the form with its pictures and text');
const keep = g0.pics[1].p;
await p.click('#gaf [data-gpx="0"]'); await p.waitForTimeout(100);
await p.setInputFiles('#gaf [data-gfile]', await mkPic(1024, 1536, 7));
for (let i = 0; i < 60 && (await p.$$('#gaf .gpic img')).length < 2; i++) await p.waitForTimeout(150);
await p.click('#gaf [data-gpl="1"]');
await p.fill('#gaf [data-gf="t"]', 'Hunt Battle: rally spots'); DB.gcalls = []; await p.click('#gaf button.btn:not(.alt)');
for (let i = 0; i < 40 && !/Hunt Battle: rally spots/.test(await p.textContent('#main')); i++) await p.waitForTimeout(150);
const e0 = DB.guides[0];
ok(e0.title === 'Hunt Battle: rally spots' && e0.pics.length === 2 && e0.pics[1].p === keep && e0.pics[0].p !== keep && e0.pics[0].w === 1024 && DB.gcalls.join() === 'guideedit,guidepic,guideedit' && /Hunt Battle: rally spots/.test(await p.textContent('#main')) && !(await p.$('.tut')), 'edit saves: title, one picture removed, a new one added at the front' + ` (${DB.gcalls.join('>')}; ${(e0.pics || []).map(x => x.p).join(',')})`);
await p.click('[data-gadd]'); await p.waitForTimeout(100);
await p.fill('#gaf [data-gf="t"]', 'Canyon rules'); await p.fill('#gaf [data-gf="body"]', 'No hitting allies’ banners. Wait for the call in chat.'); await p.selectOption('#gaf [data-gf="cat"]', 'kvk');
await p.click('#gaf button.btn:not(.alt)');
for (let i = 0; i < 40 && !/Canyon rules/.test(await p.textContent('#main')); i++) await p.waitForTimeout(150);
await p.click('[data-gpop]').catch(() => {}); await p.waitForTimeout(100);
ok(DB.guides[0].title === 'Canyon rules' && !DB.guides[0].pics.length && !!(await p.$('#gcat-kvk .gtx')), 'a text-only guide saves and shows as a text card under KvK');
await p.click(`#gcat-kvk [data-guide="${DB.guides[0].id}"]`); await p.waitForTimeout(200);
ok(/Wait for the call/.test(await p.textContent('#gov .gbody')) && !(await p.$('#gov .gimg img')), 'a text-only guide opens as text');
await p.click('[data-gclose]'); await p.waitForTimeout(100);
await p.screenshot({ path: shots + '/g-list2.png', fullPage: true });
await p.click('#gcat-events [data-guide="seed1"]'); await p.waitForTimeout(300);
await p.click('#gov [data-gdel]'); ok(/Tap again/.test(await p.textContent('#gov [data-gdel]')) && DB.guides.some(g => g.id === 'seed1'), 'Remove asks for a second tap');
await p.click('#gov [data-gdel]'); for (let i = 0; i < 30 && DB.guides.some(g => g.id === 'seed1'); i++) await p.waitForTimeout(150);
await p.waitForTimeout(200);
ok(!DB.guides.some(g => g.id === 'seed1') && !(await p.isVisible('#gov')) && !(await p.$('[data-guide="seed1"]')), 'second tap removes the guide');
await tabTo(p, 'lead'); ok(true, 'leader tab after guides');
await ctx.close();

// 3c) the Goddess changes the schedule and Blue is told (Blue, 21 Dec: "goddess should also be able to adjust event schedule if needed, but let me know if they do")
DB.docs['376'].roles.v.who = { ...DB.docs['376'].roles.v.who, goddess: ['harvexter'] };
({ ctx, p } = await phone('goddess'));
await login(p, 'harvexter', mem['harvexter'].pin); await close(p);
await tabTo(p, 'lead'); await close(p);
ok(/Only you and Blue can:/.test(await txt(p)) && /Change the event schedule/.test(await txt(p)) && /Add, edit and remove guides/.test(await txt(p)), 'the Goddess’s role cards say what only they (and Blue) can do');
await tabTo(p, 'events');
ok(await p.isVisible('.day.today [data-schd]'), 'the Goddess gets ✏️ Change on each day');
await p.click('.day.today [data-schd]'); await p.waitForTimeout(150);
await p.selectOption('.sched-ed [data-scha-n]', 'Hunt Battle'); await p.fill('.sched-ed [data-scha-h]', '20:30'); await p.fill('.sched-ed [data-scha-note]', 'bring big squads');
await p.click('.sched-ed [data-scha]'); for (let i = 0; i < 20 && !(DB.docs['376'].sched); i++) await p.waitForTimeout(100); await p.waitForTimeout(200);
const SCH = () => ((DB.docs['376'].sched || {}).v || { ch: [] }).ch;
ok(SCH().some(c => c.op === 'add' && c.n === 'Hunt Battle' && c.h === 20.5 && c.note === 'bring big squads') && /Hunt Battle/.test(await p.textContent('.day.today')) && DB.schedSay.some(x => /Hunt Battle added/.test(x)), 'the Goddess adds Hunt Battle at 20:30; it shows today and Blue gets told');
const offB = await p.$('.sched-ed [data-scho]');
if (offB) { const id = await offB.getAttribute('data-scho'), n = id.slice(0, id.lastIndexOf('|')); await offB.click(); await p.waitForTimeout(300);
  ok(SCH().some(c => c.op === 'off' && c.n === n) && /not on today/.test(await p.textContent('.day.today')), `the Goddess takes ${id} off today`);
  await p.click(`.sched-ed [data-scho="${id}"]`); await p.waitForTimeout(300);
  ok(!SCH().some(c => c.op === 'off' && c.n === n), `and puts ${n} back`); }
const mvB = await p.$('.sched-ed [data-schm]');
if (mvB) { const id = await mvB.getAttribute('data-schm'), n = id.slice(0, id.lastIndexOf('|')); await p.fill(`.sched-ed [data-scht="${id}"]`, '23:45'); await p.click(`.sched-ed [data-schm="${id}"]`); await p.waitForTimeout(300);
  const moved = await p.$$eval('.day.today li', ls => ls.filter(l => /moved from/.test(l.textContent)).length);
  ok(SCH().some(c => c.op === 'move' && c.n === n && c.h === 23.75) && moved === 1, `the Goddess moves only ${id} to 23:45`); }
await p.screenshot({ path: shots + '/goddess-sched.png', fullPage: true });
ok(await noSide(p), 'schedule editor fits 320 px');
await ctx.close();
({ ctx, p } = await phone('member-sched'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
await tabTo(p, 'events');
ok(/Hunt Battle/.test(await p.textContent('.day.today')) && !(await p.$('[data-schd]')), 'members see the Goddess’s change and can’t edit');
await tabTo(p, 'today'); if (await p.$('#signups [data-pick="hunt|in"]')) { await p.click('#signups [data-pick="hunt|in"]'); await p.waitForTimeout(300); ok(DB.picks.some(x => x.event === 'hunt' && x.choice === 'in' && x.u === 'farmiwwwa'), 'and can say they’re in for the added Hunt Battle'); }
await ctx.close();
DB.docs['376'].roles.v.who = { ...DB.docs['376'].roles.v.who, goddess: [] };

// 4) the recruiter sees logins but not Blue's
({ ctx, p } = await phone('recruiter'));
await login(p, 'blankie', mem['blankie'].pin); await close(p);
ok(await p.isVisible('#nav [data-tab="logins"]'), 'Recruiter has Logins');
await tabTo(p, 'logins'); await p.waitForTimeout(400);
ok(!(await txt(p)).includes(mem.blue.pin), 'Recruiter can’t see Blue’s PIN');
ok(!(await p.$('[data-ksrv]')) && /only · only you and Blue/.test(await txt(p)), 'Recruiter only gets their own alliance (no DEN / PRSM switch)');
await ctx.close();

// 5) the member again: council access, Blue's notice and reply
({ ctx, p } = await phone('member2'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
ok(/Welcome to Blue’s HQ/.test(await txt(p)), 'member sees Blue’s urgent notice');
ok(await p.isVisible('#nav [data-tab="lead"]'), 'Council member got the Leaders tab');
await tabTo(p, 'me'); ok(/it’s on the list/.test(await txt(p)), 'member sees Blue’s reply');
await tabTo(p, 'guides'); for (let i = 0; i < 20 && !/rally spots/.test(await p.textContent('#main')); i++) await p.waitForTimeout(150);
ok(/Hunt Battle: rally spots/.test(await p.textContent('#gcat-events')) && !(await p.$('[data-gadd]')) && !/Cheese Thief basics/.test(await p.textContent('#main')), 'members see the Guide’s new guide (and not the removed one)');
await ctx.close();

// 6) languages: picker on the login screen and in Me, Russian and Japanese fit on a phone
({ ctx, p } = await phone('lang'));
ok(await p.isVisible('.langs.lgin [data-lang="ru"]'), 'language picker on the login screen');
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
await tabTo(p, 'me');
await Promise.all([p.waitForNavigation(), p.click('.langs [data-lang="ru"]')]);
await p.waitForFunction(() => !!window.I18N, null, { timeout: 8000 }); await p.waitForTimeout(400);
const english = () => p.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) { const e = t.parentElement; if (!e || e.closest('script,style,[translate="no"],#ov') || !e.offsetParent) continue; const v = t.nodeValue.trim(); if (/[A-Za-z]{3,}/.test(v) && !/[А-яぁ-んァ-ン一-龯]/.test(v)) out.push(v.slice(0, 70)); }
  return [...new Set(out)]; });
ok(/Сегодня/.test(await p.textContent('#nav')) && /Альянс/.test(await p.textContent('#nav')), 'Russian nav after switching');
ok(await p.evaluate(() => document.documentElement.lang === 'ru'), 'page language set to ru');
for (const t of ['notices', 'today', 'events', 'guides', 'alliance', 'me']) {
  await tabTo(p, t); await p.waitForTimeout(150);
  ok(await noSide(p), `Russian ${t} fits 320 px`);
  const left = await english(); if (left.length) results.push(`  (ru ${t}: ${left.length} English lines${process.env.I18N_DUMP ? ': ' + left.join(' | ') : ''})`);
  if (process.env.I18N_DUMP) { const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.bnav')).slice(-4).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.textContent || '').trim().slice(0, 50))); if (wide.length) results.push(`  (ru ${t} too wide: ${wide.join(' | ')})`); }
  if (t === 'today') { ok(/Чек-лист на сегодня/.test(await txt(p)) && /Мои таймеры/.test(await txt(p)), 'Russian Today headings'); await p.screenshot({ path: shots + '/ru-today.png', fullPage: true }); }
}
ok(await p.evaluate(() => [...document.querySelectorAll('#nav button')].every(b => b.scrollWidth <= b.clientWidth + 1)), 'Russian nav labels fit');
// Blue, 21 Dec: "make sure that images can also be translate": guide pictures get the phone's own translate steps in other languages
await tabTo(p, 'guides'); await p.click('.gcard'); await p.waitForTimeout(300);
ok(await p.isVisible('#gov .gtr') && /Перевести картинки/.test(await p.textContent('#gov .gtr')), 'Russian guide shows translate-the-pictures steps');
await p.click('#gov .gtr summary'); ok(/Перевести/.test(await p.textContent('#gov .gtr')) && /Google Фото/.test(await p.textContent('#gov .gtr')) && await noSide(p), 'translate steps open in Russian and fit 320 px');
await p.screenshot({ path: shots + '/ru-guide-tr.png' });
await p.click('[data-gclose]');
if (process.env.I18N_DUMP) results.push('  (nav: ' + await p.evaluate(() => [...document.querySelectorAll('#nav button')].map(b => b.textContent.trim() + ' ' + b.scrollWidth + '/' + b.clientWidth).join(' | ')) + ')');
await tabTo(p, 'me');
if (process.env.I18N_DUMP) results.push('  (ja buttons: ' + await p.locator('.langs [data-lang="ja"]').count() + ' visible ' + await p.locator('.langs [data-lang="ja"]').first().isVisible() + ')');
await Promise.all([p.waitForNavigation(), p.click('.langs [data-lang="ja"]')]);
await p.waitForFunction(() => !!window.I18N, null, { timeout: 8000 }); await p.waitForTimeout(400);
await tabTo(p, 'today'); ok(/今日のチェックリスト/.test(await txt(p)) && await noSide(p), 'Japanese Today shows and fits');
await p.screenshot({ path: shots + '/ja-today.png', fullPage: true });
await tabTo(p, 'events'); ok(await noSide(p), 'Japanese events fits 320 px');
// French and Portuguese (Blue, 21 Dec: "also add french and portuguese to the app"); Chinese (Blue, 31 Dec: "yes add chinese", asked for by a 402 member)
for (const [L, today, ev, head, name] of [['fr', 'Journée', 'Agenda', /Checklist du jour/, 'French'], ['pt', 'Hoje', 'Eventos', /Checklist de hoje/, 'Portuguese'], ['zh', '今天', '活动', /今天的清单/, 'Chinese']]) {
  await tabTo(p, 'me'); await Promise.all([p.waitForNavigation(), p.click(`.langs [data-lang="${L}"]`)]);
  await p.waitForFunction(l => !!(window.I18N && window.I18N[l]), L, { timeout: 8000 }); await p.waitForTimeout(400);
  const nav = await p.textContent('#nav');
  ok(nav.includes(today) && nav.includes(ev) && await p.evaluate(l => document.documentElement.lang === l, L), `${name} nav and page language`);
  ok(await p.evaluate(() => [...document.querySelectorAll('#nav button')].every(b => b.scrollWidth <= b.clientWidth + 1)), `${name} nav labels fit`);
  for (const t of ['notices', 'today', 'events', 'guides', 'alliance', 'me']) {
    await tabTo(p, t); await p.waitForTimeout(150); const fits = await noSide(p); ok(fits, `${name} ${t} fits 320 px`);
    if (!fits) results.push('  (too wide: ' + await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.bnav')).slice(-5).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.textContent || '').trim().slice(0, 60)).join(' | ')) + ')');
  }
  await tabTo(p, 'today'); ok(head.test(await txt(p)), `${name} Today headings`);
  await p.screenshot({ path: shots + `/${L}-today.png`, fullPage: true });
  ok(await p.evaluate(l => !!window.I18N[l] && !window.I18N.ru, L), `${name}: only its own word file is loaded`);
}
await tabTo(p, 'me'); await Promise.all([p.waitForNavigation(), p.click('.langs [data-lang="en"]')]); await p.waitForTimeout(400);
ok(/Today/.test(await p.textContent('#nav')), 'back to English');
await ctx.close();

// 7) Blue, 21 Dec: gift codes, time off, language and rank requests, official news, ROGUE banner, recaps and Discord polls for leaders
DB.posts.push({ id: DB.id++, srv: 'all', author: 'blue', kind: 'official', title: 'Winter update', body: 'New hero and a snow event this week.', urgent: false, at: new Date().toISOString() });
DB.posts.push({ id: DB.id++, srv: '376', author: 'blue', kind: 'rogue', title: 'Issue 1', body: 'Who wore it best.', urgent: false, at: new Date().toISOString() });
DB.posts.push({ id: DB.id++, srv: '376', author: 'blue', kind: 'recap', title: 'Server 376 this week', body: 'NATO talks moved to Friday. Next step: reply in leadership chat.', urgent: false, at: new Date().toISOString() });
({ ctx, p } = await phone('codes'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
ok(/New edition of ROGUE is out/.test(await txt(p)), 'DEN member sees the new ROGUE banner');
await p.click('[data-rogue]'); await p.waitForTimeout(300); ok(!/New edition of ROGUE is out/.test(await txt(p)), 'ROGUE banner goes after opening it');
ok(/Official game news/.test(await txt(p)) && /Winter update/.test(await txt(p)), 'official Last Asylum news shows in Notices');
ok(!/Server 376 this week/.test(await txt(p)), 'members don’t see leaders’ recaps in Notices');
await tabTo(p, 'today'); ok(/2 gift codes to try/.test(await txt(p)), 'Today nudges about untried gift codes');
await p.click('[data-gcgo]'); await p.waitForTimeout(400);
ok(await p.isVisible('#codes') && /TESTCODE1/.test(await p.textContent('#codes')), 'gift codes card on the Alliance tab');
await p.click('[data-gcm="TESTCODE1|ok"]'); await p.waitForTimeout(300);
ok(DB.cmarks['TESTCODE1|farmiwwwa'] === 'ok' && /Tried \(1\)/.test(await p.textContent('#codes')), 'tick a code as worked, it moves to Tried');
await p.setInputFiles('[data-gcshot="TESTCODE2"]', { name: 'r.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
for (let i = 0; i < 20 && !DB.shots.length; i++) await p.waitForTimeout(150);
ok(DB.shots.some(x => x.c === 'TESTCODE2'), 'send a rewards screenshot for a code');
ok(!!(await p.$('.gcadd')) === (await p.isVisible('#nav [data-tab="lead"]')), 'only leaders get “Add a code”');
// Blue, 22 Dec: "only leaders should be able to see time off"
ok(!!(await p.$('.subnav [data-sub="alliance|away"]')) === (await p.isVisible('#nav [data-tab="lead"]')), 'only leaders see Time off (this player is on the council by now)');
ok(await noSide(p), 'Alliance tab with codes fits 320 px');
await tabTo(p, 'me'); await p.click('[data-laopen]'); await p.fill('#laf input', 'German'); await p.click('#laf button.btn'); await p.waitForTimeout(300);
ok(DB.box.some(x => x.kind === 'lang' && /German/.test(x.subject)), 'ask for another language');
ok(await p.isVisible('[data-mbk="rank"]'), 'mailbox has Rank or leadership');
await ctx.close();
({ ctx, p } = await phone('away-lead'));
await login(p, 'blue', mem['blue'].pin); await close(p); await p.click('[data-srv="376"]').catch(() => {}); await p.waitForTimeout(300); await subTo(p, 'alliance', 'away');
await p.click('#away [data-awopen]'); await p.waitForTimeout(200);
await p.fill('#awf [name="note"]', 'holiday'); await p.click('#awf button.pri'); await p.waitForTimeout(300);
ok(/Away now/.test(await p.textContent('#away')) && /holiday/.test(await p.textContent('#away')), 'a leader adds time off');
ok(await noSide(p), 'Alliance tab with codes and time off fits 320 px'); await p.screenshot({ path: shots + '/codes-away.png', fullPage: true });
await p.click('#away [data-awdel]'); await p.waitForTimeout(300); ok(/Nobody has time off/.test(await p.textContent('#away')), 'a leader removes time off');
await ctx.close();
// Blue, 23 Dec: "don’t let everyone see players time off. just leaders": a member sees and adds only their own, on Me
{ const M = Object.values(mem).find(m => m.role === 'member' && m.srvs.includes('376') && !JSON.stringify((DB.docs['376'] || {}).roles || {}).includes(`"${m.u}"`));
  DB.docs['376'].away = { v: { rows: [{ id: 'xb1', u: 'blue', n: 'Blue', from: sday(), to: sday(), note: 'zzsecrettrip', src: 'app' }] }, rev: 50 };
  ({ ctx, p } = await phone('away-member'));
  await login(p, M.u, M.pin); await close(p); await p.click('[data-srv="376"]').catch(() => {}); await p.waitForTimeout(300);
  const lst = await p.isVisible('#nav [data-tab="lead"]');
  await tabTo(p, 'alliance'); const onAl = !!(await p.$('#away, .subnav [data-sub="alliance|away"]'));
  await tabTo(p, 'me'); const t0 = await p.textContent('#away').catch(() => '');
  await p.click('#away [data-awopen]'); await p.waitForTimeout(200); await p.fill('#awf [name="note"]', 'zzexamweek'); await p.click('#awf button.pri'); await p.waitForTimeout(300);
  const t1 = await p.textContent('#away'), mine = DB.docs['376'].away.v.rows;
  ok(!lst && !onAl && /My time off/.test(t0) && /no time off coming up/.test(t0) && /zzexamweek/.test(t1) && !/zzsecrettrip/.test(t0 + t1 + JSON.stringify(await p.evaluate(() => localStorage))) && mine.length === 2,
    'a member only sees their own time off (on Me), can add it, and never gets anyone else’s');
  ok(await noSide(p), 'Me tab with My time off fits 320 px'); await p.screenshot({ path: shots + '/away-member.png', fullPage: true });
  DB.docs['376'].away = { v: { rows: [] }, rev: 52 };
  await ctx.close(); }
// cheese: next one only, with a joining-offline option and no "Both"
({ ctx, p } = await phone('cheese'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
await tabTo(p, 'today'); const chb = await p.$$eval('#signups [data-pick^="ch"]', bs => bs.map(b => b.dataset.pick));
ok(!chb.length || (chb.some(x => x.endsWith('|off')) && !chb.some(x => x.endsWith('|both')) && chb.every(x => /^ch\d{8}\|/.test(x))), `cheese picks are for one day, with joining offline and no Both (${chb.length ? chb[0].split('|')[0] : 'no cheese this week'})`);
await ctx.close();
// leaders: recaps page and Discord polls on Today's duties
DB.docs['376'].polls = { v: { rows: [{ id: 'p1', t: 'KvK start time', ch: '#r4-chat (DEN Discord)', until: new Date(Date.now() + 864e5).toISOString() }] }, rev: 1 };
({ ctx, p } = await phone('recaps'));
await login(p, 'harvexter', mem['harvexter'].pin); await close(p);
await tabTo(p, 'lead'); await close(p);
await p.click('[data-lsub="recaps"]'); await p.waitForTimeout(300);
ok(/Server 376 this week/.test(await txt(p)) && /main leadership chat/.test(await txt(p)), 'leaders read recaps in Leaders → Recaps');
await p.click('[data-lsub="duty"]'); await p.waitForTimeout(300);
ok(/Vote: KvK start time/.test(await txt(p)), 'Discord poll shows on leaders’ duties');
await subTo(p, 'alliance', 'codes'); ok(await p.isVisible('#gcf') || await p.isVisible('.gcadd'), 'leaders can add gift codes');
await ctx.close();

// 8) Blue, 21 Dec: alarms that ring on silent (iPhone Shortcut) — "yah add the shortcut thing as an option"
({ ctx, p } = await phone('iphone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p);
await tabTo(p, 'me');
ok(await p.isVisible('#alarms') && /Blues HQ Alarm/.test(await p.textContent('#alarms')) && !(await p.isVisible('[data-alarmtest]')), 'iPhone: Me shows ⏰ Alarms on silent, off by default');
ok(/^https:\/\/www\.icloud\.com\/shortcuts\/[0-9a-f]{32}$/.test(await p.getAttribute('#alarms a[href*="icloud.com/shortcuts"]', 'href').catch(() => '') || ''), 'Get the shortcut links to Blue’s iCloud shortcut');
await p.check('[data-alarmon]'); await p.waitForTimeout(250);
ok(await p.isVisible('[data-alarmtest]') && await noSide(p), 'turning on ⏰ buttons shows Test it, fits 320 px');
// Blue, 29 Dec: "have it take me directly to where i can do that if i press it. and make it all suuuper clwear"
ok(await p.isVisible('#alquiet [data-tbuzzme]') && (await p.getAttribute('#alquiet a[href="clock-alarm://"]', 'href').catch(() => '')) === 'clock-alarm://' && /scroll down and pick None/.test(await p.textContent('#alquiet')) && await noSide(p), 'Me → Alarms: 📳 Want it quiet? has the Ping only switch and 🔔 Open my Clock alarms with the vibrate-only steps');
await subTo(p, 'today', 'day'); if ((await p.getAttribute('[data-ck="stam"]', 'aria-pressed')) === 'true') { await p.click('[data-ck="stam"]'); await p.waitForTimeout(400); }
// Blue, 28 Dec: "only have the *automatic* timer set for the ones I request ... not for tasks unless specified": rows run the alarm on a tick only once picked in Me
ok(await p.evaluate(() => { const a = document.querySelector('[data-ck="stam"]'), b = document.querySelector('[data-ck="donate"]'); return !!a && a.tagName === 'BUTTON' && (!b || b.tagName === 'BUTTON'); }), 'iPhone with alarms on: ticking a timed row only pings until you pick it for alarms');
await tabTo(p, 'me'); await p.check('[data-ckalrow="stam"]'); await p.waitForTimeout(250);
ok(await p.isChecked('[data-ckalrow="stam"]') && !(await p.isChecked('[data-ckalrow="donate"]')) && await noSide(p), 'Me → ⏰ Alarms on silent: pick which timed rows set an alarm when ticked (none to start), fits 320 px');
await subTo(p, 'today', 'day');
// Blue, 28 Dec: "i want all of the “timers” that I SET to actually be timers": with ⏰ alarms on, the tick itself runs the alarm shortcut, 2 min before it's ready again
{ await p.evaluate(() => window.addEventListener('click', e => { const a = e.target.closest('a[data-ckal]'); if (a) { window.__ck = a.href; e.preventDefault(); } }));
  ok(await p.evaluate(() => { const a = document.querySelector('[data-ck="stam"]'); return !!a && a.tagName === 'A' && a.dataset.ckal === '1'; }), 'iPhone with alarms on: an unticked timed row’s tick is an alarm link');
  const t0 = Date.now(); await p.click('[data-ck="stam"]'); await p.waitForTimeout(500);
  const h = await p.evaluate(() => window.__ck || ''), hh = await p.evaluate(ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '%3A' + String(d.getMinutes()).padStart(2, '0'); }, t0 + 4 * 36e5 - 2 * 6e4);
  const hh2 = await p.evaluate(ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '%3A' + String(d.getMinutes()).padStart(2, '0'); }, t0 + 4 * 36e5 - 2 * 6e4 + 6e4);
  ok(/^shortcuts:\/\/run-shortcut\?name=Blues%20HQ%20Alarm/.test(h) && (h.includes('text=' + hh) || h.includes('text=' + hh2)) && /Stamina%20ready%2C%202%20min%20left$/.test(h) && (await p.getAttribute('[data-ck="stam"]', 'aria-pressed')) === 'true',
    'ticking Stamina sets a ⏰ alarm for 3:58 from now and ticks the row: ' + h.slice(0, 120)); }
{ const h = await p.evaluate(() => { const a = document.querySelector('[data-ck="stam"]').closest('.ck').querySelector('a.al'); return a ? a.getAttribute('href') : ''; });
  ok(/^shortcuts:\/\/run-shortcut\?name=Blues%20HQ%20Alarm&input=text&text=\d\d%3A\d\d%7C/.test(h || '') && /%7C(376|402)%3A%20.*Stamina%20ready/.test(h || ''), 'Stamina gets a ⏰ that runs the shortcut with time|label');
  ok(await noSide(p), 'Today with ⏰ buttons fits 320 px'); }
await subTo(p, 'today', 'timers');
{ await p.evaluate(() => window.addEventListener('click', e => { const a = e.target.closest('a[data-tquick]'); if (a) { window.__qh = a.href; e.preventDefault(); } })); // after the app's own listener: note the link, stay on the page
  const t0 = Date.now(); await p.click('#timers a[data-tquick="4"]'); await p.waitForTimeout(400);
  const h = await p.evaluate(() => window.__qh || ''), q = DB.timers.find(t => t.username === 'farmiwwwa' && /^(376|402): CLAIM 4 h op$/.test(t.label));
  const at = new Date(t0 + 4 * 36e5 - 2 * 6e4), hh = await p.evaluate(ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '%3A' + String(d.getMinutes()).padStart(2, '0'); }, at.getTime());
  ok(!!q && /^shortcuts:\/\/run-shortcut\?name=Blues%20HQ%20Alarm/.test(h || '') && (h || '').includes('text=' + hh) && /text=\d\d%3A\d\d%7C(376|402)%3A%20CLAIM%204%20h%20op%2C%202%20min%20left$/.test(h || ''), 'iPhone with alarms on: the 4 h button saves the timer and sets a ⏰ alarm for 3:58 from now');
  ok(/It sets a phone alarm too/.test(await p.textContent('#timers')), 'the quick buttons say they set an alarm too'); }
// Blue, 27 Dec: "i wanna get the timer 1 or 2 mins before. not just the ping": the shield's ping stays 5 min before, its ⏰ alarm is 2 min before
{ await p.evaluate(() => window.addEventListener('click', e => { const a = e.target.closest('a[data-tshield]'); if (a) { window.__sh = a.href; e.preventDefault(); } }));
  const t0 = Date.now(); await p.click('#timers a[data-tshield="8"]'); await p.waitForTimeout(400);
  const h = await p.evaluate(() => window.__sh || ''), q = DB.timers.find(t => t.username === 'farmiwwwa' && /Shield · 8 h$/.test(t.label));
  const hh = await p.evaluate(ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '%3A' + String(d.getMinutes()).padStart(2, '0'); }, t0 + 8 * 36e5 - 2 * 6e4);
  ok(!!q && Math.round((Date.parse(q.ends_at) - Date.parse(q.ping_at)) / 6e4) === 5 && (h || '').includes('text=' + hh) && /2%20min%20left$/.test(h || ''), 'shield: ping 5 min before, ⏰ alarm 2 min before it drops');
  ok(/the timer goes off again 2 minutes before the end/.test(await p.textContent('#timers')), 'My timers says the timer goes off again 2 minutes before the end'); }
// Blue, 29 Dec: "my help screenshot stuff hasnt been setting timers automatically, its just giving me pings": Add timer from a screenshot sets the ⏰ alarm too
{ await p.evaluate(() => window.addEventListener('click', e => { const a = e.target.closest('a[data-opsadd]'); if (a) { window.__oh = a.href; e.preventDefault(); } }));
  await p.evaluate(() => { const t = (h, m) => ({ t: `0${h}:${String(m).padStart(2, '0')}:00`, ms: (h * 60 + m) * 6e4 });
    window.bhqOpsTest('help', [{ ...t(0, 50), name: 'AlphaUr', rar: 'UR', up: true, y: 100, on: true }, { ...t(1, 10), name: 'BetaSsr', rar: 'SSR', up: false, y: 200, on: true }]); });
  ok(!!(await p.$('#opsfound a[data-opsadd]')) && /It sets a phone alarm too/.test(await p.textContent('#opsfound')) && await noSide(p), 'iPhone with alarms on: Add timer under a screenshot is an alarm link, fits 320 px');
  const n0 = DB.timers.length, t0 = Date.now(); await p.click('#opsfound a[data-opsadd]'); for (let i = 0; i < 30 && DB.timers.length < n0 + 1; i++) await p.waitForTimeout(150);
  const h = await p.evaluate(() => window.__oh || ''), hh = await p.evaluate(ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '%3A' + String(d.getMinutes()).padStart(2, '0'); }, t0 + 48 * 6e4);
  const hh2 = await p.evaluate(ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '%3A' + String(d.getMinutes()).padStart(2, '0'); }, t0 + 49 * 6e4);
  ok(DB.timers.length === n0 + 1 && /^shortcuts:\/\/run-shortcut\?name=Blues%20HQ%20Alarm/.test(h) && (h.includes('text=' + hh) || h.includes('text=' + hh2)) && /AlphaUr/.test(decodeURIComponent(h)), 'the screenshot timer is saved and sets a ⏰ alarm 2 min before it ends: ' + decodeURIComponent(h).slice(0, 110));
  await p.click('[data-tmk="help"]'); await p.waitForTimeout(150); await p.fill('#tfl', '1:00:00'); await p.waitForTimeout(150);
  ok(!!(await p.$('#timers a[data-tfadd]')), 'a typed Covert Ops Help timer’s Add timer is an alarm link too');
  await p.click('#timers [data-tfbuzz]'); await p.waitForTimeout(150);
  ok(!!(await p.$('#timers button[data-tfadd]')) && !(await p.$('#timers a[data-tfadd]')) && /Ping only, no phone alarm/.test(await p.textContent('#timers')), '📳 Ping only: Add timer just saves it with its ping, no alarm');
  ok(!!(await p.$('#timers button[data-tquick="4"]')) && !(await p.$('#timers a[data-tquick]')) && !(await p.$('#timers a[data-tshield]')) && !/It sets a phone alarm too\./.test(await p.textContent('#timers')), '📳 Ping only covers the quick Covert Ops and shield buttons too');
  await p.click('#timers [data-tfbuzz]'); await p.waitForTimeout(150); await p.click('[data-tfx]'); await p.waitForTimeout(150); }
await tabTo(p, 'me'); await p.uncheck('[data-alarmon]'); await p.waitForTimeout(200); await tabTo(p, 'today');
await subTo(p, 'today', 'timers');
{ ok(!!(await p.$('#timers [data-goalarm]')) && !(await p.$('#timers a[data-tquick]')), 'alarms off: My timers shows ⏰ Turn on phone alarms');
  await p.click('#timers [data-goalarm]'); await p.waitForTimeout(500);
  ok(await p.isVisible('#alarms [data-alarmon]'), 'Turn on phone alarms jumps straight to the switch in Me'); await tabTo(p, 'today'); }
await subTo(p, 'today', 'day'); ok(!(await p.$('.ckcy a.al')), 'turning it off hides the ⏰ buttons');
await ctx.close();
({ ctx, p } = await phone('android'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p); await tabTo(p, 'me');
ok(/On Android, tap 📅/.test(await txt(p)) && !(await p.$('[data-alarmon]')), 'not iPhone: a note about 📅 instead of the switch');
await ctx.close();

// 9) Blue, 23 Dec: "get rid of the external guides section" (it was added 21 Dec)
({ ctx, p } = await phone('xguides'));
await login(p, 'farmiwwwa', mem['farmiwwwa'].pin); await close(p); await tabTo(p, 'guides');
ok(!!(await p.$('#gtop')) && !(await p.$('[data-gtab]')) && !(await p.$('#xguides')) && !/External guides/.test(await txt(p)), 'Guides has no External guides section, just our guides');
await ctx.close();

// 10) Blue, 21 Dec: Discord automation (webhooks) and 🤖 notes in the app
({ ctx, p } = await phone('discord'));
await login(p, 'blue', mem['blue'].pin); await close(p);
await tabTo(p, 'lead'); await close(p);
ok(await p.isVisible('.dcc') && !(await p.isVisible('#dcu-ann')), 'Blue sees a folded 🤖 Discord automation card in Leaders');
await p.click('[data-dcopen]'); await p.waitForSelector('#dcu-ann', { timeout: 8000 });
await p.fill('#dcu-ann', 'https://example.com/not-a-hook'); await p.click('[data-dcset="ann"]'); await p.waitForTimeout(300);
ok(/isn’t a Discord webhook link/.test(await p.textContent('.dcc')), 'a wrong link is refused');
await p.check('[data-dct="events"]'); await p.check('[data-dct="posts"]');
await p.fill('#dcu-ann', 'https://discord.com/api/webhooks/123456789012/abcdefghijklmnopqrstuvwxyz_TEST'); await p.click('[data-dcset="ann"]:not([data-dconly])'); await p.waitForTimeout(500);
ok(/Connected/.test(await p.textContent('.dcc')) && !/abcdefghijklmnop/.test(await p.content()), 'saving a webhook shows Connected and never shows the link again');
await p.click('[data-dctest="ann"]'); await p.waitForTimeout(300);
ok(/Test sent/.test(await p.textContent('.dcc')) && DB.dtests.includes('ann'), 'Send a test works');
ok(/Paused/.test(await p.textContent('.dcc')) && !DB.dclive, 'Discord posting starts paused (Blue: not launched yet)');
await p.click('[data-dclive="1"]'); await p.waitForTimeout(400); ok(DB.dclive && /Posting is on/.test(await p.textContent('.dcc')), '▶️ Start posting turns it on');
await p.click('[data-dclive="0"]'); await p.waitForTimeout(400); ok(!DB.dclive && /Paused/.test(await p.textContent('.dcc')), '⏸️ Pause posting turns it off again');
await p.click('[data-dclive="1"]'); await p.waitForTimeout(400);
// Blue, 21 Dec: "i want some to go into announcements, but then i want the blue hq updates to go into Blue hq updates" + the new news channel
// Blue, 23 Dec (channels renamed): app updates → ꜱᴛᴀᴛᴜꜱ・ᴜᴘᴅᴀᴛᴇꜱ, no news channel, schedule picture → ɴᴏᴛɪᴄᴇꜱ, reinforcement asks → ᴇᴠᴇɴᴛ・ᴜᴘᴅᴀᴛᴇꜱ
ok(await p.isVisible('#dcu-ann') && await p.isVisible('#dcu-upd') && await p.isVisible('#dcu-sched') && await p.isVisible('#dcu-ev') && await p.isVisible('#dcu-mail') && await p.isVisible('#dcu-evt') && !(await p.isVisible('#dcu-news')) && /1️⃣ #announcements[\s\S]*2️⃣ ᴇᴠᴇɴᴛ・ᴀɴɴᴏᴜɴᴄᴇᴍᴇɴᴛꜱ[\s\S]*3️⃣ ᴅᴀɪʟʏ・ᴍᴀɪʟ[\s\S]*4️⃣ ꜱᴛᴀᴛᴜꜱ・ᴜᴘᴅᴀᴛᴇꜱ[\s\S]*5️⃣ ɴᴏᴛɪᴄᴇꜱ → ᴇᴠᴇɴᴛ ꜱᴄʜᴇᴅᴜʟᴇ[\s\S]*6️⃣ ʟᴇᴀᴅᴇʀ・ᴛᴀꜱᴋꜱ[\s\S]*8️⃣ ᴇᴠᴇɴᴛ・ᴜᴘᴅᴀᴛᴇꜱ/.test(await p.textContent('.dcc')), 'clear boxes: announcements, event announcements, daily mail, status updates, notices (schedule), leader tasks, event updates; no news');
await p.fill('#dcu-ev', 'https://discord.com/api/webhooks/123456789013/abcdefghijklmnopqrstuvwxyz_EVUP'); await p.click('[data-dcset="ev"]'); await p.waitForTimeout(400);
ok(DB.hooks.some(h => h.k === 'ev') && DB.hooks.some(h => h.k === 'ann'), 'the event updates link saves in its own box, announcements untouched');
ok(await noSide(p), 'Discord card fits 320 px'); await (await p.$('.dcc')).screenshot({ path: shots + '/discord-card.png' });
await ctx.close();
({ ctx, p } = await phone('discord2'));
await login(p, 'blue', mem['blue'].pin); await close(p);
await subTo(p, 'events', 'week'); ok(/post by themselves in our Discord/.test(await txt(p)), 'Events → Week says event reminders post in Discord by themselves');
await tabTo(p, 'lead'); await close(p); await p.click('[data-lsub="duty"]').catch(() => {}); await p.waitForTimeout(300);
ok(/Posting by itself in .*Discord/.test(await txt(p)) && /event reminders 10 min before/.test(await txt(p)), 'leaders’ duties say what posts by itself');
await ctx.close();

// 11) Blue, 21 Dec: 🔑 Get my login button for Discord ("Is it possible for people to be able to click something on discord so it automatically sends them their log in info?")
({ ctx, p } = await phone('dbot'));
await login(p, 'blue', mem['blue'].pin); await close(p);
await tabTo(p, 'lead'); await close(p);
const dbc = () => p.textContent('.dcc:has([data-dbopen])');
ok(await p.isVisible('[data-dbopen]') && !(await p.isVisible('#dbtok')), 'Blue sees a folded 🔑 Discord login button card in Leaders');
await p.click('[data-dbopen]'); await p.waitForSelector('#dbtok', { timeout: 8000 });
ok(/Not set up/.test(await dbc()) && /Reset Token/.test(await dbc()), 'the card says how to make the bot');
await p.fill('#dbtok', 'not a token'); await p.click('[data-dbsave]'); await p.waitForTimeout(400);
ok(/doesn’t look like a bot token/.test(await dbc()), 'a wrong token is refused');
const TOKX = 'MTMwMDAwMDAwMDAwMDAwMDAw.GabcDE.abcdefghijklmnopqrstuvwxyz0123456789';
await p.fill('#dbtok', TOKX); await p.click('[data-dbsave]'); await p.waitForTimeout(600);
const inv = await p.getAttribute('.dcc a[href*="oauth2/authorize"]', 'href').catch(() => '');
ok(/is set up/.test(await dbc()) && /client_id=1300000000000000000/.test(inv || '') && !(await p.content()).includes(TOKX), 'saving the token sets up the bot, gives an Add the bot link, and never shows the token again');
await p.fill('#dbch', 'https://discord.com/channels/123456/654321'); await p.click('[data-dbpost]'); await p.waitForTimeout(600);
ok(/Posted in/.test(await dbc()) && /Post again/.test(await dbc()), 'pasting a channel link posts the button');
ok(await noSide(p), 'login button card fits 320 px'); await (await p.$('.dcc:has([data-dbopen])')).screenshot({ path: shots + '/discord-bot-card.png' });
await tabTo(p, 'logins'); await p.waitForSelector('.drc', { timeout: 8000 }); await p.waitForTimeout(400);
ok(/Discord login requests/.test(await p.textContent('.drc')) && /1 waiting/.test(await p.textContent('.drc')) && /TestDiscordName/.test(await p.textContent('.drc')), 'Logins shows the Discord login request');
ok(await p.$eval('.drc select', s => s.value) === DPM.u, 'the matching member is picked already');
ok(await noSide(p), 'Discord requests fit 320 px'); await (await p.$('.drc')).screenshot({ path: shots + '/discord-requests.png' });
await p.click('.drc [data-drok]'); await p.waitForTimeout(600);
ok(DB.bot.links[0].st === 'ok' && /DMed them their login/.test(await p.textContent('.drc')) && /Linked \(1\)/.test(await p.textContent('.drc')), 'That’s them links the Discord and says the bot DMed them');
await ctx.close();

// 12) Blue, 21 Dec: event levels, might needed, ratings and comments ("I really want to have members contribute and be as involved as possible")
({ ctx, p } = await phone('events-lv'));
await login(p, DPM.u, DPM.pin); await close(p);
await subTo(p, 'events', 'levels'); await p.waitForSelector('#evlv', { timeout: 8000 }); await p.waitForTimeout(300);
if (await p.$('#evlv [data-evold]') && (await p.$$('#evlv [data-evrate]')).length < 3) { await p.click('#evlv [data-evold]'); await p.waitForTimeout(300); } // e.g. on Mondays, past ones sit under 'Earlier this week'
const pastKeys = [...new Set(await p.$$eval('#evlv [data-evrate]', bs => bs.map(b => b.dataset.evrate.split('|')[0])))];
ok(pastKeys.length > 0 && (await p.$$('#evlv [data-evrate]')).length >= 3, `Events shows 🏆 Event levels with rating buttons for past events (${pastKeys.length})`);
ok(!(await p.$('#evlv [data-evedit]')), 'members can’t set the level');
ok(!pastKeys.some(k => k.startsWith('ch2')) && /Cheese Thief 1 & 2/.test(await p.textContent('#evlv')), 'Cheese Thief 1 and 2 share one level row');
const EK = pastKeys[0], others = Object.values(mem).filter(m => m.srvs.includes('402') && m.u !== DPM.u).slice(0, 2);
DB.ev['402'] = { [EK]: { res: { lvl: 7, might: '9.8M', note: null }, fb: Object.fromEntries(others.map(m => [m.u, { rate: 'easy', comment: null }])) } };
const row = `#evlv .evr:has([data-evrate="${EK}|easy"])`;
await p.click(`[data-evrate="${EK}|easy"]`); await p.waitForTimeout(500);
ok(/We did:\s*Lv 7/.test(await p.textContent(row)) && /Might needed:\s*9\.8M/.test(await p.textContent(row)), 'the level and might needed show on the event');
ok(DB.ev['402'][EK].fb[DPM.u].rate === 'easy' && /Most of you said it was easy/.test(await p.textContent(row)), 'rating it easy saves, and 3 easy votes say “time to go a level higher”');
await p.click(`[data-evopen="${EK}"]`); await p.waitForTimeout(200);
await p.fill(`#evc-${EK}`, 'cheese was so fun tonight'); await p.click(`[data-evsay="${EK}"]`); await p.waitForTimeout(500);
ok(DB.ev['402'][EK].fb[DPM.u].comment === 'cheese was so fun tonight' && /cheese was so fun tonight/.test(await p.textContent(row)), 'a member can leave a comment and everyone sees it');
ok(await noSide(p), 'event levels fit 320 px'); await (await p.$('#evlv')).screenshot({ path: shots + '/event-levels.png' });
await ctx.close();
({ ctx, p } = await phone('events-lead'));
await login(p, 'blue', mem['blue'].pin); await close(p);
await p.click('[data-srv="402"]').catch(() => {}); await p.waitForTimeout(400);
await subTo(p, 'events', 'levels'); await p.waitForSelector('#evlv', { timeout: 8000 }); await p.waitForTimeout(400);
if (!(await p.$(`[data-evedit="${EK}"]`)) && await p.$('#evlv [data-evold]')) { await p.click('#evlv [data-evold]'); await p.waitForTimeout(300); }
await p.click(`[data-evedit="${EK}"]`); await p.waitForTimeout(200);
await p.fill(`#evl-${EK}`, '8'); await p.fill(`#evm-${EK}`, '12M'); await p.click(`[data-evsave="${EK}"]`); await p.waitForTimeout(500);
ok(DB.ev['402'][EK].res.lvl === 8 && /We did:\s*Lv 8/.test(await p.textContent(`#evlv .evr:has([data-evrate="${EK}|easy"])`)), 'a leader sets the level and might needed');
await p.click(`[data-evopen="${EK}"]`); await p.waitForTimeout(200);
await p.click(`[data-evhide="${EK}|${DPM.u}"]`); await p.waitForTimeout(500);
ok(DB.ev['402'][EK].fb[DPM.u].comment === null && DB.ev['402'][EK].fb[DPM.u].rate === 'easy', 'a leader can hide a comment (the rating stays)');
ok(!!(await p.$('#evlv [data-evlater]')), 'leaders get ✏️ Later this week, so the Goddess can set levels any time');
await ctx.close();
// Blue, 23 Dec: Undead Siege asks if you got through all 20 waves (or which wave you burned at), and takes a battle report screenshot.
// Comments and screenshots each stay folded until tapped
{ ({ ctx, p } = await phone('events-siege'));
  await login(p, DPM.u, DPM.pin); await close(p);
  await subTo(p, 'events', 'levels'); await p.waitForSelector('#evlv', { timeout: 8000 }); await p.waitForTimeout(300);
  if (await p.$('#evlv [data-evold]') && !(await p.$('#evlv [data-evwave]'))) { await p.click('#evlv [data-evold]'); await p.waitForTimeout(300); }
  const SK = await p.$$eval('#evlv [data-evwave]', bs => (bs[0] ? bs[0].dataset.evwave.split('|')[0] : ''));
  if (!SK) ok(false, 'an Undead Siege row in the last 7 days asks about the 20 waves (none found)');
  else {
    const r0 = `#evlv .evr:has([data-evwave^="${SK}|"])`;
    ok(/Did you get through all 20 waves\?/.test(await p.textContent(r0)) && !(await p.$eval(r0, r => [...r.querySelectorAll('details')].some(d => d.open))) && /📎 Battle reports/.test(await p.textContent(r0)) && /💬 Comments/.test(await p.textContent(r0)), 'Undead Siege asks about the 20 waves, with 💬 Comments and 📎 Battle reports folded until tapped');
    await p.click(`[data-evwave="${SK}|20|1"]`); await p.waitForTimeout(400);
    ok(DB.ev['402'][SK].fb[DPM.u].wave === 20 && DB.ev['402'][SK].fb[DPM.u].reinf === true, '“All 20 with reinforcements” saves');
    await p.click(`[data-evwave="${SK}|burn"]`); await p.waitForTimeout(200);
    await p.fill(`#evw-${SK}`, '12'); await p.click(`[data-evwsave="${SK}"]`); await p.waitForTimeout(400);
    ok(DB.ev['402'][SK].fb[DPM.u].wave === 12 && /upload a screenshot of your battle report/.test(await p.textContent('#evlv')) && await p.$eval(`${r0} details:has([data-evshots])`, d => d.open), 'burning at wave 12 saves, asks for the battle report and opens 📎 Battle reports');
    await p.setInputFiles(`input[data-evshot="${SK}"]`, { name: 'report.png', mimeType: 'image/png', buffer: fs.readFileSync(dir + '/icons/icon-192.png') }); await p.waitForTimeout(1200);
    ok(!!DB.ev['402'][SK].fb[DPM.u].shot && (await p.$$(`${r0} .evpics img`)).length === 1 && /Change my screenshot/.test(await p.textContent(r0)), 'a member uploads a battle report screenshot and it shows under 📎 Battle reports');
    ok(await noSide(p), 'Undead Siege waves and screenshots fit 320 px'); await (await p.$(r0)).screenshot({ path: shots + '/event-siege.png' });
    await ctx.close();
    ({ ctx, p } = await phone('events-siege-lead'));
    await login(p, 'blue', mem['blue'].pin); await close(p);
    await p.click('[data-srv="402"]').catch(() => {}); await p.waitForTimeout(400);
    await subTo(p, 'events', 'levels'); await p.waitForSelector('#evlv', { timeout: 8000 }); await p.waitForTimeout(300);
    if (await p.$('#evlv [data-evold]') && !(await p.$(`[data-evwave^="${SK}|"]`))) { await p.click('#evlv [data-evold]'); await p.waitForTimeout(300); }
    ok((await p.textContent(`#evlv .evr:has([data-evwave^="${SK}|"])`)).includes(`Leaders: burned ${DPM.n} (wave 12)`), 'leaders see who burned at which wave');
  }
  await ctx.close(); }

// Home Screen app (Blue, 22 Dec: "bar still jumps"): the page scrolls inside #scr and the bottom bar is not fixed
({ ctx, p } = await phone('homescreen', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'));
await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
await p.reload(); await p.waitForSelector('#lu', { timeout: 15000 });
await login(p, 'blue', mem['blue'].pin); await close(p); await tabTo(p, 'today'); await p.waitForTimeout(300);
const navAt = () => p.evaluate(() => { const n = document.getElementById('nav'), r = n.getBoundingClientRect(); return { pos: getComputedStyle(n).position, bottom: Math.round(r.bottom), h: innerHeight }; });
let na = await navAt();
ok(await p.evaluate(() => document.documentElement.classList.contains('app') && !!document.querySelector('#scr > #hdr') && !!document.querySelector('#scr > #main')), 'Home Screen app: the page sits in its own scroll box');
ok(na.pos !== 'fixed' && Math.abs(na.bottom - na.h) <= 1, 'Home Screen app: the bottom bar is in the page flow, at the bottom of the screen');
const scr0 = await p.evaluate(() => { const e = document.getElementById('scr'); e.scrollTop = 600; return { top: e.scrollTop, win: document.scrollingElement.scrollHeight - innerHeight }; });
na = await navAt();
ok(scr0.top > 100 && scr0.win <= 1 && Math.abs(na.bottom - na.h) <= 1, 'Home Screen app: scrolling moves the page, not the window, and the bar stays put');
ok(await p.evaluate(() => { const e = document.getElementById('scr'); return e.scrollWidth <= e.clientWidth + 1; }), 'Home Screen app: no sideways scroll at 320 px');
await tabTo(p, 'events'); await p.waitForTimeout(200);
ok(await p.evaluate(() => document.getElementById('scr').scrollTop === 0), 'Home Screen app: a new tab starts at the top');
await tabTo(p, 'lead'); await close(p);
const pjs = await p.$$('[data-plopen]'), pj = pjs[pjs.length - 1];
await pj.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
const y1 = await p.evaluate(() => document.getElementById('scr').scrollTop);
await pj.click(); await p.waitForTimeout(300);
ok(pjs.length > 2 && y1 > 100 && Math.abs(await p.evaluate(() => document.getElementById('scr').scrollTop) - y1) <= 2, 'Home Screen app: opening a job redraws the page and keeps your place');
await p.screenshot({ path: shots + '/homescreen-scrolled.png' });
await ctx.close();

} catch (e) { results.push('CRASH ' + e.message.split('\n').slice(0, 12).join(' / ')); }
await b.close(); srv.close();
console.log(results.join('\n'));
console.log(errs.length ? 'PAGE ERRORS:\n' + errs.slice(0, 20).join('\n') : 'no page errors');
