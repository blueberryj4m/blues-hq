// Blue's HQ Discord: the 🔑 "Get my login" button and /login command, plus the app's setup and approval ops.
// Discord calls this as the app's Interactions Endpoint (every call signed with Ed25519, checked below).
// The app calls it with a member's session token. Deploy with verify_jwt = false.
// The bot token lives in app_kv 'dcapp' and never goes back to any phone.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';
import { langInteraction, langOp } from './lang.ts';
import { langJob, oldOp } from './old.ts';
import { hqInteraction, hqOp } from './hq.ts';
import { mvOp } from './move.ts';
import { repInteraction, repOp, repUpload } from './rep.ts';
import { helpInteraction, helpOp } from './help.ts';
import { gfOp } from './forum.ts';
import { quick } from './quick.ts';
import { roomOp } from './room.ts';
import { resOp } from './polls.ts';
import { watchOp } from './watch.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const SITE = 'https://blueberryj4m.github.io/blues-hq/';
const EP = 'https://xclgbsqjrkzkzysrnsbs.supabase.co/functions/v1/discord';
const DAPI = 'https://discord.com/api/v10';
const OK_ORIGIN = /^(https:\/\/blueberryj4m\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const te = new TextEncoder();
const hexToU8 = (h: string): Uint8Array<ArrayBuffer> => Uint8Array.from((h.replace(/^\\x/, '').match(/../g) || []).map(x => parseInt(x, 16)));
const u8ToHex = (u8: Uint8Array) => '\\x' + [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)));
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const SRVS = ['376', '402'], ALN: Record<string, string> = { '376': 'DEN', '402': 'PRSM' };
class Fail extends Error { constructor(public code: number, msg: string) { super(msg); } }
// deno-lint-ignore no-explicit-any
type J = any;

// ---------- sessions (same rules as the api function) ----------
type Me = { username: string; name: string; role: string; srvs: string[]; jobs: Record<string, string[]>; council: string[] };
async function auth(tok: unknown): Promise<Me> {
  if (typeof tok !== 'string' || tok.length < 20) throw new Fail(401, 'login');
  const { data } = await db.from('sessions').select('username, members!inner(name, role, srvs, active)').eq('token_hash', u8ToHex(await sha(tok))).maybeSingle();
  const m = data && (data as J).members;
  if (!data || !m || !m.active) throw new Fail(401, 'login');
  const me: Me = { username: data.username, name: m.name, role: m.role, srvs: m.srvs, jobs: {}, council: [] };
  const { data: rd } = await db.from('docs').select('srv, v').eq('k', 'roles').in('srv', me.srvs);
  for (const d of rd || []) {
    const v = d.v || {}, who = v.who || {};
    me.jobs[d.srv] = Object.keys(who).filter(id => (who[id] || []).includes(me.username));
    if ((v.council || []).includes(me.username)) me.council.push(d.srv);
  }
  if (me.role === 'member' && me.council.length) me.role = 'leader';
  return me;
}
const canLogins = (me: Me, srv: string) => me.role === 'king' || (me.role === 'leader' && (me.jobs[srv] || []).includes('recruiter'));

// ---------- push (leaders hear about new requests) ----------
let APPSERVER: webpush.ApplicationServer | null = null;
async function push(users: string[], msg: { title: string; body: string; tag?: string }) {
  if (!users.length) return;
  if (!APPSERVER) {
    const { data } = await db.from('app_kv').select('v').eq('k', 'vapid').maybeSingle();
    if (!data) return;
    const keys = await webpush.importVapidKeys(data.v as webpush.ExportedVapidKeys, { extractable: false });
    APPSERVER = await webpush.ApplicationServer.new({ contactInformation: SITE, vapidKeys: keys });
  }
  const { data: subs } = await db.from('push_subs').select('endpoint, p256dh, auth').in('username', users);
  await Promise.all((subs || []).map(async s => {
    try { await APPSERVER!.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }).pushTextMessage(JSON.stringify({ ...msg, url: SITE }), { ttl: 6 * 3600 }); }
    catch { /* the api function's tick tidies dead subscriptions */ }
  }));
}
const later = (p: Promise<unknown>) => { const q = p.catch(e => console.error(e)); if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(q); };

