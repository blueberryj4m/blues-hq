// A made-up copy of Blue's HQ for the how-to pictures: invented players, a stand-in server (the one t/live.mjs tests with)
// and a fixed clock. Nothing real is read: no logins, no roster, no Supabase.
// import { startDemo } from './demo.mjs'
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.join(HERE, '..');
export const USER = { '376': 'primrose', '402': 'marigold' };
const NAMES = { '376': 'Primrose', '402': 'Marigold' };
// invented names only: check them against the member lists before adding more
const W1 = ['Clover', 'Bramble', 'Pebble', 'Saffron', 'Tansy', 'Quill', 'Thistle', 'Moss', 'Sorrel', 'Figwort', 'Nettle', 'Larkspur', 'Teasel', 'Yarrow', 'Borage', 'Fennel', 'Cricket', 'Dewdrop', 'Acorn', 'Tinder', 'Lantern', 'Velvet', 'Harbour', 'Cobble', 'Rusty', 'Marble', 'Pumpkin', 'Sparrow', 'Juno', 'Orchard', 'Waffle', 'Nutmeg'];
const NM = s => [NAMES[s], ...W1.map((n, i) => s === '376' ? n : W1[(i + 11) % W1.length]), ...W1.map((n, i) => (s === '376' ? n : W1[(i + 5) % W1.length]) + (s === '376' ? 'Fox' : 'Owl')), ...W1.map(n => (s === '376' ? 'Mr' : 'Miss') + n)];
const HERO = { 1: 'Arthur', 2: 'Harper', 3: 'Marlena', 4: 'Zoya', 5: 'Daskal', 6: 'Shadow', 7: 'Cynthia', 8: 'Red Lady', 9: 'Louis', 10: 'Bell' };
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const addD = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

function roster(srv, t0) {
  const R = rnd(srv === '376' ? 41 : 87), names = NM(srv).slice(0, srv === '376' ? 96 : 84);
  const members = names.map((n, i) => {
    const me = i === 0, might = me ? 52e6 : Math.round(24e6 + R() * 70e6), sanc = me ? 28 : 24 + Math.floor(R() * 5), cap = sanc * 5;
    const h = (ids, lo) => ids.map((id, j) => [id, me ? [cap, cap, 126, cap, 131][j] : cap - Math.floor(R() * lo), me ? [41, 36, 26, 38, 32][j] : 20 + Math.floor(R() * 25)]);
    const p = might * 0.36, load = 12500;
    const sq = [[1, Math.round(p), me ? 11820 : load, load, h([1, 5, 3, 4, 2], 12), [[10, me ? 11820 : load]]], [2, Math.round(p * 0.62), 9800, 9800, h([6, 9, 7, 8, 10], 25), [[9, 9800]]], [3, Math.round(p * 0.3), 7000, 7000]];
    return [String(9000000 + (srv === '376' ? 0 : 5000) + i), n, i === 1 ? 'R5' : i < 9 && i > 1 ? 'R4' : i < 45 ? 'R3' : 'R2', might, sanc, me ? 1420 : 300 + Math.floor(R() * 1600), me ? 486200 : Math.round(R() * 9e5), 10, me ? 2400 : Math.round(R() * 5000), me ? 6000 : Math.round(R() * 7000), me ? 1.3e6 : Math.round(R() * 2.4e6 - 2e5), sq];
  });
  return { heroes: HERO, at: Math.round(t0 / 1000) - 15 * 3600, power: members.reduce((a, m) => a + m[3], 0), count: members.length, members };
}
function leadState(srv, today, r) {
  const players = r.members.map((m, i) => ({ id: 'p' + i, uid: m[0], name: m[1], rank: m[2], might: m[3], sq: m[11][0][1], act: m[5], on: true }));
  const sun = addD(today, -new Date(today + 'T00:00:00Z').getUTCDay()), days = {};
  for (let i = -7; i < 14; i++) { const k = addD(sun, i); if (i < 11) days[k] = { c: 'p' + (12 + (i + 7) * 2), g: 'p' + (3 + (i + 7) % 6), ns: i === -3 ? ['p40'] : [] }; }
  days[addD(today, 2)].c = 'p0'; days[addD(sun, -6)].c = 'p0';
  const fri = addD(sun, 5), prev = addD(sun, -2), T = (o, n) => Array.from({ length: n }, (_, i) => 'p' + (o + i));
  const game = (date, team, time, o, me, res) => { const su = T(o, 24); if (me) su[7] = 'p0';
    const at = i => su[i];
    return { id: 'g' + team + date, date, team, time, su: su.map((id, i) => ({ id, sub: i >= 20 })), pos: { obs: [at(0), at(1)], al1: [at(2), at(3)], al2: [at(4), at(5)], mig: [at(6)], ht1: [at(7), at(8)], ht2: [at(9), at(10)], hit: [at(11), at(12), at(13)], cas: [at(0), at(7), at(11)], alt: [at(2), at(4)], rel: [at(12), at(13)] }, pl: res ? su.slice(0, 20).map((id, i) => ({ id, pts: 5200000 - i * 211000 })) : [], res: !!res }; };
  return { v: 1, listAt: today, players, car: { days, minAct: 100 }, eli: { games: [game(prev, 'A', '09:00', 1, true, true), game(prev, 'B', '18:00', 30, false, true), game(fri, 'A', '09:00', 1, true), game(fri, 'B', '18:00', 30, false)] }, opt: {} };
}
const POSTS = {
  '376': [['blue', 'blue', 'Undead Siege tonight', 'It starts at 16:30 server time\nPut your squads on your walls before you log off, and tick it in the app so the leaders know 🩵'], ['bramble', 'leader', 'Elixir teams are up', 'Check your spot in Alliance → Elixir. If you can’t make your time, message me before Friday'],
    ['clover', 'news', 'Server news', 'News from the server’s leaders shows up here, so everyone hears it at the same time'], ['blue', 'official', 'Patch notes', 'Short notes from the official game Discord show up here after each update'], ['tansy', 'rogue', 'Edition 12', 'This week’s gossip, awards and wins']],
  '402': [['blue', 'blue', 'Undead Siege tonight', 'It starts at 16:30 server time\nPut your squads on your walls before you log off, and tick it in the app so the leaders know 🩵'], ['fennel', 'leader', 'Elixir teams are up', 'Check your spot in Alliance → Elixir. If you can’t make your time, message me before Friday'],
    ['figwort', 'news', 'Server news', 'News from the server’s leaders shows up here, so everyone hears it at the same time'], ['blue', 'official', 'Patch notes', 'Short notes from the official game Discord show up here after each update']]
};

