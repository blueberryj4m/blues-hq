// The how-to wiki poster (server/howtopost) with a stand-in Discord. Run: node --experimental-strip-types t/howtopost.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
let handler; const env = { SUPABASE_URL: 'https://sb.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' };
globalThis.Deno = { env: { get: k => env[k] }, serve: h => { handler = h; } };
const S = 's'.repeat(40), C = 'a'.repeat(40), kv = { guidepost: { secret: S }, dcapp: { tok: 'T0K' } }, calls = []; let n = 100, breakAt = null, slow = 1, page = null;
globalThis.fetch = async (u, i = {}) => { u = String(u); const J = (v, s = 200) => new Response(JSON.stringify(v), { status: s });
  if (u.startsWith('https://sb.test')) { assert.equal(i.headers.apikey, 'sb_secret_x'); if (i.method === 'POST') { const b = JSON.parse(i.body); kv[b.k] = b.v; return new Response('', { status: 201 }); } const k = /k=eq\.(\w+)/.exec(u)[1]; return J(kv[k] ? [{ v: JSON.parse(JSON.stringify(kv[k])) }] : []); }
  if (u.startsWith('https://raw')) { const f = u.split(C + '/')[1]; assert.ok(f, u); if (page && f.endsWith('.json')) return J(page); return new Response(fs.readFileSync(new URL('../' + f, import.meta.url))); }
  assert.equal(i.headers.authorization, 'Bot T0K'); const p = u.replace('https://discord.com/api/v10', '');
  if (!i.method) return J({ name: 'notices', type: 15, flags: 0, available_tags: [{ id: '7', name: 'App' }] });
  if (slow-- > 0) return J({ retry_after: 0.01 }, 429);
  const b = i.body instanceof FormData ? { ...JSON.parse(i.body.get('payload_json')), file: i.body.get('files[0]')?.name } : JSON.parse(i.body);
  if (breakAt && breakAt(b)) return J({ message: 'no' }, 500);
  calls.push({ p, m: i.method, b }); return J({ id: i.method === 'PATCH' ? p.split('/').pop() : String(++n) }); };
await import('../server/howtopost/index.ts');
const go = async (b, k = S) => { const r = await handler(new Request('https://x/', { method: 'POST', headers: { 'x-guidepost': k }, body: JSON.stringify(b) })); return [r.status, await r.json()]; };
assert.equal((await go({ set: 'howto', srv: '376', commit: C }, 'bad'))[0], 401);
assert.equal((await go({ set: 'howto', srv: '999', commit: C }))[0], 400); assert.equal((await go({ set: 'howto', srv: '376', commit: 'main' }))[0], 400);
assert.equal((await go({ set: 'howto', srv: '376', dry: true }))[1].forum, true); assert.equal(calls.length, 0);
for (const [set, ch] of [['howto', { 376: '1585166466947489862', 402: '1584329260024471684' }], ['lead', { 376: '1580358642090246424', 402: '1580214319998697502' }]]) for (const srv of ['376', '402']) {
  if (!fs.existsSync(new URL(`../howto/discord/${set}-${srv}.json`, import.meta.url))) continue;
  const D = JSON.parse(fs.readFileSync(new URL(`../howto/discord/${set}-${srv}.json`, import.meta.url))); calls.length = 0;
  // stops partway: the next call carries on from there and posts nothing twice
  const at = D.msgs[4].text; breakAt = b => b.content === at; let r = await go({ set, srv, commit: C }); assert.equal(r[0], 502); breakAt = null;
  r = await go({ set, srv, commit: C }); assert.ok(r[1].ok, JSON.stringify(r));
  assert.equal(calls[0].p, `/channels/${ch[srv]}/threads`); assert.equal(calls[0].b.name, D.title); assert.equal(calls[0].b.message.content, '↓');
  const posts = calls.filter(c => c.m === 'POST').slice(1); assert.ok(posts[0].b.embeds && !/discord\.com/.test(posts[0].b.embeds[0].description));
  assert.deepEqual(posts.slice(1).map(c => c.b.content), D.msgs.map(m => m.text)); assert.deepEqual(posts.slice(1).map(c => c.b.file || null), D.msgs.map(m => m.pic ? m.pic.split('/').pop() : null));
  assert.ok(posts.every(c => c.b.allowed_mentions.parse.length === 0 && (c.b.content || '').length <= 2000));
  const last = calls.at(-1), d = last.b.embeds[0].description; assert.equal(last.m, 'PATCH'); assert.equal((d.match(/discord\.com\/channels/g) || []).length, D.msgs.length); assert.ok(d.length <= 4096 && !/\{\{/.test(d), String(d.length));
  const c0 = calls.length; r = await go({ set, srv, commit: C, replace: true }); assert.deepEqual(r[1].did, []); assert.equal(calls.length, c0);
  // one page changed: only that message is edited, and only with replace
  page = { ...D, msgs: D.msgs.map((m, i) => i === 2 ? { ...m, text: 'new words', sum: 'x' } : m) };
  r = await go({ set, srv, commit: C }); assert.equal(calls.length, c0); r = await go({ set, srv, commit: C, replace: true }); assert.deepEqual(r[1].did, ['swapped ' + D.msgs[2].id]);
  assert.equal(calls.at(-1).m, 'PATCH'); assert.ok(calls.at(-1).p.endsWith('/' + kv[`howtopost_${set}_${srv}`].msgs[D.msgs[2].id].m)); page = null;
  console.log('ok', set, srv, D.msgs.length, 'pages, contents', d.length, 'characters');
}