// ---------- settings: app_kv 'dcapp' = { id, name, pub, tok, ep, guilds: { guild_id: srv }, posts: { srv: { gid, ch, msg, at } } } ----------
type Cfg = { id?: string; name?: string; pub?: string; tok?: string; ep?: boolean; guilds?: Record<string, string>; posts?: Record<string, J> };
let CFG: Cfg | null = null, CFG_AT = 0, PUBKEY: CryptoKey | null = null, PUB_HEX = '';
async function cfg(fresh = false): Promise<Cfg> {
  if (!fresh && CFG && Date.now() - CFG_AT < 30e3) return CFG;
  const { data } = await db.from('app_kv').select('v').eq('k', 'dcapp').maybeSingle();
  CFG = (data && data.v && typeof data.v === 'object' ? data.v : {}) as Cfg; CFG_AT = Date.now();
  return CFG;
}
async function saveCfg(c: Cfg) {
  const { error } = await db.from('app_kv').upsert({ k: 'dcapp', v: c, updated_at: new Date().toISOString() });
  if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
  CFG = c; CFG_AT = Date.now();
}
async function verifyWith(c: Cfg, sig: string, ts: string, raw: string) {
  if (!c.pub || !/^[0-9a-f]{64}$/i.test(c.pub)) return false;
  if (PUB_HEX !== c.pub) { PUBKEY = await crypto.subtle.importKey('raw', hexToU8(c.pub), { name: 'Ed25519' }, false, ['verify']); PUB_HEX = c.pub; }
  return await crypto.subtle.verify('Ed25519', PUBKEY!, hexToU8(sig), te.encode(ts + raw));
}
async function verify(req: Request, raw: string) {
  const sig = req.headers.get('x-signature-ed25519') || '', ts = req.headers.get('x-signature-timestamp') || '';
  if (!/^[0-9a-f]{128}$/i.test(sig) || !/^\d{1,20}$/.test(ts)) return false;
  // the app's public key (anyone may see it), so a tap doesn't wait for the database
  try { return await verifyWith({ pub: '311311c0aafba2f0a883086cd478309dab9289f68c2cf012d0f4c8da4d7b2dd0' }, sig, ts, raw) || await verifyWith(await cfg(), sig, ts, raw) || await verifyWith(await cfg(true), sig, ts, raw); } catch { return false; }
}
const dfetch = (method: string, path: string, tok: string, body?: unknown) =>
  fetch(DAPI + path, { method, headers: { authorization: 'Bot ' + tok, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });

// ---------- what members see in Discord ----------
const openRow = { type: 1, components: [{ type: 2, style: 5, label: 'Open Blue’s HQ', url: SITE }] };
const eph = (content: string, components: J[] = []) => ({ type: 4, data: { content, flags: 64, components, allowed_mentions: { parse: [] } } });
const buttonMsg = (srv: string) => ({
  content: `🔑 **Get your Blue’s HQ login**\nTap the button and I’ll show you your username and PIN. Only you can see the reply.\nFirst time? Type your in-game name, a ${ALN[srv]} leader checks it’s really you, then I DM you your login.\n-# You can also type /login anywhere in this server.`,
  components: [{ type: 1, components: [{ type: 2, style: 1, custom_id: 'bhq_login', label: 'Get my login', emoji: { name: '🔑' } }, { type: 2, style: 5, label: 'Open Blue’s HQ', url: SITE }] }],
  allowed_mentions: { parse: [] },
});
function loginText(m: J, dm: boolean) {
  return `🔑 **Your Blue’s HQ login**${dm ? '' : ' (only you can see this)'}\nUsername: **${m.login_name || m.username}**\n` +
    (m.pin ? `PIN: **${m.pin}**\n` : 'PIN: you picked your own. Forgot it? Ask a leader to reset it.\n') +
    '\nOpen the app below and log in once, it remembers you. You can change both under 👤 Me.\n-# Keep your PIN to yourself.';
}
const nameModal = (prefill: string) => ({
  type: 9, data: { custom_id: 'bhq_name', title: 'Get my Blue’s HQ login', components: [{ type: 1, components: [
    { type: 4, custom_id: 'name', label: 'Your in-game name', style: 1, min_length: 2, max_length: 40, required: true, placeholder: 'Exactly as it shows in Last Asylum', ...(prefill ? { value: prefill } : {}) }] }] },
});
// in-game names: drop accents, alliance tags like [DEN], spaces and symbols; keep letters of every script
const norm = (s: unknown) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^\s*[[(【{<].{1,8}?[\])】}>]\s*/u, '').replace(/[^\p{L}\p{N}]/gu, '');
const findInput = (cs: J): string => {
  for (const c of Array.isArray(cs) ? cs : []) {
    if (c && c.custom_id === 'name' && typeof c.value === 'string') return c.value;
    const v = findInput(c && (c.components || (c.component ? [c.component] : [])));
    if (v) return v;
  }
  return '';
};
async function noticeTo(srv: string) {
  const { data } = await db.from('docs').select('v').eq('srv', srv).eq('k', 'roles').maybeSingle();
  const rec: string[] = ((data && data.v && data.v.who) || {}).recruiter || [];
  if (rec.length) return rec;
  const { data: k } = await db.from('members').select('username').eq('role', 'king').eq('active', true);
  return (k || []).map(x => x.username);
}

