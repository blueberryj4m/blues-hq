// Posts the how-to wiki in Discord and keeps it up to date (Blue, 28 Dec 2026: "a complete wiki on how to use the blue's HQ app. with photos
// and everything", in Notices; the leaders' one goes in the R4 guides). One thread per alliance: title in small caps, ↓, a contents list that
// links to every message, then one message per page with its picture.
// Called from the database only (header x-guidepost = app_kv 'guidepost'.secret, the same one guide posts use). Deploy with verify_jwt = false.
// Body: { set: 'howto' | 'lead', srv: '376' | '402', commit: 40 characters, replace?: true, dry?: true }
// The words come from howto/discord/<set>-<srv>.json at that commit (node howto/text.mjs writes them), the pictures from the same commit.
// app_kv 'howtopost_<set>_<srv>' = { th, contents, csum, msgs: { id: { m, sum } } }, saved after every message, so a second call only does
// what's missing and never posts a page twice. replace: true also swaps the pages whose words or picture changed (same message, same link).
const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DAPI = 'https://discord.com/api/v10', RAW = 'https://raw.githubusercontent.com/blueberryj4m/blues-hq/';
const PLACE: Record<string, Record<string, { guild: string; ch: string }>> = {
  howto: { // ɴᴏᴛɪᴄᴇꜱ
    '376': { guild: '1555190923678187582', ch: '1585166466947489862' },
    '402': { guild: '1558865238336737450', ch: '1584329260024471684' },
  },
  lead: { // ʀ4・ɢᴜɪᴅᴇꜱ
    '376': { guild: '1555190923678187582', ch: '1580358642090246424' },
    '402': { guild: '1558865238336737450', ch: '1580214319998697502' },
  },
};
const COLOR: Record<string, number> = { '376': 0x7a2e3a, '402': 0x7d8f6b };
const BUDGET = 100_000; // ms: stop between two messages and say more: true, so the call never gets cut off halfway
// deno-lint-ignore no-explicit-any
type J = any;
class Fail extends Error { code: number; constructor(code: number, msg: string) { super(msg); this.code = code; } }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

const sbHead = () => ({ apikey: SB_KEY, 'content-type': 'application/json', ...(SB_KEY.startsWith('ey') ? { authorization: 'Bearer ' + SB_KEY } : {}) });
async function kvGet(k: string): Promise<J> {
  const r = await fetch(`${SB_URL}/rest/v1/app_kv?k=eq.${k}&select=v`, { headers: sbHead() });
  if (!r.ok) throw new Fail(500, 'settings ' + r.status);
  return ((await r.json())[0] || {}).v;
}
async function kvPut(k: string, v: J) {
  const r = await fetch(`${SB_URL}/rest/v1/app_kv?on_conflict=k`, { method: 'POST', headers: { ...sbHead(), prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ k, v }) });
  if (!r.ok) throw new Fail(500, 'save ' + r.status);
}
async function raw(path: string) {
  const r = await fetch(RAW + path);
  if (!r.ok) throw new Fail(400, `${path}: ${r.status}`);
  return r;
}

async function run(b: J, tok: string) {
  const t0 = Date.now(), set = String(b.set || ''), srv = String(b.srv || ''), P = (PLACE[set] || {})[srv], commit = String(b.commit || '');
  if (!P) throw new Fail(400, 'set or srv');
  const H = { authorization: 'Bot ' + tok };
  const dc = async (path: string, init: RequestInit = {}): Promise<J> => {
    for (let n = 0; ; n++) {
      const r = await fetch(DAPI + path, { ...init, headers: { ...H, ...(init.headers || {}) } });
      if (r.status === 429 && n < 5) { await wait(Math.min(20, Number((await r.json()).retry_after) || 1) * 1000 + 200); continue; }
      if (!r.ok) throw new Fail(502, `Discord ${r.status} ${(await r.text()).slice(0, 200)}`);
      return await r.json();
    }
  };
  const js = (method: string, body: J) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, allowed_mentions: { parse: [] } }) });
  const ch = await dc('/channels/' + P.ch), forum = ch.type === 15 || ch.type === 16, needTag = forum && !!((ch.flags || 0) & 16);
  const tags = (ch.available_tags || []) as J[], K = `howtopost_${set}_${srv}`, st: J = (await kvGet(K)) || {};
  if (b.dry) return { name: ch.name, forum, needTag, tags: tags.map(t => t.name), posted: Object.keys(st.msgs || {}).length, th: st.th || null };
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Fail(400, 'commit');
  if (!forum) throw new Fail(400, 'not a forum');
  const D = await (await raw(`${commit}/howto/discord/${set}-${srv}.json`)).json(), tag = tags.find(t => (D.tags || []).includes(String(t.name).toLowerCase()));
  if (needTag && !tag && !st.th) throw new Fail(400, 'This forum needs one of its tags: ' + tags.map(t => t.name).join(', '));
  const link = (m: string) => `https://discord.com/channels/${P.guild}/${st.th}/${m}`, did: string[] = [], late = () => Date.now() - t0 > BUDGET;
  // the contents list goes up first without links; they're filled in once every page has its message
  const contents = (done: boolean) => ({ embeds: [{ color: COLOR[srv], description: String(D.contents).replace(/\{\{([a-z0-9-]+)\|([^}]*)\}\}/g, (_, id, name) => done && st.msgs[id] ? `[${name}](${link(st.msgs[id].m)})` : name) }] });
  st.msgs ||= {};
  if (!st.th) {
    st.th = (await dc(`/channels/${P.ch}/threads`, js('POST', { name: D.title, message: { content: D.first, allowed_mentions: { parse: [] } }, ...(tag ? { applied_tags: [tag.id] } : {}) }))).id;
    await kvPut(K, st); did.push('thread');
  }
  if (!st.contents) { st.contents = (await dc(`/channels/${st.th}/messages`, js('POST', contents(false)))).id; await kvPut(K, st); did.push('contents'); }
  for (const p of D.msgs) {
    const old = st.msgs[p.id];
    if (old && (old.sum === p.sum || b.replace !== true)) continue;
    if (late()) return { more: true, did, th: st.th };
    const fd = new FormData(), body: J = { content: p.text, allowed_mentions: { parse: [] }, attachments: [] };
    if (p.pic) {
      const fn = p.pic.split('/').pop();
      body.attachments = [{ id: 0, filename: fn, ...(p.alt ? { description: p.alt } : {}) }];
      fd.append('files[0]', new Blob([await (await raw(`${commit}/${p.pic}`)).arrayBuffer()], { type: 'image/' + fn.split('.').pop().replace('jpg', 'jpeg') }), fn);
    }
    fd.append('payload_json', JSON.stringify(body));
    const m = await dc(`/channels/${st.th}/messages${old ? '/' + old.m : ''}`, { method: old ? 'PATCH' : 'POST', body: fd });
    st.msgs[p.id] = { m: m.id, sum: p.sum }; await kvPut(K, st); did.push((old ? 'swapped ' : '') + p.id);
  }
  const all = contents(true), csum = all.embeds[0].description;
  if (st.csum !== csum) { await dc(`/channels/${st.th}/messages/${st.contents}`, js('PATCH', all)); st.csum = csum; await kvPut(K, st); did.push('links'); }
  return { ok: true, did, link: `https://discord.com/channels/${P.guild}/${st.th}` };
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
