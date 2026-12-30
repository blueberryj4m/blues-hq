// Builds the demo to send to other alliances' leaders: the real app, a made-up alliance and the stand-in server, all running in
// the visitor's own browser. No logins, no Supabase, no real players, and nothing they tap is saved anywhere.
//   node demo/make.mjs <out folder>
// The alliance is howto/demo.mjs's invented one, renamed DEMO, on a fixed Wednesday. demo.js adds the welcome, the tour and the
// Member | Leader switch; guide pictures outside FULL only come as small previews.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.join(HERE, '..'), OUT = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('node demo/make.mjs <out folder>');
const T0 = Date.UTC(2026, 11, 30, 16, 20), SRV = '402', WHO = { member: 'marigold', leader: 'fennel2' };
const FULL = ['duel-day-3-wed', 'survival-battle', 'falcon-quests', 'undead-siege', 'elixir-signup', 'elixir-team', 'elixir-buildings', 'hunt', 'dwarven-mine', 'kvk-battle-day', 'building-priority', 'gear', 'might', 'hero-zoya', 'hero-marlena', 'squad-f2p', 'epigraphs'];
const rd = f => fs.readFileSync(f, 'utf8'), swap = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${String(a).slice(0, 90)}`); return s.replace(a, () => b); };

// 1) a copy of the repo where the alliance is called DEMO, so no screen shows a real alliance's name beside made-up numbers
const W = fs.mkdtempSync(path.join(os.tmpdir(), 'bhq-demo-')), R = path.join(W, 'repo');
fs.cpSync(REPO, R, { recursive: true, filter: f => !/[\\/](\.git|node_modules|demo|unu|ocr)$/.test(f) && !/[\\/]site[\\/]guides[\\/]/.test(f) && !/[\\/]lead-\d+\.html$/.test(f) });
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(R).filter(f => /\.(m?js|html|json|tsv|css)$/.test(f))) { const a = rd(f), b = a.replace(/PRSM/g, 'DEMO').replace(/'Prism'/g, "'Demo alliance'").replace(/\bBooms\b/g, 'Tansy').replace(/\b(Ojisan|Lucrative)\b/g, 'Pebble').replace(/\bojisan\b/g, 'pebble').replace(/DEN OF ROGUES/g, 'DEN'); if (a !== b) fs.writeFileSync(f, b); }

// 2) build it with the invented players and a KvK battle to look at
const { startDemo } = await import(pathToFileURL(path.join(R, 'howto/demo.mjs')).href);
const D = await startDemo({ out: path.join(W, 'd'), t0: T0, prep: inD => {
  const M = JSON.parse(rd(path.join(inD, `roster${SRV}.json`))).members, day = '2026-12-26', s0 = Math.floor(Date.parse(day + 'T14:00:00Z') / 1000), times = Array.from({ length: 24 }, (_, i) => s0 + i * 300);
  let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const rows = M.filter((_, i) => i < 3 || rnd() < 0.72).map(m => { const a = Math.floor(rnd() * 6), b = 14 + Math.floor(rnd() * 10); return [m[0], m[1], [[rnd() < 0.6 ? 2 : 1, times[a], times[b]]]]; });
  fs.writeFileSync(path.join(inD, 'kvk.json'), JSON.stringify({ [SRV]: { day, foe: '456', side: 'def', start: times[0], end: times[23], won: true, hold: [4300, 2100], times, rows } }));
} });
D.server.close();

// 3) the made-up data, kept to this one alliance
const { DB, mem } = D, only = o => ({ [SRV]: o[SRV] });
DB.docs = only(DB.docs); DB.ev = only(DB.ev); DB.posts = DB.posts.filter(p => p.srv === SRV); DB.box = DB.box.filter(b => b.srv === SRV); DB.picks = DB.picks.filter(p => p.srv === SRV); DB.duty = DB.duty.filter(d => d.srv === SRV);
DB.timers = DB.timers.filter(t => t.srv === SRV); DB.bot.links = DB.bot.links.filter(l => l.srv === SRV && l.id !== '111111111111'); DB.dcplan = true;
for (const [u, m] of Object.entries(mem)) if (!m.srvs.includes(SRV)) delete mem[u]; else m.srvs = [SRV];
const siege = DB.posts.find(p => p.title === 'Undead Siege tonight'); // the demo is on a Wednesday: no siege that day
siege.title = 'Undead Siege tomorrow'; siege.body = 'It starts at 16:30 server time\nLeave your squads on your walls if you’re going to be offline, and tick it in the app so the leaders know 🩵';
for (const who of Object.values(WHO)) if (!mem[who]) throw new Error('no made-up player called ' + who);
DB.ses = Object.fromEntries(Object.values(WHO).map(u => ['demo-' + u, u]));

// 4) data.js: only this alliance's boxes and the two players you can look around as
const app = {}; new Function('window', rd(path.join(D.site, 'data.js')))(app); const A = app.APPDATA;
const { createHash } = await import('node:crypto'), idOf = u => createHash('sha256').update('lasylum-app|id|' + u).digest('hex').slice(0, 24);
A.al = only(A.al); A.ld = only(A.ld); A.me = Object.fromEntries(Object.values(WHO).map(u => [idOf(u), A.me[idOf(u)]])); if (Object.values(A.me).some(x => !x)) throw new Error('a demo player has no box in data.js');
delete A.push; delete A.plan;
const M = Buffer.from(rd(path.join(W, 'd/master.key')).trim(), 'base64'), key = l => createHmac('sha256', M).update(l).digest('base64');
const KEYS = Object.fromEntries([`al|${SRV}|${A.built}`, `ld|${SRV}|${A.built}`, ...Object.values(WHO).map(u => `me|${u}|${A.built}`)].map(l => [l, key(l)]));

// 5) the stand-in server from t/live.mjs, in the browser. It still "reads" its three files, from the texts below.
const live = rd(path.join(R, 't/live.mjs')), cut = live.indexOf('const ct = f =>'); if (cut < 0) throw new Error('t/live.mjs changed: no "const ct = f =>"');
const B = rd(path.join(R, 'build/build.mjs')), b0 = B.indexOf('const ELIB ='), b1 = B.indexOf('\n}\n', B.indexOf('function leadInfo(')) + 3;
const files = { 'members.sql': rd(path.join(W, 'd/in/members.sql')).split('\n').filter(l => !/^\('/.test(l) || l.includes(`{${SRV}}`)).join('\n'), [`posts${SRV}.json`]: rd(path.join(W, `d/in/posts${SRV}.json`)), 'build.mjs': B.slice(b0, b1) };
const server = `// The demo's stand-in server (made by demo/make.mjs). Everything here is invented and stays in this browser tab.
(() => {
'use strict';
const T0 = ${T0}, KEYS = ${JSON.stringify(KEYS)}, FILES = ${JSON.stringify(files)}, SEED = ${JSON.stringify({ DB, mem })};
// the demo's clock always opens on the same Wednesday afternoon
const RD = window.Date, OFF = T0 - RD.now(); window.Date = class Date extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + OFF); } static now() { return RD.now() + OFF; } };
// what the app remembers stays in this tab and apart from the real app, which may be on the same site
const box = (() => { try { return window.sessionStorage; } catch { return null; } })(), NAME = 'bhqdemo.store';
let kept = {}; try { kept = JSON.parse(box.getItem(NAME) || '{}') || {}; } catch {}
const shelf = part => { const d = (kept[part] = kept[part] || {}), save = () => { try { box.setItem(NAME, JSON.stringify(kept)); } catch {} };
  return { getItem: k => Object.hasOwn(d, k) ? d[k] : null, setItem(k, v) { d[k] = String(v); save(); }, removeItem(k) { delete d[k]; save(); }, clear() { for (const k in d) delete d[k]; save(); }, key: i => Object.keys(d)[i] ?? null, get length() { return Object.keys(d).length; } }; };
