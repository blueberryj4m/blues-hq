// Unu HQ api (forked from Blue's HQ api, 21 Dec 2026): one Edge Function for logins, the send box, announcements, picks and push notifications,
// plus the R5's own controls (look and names, logins, approvals) and the R5's wishlist for Blue. Its own tables (unu_*), its own site (/blues-hq/unu/).
// Every table is RLS-locked; this function is the only door in. Deploy with verify_jwt = false (it checks its own sessions).
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
// Unu's own tables (unu_*), kept apart from Blue's HQ: every read and write goes through T()
const T = (n: string) => db.from('unu_' + n);
const SITE = 'https://blueberryj4m.github.io/blues-hq/unu/';
const OK_ORIGIN = /^(https:\/\/blueberryj4m\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const te = new TextEncoder();

// ---------- small helpers ----------
const b64u = (u8: Uint8Array) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64 = (u8: Uint8Array) => btoa(String.fromCharCode(...u8));
const hexToU8 = (h: string): Uint8Array<ArrayBuffer> => Uint8Array.from((h.replace(/^\\x/, '').match(/../g) || []).map(x => parseInt(x, 16)));
const u8ToHex = (u8: Uint8Array) => '\\x' + [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)));
async function pbkdf2(pin: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 256));
}
function same(a: Uint8Array, b: Uint8Array) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
const sameStr = (a: string, b: string) => same(te.encode(a), te.encode(b));
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const SRVS = ['376'];
class Fail extends Error { constructor(public code: number, msg: string) { super(msg); } }
// Server time is UTC-2; weeks run Monday to Sunday in server time.
function weekKey(d = new Date()) {
  const t = new Date(d.getTime() - 2 * 3600e3); const day = (t.getUTCDay() + 6) % 7;
  const mon = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - day));
  return mon.toISOString().slice(0, 10);
}

// ---------- sessions ----------
type Me = { username: string; name: string; role: string; srvs: string[]; own: boolean; jobs: Record<string, string[]>; council: string[]; prefs: Record<string, unknown> };
async function auth(tok: unknown): Promise<Me> {
  if (typeof tok !== 'string' || tok.length < 20) throw new Fail(401, 'login');
  const th = u8ToHex(await sha(tok));
  const { data } = await T('sessions').select('username, last_seen, unu_members!inner(name, role, srvs, active, pin, prefs)').eq('token_hash', th).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const m = data && (data as any).unu_members;
  if (!data || !m || !m.active) throw new Fail(401, 'login');
  if (Date.now() - new Date(data.last_seen).getTime() > 6 * 3600e3) await T('sessions').update({ last_seen: new Date().toISOString() }).eq('token_hash', th);
  return await withRoles({ username: data.username, name: m.name, role: m.role, srvs: m.srvs, own: !m.pin, jobs: {}, council: [], prefs: m.prefs || {} });
}
// The R5's roles doc (per alliance) adds Council members to the leaders and names each leader's jobs.
async function withRoles(me: Me): Promise<Me> {
  const { data } = await T('docs').select('srv, v').eq('k', 'roles').in('srv', me.srvs);
  for (const d of data || []) {
    const v = d.v || {}, who = v.who || {};
    me.jobs[d.srv] = Object.keys(who).filter(id => (who[id] || []).includes(me.username));
    if ((v.council || []).includes(me.username)) me.council.push(d.srv);
  }
  if (me.role === 'member' && me.council.length) me.role = 'leader';
  return me;
}
const isLead = (me: Me) => me.role === 'leader' || me.role === 'king';
// ---------- the R5's look and names (docs 'all'/'look'): read by everyone, even before logging in ----------
type Look = { app: string; al: string; tag: string; r5: string; r5n: string; pick: string; pickEnd: string; [k: string]: unknown };
const LOOK0: Look = { app: 'UnU HQ', al: 'UnU', tag: 'UnU', r5: 'R5', r5n: '', pick: '17:00', pickEnd: '' };
let LOOKC: { at: number; v: Look; rev: number } | null = null;
async function getLook(fresh = false) {
  if (!fresh && LOOKC && Date.now() - LOOKC.at < 60e3) return LOOKC;
  const { data } = await T('docs').select('v, rev').eq('srv', 'all').eq('k', 'look').maybeSingle();
  LOOKC = { at: Date.now(), v: { ...LOOK0, ...((data?.v as Look) || {}) }, rev: data?.rev || 0 };
  return LOOKC;
}
const r5Of = async () => { const L = (await getLook()).v; return L.r5n || L.r5 || 'R5'; };
const appOf = async () => (await getLook()).v.app || 'the app';
const meOut = (me: Me) => ({ u: me.username, n: me.name, role: me.role, srvs: me.srvs, own: me.own, jobs: me.jobs, council: me.council, prefs: me.prefs });
const canLogins = (me: Me, srv: string) => me.role === 'king' || (me.role === 'leader' && (me.jobs[srv] || []).includes('recruiter'));

async function tooMany(k: string, mins: number, max: number) {
  const since = new Date(Date.now() - mins * 60e3).toISOString();
  const { count } = await T('login_attempts').select('id', { count: 'exact', head: true }).eq('k', k).eq('ok', false).gte('at', since);
  return (count || 0) >= max;
}
async function login(b: Record<string, unknown>, ip: string) {
  const u = clean(b.u, 40).toLowerCase(), pin = clean(b.pin, 40);
  if (!u || !pin) throw new Fail(400, 'Enter your username and PIN.');
  if (await tooMany('u:' + u, 15, 8) || (ip && await tooMany('ip:' + ip, 15, 40))) throw new Fail(429, 'Too many tries. Wait 15 minutes, or ask a leader for your login.');
  const uq = u.replace(/["\\,()]/g, '');
  const { data: rows } = await T('members').select('*').or(`username.eq."${uq}",login_name.eq."${uq}"`).eq('active', true).limit(1);
  const m = rows && rows[0];
  const ok = !!m && (m.pin_hash ? same(await pbkdf2(pin, hexToU8(m.pin_salt), m.pin_iter), hexToU8(m.pin_hash)) : !!m.pin && sameStr(pin, m.pin));
  await T('login_attempts').insert([{ k: 'u:' + u, ok }, ...(ip ? [{ k: 'ip:' + ip, ok }] : [])]);
  if (!m || !ok) throw new Fail(403, 'That username and PIN don’t match. Check them against the message you got, or ask a leader.');
  const upd: Record<string, unknown> = {};
  if (!m.pin_hash) { const salt = crypto.getRandomValues(new Uint8Array(16)); upd.pin_salt = u8ToHex(salt); upd.pin_hash = u8ToHex(await pbkdf2(pin, salt, 100000)); upd.pin_iter = 100000; }
  if (Object.keys(upd).length) await T('members').update(upd).eq('username', m.username);
  const tok = b64u(crypto.getRandomValues(new Uint8Array(32)));
  await T('sessions').insert({ token_hash: u8ToHex(await sha(tok)), username: m.username, device: clean(b.dev, 80) || null });
  const me = await auth(tok);
  return { tok, me: meOut(me) };
}

// ---------- push ----------
let APPSERVER: webpush.ApplicationServer | null = null, VAPID_PUB = '';
async function appServer() {
  if (APPSERVER) return APPSERVER;
  const { data } = await T('app_kv').select('v').eq('k', 'vapid').maybeSingle();
  let exported = data?.v as webpush.ExportedVapidKeys | undefined;
  if (!exported) {
    exported = await webpush.exportVapidKeys(await webpush.generateVapidKeys({ extractable: true }));
    const { error } = await T('app_kv').insert({ k: 'vapid', v: exported });
    if (error) { const again = await T('app_kv').select('v').eq('k', 'vapid').single(); exported = again.data!.v; }
  }
  const keys = await webpush.importVapidKeys(exported!, { extractable: false });
  VAPID_PUB = await webpush.exportApplicationServerKey(keys);
  APPSERVER = await webpush.ApplicationServer.new({ contactInformation: SITE, vapidKeys: keys });
  return APPSERVER;
}
type Msg = { title: string; body: string; url?: string; tag?: string };
async function push(where: { topic?: string; srvs?: string[]; users?: string[] }, msg: Msg) {
  if (where.users && !where.users.length) return 0;
  const as = await appServer();
  let q = T('push_subs').select('endpoint, p256dh, auth, username');
  if (where.topic) q = q.contains('topics', [where.topic]);
  if (where.srvs) q = q.overlaps('srvs', where.srvs);
  if (where.users) q = q.in('username', where.users);
  const { data: subs } = await q;
  let sent = 0;
  await Promise.all((subs || []).map(async s => {
    try {
      await as.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }).pushTextMessage(JSON.stringify({ ...msg, url: msg.url || SITE }), { ttl: 6 * 3600 });
      sent++; await T('push_subs').update({ last_ok: new Date().toISOString(), fails: 0 }).eq('endpoint', s.endpoint);
    } catch (e) {
      const st = (e as { response?: Response }).response?.status;
      if (st === 404 || st === 410) await T('push_subs').delete().eq('endpoint', s.endpoint);
      else await T('push_subs').update({ fails: 1 }).eq('endpoint', s.endpoint);
    }
  }));
  return sent;
}
const TIMER_KINDS = ['claim', 'help', 'plunder', 'minister', 'other'];
const TOPICS = ['urgent', 'news', 'leader', 'caravan', 'duel', 'events', 'cheese', 'elixir', 'inbox', 'reset'];

