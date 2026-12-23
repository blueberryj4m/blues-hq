// Blue's HQ events: the level we did in each alliance event, the might needed, and members' ratings and comments.
// Blue, 21 Dec: "it would be good for events to have the level we did (like undead siege, cheese) and the might needed
// (undead siege) - maybe cheese has a rating for members afterwards based on the level (easy, alright, hard) + a comments section.
// I really want to have members contribute and be as involved as possible". Deploy with verify_jwt = false (own sessions).
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const OK_ORIGIN = /^(https:\/\/blueberryj4m\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const te = new TextEncoder();
const u8ToHex = (u8: Uint8Array) => '\\x' + [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)));
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const SRVS = ['376', '402'];
class Fail extends Error { constructor(public code: number, msg: string) { super(msg); } }
// deno-lint-ignore no-explicit-any
type J = any;

type Me = { username: string; name: string; role: string; srvs: string[] };
async function auth(tok: unknown): Promise<Me> {
  if (typeof tok !== 'string' || tok.length < 20) throw new Fail(401, 'login');
  const { data } = await db.from('sessions').select('username, members!inner(name, role, srvs, active)').eq('token_hash', u8ToHex(await sha(tok))).maybeSingle();
  const m = data && (data as J).members;
  if (!data || !m || !m.active) throw new Fail(401, 'login');
  const me: Me = { username: data.username, name: m.name, role: m.role, srvs: m.srvs };
  if (me.role === 'member') { // Council R3s count as leaders (roles doc)
    const { data: rd } = await db.from('docs').select('v').eq('k', 'roles').in('srv', me.srvs);
    if ((rd || []).some(d => ((d.v || {}).council || []).includes(me.username))) me.role = 'leader';
  }
  return me;
}
const isLead = (me: Me) => me.role === 'leader' || me.role === 'king';
// one key per event run: ch1 / ch2 (Cheese Thief 1 and 2), siege (Undead Siege), hunt (Hunt Battle), then the server date
const KEY = /^(ch1|ch2|siege|hunt)-(\d{4}-\d\d-\d\d)$/;
const sDay = (ms: number) => new Date(ms - 2 * 3600e3).toISOString().slice(0, 10);
const okKey = (k: string) => { const m = KEY.exec(k); if (!m) return false; const d = Date.parse(m[2] + 'T00:00:00Z'), t = Date.parse(sDay(Date.now()) + 'T00:00:00Z'); return d >= t - 21 * 864e5 && d <= t + 7 * 864e5; };
const RATES = ['easy', 'ok', 'hard'];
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

async function get(me: Me, srv: string) {
  const since = new Date(Date.now() - 22 * 864e5).toISOString();
  const [{ data: res }, { data: fb }] = await Promise.all([
    db.from('ev_res').select('key, lvl, might, sanc, note, by, at').eq('srv', srv).gte('at', since).order('at', { ascending: false }).limit(80),
    db.from('ev_fb').select('key, username, rate, comment, wave, reinf, shot, at').eq('srv', srv).gte('at', since).order('at', { ascending: true }).limit(1500),
  ]);
  const us = [...new Set((fb || []).filter(f => f.comment || f.shot || (f.wave && f.wave < 20)).map(f => f.username))];
  const names: Record<string, string> = {};
  if (us.length) { const { data } = await db.from('members').select('username, name').in('username', us); for (const m of data || []) names[m.username] = m.name; }
  const out: Record<string, J> = {};
  const o = (k: string) => out[k] = out[k] || { easy: 0, ok: 0, hard: 0, mine: null, myc: '', c: [], w20: 0, w20r: 0, wb: 0, wl: [], myw: null, myr: null, s: [], mys: '' };
  for (const r of res || []) Object.assign(o(r.key), { lvl: r.lvl, might: r.might, sanc: r.sanc, note: r.note, by: r.by });
  for (const f of fb || []) {
    const x = o(f.key);
    if (f.rate) x[f.rate]++;
    if (f.username === me.username) { x.mine = f.rate; x.myc = f.comment || ''; x.myw = f.wave; x.myr = f.reinf; x.mys = f.shot || ''; }
    if (f.shot) x.s.push({ u: f.username, n: names[f.username] || f.username, url: f.shot, w: f.wave || null });
    // Undead Siege (Blue, 23 Dec): did they get through all 20 waves on their own or with reinforcements, or which wave they burned at.
    // Everyone sees the counts; leaders also see who burned at which wave, so they can ask for the battle report
    if (f.wave >= 20) { if (f.reinf) x.w20r++; else x.w20++; }
    else if (f.wave) { x.wb++; if (isLead(me)) x.wl.push({ n: names[f.username] || f.username, w: f.wave }); }
    if (f.comment) x.c.push({ u: f.username, n: names[f.username] || f.username, t: f.comment, r: f.rate, at: f.at });
  }
  return { ev: out };
}

