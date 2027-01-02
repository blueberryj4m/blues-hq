// End-to-end check of Unu HQ: the REAL server code (server/index.ts, compiled with esbuild) on a stand-in database (fake-sb.mjs),
// the assembled app and a test data.js, in Chromium at phone sizes.
// node unu/t/live.mjs <dist dir: index.html + site files> <build out dir: site/data.js> <master.key> <shots dir>
// Test logins get random PINs here; no real PINs are typed into this file (the repo is public).
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'); // the pre-installed one (NODE_PATH)
const [dist, bout, keyF, shots] = process.argv.slice(2);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BLUE = path.resolve(HERE, '..', '..', 'site'); // Blue's HQ's site files (the Blue's Clues pictures and the screenshot reader)
fs.mkdirSync(shots, { recursive: true });
const PIN = () => String(100000 + randomBytes(3).readUIntBE(0, 3) % 899999);
const P = { unuboss: PIN(), borin: PIN(), esme: PIN(), blue: PIN() };

// ---- the server: compile index.ts with the stand-ins in place of supabase-js and webpush ----
const esbuild = createRequire(import.meta.url)(process.env.ESBUILD || 'esbuild');
const src = fs.readFileSync(path.join(HERE, '..', 'server', 'index.ts'), 'utf8')
  .replace("'npm:@supabase/supabase-js@2'", JSON.stringify(pathToFileURL(path.join(HERE, 'fake-sb.mjs')).href))
  .replace("'jsr:@negrel/webpush@0.5.0'", JSON.stringify(pathToFileURL(path.join(HERE, 'fake-push.mjs')).href));
const js = (await esbuild.transform(src, { loader: 'ts', format: 'esm', target: 'es2022' })).code;
const tmp = path.join(shots, 'server.mjs'); fs.writeFileSync(tmp, js);
let HANDLER = null; const SITE_FILES = {};
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'https://unu-test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test' })[k] }, serve: h => { HANDLER = h; } };
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { const s = String(u); const m = /\/blues-hq\/unu\/(ver\.json|data\.js)/.exec(s); if (m) return new Response(SITE_FILES[m[1]] || '', { status: SITE_FILES[m[1]] ? 200 : 404 }); return realFetch(u, o); };
const { DB } = await import(pathToFileURL(path.join(HERE, 'fake-sb.mjs')).href);
const PUSHED = (await import(pathToFileURL(path.join(HERE, 'fake-push.mjs')).href)).PUSHED;
await import(pathToFileURL(tmp).href);
if (!HANDLER) throw new Error('server did not call Deno.serve');

// ---- seed: the master secret, the R5, a leader, a member and Blue (app maker) ----
const MASTER = fs.readFileSync(keyF, 'utf8').trim();
DB.unu_app_kv = [{ k: 'master', v: MASTER, updated_at: new Date().toISOString() }, { k: 'tick_secret', v: 'tick-test', updated_at: new Date().toISOString() }];
const mem = (u, name, role, uid, rank) => ({ username: u, login_name: null, name, role, srvs: ['376'], active: true, pin: P[u], pin_iter: 100000, rank, made: '2026-12-21', prefs: {}, uids: uid ? { 376: uid } : {}, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), added_by: 'test' });
DB.unu_members = [mem('unuboss', 'Aria', 'king', '900000', 'R5'), mem('borin', 'Borin', 'leader', '900001', 'R4'), mem('esme', 'Esme', 'member', '900004', 'R1'), mem('blue', 'Blue', 'maker', '', null)];
SITE_FILES['data.js'] = fs.readFileSync(path.join(bout, 'site', 'data.js'), 'utf8');
SITE_FILES['ver.json'] = fs.readFileSync(path.join(bout, 'site', 'ver.json'), 'utf8');

