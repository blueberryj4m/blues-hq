// Opens the made-up app (demo.mjs) in a phone-sized browser with the demo's clock.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const AND_UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
let B = null;
export const browser = async () => B || (B = await chromium.launch());
// the look's web fonts, kept on disk (fonts: folder with g.css and the woff2 files it names)
async function fonts(ctx, dir) {
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(dir, 'g.css'), 'utf8') }));
  await ctx.route(/fonts\.gstatic\.com/, r => { const f = path.join(dir, r.request().url().split('/').pop()); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }) : r.abort(); });
}
export async function openPhone(D, { w = 390, h = 844, scale = 2, app = true, ios = true, tz = 'America/New_York', push = true, dev = {}, fontDir = '/tmp/fonts' } = {}) {
  const ctx = await (await browser()).newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, serviceWorkers: 'block', timezoneId: tz, locale: 'en-US', userAgent: ios ? IOS_UA : AND_UA, hasTouch: true });
  await fonts(ctx, fontDir);
  await ctx.addInitScript(({ t0, app, ios, push, dev }) => {
    const RD = Date, OFF = t0 - RD.now(); window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + OFF); } static now() { return RD.now() + OFF; } };
    if (app) { try { Object.defineProperty(navigator, 'standalone', { value: true }); } catch {} const mm = window.matchMedia.bind(window); window.matchMedia = q => /standalone/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : mm(q); }
    Object.defineProperty(navigator, 'platform', { value: ios ? 'iPhone' : 'Linux armv8l' });
    try { if (!localStorage.getItem('allianceapp.v1')) localStorage.setItem('allianceapp.v1', JSON.stringify({ tut: 1, tutl: 1, ...(push ? { push: { on: 1, topics: ['urgent', 'news', 'duel', 'caravan', 'cheese', 'elixir'] } } : {}), ...dev })); } catch {}
  }, { t0: D.t0, app, ios, push, dev });
  const answer = fn => async rt => { const body = JSON.parse(rt.request().postData() || '{}');
    try { await rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fn(body)) }); } catch (e) { await rt.fulfill({ status: e.code || 500, contentType: 'application/json', body: JSON.stringify({ err: e.message }) }); } };
  await ctx.route('**/functions/v1/api', answer(D.handle)); await ctx.route('**/functions/v1/events', answer(D.ehandle)); await ctx.route('**/functions/v1/discord', answer(D.dhandle));
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(D.url); await p.evaluate(() => document.fonts.ready); return p;
}
export async function login(p, D, u) { await p.fill('#lu', u); await p.fill('#lp', D.mem[u].pin); await p.click('#lf button[type=submit]'); await p.waitForSelector('#nav button'); await p.waitForTimeout(500); }
export async function go(p, tab, sub, tool) { // tool: one of the tiles on the Leaders tab
  await p.click(`#nav [data-tab="${tab}"]`); await p.waitForTimeout(300);
  const later = await p.$('#undpop [data-undpop], #panpop [data-undpop]'); if (later) { await later.click(); await p.waitForTimeout(200); }
  if (sub) { await p.click(`.subnav [data-sub="${tab}|${sub}"]`); await p.waitForTimeout(400); }
  if (tool) { await p.click(`[data-lsub="${tool}"]`); await p.waitForTimeout(400); }
}
