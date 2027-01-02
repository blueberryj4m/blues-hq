// Blue's HQ api: one Edge Function for logins, the send box, announcements, picks and push notifications.
// Every table is RLS-locked; this function is the only door in. Deploy with verify_jwt = false (it checks its own sessions).
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const SITE = 'https://blueberryj4m.github.io/blues-hq/';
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
const SRVS = ['376', '402'];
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
  const { data } = await db.from('sessions').select('username, last_seen, members!inner(name, role, srvs, active, pin, prefs)').eq('token_hash', th).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const m = data && (data as any).members;
  if (!data || !m || !m.active) throw new Fail(401, 'login');
  if (Date.now() - new Date(data.last_seen).getTime() > 6 * 3600e3) await db.from('sessions').update({ last_seen: new Date().toISOString() }).eq('token_hash', th);
  return await withRoles({ username: data.username, name: m.name, role: m.role, srvs: m.srvs, own: !m.pin, jobs: {}, council: [], prefs: m.prefs || {} });
}
// Blue's roles doc (per alliance) adds Council members to the leaders and names each leader's jobs.
async function withRoles(me: Me): Promise<Me> {
  const { data } = await db.from('docs').select('srv, v').eq('k', 'roles').in('srv', me.srvs);
  for (const d of data || []) {
    const v = d.v || {}, who = v.who || {};
    me.jobs[d.srv] = Object.keys(who).filter(id => (who[id] || []).includes(me.username));
    if ((v.council || []).includes(me.username)) me.council.push(d.srv);
  }
  if (me.role === 'member' && me.council.length) me.role = 'leader';
  return me;
}
const isLead = (me: Me) => me.role === 'leader' || me.role === 'king';
const meOut = (me: Me) => ({ u: me.username, n: me.name, role: me.role, srvs: me.srvs, own: me.own, jobs: me.jobs, council: me.council, prefs: me.prefs });
const canLogins = (me: Me, srv: string) => me.role === 'king' || (me.role === 'leader' && (me.jobs[srv] || []).includes('recruiter'));

async function tooMany(k: string, mins: number, max: number) {
  const since = new Date(Date.now() - mins * 60e3).toISOString();
  const { count } = await db.from('login_attempts').select('id', { count: 'exact', head: true }).eq('k', k).eq('ok', false).gte('at', since);
  return (count || 0) >= max;
}
async function login(b: Record<string, unknown>, ip: string) {
  const u = clean(b.u, 40).toLowerCase(), pin = clean(b.pin, 40);
  if (!u || !pin) throw new Fail(400, 'Enter your username and PIN.');
  if (await tooMany('u:' + u, 15, 8) || (ip && await tooMany('ip:' + ip, 15, 40))) throw new Fail(429, 'Too many tries. Wait 15 minutes, or ask a leader for your login.');
  const uq = u.replace(/["\\,()]/g, '');
  const { data: rows } = await db.from('members').select('*').or(`username.eq."${uq}",login_name.eq."${uq}"`).eq('active', true).limit(1);
  const m = rows && rows[0];
  const ok = !!m && (m.pin_hash ? same(await pbkdf2(pin, hexToU8(m.pin_salt), m.pin_iter), hexToU8(m.pin_hash)) : !!m.pin && sameStr(pin, m.pin));
  await db.from('login_attempts').insert([{ k: 'u:' + u, ok }, ...(ip ? [{ k: 'ip:' + ip, ok }] : [])]);
  if (!m || !ok) throw new Fail(403, 'That username and PIN don’t match. Check them against the message you got, or ask a leader.');
  const upd: Record<string, unknown> = {};
  if (!m.pin_hash) { const salt = crypto.getRandomValues(new Uint8Array(16)); upd.pin_salt = u8ToHex(salt); upd.pin_hash = u8ToHex(await pbkdf2(pin, salt, 100000)); upd.pin_iter = 100000; }
  if (Object.keys(upd).length) await db.from('members').update(upd).eq('username', m.username);
  const tok = b64u(crypto.getRandomValues(new Uint8Array(32)));
  await db.from('sessions').insert({ token_hash: u8ToHex(await sha(tok)), username: m.username, device: clean(b.dev, 80) || null });
  const me = await auth(tok);
  return { tok, me: meOut(me) };
}

// ---------- push ----------
let APPSERVER: webpush.ApplicationServer | null = null, VAPID_PUB = '';
async function appServer() {
  if (APPSERVER) return APPSERVER;
  const { data } = await db.from('app_kv').select('v').eq('k', 'vapid').maybeSingle();
  let exported = data?.v as webpush.ExportedVapidKeys | undefined;
  if (!exported) {
    exported = await webpush.exportVapidKeys(await webpush.generateVapidKeys({ extractable: true }));
    const { error } = await db.from('app_kv').insert({ k: 'vapid', v: exported });
    if (error) { const again = await db.from('app_kv').select('v').eq('k', 'vapid').single(); exported = again.data!.v; }
  }
  const keys = await webpush.importVapidKeys(exported!, { extractable: false });
  VAPID_PUB = await webpush.exportApplicationServerKey(keys);
  APPSERVER = await webpush.ApplicationServer.new({ contactInformation: SITE, vapidKeys: keys });
  return APPSERVER;
}
type Msg = { title: string; body: string; url?: string; tag?: string; silent?: boolean };
type Quiet = { f: number; t: number; tz: string };
type Sub = { endpoint: string; p256dh: string; auth: string; username: string; topics: string[] | null; quiet?: Quiet | null };
// Blue, 28 Dec: "have the option to have timers not be set within certain times (aka 9pm-9am do not disturb)": quiet hours, in the phone's own
// time zone, hold back the automatic double dip pings (QUIET_T). Everything else still comes through.
const QUIET_T = ['dd'];
function inQuiet(q: Quiet | null | undefined, at: number) {
  if (!q || typeof q.f !== 'number' || typeof q.t !== 'number' || q.f === q.t) return false;
  let h = -1; try { h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: q.tz || 'UTC', hour: '2-digit', hourCycle: 'h23' }).format(at)); } catch { return false; }
  return q.f < q.t ? h >= q.f && h < q.t : h >= q.f || h < q.t;
}
function quietOf(x: unknown): Quiet | null {
  const q = (x || {}) as J, f = Number(q.f), t = Number(q.t), tz = String(q.tz || '').slice(0, 64);
  if (!Number.isInteger(f) || !Number.isInteger(t) || f < 0 || f > 23 || t < 0 || t > 23 || f === t) return null;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch { return null; }
  return { f, t, tz };
}
type Where = { topic?: string; srvs?: string[]; users?: string[] };
async function subsFor(where: Where): Promise<Sub[]> {
  if (where.users && !where.users.length) return [];
  let q = db.from('push_subs').select('endpoint, p256dh, auth, username, topics, quiet');
  if (where.topic) q = q.contains('topics', [where.topic]);
  if (where.srvs) q = q.overlaps('srvs', where.srvs);
  if (where.users) q = q.in('username', where.users);
  const { data } = await q, now = Date.now();
  return ((data || []) as Sub[]).filter(s => !(where.topic && QUIET_T.includes(where.topic) && inQuiet(s.quiet, now)));
}
async function push(where: Where, msg: Msg, skip?: Set<string>) {
  return sendTo((await subsFor(where)).filter(s => !skip || !skip.has(s.endpoint)), msg);
}
async function sendTo(subs: Sub[], msg: Msg) {
  if (!subs.length) return 0;
  const as = await appServer();
  let sent = 0;
  await Promise.all(subs.map(async s => {
    try {
      await as.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }).pushTextMessage(JSON.stringify({ ...msg, url: msg.url || SITE }), { ttl: 6 * 3600 });
      sent++; await db.from('push_subs').update({ last_ok: new Date().toISOString(), fails: 0 }).eq('endpoint', s.endpoint);
    } catch (e) {
      const st = (e as { response?: Response }).response?.status;
      if (st === 404 || st === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
      else await db.from('push_subs').update({ fails: 1 }).eq('endpoint', s.endpoint);
    }
  }));
  return sent;
}
const TIMER_KINDS = ['claim', 'help', 'plunder', 'minister', 'other'];
// 'split' isn't a topic: it keeps DEN's and PRSM's notifications apart for someone in both (see sendItems)
const TOPICS = ['urgent', 'news', 'leader', 'caravan', 'duel', 'events', 'cheese', 'elixir', 'inbox', 'reset', 'split', 'blight', 'dd'];

// ---------- feed ----------
// ---- 🎁 Gift codes (Blue, 21 Dec: "a spot for all active gift codes - plus somewhere u can tick the ones you've used ... upload a sc of the rewards")
// Codes live in docs (srv 'all', k 'codes') {rows:[{c, r, at, src, gone}]}; the refresh adds them from the official Discord.
// Nobody can check a code outside the game, so members mark ✅ worked / ❌ didn't work (table code_marks) and the counts show on each code.
type CodeRow = { c: string; r?: string; at?: string; src?: string; gone?: boolean };
const codeKey = (x: unknown) => String(x || '').trim().slice(0, 40);
async function codesDoc() {
  const { data } = await db.from('docs').select('v, rev').eq('srv', 'all').eq('k', 'codes').maybeSingle();
  return { rows: ((data?.v as J)?.rows || []) as CodeRow[], rev: data?.rev ?? 0 };
}
async function codesOut(me: Me) {
  const d = await codesDoc(), live = d.rows.filter(r => !r.gone);
  if (!live.length) return { rows: [], n: {}, mine: {} };
  const { data } = await db.from('code_marks').select('code, username, mark').in('code', live.map(r => r.c));
  const n: Record<string, [number, number]> = {}, mine: Record<string, string> = {};
  for (const m of data || []) { const x = n[m.code] || (n[m.code] = [0, 0]); x[m.mark === 'ok' ? 0 : 1]++; if (m.username === me.username) mine[m.code] = m.mark; }
  return { rows: live, n, mine };
}
async function codeOp(me: Me, srv: string, b: J) {
  const c = codeKey(b.c), d = await codesDoc();
  if (b.a === 'mark') {
    if (!d.rows.some(r => r.c === c)) throw new Fail(404, 'That code isn’t on the list any more.');
    if (b.m === 'ok' || b.m === 'bad') await db.from('code_marks').upsert({ code: c, username: me.username, mark: b.m, at: new Date().toISOString() });
    else await db.from('code_marks').delete().eq('code', c).eq('username', me.username);
    return { codes: await codesOut(me) };
  }
  if (b.a === 'shot') {
    // a screenshot of what the code gave; the refresh reads these and writes the rewards into the code's drop-down
    const row = d.rows.find(r => r.c === c);
    if (!row) throw new Fail(404, 'That code isn’t on the list any more.');
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await db.from('sendbox').select('id', { count: 'exact', head: true }).eq('username', me.username).eq('kind', 'reward').gte('created_at', since);
    if ((count || 0) >= 10) throw new Fail(429, 'That’s plenty of screenshots for today, thank you!');
    const img = imgBytes(b.img, 3_500_000), name = `rewards/${c.replace(/[^A-Za-z0-9]/g, '')}-${b64u(crypto.getRandomValues(new Uint8Array(6))).replace(/[-_]/g, 'x')}.${img.ext}`;
    const { error } = await db.storage.from('guides').upload(name, img.u8, { contentType: img.type, cacheControl: '31536000', upsert: false });
    if (error) { console.error(error); throw new Fail(500, 'Couldn’t save the picture. Try again.'); }
    await db.from('sendbox').insert({ username: me.username, srv, kind: 'reward', about_leader: false, subject: c, body: GPUB + name });
    return { ok: true };
  }
  if (b.a === 'set') {
    // leaders can add a code they've seen, fix its rewards, or take a dead one off the list
    if (!isLead(me)) throw new Fail(403, 'Leaders only.');
    if (!/^[A-Za-z0-9]{3,40}$/.test(c)) throw new Fail(400, 'Codes are letters and numbers only.');
    const rows = d.rows.slice(), i = rows.findIndex(r => r.c === c);
    const row: CodeRow = i >= 0 ? { ...rows[i] } : { c, at: new Date().toISOString().slice(0, 10), src: me.name };
    if (typeof b.r === 'string') row.r = clean(b.r, 300);
    if (typeof b.gone === 'boolean') row.gone = b.gone;
    if (i >= 0) rows[i] = row; else rows.unshift(row);
    const v = { rows: rows.slice(0, 80) };
    const q = d.rev ? db.from('docs').update({ v, rev: d.rev + 1, updated_by: me.username, updated_at: new Date().toISOString() }).eq('srv', 'all').eq('k', 'codes').eq('rev', d.rev).select('rev')
      : db.from('docs').insert({ srv: 'all', k: 'codes', v, rev: 1, updated_by: me.username }).select('rev');
    const { data, error } = await q;
    if (error || !data || !data.length) throw new Fail(409, 'Someone else just changed the codes. Try again.');
    await db.from('doc_log').insert({ srv: 'all', k: 'codes', v, by: me.username });
    if (i < 0) await push({ topic: 'news', srvs: SRVS }, { title: '🎁 New gift code', body: `${c}${row.r ? ' · ' + row.r.slice(0, 120) : ''}`, url: SITE + '#codes', tag: 'code-' + c });
    return { codes: await codesOut(me) };
  }
  throw new Fail(400, 'Unknown action.');
}

async function feed(me: Me, srv: string) {
  if (!me.srvs.includes(srv)) srv = me.srvs[0];
  const now = new Date().toISOString(), wk = weekKey();
  const posts = await db.from('posts').select('id, srv, kind, title, body, urgent, created_at, expires_at, author').in('srv', [srv, 'all']).eq('deleted', false)
    .or(`expires_at.is.null,expires_at.gt.${now}`).order('created_at', { ascending: false }).limit(30);
  const names: Record<string, string> = {};
  const authors = [...new Set((posts.data || []).map(p => p.author))];
  if (authors.length) { const r = await db.from('members').select('username, name').in('username', authors); (r.data || []).forEach(x => { names[x.username] = x.name; }); }
  const mine = await db.from('sendbox').select('id, kind, subject, status, reply, created_at').eq('username', me.username).order('created_at', { ascending: false }).limit(20);
  const today8 = serverDay().replace(/-/g, '');
  const pk = await db.from('picks').select('event, username, choice, week').eq('srv', srv).or(`week.eq.${wk},event.like.ch%`);
  const picks = { data: (pk.data || []).filter(p => /^ch\d{8}$/.test(p.event) ? p.event.slice(2) >= today8 : p.week === wk) };
  const out: Record<string, unknown> = {
    me: meOut(me), srv, week: wk,
    posts: (posts.data || []).filter(p => p.kind !== 'recap' || isLead(me)).map(p => ({ id: p.id, kind: p.kind, title: p.title, body: p.body, urgent: p.urgent, at: p.created_at, until: p.expires_at, by: names[p.author] || p.author, mine: p.author === me.username })),
    sent: mine.data || [],
    myPicks: Object.fromEntries((picks.data || []).filter(p => p.username === me.username).map(p => [p.event, p.choice])),
    codes: await codesOut(me),
    auto: await autoOut(me.srvs),
  };
  if (isLead(me)) {
    const pn: Record<string, string> = {};
    const pu = [...new Set((picks.data || []).map(p => p.username))];
    if (pu.length) { const r = await db.from('members').select('username, name').in('username', pu); (r.data || []).forEach(x => { pn[x.username] = x.name; }); }
    out.picks = (picks.data || []).map(p => ({ event: p.event, who: pn[p.username] || p.username, choice: p.choice }));
    const ib = await db.from('sendbox').select('id, username, srv, kind, about_leader, subject, body, status, reply, created_at').order('created_at', { ascending: false }).limit(100);
    const all = ib.data || [], un: Record<string, string> = {}, us: Record<string, string[]> = {};
    const uu = [...new Set(all.map(r => r.username))];
    if (uu.length) { const r = await db.from('members').select('username, name, srvs').in('username', uu); (r.data || []).forEach(x => { un[x.username] = x.name; us[x.username] = x.srvs || []; }); }
    // Blue, 22 Dec: "don't show den leaders feedback from prsm members": each alliance's mailbox holds only its own members' messages.
    // Blue too sees one alliance at a time (she switches alliance for the other). Reports about leaders only reach Blue.
    const ofSrv = (r: J) => r.srv ? r.srv === srv : (us[r.username] || []).includes(srv);
    const rows = all.filter(r => ofSrv(r) && (me.role === 'king' || !r.about_leader));
    // Leaders see help, rank and guide requests and tips in full; for everything else only the type, status and date. Reports about leaders only reach Blue.
    out.inbox = rows.map(r => me.role === 'king' || r.kind === 'help' || r.kind === 'rank' || r.kind === 'greq' || r.kind === 'tip'
      ? { id: r.id, kind: r.kind, who: un[r.username] || r.username, srv: r.srv, subject: r.subject, body: r.body, status: r.status, reply: r.reply, at: r.created_at, aboutLeader: r.about_leader, full: true }
      : { id: r.id, kind: r.kind, status: r.status, at: r.created_at, subject: r.kind === 'safehouse' ? r.subject : undefined, full: false });
  }
  return out;
}


