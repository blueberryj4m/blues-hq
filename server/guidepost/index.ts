// Blue, 25 Dec 2026: "everytime i send you a guide. you post it to both DEN and PRSM under these forums … title should be written in
// smallcaps, no dots. then underneath, paste the arrow. then once the thread is made, go in and post the guide pic, and then in a separate
// message, post the text with it." (so the forum list shows only the title and ↓)
// Later that morning: "maybe just get rid of the messages", so text is optional and normally left out: title + ↓, then the picture.
// Called from the database only (header x-guidepost = app_kv 'guidepost'.secret). Deploy with verify_jwt = false.
// Body: { id, title, img, img2?, text?, tag?, to?: ['376','402'], lead?: true, replace?: true, dry?: true, adopt?: { '376': thread, '402': thread }, remove?: true, find?: 'words', peek?: { '376': thread }, into?: { '402': thread } }. dry = check access, permissions and tags, post nothing. find = list this forum's threads whose name has those words (open and archived), post nothing. into = post the pictures in a thread
// that's already there (someone else's post of the same guide) instead of starting a new one; that thread is never removed.
// Blue, 25 Dec: "if i change or update a guide, gonna need you to replace them for me where you posted them on discord also". replace: true
// (same id, new img) swaps the picture in the message already posted, so the thread, its link and its place in the forum stay the same.
// img2 = page 2 of a two-page guide ("PAGE 2 OF 2"): its own message right under page 1, so both show full size, page 1 first.
// Blue, 25 Dec: "any leaders guides or r4 guides need to go to" the R4 guides channels (DEN and PRSM), "and on the app where only the
// leaders can see". lead: true posts there instead of the public guides forums. A forum channel gets a thread like the public ones;
// a plain text channel gets the title and ↓ in one message, then the picture under it.
// tag: a name or a list, best first (['KvK', 'Events']); 'Squad Development' also finds PRSM's 'SQUAD'.
// app_kv 'guidepost'.done[id][srv] = {th, pic, img, pic2?, img2?, txt}: a second call finishes what's missing and never posts a step twice.
const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default; } catch { return ''; } })() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DAPI = 'https://discord.com/api/v10';
const IMG_OK = /^https:\/\/raw\.githubusercontent\.com\/blueberryj4m\/blues-hq\/[0-9a-f]{40}\/guides\/[a-z0-9-]+\.(jpg|png)$/;
const FORUM: Record<string, { guild: string; ch: string }> = {
  '376': { guild: '1555190923678187582', ch: '1555198826061631528' }, // DEN guides
  '402': { guild: '1558865238336737450', ch: '1567650249344819250' }, // PRSM guides
};
const R4: Record<string, { guild: string; ch: string }> = {
  '376': { guild: '1555190923678187582', ch: '1580358642090246424' }, // DEN R4 guides
  '402': { guild: '1558865238336737450', ch: '1580214319998697502' }, // PRSM R4 guides
};
// deno-lint-ignore no-explicit-any
type J = any;
class Fail extends Error { code: number; constructor(code: number, msg: string) { super(msg); this.code = code; } }

const SC: Record<string, string> = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]));
export const smallCaps = (s: string) => [...s.toLowerCase().replace(/\s*[・·•]\s*/g, ' ')].map(c => SC[c] || c).join('')
  .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/\s+/g, ' ').trim();

type Tag = { id: string; name: string };
export function pickTag(tags: Tag[], want: unknown): Tag | undefined {
  const low = (x: unknown) => String(x ?? '').toLowerCase().trim();
  for (const w of (Array.isArray(want) ? want : [want]).map(low).filter(Boolean)) {
    const t = tags.find(t => low(t.name) === w) || tags.find(t => w.startsWith(low(t.name) + ' '));
    if (t) return t;
  }
}
// what the bot may do in a channel (Discord's own order: roles, then the channel's @everyone, role and member rules)
const NEED: Record<string, bigint> = { view: 1n << 10n, post: 1n << 11n, pictures: 1n << 15n, reply: 1n << 38n };
export function missing(guild: string, roles: J[], mine: string[], me: string, rules: J[]): string[] {
  let p = roles.filter(r => r.id === guild || mine.includes(r.id)).reduce((a, r) => a | BigInt(r.permissions), 0n);
  if (p & 8n) return [];
  const put = (rs: J[]) => { p = (p & ~rs.reduce((a, r) => a | BigInt(r.deny), 0n)) | rs.reduce((a, r) => a | BigInt(r.allow), 0n); };
  put(rules.filter(r => r.id === guild)); put(rules.filter(r => mine.includes(r.id))); put(rules.filter(r => r.id === me));
  return Object.keys(NEED).filter(k => !(p & NEED[k]));
}