async function interaction(i: J) {
  if (i.type === 1) return { type: 1 };
  const c = await cfg();
  const gid = String(i.guild_id || ''), srv = (c.guilds || {})[gid] || '';
  const user = (i.member && i.member.user) || i.user || {}, did = String(user.id || '');
  const dname = clean((i.member && i.member.nick) || user.global_name || user.username, 60);
  if (!gid) return eph('Use this inside the DEN or PRSM Discord.');
  if (!srv || !/^\d{5,25}$/.test(did)) return eph('This Discord isn’t linked to Blue’s HQ yet. Ask Blue.');
  const cid = i.data && i.data.custom_id;
  const wantsLogin = (i.type === 3 && cid === 'bhq_login') || (i.type === 2 && i.data && i.data.name === 'login');
  if (i.type === 3 && cid === 'bhq_fix') return nameModal(dname);
  if (i.type === 5 && cid === 'bhq_name') return await nameSubmit(srv, did, dname, clean(findInput(i.data.components), 40));
  if (!wantsLogin) return eph('Sorry, I don’t know that one.');
  const { data: l } = await db.from('dc_links').select('*').eq('discord_id', did).eq('srv', srv).maybeSingle();
  if (l && l.status === 'ok' && l.username) {
    const { data: m } = await db.from('members').select('username, login_name, pin, role, active').eq('username', l.username).maybeSingle();
    if (m && m.active && m.role !== 'king') return eph(loginText(m, false), [openRow]);
  }
  if (l && l.status === 'pending')
    return eph(`⏳ Thanks! A ${ALN[srv]} leader still has to check that you’re **${l.typed}** in game. Once they do, I’ll DM you your login (or tap the button again).`,
      [{ type: 1, components: [{ type: 2, style: 2, custom_id: 'bhq_fix', label: 'Typed the wrong name? Fix it', emoji: { name: '✏️' } }] }]);
  if (l && l.status === 'no' && Date.now() - new Date(l.at).getTime() < 30 * 60e3)
    return eph(`A leader couldn’t match you to a ${ALN[srv]} member just now. Message a leader here in Discord and they’ll sort it out.`);
  return nameModal(dname);
}
async function nameSubmit(srv: string, did: string, dname: string, typed: string) {
  if (typed.length < 2) return eph('Type your in-game name, then send it.');
  const { data: ms } = await db.from('members').select('username, login_name, name').eq('active', true).contains('srvs', [srv]).neq('role', 'king');
  const n = norm(typed), list = ms || [];
  let guess = list.find(m => norm(m.name) === n) || list.find(m => norm(m.username) === n || norm(m.login_name) === n);
  if (!guess && n.length >= 4) { const part = list.filter(m => norm(m.name).includes(n) || (norm(m.name).length >= 4 && n.includes(norm(m.name)))); if (part.length === 1) guess = part[0]; }
  const { data: old } = await db.from('dc_links').select('status, typed, at').eq('discord_id', did).eq('srv', srv).maybeSingle();
  const { error } = await db.from('dc_links').upsert({ discord_id: did, srv, username: guess ? guess.username : null, typed, dname, status: 'pending', at: new Date().toISOString(), by: null });
  if (error) return eph('Something went wrong on our side. Try again in a minute.');
  if (!old || old.status !== 'pending' || old.typed !== typed)
    later(noticeTo(srv).then(us => push(us, { title: '🔑 Discord login request', body: `${dname} says they’re ${typed} in ${ALN[srv]}. Check it in 🔑 Logins.`, tag: 'dclogin' })));
  return eph(`✅ Got it! A ${ALN[srv]} leader will check that you’re **${typed}** in game${guess ? '' : ' (I couldn’t find that exact name in our member list, so they’ll match you by hand)'}. Once they OK it, I’ll DM you your login. You can also tap the button again later.`);
}

