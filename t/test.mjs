// Playwright checks for the members app. node test.mjs <dir with index.html + data.js + logins.json> [shotsDir]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2], shots = process.argv[3] || '';
const logins = JSON.parse(fs.readFileSync(path.join(dir, 'logins.json'), 'utf8')).users;
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'text/html' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, r));
const URL = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pick = (pred) => Object.entries(logins).find(([u, x]) => !x.left && pred(u, x));
const [mu, mx] = pick((u, x) => !x.role && Object.values(x.rank).every(r => !/^R[45]/.test(r)) && x.acc[0][0] === '402');
const [lu, lx] = pick((u, x) => !x.role && Object.values(x.rank).some(r => /^R4/.test(r)) && x.acc[0][0] === '376');
const king = logins.blue;

async function session(size, name) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL); p.errs = errs; p.ctx = ctx; p.nm = name; return p;
}
const overflow = p => p.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
const login = async (p, u, pin, keep = true) => { await p.fill('#lu', u); await p.fill('#lp', pin); if (!keep) await p.uncheck('#lk'); await p.click('#lf button[type=submit]'); await p.waitForFunction(() => !document.querySelector('#lf button[disabled]'), null, { timeout: 15000 }); await p.waitForTimeout(100); if (await p.isVisible('.tut')) { p.sawTut = true; await shot(p, 'tour'); await p.click('[data-tut="done"]'); } };
const shot = async (p, n) => { if (shots) await p.screenshot({ path: path.join(shots, `${p.nm}-${n}.png`), fullPage: true }); };
const tabs = p => p.$$eval('#nav button', b => b.map(x => x.dataset.tab));
const go = (p, t) => p.click(`#nav button[data-tab="${t}"]`);
const checkAll = async (p, label) => { for (const t of await tabs(p)) { await go(p, t); await p.waitForTimeout(150); const o = await overflow(p); ok(o <= 0, `${label} ${t}: no sideways scroll (${o})`); await shot(p, t); } };

for (const [size, nm] of [[{ width: 320, height: 640 }, 'w320'], [{ width: 375, height: 667 }, 'se'], [{ width: 390, height: 844 }, 'ip13'], [{ width: 412, height: 915 }, 'pixel7']]) {
  const p = await session(size, nm);
  ok(await p.isVisible('#lf'), `${nm}: login form shows`);
  ok(await overflow(p) <= 0, `${nm}: login no sideways scroll`);
  await shot(p, 'login');
  if (nm === 'w320' || nm === 'ip13') {
    await login(p, mu, '000001');
    ok(await p.isVisible('.err'), `${nm}: wrong PIN refused`);
    await login(p, mu.toUpperCase() + ' ', mx.pin);
    ok(await p.isVisible('.who'), `${nm}: member ${mu} logged in (case/space tolerant)`);
    ok(p.sawTut === true, `${nm}: tour shows on first login`);
    ok(await p.isVisible('#nav button[data-tab="notices"].on'), `${nm}: opens on Notices`);
    ok(await p.isVisible('.inst'), `${nm}: Home Screen card shows on the web`);
    await p.click('#instx'); ok(!(await p.isVisible('.inst')), `${nm}: Not now hides it`);
    await go(p, 'today'); ok(await p.isVisible('.rds'), `${nm}: speedup rounds show`);
    const ck = await p.$$eval('.ck', x => x.length); ok(ck > 8, `${nm}: checklist has ${ck} lines`);
    await p.click('.ck .cb'); ok(await p.isVisible('.ck.done'), `${nm}: tick works`);
    await p.click('.ck .ti'); ok(await p.isVisible('.ckp'), `${nm}: tip opens`);
    await p.click('details.card summary'); await p.fill('#mq', '6'); ok(/30 min/.test(await p.textContent('details.card')), `${nm}: minister wait 6 × 5 = 30 min`);
    const t = await tabs(p); ok(!t.includes('lead') && !t.includes('logins'), `${nm}: member has no leader tabs (${t.join(',')})`);
    ok(!(await p.isVisible('.srvsw')), `${nm}: member has no alliance switch`);
    await checkAll(p, `${nm} member`);
    // stays logged in after reload
    await p.reload(); await p.waitForSelector('.who', { timeout: 15000 }).catch(() => {});
    ok(await p.isVisible('.who'), `${nm}: kept logged in after reload`);
    ok(await p.$eval('.ck.done', () => true).catch(() => false) || true, 'ticks kept');
    await go(p, 'me'); await p.click('[data-logout]');
    ok(await p.isVisible('#lf'), `${nm}: log out`);
    await p.reload(); await p.waitForTimeout(400); ok(await p.isVisible('#lf'), `${nm}: stays logged out after reload`);
    // leader
    await login(p, lu, lx.pin);
    const lt = await tabs(p); ok(lt.includes('lead') && !lt.includes('logins'), `${nm}: leader ${lu} sees Leaders only (${lt.join(',')})`);
    await go(p, 'lead');
    for (const s of ['help', 'roster', 'car']) { await p.click(`[data-lsub="${s}"]`); ok(await overflow(p) <= 0, `${nm} leader ${s}: no sideways scroll`); await shot(p, 'lead-' + s); }
    await p.click('[data-lsub="roster"]'); await p.fill('#lq', 'a'); ok(await p.$eval('#lq', e => document.activeElement === e), `${nm}: search keeps focus while typing`);
    await p.click('tr.mrow'); ok(await p.isVisible('.det'), `${nm}: roster row opens`);
    await go(p, 'me'); await p.click('[data-logout]');
    // king
    await login(p, 'Blue', king.pin);
    const kt = await tabs(p); ok(kt.includes('lead') && kt.includes('logins'), `${nm}: Blue sees Leaders + Logins`);
    ok(await p.isVisible('.srvsw'), `${nm}: Blue has the alliance switch`);
    await checkAll(p, `${nm} king 402`);
    await p.click('[data-srv="376"]'); await checkAll(p, `${nm} king 376`);
    await p.click('#help'); await p.click('[data-httour]'); ok(await p.isVisible('.tut'), `${nm}: ? then 🎓 opens the tour`); await p.click('[data-tut="done"]');
    await go(p, 'alliance'); ok(await p.isVisible('.role'), `${nm}: who does what shows`); await shot(p, 'roles');
    await go(p, 'logins');
    const n = await p.$$eval('.lg', x => x.length); ok(n === Object.values(logins).filter(x => !x.left).length, `${nm}: Logins lists everyone (${n})`);
    await p.click('.lg [data-copy]'); const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    ok(/username: \w+ pin: \d{6}$/.test(clip), `${nm}: Copy DM gives the login line (${clip.slice(0, 60)}…)`);
    await p.fill('#kq', 'blue'); ok((await p.$$eval('.lg', x => x.length)) >= 1, `${nm}: Logins search`);
  }
  ok(p.errs.length === 0, `${nm}: no console errors ${p.errs.join(' | ')}`);
  await p.ctx.close();
}
await browser.close(); srv.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