// ---------- feed ----------
async function feed(me: Me, srv: string) {
  if (!me.srvs.includes(srv)) srv = me.srvs[0];
  const now = new Date().toISOString(), wk = weekKey();
  const posts = await T('posts').select('id, srv, kind, title, body, urgent, created_at, expires_at, author').in('srv', [srv, 'all']).eq('deleted', false)
    .or(`expires_at.is.null,expires_at.gt.${now}`).order('created_at', { ascending: false }).limit(30);
  const names: Record<string, string> = {};
  const authors = [...new Set((posts.data || []).map(p => p.author))];
  if (authors.length) { const r = await T('members').select('username, name').in('username', authors); (r.data || []).forEach(x => { names[x.username] = x.name; }); }
  const mine = await T('sendbox').select('id, kind, subject, status, reply, created_at').eq('username', me.username).order('created_at', { ascending: false }).limit(20);
  const picks = await T('picks').select('event, username, choice').eq('srv', srv).eq('week', wk);
  const out: Record<string, unknown> = {
    me: meOut(me), srv, week: wk,
    posts: (posts.data || []).map(p => ({ id: p.id, kind: p.kind, title: p.title, body: p.body, urgent: p.urgent, at: p.created_at, until: p.expires_at, by: names[p.author] || p.author, mine: p.author === me.username })),
    sent: mine.data || [],
    myPicks: Object.fromEntries((picks.data || []).filter(p => p.username === me.username).map(p => [p.event, p.choice])),
  };
  if (isLead(me)) {
    const pn: Record<string, string> = {};
    const pu = [...new Set((picks.data || []).map(p => p.username))];
    if (pu.length) { const r = await T('members').select('username, name').in('username', pu); (r.data || []).forEach(x => { pn[x.username] = x.name; }); }
    out.picks = (picks.data || []).map(p => ({ event: p.event, who: pn[p.username] || p.username, choice: p.choice }));
    const ib = await T('sendbox').select('id, username, srv, kind, about_leader, subject, body, status, reply, created_at').order('created_at', { ascending: false }).limit(100);
    const rows = (ib.data || []).filter(r => me.role === 'king' || (!r.about_leader && (!r.srv || r.srv === srv)));
    const un: Record<string, string> = {};
    const uu = [...new Set(rows.map(r => r.username))];
    if (uu.length) { const r = await T('members').select('username, name').in('username', uu); (r.data || []).forEach(x => { un[x.username] = x.name; }); }
    // Leaders see help and rank requests in full; for everything else only the type, status and date. Reports about leaders only reach the R5.
    out.inbox = rows.map(r => me.role === 'king' || r.kind === 'help' || r.kind === 'rank'
      ? { id: r.id, kind: r.kind, who: un[r.username] || r.username, srv: r.srv, subject: r.subject, body: r.body, status: r.status, reply: r.reply, at: r.created_at, aboutLeader: r.about_leader, full: true }
      : { id: r.id, kind: r.kind, status: r.status, at: r.created_at, subject: r.kind === 'safehouse' ? r.subject : undefined, full: false });
  }
  return out;
}


// ---------- data keys ----------
// The public data.js is sealed with keys made from a master secret that only this function and the daily build hold (Unu's own master).
// A member gets the keys for their own alliances (plus the leader key if they lead) after logging in.
let MASTER: CryptoKey | null = null;
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(label: string) {
  if (!MASTER) {
    const { data } = await T('app_kv').select('v').eq('k', 'master').single();
    MASTER = await crypto.subtle.importKey('raw', unb64(String(data!.v)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  }
  return new Uint8Array(await crypto.subtle.sign('HMAC', MASTER, te.encode(label)));
}
async function keys(me: Me, built: unknown) {
  const bt = Math.floor(Number(built));
  if (!bt || bt < 1.7e12 || bt > Date.now() + 864e5) throw new Fail(400, 'Bad data version.');
  const out = { built: bt, ak: {} as Record<string, string>, lk: {} as Record<string, string>, mk: b64(await derive(`me|${me.username}|${bt}`)) };
  for (const s of me.srvs) { out.ak[s] = b64(await derive(`al|${s}|${bt}`)); if (isLead(me)) out.lk[s] = b64(await derive(`ld|${s}|${bt}`)); }
  return out;
}
async function openSealed(raw: Uint8Array<ArrayBuffer>, sealed: string) {
  const [iv, ct] = sealed.split('.').map(unb64);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)));
}

// ---------- shared docs (roles, caravan, elixir, research...) ----------
// roles: leaders only. opp: this week's duel opponent and "no KvK", set by leaders, read by everyone.
const DOC_KING = /^(roles)$/, DOC_LEAD = /^(caravan|elixir|research|plan|lnotes|lead|opp)$/, DOC_ALL = /^(caravan|elixir|research|opp)$/;
async function docs(me: Me, srv: string) {
  const { data } = await T('docs').select('k, v, rev, updated_by, updated_at').eq('srv', srv).neq('k', 'lead'); // 'lead' (the whole leadership record) is big: fetched on its own with op 'doc'
  return Object.fromEntries((data || []).filter(d => isLead(me) || DOC_ALL.test(d.k)).map(d => [d.k, { v: d.v, rev: d.rev, by: d.updated_by, at: d.updated_at }]));
}
async function putDoc(me: Me, srv: string, k: string, v: unknown, rev: unknown) {
  if (!(DOC_KING.test(k) ? me.role === 'king' : DOC_LEAD.test(k) && isLead(me))) throw new Fail(403, k === 'roles' ? 'Only the R5 can change roles. Send a suggestion instead.' : 'Only leaders can change this.');
  if (JSON.stringify(v ?? null).length > (k === 'lead' ? 1500000 : 200000)) throw new Fail(400, 'That’s too big to save.');
  const { data: cur } = await T('docs').select('rev, v').eq('srv', srv).eq('k', k).maybeSingle();
  if (cur && rev !== undefined && Number(rev) !== cur.rev) throw new Fail(409, 'Someone else just saved this. It has been reloaded, so check and try again.');
  const nr = (cur?.rev || 0) + 1, at = new Date().toISOString();
  if (cur) {
    const { data: upd, error } = await T('docs').update({ v, rev: nr, updated_by: me.username, updated_at: at }).eq('srv', srv).eq('k', k).eq('rev', cur.rev).select('rev');
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    if (!upd || !upd.length) throw new Fail(409, 'Someone else just saved this. It has been reloaded, so check and try again.');
  }
  else { const { error } = await T('docs').insert({ srv, k, v, rev: nr, updated_by: me.username, updated_at: at }); if (error) throw new Fail(409, 'Someone else just saved this. Try again.'); }
  await T('doc_log').insert({ srv, k, v, by: me.username });
  return { rev: nr, at };
}

// ---------- leaders' duty board: who's on what today (history only for the R5) ----------
async function duty(me: Me, srv: string, day: string) {
  const { data } = await T('duty').select('task, username, state, helping, note, at').eq('srv', srv).eq('day', day);
  const names = await nameMap((data || []).map(r => r.username));
  return (data || []).map(r => ({ ...r, who: names[r.username] || r.username }));
}
async function nameMap(us: string[]) {
  const out: Record<string, string> = {}, uu = [...new Set(us)].filter(Boolean);
  if (uu.length) { const r = await T('members').select('username, name').in('username', uu); (r.data || []).forEach(x => { out[x.username] = x.name; }); }
  return out;
}
const serverDay = (ms = Date.now()) => new Date(ms - 2 * 3600e3).toISOString().slice(0, 10);

// ---------- scheduled pushes from the build (sealed in the public data.js) ----------
type Item = { key: string; at: number; topic: string; srvs?: string[]; users?: string[]; pick?: { srv: string; event: string; week: string; choices: string[] }; title: string; body: string; url?: string };
let SCHED: { built: number; items: Item[] } | null = null, SCHED_CHECK = 0;
async function siteSched() {
  if (SCHED && Date.now() - SCHED_CHECK < 20 * 60e3) return SCHED.items;
  SCHED_CHECK = Date.now();
  try {
    const ver = await (await fetch(SITE + 'ver.json?t=' + Date.now())).json();
    if (!SCHED || SCHED.built !== ver.built) {
      const txt = await (await fetch(SITE + 'data.js?b=' + ver.built)).text();
      const app = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
      SCHED = { built: app.built, items: app.sched ? (await openSealed(await derive(`sched|${app.built}`), app.sched)).items || [] : [] };
    }
  } catch (e) { console.error('sched', e); }
  return SCHED ? SCHED.items : [];
}