async function handle(b: J) {
  const op = String(b.op || ''), me = await auth(b.tok);
  const srv = SRVS.includes(String(b.srv)) && me.srvs.includes(String(b.srv)) ? String(b.srv) : me.srvs[0];
  if (op === 'evget') return await get(me, srv);
  const key = clean(b.key, 30);
  if (!okKey(key)) throw new Fail(400, 'That event is too old or not one we track.');
  if (op === 'evset') {
    if (!isLead(me)) throw new Fail(403, 'Only leaders can set the level.');
    const lvl = Math.round(Number(b.lvl) || 0);
    if (lvl < 0 || lvl > 99) throw new Fail(400, 'The level needs to be a number from 1 to 99.');
    const sanc = Math.round(Number(b.sanc) || 0);
    if (sanc < 0 || sanc > 99) throw new Fail(400, 'The Sanctuary level needs to be a number from 1 to 99.');
    const row = { srv, key, lvl: lvl || null, might: clean(b.might, 20) || null, sanc: sanc || null, note: clean(b.note, 120) || null, by: me.username, at: new Date().toISOString() };
    const { error } = await db.from('ev_res').upsert(row);
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    return await get(me, srv);
  }
  if (op === 'evfb') {
    const rate = b.rate == null || b.rate === '' ? null : String(b.rate);
    if (rate !== null && !RATES.includes(rate)) throw new Fail(400, 'Pick easy, alright or hard.');
    let wave: number | null = null;
    if ('wave' in b) {
      if (!key.startsWith('siege-')) throw new Fail(400, 'Waves are only for Undead Siege.');
      wave = b.wave == null || b.wave === '' || Number(b.wave) === 0 ? null : Math.round(Number(b.wave));
      if (wave !== null && !(wave >= 1 && wave <= 20)) throw new Fail(400, 'The wave needs to be a number from 1 to 20.');
    }
    const { data: old } = await db.from('ev_fb').select('rate, comment, wave, reinf').eq('srv', srv).eq('key', key).eq('username', me.username).maybeSingle();
    const row = { srv, key, username: me.username, rate: 'rate' in b ? rate : old ? old.rate : null, comment: 'comment' in b ? clean(b.comment, 400) || null : old ? old.comment : null,
      wave: 'wave' in b ? wave : old ? old.wave : null, reinf: 'wave' in b ? (wave === 20 ? !!b.reinf : null) : old ? old.reinf : null, at: new Date().toISOString() };
    const { error } = await db.from('ev_fb').upsert(row);
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    return await get(me, srv);
  }
  if (op === 'evshot') { // Blue, 23 Dec: "allow members to upload screenshots of their battle report" (Undead Siege; one each, a new one replaces it)
    if (!key.startsWith('siege-')) throw new Fail(400, 'Battle reports are only for Undead Siege.');
    const { data: old } = await db.from('ev_fb').select('rate, comment, wave, reinf, shot, at').eq('srv', srv).eq('key', key).eq('username', me.username).maybeSingle();
    if (old && old.shot && Date.now() - Date.parse(old.at) < 15e3) throw new Fail(429, 'Give it a few seconds, then try again.');
    const img = imgBytes(b.img, 3_000_000), rnd = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(36)).join('').slice(0, 12);
    const name = `battle/${srv}-${key}-${rnd}.${img.ext}`;
    const { error: ue } = await db.storage.from('guides').upload(name, img.u8, { contentType: img.type, cacheControl: '31536000', upsert: false });
    if (ue) { console.error(ue); throw new Fail(500, 'Couldn’t save the picture. Try again.'); }
    const row = { srv, key, username: me.username, rate: old ? old.rate : null, comment: old ? old.comment : null, wave: old ? old.wave : null, reinf: old ? old.reinf : null, shot: GPUB + name, at: new Date().toISOString() };
    const { error } = await db.from('ev_fb').upsert(row);
    if (error) throw new Fail(500, 'Couldn’t save that. Try again.');
    return await get(me, srv);
  }
  if (op === 'evhide') { // a leader tidies a comment or a screenshot away (the rating stays)
    if (!isLead(me)) throw new Fail(403, 'Leaders only.');
    await db.from('ev_fb').update(b.what === 'shot' ? { shot: null } : { comment: null }).eq('srv', srv).eq('key', key).eq('username', clean(b.u, 40));
    return await get(me, srv);
  }
  throw new Fail(400, 'Unknown request.');
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const cors: Record<string, string> = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, apikey, x-client-info, authorization', 'Vary': 'Origin' };
  if (OK_ORIGIN.test(origin)) cors['Access-Control-Allow-Origin'] = origin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('Blue’s HQ events', { status: 405, headers: cors });
  try { return Response.json(await handle(await req.json().catch(() => ({}))), { headers: cors }); }
  catch (e) {
    const code = e instanceof Fail ? e.code : 500;
    if (!(e instanceof Fail)) console.error(e);
    return Response.json({ err: e instanceof Fail ? e.message : 'Something went wrong. Try again in a minute.' }, { status: code, headers: cors });
  }
});