// t0: the moment the demo pretends it is (ms). Everything (server, build, pages) runs from there.
export async function startDemo({ out, t0 }) {
  fs.rmSync(out, { recursive: true, force: true }); const inD = path.join(out, 'in'), site = path.join(out, 'site'); fs.mkdirSync(inD, { recursive: true });
  const today = new Date(t0 - 72e5).toISOString().slice(0, 10), master = path.join(out, 'master.key'); fs.writeFileSync(master, randomBytes(32).toString('base64'));
  for (const s of ['376', '402']) { const r = roster(s, t0); fs.writeFileSync(path.join(inD, `roster${s}.json`), JSON.stringify(r)); fs.writeFileSync(path.join(inD, `lead${s}.json`), JSON.stringify(leadState(s, today, r)));
    fs.writeFileSync(path.join(inD, `posts${s}.json`), JSON.stringify({ fields: { adopp: { day: today, s: '123' } } })); }
  fs.copyFileSync(path.join(REPO, 'site/hq.html'), path.join(inD, 'hq.html'));
  execFileSync('node', [path.join(REPO, 'build/build.mjs'), inD, path.join(out, 'b'), '--now', String(t0)], { env: { ...process.env, BLUES_MASTER: master }, stdio: 'pipe' });
  fs.cpSync(path.join(REPO, 'site'), site, { recursive: true }); fs.cpSync(path.join(out, 'b/site'), site, { recursive: true });
  const src = f => path.join(REPO, 'src', f);
  execFileSync('python3', ['-I', src('assemble.py'), path.join(REPO, 'site/hq.html'), src('app.js'), src('extra.css'), path.join(site, 'index.html'), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => src(`p${i}.js`)), ...(fs.existsSync(src('p11.js')) ? [src('p11.js')] : [])], { stdio: 'pipe' });
  fs.copyFileSync(path.join(out, 'b/members.sql'), path.join(inD, 'members.sql'));
  // the stand-in server: the part of t/live.mjs before it opens a browser, with the demo's clock
  const live = fs.readFileSync(path.join(REPO, 't/live.mjs'), 'utf8'), cut = live.indexOf('const b = await chromium.launch()');
  const mod = path.join(REPO, 'howto', `.demo-server-${process.pid}-${Date.now()}.mjs`); // its own name, so two runs can go side by side
  fs.writeFileSync(mod, `const RD = globalThis.Date, OFF = ${t0} - RD.now(); const Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + OFF); } static now() { return RD.now() + OFF; } };\n`
    + live.slice(0, cut).replace(/^import \{ chromium \} from 'playwright';$/m, '').replace(/const \[dir, sqlF, keyF, shots\] = .*;/, `const [dir, sqlF, keyF, shots] = ${JSON.stringify([site, path.join(inD, 'members.sql'), master, path.join(out, 'shots')])};`)
    + '\nexport { DB, mem, handle, ehandle, dhandle, url, srv as server };\n');
  process.env.BHQ_BUILD = path.join(REPO, 'build/build.mjs');
  const S = await import(pathToFileURL(mod).href + '?' + Date.now()); fs.rmSync(mod);
  seed(S, today, t0);
  return { ...S, today, t0, site };
}
function seed({ DB, mem }, today, t0) {
  const ago = h => new Date(t0 - h * 36e5).toISOString(), wkOf = k => addD(k, -((new Date(k + 'T00:00:00Z').getUTCDay() + 6) % 7));
  mem.blue = mem.blue || { u: 'blue', n: 'Blue', role: 'king', srvs: ['376', '402'], pin: '000000', rank: 'R5', prefs: {} };
  DB.guides = []; DB.codes = [{ c: 'EXAMPLE1', r: '100 Diamonds, 5m Speedup ×12' }, { c: 'EXAMPLE2' }, { c: 'EXAMPLE3', r: '50 Diamonds' }];
  for (const s of ['376', '402']) {
    const mm = Object.values(mem).filter(m => m.role !== 'king' && m.srvs.includes(s)), by = n => (mm.find(m => m.u === n) || mm[1]).u;
    const P = POSTS[s]; P.slice().reverse().forEach(([a, kind, title, body], i) => DB.posts.push({ id: DB.id++, srv: s, author: a === 'blue' ? 'blue' : by(a), kind, title, body, urgent: false, at: ago(P.length - i + 1) }));
    DB.docs[s] = { ...(DB.docs[s] || {}), week: { v: { w: { [wkOf(today)]: { ado: '123', kvs: '456', eli: ['09', '18'] } }, polls: [] }, rev: 1 },
      research: { v: { lv: { 'Auto Rally': 1, 'Research Speedup': 6, 'Enhance Help': 6, 'Construction Cost': 4, 'Fast Build': 4, 'Fast Training': 3, 'Rally Attack': 3, 'Gathering Speedup': 3, 'Troop Load': 2, 'Heal Aid': 1 } }, rev: 1, by: mm[2].u }, away: { v: { rows: [] }, rev: 1 } };
    const E = DB.ev[s] = {}, U = mm.slice(3, 40).map(m => m.u), fb = (k, res, list) => { E[k] = { res, fb: Object.fromEntries(list.map((x, i) => [U[i], x])) }; };
    const C = addD(today, -2);
    fb('ch1-' + today, { lvl: 8 }, []); fb('siege-' + today, { lvl: 6, might: '9.8M', sanc: 25 }, []);
    fb('ch1-' + C, { lvl: 7 }, [{ rate: 'ok', comment: 'Good level for us, the second trap went faster' }, { rate: 'easy' }, { rate: 'ok' }, { rate: 'ok' }, { rate: 'easy', comment: 'Could go one higher next time' }, { rate: 'ok' }]);
    fb('siege-' + (new Date(C + 'T00:00:00Z').getUTCDay() > 1 ? C : addD(today, -4)), { lvl: 5, might: '7.7M', sanc: 24 }, [{ rate: 'ok', wave: 20, reinf: false }, { rate: 'hard', wave: 20, reinf: true }, { rate: 'hard', wave: 17 }, { rate: 'ok', wave: 20, reinf: false }]);
    const me = USER[s]; mem[me].prefs = { avatar: 'blue' };
    [['claim', `${s}: CLAIM 2 h op`, 41, 2], ['help', `${s}: HELP Pebble · UR`, 72, 2], ['other', `${s}: Shield · 8 h`, 395, 5]].forEach(([kind, label, m, p]) => DB.timers.push({ id: DB.id++, username: me, srv: s, kind, label, ends_at: new Date(t0 + m * 6e4).toISOString(), ping_at: new Date(t0 + (m - p) * 6e4).toISOString(), silent: false }));
    DB.box.push({ id: DB.id++, u: me, srv: s, kind: 'help', lead: false, subject: 'Which hero next', body: 'x', status: 'done', reply: 'Zoya first, then finish Marlena’s stars', at: ago(30) });
  }
}
