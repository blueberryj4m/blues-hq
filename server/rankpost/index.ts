// Posts Server 376's weekly rankings in DEN's ꜱᴇʀᴠᴇʀ・ʀᴀɴᴋɪɴɢꜱ (Blue, 28 Dec 2026: "can u create a channel like this in the same spot in den?
// also make it automated", copying PRSM's, which follows server 402's own list: "To be updated weekly, every Sunday. Save for weeks without KvK,
// where the rankings from the last one will continue until the next KvK").
// Every refresh saves the tracker's numbers in app_kv 'ranks376' (build/ranks.js):
//   { at: when the tracker read the in-game alliance board (s), got: when the refresh ran (s), king: tag, rows: [[tag, might] × 16], wars: ['YYYY-MM-DD', …] }
// pg_cron 'den-rankings' calls this every hour, Sunday to Tuesday. It posts once a week, as soon as it has numbers from Friday 20:00 server time
// or later (when 376's NAP records ranks) and the refresh ran after Saturday's battle. Weeks without a KvK are skipped, so the last post stands.
// Not in the post, because 376 has no agreed version: council, city split. Next King shows once a leader fills in Royal City in 🗓️ This week.
// Called from the database only (header x-guidepost = app_kv 'guidepost'.secret). Deploy with verify_jwt = false.
// Body: { dry?: true (says what it would do, posts nothing), replace?: true (rewrites this week's post with the newest numbers) }
// app_kv 'rankpost376' = { day: the Sunday last posted, msg, king, former }.
const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DAPI = 'https://discord.com/api/v10', GUILD = '1555190923678187582', CH = '1586940226868093052';
const DAY = 864e5, OFF = 2 * 36e5; // server time = UTC-2
// deno-lint-ignore no-explicit-any
type J = any;
class Fail extends Error { code: number; constructor(code: number, msg: string) { super(msg); this.code = code; } }