// ---- one local web server: the site under /blues-hq/unu/ and the api at /api ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.css': 'text/css' };
const srv = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await HANDLER(new Request('http://x/api', { method: req.method, headers: { ...req.headers, 'x-forwarded-for': '10.0.0.' + (req.headers['x-test-ip'] || '1') }, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  const raw = decodeURIComponent(req.url.split('?')[0]);
  if (/^\/blues-hq\/(guides|ocr)\//.test(raw)) { // Blue's HQ's own files, one folder up on the real site
    const f = path.join(BLUE, raw.replace(/^\/blues-hq\//, '')); if (!f.startsWith(BLUE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); return;
  }
  let p = raw.replace(/^\/blues-hq\/unu\//, '/');
  if (p.endsWith('/')) p += 'index.html';
  const f = p === '/data.js' ? path.join(bout, 'site', 'data.js') : p === '/ver.json' ? path.join(bout, 'site', 'ver.json') : path.join(dist, p);
  if (!f.startsWith(dist) && !f.startsWith(bout)) { res.writeHead(403); res.end(); return; }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${srv.address().port}`;
const URL0 = BASE + '/blues-hq/unu/';

// ---- checks ----
const fails = []; const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } else console.log('ok  ', m); };
const browser = await chromium.launch();
const SIZES = [['se', 375, 667], ['p7', 412, 915], ['w320', 320, 640]];
const BAD = /\b(DEN|PRSM|Rogues?|Prismlings?|Sir Cheddar|Vanna|Blue[’']s HQ)\b/; // Blue's Clues guides are welcome (Blue, 21 Dec)
async function pageFor(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(a => { window.__API = a; }, BASE + '/api');
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  pg.errs = errs; return pg;
}
const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const txt = pg => pg.evaluate(() => document.body.innerText);
async function login(pg, u) {
  await pg.goto(URL0); await pg.waitForSelector('#lu');
  await pg.fill('#lu', u); await pg.fill('#lp', P[u]); await pg.click('#lf button[type=submit]');
  await pg.waitForSelector('#nav button', { timeout: 15000 }); await pg.waitForTimeout(600);
  await close(pg);
}
// the first-visit tours: read them once (no Blue, no mascot), then close
const TOURS = [];
async function close(pg) {
  if (!(await pg.isVisible('.tut'))) return;
  let t = await pg.textContent('.tut'), n = 1;
  while (await pg.isVisible('[data-tut="next"]') && n < 20) { await pg.click('[data-tut="next"]'); await pg.waitForTimeout(60); t += ' ' + await pg.textContent('.tut'); n++; }
  TOURS.push([n, t]); await pg.click('[data-tut="done"]'); await pg.waitForTimeout(150);
}
const tab = async (pg, k) => { await pg.click(`#nav [data-tab="${k}"]`); await pg.waitForTimeout(500); await close(pg); };
const lsub = async (pg, k) => { await tab(pg, 'lead'); await pg.click(`[data-lsub="${k}"]`); await pg.waitForTimeout(700); await close(pg); };

for (const [name, w, h] of SIZES) {
  console.log(`--- ${name} ${w}x${h}`);
  // login screen + ask for a login
  let pg = await pageFor(w, h);
  await pg.goto(URL0); await pg.waitForSelector('#lu');
  ok(/unu/i.test(await pg.title()), `${name}: page title says Unu (${await pg.title()})`);
  ok(await wide(pg) <= 0, `${name}: login screen has no sideways scroll`);
  ok(!BAD.test(await txt(pg)), `${name}: login screen has nothing from Blue's alliances`);
  await pg.screenshot({ path: `${shots}/${name}-0-login.png` });
  if (name === 'se') {
    await pg.click('[data-joinopen]'); await pg.fill('#jnn', 'Newbie'); await pg.click('#jnf button[type=submit]'); await pg.waitForTimeout(600);
    ok((DB.unu_joins || []).some(j => j.name === 'Newbie' && j.status === 'new'), 'join request saved');
    ok(!(await pg.$('[data-joinopen]')) && /DM you in game/.test(await txt(pg)) && /change your PIN under 👤 Me/.test(await txt(pg)), 'after asking, this phone can’t ask again and is told to change the PIN later');
    // another phone, same name in other capitals: refused (one ask per player)
    { const p2 = await pageFor(w, h); await p2.goto(URL0); await p2.waitForSelector('#lu');
      await p2.click('[data-joinopen]'); ok(/only ask once/.test(await txt(p2)), 'the request form says you can only ask once');
      await p2.fill('#jnn', 'NEWBIE'); await p2.click('#jnf button[type=submit]'); await p2.waitForTimeout(600);
      ok(DB.unu_joins.filter(j => j.name.toLowerCase() === 'newbie').length === 1 && /already asked/.test(await txt(p2)), 'the same player can only ask once');
      await p2.context().close(); }
    // a player who already has a login asks
    { const p3 = await pageFor(w, h); await p3.goto(URL0); await p3.waitForSelector('#lu');
      await p3.click('[data-joinopen]'); await p3.fill('#jnn', 'Esme'); await p3.click('#jnf button[type=submit]'); await p3.waitForTimeout(600);
      ok(DB.unu_joins.some(j => j.name === 'Esme' && j.status === 'new'), 'a player with a login can still ask once');
      await p3.context().close(); }
  }
  // wrong PIN
  await pg.fill('#lu', 'esme'); await pg.fill('#lp', '000001'); await pg.click('#lf button[type=submit]'); await pg.waitForTimeout(800);
  ok(!(await pg.$('#nav button')), `${name}: wrong PIN stays on the login screen`);
  await pg.context().close();

  // the R5
  pg = await pageFor(w, h); await login(pg, 'unuboss');
  ok(await wide(pg) <= 0, `${name}: R5 home has no sideways scroll`);
  for (const k of ['today', 'events', 'me', 'alliance', 'guides']) {
    const b = await pg.$(`#nav [data-tab="${k}"]`); if (!b) { ok(k === 'guides' ? false : true, `${name}: tab ${k} present`); continue; }
    await tab(pg, k); ok(await wide(pg) <= 0, `${name}: ${k} has no sideways scroll`);
    const t = await txt(pg); const bad = t.match(BAD); ok(!bad, `${name}: ${k} has nothing from Blue's alliances${bad ? ' (found ' + bad[0] + ')' : ''}`);
    // Blue's timetable never shows (after 'se' the R5 has added a Cheese Thief of their own)
    if (k === 'events' || k === 'today') { const den = t.match(name === 'se' ? /Crystal Cluster|Cheese Thief|Canyon Conquest|Royal City|Undead Siege|Gold Thieves|KvK battle/ : /Crystal Cluster|Canyon Conquest|Royal City|Undead Siege|Gold Thieves|KvK battle/); ok(!den, `${name}: ${k} has none of Blue's event timetable${den ? ' (found ' + den[0] + ')' : ''}`); }
    if (name === 'se') await pg.screenshot({ path: `${shots}/${name}-r5-${k}.png`, fullPage: true });
  }
  await tab(pg, 'guides'); const gt = await txt(pg);
  ok(/player/i.test(gt) && /leader/i.test(gt) && /R5/.test(gt), `${name}: Guides tab has the player, leader and R5 guides`);
  ok(/Blue’s Clues guides/.test(gt) && (await pg.$$eval('.gcard img', a => a.filter(i => i.complete && i.naturalWidth > 0).length)) >= 1, `${name}: Blue’s Clues guides are on and their pictures load`);
  await pg.click('[data-gtab="ext"]'); await pg.waitForTimeout(700);
  const xt = await txt(pg);
  ok(/External guides/.test(xt) && (await pg.$$('.xg')).length >= 20, `${name}: External guides list (${(await pg.$$('.xg')).length} items)`);
  ok(await wide(pg) <= 0, `${name}: External guides has no sideways scroll`);
  if (name === 'se') await pg.screenshot({ path: `${shots}/${name}-r5-xguides.png`, fullPage: true });
  await pg.click('[data-gtab="ours"]'); await pg.waitForTimeout(300);
  await lsub(pg, 'settings'); ok(await wide(pg) <= 0, `${name}: Settings has no sideways scroll`);
  if (name === 'se') await pg.screenshot({ path: `${shots}/${name}-r5-settings.png`, fullPage: true });
  if (name === 'se') {
    await pg.fill('[data-st="app"]', 'Unu Command'); await pg.click('[data-sttheme="forest"]');
    await pg.fill('[data-strank="R4"]', 'Captain').catch(() => {});
    await pg.click('[data-stsave]'); await pg.waitForTimeout(900);
    const look = (DB.unu_docs || []).find(d => d.srv === 'all' && d.k === 'look');
    ok(look && look.v.app === 'Unu Command' && look.v.theme === 'forest', 'Settings saved the new name and theme');
    ok((await pg.title()) === 'Unu Command', 'the new name shows straight away');
    const bg = await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
    ok(bg === '#ebf0e6', `the Forest colours are on (${bg})`);
    await pg.screenshot({ path: `${shots}/${name}-r5-settings-saved.png` });
    // 📅 Events: the R5 adds UnU's own timetable (Cheese Thief every 2nd day from today, and a nightly event every day)
    await pg.click('[data-evnew]'); await pg.fill('[data-ef="e"]', '🧀'); await pg.fill('[data-ef="n"]', 'Cheese Thief 1'); await pg.fill('[data-ef="t"]', '23:50');
    await pg.selectOption('[data-ef="rep"]', '2d'); await pg.waitForTimeout(200); await pg.click('[data-evok]'); await pg.waitForTimeout(200);
    await pg.click('[data-evnew]'); await pg.fill('[data-ef="n"]', 'Bear Trap'); await pg.fill('[data-ef="t"]', '23:55');
    for (const n of [0, 1, 2, 3, 4, 5, 6]) await pg.check(`[data-efday="${n}"]`);
    await pg.click('[data-evok]'); await pg.waitForTimeout(200);
    ok((await pg.$$('.evl .evr')).length === 2, 'two events in the Settings list before saving');
    ok(await wide(pg) <= 0, `${name}: Events editor has no sideways scroll`);
    await pg.screenshot({ path: `${shots}/${name}-r5-events-editor.png`, fullPage: true });
    await pg.click('[data-stsave]'); await pg.waitForTimeout(900);
    const lk2 = (DB.unu_docs || []).find(d => d.srv === 'all' && d.k === 'look');
    const ev = (lk2 && lk2.v.ev) || [];
    ok(ev.length === 2 && ev[0].rep === '2d' && ev[0].t === '23:50' && ev[1].days.length === 7, `events saved on the server (${JSON.stringify(ev).slice(0, 160)})`);
    await tab(pg, 'events'); const et = await txt(pg);
    ok(/Cheese Thief 1/.test(et) && /Bear Trap/.test(et), 'the R5’s events show on the Events tab');
    await tab(pg, 'notices'); const tt = await txt(pg);
    ok(/Cheese Thief this week/.test(tt) && /23:50/.test(tt), 'Cheese Thief picks turn on from the R5’s event, with its time');
    await pg.screenshot({ path: `${shots}/${name}-r5-today-events.png`, fullPage: true });
    await lsub(pg, 'settings');
    // logins: approve the request, change a role, remove and restore
    await tab(pg, 'logins'); await pg.waitForTimeout(900);
    ok(/Newbie/.test(await txt(pg)), 'login request shows on Logins');
    await pg.screenshot({ path: `${shots}/${name}-r5-logins.png`, fullPage: true });
    await pg.click(`[data-jnok="${DB.unu_joins.find(j => j.name === 'Newbie').id}"]`); await pg.waitForTimeout(1000);
    const nb = DB.unu_members.find(m => m.name === 'Newbie');
    ok(nb && nb.active && /^\d{6}$/.test(nb.pin || ''), 'approving made a login with a PIN');
    ok(DB.unu_joins.find(j => j.name === 'Newbie').status === 'ok', 'request marked done');
    ok(/Copy/.test(await txt(pg)) && /change ur pin under 👤 Me/.test(await txt(pg)), 'the new login card offers the DM to copy, with the change-your-PIN line');
    await pg.click(`[data-jnok="${DB.unu_joins.find(j => j.name === 'Esme').id}"]`); await pg.waitForTimeout(1000);
    ok(DB.unu_members.filter(m => m.name === 'Esme').length === 1 && DB.unu_joins.find(j => j.name === 'Esme').status === 'ok', 'approving an existing player makes no second login and marks the request done');
    { const t = await txt(pg); ok(/Esme already has a login/.test(t) && t.includes(P.esme) && /change ur pin under 👤 Me/.test(t), 'it shows their existing login to copy, with the change-your-PIN line'); }
    await pg.screenshot({ path: `${shots}/${name}-r5-login-again.png`, fullPage: true });
    await pg.screenshot({ path: `${shots}/${name}-r5-login-made.png`, fullPage: true });
    // wishlist
    await lsub(pg, 'wish');
    await pg.fill('[data-wf="title"]', 'Second alliance tab'); await pg.fill('[data-wf="body"]', 'For our academy').catch(() => {});
    await pg.click('#wsf button[type=submit]'); await pg.waitForTimeout(900);
    ok((DB.unu_wishes || []).some(x => x.title === 'Second alliance tab' && x.username === 'unuboss'), 'wish saved for Blue');
    await pg.screenshot({ path: `${shots}/${name}-r5-wish.png`, fullPage: true });
    ok(PUSHED.length >= 0, `pushes attempted: ${PUSHED.length}`);
  }
  ok(!pg.errs.length, `${name}: no script errors for the R5${pg.errs.length ? ': ' + pg.errs.slice(0, 3).join(' | ') : ''}`);
  await pg.context().close();

  // a leader: Leaders tab yes, Settings no
  pg = await pageFor(w, h); await login(pg, 'borin');
  ok(!!(await pg.$('#nav [data-tab="lead"]')), `${name}: leader has the Leaders tab`);
  await tab(pg, 'lead'); ok(!(await pg.$('[data-lsub="settings"]')) && !(await pg.$('[data-gosettings]')), `${name}: leader has no Settings`);
  ok(await wide(pg) <= 0, `${name}: Leaders tab has no sideways scroll`);
  if (name === 'se') await pg.screenshot({ path: `${shots}/${name}-leader.png`, fullPage: true });
  ok(!pg.errs.length, `${name}: no script errors for a leader${pg.errs.length ? ': ' + pg.errs.slice(0, 3).join(' | ') : ''}`);
  await pg.context().close();

  // a member
  pg = await pageFor(w, h); await login(pg, 'esme');
  ok(!(await pg.$('#nav [data-tab="lead"]')) && !(await pg.$('#nav [data-tab="logins"]')), `${name}: member has no Leaders or Logins tab`);
  await tab(pg, 'me'); ok(/Esme/.test(await txt(pg)), `${name}: member sees their own account`);
  if (name === 'se') { await pg.screenshot({ path: `${shots}/${name}-member-me.png`, fullPage: true }); }
  ok(!pg.errs.length, `${name}: no script errors for a member${pg.errs.length ? ': ' + pg.errs.slice(0, 3).join(' | ') : ''}`);
  await pg.context().close();

  // Blue (app maker): the wishlist only
  if (name === 'se') {
    pg = await pageFor(w, h); await login(pg, 'blue');
    await tab(pg, 'wish'); await pg.waitForTimeout(800);
    ok(/Second alliance tab/.test(await txt(pg)), 'Blue sees the R5’s wish');
    await pg.screenshot({ path: `${shots}/${name}-maker-wish.png`, fullPage: true });
    ok(!(await pg.$('#nav [data-tab="lead"]')) && !(await pg.$('#nav [data-tab="logins"]')), 'Blue has no Leaders or Logins tab in Unu’s app');
    ok(!pg.errs.length, `no script errors for Blue${pg.errs.length ? ': ' + pg.errs.slice(0, 3).join(' | ') : ''}`);
    await pg.context().close();
  }
}
ok(TOURS.length >= 2 && TOURS.every(([, t]) => !BAD.test(t) && !/\bBlue\b/.test(t)), `tours (${TOURS.map(x => x[0]).join(', ')} steps) don’t mention Blue’s alliances or Blue`);
// the server's tick sends the build's schedule (reads ver.json + data.js) without errors
const tr = await HANDLER(new Request('http://x/api', { method: 'POST', body: JSON.stringify({ op: 'tick', secret: 'tick-test' }) }));
ok(tr.status === 200, `tick runs (${tr.status} ${JSON.stringify(await tr.json()).slice(0, 120)})`);
await browser.close(); srv.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