// ---------- leaders' record (Caravan, Elixir, Optimizer; docs k 'lead'): what members see is worked out live from it ----------
const hhmm = (t: unknown, d: number) => { const m = /^(\d\d?):(\d\d)$/.exec(String(t || '')); return m ? Math.min(23.75, +m[1] + +m[2] / 60) : d; };
const ELIB: [string, string, string, number][] = [['obs', 'Observatory', '🔭', 1], ['al1', 'Alchemy 1', '⚗️', 1], ['al2', 'Alchemy 2', '⚗️', 1], ['mig', 'Migration Portal', '🌀', 1], ['ht1', 'Healing Tents 1 & 2', '⛺', 1], ['ht2', 'Healing Tents 3 & 4', '⛺', 1], ['hit', 'Enemy Hitters', '💥', 1], ['cas', 'Elixir Castle', '🏰', 2], ['alt', 'Cursed Altar', '💀', 2], ['rel', 'War Relic', '⚔️', 2]];
const sDay = (ms: number) => new Date(ms - 2 * 3600e3).toISOString().slice(0, 10); // server date (UTC−2)
const addD = (k: string, n: number) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const sunday = (k: string) => addD(k, -new Date(k + 'T00:00:00Z').getUTCDay());
const atS = (k: string, h: number) => Date.parse(k + 'T00:00:00Z') + (h + 2) * 3600e3; // server time -> ms
// deno-lint-ignore no-explicit-any
type J = any;
// same as build.mjs leadInfo (keep the two in step)
function leadInfo(st: J, today: string) {
  const P = new Map<string, J>((st.players || []).map((p: J) => [p.id, p]));
  const nm = (id: string) => (P.get(id) || {}).name || '';
  const days: Record<string, J> = (st.car && st.car.days) || {};
  const from = addD(sunday(today), -7), to = addD(sunday(today), 13);
  const car = Object.keys(days).filter(k => k >= from && k <= to).sort().map(k => { const d = days[k]; return [k, nm(d.c), nm(d.g), (d.ns || []).map(nm).filter(Boolean)]; });
  const per: Record<string, { turns: number; ns: number; days: string[]; nsDays: string[] }> = {};
  const P_ = (id: string) => per[id] || (per[id] = { turns: 0, ns: 0, days: [], nsDays: [] });
  for (const [k, d] of Object.entries(days)) {
    if (d.c) { const x = P_(d.c); x.days.push(k); if (k < today) x.turns++; }
    for (const id of d.ns || []) { const x = P_(id); x.ns++; x.nsDays.push(k); if (d.c !== id && k < today) x.turns++; }
  }
  const games = ((st.eli && st.eli.games) || []).slice().sort((a: J, b: J) => a.date < b.date ? -1 : 1);
  const dates = [...new Set(games.map((g: J) => g.date))].slice(-2);
  const eg = games.filter((g: J) => dates.includes(g.date)).map((g: J) => ({
    date: g.date, team: g.team, time: g.time || '', res: !!g.res,
    pos: Object.fromEntries(ELIB.map(([b]) => [b, ((g.pos || {})[b] || []).map(nm)])),
    su: (g.su || []).map((x: J) => [nm(x.id), x.sub ? 1 : 0]).filter((x: J) => x[0]),
    pts: (g.pl || []).map((x: J) => [nm(x.id), x.pts]).filter((x: J) => x[0]).sort((a: J, b: J) => b[1] - a[1]),
    _su: g.su || [], _pos: g.pos || {}, _pl: g.pl || []
  }));
  const eliOf = (id: string) => eg.filter((g: J) => g._su.some((x: J) => x.id === id) || Object.values(g._pos).some((a: J) => (a || []).includes(id))).map((g: J) => {
    const s = g._su.find((x: J) => x.id === id), pl = g._pl.find((x: J) => x.id === id);
    return { date: g.date, team: g.team, time: g.time, sub: s ? !!s.sub : false, res: g.res, pts: pl ? pl.pts : null, spots: ELIB.filter(([b]) => ((g._pos[b] || []).includes(id))).map(([, n, e, sec]) => [sec, e, n]) };
  });
  const pidByUid = new Map<string, string>((st.players || []).filter((p: J) => p.uid && !p.gone).map((p: J) => [String(p.uid), p.id]));
  const noShows = Object.entries(per).filter(([, x]) => x.ns).map(([id, x]) => [nm(id), x.ns, x.nsDays.sort().pop()]).filter(x => x[0]).sort((a, b) => (b[1] as number) - (a[1] as number));
  const turns = (st.players || []).filter((p: J) => !p.gone && p.on !== false).map((p: J) => [p.name, (per[p.id] || {}).turns || 0]).sort((a: J, b: J) => a[1] - b[1]);
  return { car, eg: eg.map(({ _su, _pos, _pl, ...g }: J) => g), per, eliOf, pidByUid, noShows, turns, listAt: st.listAt || '' };
}
async function live(me: Me, srv: string) {
  if (!me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
  const { data: d } = await T('docs').select('v, rev, updated_at').eq('srv', srv).eq('k', 'lead').maybeSingle();
  if (!d) return { none: true };
  const li = leadInfo(d.v, sDay(Date.now()));
  const { data: mr } = await T('members').select('uids').eq('username', me.username).maybeSingle();
  const uid = mr && mr.uids && mr.uids[srv] ? String(mr.uids[srv]) : '';
  const pid = uid ? li.pidByUid.get(uid) : undefined, cx = pid ? li.per[pid] : null;
  return {
    srv, rev: d.rev, at: d.updated_at, al: { listAt: li.listAt, car: li.car, eli: li.eg },
    me: uid ? { car: cx ? { turns: cx.turns, ns: cx.ns, days: cx.days.sort() } : { turns: 0, ns: 0, days: [] }, eli: pid ? li.eliOf(pid) : [], inCar: !!pid } : null,
    lead: isLead(me) ? { noShows: li.noShows, turns: li.turns } : null,
  };
}
// caravan turns and Elixir games due now, straight from the leaders' records (same keys as the build used, so nothing goes twice)
async function leadPushes(now: number, from: number) {
  const items: Item[] = [];
  const { data: docs } = await T('docs').select('srv, v').eq('k', 'lead');
  if (!docs || !docs.length) return items;
  const { data: ms } = await T('members').select('username, uids').eq('active', true);
  const userOf = new Map<string, string>();
  for (const m of ms || []) for (const [s, uid] of Object.entries(m.uids || {})) userOf.set(s + ':' + String(uid), m.username);
  const due = (it: Item) => { if (it.at <= now && it.at > from) items.push(it); };
  const LK = (await getLook()).v;
  for (const d of docs) {
    const s = d.srv, v = d.v || {}, al = LK.tag || s;
    const P = new Map<string, J>((v.players || []).map((p: J) => [p.id, p]));
    const userOfId = (id: string) => { const p = P.get(id); return p && p.uid && !p.gone ? userOf.get(s + ':' + String(p.uid)) : undefined; };
    const pick = hhmm(LK.pick, 17), hm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
    for (const k of [sDay(now), addD(sDay(now), 1)]) {
      const day = ((v.car || {}).days || {})[k], u = day && day.c ? userOfId(day.c) : undefined;
      if (u) due({ key: `car-${s}-${k}-${u}`, at: atS(k, pick) - 15 * 60e3, topic: 'caravan', srvs: [s], users: [u], title: '🚚 Your caravan turn today', body: `${al}: the coachman is picked at ${hm(pick)} server time. Be online to drive it.` });
      for (const g of ((v.eli || {}).games || []).filter((g: J) => g.date === k && /^\d\d?:\d\d$/.test(g.time || ''))) {
        const [hh, mm] = g.time.split(':').map(Number), at = atS(k, hh + mm / 60) - 30 * 60e3;
        if (!(at <= now && at > from)) continue;
        const ids = new Set<string>([...(g.su || []).map((x: J) => x.id), ...Object.values(g.pos || {}).flat().filter(Boolean) as string[]]);
        for (const id of ids) {
          const uu = userOfId(id); if (!uu) continue;
          const su = (g.su || []).find((x: J) => x.id === id), spots = ELIB.filter(([b]) => (((g.pos || {})[b] || []) as string[]).includes(id)).map(x => x[1]);
          due({ key: `eli-${s}-${k}-${g.team}-${uu}`, at, topic: 'elixir', srvs: [s], users: [uu], title: `🧪 Elixir Scramble at ${g.time}`, body: su && su.sub ? `You’re a sub for team ${g.team}. Be ready in case you’re needed.` : `You’re on team ${g.team}${spots.length ? ` at ${spots.join(', ')}` : ''}.` });
        }
      }
    }
  }
  return items;
}

// ---------- Guides added in the app ----------
// The R5 and whoever holds the Guide job in the roles doc can add, edit and remove them. Pictures go to the public 'unu-guides' bucket.
const canGuide = (me: Me, srv: string) => me.role === 'king' || (isLead(me) && (srv === 'all' ? Object.values(me.jobs).some(j => j.includes('guide')) : me.srvs.includes(srv) && (me.jobs[srv] || []).includes('guide')));
const GPUB = `${SB_URL}/storage/v1/object/public/unu-guides/`;
function imgBytes(s: unknown, max: number) {
  const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(s || ''));
  if (!m) throw new Fail(400, 'Pick a picture first.');
  const bin = atob(m[2]);
  if (bin.length > max) throw new Fail(413, 'That picture is too big. Try a smaller one.');
  const u8 = Uint8Array.from(bin, c => c.charCodeAt(0));
  const ok = m[1] === 'image/webp' ? bin.slice(0, 4) === 'RIFF' && bin.slice(8, 12) === 'WEBP' : m[1] === 'image/jpeg' ? u8[0] === 0xff && u8[1] === 0xd8 : bin.slice(1, 4) === 'PNG';
  if (!ok) throw new Fail(400, 'That file isn’t a picture.');
  return { u8, type: m[1], ext: m[1] === 'image/jpeg' ? 'jpg' : m[1].slice(6) };
}
// A guide is a thread: title, optional text, and any number of pictures in order (pics: [{p, t, w, h}] = picture, thumbnail, size).
// The app makes the guide first (guideadd), then sends its pictures one by one (guidepic) so no request gets too big.
type GPic = { p: string; t: string; w: number | null; h: number | null };
const picsOf = (g: J): GPic[] => g && g.pics && g.pics.length ? g.pics : g && g.img ? [{ p: g.img, t: g.thumb, w: g.w, h: g.h }] : [];
const dim = (x: unknown) => Math.max(0, Math.min(20000, Math.round(Number(x) || 0))) || null;
const gOut = (g: J) => {
  const pics = picsOf(g);
  return { id: g.id, t: g.title, e: g.emoji, ev: g.ev || [], srv: g.srv, body: g.body || '', pics: pics.map(x => ({ k: x.p, img: GPUB + x.p, th: GPUB + x.t, w: x.w, h: x.h })),
    img: pics[0] ? GPUB + pics[0].p : '', th: pics[0] ? GPUB + pics[0].t : '', by: g.by_name, bu: g.by_user, at: g.created_at };
};
const cover = (pics: GPic[]) => ({ pics, img: pics[0]?.p ?? null, thumb: pics[0]?.t ?? null, w: pics[0]?.w ?? null, h: pics[0]?.h ?? null });
async function guideOp(me: Me, op: string, b: Record<string, unknown>) {
  if (op === 'guides') {
    const { data } = await T('guides').select('*').order('created_at', { ascending: false }).limit(300);
    return { rows: (data || []).filter(g => g.srv === 'all' || me.srvs.includes(g.srv)).map(gOut), can: ['all', ...SRVS].filter(x => canGuide(me, x)) };
  }
  const old = op === 'guideadd' ? null : (await T('guides').select('*').eq('id', String(b.id || '')).maybeSingle()).data;
  if (op !== 'guideadd' && !old) { if (op === 'guidedel') return { ok: true }; throw new Fail(404, 'That guide was removed.'); }
  if (old && !canGuide(me, old.srv)) throw new Fail(403, 'Only the R5 and the alliance’s Guide can change guides.');
  const oldPics = picsOf(old);
  if (op === 'guidedel') {
    if (oldPics.length) await db.storage.from('unu-guides').remove(oldPics.flatMap(x => [x.p, x.t]));
    await T('guides').delete().eq('id', old.id);
    return { ok: true };
  }
  if (op === 'guidepic') {
    if (oldPics.length >= 12) throw new Fail(400, 'That’s 12 pictures already. Start a new guide for more.');
    const img = imgBytes(b.img, 3_500_000), th = imgBytes(b.th, 400_000), n = b64u(crypto.getRandomValues(new Uint8Array(6))).replace(/[-_]/g, 'x');
    const pic: GPic = { p: `${old.id}-${n}.${img.ext}`, t: `${old.id}-${n}-t.${th.ext}`, w: dim(b.w), h: dim(b.h) };
    for (const [name, f] of [[pic.p, img], [pic.t, th]] as const) {
      const { error } = await db.storage.from('unu-guides').upload(name, f.u8, { contentType: f.type, cacheControl: '31536000', upsert: false });
      if (error) { console.error(error); throw new Fail(500, 'Couldn’t save the picture. Try again.'); }
    }
    const { data } = await T('guides').update({ ...cover([...oldPics, pic]), updated_at: new Date().toISOString() }).eq('id', old.id).select('*').single();
    return { row: gOut(data) };
  }
  const gs = ['all', ...SRVS].includes(String(b.for)) ? String(b.for) : 'all';
  if (!canGuide(me, gs)) throw new Fail(403, 'Only the R5 and the alliance’s Guide can add guides.');
  const title = clean(b.t, 80), emoji = clean(b.e, 8) || '📗', body = String(b.body ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, 4000);
  const ev = (Array.isArray(b.ev) ? b.ev : []).map(x => clean(x, 60)).filter(Boolean).slice(0, 4);
  if (!title) throw new Fail(400, 'Give the guide a title.');
  if (old) {
    const upd: Record<string, unknown> = { title, emoji, ev, srv: gs, body: body || null, updated_at: new Date().toISOString() };
    if (Array.isArray(b.order)) {
      const keep = [...new Set((b.order as unknown[]).map(String))].map(k => oldPics.find(x => x.p === k)).filter(Boolean) as GPic[];
      const gone = oldPics.filter(x => !keep.includes(x));
      if (gone.length) await db.storage.from('unu-guides').remove(gone.flatMap(x => [x.p, x.t]));
      Object.assign(upd, cover(keep));
    }
    const { data } = await T('guides').update(upd).eq('id', old.id).select('*').single();
    return { row: gOut(data) };
  }
  const { count } = await T('guides').select('id', { count: 'exact', head: true }).eq('by_user', me.username).gte('created_at', new Date(Date.now() - 864e5).toISOString());
  if ((count || 0) >= 20) throw new Fail(429, 'That’s 20 guides today. Add the rest tomorrow.');
  const id = b64u(crypto.getRandomValues(new Uint8Array(9))).replace(/[-_]/g, 'x');
  const { data, error } = await T('guides').insert({ id, title, emoji, ev, srv: gs, body: body || null, pics: [], by_user: me.username, by_name: me.name }).select('*').single();
  if (error) throw new Fail(500, 'Couldn’t save the guide. Try again.');
  if (me.role !== 'king') {
    const { data: kings } = await T('members').select('username').eq('role', 'king');
    await push({ topic: 'inbox', users: (kings || []).map(k => k.username) }, { title: '📘 New guide in ' + await appOf(), body: `${me.name} added “${title}”`, tag: 'guide-' + id });
  }
  return { row: gOut(data) };
}