// ---------- data keys ----------
// The public data.js is sealed with keys made from a master secret that only this function and Blue's build hold.
// A member gets the keys for their own alliances (plus the leader key if they lead) after logging in.
let MASTER: CryptoKey | null = null;
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(label: string) {
  if (!MASTER) {
    const { data } = await db.from('app_kv').select('v').eq('k', 'master').single();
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
const DOC_KING = /^(roles)$/, DOC_LEAD = /^(caravan|elixir|research|plan|lnotes|lead|week|glinks)$/, DOC_ALL = /^(caravan|elixir|research|sched|glinks|week)$/; // away: leaders see everyone's, members only their own (Blue, 22 Dec: "only leaders should be able to see time off"; 23 Dec: "don’t let everyone see players time off. just leaders") // glinks: members see their alliance's guide links on the duel card; week: no-KvK weeks show Origin of the Curse (22 Dec) // roles: leaders only (Blue, 21 Dec: only leaders see who holds which R4 role)
async function docs(me: Me, srv: string) {
  const { data } = await db.from('docs').select('k, v, rev, updated_by, updated_at').eq('srv', srv).neq('k', 'lead'); // 'lead' (the whole leadership record) is big: fetched on its own with op 'doc'
  const gth = await gThreads(srv).catch(() => ({})); // each guide's post in this alliance's Discord guides forum (thread links only)
  return { ...Object.fromEntries((data || []).filter(d => isLead(me) || DOC_ALL.test(d.k) || d.k === 'away').map(d => [d.k, d.k === 'away' && !isLead(me)
    ? { v: { rows: awayMine(me, ((d.v || {}).rows || []) as J[]) }, rev: d.rev }
    : { v: d.v, rev: d.rev, by: d.updated_by, at: d.updated_at }])), gth: { v: gth } };
}
const awayMine = (me: Me, rows: J[]) => isLead(me) ? rows : rows.filter(r => r.u === me.username); // a member never gets anyone else's time off
const canSched = (me: Me, srv: string) => me.role === 'king' || (isLead(me) && me.srvs.includes(srv) && (me.jobs[srv] || []).includes('goddess'));
async function putDoc(me: Me, srv: string, k: string, v: unknown, rev: unknown) {
  if (k === 'sched') { if (!canSched(me, srv)) throw new Fail(403, 'Only Blue and the alliance’s Goddess can change the schedule.'); }
  else if (!(DOC_KING.test(k) ? me.role === 'king' : DOC_LEAD.test(k) && isLead(me))) throw new Fail(403, k === 'roles' ? 'Only Blue can change roles. Send a suggestion instead.' : 'Only leaders can change this.');
  if (JSON.stringify(v ?? null).length > (k === 'lead' ? 1500000 : 200000)) throw new Fail(400, 'That’s too big to save.');
  const { data: cur } = await db.from('docs').select('rev, v').eq('srv', srv).eq('k', k).maybeSingle();
  if (cur && rev !== undefined && Number(rev) !== cur.rev) throw new Fail(409, 'Someone else just saved this. It has been reloaded, so check and try again.');
  const nr = (cur?.rev || 0) + 1, at = new Date().toISOString();
  if (cur) {
    const { data: upd, error } = await db.from('docs').update({ v, rev: nr, updated_by: me.username, updated_at: at }).eq('srv', srv).eq('k', k).eq('rev', cur.rev).select('rev');
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    if (!upd || !upd.length) throw new Fail(409, 'Someone else just saved this. It has been reloaded, so check and try again.');
  }
  else { const { error } = await db.from('docs').insert({ srv, k, v, rev: nr, updated_by: me.username, updated_at: at }); if (error) throw new Fail(409, 'Someone else just saved this. Try again.'); }
  await db.from('doc_log').insert({ srv, k, v, by: me.username });
  return { rev: nr, at };
}

// ---------- Blue's HQ page (her old Claude HQ) running inside Blue's HQ: its docs live in table hq_docs by path ----------
// Blue (king) can read and write every path. Leaders get the Posts tab for their alliance: posts/<srv>, checks/<srv>-<date>
// (the shared 'posted' ticks) and minmight/<srv>, and can read server/data, kvk/<srv>-<date>, tags/<srv>, cities/<srv>. Everyone else: nothing.
const HQ_PATH = /^[a-z]+\/[A-Za-z0-9._-]{1,60}$/;
function hqCan(me: Me, path: string, write: boolean): boolean {
  if (!HQ_PATH.test(path)) return false;
  if (me.role === 'king') return true;
  if (!isLead(me)) return false;
  const m = path.match(/^(posts|minmight)\/(\d{3})$/) || path.match(/^checks\/(\d{3})-\d{4}-\d\d-\d\d$/);
  if (m) return me.srvs.includes(m[2] || m[1]);
  if (write) return false;
  const r = path.match(/^(tags|cities)\/(\d{3})$/) || path.match(/^kvk\/(\d{3})-\d{4}-\d\d-\d\d$/); // read only: what the posts quote (KvK plan, alliance tags)
  return path === 'server/data' || (!!r && me.srvs.includes(r[2] || r[1]));
}
async function hqOp(me: Me, b: Record<string, unknown>) {
  const a = String(b.a || ''), path = String(b.path || '');
  if (a === 'list') {
    if (me.role !== 'king' || !/^[a-z]+$/.test(path)) throw new Fail(403, 'Only Blue can open this.');
    const { data } = await db.from('hq_docs').select('path, v').like('path', path + '/%').limit(500);
    return { items: (data || []).map(d => [d.path.slice(path.length + 1), d.v]) };
  }
  if (!hqCan(me, path, a !== 'get')) throw new Fail(403, 'Leaders only.');
  if (a === 'get') {
    const { data } = await db.from('hq_docs').select('v, rev').eq('path', path).maybeSingle();
    return data ? { exists: true, v: data.v, rev: data.rev } : { exists: false, rev: 0 };
  }
  if (a !== 'set' && a !== 'del') throw new Fail(400, 'Unknown action.');
  const v = a === 'del' ? null : b.v ?? null;
  if (JSON.stringify(v).length > (me.role === 'king' ? 1500000 : 200000)) throw new Fail(400, 'That’s too big to save.');
  const { data: cur } = await db.from('hq_docs').select('v, rev').eq('path', path).maybeSingle();
  if (cur) await db.from('hq_log').insert({ path, v: cur.v, by: me.username });
  if (a === 'del') { await db.from('hq_docs').delete().eq('path', path); return { ok: true }; }
  const rev = (cur?.rev || 0) + 1;
  const { error } = await db.from('hq_docs').upsert({ path, v, rev, updated_by: me.username, updated_at: new Date().toISOString() });
  if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
  return { rev };
}

// ---------- leaders' duty board: who's on what today (history only for Blue) ----------
async function duty(me: Me, srv: string, day: string) {
  // the last 3 days, so jobs carried over (truce agreement, KvK strategy) show if they're still open (Blue's 21 Dec schedule)
  const { data } = await db.from('duty').select('day, task, username, state, helping, note, at, set_by').eq('srv', srv).gte('day', addD(day, -2)).lte('day', addD(day, 1));
  const names = await nameMap((data || []).flatMap(r => [r.username, r.set_by]));
  return (data || []).map(r => ({ ...r, who: names[r.username] || r.username, byn: r.set_by ? names[r.set_by] || r.set_by : null }));
}
async function nameMap(us: string[]) {
  const out: Record<string, string> = {}, uu = [...new Set(us)].filter(Boolean);
  if (uu.length) { const r = await db.from('members').select('username, name').in('username', uu); (r.data || []).forEach(x => { out[x.username] = x.name; }); }
  return out;
}
const serverDay = (ms = Date.now()) => new Date(ms - 2 * 3600e3).toISOString().slice(0, 10);

// ---------- scheduled pushes from the build (sealed in the public data.js) ----------
type Item = { key: string; at: number; topic: string; srvs?: string[]; users?: string[]; pick?: { srv: string; event: string; week: string; choices: string[] }; title: string; body: string; url?: string; silent?: boolean;
  dc?: { ch: string; b: string[]; ping?: boolean; need?: string[]; ev?: { n: string; h: number; m: number } | null; tasks?: J[]; carry?: J[]; k: string; srv: string } };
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
const PICK: Record<string, number> = { '376': 17, '402': 17.75 }, ALN: Record<string, string> = { '376': 'DEN', '402': 'PRSM' };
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
  const minAct = st.car && st.car.minAct != null ? st.car.minAct : 100;
  const guards = (st.players || []).filter((p: J) => !p.gone && p.rank && p.sq && (st.noAct || (p.act != null && p.act >= minAct))).sort((a: J, b: J) => b.sq - a.sq).slice(0, 10).map((p: J) => [p.name, p.sq]);
  return { car, eg: eg.map(({ _su, _pos, _pl, ...g }: J) => g), per, eliOf, pidByUid, noShows, turns, guards, listAt: st.listAt || '' };
}
async function live(me: Me, srv: string) {
  if (!me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
  const { data: d } = await db.from('docs').select('v, rev, updated_at').eq('srv', srv).eq('k', 'lead').maybeSingle();
  if (!d) return { none: true };
  const li = leadInfo(d.v, sDay(Date.now()));
  const { data: mr } = await db.from('members').select('uids').eq('username', me.username).maybeSingle();
  const uid = mr && mr.uids && mr.uids[srv] ? String(mr.uids[srv]) : '';
  const pid = uid ? li.pidByUid.get(uid) : undefined, cx = pid ? li.per[pid] : null;
  return {
    srv, rev: d.rev, at: d.updated_at, al: { listAt: li.listAt, car: li.car, eli: li.eg, guards: li.guards },
    me: uid ? { car: cx ? { turns: cx.turns, ns: cx.ns, days: cx.days.sort() } : { turns: 0, ns: 0, days: [] }, eli: pid ? li.eliOf(pid) : [], inCar: !!pid } : null,
    lead: isLead(me) ? { noShows: li.noShows, turns: li.turns } : null,
  };
}
// schedule changes from Blue or the Goddess (docs k 'sched': {ch: [{k, op: move|off|add, n, h, e, note}]}): move, drop or add the 10-minute event pings
async function schedFix(list: Item[]) {
  const { data } = await db.from('docs').select('srv, v').eq('k', 'sched');
  if (!data || !data.length) return list;
  const hm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  const ch = new Map<string, J>(), adds: Item[] = [];
  for (const d of data) for (const c of ((d.v || {}).ch || []) as J[]) {
    if (!c || !/^\d{4}-\d\d-\d\d$/.test(c.k) || !c.n) continue;
    if (c.op === 'add' && typeof c.h === 'number') adds.push({ key: `ev-${d.srv}-${c.k}-${c.n}`, at: atS(c.k, c.h) - 10 * 60e3, topic: 'events', srvs: [d.srv], title: `${c.e || '📌'} ${c.n} in 10 minutes`, body: `${ALN[d.srv] || d.srv}: ${c.n} starts at ${hm(c.h)} server time.${c.note ? ' ' + c.note : ''}`.slice(0, 200) });
    else if (c.op === 'move' || c.op === 'off') ch.set(`${d.srv}|${c.k}|${c.n}|${typeof c.from === 'number' ? c.from : ''}`, c);
  }
  const out: Item[] = [];
  for (const it of list) {
    const m = /^(ev|cheese)-(\d+)-(\d{4}-\d\d-\d\d)-(.+)$/.exec(it.key);
    const before = m && m[1] === 'cheese' ? 15 : 10, h0 = m ? Math.round((it.at + before * 60e3 - atS(m[3], 0)) / 9e5) / 4 : 0; // the row's usual hour (quarter hours)
    const n = m ? (m[1] === 'cheese' ? 'Cheese Thief ' + m[4] : m[4]) : '', c = m ? (ch.get(`${m[2]}|${m[3]}|${n}|${h0}`) || ch.get(`${m[2]}|${m[3]}|${n}|`)) : undefined;
    if (!c) { out.push(it); continue; }
    if (c.op === 'off') continue;
    out.push({ ...it, key: it.key + '@' + c.h, at: atS(m![3], c.h) - before * 60e3, body: m![1] === 'ev' ? `${ALN[m![2]] || m![2]}: ${n} starts at ${hm(c.h)} server time (moved).` : it.body });
  }
  const have = new Set(out.map(i => i.key));
  return out.concat(adds.filter(i => !have.has(i.key)));
}
// caravan turns and Elixir games due now, straight from the leaders' records (same keys as the build used, so nothing goes twice)
// Blue, 28 Dec: "can u find out how often the shadow blight sunday event blights spawn and organise to send pings if ppl want ... and then
// before the end of the day, remind people to go collect". Asylum Academy's Shadow Blight page (asylumacademy.se/events/shadow-blight):
// three blights a day, at 00:00, 06:00 and 12:00 server time (Blue confirmed the times, 28 Dec), 3 attacks on each, and any still up at 24:00 leaves. Only on Sundays where the
// leaders picked Shadow Blight in 🗓️ This week (sblight on the week that Sunday starts), and only for people who ticked it in Me → Notifications.
const SBL_PING: [number, string][] = [[0, 'the first blight is up'], [6, 'the second blight is up'], [12, 'the third blight is up']];
async function blightPushes(now: number, from: number) {
  const k = sDay(now), out: Item[] = [];
  if (new Date(k + 'T00:00:00Z').getUTCDay() !== 0) return out;
  const { data } = await db.from('docs').select('srv, v').eq('k', 'week');
  for (const d of data || []) {
    if (!SRVS.includes(d.srv) || (((d.v || {}).w || {})[addD(monOf(k), 7)] || {}).sblight !== 'shadow') continue;
    const al = ALN[d.srv] || d.srv;
    for (const [h, t] of SBL_PING) out.push({ key: `sbl-${d.srv}-${k}-${h}`, at: atS(k, h) + 2 * 60e3, topic: 'blight', srvs: [d.srv], title: `👹 Shadow Blight: ${t}`, body: `${al}: hit it 3 times before it’s defeated.`, url: SITE + '#today' });
    out.push({ key: `sbl-${d.srv}-${k}-collect`, at: atS(k, 22), topic: 'blight', srvs: [d.srv], title: '👹 Shadow Blight ends in 2 hours', body: `${al}: go collect your Shadow Blight rewards before reset.`, url: SITE + '#today' });
  }
  return out.filter(i => i.at <= now && i.at > from);
}
// Blue, 28 Dec: "i want the option (off and on) to have a timer set when the double dip round starts ... i want it daily". A double dip round is a
// Survival Battle round whose type also scores in that day's Alliance Duel (the app's SB and AD[d].match in site/hq.html; same rounds as the
// ✨ Double points lines in My day). One ping as each one starts, for people who ticked ✨ Double dip rounds; quiet hours hold them back (QUIET_T).
const SB_DAY: Record<number, string[]> = { 0: ['Build', 'Train', 'Tech', 'Raven', 'Heroes', 'Build'], 1: ['Heroes', 'Build', 'Train', 'Tech', 'Raven', 'Heroes'], 2: ['Build', 'Train', 'Tech', 'Raven', 'Heroes', 'Build'],
  3: ['Train', 'Tech', 'Raven', 'Heroes', 'Build', 'Train'], 4: ['Tech', 'Raven', 'Heroes', 'Build', 'Train', 'Tech'], 5: ['Raven', 'Heroes', 'Build', 'Train', 'Tech', 'Raven'], 6: ['Heroes', 'Build', 'Train', 'Tech', 'Raven', 'Heroes'] };
const AD_MATCH: Record<number, string[]> = { 0: [], 1: ['Raven', 'Heroes'], 2: ['Build'], 3: ['Tech'], 4: ['Heroes'], 5: ['Train', 'Build', 'Tech'], 6: ['Build', 'Train', 'Tech'] };
const SB_NAME: Record<string, string> = { Build: '🏛️ Build Territory', Train: '⚔️ Train Soldiers', Tech: '🔬 Technology Research', Heroes: '⭐ Enhance Heroes', Raven: '🐦 Enhance Raven' }; // SBN in site/hq.html
const ddRounds = (d: number) => (SB_DAY[d] || []).map((r, i) => [r, i * 4] as [string, number]).filter(([r]) => (AD_MATCH[d] || []).includes(r));
function ddPushes(now: number, from: number) {
  const k = sDay(now), d = new Date(k + 'T00:00:00Z').getUTCDay(), out: Item[] = [], hh = (h: number) => String(h % 24).padStart(2, '0') + ':00';
  for (const srv of SRVS) for (const [r, h] of ddRounds(d)) {
    const only = d === 1 && r === 'Heroes' ? ' Today only antitoxin counts for AD.' : '';
    out.push({ key: `dd-${srv}-${k}-${h}`, at: atS(k, h) + 60e3, topic: 'dd', srvs: [srv], title: `✨ Double dip now: ${SB_NAME[r] || r}`, body: `${ALN[srv] || srv}: this Survival Battle round counts for the Alliance Duel too, until ${hh(h + 4)} server time.${only}`, url: SITE + '#today' });
  }
  return out.filter(i => i.at <= now && i.at > from);
}
async function leadPushes(now: number, from: number) {
  const items: Item[] = [];
  const { data: docs } = await db.from('docs').select('srv, v').eq('k', 'lead');
  if (!docs || !docs.length) return items;
  const { data: ms } = await db.from('members').select('username, uids').eq('active', true);
  const userOf = new Map<string, string>();
  for (const m of ms || []) for (const [s, uid] of Object.entries(m.uids || {})) userOf.set(s + ':' + String(uid), m.username);
  const due = (it: Item) => { if (it.at <= now && it.at > from) items.push(it); };
  for (const d of docs) {
    const s = d.srv, v = d.v || {}, al = ALN[s] || s;
    const P = new Map<string, J>((v.players || []).map((p: J) => [p.id, p]));
    const userOfId = (id: string) => { const p = P.get(id); return p && p.uid && !p.gone ? userOf.get(s + ':' + String(p.uid)) : undefined; };
    const pick = PICK[s] ?? 17, hm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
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

// ---------- Guides added in the app (Blue, 21 Dec: "i want my guide to be able to add guides to the app too") ----------
// Blue and whoever holds the Guide job in an alliance's roles doc can add, edit and remove them. Pictures go to the public 'guides' bucket.
const canGuide = (me: Me, srv: string) => me.role === 'king' || (isLead(me) && (srv === 'all' ? Object.values(me.jobs).some(j => j.includes('guide')) : me.srvs.includes(srv) && (me.jobs[srv] || []).includes('guide')));
const GPUB = `${SB_URL}/storage/v1/object/public/guides/`;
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
type GPic = { p: string; t: string; w: number | null; h: number | null; d?: string | null };
// Blue, 22 Dec: guides sit under her Discord forum tags ("categorise everything into these categories"); 'lead' = "Leaders' guides",
// which only leaders can see ("only leaders can see r4 guides"). "avoid repeat pics": each picture keeps a 64-bit difference hash (d)
// made on the phone, and a picture that matches one already in any guide (8 bits or fewer apart) is refused.
const GCATS = ['events', 'process', 'kvk', 'dev', 'lead', 'squad'];
const hamming = (a: string, b: string) => { let n = 0; for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } } return n; };
const hashOk = (x: unknown) => /^[0-9a-f]{16}$/.test(String(x || '')) ? String(x) : null;
const picsOf = (g: J): GPic[] => g && g.pics && g.pics.length ? g.pics : g && g.img ? [{ p: g.img, t: g.thumb, w: g.w, h: g.h }] : [];
const dim = (x: unknown) => Math.max(0, Math.min(20000, Math.round(Number(x) || 0))) || null;
const gOut = (g: J) => {
  const pics = picsOf(g);
  return { id: g.id, t: g.title, e: g.emoji, ev: g.ev || [], srv: g.srv, body: g.body || '', cat: g.cat || (g.ev && g.ev.length ? 'events' : 'process'), pics: pics.map(x => ({ k: x.p, img: GPUB + x.p, th: GPUB + x.t, w: x.w, h: x.h, d: x.d || null })),
    img: pics[0] ? GPUB + pics[0].p : '', th: pics[0] ? GPUB + pics[0].t : '', by: g.by_name, bu: g.by_user, at: g.created_at };
};
const cover = (pics: GPic[]) => ({ pics, img: pics[0]?.p ?? null, thumb: pics[0]?.t ?? null, w: pics[0]?.w ?? null, h: pics[0]?.h ?? null });
async function guideOp(me: Me, op: string, b: Record<string, unknown>) {
  if (op === 'guides') {
    const { data } = await db.from('guides').select('*').order('created_at', { ascending: false }).limit(300);
    // Blue, 22 Dec: each alliance's guides show in the other one too, under "Other alliance guides"; Leaders' guides stay with leaders
    const lead = me.role === 'king' || isLead(me);
    return { rows: (data || []).filter(g => lead || g.cat !== 'lead').map(gOut), can: ['all', ...SRVS].filter(x => canGuide(me, x)), lead };
  }
  const old = op === 'guideadd' ? null : (await db.from('guides').select('*').eq('id', String(b.id || '')).maybeSingle()).data;
  if (op !== 'guideadd' && !old) { if (op === 'guidedel') return { ok: true }; throw new Fail(404, 'That guide was removed.'); }
  if (old && !canGuide(me, old.srv)) throw new Fail(403, 'Only Blue and the alliance’s Guide can change guides.');
  const oldPics = picsOf(old);
  if (op === 'guidedel') {
    if (oldPics.length) await db.storage.from('guides').remove(oldPics.flatMap(x => [x.p, x.t]));
    await db.from('guides').delete().eq('id', old.id);
    return { ok: true };
  }
  if (op === 'guidepic') {
    if (oldPics.length >= 12) throw new Fail(400, 'That’s 12 pictures already. Start a new guide for more.');
    const img = imgBytes(b.img, 3_500_000), th = imgBytes(b.th, 400_000), n = b64u(crypto.getRandomValues(new Uint8Array(6))).replace(/[-_]/g, 'x');
    const d = hashOk(b.d);
    if (d) {
      const { data: all } = await db.from('guides').select('id,title,pics');
      for (const g of all || []) for (const x of picsOf(g)) if (x.d && hamming(x.d, d) <= 8) throw new Fail(409, `That picture is already in “${g.title}”.`);
    }
    const pic: GPic = { p: `${old.id}-${n}.${img.ext}`, t: `${old.id}-${n}-t.${th.ext}`, w: dim(b.w), h: dim(b.h), d };
    for (const [name, f] of [[pic.p, img], [pic.t, th]] as const) {
      const { error } = await db.storage.from('guides').upload(name, f.u8, { contentType: f.type, cacheControl: '31536000', upsert: false });
      if (error) { console.error(error); throw new Fail(500, 'Couldn’t save the picture. Try again.'); }
    }
    const { data } = await db.from('guides').update({ ...cover([...oldPics, pic]), updated_at: new Date().toISOString() }).eq('id', old.id).select('*').single();
    return { row: gOut(data) };
  }
  // Blue, 22 Dec: "any guides that i upload to PRSM or DEN, please have it update both"
  const gs = me.role === 'king' ? 'all' : ['all', ...SRVS].includes(String(b.for)) ? String(b.for) : 'all';
  if (!canGuide(me, gs)) throw new Fail(403, 'Only Blue and the alliance’s Guide can add guides.');
  const title = clean(b.t, 80), emoji = clean(b.e, 8) || '📗', body = String(b.body ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, 4000);
  const ev = (Array.isArray(b.ev) ? b.ev : []).map(x => clean(x, 60)).filter(Boolean).slice(0, 4);
  if (!title) throw new Fail(400, 'Give the guide a title.');
  // Blue, 22 Dec: "make it so that the guide has to categorise it before posting"
  const cat = GCATS.includes(String(b.cat)) ? String(b.cat) : old && old.cat ? old.cat : '';
  if (!cat) throw new Fail(400, 'Pick a category first.');
  if (old) {
    const upd: Record<string, unknown> = { title, emoji, ev, srv: gs, cat, body: body || null, updated_at: new Date().toISOString() };
    if (Array.isArray(b.order)) {
      const keep = [...new Set((b.order as unknown[]).map(String))].map(k => oldPics.find(x => x.p === k)).filter(Boolean) as GPic[];
      const gone = oldPics.filter(x => !keep.includes(x));
      if (gone.length) await db.storage.from('guides').remove(gone.flatMap(x => [x.p, x.t]));
      Object.assign(upd, cover(keep));
    }
    const { data } = await db.from('guides').update(upd).eq('id', old.id).select('*').single();
    return { row: gOut(data) };
  }
  const { count } = await db.from('guides').select('id', { count: 'exact', head: true }).eq('by_user', me.username).gte('created_at', new Date(Date.now() - 864e5).toISOString());
  if ((count || 0) >= 20) throw new Fail(429, 'That’s 20 guides today. Add the rest tomorrow.');
  const id = b64u(crypto.getRandomValues(new Uint8Array(9))).replace(/[-_]/g, 'x');
  const { data, error } = await db.from('guides').insert({ id, title, emoji, ev, srv: gs, cat, body: body || null, pics: [], by_user: me.username, by_name: me.name }).select('*').single();
  if (error) throw new Fail(500, 'Couldn’t save the guide. Try again.');
  if (me.role !== 'king') {
    const { data: kings } = await db.from('members').select('username').eq('role', 'king');
    await push({ topic: 'inbox', users: (kings || []).map(k => k.username) }, { title: '📘 New guide in Blue’s HQ', body: `${me.name} added “${title}”`, tag: 'guide-' + id });
  }
  return { row: gOut(data) };
}

// ---------- ops ----------
async function handle(b: Record<string, unknown>, ip: string) {
  const op = String(b.op || '');
  if (op === 'ping') return { ok: true, at: new Date().toISOString() };
  if (op === 'login') return await login(b, ip);
  if (op === 'vapid') { await appServer(); return { key: VAPID_PUB, topics: TOPICS }; }
  if (op === 'tick') return await tick(b);
  const me = await auth(b.tok);
  const srv = SRVS.includes(String(b.srv)) ? String(b.srv) : me.srvs[0];
  switch (op) {
    case 'me': return { me: meOut(me) };
    case 'logout': await db.from('sessions').delete().eq('token_hash', u8ToHex(await sha(String(b.tok)))); return { ok: true };
    case 'feed': return await feed(me, srv);
    case 'code': return await codeOp(me, srv, b);
    case 'hook': return await hookOp(me, b);
    case 'live': return await live(me, srv);
    case 'booty': return await booty(me, srv, b);
    case 'post': {
      const rogueOnly = !isLead(me) && b.kind === 'rogue' && srv === '376' && (me.jobs['376'] || []).includes('rogue');
      if (!isLead(me) && !rogueOnly) throw new Fail(403, 'Only leaders can post announcements.');
      if (b.kind === 'rogue' && srv !== '376') throw new Fail(400, 'ROGUE is for DEN.');
      const target = b.srv === 'all' && me.role === 'king' ? 'all' : srv;
      if (target !== 'all' && !me.srvs.includes(target)) throw new Fail(403, 'Not your alliance.');
      const body = clean(b.body, 2000), title = clean(b.title, 120);
      if (!body) throw new Fail(400, 'Write something first.');
      const urgent = me.role === 'king' && !!b.urgent, days = Math.min(30, Math.max(0, Number(b.days) || 0));
      const kind = b.kind === 'recap' ? 'recap' : me.role === 'king' ? (b.kind === 'news' || b.kind === 'rogue' || b.kind === 'official' ? b.kind : 'blue') : (b.kind === 'news' || b.kind === 'rogue' ? b.kind : 'leader');
      if (kind === 'recap' && !isLead(me)) throw new Fail(403, 'Leaders only.');
      const { data, error } = await db.from('posts').insert({ srv: target, author: me.username, kind, title: title || null, body, urgent, expires_at: days ? new Date(Date.now() + days * 864e5).toISOString() : null }).select('id').single();
      if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
      // Blue, 21 Dec: "make sure ... it comes up that a new edition of ROGUE has been posted"
      const ptitle = kind === 'official' ? '🎮 Last Asylum news' + (title ? ': ' + title : '') : kind === 'rogue' ? '💋 New edition of ROGUE' + (title ? ': ' + title : '') : kind === 'recap' ? '🗞️ New server recap' + (title ? ': ' + title : '') : (urgent ? '❗ ' : '📣 ') + (title || (kind === 'blue' ? 'From Blue' : 'From ' + me.name));
      const sent = await push(kind === 'recap' ? { topic: 'leader', srvs: target === 'all' ? SRVS : [target] } : { topic: urgent ? 'urgent' : 'news', srvs: target === 'all' ? SRVS : [target] }, { title: ptitle, body: body.slice(0, 180), url: SITE + (kind === 'recap' ? '#lead' : '#notices'), tag: 'post-' + data.id });
      // Blue, 23 Dec (app news posts): "yeah no discord": news stays in the app and push only
      if (kind === 'blue' || kind === 'leader') { try { await dPost(target === 'all' ? SRVS : [target], ptitle, body, kind, urgent); } catch (e) { console.error('dPost', e); } }
      return { id: data.id, sent };
    }
    case 'unpost': {
      const { data } = await db.from('posts').select('author').eq('id', Number(b.id)).maybeSingle();
      if (!data || (data.author !== me.username && me.role !== 'king')) throw new Fail(403, 'You can only remove your own posts.');
      await db.from('posts').update({ deleted: true }).eq('id', Number(b.id)); return { ok: true };
    }
    case 'send': {
      const kind = ['idea', 'help', 'safehouse', 'guide', 'lang', 'rank', 'greq', 'tip'].includes(String(b.kind)) ? String(b.kind) : 'idea';
      const body = clean(b.body, 4000), subject = clean(b.subject, 140);
      if (!body) throw new Fail(400, 'Write something first.');
      const since = new Date(Date.now() - 864e5).toISOString();
      const { count } = await db.from('sendbox').select('id', { count: 'exact', head: true }).eq('username', me.username).gte('created_at', since);
      if ((count || 0) >= 15) throw new Fail(429, 'That’s a lot for one day. Try again tomorrow, or message Blue in game.');
      const aboutLeader = kind === 'safehouse' && !!b.aboutLeader;
      const { data } = await db.from('sendbox').insert({ username: me.username, srv, kind, about_leader: aboutLeader, subject: subject || null, body }).select('id').single();
      const label = { idea: '💡 New idea', help: '🙋 Help request', safehouse: '🏠 Safe House', guide: '📘 Guide sent in', lang: '🌐 Language request', rank: '🎖️ Rank or leadership request', greq: '🙋 Guide request', tip: '💡 New tip' }[kind]!;
      const { data: kings } = await db.from('members').select('username').eq('role', 'king');
      await push({ topic: 'inbox', users: (kings || []).map(k => k.username) }, { title: label, body: kind === 'safehouse' ? 'Someone sent a private report. Open Blue’s HQ to read it.' : `${me.name}: ${subject || body.slice(0, 120)}`, tag: 'send-' + data!.id });
      if (kind === 'help') await push({ topic: 'leader', srvs: [srv] }, { title: '🙋 ' + me.name + ' needs help', body: subject || body.slice(0, 120), tag: 'send-' + data!.id });
      if (kind === 'rank') {
        // ranks are the Recruiter's job: ping whoever holds it in this alliance
        const { data: rd } = await db.from('docs').select('v').eq('srv', srv).eq('k', 'roles').maybeSingle();
        const rec = (((rd?.v as J)?.who || {}).recruiter || []) as string[];
        if (rec.length) await push({ topic: 'leader', users: rec }, { title: '🎖️ ' + me.name + ': rank request', body: subject || body.slice(0, 120), tag: 'send-' + data!.id });
      }
      return { id: data!.id };
    }
    case 'reply': {
      const { data: r } = await db.from('sendbox').select('*').eq('id', Number(b.id)).maybeSingle();
      if (!r) throw new Fail(404, 'Not found.');
      if (!(me.role === 'king' || (me.role === 'leader' && (r.kind === 'help' || r.kind === 'rank') && me.srvs.includes(r.srv)))) throw new Fail(403, 'Only Blue can answer this one.');
      const status = ['new', 'seen', 'working', 'done'].includes(String(b.status)) ? String(b.status) : r.status;
      const reply = b.reply === undefined ? r.reply : clean(b.reply, 2000) || null;
      await db.from('sendbox').update({ status, reply, updated_at: new Date().toISOString() }).eq('id', r.id);
      if (reply && reply !== r.reply) await push({ users: [r.username] }, { title: '📮 Reply from ' + (me.role === 'king' ? 'Blue' : me.name), body: reply.slice(0, 160), tag: 'send-' + r.id });
      return { ok: true };
    }
    case 'pick': {
      const event = clean(b.event, 20), choice = clean(b.choice, 40);
      if (!/^[a-z0-9]{2,20}$/.test(event)) throw new Fail(400, 'Unknown event.'); // cheese, elixir, caravan + the optional events the app lists (Blue, 21 Dec)
      const week = /^ch\d{8}$/.test(event) ? weekKey(new Date(`${event.slice(2, 6)}-${event.slice(6, 8)}-${event.slice(8, 10)}T12:00:00Z`)) : weekKey();
      const ask = !!choice && /^reinf\d{8}$/.test(event);
      const { data: had } = ask ? await db.from('picks').select('choice').match({ srv, event, week, username: me.username }).maybeSingle() : { data: null };
      if (!choice) await db.from('picks').delete().match({ srv, event, week, username: me.username });
      else await db.from('picks').upsert({ srv, event, week, username: me.username, choice, at: new Date().toISOString() });
      if (ask && !had) { try { await reinfAsk(me, srv); } catch (e) { console.error('reinfAsk', e); } }
      return { ok: true };
    }
    case 'sub': {
      // deno-lint-ignore no-explicit-any
      const s = b.sub as any;
      if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth) throw new Fail(400, 'Bad subscription.');
      const topics = (Array.isArray(b.topics) ? b.topics : []).map(String).filter(t => TOPICS.includes(t));
      const quiet = quietOf(b.quiet);
      await db.from('push_subs').upsert({ endpoint: s.endpoint, username: me.username, p256dh: s.keys.p256dh, auth: s.keys.auth, topics, srvs: me.srvs, fails: 0, quiet });
      return { ok: true, topics, quiet };
    }
    case 'subget': { // what the server has for this phone (a leader can turn a topic on for someone, so the phone shows what's really saved)
      const { data } = await db.from('push_subs').select('topics, quiet').eq('endpoint', String(b.endpoint || '')).eq('username', me.username).maybeSingle();
      return data ? { topics: data.topics || [], quiet: data.quiet || null } : { topics: null, quiet: null };
    }
    case 'unsub': await db.from('push_subs').delete().eq('endpoint', String(b.endpoint)).eq('username', me.username); return { ok: true };
    case 'testpush': return { sent: await push({ users: [me.username] }, { title: '🔔 Notifications are on', body: 'This is how Blue’s HQ will reach you. You can change what you get in Me → Notifications.', tag: 'test' }) };
    case 'setpin': {
      const { data: m } = await db.from('members').select('*').eq('username', me.username).single();
      const old = clean(b.old, 40), nw = clean(b.pin, 40);
      const okOld = m.pin_hash ? same(await pbkdf2(old, hexToU8(m.pin_salt), m.pin_iter), hexToU8(m.pin_hash)) : !!m.pin && sameStr(old, m.pin);
      if (!okOld) throw new Fail(403, 'Your current PIN isn’t right.');
      if (!/^\d{6,12}$/.test(nw)) throw new Fail(400, 'Your new PIN needs 6 to 12 numbers.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      await db.from('members').update({ pin: null, pin_salt: u8ToHex(salt), pin_hash: u8ToHex(await pbkdf2(nw, salt, 100000)), pin_iter: 100000, updated_at: new Date().toISOString() }).eq('username', me.username);
      await db.from('sessions').delete().eq('username', me.username).neq('token_hash', u8ToHex(await sha(String(b.tok))));
      return { ok: true };
    }
    case 'setname': {
      const nm = clean(b.name, 24).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!/^[a-z0-9]{3,24}$/.test(nm)) throw new Fail(400, 'Use 3 to 24 letters or numbers.');
      const { data: taken } = await db.from('members').select('username').or(`username.eq."${nm}",login_name.eq."${nm}"`).neq('username', me.username).limit(1);
      if (taken && taken.length) throw new Fail(409, 'That username is taken.');
      await db.from('members').update({ login_name: nm === me.username ? null : nm, updated_at: new Date().toISOString() }).eq('username', me.username);
      return { ok: true, login: nm };
    }
    case 'logins': {
      const all = me.role === 'king', mine = SRVS.filter(x => canLogins(me, x));
      if (!mine.length) throw new Fail(403, 'Only Blue and the Recruiter can see logins.');
      const { data } = await db.from('members').select('username, login_name, name, role, srvs, active, pin, rank, made, created_at').eq('active', true).order('created_at');
      return { logins: (data || []).filter(m => all || (m.role !== 'king' && m.srvs.some((x: string) => mine.includes(x)))).map(m => ({ u: m.username, login: m.login_name, n: m.name, role: m.role, srvs: m.srvs, pin: m.pin, own: !m.pin, rank: m.rank, made: m.made || String(m.created_at).slice(0, 10) })) };
    }
    case 'resetpin': {
      const { data: m } = await db.from('members').select('username, srvs, role').eq('username', clean(b.u, 40)).maybeSingle();
      if (!m || !(me.role === 'king' || (m.role !== 'king' && m.srvs.some((x: string) => canLogins(me, x))))) throw new Fail(403, 'You can’t reset this login.');
      const pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      await db.from('members').update({ pin, pin_hash: null, pin_salt: null, updated_at: new Date().toISOString() }).eq('username', m.username);
      await db.from('sessions').delete().eq('username', m.username);
      return { pin };
    }
    case 'keys': return await keys(me, b.built);
    case 'prefs': {
      const p = (b.prefs && typeof b.prefs === 'object' ? b.prefs : {}) as Record<string, unknown>, keep: Record<string, unknown> = { ...me.prefs };
      if (typeof p.avatar === 'string') keep.avatar = clean(p.avatar, 20);
      if (typeof p.lang === 'string' && /^(en|ru|es|fr|pt|ja|zh)$/.test(p.lang)) keep.lang = p.lang;
      if (Array.isArray(p.tips)) keep.tips = p.tips.map(x => clean(x, 30)).slice(0, 100);
      if (Array.isArray(p.seen)) keep.seen = p.seen.map(x => clean(x, 30)).slice(0, 50);
      // which squad is their main one, per alliance (SouthernBay, 21 Dec: "My main squad is actually my squad 2"); the daily build reads it
      if (p.main && typeof p.main === 'object') {
        const mm: Record<string, number> = { ...((keep.main as Record<string, number>) || {}) };
        for (const [s, n] of Object.entries(p.main as Record<string, unknown>)) if (me.srvs.includes(s) && [1, 2, 3, 4].includes(Number(n))) mm[s] = Number(n);
        keep.main = mm;
      }
      await db.from('members').update({ prefs: keep }).eq('username', me.username);
      return { prefs: keep };
    }
    case 'boot': {
      const out = await feed(me, srv);
      out.docs = await docs(me, srv);
      if (b.built) out.keys = await keys(me, b.built);
      if (isLead(me)) {
        out.duty = await duty(me, srv, serverDay());
        const dl = await db.from('push_log').select('key').like('key', `dc-${srv}-%`).gte('sent_at', new Date(Date.now() - 2 * 864e5).toISOString()).limit(300);
        out.dcsent = (dl.data || []).map(x => x.key); await hooks(); out.dcplan = DC_PLAN && DC_ON;
        const sg = await db.from('suggestions').select('id, srv, k, v, note, by, status, created_at').eq('srv', srv).eq('status', 'new').order('created_at', { ascending: false }).limit(50);
        const nm = await nameMap((sg.data || []).map(x => x.by));
        out.sugg = (sg.data || []).filter(x => me.role === 'king' || x.by === me.username).map(x => ({ ...x, who: nm[x.by] || x.by }));
        const rm = await db.from('reminders').select('id, at, topic, title, body, by').eq('srv', srv).gt('at', new Date().toISOString()).order('at').limit(30);
        out.rem = rm.data || [];
      }
      return out;
    }
    case 'put': {
      if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
      const k = clean(b.k, 20), out = await putDoc(me, srv, k, b.v, b.rev);
      // Blue, 21 Dec: the Goddess can change the event schedule, "but let me know if they do"
      if (k === 'sched' && me.role !== 'king') {
        try { await sendItems([{ key: `sch-${srv}-${(out as J).rev}`, at: Date.now(), topic: '', users: ['blue'], title: `📅 ${me.name} changed the ${ALN[srv] || srv} schedule`, body: clean(b.say, 160) || 'Open Events to see what changed.', url: SITE + '#events' }]); } catch (e) { console.error('sched ping', e); }
      }
      return out;
    }
    case 'doc': { // one shared doc; 'lead' = caravan, Elixir and optimizer record for the leaders' tools
      const k = clean(b.k, 20);
      if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
      if (k === 'lead' ? !isLead(me) : !(isLead(me) || DOC_ALL.test(k))) throw new Fail(403, 'Leaders only.');
      const { data } = await db.from('docs').select('v, rev, updated_by, updated_at').eq('srv', srv).eq('k', k).maybeSingle();
      return data ? { v: data.v, rev: data.rev, by: data.updated_by, at: data.updated_at } : { v: null, rev: 0 };
    }
    case 'hq': return await hqOp(me, b);
    case 'away': {
      if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
      const today = serverDay(), D = /^\d{4}-\d\d-\d\d$/;
      for (let i = 0; i < 4; i++) {
        const { data: cur } = await db.from('docs').select('v, rev').eq('srv', srv).eq('k', 'away').maybeSingle();
        const rows: J[] = ((cur?.v || {}).rows || []).filter((r: J) => r.to >= addD(today, -7));
        if (b.a === 'del') {
          const r = rows.find(x => x.id === String(b.id)); if (!r) return { rows: awayMine(me, rows) };
          if (r.u !== me.username && !isLead(me)) throw new Fail(403, 'You can only remove your own time off.');
          rows.splice(rows.indexOf(r), 1);
        } else {
          const from = String(b.from || ''), to = String(b.to || from), note = clean(b.note, 120);
          if (!D.test(from) || !D.test(to) || to < from) throw new Fail(400, 'Pick the first and last day you’ll be away.');
          if (to < today || from > addD(today, 120) || to > addD(from, 60)) throw new Fail(400, 'Pick dates from today, up to 60 days long.');
          const who = isLead(me) && b.u ? clean(b.u, 40) : me.username, name = isLead(me) && b.u ? clean(b.n, 40) || who : me.name;
          if (rows.filter(x => x.u === who).length >= 10) throw new Fail(400, 'That’s 10 time-off entries already. Remove an old one first.');
          rows.push({ id: b64u(crypto.getRandomValues(new Uint8Array(6))), u: who, n: name, from, to, note, by: me.username, src: 'app', at: new Date().toISOString() });
        }
        rows.sort((x, y) => x.from < y.from ? -1 : x.from > y.from ? 1 : 0);
        const v = { rows }, nr = (cur?.rev || 0) + 1, at = new Date().toISOString();
        if (cur) { const { data: upd } = await db.from('docs').update({ v, rev: nr, updated_by: me.username, updated_at: at }).eq('srv', srv).eq('k', 'away').eq('rev', cur.rev).select('rev'); if (!upd || !upd.length) continue; }
        else { const { error } = await db.from('docs').insert({ srv, k: 'away', v, rev: nr, updated_by: me.username, updated_at: at }); if (error) continue; }
        return { rows: awayMine(me, rows), rev: nr };
      }
      throw new Fail(409, 'Busy right now. Try again.');
    }
    case 'duty': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      return { duty: await duty(me, srv, /^\d{4}-\d\d-\d\d$/.test(String(b.day)) ? String(b.day) : serverDay()) };
    }
    case 'dutyset': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      const day = /^\d{4}-\d\d-\d\d$/.test(String(b.day)) ? String(b.day) : serverDay(), task = clean(b.task, 60), state = String(b.state || '');
      if (!task) throw new Fail(400, 'Which job?');
      { const dd = (Date.parse(day + 'T00:00:00Z') - Date.parse(serverDay() + 'T00:00:00Z')) / 864e5; if (!(dd >= -3 && dd <= 1)) throw new Fail(400, 'That day is too far away.'); }
      // Blue, 24 Dec: "gimme the option to say another leader finished a task, or that the leader allocated did": the row is theirs (their credit), set_by says who ticked it
      const by = clean(b.by, 40);
      if (by && by !== me.username) {
        const { data: mm } = await db.from('members').select('username, srvs').eq('username', by).eq('active', true).limit(1);
        if (!mm || !mm.length || !(mm[0].srvs || []).includes(srv)) throw new Fail(400, 'That leader isn’t in this alliance.');
        if (state === 'done') {
          await db.from('duty').upsert({ srv, day, task, username: by, state: 'done', helping: false, note: null, set_by: me.username, at: new Date().toISOString() });
          await db.from('duty').delete().match({ srv, day, task, username: me.username, state: 'mine' }); // someone else did it, so my 'I'll do it' goes
        } else if (!state) {
          let q = db.from('duty').delete().match({ srv, day, task, username: by, state: 'done' });
          if (me.role !== 'king') q = q.eq('set_by', me.username); // undo only your own tick for someone else (Blue can undo any)
          await q;
        } else throw new Fail(400, 'Bad state.');
        return { duty: await duty(me, srv, serverDay()) };
      }
      if (!state) await db.from('duty').delete().match({ srv, day, task, username: me.username });
      else {
        if (!/^(mine|done)$/.test(state)) throw new Fail(400, 'Bad state.');
        const { data: others } = await db.from('duty').select('username').match({ srv, day, task }).neq('username', me.username);
        await db.from('duty').upsert({ srv, day, task, username: me.username, state, helping: !!(others && others.length), note: clean(b.note, 200) || null, set_by: null, at: new Date().toISOString() });
        if (state === 'done') await db.from('duty').update({ state: 'done' }).match({ srv, day, task });
      }
      return { duty: await duty(me, srv, serverDay()) };
    }
    case 'dcpost': { // a leader posts one of the schedule's hand-picked posts (duel check, Elixir times...) to #announcements, or ᴇᴠᴇɴᴛ・ᴀɴɴᴏᴜɴᴄᴇᴍᴇɴᴛꜱ for Elixir
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
      const text = String(b.text || '').trim().slice(0, 1900); if (text.length < 5) throw new Fail(400, 'Nothing to post.');
      const hs = await hooks(); if (!DC_ON) throw new Fail(400, 'Discord posting is paused. Copy it and post it by hand.');
      const h = pickHook(hs, srv, /^\d{4}-\d\d-\d\d-eli/.test(String(b.key || '')) ? ['evt', 'ann'] : ['ann']); if (!h) throw new Fail(400, 'This alliance’s #announcements link isn’t set up. Copy it and post it by hand.');
      const { error } = await db.from('push_log').insert({ key: `dcm-${srv}-${clean(b.key, 60)}-${Math.floor(Date.now() / 60e3)}` });
      if (error) throw new Fail(409, 'That was just posted.');
      const ok = await dpost(h, `${text}
-# Posted by ${me.name} through Blue’s HQ`, !!b.ping);
      if (!ok) throw new Fail(502, 'Discord didn’t take it. Copy it and post it by hand.');
      return { ok: true };
    }
    case 'dutyhist': {
      if (me.role !== 'king') throw new Fail(403, 'Only Blue can see the history.');
      const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
      const { data } = await db.from('duty').select('srv, day, task, username, state, helping, note, at, set_by').gte('day', since).order('day', { ascending: false }).limit(2000);
      const nm = await nameMap((data || []).flatMap(r => [r.username, r.set_by]));
      return { rows: (data || []).map(r => ({ ...r, who: nm[r.username] || r.username, byn: r.set_by ? nm[r.set_by] || r.set_by : null })) };
    }
    // Blue, 28 Dec: "i also want an activity tracker on the leaders page". For each member with a login: when they last opened
    // Blue's HQ (sessions.last_seen, kept to about 6 hours). The leaders' jobs (duty, last 15 days) go only to Blue, like the history.
    case 'activity': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      if (!me.srvs.includes(srv)) throw new Fail(403, 'Not your alliance.');
      const { data: ms } = await db.from('members').select('username, uids, active').contains('srvs', [srv]);
      const us = (ms || []).filter(m => m.uids && m.uids[srv]), seen: Record<string, string> = {};
      for (let i = 0; i < us.length; i += 100) {
        const { data: ss } = await db.from('sessions').select('username, last_seen').in('username', us.slice(i, i + 100).map(m => m.username));
        for (const x of ss || []) if (!seen[x.username] || x.last_seen > seen[x.username]) seen[x.username] = x.last_seen;
      }
      const out: Record<string, unknown> = { seen: us.map(m => ({ u: m.username, uid: String(m.uids[srv]), on: !!m.active, at: seen[m.username] || null })) };
      if (me.role === 'king') {
        const since = new Date(Date.now() - 16 * 864e5).toISOString().slice(0, 10);
        const { data } = await db.from('duty').select('day, task, username, state, set_by').eq('srv', srv).gte('day', since).limit(3000);
        out.duty = data || [];
      }
      return out;
    }
    case 'suggest': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      const v = { role: clean(b.role, 30), name: clean(b.name, 40), duties: (Array.isArray(b.duties) ? b.duties : []).map(x => clean(x, 240)).filter(Boolean).slice(0, 20), del: !!b.del };
      if (!v.role && !v.name) throw new Fail(400, 'Which role?');
      const { data } = await db.from('suggestions').insert({ srv, k: 'roles', v, note: clean(b.note, 500) || null, by: me.username }).select('id').single();
      const { data: kings } = await db.from('members').select('username').eq('role', 'king');
      await push({ topic: 'inbox', users: (kings || []).map(k => k.username) }, { title: '✏️ Role suggestion', body: `${me.name} suggested a change to ${v.name || v.role}.`, tag: 'sugg-' + data!.id });
      return { id: data!.id };
    }
    case 'decide': {
      if (me.role !== 'king') throw new Fail(403, 'Only Blue can sign off.');
      const { data: sg } = await db.from('suggestions').select('*').eq('id', Number(b.id)).maybeSingle();
      if (!sg || sg.status !== 'new') throw new Fail(404, 'That suggestion is already done.');
      if (b.ok && !b.applied) {
        const { data: cur } = await db.from('docs').select('v, rev').eq('srv', sg.srv).eq('k', 'roles').maybeSingle();
        const v = cur?.v || { defs: [], who: {}, council: [] }, s2 = sg.v;
        const i = (v.defs || []).findIndex((d: { id: string }) => d.id === s2.role);
        if (s2.del) { if (i >= 0) v.defs.splice(i, 1); }
        else if (i >= 0) { if (s2.name) v.defs[i].name = s2.name; if (s2.duties.length) v.defs[i].duties = s2.duties; }
        else v.defs.push({ id: (s2.name || 'role').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'role' + sg.id, name: s2.name || s2.role, duties: s2.duties });
        await putDoc(me, sg.srv, 'roles', v, cur ? cur.rev : undefined);
      }
      await db.from('suggestions').update({ status: b.ok ? 'ok' : 'no' }).eq('id', sg.id);
      return { ok: true };
    }
    case 'remind': {
      if (!isLead(me)) throw new Fail(403, 'Leaders only.');
      const t = Date.parse(String(b.at)), title = clean(b.title, 100), body = clean(b.body, 300);
      const topic = ['events', 'news', 'cheese', 'caravan', 'elixir', 'duel'].includes(String(b.topic)) || (b.topic === 'urgent' && me.role === 'king') ? String(b.topic) : 'events';
      if (!title) throw new Fail(400, 'Give the reminder a title.');
      if (!(t > Date.now() + 60e3 && t < Date.now() + 14 * 864e5)) throw new Fail(400, 'Pick a time in the next two weeks.');
      const { data } = await db.from('reminders').insert({ srv, at: new Date(t).toISOString(), topic, title, body: body || null, by: me.username }).select('id').single();
      return { id: data!.id };
    }
    case 'guides': case 'guideadd': case 'guideedit': case 'guidepic': case 'guidedel': return await guideOp(me, op, b);
    // members' own timers (Covert Ops, ministers ...): only they see them; the tick pings their phone at ping_at
    case 'timers': {
      const { data } = await db.from('timers').select('id, srv, kind, label, ends_at, ping_at, silent').eq('username', me.username).gt('ends_at', new Date(Date.now() - 864e5).toISOString()).order('ends_at').limit(60);
      return { timers: data || [] };
    }
    case 'timer': {
      const kind = TIMER_KINDS.includes(String(b.kind)) ? String(b.kind) : 'other', label = clean(b.label, 60) || 'Timer';
      const end = Date.parse(String(b.end)), ping = b.ping == null ? null : Date.parse(String(b.ping));
      if (!(end > Date.now() && end < Date.now() + 8 * 864e5)) throw new Fail(400, 'Pick a time in the next 8 days.');
      if (ping != null && !(ping > Date.now() - 60e3 && ping <= end)) throw new Fail(400, 'The ping has to come before the timer ends.');
      const { count } = await db.from('timers').select('id', { count: 'exact', head: true }).eq('username', me.username).gt('ends_at', new Date().toISOString());
      if ((count || 0) >= 30) throw new Fail(400, 'You have 30 timers running. Remove a few first.');
      const { data, error } = await db.from('timers').insert({ username: me.username, srv, kind, label, ends_at: new Date(end).toISOString(), ping_at: ping == null ? null : new Date(ping).toISOString(), silent: b.silent === true }).select('id, srv, kind, label, ends_at, ping_at, silent').single();
      if (error) throw new Fail(500, 'Could not save the timer. Try again.');
      return { timer: data };
    }
    // Blue, 24 Dec: "can u make it so i can choose whether a timer is silent or not": the ping comes without a sound
    case 'tsilent': {
      const { data } = await db.from('timers').update({ silent: b.silent === true }).eq('id', Number(b.id)).eq('username', me.username).select('id, silent').maybeSingle();
      if (!data) throw new Fail(404, 'That timer is gone.');
      return { ok: true, silent: data.silent };
    }
    // Blue, 24 Dec: "for elixir plans. when turb updates them, same as event schedule, they should go in here" (the ᴇʟɪxɪʀ ꜱᴄʀᴀᴍʙʟᴇ ᴛᴇᴀᴍ ᴘʟᴀɴ
    // thread in ɴᴏᴛɪᴄᴇꜱ). A leader's phone draws each upcoming game's team sheet after a save and sends it here; the tick posts it.
    case 'elisigs': {
      if (String(b.srv) !== srv || !me.srvs.includes(srv) || !isLead(me)) throw new Fail(403, 'Only leaders can do this.');
      const { data } = await db.from('eli_pics').select('gid, sig, time').eq('srv', srv).gte('day', sDay(Date.now() - 864e5));
      return { sigs: Object.fromEntries((data || []).map(r => [r.gid, r.sig])), times: Object.fromEntries((data || []).map(r => [r.gid, r.time || ''])) };
    }
    case 'elipic': {
      if (String(b.srv) !== srv || !me.srvs.includes(srv) || !isLead(me)) throw new Fail(403, 'Only leaders can do this.');
      const gid = clean(b.gid, 40), sig = clean(b.sig, 80), img = String(b.img || ''), kind = b.kind === 'image/png' ? 'image/png' : 'image/jpeg';
      if (!gid || !sig || img.length < 1000 || img.length > 8e6 || !/^[A-Za-z0-9+/]+={0,2}$/.test(img)) throw new Fail(400, 'That picture didn’t come through.');
      const { data: d } = await db.from('docs').select('v').eq('srv', srv).eq('k', 'lead').maybeSingle();
      const g = ((((((d || {}) as J).v || {}) as J).eli || {}).games || [] as J[]).find((x: J) => x && x.id === gid) as J | undefined;
      if (!g || typeof g.date !== 'string') throw new Fail(404, 'That Elixir game is gone.');
      if (g.date < sDay(Date.now())) return { ok: true, old: true };
      const { data: cur } = await db.from('eli_pics').select('sig').eq('srv', srv).eq('gid', gid).maybeSingle();
      if (cur && cur.sig === sig) return { ok: true, same: true };
      const { error } = await db.from('eli_pics').upsert({ srv, gid, sig, img, kind, team: String(g.team || '').slice(0, 40), day: g.date, time: String(g.time || '').slice(0, 10), by: me.username, at: new Date().toISOString(), err: null, err_at: null });
      if (error) throw new Fail(500, 'Couldn’t keep that picture. Try again.');
      return { ok: true };
    }
    case 'untimer': {
      await db.from('timers').delete().eq('id', Number(b.id)).eq('username', me.username); return { ok: true };
    }
    case 'unremind': {
      const { data } = await db.from('reminders').select('by').eq('id', Number(b.id)).maybeSingle();
      if (!data || (data.by !== me.username && me.role !== 'king')) throw new Fail(403, 'You can only remove your own reminders.');
      await db.from('reminders').delete().eq('id', Number(b.id)); return { ok: true };
    }
  }
  throw new Fail(400, 'Unknown request.');
}