const sbHead = () => ({ apikey: SB_KEY, 'content-type': 'application/json', ...(SB_KEY.startsWith('ey') ? { authorization: 'Bearer ' + SB_KEY } : {}) });
async function kvGet(k: string): Promise<J> {
  const r = await fetch(`${SB_URL}/rest/v1/app_kv?k=eq.${k}&select=v`, { headers: sbHead() });
  if (!r.ok) throw new Fail(500, 'settings ' + r.status);
  return ((await r.json())[0] || {}).v;
}

// 27 Dec: 19 guides sent at once each read the store at the start and wrote it back whole, so the last save wiped the other guides'
// rows (their posts were fine). Each save now writes only this guide's row, in one database statement (guidepost_done).
async function saveDone(id: string, cfg: J) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/guidepost_done`, { method: 'POST', headers: sbHead(), body: JSON.stringify({ gid: id, rw: cfg.done[id] }) });
  if (!r.ok) throw new Fail(500, 'save ' + r.status);
}

async function run(b: J, cfg: J, tok: string) {
  const H = { authorization: 'Bot ' + tok };
  const dc = async (path: string, init: RequestInit = {}): Promise<J> => {
    const r = await fetch(DAPI + path, init);
    if (!r.ok) throw new Fail(502, `Discord ${r.status} ${(await r.text()).slice(0, 200)}`);
    return await r.json();
  };
  const say = (body: J) => ({ method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ ...body, allowed_mentions: { parse: [] } }) });
  const lead = b.lead === true, replace = b.replace === true, MAP = lead ? R4 : FORUM, slot = (s: string) => (lead ? 'r4-' : '') + s;
  const imgs: string[] = [b.img, ...(b.img2 !== undefined ? [b.img2] : [])], KEY = (i: number) => (i ? ['pic2', 'img2'] : ['pic', 'img']);
  const pics: Blob[] = []; // fetched once, used for both servers
  const upload = async (i: number, path: string, method: string) => { // page i as a file, posted new or swapped into its message
    const png = /\.png$/.test(imgs[i]), fn = `${b.id}${i ? '-' + (i + 1) : ''}.${png ? 'png' : 'jpg'}`, fd = new FormData();
    fd.append('payload_json', JSON.stringify({ allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: fn }] }));
    fd.append('files[0]', new Blob([await pics[i].arrayBuffer()], { type: png ? 'image/png' : 'image/jpeg' }), fn);
    return await dc(path, { method, headers: H, body: fd });
  };
  // 28 Dec: Blue's rally guide is per server (another player's picture only in DEN, the Blue's Clues one only in PRSM and the app). A guide first sent
  // with "to" keeps that list in its row ("only"), so running it again, or replacing its picture later, can never reach the other server.
  const id = String(b.id || ''), title = smallCaps(String(b.title || '')), text = String(b.text || '').trim(), prev = (cfg.done || {})[id];
  const only: string[] | null = prev && Array.isArray(prev.only) ? prev.only : null;
  const to = ((only || b.to || Object.keys(MAP)) as string[]).filter((s: string) => MAP[s] && (!only || only.includes(s)));
  if (!b.dry && !b.find && !b.peek && !/^[a-z0-9-]{2,60}$/.test(id)) throw new Fail(400, 'id');
  if (!b.dry && !b.remove && !b.find && !b.peek) {
    if (!title || [...title].length > 100) throw new Fail(400, 'title');
    if (text.length > 2000) throw new Fail(400, 'text');
    if (!IMG_OK.test(String(b.img))) throw new Fail(400, 'img');
    if (b.img2 !== undefined && (!IMG_OK.test(String(b.img2)) || b.img2 === b.img)) throw new Fail(400, 'img2');
  }
  if (Array.isArray(b.to) && !only && !b.dry && !b.find && !b.peek && !b.remove && !b.adopt) { // remember the servers before anything is posted
    const ok = (b.to as string[]).filter(s => FORUM[s]); if (!ok.length) throw new Fail(400, 'to');
    ((cfg.done ||= {})[id] ||= {}).only = ok; await saveDone(id, cfg);
  }
  const out: J = {};
  for (const srv of to) {
    const f = MAP[srv];
    try {
      const ch = await dc('/channels/' + f.ch, { headers: H });
      const forum = ch.type === 15 || ch.type === 16, tags = (ch.available_tags || []) as Tag[], needTag = forum && !!((ch.flags || 0) & 16);
      const tag = pickTag(tags, b.tag);
      if (b.find) { // 28 Dec: before posting a guide she may have posted herself, look for it by name (small caps folded to plain letters)
        const SC = 'ᴀaʙbᴄcᴅdᴇeꜰfɢgʜhɪiᴊjᴋkʟlᴍmɴnᴏoᴘpǫqʀrꜱsᴛtᴜuᴠvᴡwʏyᴢz', fold = (t: string) => [...t.normalize('NFKC').toLowerCase()].map(c => { const k = [...SC].indexOf(c); return k >= 0 && k % 2 === 0 ? [...SC][k + 1] : c; }).join('');
        const want = fold(String(b.find)), act = (await dc(`/guilds/${f.guild}/threads/active`, { headers: H })).threads as J[], arc = (await dc(`/channels/${f.ch}/threads/archived/public?limit=100`, { headers: H })).threads as J[];
        out[srv] = { ok: true, hits: [...act.filter(t => t.parent_id === f.ch), ...arc].filter(t => fold(String(t.name || '')).includes(want)).map(t => ({ th: t.id, name: t.name, owner: t.owner_id })) }; continue;
      }
      if (b.peek) { // 28 Dec: read-only look inside one thread of this forum (who wrote each message, and each picture's size), to check a guide isn't there already
        const th = String((b.peek as J)[srv] || ''); if (!th) { out[srv] = { ok: true, skip: true }; continue; }
        if (!/^\d{17,20}$/.test(th)) throw new Fail(400, 'peek');
        const c = await dc('/channels/' + th, { headers: H }); if (c.parent_id !== f.ch) throw new Fail(400, 'peek: that thread is not in this forum');
        const ms = ((await dc(`/channels/${th}/messages?limit=50`, { headers: H })) as J[]).reverse();
        out[srv] = { ok: true, name: c.name, msgs: ms.map(m => ({ id: m.id, by: m.author?.id, at: m.timestamp, text: String(m.content || '').slice(0, 80), pics: ((m.attachments || []) as J[]).map(a => ({ name: a.filename, w: a.width, h: a.height, size: a.size, url: a.url })) })) }; continue;
      }
      if (b.dry) {
        const me = (await dc('/users/@me', { headers: H })).id, roles = await dc(`/guilds/${f.guild}/roles`, { headers: H }), mine = (await dc(`/guilds/${f.guild}/members/${me}`, { headers: H })).roles;
        const cant = missing(f.guild, roles, mine, me, ch.permission_overwrites || []);
        out[srv] = { ok: !cant.length, cant, name: ch.name, type: ch.type, forum, needTag, tags: tags.map(t => t.name), tag: tag?.name || null }; continue;
      }
      // Blue, 28 Dec: "alliance tech guide should go into r4 guides". remove: true takes a guide's post down (the whole thread) once it
      // has moved, and forgets its row. Only a post this bot made in this forum, and never one where anyone else has written.
      if (b.remove) {
        const row = (cfg.done || {})[id] || {}, st = row[slot(srv)];
        if (!st?.th || st.head || st.into) { out[srv] = { ok: true, removed: false }; continue; }
        if ((await dc('/channels/' + st.th, { headers: H })).parent_id !== f.ch) throw new Fail(400, 'remove: that thread is not in this forum');
        const me = (await dc('/users/@me', { headers: H })).id, ms = (await dc(`/channels/${st.th}/messages?limit=100`, { headers: H })) as J[];
        const others = ms.filter(x => x.author?.id !== me).length;
        if (others || ms.length >= 100) throw new Fail(409, `remove: ${others} messages from others in the thread, so it stays up`);
        await dc('/channels/' + st.th, { method: 'DELETE', headers: H });
        delete row[slot(srv)]; cfg.done[id] = row; await saveDone(id, cfg);
        out[srv] = { ok: true, removed: true }; continue;
      }
      if (b.adopt) { // a row lost to the old whole-store saves: the posts are up, so find them and write the row back. Posts nothing.
        const done = ((cfg.done ||= {})[id] ||= {}), st = (done[slot(srv)] ||= {}), th = String(b.adopt[slot(srv)] || '');
        if (!st.th) {
          if (!forum || !/^\d{17,20}$/.test(th)) throw new Fail(400, 'adopt: give the thread id for ' + slot(srv));
          if ((await dc('/channels/' + th, { headers: H })).parent_id !== f.ch) throw new Fail(400, 'adopt: that thread is not in this forum');
          const me = (await dc('/users/@me', { headers: H })).id, num = (x: J) => BigInt(x.id);
          const ms = ((await dc(`/channels/${th}/messages?limit=20`, { headers: H })) as J[]).filter(x => x.author?.id === me && (x.attachments || []).length).sort((x, y) => (num(x) < num(y) ? -1 : 1));
          if (ms.length !== imgs.length) throw new Fail(400, `adopt: ${ms.length} pictures in the thread, expected ${imgs.length}`);
          st.th = th; imgs.forEach((u, i) => { const [pk, ik] = KEY(i); st[pk] = ms[i].id; st[ik] = u; });
          await saveDone(id, cfg);
        }
        out[srv] = { ok: true, adopted: true, link: `https://discord.com/channels/${f.guild}/${st.th}` }; continue;
      }
      if (needTag && !tag) throw new Fail(400, 'This forum needs one of its tags: ' + tags.map(t => t.name).join(', '));
      const done = ((cfg.done ||= {})[id] ||= {}), st = (done[slot(srv)] ||= {});
      // what each page needs: post it (not up yet), swap it (an updated guide: same message, new picture) or nothing
      const todo = imgs.map((u, i) => { const [pk, ik] = KEY(i); return !st[pk] ? 'post' : replace && st[ik] !== u ? 'swap' : ''; });
      for (let i = 0; i < imgs.length; i++) if (todo[i] && !pics[i]) { // every picture is fetched before anything is posted
        const r = await fetch(imgs[i]);
        if (!r.ok) throw new Fail(400, `picture ${i + 1}: ${r.status}`);
        pics[i] = await r.blob();
      }
      const into = String((b.into || {})[slot(srv)] || '');
      if (!st.th && into) { // 28 Dec: Blue's Coachman guide was already up in PRSM's forum, so the new picture goes under it
        if (!forum || !/^\d{17,20}$/.test(into) || (await dc('/channels/' + into, { headers: H })).parent_id !== f.ch) throw new Fail(400, 'into: that thread is not in this forum');
        st.th = into; st.into = true; await saveDone(id, cfg);
      }
      if (!st.th) {
        if (forum) st.th = (await dc(`/channels/${f.ch}/threads`, say({ name: title, message: { content: '↓', allowed_mentions: { parse: [] } }, ...(tag ? { applied_tags: [tag.id] } : {}) }))).id;
        else { st.head = (await dc(`/channels/${f.ch}/messages`, say({ content: title + '\n↓' }))).id; st.th = f.ch; }
        await saveDone(id, cfg);
      }
      for (let i = 0; i < imgs.length; i++) { // page 1, then page 2
        const [pk, ik] = KEY(i);
        if (todo[i] === 'post') st[pk] = (await upload(i, `/channels/${st.th}/messages`, 'POST')).id;
        else if (todo[i] === 'swap') { await upload(i, `/channels/${st.th}/messages/${st[pk]}`, 'PATCH'); st.swapped = new Date().toISOString(); }
        else continue;
        st[ik] = imgs[i]; await saveDone(id, cfg);
      }
      if (text && !st.txt) { st.txt = (await dc(`/channels/${st.th}/messages`, say({ content: text }))).id; await saveDone(id, cfg); }
      out[srv] = { ok: true, link: `https://discord.com/channels/${f.guild}/${st.th}` + (st.head ? '/' + st.head : '') };
    } catch (e) { out[srv] = { ok: false, err: (e as Error).message }; } // one server failing never stops the other
  }
  return out;
}

Deno.serve(async (req: Request) => {
  const json = (v: J, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
  try {
    if (req.method !== 'POST') throw new Fail(405, 'post only');
    const cfg = await kvGet('guidepost'), key = req.headers.get('x-guidepost') || '';
    if (!cfg || typeof cfg.secret !== 'string' || cfg.secret.length < 32 || key !== cfg.secret) throw new Fail(401, 'no');
    const tok = ((await kvGet('dcapp')) || {}).tok;
    if (!tok) throw new Fail(500, 'The bot has no saved login.');
    return json(await run(await req.json(), cfg, tok));
  } catch (e) { return json({ err: (e as Error).message }, e instanceof Fail ? e.code : 500); }
});