// ---------- Unu: the R5's own controls (no Claude needed for any of these) ----------
// usernames: same rules as the app (look-alike letters read as Latin, real Cyrillic names by sound)
const TRL: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e', ґ: 'g' };
const CAPL: Record<string, string> = { А: 'a', В: 'b', Е: 'e', К: 'k', М: 'm', Н: 'h', О: 'o', Р: 'p', С: 'c', Т: 't', У: 'y', Х: 'x', І: 'i' };
const LOOKL: Record<string, string> = { р: 'p', с: 'c', у: 'y', х: 'x', е: 'e', о: 'o', а: 'a', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', һ: 'h', ӏ: 'l', ԛ: 'q', ԝ: 'w', ѵ: 'v', ӧ: 'o', ё: 'e' };
function uname(v: unknown) {
  const str = String(v || '').normalize('NFKC'), sound = /[бгджзийлптфцчшщъыьэюяБГДЖЗИЙЛПФЦЧШЩЪЫЬЭЮЯ]/.test(str);
  let out = '';
  for (const ch of str) {
    const lo = ch.toLowerCase();
    if (!sound && CAPL[ch]) out += CAPL[ch]; else if (!sound && LOOKL[ch]) out += LOOKL[ch]; else if (TRL[lo] !== undefined) out += TRL[lo];
    else out += ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  return out.replace(/[^a-z0-9]/g, '');
}
const newPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
const kingsAnd = async (job: string, srv = '376') => {
  const { data: k } = await T('members').select('username').eq('role', 'king').eq('active', true);
  const { data: rd } = await T('docs').select('v').eq('srv', srv).eq('k', 'roles').maybeSingle();
  return [...new Set([...(k || []).map(x => x.username), ...(((((rd?.v as J) || {}).who || {})[job] || []) as string[])])];
};
async function freeName(base: string) {
  const b = (base || 'player').slice(0, 20);
  for (let i = 1; i < 60; i++) {
    const u = i === 1 ? b : b + i;
    const { data } = await T('members').select('username').or(`username.eq."${u}",login_name.eq."${u}"`).limit(1);
    if (!data || !data.length) return u;
  }
  throw new Fail(409, 'Couldn’t find a free username. Try a different name.');
}
// the R5's settings. Everything is checked here, so a bad value can never break the app for members.
const HEX = /^#[0-9a-fA-F]{6}$/, HM = /^([01]?\d|2[0-3]):[0-5]\d$/, DAY = /^\d{4}-\d\d-\d\d$/;
const THEMES = ['espresso', 'midnight', 'forest', 'ocean', 'rose', 'sand', 'slate', 'plum'];
const FEATS = ['caravan', 'elixir', 'cheese', 'timers', 'repeat', 'minister', 'checklist', 'bb', 'tech', 'guides', 'stats', 'help', 'xguides'];
const okUrl = (u: unknown) => { const x = clean(u, 300); return /^https:\/\/[^\s"'<>]+$/.test(x) ? x : ''; };
function lookIn(v: J, old: Look): Look {
  const o: J = { ...old };
  const str = (k: string, max: number, min = 0) => { if (typeof v[k] === 'string') { const x = clean(v[k], max); if (x.length >= min) o[k] = x; } };
  str('app', 30, 2); str('al', 40, 1); str('tag', 8, 1); str('r5', 20, 1); str('r5n', 30); str('greet', 30); str('motto', 60); str('welcome', 400); str('rules', 2000); str('dm', 600);
  if (typeof v.pick === 'string' && HM.test(v.pick)) o.pick = v.pick;
  if (typeof v.pickEnd === 'string' && (v.pickEnd === '' || HM.test(v.pickEnd))) o.pickEnd = v.pickEnd;
  if (typeof v.cheese0 === 'string' && (v.cheese0 === '' || DAY.test(v.cheese0))) o.cheese0 = v.cheese0;
  if (typeof v.theme === 'string' && THEMES.includes(v.theme)) o.theme = v.theme;
  if (typeof v.accent === 'string' && (v.accent === '' || HEX.test(v.accent))) o.accent = v.accent.toLowerCase();
  if (typeof v.logo === 'string' && (v.logo === '' || v.logo.startsWith(GPUB + 'brand/'))) o.logo = clean(v.logo, 300);
  if (typeof v.discord === 'string') o.discord = okUrl(v.discord);
  if (v.ranks && typeof v.ranks === 'object') o.ranks = Object.fromEntries(['R5', 'R4', 'R3', 'R2', 'R1'].map(r => [r, clean(v.ranks[r], 20)]));
  if (v.feat && typeof v.feat === 'object') o.feat = Object.fromEntries(FEATS.map(f => [f, v.feat[f] !== false]));
  if (v.tip && typeof v.tip === 'object') o.tip = { on: !!v.tip.on, url: okUrl(v.tip.url), text: clean(v.tip.text, 300) };
  if (typeof v.blueGuides === 'boolean') o.blueGuides = v.blueGuides;
  if (typeof v.lang === 'string' && /^(en|ru|es|ja)$/.test(v.lang)) o.lang = v.lang;
  // the R5's own event timetable (server time; Blue, 21 Dec: UnU starts with none of Blue's): weekly on some days, every 2nd day, or one day
  if (Array.isArray(v.ev)) o.ev = v.ev.slice(0, 40).map((x: J, i: number) => {
    const rep = ['wk', '2d', 'once'].includes(String(x?.rep)) ? String(x.rep) : 'wk';
    const days = Array.isArray(x?.days) ? [...new Set((x.days as unknown[]).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
    return { id: clean(x?.id, 12).replace(/[^a-z0-9]/gi, '') || 'e' + i, e: clean(x?.e, 8), n: clean(x?.n, 40), t: typeof x?.t === 'string' && HM.test(x.t) ? x.t : '', rep,
      days: rep === 'wk' ? days : [], from: rep !== 'wk' && typeof x?.from === 'string' && DAY.test(x.from) ? x.from : '', note: clean(x?.note, 60) };
  }).filter((x: J) => x.n && (x.rep === 'wk' ? x.days.length : x.from));
  return o as Look;
}
async function setLook(me: Me, v: J, rev: unknown) {
  if (me.role !== 'king') throw new Fail(403, 'Only the R5 can change the app’s look and names.');
  if (!v || typeof v !== 'object') throw new Fail(400, 'Nothing to save.');
  const cur = await getLook(true);
  if (rev !== undefined && Number(rev) !== cur.rev) throw new Fail(409, 'Someone else just saved the settings. They have been reloaded, so check and try again.');
  const nv = lookIn(v, cur.v), nr = cur.rev + 1, at = new Date().toISOString();
  if (cur.rev) {
    const { data, error } = await T('docs').update({ v: nv, rev: nr, updated_by: me.username, updated_at: at }).eq('srv', 'all').eq('k', 'look').eq('rev', cur.rev).select('rev');
    if (error || !data || !data.length) throw new Fail(409, 'Someone else just saved the settings. Try again.');
  } else { const { error } = await T('docs').insert({ srv: 'all', k: 'look', v: nv, rev: nr, updated_by: me.username, updated_at: at }); if (error) throw new Fail(409, 'Someone else just saved the settings. Try again.'); }
  await T('doc_log').insert({ srv: 'all', k: 'look', v: nv, by: me.username });
  LOOKC = { at: Date.now(), v: nv, rev: nr };
  return { look: nv, rev: nr };
}
// logins: the R5 (and the Recruiter, for members) adds, removes and restores them in the app
async function addLogin(me: Me, b: J) {
  if (!canLogins(me, '376')) throw new Fail(403, 'Only the R5 and the Recruiter can add logins.');
  const name = clean(b.name, 40);
  if (!name) throw new Fail(400, 'Type their in-game name.');
  const role = me.role === 'king' && ['leader', 'king'].includes(String(b.role)) ? String(b.role) : 'member';
  const base = uname(name);
  if (base.length < 2) throw new Fail(400, 'That name has too few letters or numbers for a username. Add a nickname in brackets, like “ネコ (neko)”.');
  const same = await T('members').select('username, login_name, role, pin, active').eq('name', name).limit(1);
  const had = same.data && same.data[0];
  if (had && had.active && b.join) {
    // A player who already has a login asked for one: hand back that login instead of failing.
    if (had.role === 'maker' || (had.role === 'king' && me.role !== 'king')) throw new Fail(409, `${name} is a leader login. Ask the ${me.role === 'king' ? 'app maker' : 'R5'} about it.`);
    await T('joins').update({ status: 'ok', username: had.username, decided_by: me.username }).eq('id', Number(b.join));
    return { u: had.login_name || had.username, pin: had.pin || '', own: !had.pin, n: name, role: had.role, had: true };
  }
  if (had && had.active) throw new Fail(409, `${name} already has a login (${had.login_name || had.username}).`);
  if (same.data && same.data[0] && !same.data[0].active) throw new Fail(409, `${name} has an old login (${same.data[0].username}). Restore it from the Removed list instead.`);
  const u = await freeName(base), pin = newPin();
  const { error } = await T('members').insert({ username: u, name, role, srvs: SRVS, pin, made: serverDay(), added_by: me.username, rank: role === 'king' ? 'R5' : null });
  if (error) { console.error(error); throw new Fail(500, 'Couldn’t add that login. Try again.'); }
  if (b.join) await T('joins').update({ status: 'ok', username: u, decided_by: me.username }).eq('id', Number(b.join));
  return { u, pin, n: name, role };
}
async function setRole(me: Me, b: J) {
  if (me.role !== 'king') throw new Fail(403, 'Only the R5 can change who leads.');
  const u = clean(b.u, 40), role = String(b.role);
  if (!['member', 'leader', 'king'].includes(role)) throw new Fail(400, 'Pick member, leader or R5.');
  const { data: m } = await T('members').select('username, role, active').eq('username', u).maybeSingle();
  if (!m || !m.active || m.role === 'maker') throw new Fail(404, 'That login isn’t here.');
  if (m.role === 'king' && role !== 'king') {
    const { count } = await T('members').select('username', { count: 'exact', head: true }).eq('role', 'king').eq('active', true);
    if ((count || 0) <= 1) throw new Fail(400, 'There has to be at least one R5. Make someone else R5 first.');
  }
  await T('members').update({ role, updated_at: new Date().toISOString() }).eq('username', u);
  return { ok: true };
}
async function dropLogin(me: Me, b: J, on: boolean) {
  const u = clean(b.u, 40);
  const { data: m } = await T('members').select('username, role, active').eq('username', u).maybeSingle();
  if (!m || m.role === 'maker') throw new Fail(404, 'That login isn’t here.');
  if (!(me.role === 'king' || (m.role === 'member' && canLogins(me, '376')))) throw new Fail(403, 'Only the R5 can remove leaders’ logins.');
  if (!on && m.username === me.username) throw new Fail(400, 'You can’t remove your own login.');
  if (!on && m.role === 'king') throw new Fail(400, 'Make them a member or leader first.');
  // gone_by: who switched it off (the daily build only brings back logins it switched off itself, never one a leader removed)
  await T('members').update({ active: on, gone_by: on ? null : me.username, updated_at: new Date().toISOString() }).eq('username', u);
  if (!on) { await T('sessions').delete().eq('username', u); await T('push_subs').delete().eq('username', u); }
  return { ok: true };
}
// "Ask for a login" on the login screen (no login needed): the R5 and the Recruiter approve or decline it
async function joinAsk(b: J, ip: string) {
  const name = clean(b.name, 40), note = clean(b.note, 300);
  if (!name) throw new Fail(400, 'Type your in-game name.');
  const ih = ip ? u8ToHex(await sha('unu-join|' + ip)).slice(2, 26) : '';
  if (ih && await tooMany('j:' + ih, 24 * 60, 3)) throw new Fail(429, 'You’ve already asked. A leader will DM you in game.');
  // Each player can only ask once (Blue's rule), whatever happened to the first request.
  const key = (x: string) => uname(x) || String(x).trim().toLowerCase();
  const { data: asked } = await T('joins').select('name');
  if ((asked || []).some((r: J) => key(String(r.name)) === key(name))) throw new Fail(409, 'You’ve already asked for a login. The R5 or the Recruiter will DM you in game.');
  const { count } = await T('joins').select('id', { count: 'exact', head: true }).eq('status', 'new');
  if ((count || 0) >= 40) throw new Fail(429, 'Lots of people are waiting already. Ask a leader in game instead.');
  if (ih) await T('login_attempts').insert({ k: 'j:' + ih, ok: false });
  await T('joins').insert({ name, note: note || null, ip_hash: ih || null });
  await push({ topic: 'inbox', users: await kingsAnd('recruiter') }, { title: '👋 Login request', body: `${name} asked for a login${note ? ': ' + note.slice(0, 100) : '.'}`, url: SITE + '#logins', tag: 'join-' + name });
  return { ok: true };
}
// the R5's wishlist: things they'd love changed that need Blue (and Claude). Blue answers with her maker login.
const WISH_ST = ['new', 'seen', 'planned', 'doing', 'done', 'no'];
async function wishOp(me: Me, op: string, b: J) {
  const maker = me.role === 'maker';
  if (!(me.role === 'king' || maker)) throw new Fail(403, 'Only the R5 can use the wishlist.');
  if (op === 'wishes') {
    const { data } = await T('wishes').select('*').order('created_at', { ascending: false }).limit(100);
    const nm = await nameMap((data || []).map(w => w.username));
    return { rows: (data || []).map(w => ({ ...w, who: nm[w.username] || w.username })) };
  }
  if (op === 'wish') {
    if (maker) throw new Fail(403, 'This is for the R5.');
    const title = clean(b.title, 120), body = clean(b.body, 3000), area = clean(b.area, 30);
    if (!title) throw new Fail(400, 'Give it a short title.');
    const { count } = await T('wishes').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 864e5).toISOString());
    if ((count || 0) >= 20) throw new Fail(429, 'That’s 20 wishes today. Add the rest tomorrow.');
    const { data } = await T('wishes').insert({ username: me.username, area: area || null, title, body: body || null }).select('id').single();
    const { data: mk } = await T('members').select('username').eq('role', 'maker').eq('active', true);
    await push({ users: (mk || []).map(x => x.username) }, { title: '🌟 New wish from ' + me.name, body: title, url: SITE + '#lead', tag: 'wish-' + data!.id });
    return { id: data!.id };
  }
  const { data: w } = await T('wishes').select('*').eq('id', Number(b.id)).maybeSingle();
  if (!w) throw new Fail(404, 'That wish was removed.');
  if (op === 'wishdel') {
    if (maker || w.status !== 'new') throw new Fail(400, 'Only wishes nobody has looked at yet can be taken back.');
    await T('wishes').delete().eq('id', w.id); return { ok: true };
  }
  if (op === 'wishreply') {
    if (!maker) throw new Fail(403, 'Only Blue answers wishes.');
    const status = WISH_ST.includes(String(b.status)) ? String(b.status) : w.status, reply = b.reply === undefined ? w.reply : clean(b.reply, 2000) || null;
    await T('wishes').update({ status, reply, updated_at: new Date().toISOString() }).eq('id', w.id);
    if (reply !== w.reply || status !== w.status) await push({ users: [w.username] }, { title: '🌟 Wish update: ' + w.title.slice(0, 60), body: reply ? reply.slice(0, 160) : 'Now: ' + status, url: SITE + '#lead', tag: 'wish-' + w.id });
    return { ok: true };
  }
  throw new Fail(400, 'Unknown request.');
}

// ---------- ops ----------
async function handle(b: Record<string, unknown>, ip: string) {
  const op = String(b.op || '');
  if (op === 'ping') return { ok: true, at: new Date().toISOString() };
  if (op === 'login') return await login(b, ip);
  if (op === 'vapid') { await appServer(); return { key: VAPID_PUB, topics: TOPICS }; }
  if (op === 'tick') return await tick(b);
  if (op === 'look') { const L = await getLook(); return { look: L.v, rev: L.rev }; }
  if (op === 'join') return await joinAsk(b, ip);
  const me = await auth(b.tok);
  const srv = SRVS.includes(String(b.srv)) ? String(b.srv) : me.srvs[0];
  switch (op) {
    case 'me': return { me: meOut(me) };
    case 'logout': await T('sessions').delete().eq('token_hash', u8ToHex(await sha(String(b.tok)))); return { ok: true };
    case 'feed': return await feed(me, srv);
    case 'live': return await live(me, srv);
    case 'post': {
      if (!isLead(me)) throw new Fail(403, 'Only leaders can post announcements.');
      const target = srv;
      if (!me.srvs.includes(target)) throw new Fail(403, 'Not your alliance.');
      const body = clean(b.body, 2000), title = clean(b.title, 120);
      if (!body) throw new Fail(400, 'Write something first.');
      const urgent = me.role === 'king' && !!b.urgent, days = Math.min(30, Math.max(0, Number(b.days) || 0));
      const kind = b.kind === 'news' ? 'news' : me.role === 'king' ? 'r5' : 'leader';
      const { data, error } = await T('posts').insert({ srv: target, author: me.username, kind, title: title || null, body, urgent, expires_at: days ? new Date(Date.now() + days * 864e5).toISOString() : null }).select('id').single();
      if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
      const sent = await push({ topic: urgent ? 'urgent' : 'news', srvs: [target] }, { title: (urgent ? '❗ ' : '📣 ') + (title || 'From ' + (kind === 'r5' ? await r5Of() : me.name)), body: body.slice(0, 180), url: SITE + '#notices', tag: 'post-' + data.id });
      return { id: data.id, sent };
    }
    case 'unpost': {
      const { data } = await T('posts').select('author').eq('id', Number(b.id)).maybeSingle();
      if (!data || (data.author !== me.username && me.role !== 'king')) throw new Fail(403, 'You can only remove your own posts.');
      await T('posts').update({ deleted: true }).eq('id', Number(b.id)); return { ok: true };
    }
    case 'send': {
      const kind = ['idea', 'help', 'safehouse', 'guide', 'rank', 'lang'].includes(String(b.kind)) ? String(b.kind) : 'idea';
      const body = clean(b.body, 4000), subject = clean(b.subject, 140);
      if (!body) throw new Fail(400, 'Write something first.');
      const since = new Date(Date.now() - 864e5).toISOString();
      const { count } = await T('sendbox').select('id', { count: 'exact', head: true }).eq('username', me.username).gte('created_at', since);
      if ((count || 0) >= 15) throw new Fail(429, 'That’s a lot for one day. Try again tomorrow, or message the R5 in game.');
      const aboutLeader = kind === 'safehouse' && !!b.aboutLeader;
      const { data } = await T('sendbox').insert({ username: me.username, srv, kind, about_leader: aboutLeader, subject: subject || null, body }).select('id').single();
      const label = { idea: '💡 New idea', help: '🙋 Help request', safehouse: '🏠 Safe House', guide: '📘 Guide sent in', lang: '🌐 Language request', rank: '🎖️ Rank or leadership request' }[kind]!;
      const { data: kings } = await T('members').select('username').eq('role', 'king');
      await push({ topic: 'inbox', users: (kings || []).map(k => k.username) }, { title: label, body: kind === 'safehouse' ? `Someone sent a private report. Open ${await appOf()} to read it.` : `${me.name}: ${subject || body.slice(0, 120)}`, tag: 'send-' + data!.id });
      if (kind === 'rank') {
        // ranks are the Recruiter's job: ping whoever holds it
        const { data: rd } = await T('docs').select('v').eq('srv', srv).eq('k', 'roles').maybeSingle();
        const rec = ((((rd?.v as J) || {}).who || {}).recruiter || []) as string[];
        if (rec.length) await push({ topic: 'leader', users: rec }, { title: '🎖️ ' + me.name + ': rank request', body: subject || body.slice(0, 120), tag: 'send-' + data!.id });
      }
      if (kind === 'help') await push({ topic: 'leader', srvs: [srv] }, { title: '🙋 ' + me.name + ' needs help', body: subject || body.slice(0, 120), tag: 'send-' + data!.id });
      return { id: data!.id };
    }
    case 'reply': {
      const { data: r } = await T('sendbox').select('*').eq('id', Number(b.id)).maybeSingle();
      if (!r) throw new Fail(404, 'Not found.');
      if (!(me.role === 'king' || (me.role === 'leader' && (r.kind === 'help' || r.kind === 'rank') && me.srvs.includes(r.srv)))) throw new Fail(403, 'Only the R5 can answer this one.');
      const status = ['new', 'seen', 'working', 'done'].includes(String(b.status)) ? String(b.status) : r.status;
      const reply = b.reply === undefined ? r.reply : clean(b.reply, 2000) || null;
      await T('sendbox').update({ status, reply, updated_at: new Date().toISOString() }).eq('id', r.id);
      if (reply && reply !== r.reply) await push({ users: [r.username] }, { title: '📮 Reply from ' + (me.role === 'king' ? await r5Of() : me.name), body: reply.slice(0, 160), tag: 'send-' + r.id });
      return { ok: true };
    }
    case 'pick': {
      const event = clean(b.event, 20), choice = clean(b.choice, 40);
      if (!/^[a-z0-9]{2,20}$/.test(event)) throw new Fail(400, 'Unknown event.'); // cheese, elixir, caravan + the optional events the app lists
      if (!choice) await T('picks').delete().match({ srv, event, week: weekKey(), username: me.username });
      else await T('picks').upsert({ srv, event, week: weekKey(), username: me.username, choice, at: new Date().toISOString() });
      return { ok: true };
    }
    case 'sub': {
      // deno-lint-ignore no-explicit-any
      const s = b.sub as any;
      if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth) throw new Fail(400, 'Bad subscription.');
      const topics = (Array.isArray(b.topics) ? b.topics : []).map(String).filter(t => TOPICS.includes(t));
      await T('push_subs').upsert({ endpoint: s.endpoint, username: me.username, p256dh: s.keys.p256dh, auth: s.keys.auth, topics, srvs: me.srvs, fails: 0 });
      return { ok: true, topics };
    }
    case 'unsub': await T('push_subs').delete().eq('endpoint', String(b.endpoint)).eq('username', me.username); return { ok: true };
    case 'testpush': return { sent: await push({ users: [me.username] }, { title: '🔔 Notifications are on', body: `This is how ${await appOf()} will reach you. You can change what you get in Me → Notifications.`, tag: 'test' }) };
    case 'setpin': {
      const { data: m } = await T('members').select('*').eq('username', me.username).single();
      const old = clean(b.old, 40), nw = clean(b.pin, 40);
      const okOld = m.pin_hash ? same(await pbkdf2(old, hexToU8(m.pin_salt), m.pin_iter), hexToU8(m.pin_hash)) : !!m.pin && sameStr(old, m.pin);
      if (!okOld) throw new Fail(403, 'Your current PIN isn’t right.');
      if (!/^\d{6,12}$/.test(nw)) throw new Fail(400, 'Your new PIN needs 6 to 12 numbers.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      await T('members').update({ pin: null, pin_salt: u8ToHex(salt), pin_hash: u8ToHex(await pbkdf2(nw, salt, 100000)), pin_iter: 100000, updated_at: new Date().toISOString() }).eq('username', me.username);
      await T('sessions').delete().eq('username', me.username).neq('token_hash', u8ToHex(await sha(String(b.tok))));
      return { ok: true };
    }
    case 'setname': {
      const nm = clean(b.name, 24).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!/^[a-z0-9]{3,24}$/.test(nm)) throw new Fail(400, 'Use 3 to 24 letters or numbers.');
      const { data: taken } = await T('members').select('username').or(`username.eq."${nm}",login_name.eq."${nm}"`).neq('username', me.username).limit(1);
      if (taken && taken.length) throw new Fail(409, 'That username is taken.');
      await T('members').update({ login_name: nm === me.username ? null : nm, updated_at: new Date().toISOString() }).eq('username', me.username);
      return { ok: true, login: nm };
    }
    case 'logins': {
      const all = me.role === 'king', mine = SRVS.filter(x => canLogins(me, x));
      if (!mine.length) throw new Fail(403, 'Only the R5 and the Recruiter can see logins.');
      const { data } = await T('members').select('username, login_name, name, role, srvs, active, pin, pin_hash, rank, made, created_at, updated_at, added_by').neq('role', 'maker').order('created_at');
      return { logins: (data || []).filter(m => all || (m.role !== 'king' && m.srvs.some((x: string) => mine.includes(x)))).map(m => ({ u: m.username, login: m.login_name, n: m.name, role: m.role, srvs: m.srvs, pin: m.pin, own: !m.pin, used: !!m.pin_hash, rank: m.rank, made: m.made || String(m.created_at).slice(0, 10), on: m.active, gone: m.active ? null : String(m.updated_at).slice(0, 10), by: m.added_by })) };
    }
    case 'resetpin': {
      const { data: m } = await T('members').select('username, srvs, role').eq('username', clean(b.u, 40)).maybeSingle();
      if (!m || m.role === 'maker' || !(me.role === 'king' || (m.role !== 'king' && m.srvs.some((x: string) => canLogins(me, x))))) throw new Fail(403, 'You can’t reset this login.');
      const pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      await T('members').update({ pin, pin_hash: null, pin_salt: null, updated_at: new Date().toISOString() }).eq('username', m.username);
      await T('sessions').delete().eq('username', m.username);
      return { pin };
    }
    case 'keys': return await keys(me, b.built);
    case 'setlook': return await setLook(me, b.v as J, b.rev);
    case 'logo': {
      if (me.role !== 'king') throw new Fail(403, 'Only the R5 can change the logo.');
      const img = imgBytes(b.img, 600_000), name = `brand/logo-${b64u(crypto.getRandomValues(new Uint8Array(6))).replace(/[-_]/g, 'x')}.${img.ext}`;
      const { error } = await db.storage.from('unu-guides').upload(name, img.u8, { contentType: img.type, cacheControl: '31536000', upsert: false });
      if (error) { console.error(error); throw new Fail(500, 'Couldn’t save the picture. Try again.'); }
      return { url: GPUB + name };
    }
    case 'addlogin': return await addLogin(me, b);
    case 'setrole': return await setRole(me, b);
    case 'droplogin': return await dropLogin(me, b, false);
    case 'undrop': return await dropLogin(me, b, true);
    case 'joins': {
      if (!canLogins(me, srv)) throw new Fail(403, 'Only the R5 and the Recruiter can see login requests.');
      const { data } = await T('joins').select('id, name, note, created_at').eq('status', 'new').order('created_at').limit(50);
      return { rows: data || [] };
    }
    case 'joinno': {
      if (!canLogins(me, srv)) throw new Fail(403, 'Only the R5 and the Recruiter can answer login requests.');
      await T('joins').update({ status: 'no', decided_by: me.username }).eq('id', Number(b.id)).eq('status', 'new'); return { ok: true };
    }
    case 'wishes': case 'wish': case 'wishreply': case 'wishdel': return await wishOp(me, op, b);
    case 'prefs': {
      const p = (b.prefs && typeof b.prefs === 'object' ? b.prefs : {}) as Record<string, unknown>, keep: Record<string, unknown> = { ...me.prefs };
      if (typeof p.avatar === 'string') keep.avatar = clean(p.avatar, 20);
      if (typeof p.lang === 'string' && /^(en|ru|es|ja)$/.test(p.lang)) keep.lang = p.lang;
      if (Array.isArray(p.tips)) keep.tips = p.tips.map(x => clean(x, 30)).slice(0, 100);
      if (Array.isArray(p.seen)) keep.seen = p.seen.map(x => clean(x, 30)).slice(0, 50);
      // which squad is their main one, per alliance (SouthernBay, 21 Dec: "My main squad is actually my squad 2"); the daily build reads it
      if (p.main && typeof p.main === 'object') {
        const mm: Record<string, number> = { ...((keep.main as Record<string, number>) || {}) };
        for (const [s, n] of Object.entries(p.main as Record<string, unknown>)) if (me.srvs.includes(s) && [1, 2, 3, 4].includes(Number(n))) mm[s] = Number(n);
        keep.main = mm;
      }
      await T('members').update({ prefs: keep }).eq('username', me.username);
      return { prefs: keep };
    }
    case 'boot': {
      const out = await feed(me, srv);
      out.docs = await docs(me, srv);
      const L = await getLook(); out.look = L.v; out.lookRev = L.rev;
      if (canLogins(me, srv)) { const { count } = await T('joins').select('id', { count: 'exact', head: true }).eq('status', 'new'); out.joinN = count || 0; }
      if (me.role === 'maker') { const { count } = await T('wishes').select('id', { count: 'exact', head: true }).eq('status', 'new'); out.wishN = count || 0; }
      if (b.built) out.keys = await keys(me, b.built);
      if (isLead(me)) {
        out.duty = await duty(me, srv, serverDay());
        const sg = await T('suggestions').select('id, srv, k, v, note, by, status, created_at').eq('srv', srv).eq('status', 'new').order('created_at', { ascending: false }).limit(50);
        const nm = await nameMap((sg.data || []).map(x => x.by));
        out.sugg = (sg.data || []).filter(x => me.role === 'king' || x.by === me.username).map(x => ({ ...x, who: nm[x.by] || x.by }));
        const rm = await T('reminders').select('id, at, topic, title, body, by').eq('srv', srv).gt('at', new Date().toISOString()).order('at').limit(30);
        out.rem = rm.data || [];
      }
      return out;
    }
    case 'put': {
      if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
      return await putDoc(me, srv, clean(b.k, 20), b.v, b.rev);
    }
    case 'doc': { // one shared doc; 'lead' = caravan, Elixir and optimizer record for the leaders' tools
      const k = clean(b.k, 20);
      if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
      if (k === 'lead' ? !isLead(me) : !(isLead(me) || DOC_ALL.test(k))) throw new Fail(403, 'Leaders only.');
      const { data } = await T('docs').select('v, rev, updated_by, updated_at').eq('srv', srv).eq('k', k).maybeSingle();
      return data ? { v: data.v, rev: data.rev, by: data.updated_by, at: data.updated_at } : { v: null, rev: 0 };
    }
    case 'duty': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      return { duty: await duty(me, srv, /^\d{4}-\d\d-\d\d$/.test(String(b.day)) ? String(b.day) : serverDay()) };
    }
    case 'dutyset': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      const day = /^\d{4}-\d\d-\d\d$/.test(String(b.day)) ? String(b.day) : serverDay(), task = clean(b.task, 60), state = String(b.state || '');
      if (!task) throw new Fail(400, 'Which job?');
      if (!state) await T('duty').delete().match({ srv, day, task, username: me.username });
      else {
        if (!/^(mine|done)$/.test(state)) throw new Fail(400, 'Bad state.');
        const { data: others } = await T('duty').select('username').match({ srv, day, task }).neq('username', me.username);
        await T('duty').upsert({ srv, day, task, username: me.username, state, helping: !!(others && others.length), note: clean(b.note, 200) || null, at: new Date().toISOString() });
        if (state === 'done') await T('duty').update({ state: 'done' }).match({ srv, day, task });
      }
      return { duty: await duty(me, srv, day) };
    }
    case 'dutyhist': {
      if (me.role !== 'king') throw new Fail(403, 'Only the R5 can see the history.');
      const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
      const { data } = await T('duty').select('srv, day, task, username, state, helping, note, at').gte('day', since).order('day', { ascending: false }).limit(2000);
      const nm = await nameMap((data || []).map(r => r.username));
      return { rows: (data || []).map(r => ({ ...r, who: nm[r.username] || r.username })) };
    }
    case 'suggest': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      const v = { role: clean(b.role, 30), name: clean(b.name, 40), duties: (Array.isArray(b.duties) ? b.duties : []).map(x => clean(x, 240)).filter(Boolean).slice(0, 20), del: !!b.del };
      if (!v.role && !v.name) throw new Fail(400, 'Which role?');
      const { data } = await T('suggestions').insert({ srv, k: 'roles', v, note: clean(b.note, 500) || null, by: me.username }).select('id').single();
      const { data: kings } = await T('members').select('username').eq('role', 'king');
      await push({ topic: 'inbox', users: (kings || []).map(k => k.username) }, { title: '✏️ Role suggestion', body: `${me.name} suggested a change to ${v.name || v.role}.`, tag: 'sugg-' + data!.id });
      return { id: data!.id };
    }
    case 'decide': {
      if (me.role !== 'king') throw new Fail(403, 'Only the R5 can sign off.');
      const { data: sg } = await T('suggestions').select('*').eq('id', Number(b.id)).maybeSingle();
      if (!sg || sg.status !== 'new') throw new Fail(404, 'That suggestion is already done.');
      if (b.ok && !b.applied) {
        const { data: cur } = await T('docs').select('v, rev').eq('srv', sg.srv).eq('k', 'roles').maybeSingle();
        const v = cur?.v || { defs: [], who: {}, council: [] }, s2 = sg.v;
        const i = (v.defs || []).findIndex((d: { id: string }) => d.id === s2.role);
        if (s2.del) { if (i >= 0) v.defs.splice(i, 1); }
        else if (i >= 0) { if (s2.name) v.defs[i].name = s2.name; if (s2.duties.length) v.defs[i].duties = s2.duties; }
        else v.defs.push({ id: (s2.name || 'role').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'role' + sg.id, name: s2.name || s2.role, duties: s2.duties });
        await putDoc(me, sg.srv, 'roles', v, cur ? cur.rev : undefined);
      }
      await T('suggestions').update({ status: b.ok ? 'ok' : 'no' }).eq('id', sg.id);
      return { ok: true };
    }
    case 'remind': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      const t = Date.parse(String(b.at)), title = clean(b.title, 100), body = clean(b.body, 300);
      const topic = ['events', 'news', 'cheese', 'caravan', 'elixir', 'duel'].includes(String(b.topic)) || (b.topic === 'urgent' && me.role === 'king') ? String(b.topic) : 'events';
      if (!title) throw new Fail(400, 'Give the reminder a title.');
      if (!(t > Date.now() + 60e3 && t < Date.now() + 14 * 864e5)) throw new Fail(400, 'Pick a time in the next two weeks.');
      const { data } = await T('reminders').insert({ srv, at: new Date(t).toISOString(), topic, title, body: body || null, by: me.username }).select('id').single();
      return { id: data!.id };
    }
    case 'guides': case 'guideadd': case 'guideedit': case 'guidepic': case 'guidedel': return await guideOp(me, op, b);
    // members' own timers (Covert Ops, ministers ...): only they see them; the tick pings their phone at ping_at
    case 'timers': {
      const { data } = await T('timers').select('id, srv, kind, label, ends_at, ping_at').eq('username', me.username).gt('ends_at', new Date(Date.now() - 864e5).toISOString()).order('ends_at').limit(60);
      return { timers: data || [] };
    }
    case 'timer': {
      const kind = TIMER_KINDS.includes(String(b.kind)) ? String(b.kind) : 'other', label = clean(b.label, 60) || 'Timer';
      const end = Date.parse(String(b.end)), ping = b.ping == null ? null : Date.parse(String(b.ping));
      if (!(end > Date.now() && end < Date.now() + 8 * 864e5)) throw new Fail(400, 'Pick a time in the next 8 days.');
      if (ping != null && !(ping > Date.now() - 60e3 && ping <= end)) throw new Fail(400, 'The ping has to come before the timer ends.');
      const { count } = await T('timers').select('id', { count: 'exact', head: true }).eq('username', me.username).gt('ends_at', new Date().toISOString());
      if ((count || 0) >= 30) throw new Fail(400, 'You have 30 timers running. Remove a few first.');
      const { data, error } = await T('timers').insert({ username: me.username, srv, kind, label, ends_at: new Date(end).toISOString(), ping_at: ping == null ? null : new Date(ping).toISOString() }).select('id, srv, kind, label, ends_at, ping_at').single();
      if (error) throw new Fail(500, 'Could not save the timer. Try again.');
      return { timer: data };
    }
    case 'untimer': {
      await T('timers').delete().eq('id', Number(b.id)).eq('username', me.username); return { ok: true };
    }
    case 'unremind': {
      const { data } = await T('reminders').select('by').eq('id', Number(b.id)).maybeSingle();
      if (!data || (data.by !== me.username && me.role !== 'king')) throw new Fail(403, 'You can only remove your own reminders.');
      await T('reminders').delete().eq('id', Number(b.id)); return { ok: true };
    }
  }
  throw new Fail(400, 'Unknown request.');
}

