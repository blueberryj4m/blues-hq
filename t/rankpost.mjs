// DEN's weekly rankings poster (server/rankpost) with a stand-in Discord. Run: node --experimental-strip-types t/rankpost.mjs
import assert from 'node:assert/strict';
let handler; const env = { SUPABASE_URL: 'https://sb.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' };
globalThis.Deno = { env: { get: k => env[k] }, serve: h => { handler = h; } };
const S = 's'.repeat(40), sent = []; let kv, week, n = 100, down = false;
const real = Date.now; let clock = 0; Date.now = () => clock;
const at = s => Date.parse(s.replace(' ', 'T') + ':00Z') + 2 * 36e5; // server time
globalThis.fetch = async (u, i = {}) => { u = String(u); const J = (v, s = 200) => new Response(JSON.stringify(v), { status: s });
  if (u.includes('/rest/v1/docs')) return J([{ v: { w: week } }]);
  if (u.startsWith('https://sb.test')) { if (i.method === 'POST') { const b = JSON.parse(i.body); kv[b.k] = b.v; return new Response('', { status: 201 }); } const k = /k=eq\.(\w+)/.exec(u)[1]; return J(k in kv ? [{ v: kv[k] }] : []); }
  assert.equal(i.headers.authorization, 'Bot T0K'); if (i.method === 'GET') return J({ name: 'rankings' });
  if (down) return J({ message: 'no' }, 500);
  sent.push({ m: i.method, u, ...JSON.parse(i.body) }); return J({ id: String(++n) }); };
await import('../server/rankpost/index.ts');
const rows = 'GOD DEN ONE RAC ASS WTF FIRE APEX Lazy BITE XAOC THC PHO FOX SHDW mvDX'.split(' ').map((a, i) => [a, 4012920563 - i * 12e7]);
const D = (got, board, king = 'GOD', wars = ['2026-12-26', '2026-12-12']) => ({ at: at(board) / 1e3, got: at(got) / 1e3, king, rows, wars });
const reset = () => { kv = { guidepost: { secret: S }, dcapp: { tok: 'T0K' }, dc_on: '1' }; week = {}; sent.length = 0; };
const go = async (t, b = {}, k = S) => { clock = at(t); const r = await handler(new Request('https://x/', { method: 'POST', headers: { 'x-guidepost': k }, body: JSON.stringify(b) })); return [r.status, await r.json()]; };
const why = async (t, b) => (await go(t, b))[1].why;

reset(); assert.equal((await go('2026-12-27 00:07', {}, 'bad'))[0], 401);
assert.match(await why('2026-12-27 00:07'), /missing/);
kv.ranks376 = D('2026-12-25 22:00', '2026-12-25 21:00'); assert.match(await why('2026-12-27 00:07'), /after Saturday/);
kv.ranks376 = D('2026-12-26 22:00', '2026-12-25 05:06'); assert.match(await why('2026-12-27 00:07'), /newer numbers/);
kv.ranks376 = D('2026-12-26 22:00', '2026-12-26 05:06');
assert.match(await why('2026-12-26 23:59'), /waiting for Sunday/);
kv.dc_on = '0'; assert.match(await why('2026-12-27 00:07'), /paused/); kv.dc_on = '1';
let r = await go('2026-12-27 00:07', { dry: true }); assert.equal(r[1].post, true); assert.equal(sent.length, 0);
down = true; assert.equal((await go('2026-12-27 00:07'))[0], 502); down = false; assert.equal(kv.rankpost376.day, undefined);
r = await go('2026-12-27 01:07'); assert.equal(r[1].post, true); assert.equal(sent.length, 1); console.log(sent[0].content);
assert.deepEqual(sent[0].allowed_mentions, { parse: [] }); assert.ok(sent[0].content.length < 2000 && !/Former|Next King/.test(sent[0].content) && /\*\*16\.\*\* mvDX/.test(sent[0].content));
assert.match(await why('2026-12-27 02:07'), /already/); assert.equal(sent.length, 1);
r = await go('2026-12-27 03:07', { replace: true }); assert.equal(r[1].replaced, true); assert.equal(sent[1].m, 'PATCH'); assert.ok(sent[1].u.endsWith('/' + kv.rankpost376.msg));
// no KvK on 2 Jan: the last post stands. A leader's KvK opponent counts too, in case the tracker is slow to list the battle
kv.ranks376 = D('2027-01-02 22:00', '2027-01-02 05:06', 'WTF'); assert.match(await why('2027-01-03 00:07'), /no KvK/); assert.equal(sent.length, 2);
week = { '2026-12-28': { kvs: '371', nokvk: true } }; assert.match(await why('2027-01-03 00:07'), /no KvK/);
week = { '2026-12-28': { kvs: '371', nokvk: false }, '2027-01-04': { royal: 'DEN' } };
r = await go('2027-01-04 09:07'); assert.equal(r[1].week, '2027-01-03'); assert.match(sent[2].content, /Former King:\*\* GOD\n\*\*Current King:\*\* WTF\n\*\*Next King:\*\* DEN/);
await go('2027-01-05 09:07', { replace: true }); assert.match(sent[3].content, /Former King:\*\* GOD/); // still there when this week's post is rewritten
kv.ranks376 = D('2027-01-09 22:00', '2027-01-09 05:06', 'WTF', ['2027-01-09']); assert.match(await why('2027-01-06 09:07'), /already/);
assert.match(await why('2027-01-13 09:07'), /waiting for Sunday/); // too late in the week
kv.ranks376.rows = [...rows].reverse(); assert.match(await why('2027-01-10 09:07'), /order/);
Date.now = real; console.log('ok');
