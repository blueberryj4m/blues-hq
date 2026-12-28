// Takes the how-to pictures: opens the made-up app (demo.mjs), crops the parts each page talks about and draws numbered arrows
// in the margins. The pages, their words and what each number points at are all in pages.mjs.
//   node howto/shoot.mjs [376|402|both] [page id,page id…] [lead]     (needs python3 with Pillow for the webp files)
// Pictures land in site/howto/<server>/<id>.webp. With lead at the end it takes the leaders' pages (lead-pages.mjs) as a made-up
// leader, into site/howto/lead/<server>/
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDemo, USER, LEAD } from './demo.mjs';
import { openPhone, login, go, browser } from './phone.mjs';
import { pages } from './pages.mjs';
import { leadPages } from './lead-pages.mjs';
import { mock } from './mocks.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.join(HERE, '..', 'site');
const FONTS = process.env.HOWTO_FONTS || '/tmp/fonts';
const LOOK = { 376: { al: 'DEN', mark: '#7a2e3a', t0: Date.UTC(2026, 11, 30, 16, 20) }, 402: { al: 'PRSM', mark: '#4f6245', t0: Date.UTC(2026, 11, 29, 16, 20) } };
const W = 390, M = 56, GAP = 22;

const edge = async (p, x, which) => { // a crop edge: a number, a selector, or [selector, 'top'|'bottom', offset]
  if (typeof x === 'number') return x;
  const [s, e = which, off = 0] = Array.isArray(x) ? x : [x];
  const b = await p.locator(s).first().boundingBox(); if (!b) throw new Error('no box for ' + s);
  return (e === 'top' ? b.y : b.y + b.height) + off;
};
// the numbered pictures: segs [{img, h}], marks [{n, side, x, y, w, h}] in picture coordinates
function drawing(segs, marks, col) {
  let y = 0; const parts = segs.map((s, i) => { const top = y; y += s.h + (i < segs.length - 1 && !s.glue ? GAP : 0); return `<img src="${s.img}" style="top:${top}px;height:${s.h}px">` + (i < segs.length - 1 && !s.glue ? `<i style="top:${top + s.h}px"></i>` : ''); });
  const H = y, R = 16, PAD = 20, TOP = marks.some(m => m.side === 't') ? 58 : PAD; // side t: a number above the phone, pointing down
  const aim = m => m.at === 'top' ? m.y + 18 : m.at === 'under' ? m.y + m.h + 15 : m.at === 'over' ? m.y - 15 : m.y + m.h / 2;
  // badges sit level with what they point at, pushed apart when two are close
  for (const side of ['l', 'r']) {
    const ms = marks.filter(m => m.side === side).sort((a, b) => aim(a) - aim(b));
    ms.forEach((m, i) => { m.by = Math.max(aim(m), i ? ms[i - 1].by + 42 : 18); });
    for (let i = ms.length - 1; i >= 0; i--) ms[i].by = Math.min(ms[i].by, i === ms.length - 1 ? H - 18 : ms[i + 1].by - 42);
  }
  const svg = marks.map(m => {
    const l = m.side === 'l', rx = M + m.x - 4, bx = m.side === 't' ? rx + m.w / 2 + 4 : l ? M / 2 : M * 1.5 + W, ry = TOP + m.y - 3, rw = m.w + 8, rh = m.h + 6, by = m.side === 't' ? 24 : TOP + m.by;
    const x0 = l ? bx + R : bx - R, x1 = l ? rx - 1 : rx + rw + 1, ty = Math.min(ry + rh - 8, Math.max(ry + 8, by)), mid = (x0 + x1) / 2;
    let d = `M${x0} ${by} C${mid} ${by} ${mid} ${ty} ${x1} ${ty}`, k = l ? -1 : 1, head = `M${x1 + k * 9} ${ty - 6} L${x1} ${ty} L${x1 + k * 9} ${ty + 6}`;
    if (m.side === 't') { d = `M${bx} ${by + R} V${ry - 1}`; head = `M${bx - 6} ${ry - 9} L${bx} ${ry - 1} L${bx + 6} ${ry - 9}`; }
    else if (m.at === 'under' || m.at === 'over') { // round a corner instead of crossing what's beside it
      const u = m.at === 'under' ? 1 : -1, tx = rx + rw / 2, end = u > 0 ? ry + rh + 1 : ry - 1;
      d = `M${x0} ${by} H${tx + k * 8} Q${tx} ${by} ${tx} ${by - u * 6} V${end}`; head = `M${tx - 5} ${end + u * 6} L${tx} ${end} L${tx + 5} ${end + u * 6}`;
    }
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="${Math.min(14, rh / 2)}" stroke="#fffaf2" stroke-width="5"/><path d="${d}${head}" stroke="#fffaf2" stroke-width="6.5"/><rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="${Math.min(14, rh / 2)}" stroke="${col}" stroke-width="2.6"/><path d="${d}${head}" stroke="${col}" stroke-width="2.8"/></g><circle cx="${bx}" cy="${by}" r="${R}" fill="${col}"/><text x="${bx}" y="${by + 6.2}" text-anchor="middle" font-size="18" font-weight="600" fill="#fffaf2">${m.n}</text>`;
  }).join('');
  return { w: W + 2 * M, h: Math.ceil(H + TOP + PAD), html: `<style>*{margin:0;box-sizing:border-box}body{background:#e9ddcd;width:${W + 2 * M}px;height:${Math.ceil(H + TOP + PAD)}px;position:relative;font-family:Jost}
.ph{position:absolute;left:${M}px;top:${TOP}px;width:${W}px;height:${H}px;border-radius:20px;overflow:hidden;background:#d9c9b4;box-shadow:0 0 0 1.5px #2b1e18,0 10px 26px #2b1e1833}.ph img{position:absolute;left:0;width:${W}px;display:block}
.ph i{position:absolute;left:0;width:100%;height:${GAP}px;background:radial-gradient(circle,#8b7460 2px,transparent 2.6px) center/16px 100% repeat-x;background-size:16px ${GAP}px}svg{position:absolute;inset:0}</style><div class="ph">${parts.join('')}</div><svg width="${W + 2 * M}" height="${Math.ceil(H + TOP + PAD)}">${svg}</svg>` };
}

const args = process.argv.slice(2), lead = args.includes('lead'), [which = 'both', only = ''] = args.filter(a => a !== 'lead');
const want = only ? only.split(',') : null, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'howto-')), done = [];
if (lead) LOOK[402].t0 = LOOK[376].t0; // the leaders' pictures are all from a Wednesday, the busiest day for them
for (const s of which === 'both' ? ['376', '402'] : [which]) {
  const L = LOOK[s], D = await startDemo({ out: path.join(tmp, 'd' + s), t0: L.t0 }), out = path.join(SITE, 'howto', ...(lead ? ['lead'] : []), s);
  fs.mkdirSync(out, { recursive: true });
  // another day (t0) is another made-up app: for cards that aren't on in the main one
  const phone = async ({ t0, who = 0, ...o }) => { const X = t0 ? await startDemo({ out: path.join(tmp, 'd' + s + t0), t0 }) : D, p = await openPhone(X, { h: lead ? 8000 : 4800, fontDir: FONTS, ...o }); p.setDefaultTimeout(5000); await login(p, X, lead ? LEAD[s][who] : USER[s]); return p; };
  const main = await phone({}), draw = await openPhone(D, { w: W + 2 * M, h: 900, fontDir: FONTS });
  for (const P of (lead ? leadPages : pages)(L.al)) {
    if (!P.pic || (want && !want.includes(P.id))) continue;
    try {
      const segs = [], marks = []; let y = 0, p = main;
      for (const g of P.pic) {
        if (g.phone) p = await phone(g.phone);
        if (g.mock) { p = await openPhone(D, { h: 1400, fontDir: FONTS }); await p.setContent(mock(g.mock, L.al, D.url)); await p.waitForTimeout(400); }
        if (g.go) await go(p, ...g.go);
        if (g.prep) { await g.prep(p); await p.waitForTimeout(350); }
        // links to the demo's own address read like the real app's
        await p.evaluate(u => { const w = document.createTreeWalker(document.body, 4); for (let n; (n = w.nextNode());) if (n.data.includes(u)) n.data = n.data.split(u).join('https://blueberryj4m.github.io/blues-hq/'); }, new URL(D.url).origin + '/');
        await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(60); // a tap further down a long page can scroll it
        const a = await edge(p, g.from ?? 0, 'top'), b = await edge(p, g.to, 'bottom'), h = Math.round(b - a);
        for (const [n, sel, side, at] of g.marks || []) {
          const t = p.locator(sel).first(), bb = await t.boundingBox(); if (!bb) throw new Error(`no box for mark ${n} ${sel}`);
          const top = Math.max(bb.y, a), bot = Math.min(bb.y + bb.height, b);
          marks.push({ n, side, at, x: Math.max(5, bb.x), w: Math.min(W - 5, bb.x + bb.width) - Math.max(5, bb.x), y: y + top - a, h: bot - top });
        }
        const buf = await p.screenshot({ clip: { x: 0, y: a, width: W, height: h }, animations: 'disabled' });
        segs.push({ img: 'data:image/png;base64,' + buf.toString('base64'), h, glue: g.glue }); y += h + (g.glue ? 0 : GAP);
      }
      if (!P.nonav) { // the tab bar, so you can see which tab you're on
        if (P.tab) await go(main, P.tab);
        const bb = await main.locator('#nav').boundingBox(), buf = await main.screenshot({ clip: { x: 0, y: bb.y, width: W, height: bb.height } });
        for (const [n, sel, side] of P.navmarks || []) { const t = await main.locator(sel).first().boundingBox(); marks.push({ n, side, x: Math.max(6, t.x), w: Math.min(W - 12, t.width), y: y + t.y - bb.y, h: t.height }); }
        segs.push({ img: 'data:image/png;base64,' + buf.toString('base64'), h: Math.round(bb.height) });
      }
      const d = drawing(segs, marks.sort((a, b) => a.n - b.n), L.mark);
      await draw.setViewportSize({ width: d.w, height: d.h }); await draw.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost">${d.html}`); await draw.evaluate(async () => { await document.fonts.load('600 18px Jost'); await Promise.all([...document.images].map(i => i.decode())); });
      const png = path.join(tmp, `${s}-${P.id}.png`); await draw.screenshot({ path: png }); done.push([png, path.join(out, P.id + '.webp'), d.w, d.h]);
      const pn = (P.pts || []).length, mn = new Set(marks.map(m => m.n)).size; if (pn !== mn) console.log(`! ${s} ${P.id}: ${pn} points, ${mn} arrows`);
      if (P.after) await P.after(main);
    } catch (e) { console.log(`✗ ${s} ${P.id}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
  }
  if (main.errs.length) { console.log('page errors', main.errs); process.exitCode = 1; }
}
await (await browser()).close();
execFileSync('python3', ['-c', 'import sys,json\nfrom PIL import Image\nfor a,b,w,h in json.load(sys.stdin): Image.open(a).convert("RGB").save(b,"WEBP",quality=84,method=4)'], { input: JSON.stringify(done) });
const kb = done.map(d => fs.statSync(d[1]).size / 1024);
console.log(`${done.length} pictures, ${Math.round(kb.reduce((a, b) => a + b, 0))} KB, tallest ${Math.max(...done.map(d => d[3]))}px`);
fs.rmSync(tmp, { recursive: true, force: true }); process.exit();