const sbHead = () => ({ apikey: SB_KEY, 'content-type': 'application/json', ...(SB_KEY.startsWith('ey') ? { authorization: 'Bearer ' + SB_KEY } : {}) });
async function rest(path: string): Promise<J[]> {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: sbHead() });
  if (!r.ok) throw new Fail(500, 'database ' + r.status);
  return await r.json();
}
const kvGet = async (k: string): Promise<J> => ((await rest(`app_kv?k=eq.${k}&select=v`))[0] || {}).v;
async function kvPut(k: string, v: J) {
  const r = await fetch(`${SB_URL}/rest/v1/app_kv?on_conflict=k`, { method: 'POST', headers: { ...sbHead(), prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ k, v, updated_at: new Date().toISOString() }) });
  if (!r.ok) throw new Fail(500, 'save ' + r.status);
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const clean = (s: J) => String(s ?? '').replace(/[\\*_~`|<>@#\n]/g, '').trim().slice(0, 24);
const big = (n: number) => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : Math.round(n / 1e6) + 'M';

export function text(D: J, former: string, next: string) {
  const [, m, d] = iso(D.at * 1000 - OFF).split('-'), mon = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+m - 1];
  return ['## 👑 ROYAL CITY STATUS',
    ...(former ? [`**Former King:** ${clean(former)}`] : []), `**Current King:** ${clean(D.king)}`, ...(next ? [`**Next King:** ${clean(next)}`] : []),
    '## 🛡️ TOP 16 ALLIANCES',
    ...D.rows.map((r: J[], i: number) => `**${i + 1}.** ${clean(r[0])} (${big(r[1])})`),
    '', '**To be updated weekly, every Sunday. Save for weeks without KvK, where the rankings from the last one will continue until the next KvK**',
    `-# Ranked by alliance might on ${+d} ${mon}`].join('\n');
}
export function check(D: J) {
  if (!D || !Array.isArray(D.rows) || D.rows.length !== 16 || !Array.isArray(D.wars) || !(D.at > 1.7e9) || !(D.got > 1.7e9) || !clean(D.king)) return 'numbers missing or incomplete';
  if (D.rows.some((r: J, i: number) => !Array.isArray(r) || !clean(r[0]) || !(r[1] > 1e6) || (i && r[1] > D.rows[i - 1][1]))) return 'rows out of order';
  return new Set(D.rows.map((r: J) => r[0])).size === 16 ? '' : 'same alliance twice';
}

async function run(b: J, tok: string, now = Date.now()) {
  const today = Date.parse(iso(now - OFF)), sun = today - new Date(today).getUTCDay() * DAY, S = iso(sun);
  const [D, st0, on, wk] = await Promise.all([kvGet('ranks376'), kvGet('rankpost376'), kvGet('dc_on'), rest('docs?srv=eq.376&k=eq.week&select=v')]);
  const st: J = st0 || {}, W = ((wk[0] || {}).v || {}).w || {}, was = W[iso(sun - 6 * DAY)] || {}, nxt = W[iso(sun + DAY)] || {}, bad = check(D);
  const same = st.day === S, former = !bad && st.king && st.king !== D.king ? st.king : st.former || '';
  const why = String(on) !== '1' ? 'Discord posting is paused'
    : bad ? bad
    : same && b.replace !== true ? 'already posted this week'
    : b.replace === true && !(same && st.msg) ? 'nothing posted this week to replace'
    : !same && (today - sun) / DAY > 2 ? 'waiting for Sunday'
    : D.got * 1000 < sun - DAY + 14 * 36e5 + OFF ? 'waiting for a refresh after Saturday’s battle'
    : D.at * 1000 < sun - 2 * DAY + 20 * 36e5 + OFF ? 'waiting for newer numbers from the tracker'
    : !D.wars.includes(iso(sun - DAY)) && !(was.kvs && !was.nokvk) ? 'no KvK this week, so the last rankings stand' : '';
  const content = bad ? '' : text(D, former, clean(nxt.royal));
  const dc = async (path: string, method = 'GET', body?: J): Promise<J> => {
    const r = await fetch(DAPI + path, { method, headers: { authorization: 'Bot ' + tok, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify({ ...body, allowed_mentions: { parse: [] } }) } : {}) });
    if (!r.ok) throw new Fail(502, `Discord ${r.status} ${(await r.text()).slice(0, 200)}`);
    return await r.json();
  };
  if (b.dry === true) { const c = await dc('/channels/' + CH); return { week: S, post: !why, why, channel: c.name, content }; }
  if (why) return { week: S, post: false, why };
  let msg = st.msg;
  if (same) await dc(`/channels/${CH}/messages/${msg}`, 'PATCH', { content });
  else {
    // the week is marked first, so a call that gets cut off can never post it twice; a refusal from Discord takes the mark off again
    await kvPut('rankpost376', { ...st, day: S, msg: null });
    try { msg = (await dc(`/channels/${CH}/messages`, 'POST', { content })).id; } catch (e) { await kvPut('rankpost376', st); throw e; }
  }
  await kvPut('rankpost376', { day: S, msg, king: D.king, former });
  return { week: S, post: true, ...(same ? { replaced: true } : {}), link: `https://discord.com/channels/${GUILD}/${CH}/${msg}` };
}

Deno.serve(async (req: Request) => {
  const json = (v: J, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
  try {
    if (req.method !== 'POST') throw new Fail(405, 'post only');
    const cfg = await kvGet('guidepost'), key = req.headers.get('x-guidepost') || '';
    if (!cfg || typeof cfg.secret !== 'string' || cfg.secret.length < 32 || key !== cfg.secret) throw new Fail(401, 'no');
    const tok = ((await kvGet('dcapp')) || {}).tok;
    if (!tok) throw new Fail(500, 'The bot has no saved login.');
    return json(await run(await req.json(), tok));
  } catch (e) { return json({ err: (e as Error).message }, e instanceof Fail ? e.code : 500); }
});