// Scheduled pushes: pg_cron calls this every 5 minutes with the shared tick secret, and every minute with fast: true (members' timers only).
// ---------- Discord webhooks (Blue, 21 Dec) ----------
// "add big updates to the den and prsm discord server channels (daily at most) - channels are called blues hq updates.
//  also would it be possible to automate certain announcements on discord? and then whatever is automated will say so on the app too"
// Blue pastes each channel's webhook link into Blue's HQ (king only). Links stay in table hooks and never go back to any phone.
// 'ann' = an announcements channel: the reminder kinds she ticks are posted as they go out (with @everyone). 'news' = the news channel. 'upd' = "blues hq updates":
// new rows of doc (all, appnews) are posted together, once a day at most, from 03:00 UTC.
const HOOK_RE = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{5,25}\/[\w-]{20,100}$/;
const DTOP = ['events', 'duel', 'reset', 'rem', 'posts'];
type Hook = { srv: string; k: string; url: string; topics: string[]; last: number; err: string | null; posted_at: string | null };
let HOOKS: Hook[] | null = null, HOOKS_AT = 0, DC_ON = false, DC_UPD = false, DC_PLAN = false;
// Blue, 21 Dec: "dont send updates yet bc i havent fully launched it": nothing posts until she taps Start posting (app_kv dc_on).
// app_kv dc_upd = '1' lets only the "blues hq updates" channel post while the rest stays paused (her launch post, 21 Dec).
async function hooks(): Promise<Hook[]> {
  const pick = () => DC_ON ? HOOKS! : DC_UPD ? HOOKS!.filter(h => h.k === 'upd') : [];
  if (HOOKS && Date.now() - HOOKS_AT < 60e3) return pick();
  const [{ data }, { data: on }, { data: up }, { data: pl }] = await Promise.all([db.from('hooks').select('srv, k, url, topics, last, err, posted_at'), db.from('app_kv').select('v').eq('k', 'dc_on').maybeSingle(), db.from('app_kv').select('v').eq('k', 'dc_upd').maybeSingle(), db.from('app_kv').select('v').eq('k', 'dc_plan').maybeSingle()]);
  HOOKS = (data || []) as Hook[]; HOOKS_AT = Date.now(); DC_ON = !!on && on.v === '1'; DC_UPD = !!up && up.v === '1'; DC_PLAN = !!pl && pl.v === '1'; return pick();
}
// sched = the ɴᴏᴛɪᴄᴇꜱ forum (schedule picture in its event schedule thread), ev = ᴇᴠᴇɴᴛ・ᴜᴘᴅᴀᴛᴇꜱ (Undead Siege reinforcement asks). Blue, 23 Dec.
// eli = the ᴇʟɪxɪʀ ꜱᴄʀᴀᴍʙʟᴇ ᴛᴇᴀᴍ ᴘʟᴀɴ thread in ɴᴏᴛɪᴄᴇꜱ (same webhook as sched, its first topic is the thread). Blue, 24 Dec.
// evt = ᴇᴠᴇɴᴛ・ᴀɴɴᴏᴜɴᴄᴇᴍᴇɴᴛꜱ (event alerts, Elixir Scramble, caravan, Shadow Blight ending). Blue, 2 Jan 2027: "make a separate channel for event
// announcements, have the announcements channel be for important stuff".
// mail = ᴅᴀɪʟʏ・ᴍᴀɪʟ (the Daily Mail and End of Day posts), lead = ʟᴇᴀᴅᴇʀ・ᴛᴀꜱᴋꜱ (the day's job list). Blue, 31 Dec.
const HOOK_KS = ['ann', 'evt', 'mail', 'upd', 'lead', 'chat', 'sched', 'ev', 'eli'];
const hookDead = (h: Hook) => h.err === '401' || h.err === '404';
// the first of these channels that's set up and working, e.g. ['evt', 'ann'] = event announcements, or #announcements without one
const pickHook = (hs: Hook[], srv: string, want: string[]) => want.map(k => hs.find(x => x.srv === srv && x.k === k && !hookDead(x))).find(Boolean);
// Blue, 21 Dec: "for all announcements, @everyone on dc": posts in the 'ann' channel ping @everyone (tests, news and later app updates don't)
async function dpost(h: Hook, text: string, everyone = false, thread = '', users: string[] = []) {
  let err: string | null = null;
  try {
    // Blue, 23 Dec: "can you make the blues hq updates silent on both servers": 'upd' posts never ping (no @everyone, Discord's silent flag 4096)
    const quiet = h.k === 'upd', ping = everyone && !quiet;
    // a hook on a forum whose first topic is a thread id posts into that thread (e.g. app updates in ɴᴏᴛɪᴄᴇꜱ → ʜǫ ᴀᴘᴘ ᴜᴘᴅᴀᴛᴇꜱ, Blue 23 Dec)
    const tid = h.k !== 'ann' && /^\d{15,22}$/.test(String((h.topics || [])[0] || '')) ? String(h.topics[0]) : '';
    const send = (tn: string) => fetch(tid ? `${h.url}?thread_id=${tid}` : h.url, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'Blue’s HQ', avatar_url: SITE + 'art/plague-doctor.png', content: (ping ? '@everyone\n' : '') + text.slice(0, 1975), allowed_mentions: { parse: ping ? ['everyone'] : [], users: quiet ? [] : users.slice(0, 100) }, ...(quiet ? { flags: 4096 } : {}), ...(tn ? { thread_name: tn.slice(0, 100) } : {}) }) });
    // the news channel can be a forum (each post needs a thread name) or a plain channel (which refuses one)
    let r = await send(tid ? '' : thread);
    if (thread && r.status === 400) { await r.body?.cancel(); r = await send(''); }
    if (!r.ok) err = String(r.status);
    await r.body?.cancel();
  } catch { err = 'net'; }
  if (err !== h.err) { h.err = err; await db.from('hooks').update({ err }).eq('srv', h.srv).eq('k', h.k); }
  return !err;
}
// 🪎 Booty alert (Blue, 23 Dec): any member of that alliance, after "Send booty alert to main chat?" → Confirm. Posts "BOOTY ALERT 🪎" and
// Blue's picture to the alliance's main chat (hook 'chat'). One alert per alliance every 10 minutes, so a double tap can't spam the chat.
async function booty(me: Me, srv: string, b: Record<string, unknown>) {
  if (String(b.srv) !== srv || !me.srvs.includes(srv)) throw new Fail(403, 'That isn’t your alliance.');
  const h = (await hooks()).find(x => x.k === 'chat' && x.srv === srv && !hookDead(x));
  if (!h) throw new Fail(400, 'Main chat isn’t linked to Blue’s HQ yet. Ask a leader.');
  const key = 'booty_' + srv, { data: last } = await db.from('app_kv').select('v').eq('k', key).maybeSingle();
  const lt = last && last.v && typeof last.v === 'object' ? Date.parse(String((last.v as J).at || '')) : NaN;
  if (lt && Date.now() - lt < 10 * 60e3) throw new Fail(429, `A booty alert went out ${Math.max(1, Math.round((Date.now() - lt) / 60e3))} min ago. Try again in a few minutes.`);
  await db.from('app_kv').upsert({ k: key, v: { at: new Date().toISOString(), by: me.username }, updated_at: new Date().toISOString() });
  let ok = false;
  try {
    const r = await fetch(h.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Blue’s HQ', avatar_url: SITE + 'art/plague-doctor.png',
      content: 'BOOTY ALERT 🪎', embeds: [{ image: { url: SITE + 'art/booty.jpg' }, color: 0xe0b04a }], allowed_mentions: { parse: [] } }) });
    ok = r.ok; await r.body?.cancel();
  } catch { ok = false; }
  if (!ok) { await db.from('app_kv').delete().eq('k', key); throw new Fail(502, 'That didn’t send. Try again in a minute.'); }
  return { ok: true };
}
// Blue, 23 Dec: "the only thing that goes into event updates is if someone needs help reinforcing for undead siege (for now)": the first
// time a member taps 🆘 on an Undead Siege day, the alliance's ᴇᴠᴇɴᴛ・ᴜᴘᴅᴀᴛᴇꜱ channel (hook 'ev') gets one post, tagging them if their
// Discord is linked. Nothing else posts there.
async function reinfAsk(me: Me, srv: string) {
  const h = (await hooks()).find(x => x.k === 'ev' && x.srv === srv && !hookDead(x)); if (!h) return;
  const { data: dl } = await db.from('dc_links').select('discord_id').eq('srv', srv).eq('username', me.username).eq('status', 'ok').maybeSingle();
  const id = dl && /^\d{15,22}$/.test(String(dl.discord_id)) ? String(dl.discord_id) : '';
  const who = (me.name || me.username).replace(/[*_~`|<>@#]/g, '');
  await dpost(h, `🧟 **${who}**${id ? ` (<@${id}>)` : ''} meets the Sanctuary level but needs reinforcements for Undead Siege today. Please send a squad if you can 🩵`, false, '', id ? [id] : []);
}
// Blue, 23 Dec: "can u not have it say posts automatically": no footer under the posts
const dmsg = (title: string, body: string) => `${title.replace(/\*/g, '')}${body ? '\n' + body : ''}`;
async function dItem(it: Item) {
  const m = /^(ev|duel|reset|rem)-/.exec(it.key); if (!m || it.users || it.pick) return;
  const hs = await hooks();
  if (DC_PLAN && m[1] !== 'rem') return; // Blue's schedule posts (dc- items) replace the old event, duel and reset posts
  const t = m[1] === 'ev' ? 'events' : m[1];
  for (const h of hs.filter(h => h.k === 'ann' && (it.srvs || []).includes(h.srv) && (h.topics || []).includes(t) && !hookDead(h))) await dpost((t === 'events' && pickHook(hs, h.srv, ['evt'])) || h, dmsg(it.title, it.body), false);
}
// Blue, 21 Dec: "i created the news thread channel in prsm and den. everyone can see this": server news goes to the 'news' channel
// (its own thread, no @everyone) when that alliance has one; everything else, and news without a news channel, goes to announcements.
async function dPost(srvs: string[], title: string, body: string, kind = '', urgent = false) {
  const hs = await hooks();
  for (const s of srvs) {
    // Blue, 23 Dec: "i got rid of news altogether": server news posts in announcements like everything else
    for (const h of hs.filter(h => h.k === 'ann' && h.srv === s && (h.topics || []).includes('posts') && !hookDead(h))) await dpost(h, dmsg(title, body.slice(0, 1500)), urgent);
  }
}
// Blue, 23 Dec: "can u delete the old event pic and post the new one to these threads … when i make updates", then "in notices - i have
// event schedule. post the event scheduke with no other text there. update it when i change it by deleting the old one". The daily build
// remakes each alliance's schedule picture and writes art/schedule.json (a fingerprint of what the picture says). Once an hour the server
// looks; when an alliance's fingerprint changes it posts the new picture alone (no text) in the ᴇᴠᴇɴᴛ ꜱᴄʜᴇᴅᴜʟᴇ thread of its ɴᴏᴛɪᴄᴇꜱ forum
// through that forum's webhook (hook 'sched'), then deletes its old one. The thread is the hook's first topic, else SCHED_TH.
const SCHED_TH: Record<string, string> = { '376': '1585174291283058792', '402': '' };
async function schedSync(now: number) {
  const { data: kv } = await db.from('app_kv').select('v').eq('k', 'schedpost').maybeSingle();
  const st = (((kv || {}) as J).v || {}) as J;
  if (st.chk && now - st.chk < 55 * 60e3) return;
  st.chk = now;
  const save = () => db.from('app_kv').upsert({ k: 'schedpost', v: st, updated_at: new Date().toISOString() });
  const hs = (await hooks()).filter(h => h.k === 'sched' && !hookDead(h));
  if (!hs.length) { await save(); return; }
  const r = await fetch(SITE + 'art/schedule.json?t=' + now);
  if (!r.ok) { await save(); return; }
  const sig = await r.json() as Record<string, { sig: string; from: string }>;
  for (const srv of SRVS) {
    const h = hs.find(x => x.srv === srv), want = sig[srv], th = h ? String((h.topics || [])[0] || SCHED_TH[srv] || '') : '', cur = (st[srv] || {}) as J;
    if (!h || !/^\d{15,22}$/.test(th) || !want || !want.sig || (cur.sig === want.sig && cur.th === th) || (cur.bad === want.sig && now - (cur.at || 0) < 3 * 3600e3)) continue;
    const img = await fetch(SITE + `art/schedule-${srv}-full.jpg?v=${want.sig.slice(0, 12)}`);
    if (!img.ok) continue;
    const fd = new FormData(), fn = `event-schedule-${srv}.jpg`;
    fd.append('payload_json', JSON.stringify({ username: 'Blue’s HQ', avatar_url: SITE + 'art/plague-doctor.png', allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: fn }] }));
    fd.append('files[0]', new Blob([await img.arrayBuffer()], { type: 'image/jpeg' }), fn);
    const p = await fetch(`${h.url}?wait=true&thread_id=${th}`, { method: 'POST', body: fd });
    if (!p.ok) { const err = `${p.status} ${(await p.text()).slice(0, 160)}`; console.error('schedSync post', srv, err); st[srv] = { ...cur, err, at: now, ...(p.status >= 400 && p.status < 500 ? { bad: want.sig } : {}) }; continue; }
    const msg = (await p.json()).id;
    // only a picture this webhook posted can be deleted by it (the bot's older posts stay where they were)
    if (cur.msg && cur.via === 'hook' && cur.th) { const del = await fetch(`${h.url}/messages/${cur.msg}?thread_id=${cur.th}`, { method: 'DELETE' }); if (!del.ok && del.status !== 404) console.error('schedSync delete', srv, del.status); await del.body?.cancel(); }
    st[srv] = { sig: want.sig, from: want.from, msg, at: now, via: 'hook', th };
  }
  await save();
}
// Elixir team plan pictures (op elipic): each game's newest sheet goes to the team plan thread once it has sat unchanged for 5 minutes
// (a leader is often still moving people around); the old post comes down when the new one is up (Blue: "if it gets updated: delete the old one and repost").
const ELI_WAIT = 5 * 60e3;
async function eliPicSync(now: number) {
  const hs = (await hooks()).filter(h => h.k === 'eli' && !hookDead(h));
  if (!hs.length) return 0;
  const { data: rows } = await db.from('eli_pics').select('srv, gid, sig, at, posted_sig, msg, th, err_at').gte('day', sDay(now));
  let n = 0;
  // a game that's gone from the leaders' record (one team this week): its picture comes down too, and goes back up if the game comes back
  const { data: recs } = (rows || []).length ? await db.from('docs').select('srv, updated_at, games:v->eli->games').eq('k', 'lead').in('srv', [...new Set((rows || []).map(r => r.srv))]) : { data: [] };
  const goneG = (r: J) => { const d = ((recs || []) as J[]).find(x => x.srv === r.srv); return !!d && Array.isArray(d.games) && !d.games.some((g: J) => g && g.id === r.gid) ? d : null; };
  for (const r of rows || []) {
    const gd = goneG(r);
    if (gd) {
      const h = hs.find(x => x.srv === r.srv); if (!h || !r.msg || !r.th || now - Date.parse(gd.updated_at) < ELI_WAIT) continue;
      const del = await fetch(`${h.url}/messages/${r.msg}?thread_id=${r.th}`, { method: 'DELETE' }); await del.body?.cancel();
      if (!del.ok && del.status !== 404) { console.error('eliPicSync take down', r.srv, del.status); continue; }
      await db.from('eli_pics').update({ posted_sig: null, msg: null, th: null }).eq('srv', r.srv).eq('gid', r.gid); continue;
    }
    if (r.sig === r.posted_sig || now - Date.parse(r.at) < ELI_WAIT || (r.err_at && now - Date.parse(r.err_at) < 3 * 3600e3)) continue;
    const h = hs.find(x => x.srv === r.srv), th = h ? String((h.topics || [])[0] || '') : '';
    if (!h || !/^\d{15,22}$/.test(th)) continue;
    const { data: f } = await db.from('eli_pics').select('sig, img, kind, team, day, time').eq('srv', r.srv).eq('gid', r.gid).maybeSingle();
    if (!f) continue;
    const d = new Date(f.day + 'T12:00:00Z'), when = `${DNS[d.getUTCDay()]} ${d.getUTCDate()} ${MNS[d.getUTCMonth()]}${f.time ? ', ' + f.time + ' server time' : ''}`;
    const team = /^[A-Za-z0-9]{1,3}$/.test(f.team) ? 'Team ' + f.team : f.team || 'Team';
    const text = `🧪 Elixir Scramble ${team} plan\n${when}${r.msg ? '\n-# Updated plan, this one replaces the last' : ''}`;
    const ext = f.kind === 'image/png' ? 'png' : 'jpg', fn = `elixir-plan-${f.team || 'team'}-${f.day}.${ext}`.replace(/[^\w.-]/g, '');
    const fd = new FormData();
    fd.append('payload_json', JSON.stringify({ username: 'Blue’s HQ', avatar_url: SITE + 'art/plague-doctor.png', content: text, allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: fn }] }));
    fd.append('files[0]', new Blob([Uint8Array.from(atob(f.img), c => c.charCodeAt(0))], { type: f.kind }), fn);
    const p = await fetch(`${h.url}?wait=true&thread_id=${th}`, { method: 'POST', body: fd });
    if (!p.ok) { const err = `${p.status} ${(await p.text()).slice(0, 160)}`; console.error('eliPicSync post', r.srv, err); await db.from('eli_pics').update({ err, ...(p.status >= 400 && p.status < 500 ? { err_at: new Date(now).toISOString() } : {}) }).eq('srv', r.srv).eq('gid', r.gid); continue; }
    const msg = String((await p.json()).id || '');
    if (r.msg && r.th) { const del = await fetch(`${h.url}/messages/${r.msg}?thread_id=${r.th}`, { method: 'DELETE' }); if (!del.ok && del.status !== 404) console.error('eliPicSync delete', r.srv, del.status); await del.body?.cancel(); }
    await db.from('eli_pics').update({ posted_sig: f.sig, msg, th, err: null, err_at: null }).eq('srv', r.srv).eq('gid', r.gid);
    n++;
  }
  return n;
}
async function dUpdates(now: number) {
  // later updates wait for 03:00 UTC; the very first post (the launch) goes as soon as posting is allowed
  const early = new Date(now).getUTCHours() < 3;
  const hs = (await hooks()).filter(h => h.k === 'upd' && !hookDead(h) && (!early || !h.last) && (!h.posted_at || now - Date.parse(h.posted_at) > 20 * 3600e3));
  if (!hs.length) return;
  const { data } = await db.from('docs').select('v').eq('srv', 'all').eq('k', 'appnews').maybeSingle();
  const v = (((data || {}) as J).v || {}) as J, rows = (v.rows || []) as { at: number; t: string }[];
  for (const h of hs) {
    // as many new lines as fit one Discord message (2,000 characters), newest kept (Blue, 24 Dec: "all hq app updates shold go here")
    const fresh = rows.filter(r => r && r.at > (h.last || 0) && r.t).sort((a, b) => a.at - b.at).slice(-20);
    while (fresh.length > 1 && fresh.reduce((n, r) => n + String(r.t).length + 3, 120) > 1900) fresh.shift();
    // Blue, 21 Dec: "i want my first post in blue’s hq updates ... to big a big announcement with features and everything": doc appnews 'launch'
    const launch = !h.last && typeof v.launch === 'string' ? v.launch.trim() : '';
    if (!fresh.length && !launch) continue;
    const text = launch ? launch : `🆕 What’s new in Blue’s HQ\n${fresh.map(r => '• ' + String(r.t).replace(/(?<![.…])\.\s*$/, '')).join('\n')}\n-# Open Blue’s HQ 🩵 <${SITE}>`;
    if (await dpost(h, text)) { // silent, the launch post too (Blue, 23 Dec)
      const last = fresh.length ? Math.max(...fresh.map(r => r.at)) : now, at = new Date(now).toISOString();
      await db.from('hooks').update({ last, posted_at: at }).eq('srv', h.srv).eq('k', h.k); h.last = last; h.posted_at = at;
    }
  }
}
async function autoOut(srvs: string[]) {
  const o: Record<string, string[]> = {};
  for (const h of await hooks()) if (h.k === 'ann' && srvs.includes(h.srv) && !hookDead(h) && (h.topics || []).length) o[h.srv] = h.topics;
  return o;
}
async function hookOp(me: Me, b: J) {
  if (me.role !== 'king') throw new Fail(403, 'Only Blue can set up Discord.');
  const a = String(b.a || 'get');
  if (a === 'get') {
    const [{ data }, { data: on }, { data: up }] = await Promise.all([db.from('hooks').select('srv, k, topics, err, posted_at, updated_at'), db.from('app_kv').select('v').eq('k', 'dc_on').maybeSingle(), db.from('app_kv').select('v').eq('k', 'dc_upd').maybeSingle()]);
    const { data: pl } = await db.from('app_kv').select('v').eq('k', 'dc_plan').maybeSingle();
    return { rows: data || [], topics: DTOP, live: !!on && on.v === '1', upd: !!up && up.v === '1', plan: !!pl && pl.v === '1' };
  }
  if (a === 'plan') { // Blue's 21 Dec schedule posts: she turns them on after seeing 👀 Preview
    const { error } = await db.from('app_kv').upsert({ k: 'dc_plan', v: b.on ? '1' : '0' });
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    HOOKS = null; return { ok: true, plan: !!b.on };
  }
  if (a === 'live') {
    const { error } = await db.from('app_kv').upsert({ k: 'dc_on', v: b.on ? '1' : '0' });
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    HOOKS = null; return { ok: true, live: !!b.on };
  }
  const srv = String(b.srv || ''), k = String(b.k || '');
  if (!SRVS.includes(srv) || !HOOK_KS.includes(k)) throw new Fail(400, 'Pick an alliance and a channel.');
  HOOKS = null;
  const { data: cur } = await db.from('hooks').select('srv, k, url, topics, last, err, posted_at').eq('srv', srv).eq('k', k).maybeSingle();
  if (a === 'set') {
    const url = String(b.url || '').trim(), topics = (Array.isArray(b.topics) ? b.topics as unknown[] : []).map(String).filter((t: string) => DTOP.includes(t));
    if (url && !HOOK_RE.test(url)) throw new Fail(400, 'That isn’t a Discord webhook link. In Discord: Edit Channel → Integrations → Webhooks → Copy Webhook URL.');
    if (!url && !cur) throw new Fail(400, 'Paste the webhook link first.');
    const row: J = { srv, k, updated_at: new Date().toISOString() };
    if (k === 'ann') row.topics = topics;
    if (url) { row.url = url; row.err = null; }
    // a new "updates" link starts from now, so it doesn't post the whole history
    if (url && k === 'upd' && !cur) row.last = 0; // the first post after launch carries the latest updates (up to 12)
    const { error } = cur ? await db.from('hooks').update(row).eq('srv', srv).eq('k', k) : await db.from('hooks').insert(row);
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    return { ok: true };
  }
  if (!cur) throw new Fail(404, 'That channel isn’t set up yet.');
  if (a === 'del') { await db.from('hooks').delete().eq('srv', srv).eq('k', k); return { ok: true }; }
  if (a === 'test') {
    if (k === 'sched') { let ok = false; try { const r = await fetch((cur as Hook).url); ok = r.ok; await r.body?.cancel(); } catch { ok = false; } return { ok, err: ok ? null : 'link' }; }
    if (k === 'ev') { const ok = await dpost(cur as Hook, '✅ Blue’s HQ is connected to this channel. When someone meets the Sanctuary level but needs reinforcements for Undead Siege, it posts here 🧟'); return { ok, err: ok ? null : (cur as Hook).err }; }
    const ok = await dpost(cur as Hook, `✅ Blue’s HQ is connected to this channel. ${k === 'ann' ? 'The reminders Blue picked will post here by themselves.' : k === 'news' ? 'Server news Blue OKs will post here.' : k === 'evt' ? 'Event alerts, Elixir Scramble and caravan posts will post here.' : k === 'mail' ? 'The Daily Mail at reset and the End of Day post at 17:00 will post here.' : k === 'lead' ? 'Each day’s leader jobs will post here at reset.' : k === 'chat' ? 'A few reminders Blue asked for in the alliance chat will post here.' : 'Big app updates will post here, once a day at most.'}\n-# 🤖 Blue’s HQ · <${SITE}>`, false, k === 'news' ? '✅ Blue’s HQ test' : '');
    return { ok, err: ok ? null : (cur as Hook).err };
  }
  throw new Fail(400, 'Unknown action.');
}


// ---------- Blue's posting schedule (21 Dec, alliance-app/posting-schedule.md): the daily build plans each day's Discord posts ----------
// (dc- items in the sealed schedule, made by src/p10.js planDay). They only go out once Blue turns them on (app_kv dc_plan) as well as
// posting (dc_on). Bits the build can't know are {{placeholders}}, filled in here from the leaders' records when the post goes out.
const ANSI = [34, 36, 32, 35, 33, 31]; // Discord ansi colours: blue, cyan, green, pink, yellow, red (no bold, no backgrounds)
const colOf = (u: string) => { let h = 0; for (const c of u) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ANSI[h % ANSI.length]; };
const monOf = (k: string) => addD(k, -((new Date(k + 'T00:00:00Z').getUTCDay() + 6) % 7));
type DcCtx = { week: J; glinks: J; gth: Record<string, string>; lead: J; roles: J; away: J[]; names: Record<string, string>; dcid: Map<string, string>; uidUser: Map<string, string>; ev: Map<string, J> };
// Blue, 28 Dec: "if it’s on the app it should be on the discord": each Blue's Clues guide's own post in the alliance's guides forum
// (app_kv guidepost done, written by the guide poster), so posts link that instead of the picture on the site. Public posts only.
const GUILD: Record<string, string> = { '376': '1555190923678187582', '402': '1558865238336737450' };
async function gThreads(srv: string) {
  const { data } = await db.from('app_kv').select('done:v->done').eq('k', 'guidepost').maybeSingle();
  const out: Record<string, string> = {};
  for (const [id, r] of Object.entries(((data as J | null)?.done || {}) as Record<string, J>)) { const th = r && !r.lead && r[srv] && r[srv].th; if (th && GUILD[srv]) out[id] = `https://discord.com/channels/${GUILD[srv]}/${th}`; }
  return out;
}
async function dcCtx(srv: string): Promise<DcCtx> {
  const [{ data: ds }, { data: links }, { data: ms }, { data: evr }, gth] = await Promise.all([
    db.from('docs').select('k, v').eq('srv', srv).in('k', ['week', 'glinks', 'lead', 'roles', 'away']),
    db.from('dc_links').select('discord_id, username').eq('srv', srv).eq('status', 'ok'),
    db.from('members').select('username, name, uids').eq('active', true),
    db.from('ev_res').select('key, lvl, might, note, sanc').eq('srv', srv).gte('at', new Date(Date.now() - 9 * 864e5).toISOString()),
    gThreads(srv).catch(() => ({} as Record<string, string>)),
  ]);
  const D: Record<string, J> = {}; for (const d of ds || []) D[d.k] = d.v || {};
  const names: Record<string, string> = {}, uidUser = new Map<string, string>();
  for (const m of ms || []) { names[m.username] = m.name; const u = (m.uids || {})[srv]; if (u) uidUser.set(String(u), m.username); }
  return { week: D.week || {}, glinks: D.glinks || {}, gth, lead: D.lead || {}, roles: D.roles || {}, away: ((D.away || {}).rows || []) as J[], names, dcid: new Map((links || []).map(l => [l.username, l.discord_id])), uidUser, ev: new Map((evr || []).map(r => [r.key, r])) };
}
const playerUser = (C: DcCtx, id: string) => { const p = ((C.lead.players || []) as J[]).find(x => x.id === id); return p && p.uid && !p.gone ? C.uidUser.get(String(p.uid)) : undefined; };
// Sunday's blight event (Blue, 27 Dec), picked in 🗓️ This week and kept as sblight on the week that Sunday starts. Same texts as SBL in src/p10.js.
const SBL: Record<string, [string, string]> = { wander: ['Wandering Phantom', 'Wandering Blights are all over the map, so join every rally you can. Joining is free and you get rewards for up to 20 rallies'], shadow: ['Shadow Blight', '3 blights show up, at 00:00, 06:00 and 12:00 server time. Hit each one 3 times before it’s defeated to push us up the leaderboard'], '': ['Blight event (Shadow Blight or Wandering Phantom)', 'If it’s the one where 3 blights show up, hit each one 3 times before it’s defeated to push us up the leaderboard'] };
function dcFill(text: string, srv: string, k: string, C: DcCtx, tags: string[]) {
  const W = (C.week.w || {})[monOf(k)] || {}, day = ((C.lead.car || {}).days || {})[k] || {}, pl = (C.lead.players || []) as J[];
  const coach = day.c ? (pl.find(p => p.id === day.c) || {}).name || '' : '', cu = day.c ? playerUser(C, day.c) : undefined, cid = cu ? C.dcid.get(cu) : undefined;
  if (cid) tags.push(cid);
  const x = C.ev.get('siege-' + k) as J | undefined, SM: Record<number, string> = { 1: '2.4M', 3: '4.9M', 10: '24.5M' };
  const um = x ? (x.might || SM[x.lvl] || '') : '';
  const undead = x && (x.lvl || um || x.sanc) ? ` (${[x.lvl ? 'Lv ' + x.lvl : '', um ? um + ' might' : '', x.sanc ? `Sanctuary Lv ${x.sanc}+` : ''].filter(Boolean).join(' · ')})` : '';
  const eli = Array.isArray(W.eli) && W.eli.length ? (W.eli as string[]).map(t => t + ':00').join(' and ') : '';
  const N = (C.week.w || {})[addD(monOf(k), 7)] || {}; // next week (Blue, 27 Dec: Sunday posts name next week's KvK opponent)
  const SB = SBL[String(N.sblight || '')] || SBL[''];
  const V: Record<string, string> = { coach, coachtag: cid ? `<@${cid}>` : coach || '', ado: W.ado || '', kvs: W.kvs || '', nkvs: N.nokvk ? '' : N.kvs || '', adp: W.adp && W.ado ? '1' : '', kvp: W.kvp && W.kvs && !W.nokvk ? '1' : '', nkvp: N.kvp && N.kvs && !N.nokvk ? '1' : '', sbl: SB[0], sbltip: SB[1], royal: W.royal || '', kside: W.side === 'att' ? 'attacking' : W.side === 'def' ? 'defending' : '', eli, elit: eli.split(' and ').filter(Boolean).map(t => `**${t}**`).join(' and '), undead }; // Blue, 28 Dec: "just bold the letters"
  const now = new Date().toISOString(), polls = ((C.week.polls || []) as J[]).filter(p => p && p.t && (!p.until || p.until > now));
  const hmI = (iso: string) => { const d = new Date(Date.parse(iso) - 2 * 3600e3); return `${DNS[d.getUTCDay()]} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  const seen = new Set<string>(); // each guide's tag once a post (Blue's template, 23 Dec)
  return text.split('\n').map(l => {
    // Blue, 28 Dec: "if i haven’t put the AD or kvk opponent in, don’t add it": {{?ado}}…{{:}}…{{/}} keeps the first part once it's filled in, else the second (or nothing)
    l = l.replace(/\{\{\?(\w+)\}\}([\s\S]*?)(?:\{\{:\}\}([\s\S]*?))?\{\{\/\}\}/g, (_m, n: string, a: string, b?: string) => V[n] ? a : b || '');
    if (l.includes('{{kw}}')) { if (W.nokvk) return null; l = l.replace(/\{\{kw\}\}/g, ''); }
    if (l.includes('{{ooc}}')) { if (!W.nokvk) return null; l = l.replace(/\{\{ooc\}\}/g, ''); } // Origin of the Curse lines: only in weeks with no KvK
    if (l.includes('{{kside}}') && !V.kside) return null; // Blue, 22 Dec: Saturday's reset post says if we're attacking or defending, once a leader has picked it
    if (l.includes('{{nkvs}}') && !V.nkvs) return null; // next week's KvK opponent: left out until a leader fills it in
    if (l.includes('{{royal}} is taking') && !V.royal) l = l.replace(/\{\{royal\}\} is taking the Royal City\.?/, 'Leaders will confirm which alliance is taking the Royal City'); // not picked yet
    if (l === '{{polls}}') return polls.map(p => `🗳️ Poll: ${p.t}${p.until ? ` (vote by ${hmI(p.until)})` : ''}`).join('\n') || null;
    const g = /^\{\{G:(\w+):([^:}]*):([\w-]*)\}\}$/.exec(l);
    if (g) { const u = C.glinks[g[1]] || (g[3] ? C.gth[g[3]] || `${SITE}guides/${g[3]}.webp` : ''); if (!u || seen.has(g[1])) return null; seen.add(g[1]); return gLine(g[2], u); }
    l = l.replace(/\{\{T:(\w+):([^:}]*):([\w-]*)\}\}/g, (_m, key: string, name: string, app: string) => { const u = C.glinks[key] || (app ? C.gth[app] || `${SITE}guides/${app}.webp` : ''); if (!u) return name; seen.add(key); return gLine(name, u); });
    return l.replace(/\{\{(\w+)\}\}/g, (_m, n) => V[n] || (n === 'undead' ? '' : '…'));
  }).filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
// Blue, 22 Dec: "the links are too long. can't u tag the guides like #": a Discord channel or forum-post link becomes a #tag, anything else a short masked link
// Blue, 23 Dec (her template): the tag on its own, no 📘, and inside the line where the post names the event
const gLine = (name: string, u: string) => { const m = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/\d+\/(\d+)\/?$/.exec(u); return m ? `<#${m[1]}>` : `[${name}](<${u}>)`; };
const DNS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MNS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ROLE_NM: Record<string, string> = { leader: 'Leader', goddess: 'Goddess', godofwar: 'God of War', shapeshifter: 'Shapeshifter', manager: 'Manager', progresstracker: 'Progress Tracker', diplomat: 'Diplomat', guide: 'Guide', recruiter: 'Recruiter' };
// Blue: "a discord automatic msg with these tasks sent to leadership chat with names attached to the end of tasks. In a colour consistent with that leader."
async function leadPost(it: Item, C: DcCtx) {
  const dc = it.dc!, k = dc.k, srv = dc.srv, W = (C.week.w || {})[monOf(k)] || {}, who = (C.roles.who || {}) as Record<string, string[]>, tr = (C.roles.taskRole || {}) as Record<string, string>;
  const nm = (u: string) => u === 'blue' ? 'Blue' : ((C.roles.names || {})[u] || C.names[u] || u);
  const away = (u: string) => C.away.some(r => r.u === u && r.from <= k && r.to >= k);
  const { data: done } = await db.from('duty').select('day, task').eq('srv', srv).eq('state', 'done').gte('day', addD(k, -2)).lte('day', k);
  const isDone = (day: string, id: string) => (done || []).some(r => r.day === day && r.task === id);
  const line = (t: J[], from = '') => {
    const role = tr[t[1]] || t[2], own = role === 'leader' ? ['blue'] : (who[role] || []), here = own.filter(u => !away(u));
    let names = here, note = '';
    if (own.length && !here.length) { const cov = (who.shapeshifter || []).find(u => !away(u)) || 'blue'; names = [cov]; note = ' (passed on due to leave)'; }
    const tag = names.length ? names.map(u => `\u001b[0;${colOf(u)}m${nm(u)}\u001b[0m`).join(', ') : `\u001b[0;37m${ROLE_NM[role] || role}\u001b[0m`;
    return `• ${t[3]}${from ? ` (from ${from})` : ''} ─ ${tag}${note}`;
  };
  const keep = (t: J[]) => (!((t[5] || []) as string[]).includes('kw') || !W.nokvk) && (!((t[5] || []) as string[]).includes('ooc') || !!W.nokvk);
  const tasks = (dc.tasks || []).filter(keep), carry = (dc.carry || []).filter((c: J) => keep(c.t) && !isDone(c.day, c.t[1]));
  const sec = (slot: string, h: string) => { const l = tasks.filter((t: J[]) => t[0] === slot).map((t: J[]) => line(t)).concat(carry.filter((c: J) => c.t[0] === slot).map((c: J) => line(c.t, DNS[new Date(c.day + 'T00:00:00Z').getUTCDay()]))); return l.length ? [h, ...l] : []; };
  const d = new Date(k + 'T00:00:00Z');
  const body = [...sec('reset', '🌅 RESET'), '', ...sec('eod', '🌇 17:00')].join('\n').trim();
  return `📋 Leader jobs · ${ALN[srv] || srv} · ${DNS[d.getUTCDay()]} ${d.getUTCDate()} ${MNS[d.getUTCMonth()]}\n\`\`\`ansi\n${body.slice(0, 1700)}\n\`\`\`\n-# Tick them off in Blue’s HQ → Leaders → ✅ Today. The ready-made posts are only there to make it easier, so use your own words whenever you like 🩵 <${SITE}>`;
}
// event alerts that moved or were dropped in Blue's or the Goddess's schedule changes, and ones they added
async function dcFix(list: Item[]) {
  const { data } = await db.from('docs').select('srv, v').eq('k', 'sched');
  const hmS = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  const ch = new Map<string, J>(), out: Item[] = [];
  for (const d of data || []) for (const c of ((d.v || {}).ch || []) as J[]) {
    if (!c || !/^\d{4}-\d\d-\d\d$/.test(c.k) || !c.n) continue;
    if (c.op === 'add' && typeof c.h === 'number' && /Cheese|Crystal|Royal|Hunt/.test(c.n)) for (const m of [60, 10])
      out.push({ key: `dc-${d.srv}-${c.k}-ev${m}-${c.n}-${c.h}`, at: atS(c.k, c.h) - m * 60e3, topic: '', srvs: [d.srv], title: `${c.e || '📌'} ${c.n} in ${m === 60 ? '1 hour' : '10 minutes'}`, body: '', dc: { ch: 'evt', b: [`Starts at ${hmS(c.h)} server time.`], ping: true, k: c.k, srv: d.srv, ev: { n: c.n, h: c.h, m } } }); // @everyone like the planned event alerts (Blue, 25 Dec)
    else if (c.op === 'move' || c.op === 'off') ch.set(`${d.srv}|${c.k}|${c.n}|${typeof c.from === 'number' ? c.from : ''}`, c);
  }
  for (const it of list) {
    const e = it.dc && it.dc.ev; if (!e) { out.push(it); continue; }
    const c = ch.get(`${it.dc!.srv}|${it.dc!.k}|${e.n}|${e.h}`) || ch.get(`${it.dc!.srv}|${it.dc!.k}|${e.n}|`);
    if (!c) { out.push(it); continue; }
    if (c.op === 'off') continue;
    out.push({ ...it, key: it.key + '@' + c.h, at: atS(it.dc!.k, c.h) - e.m * 60e3, dc: { ...it.dc!, b: [`Starts at ${hmS(c.h)} server time (moved).`] } });
  }
  return out;
}
// Elixir games: 1 hour and 10 minutes before each locked time, tagging that team's players who linked Discord
function eliAlerts(srv: string, k: string, C: DcCtx): Item[] {
  if (new Date(k + 'T00:00:00Z').getUTCDay() !== 5) return [];
  const W = (C.week.w || {})[monOf(k)] || {}, times = (Array.isArray(W.eli) ? W.eli : []) as string[], out: Item[] = [];
  times.slice().sort().forEach((t, i) => {
    const h = Number(t), g = (((C.lead.eli || {}).games || []) as J[]).find(x => x.date === k && String(x.time || '').startsWith(t)), ids = new Set<string>();
    if (g) for (const id of [...(g.su || []).map((x: J) => x.id), ...Object.values(g.pos || {}).flat()] as string[]) if (id) ids.add(id);
    const tags = [...ids].map(id => playerUser(C, id)).map(u => u && C.dcid.get(u)).filter(Boolean) as string[];
    const team = times.length < 2 ? '' : ` Team ${g && /^[A-Z]$/.test(String(g.team || '')) ? g.team : i ? 'B' : 'A'}`; // leaders choose which team gets which time, or only one team (31 Dec)
    for (const m of [60, 10]) out.push({ key: `dc-${srv}-${k}-eli${m}-${t}`, at: atS(k, h) - m * 60e3, topic: '', srvs: [srv], title: `🧪 Elixir Scramble${team} in ${m === 60 ? '1 hour' : '10 minutes'}`, body: '',
      dc: { ch: 'evt', b: [`Starts at ${t}:00 server time. ${m === 60 ? 'Read your team plan and check your spot in Blue’s HQ.' : 'See you there.'}`, ...(tags.length ? [tags.map(x => `<@${x}>`).join(' ')] : []), ...(m === 60 ? ['{{G:elixirplan:Elixir team plan:}}'] : [])], k, srv } });
  });
  return out;
}
const EVT_KEY = /^dc-\d+-\d{4}-\d\d-\d\d-(ev\d+-|eli|coach$|car$|sblcollect$)/;
async function dcSend(items: Item[]) {
  const hs = await hooks(); if (!DC_ON || !DC_PLAN || !items.length) return 0;
  const ctxs = new Map<string, DcCtx>(); let n = 0;
  for (const it of items) {
    const dc = it.dc; if (!dc) continue;
    const C = ctxs.get(dc.srv) || await dcCtx(dc.srv); ctxs.set(dc.srv, C);
    const W = (C.week.w || {})[monOf(dc.k)] || {};
    if ((dc.need || []).includes('kw') && W.nokvk) continue;
    if ((dc.need || []).includes('ooc') && !W.nokvk) continue;
    if ((dc.need || []).includes('shadow') && (((C.week.w || {})[addD(monOf(dc.k), 7)] || {}).sblight !== 'shadow')) continue; // Sunday's Shadow Blight only
    if ((dc.need || []).some(n => n.startsWith('g:') && !/^https:\/\//.test(String(C.glinks[n.slice(2)] || '')))) continue; // e.g. the raid day post: only where the alliance has that guide
    if ((dc.need || []).includes('coach')) { const day = ((C.lead.car || {}).days || {})[dc.k]; if (!day || !day.c) continue; }
    // posts sealed before 31 Dec still say 'ann' for the Daily Mail and End of Day: they go to daily mail too. Same for event posts sealed before 2 Jan
    const want = dc.ch === 'lead' ? ['lead'] : dc.ch === 'chat' ? ['chat', 'ann'] : dc.ch === 'mail' || /-(reset|eod)$/.test(it.key) ? ['mail', 'ann'] : dc.ch === 'evt' || EVT_KEY.test(it.key) ? ['evt', 'ann'] : ['ann'];
    const h = pickHook(hs, dc.srv, want); if (!h) continue;
    const { error } = await db.from('push_log').insert({ key: it.key }); if (error) continue; // already sent
    const tags: string[] = [];
    const text = dc.ch === 'lead' ? await leadPost(it, C) : `${it.title}\n${dcFill(dc.b.join('\n'), dc.srv, dc.k, C, tags)}`;
    for (const m of text.matchAll(/<@(\d{5,25})>/g)) tags.push(m[1]);
    if (await dpost(h, text, !!dc.ping, '', [...new Set(tags)])) n++;
    await db.from('push_log').update({ n: 1 }).eq('key', it.key);
  }
  return n;
}
async function tick(b: Record<string, unknown>) {
  const { data } = await db.from('app_kv').select('v').eq('k', 'tick_secret').maybeSingle();
  if (!data || typeof b.secret !== 'string' || !sameStr(b.secret, String(data.v))) throw new Fail(403, 'no');
  const now = Date.now(), from = now - 15 * 60e3;
  const items: Item[] = [];
  const { data: ts } = await db.from('timers').select('id, username, label, ends_at, ping_at, silent').lte('ping_at', new Date(now).toISOString()).gt('ping_at', new Date(from).toISOString());
  for (const t of ts || []) {
    const left = Date.parse(t.ends_at) - Date.parse(t.ping_at);
    // Blue, 23 Dec: "the first thing the timers say is SERVER NUMBER: HELP/CLAIM": new timer names start "402: ", so no ⏱️ in front of those
    items.push({ key: 'tmr-' + t.id, at: Date.parse(t.ping_at), topic: '', users: [t.username], title: /^\d{3}: /.test(t.label) ? t.label : '⏱️ ' + t.label, body: left >= 60e3 ? `${Math.round(left / 6e4)} minutes to go.` : 'Time’s up!', url: SITE + '#today', silent: t.silent === true });
  }
  // Blue, 27 Dec: "i wanna get the timer 1 or 2 mins before. not just the ping": a timer whose ping comes early (Elixir/event 10 or 5 min, SB,
  // shields, Other) goes off again 2 minutes before it ends. Covert Ops already ping at 2 min, and 'when it ends' pings are the end itself.
  const LAST = 2 * 6e4;
  const { data: ts2 } = await db.from('timers').select('id, username, label, ends_at, ping_at, silent, created_at').not('ping_at', 'is', null).gt('ends_at', new Date(from + LAST).toISOString()).lte('ends_at', new Date(now + LAST).toISOString());
  for (const t of ts2 || []) {
    const e = Date.parse(t.ends_at), at2 = e - LAST;
    if (e - Date.parse(t.ping_at) <= LAST + 60e3 || Date.parse(t.created_at) > at2) continue;
    items.push({ key: 'tmr2-' + t.id, at: at2, topic: '', users: [t.username], title: /^\d{3}: /.test(t.label) ? t.label : '⏱️ ' + t.label, body: '2 minutes to go.', url: SITE + '#today', silent: t.silent === true });
  }
  if (b.fast) return { sent: await sendItems(items), due: items.length };
  const all = await siteSched(), dcs = all.filter(i => i.key.startsWith('dc-'));
  items.push(...(await schedFix(all.filter(i => !i.key.startsWith('dc-')))).filter(i => i.at <= now && i.at > from && !/^(car|eli)-/.test(i.key)));
  try {
    await hooks();
    if (DC_ON && DC_PLAN) {
      const k = sDay(now), extra: Item[] = [];
      if (new Date(k + 'T00:00:00Z').getUTCDay() === 5) for (const s of SRVS) extra.push(...eliAlerts(s, k, await dcCtx(s)));
      await dcSend((await dcFix(dcs)).concat(extra).filter(i => i.at <= now && i.at > from).sort((x, y) => x.at - y.at));
    }
  } catch (e) { console.error('dcSend', e); }
  try { items.push(...await leadPushes(now, from)); } catch (e) { console.error('leadPushes', e); }
  try { items.push(...await blightPushes(now, from)); } catch (e) { console.error('blightPushes', e); }
  try { items.push(...ddPushes(now, from)); } catch (e) { console.error('ddPushes', e); }
  const { data: rs } = await db.from('reminders').select('*').lte('at', new Date(now).toISOString()).gt('at', new Date(from).toISOString());
  for (const r of rs || []) items.push({ key: 'rem-' + r.id, at: Date.parse(r.at), topic: r.topic, srvs: [r.srv], title: r.title, body: r.body || '' });
  const sent = await sendItems(items);
  try { await dUpdates(now); } catch (e) { console.error('dUpdates', e); }
  try { if (DC_ON) await schedSync(now); } catch (e) { console.error('schedSync', e); }
  try { if (DC_ON) await eliPicSync(now); } catch (e) { console.error('eliPicSync', e); }
  if (new Date(now).getUTCMinutes() < 5) { // tidy up once an hour
    await db.from('login_attempts').delete().lt('at', new Date(now - 864e5).toISOString());
    await db.from('push_log').delete().lt('sent_at', new Date(now - 30 * 864e5).toISOString());
    await db.from('sessions').delete().lt('last_seen', new Date(now - 120 * 864e5).toISOString());
    await db.from('reminders').delete().lt('at', new Date(now - 2 * 864e5).toISOString());
    await db.from('timers').delete().lt('ends_at', new Date(now - 2 * 864e5).toISOString());
    await db.from('doc_log').delete().eq('k', 'lead').lt('at', new Date(now - 21 * 864e5).toISOString());
    await db.from('hq_log').delete().lt('at', new Date(now - 21 * 864e5).toISOString());
  }
  return { sent, due: items.length };
}
// Blue, 24 Dec: "for me personally, can u make it so i dont get the same notifications twice for my servers. maybe ppl who have two
// servers have a joint notifications option". When DEN and PRSM each send the same thing within 5 minutes (same kind, same title once the
// server or alliance tag is taken off: an event both alliances run, a timer set on both accounts), someone who'd get both gets one,
// naming both ("376 + 402: …", "DEN and PRSM: …"). On by default; 'split' in their topics (Me → Notifications) keeps them apart.
const TAG_NUM = /^(\d{3}): /, TAG_DOT = /\s·\s(DEN|PRSM) S(\d{3})$/, TAG_BODY = /^(DEN|PRSM): /;
const bareTitle = (t: string) => t.replace(TAG_NUM, '').replace(TAG_DOT, '').trim();
function srvOfItem(it: Item) {
  if (it.srvs && it.srvs.length === 1) return it.srvs[0];
  const m = TAG_NUM.exec(it.title) || TAG_DOT.exec(it.title);
  return m ? m[m.length - 1] : '';
}
const sigOf = (it: Item) => [it.key.replace(/-(376|402)(?=-|$)/g, '-S').replace(/^(tmr|rem)-.*$/, '$1'), it.topic || '', bareTitle(it.title)].join('|');
function mergeMsg(its: Item[]): Msg {
  const srvs = [...new Set(its.map(srvOfItem).filter(Boolean))].sort(), als = srvs.map(s => ALN[s] || s), t0 = its[0].title;
  const title = TAG_NUM.test(t0) ? `${srvs.join(' + ')}: ${bareTitle(t0)}` : TAG_DOT.test(t0) ? `${bareTitle(t0)} · ${als.join(' + ')}` : bareTitle(t0);
  const bs = its.map(i => i.body || ''), b0 = bs[0].replace(TAG_BODY, '');
  const body = bs.every(b => b.replace(TAG_BODY, '') === b0) ? (bs.some(b => TAG_BODY.test(b)) ? `${als.join(' and ')}: ${b0}` : bs[0]) : [...new Set(bs)].join('\n');
  return { title, body, url: its[0].url, tag: 'j-' + its.map(i => i.key).join('+').slice(0, 100), ...(its.every(i => i.silent) ? { silent: true } : {}) };
}
async function sendItems(items: Item[]) {
  let sent = 0;
  const due: { it: Item; users?: string[] }[] = [];
  for (const it of items) {
    const { error } = await db.from('push_log').insert({ key: it.key });
    if (error) continue; // already sent
    let users = it.users;
    if (it.pick) {
      const { data: pk } = await db.from('picks').select('username, choice').eq('srv', it.pick.srv).eq('event', it.pick.event).eq('week', it.pick.week);
      users = (pk || []).filter(p => it.pick!.choices.includes(p.choice)).map(p => p.username);
    }
    due.push({ it, users });
  }
  // the same thing from both alliances, due within 5 minutes of each other
  const groups = new Map<string, typeof due>();
  for (const d of due) { const g = sigOf(d.it); if (!groups.has(g)) groups.set(g, []); groups.get(g)!.push(d); }
  for (const list of groups.values()) {
    list.sort((a, b) => a.it.at - b.it.at);
    const clusters: (typeof due)[] = [];
    for (const d of list) { const c = clusters[clusters.length - 1]; if (c && d.it.at - c[0].it.at <= 5 * 60e3) c.push(d); else clusters.push([d]); }
    for (const cl of clusters) {
      let skip: Set<string> | undefined, joint = 0;
      if (cl.length > 1 && new Set(cl.map(d => srvOfItem(d.it))).size > 1) {
        const seen = new Map<string, { s: Sub; n: number }>();
        for (const d of cl) for (const s of await subsFor({ topic: d.it.topic, srvs: d.it.srvs, users: d.users })) { const x = seen.get(s.endpoint); if (x) x.n++; else seen.set(s.endpoint, { s, n: 1 }); }
        const both = [...seen.values()].filter(x => x.n > 1 && !(x.s.topics || []).includes('split')).map(x => x.s);
        if (both.length) { joint = await sendTo(both, mergeMsg(cl.map(d => d.it))); skip = new Set(both.map(s => s.endpoint)); sent += joint; }
      }
      for (const [i, d] of cl.entries()) {
        const it = d.it, n = await push({ topic: it.topic, srvs: it.srvs, users: d.users }, { title: it.title, body: it.body, url: it.url, tag: it.key, ...(it.silent ? { silent: true } : {}) }, skip);
        await db.from('push_log').update({ n: n + (i ? 0 : joint) }).eq('key', it.key); sent += n;
        try { await dItem(it); } catch (e) { console.error('dItem', e); }
      }
    }
  }
  return sent;
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const cors: Record<string, string> = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, apikey, x-client-info, authorization', 'Vary': 'Origin' };
  if (OK_ORIGIN.test(origin)) cors['Access-Control-Allow-Origin'] = origin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('Blue’s HQ api', { status: 405, headers: cors });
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