// Scheduled pushes: pg_cron calls this every 5 minutes with the shared tick secret, and every minute with fast: true (members' timers only).
async function tick(b: Record<string, unknown>) {
  const { data } = await T('app_kv').select('v').eq('k', 'tick_secret').maybeSingle();
  if (!data || typeof b.secret !== 'string' || !sameStr(b.secret, String(data.v))) throw new Fail(403, 'no');
  const now = Date.now(), from = now - 15 * 60e3;
  const items: Item[] = [];
  const { data: ts } = await T('timers').select('id, username, label, ends_at, ping_at').lte('ping_at', new Date(now).toISOString()).gt('ping_at', new Date(from).toISOString());
  for (const t of ts || []) {
    const left = Date.parse(t.ends_at) - Date.parse(t.ping_at);
    items.push({ key: 'tmr-' + t.id, at: Date.parse(t.ping_at), topic: '', users: [t.username], title: '⏱️ ' + t.label, body: left >= 60e3 ? `${Math.round(left / 6e4)} minutes to go.` : 'Time’s up!', url: SITE + '#today' });
  }
  if (b.fast) return { sent: await sendItems(items), due: items.length };
  items.push(...(await siteSched()).filter(i => i.at <= now && i.at > from && !/^(car|eli)-/.test(i.key)));
  try { items.push(...await leadPushes(now, from)); } catch (e) { console.error('leadPushes', e); }
  const { data: rs } = await T('reminders').select('*').lte('at', new Date(now).toISOString()).gt('at', new Date(from).toISOString());
  for (const r of rs || []) items.push({ key: 'rem-' + r.id, at: Date.parse(r.at), topic: r.topic, srvs: [r.srv], title: r.title, body: r.body || '' });
  const sent = await sendItems(items);
  if (new Date(now).getUTCMinutes() < 5) { // tidy up once an hour
    await T('login_attempts').delete().lt('at', new Date(now - 864e5).toISOString());
    await T('push_log').delete().lt('sent_at', new Date(now - 30 * 864e5).toISOString());
    await T('sessions').delete().lt('last_seen', new Date(now - 120 * 864e5).toISOString());
    await T('reminders').delete().lt('at', new Date(now - 2 * 864e5).toISOString());
    await T('timers').delete().lt('ends_at', new Date(now - 2 * 864e5).toISOString());
    await T('doc_log').delete().eq('k', 'lead').lt('at', new Date(now - 21 * 864e5).toISOString());
    await T('login_attempts').delete().lt('at', new Date(now - 864e5).toISOString()); // join requests are rate-limited from here too
    await T('joins').delete().neq('status', 'new').lt('created_at', new Date(now - 30 * 864e5).toISOString());
  }
  return { sent, due: items.length };
}
async function sendItems(items: Item[]) {
  let sent = 0;
  for (const it of items) {
    const { error } = await T('push_log').insert({ key: it.key });
    if (error) continue; // already sent
    let users = it.users;
    if (it.pick) {
      const { data: pk } = await T('picks').select('username, choice').eq('srv', it.pick.srv).eq('event', it.pick.event).eq('week', it.pick.week);
      users = (pk || []).filter(p => it.pick!.choices.includes(p.choice)).map(p => p.username);
    }
    const n = await push({ topic: it.topic, srvs: it.srvs, users }, { title: it.title, body: it.body, url: it.url, tag: it.key });
    await T('push_log').update({ n }).eq('key', it.key); sent += n;
  }
  return sent;
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const cors: Record<string, string> = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, apikey, x-client-info, authorization', 'Vary': 'Origin' };
  if (OK_ORIGIN.test(origin)) cors['Access-Control-Allow-Origin'] = origin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('Unu HQ api', { status: 405, headers: cors });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  try {
    const b = await req.json().catch(() => ({}));
    return Response.json(await handle(b, ip), { headers: cors });
  } catch (e) {
    const code = e instanceof Fail ? e.code : 500;
    if (!(e instanceof Fail)) console.error(e);
    return Response.json({ err: e instanceof Fail ? e.message : 'Something went wrong. Try again in a minute.' }, { status: code, headers: cors });
  }
});