Object.defineProperty(window, 'localStorage', { value: shelf('l'), configurable: true }); Object.defineProperty(window, 'sessionStorage', { value: shelf('s'), configurable: true });
if (!localStorage.getItem('allianceapp.v1')) localStorage.setItem('allianceapp.v1', JSON.stringify({ srv: '${SRV}', tut: 1, tutl: 1, inst: 1, push: { on: 1, topics: ['urgent', 'news', 'duel', 'caravan', 'cheese', 'elixir', 'dd'] } }));
const S = (() => {
  const process = { argv: ['', '', '/s', '/s/members.sql', '/s/key', '/s/shots'], env: { BHQ_BUILD: '/s/build.mjs' } }, path = { join: (...a) => a.join('/'), dirname: f => f.replace(/\\/[^/]*$/, '') }, nm = f => String(f).split('/').pop();
  const fs = { mkdirSync() {}, existsSync: f => nm(f) in FILES, readFileSync: f => FILES[nm(f)] || '' }, Buffer = { from: () => null }, randomBytes = () => ({ toString: () => Math.random().toString(36).slice(2) });
  const createHmac = () => ({ update: l => ({ digest: () => KEYS[l] }) });
${live.slice(0, cut).replace(/^import .*$/gm, '').replace('import.meta.url', "''")}
  Object.assign(DB, SEED.DB); for (const k in mem) delete mem[k]; Object.assign(mem, SEED.mem);
  return { DB, mem, handle, ehandle, dhandle };
})();
const flags = o => { if (o && typeof o === 'object') { if (o.picks || o.inbox) o.dcplan = true; else for (const k of ['feed', '${SRV}']) flags(o[k]); } };
function answer(where, b) {
  if (where === 'events') return S.ehandle(b); if (where === 'discord') return S.dhandle(b);
  const say = { dcpost: 'In the real app this posts to your alliance’s Discord.', testpush: 'In the real app this pings your phone.', booty: 'In the real app this pings everyone who has alerts on.' }[b.op]; if (say) window.BHQDEMO.say(say);
  if (b.op === 'dcpost') return { ok: true };
  if (b.op === 'subget') return {};
  const r = S.handle(b); flags(r);
  if (b.op === 'login') { S.DB.ses['demo-' + r.me.u] = r.me.u; r.tok = 'demo-' + r.me.u; }
  if (b.op === 'activity') r.seen.forEach((x, i) => { x.at = i % 11 === 7 ? null : new Date(T0 - (i * 7 % 46 + 1) * 36e5).toISOString(); });
  return r;
}
const net = window.fetch.bind(window);
window.fetch = async (u, o) => {
  const m = /\\/functions\\/v1\\/(\\w+)/.exec(String(u && u.url || u)); if (!m) return net(u, o);
  let code = 200, out; try { out = JSON.parse(JSON.stringify(answer(m[1], JSON.parse(o.body)))); } catch (e) { code = e.code || 500; out = { err: /Unknown (request|action)/.test(e.message) || !e.code ? 'That part is switched off in the demo.' : e.message }; }
  await new Promise(r => setTimeout(r, 40)); return new Response(JSON.stringify(out), { status: code, headers: { 'content-type': 'application/json' } });
};
window.BHQDEMO = { who: ${JSON.stringify(WHO)}, pin: u => S.mem[u].pin, full: ${JSON.stringify(FULL)} };
})();
`;

// 6) the page: the assembled app with the demo's own script inside it
let h = rd(path.join(D.site, 'index.html'));
h = swap(h, '<script src="data.js"></script>', '<script src="demo-server.js"></script>\n<script src="data.js"></script>');
h = swap(h, '<link rel="manifest" href="manifest.webmanifest">', '');
h = swap(h, '<title>Blue’s HQ</title>', '<title>Blue’s HQ demo</title>');
h = h.replace(/<meta (?:property="og:|name="twitter:)[^>]*>/g, ''); // the link preview names the real alliances and links the real app
h = h.replace(/<meta name="claude:search" content="[^"]*">/, '<meta name="claude:search" content="A demo of an alliance app for a mobile strategy game, with made-up players. Take the short tour or look around as a member or a leader: daily checklist, speedup plan, events, picture guides, caravan turns, Elixir teams and the leaders’ job board. Espresso and linen look, like a planner.">');
h = swap(h, '</style></head>', rd(path.join(HERE, 'demo.css')) + '</style></head>');
h = swap(h, '<div class="top" id="hdr"></div>', '<div id="dbar"></div>\n<div class="top" id="hdr"></div>');
h = swap(h, "\n(async () => {\n  render();\n  if (ONLINE) { await start2(); return; }", '\n' + rd(path.join(HERE, 'demo.js')) + "\n(async () => {\n  render();\n  if (ONLINE) { await start2(); demoStart(); return; }");
h = h.replace(/const API = '[^']*';/, "const API = 'demo/functions/v1/api';").replace(/const ALARM_GET = '[^']*';/, "const ALARM_GET = 'shortcuts://demo';"); // never the real server or her shortcut
h = h.replace(/const APP_URL = .*;/, "const APP_URL = 'https://blueberryj4m.github.io/blues-hq/';");
h = h.replace(/const ON_WEB = .*;/, 'const ON_WEB = false;').replace(/const pushOK = .*;/, 'const pushOK = () => true;');
h = swap(h, "if (!ON_WEB) body = '<p class=\"small muted\"", "if (false) body = '<p class=\"small muted\""); h = swap(h, 'else if (IOS && !STANDALONE) body =', 'else if (false) body =');
h = h.replace(/const tipCard = \(\) => .*;/, "const tipCard = () => '';"); // no tip jar in front of visitors
h = h.replace(/<p class="note">Full caravan history and the Elixir record book:.*?<\/p>/, ''); // it links to the real leadership page
h = h.replace(/const gPics = g => .*;/, "const gPics = g => g.pics ? g.pics : g.img ? [{ img: g.img, th: g.th }] : g.by ? [] : [{ img: BHQDEMO.full.includes(g.id) ? `guides/${g.id}.webp` : `guides/${g.id}-t.webp`, th: `guides/${g.id}-t.webp`, w: 2, h: 3, d: g.d }];");
h = h.replace(/page: 'https:\/\/claude\.ai\/[^']*'/g, "page: '#'").replace(/https:\/\/claude\.ai\/artifact\/\w+/g, '#').replace(/https:\/\/ko-fi\.com\/\w+/g, '#');
if (/claude\.ai\/artifact|ko-fi\.com|icloud\.com|xclgbsqj|PRSM/.test(h)) throw new Error('a real link or alliance name is still in the page');
// the code's comments quote real people, so visitors get the code without any (npx fetches terser the first time)
const bare = js => { const f = path.join(W, 'x.js'); fs.writeFileSync(f, js); return execFileSync('npx', ['--yes', 'terser@5.36.0', f, '--comments', 'false', '-b', 'beautify=false,semicolons=false,comments=false'], { cwd: W, maxBuffer: 1e8 }).toString(); };
const s0 = h.lastIndexOf("<script>\n'use strict';"), s1 = h.lastIndexOf('</script>'); if (s0 < 0) throw new Error('the page script moved');
h = (h.slice(0, s0 + 9) + bare(h.slice(s0 + 9, s1)).replace(/<\/script/g, '<\\/script') + h.slice(s1)).replace(/\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//g, (c, at) => at < h.indexOf('</style>') ? '' : c);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, 'guides'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), h); fs.writeFileSync(path.join(OUT, 'demo-server.js'), bare(server)); fs.writeFileSync(path.join(OUT, 'data.js'), 'window.APPDATA = ' + JSON.stringify(A) + ';\n');
fs.writeFileSync(path.join(OUT, 'lead.js'), bare(rd(path.join(D.site, 'lead.js'))));
for (const d of ['i18n', 'icons', 'art']) fs.cpSync(path.join(D.site, d), path.join(OUT, d), { recursive: true, filter: f => !/schedule-376|mkicon|icon-(192|512|maskable)|cover\.png|plague-doctor\.png/.test(f) });
fs.mkdirSync(path.join(OUT, 'howto/lead'), { recursive: true });
for (const f of ['pages.json', 'lead.json']) fs.copyFileSync(path.join(D.site, 'howto', f), path.join(OUT, 'howto', f));
for (const d of [SRV, 'lead/' + SRV]) fs.cpSync(path.join(D.site, 'howto', d), path.join(OUT, 'howto', d), { recursive: true });
const G = path.join(REPO, 'site/guides'), used = fs.readdirSync(G).filter(f => /-t\.webp$/.test(f) && !/-2-t\.webp$/.test(f)); for (const f of used) fs.copyFileSync(path.join(G, f), path.join(OUT, 'guides', f));
execFileSync('python3', ['-I', '-c', `import sys
from PIL import Image
src, out, *ids = sys.argv[1:]
for i in ids:
    im = Image.open(f'{src}/{i}.jpg').convert('RGB'); w = min(1100, im.width); im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(f'{out}/{i}.webp', quality=74, method=6)`, G, path.join(OUT, 'guides'), ...FULL.filter(i => fs.existsSync(path.join(G, i + '.jpg')))]);
fs.rmSync(W, { recursive: true, force: true });
const all = walk(OUT); console.log(`${all.length} files, ${(all.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB in ${OUT}`);