// ---------- app ops ----------
async function appOp(b: J) {
  const op = String(b.op || ''), me = await auth(b.tok);
  const king = () => { if (me.role !== 'king') throw new Fail(403, 'Only Blue can set up the Discord bot.'); };
  if (op === 'dget') {
    king(); const c = await cfg(true);
    return { app: c.tok ? { id: c.id, name: c.name || '', ep: !!c.ep } : null, posts: c.posts || {}, ep: EP };
  }
  if (op === 'dsetup') {
    king();
    const tok = clean(b.bot, 200).replace(/^Bot\s+/i, '');
    if (!/^[\w-]{18,40}\.[\w-]{4,12}\.[\w-]{20,80}$/.test(tok)) throw new Fail(400, 'That doesn’t look like a bot token. In the Developer Portal open Bot → Reset Token, then copy the new one.');
    const r = await dfetch('GET', '/applications/@me', tok);
    if (r.status === 401) throw new Fail(400, 'Discord didn’t accept that token. Reset it in the Developer Portal and paste the new one.');
    if (!r.ok) throw new Fail(502, `Discord said no (${r.status}). Try again in a minute.`);
    const a = await r.json(), c = await cfg(true);
    const nc: Cfg = { ...c, id: String(a.id), name: clean(a.name, 60), pub: String(a.verify_key || ''), tok, ep: false };
    await saveCfg(nc);
    const cr = await dfetch('PUT', `/applications/${nc.id}/commands`, tok, [{ name: 'login', type: 1, description: 'Get your Blue’s HQ username and PIN (only you see it)', contexts: [0] }]);
    const er = await dfetch('PATCH', '/applications/@me', tok, { interactions_endpoint_url: EP });
    nc.ep = er.ok; await saveCfg(nc);
    return { ok: true, name: nc.name, id: nc.id, cmd: cr.ok, ep: er.ok, epErr: er.ok ? '' : String(er.status) };
  }
  if (op === 'dpost') {
    king(); const c = await cfg(true), srv = String(b.srv);
    if (!SRVS.includes(srv)) throw new Fail(400, 'Pick DEN or PRSM.');
    if (!c.tok) throw new Fail(400, 'Paste the bot token first.');
    const m = clean(b.link, 200).match(/^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/(\d{5,25})\/(\d{5,25})(?:\/\d{5,25})?\/?$/);
    if (!m) throw new Fail(400, 'Paste a channel link: in Discord, right-click or long-press the channel → Copy Link.');
    const r = await dfetch('POST', `/channels/${m[2]}/messages`, c.tok, buttonMsg(srv));
    if (!r.ok) throw new Fail(400, r.status === 403 ? 'The bot can’t post there yet. Add it to that server first (button above), and check it can see that channel.' : r.status === 404 ? 'Couldn’t find that channel. Copy its link again.' : `Discord said no (${r.status}). Try again in a minute.`);
    const j = await r.json();
    await saveCfg({ ...c, guilds: { ...(c.guilds || {}), [m[1]]: srv }, posts: { ...(c.posts || {}), [srv]: { gid: m[1], ch: m[2], msg: String(j.id), at: Date.now() } } });
    return { ok: true };
  }
  if (op === 'dreq') {
    const mine = SRVS.filter(s => canLogins(me, s));
    if (!mine.length) throw new Fail(403, 'Only Blue and the Recruiter can see these.');
    const { data } = await db.from('dc_links').select('discord_id, srv, username, typed, dname, status, at, by').in('srv', mine).in('status', ['pending', 'ok']).order('at', { ascending: false }).limit(400);
    return { rows: (data || []).map(r => ({ id: r.discord_id, srv: r.srv, u: r.username, typed: r.typed, dname: r.dname, st: r.status, at: r.at, by: r.by })) };
  }
  if (op === 'ddecide') {
    const srv = String(b.srv), did = clean(b.id, 30), now = new Date().toISOString();
    if (!SRVS.includes(srv) || !canLogins(me, srv)) throw new Fail(403, 'Only Blue and the Recruiter can do this.');
    const { data: l } = await db.from('dc_links').select('status').eq('discord_id', did).eq('srv', srv).maybeSingle();
    if (!l) throw new Fail(404, 'That request is gone. Refresh.');
    if (!b.ok) { await db.from('dc_links').update({ status: 'no', at: now, by: me.username }).eq('discord_id', did).eq('srv', srv); return { ok: true }; }
    const { data: m } = await db.from('members').select('username, login_name, pin, role, srvs, active').eq('username', clean(b.u, 40)).maybeSingle();
    if (!m || !m.active || m.role === 'king' || !(me.role === 'king' || m.srvs.some((x: string) => canLogins(me, x)))) throw new Fail(400, 'Pick a member from the list.');
    // one Discord per account: an older link to the same account stops working
    await db.from('dc_links').update({ status: 'no', at: now, by: me.username }).eq('srv', srv).eq('username', m.username).eq('status', 'ok').neq('discord_id', did);
    await db.from('dc_links').update({ status: 'ok', username: m.username, at: now, by: me.username }).eq('discord_id', did).eq('srv', srv);
    let dm = false;
    const c = await cfg(true);
    if (c.tok) try {
      const ch = await dfetch('POST', '/users/@me/channels', c.tok, { recipient_id: did });
      if (ch.ok) dm = (await dfetch('POST', `/channels/${(await ch.json()).id}/messages`, c.tok, { content: loginText(m, true), components: [openRow], allowed_mentions: { parse: [] } })).ok;
    } catch { dm = false; }
    return { ok: true, dm };
  }
  throw new Fail(400, 'Unknown request.');
}

Deno.serve(async req => {
  if (req.headers.has('x-signature-ed25519')) {
    const raw = await req.text();
    if (!await verify(req, raw)) return new Response('bad signature', { status: 401 });
    try {
      const i = JSON.parse(raw), tok = async () => (await cfg()).tok || '';
      // Server 376's language picker lives in lang.ts; everything else is Blue's HQ logins
      if (i.type === 3 && String(i.data && i.data.custom_id).startsWith('lang_')) return Response.json(await quick(i, async () => await langInteraction(i, await tok(), db, later), tok, later));
      if ((i.type === 3 || i.type === 5) && String(i.data && i.data.custom_id).startsWith('hq_')) return Response.json(await quick(i, async () => await hqInteraction(i, await tok(), db, later), tok, later));
      if ((i.type === 3 || i.type === 5) && String(i.data && i.data.custom_id).startsWith('rep_')) return Response.json(await quick(i, async () => await repInteraction(i, tok, db, later), tok, later));
      if ((i.type === 3 || i.type === 5) && String(i.data && i.data.custom_id).startsWith('help_')) return Response.json(await quick(i, async () => await helpInteraction(i, tok, db, later), tok, later));
      return Response.json(await interaction(i));
    }
    catch (e) { console.error(e); return Response.json(eph('Something went wrong on our side. Try again in a minute.')); }
  }
  if (req.headers.has('x-lang-secret')) { // upkeep, called from inside the database only
    const { data } = await db.from('app_kv').select('v').eq('k', 'lang_secret').maybeSingle();
    const want = data && typeof data.v === 'string' ? data.v : '', got = req.headers.get('x-lang-secret') || '';
    if (want.length < 32 || u8ToHex(await sha(got)) !== u8ToHex(await sha(want))) return new Response('no', { status: 401 });
    try { const b = await req.json(), tok = (await cfg(true)).tok || ''; return Response.json(await (/^old/.test(b.a) ? oldOp : /^hq/.test(b.a) ? hqOp : /^mv/.test(b.a) ? mvOp : /^rep/.test(b.a) ? repOp : /^gf/.test(b.a) ? gfOp : /^help/.test(b.a) ? helpOp : /^res/.test(b.a) ? resOp : b.a === 'room' ? roomOp : b.a === 'watch' ? watchOp : langOp)(b, tok, db)); }
    catch (e) { console.error(e); return Response.json({ err: String((e as Error).message || e) }, { status: 500 }); }
  }
  const origin = req.headers.get('origin') || '';
  const cors: Record<string, string> = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, apikey, x-client-info, authorization', 'Vary': 'Origin' };
  if (OK_ORIGIN.test(origin) || origin === 'https://lastasylumtracker.com') cors['Access-Control-Allow-Origin'] = origin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('Blue’s HQ Discord', { status: 405, headers: cors });
  try {
    const b = await req.json().catch(() => ({}));
    if (b.rp) return Response.json(await repUpload(b, (await cfg()).tok || '', db), { headers: cors }); // the refresh's player list, with its short-lived key
    if (b.lj) return Response.json(await langJob(b, db), { headers: cors }); // the translating page, with its short-lived key
    return Response.json(await appOp(b), { headers: cors });
  }
  catch (e) {
    const code = e instanceof Fail ? e.code : 500;
    if (!(e instanceof Fail)) console.error(e);
    return Response.json({ err: e instanceof Fail ? e.message : 'Something went wrong. Try again in a minute.' }, { status: code, headers: cors });
  }
});
