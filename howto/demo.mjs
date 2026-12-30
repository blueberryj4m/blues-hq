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
// who the leaders' pictures are taken as: the Goddess, and the Recruiter (the only one with 🔑 Logins)
export const LEAD = { '376': ['tansy', 'pebble'], '402': ['fennel2', 'yarrow2'] };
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
    const h = (ids, lo) => ids.map((id, j) => [id, me ? [cap, cap, 126, cap, 131][j] : cap - (low ? 12 + j * 3 : 0) - Math.floor(R() * lo), me ? [50, 36, 26, 38, 32][j] : 20 + Math.floor(R() * 25), me && !j ? 4 : 0]);
    const low = [52, 58, 71].includes(i), p = might * (low ? 0.2 : 0.36), load = 12500;
    const sq = [[1, Math.round(p), me ? 11820 : low ? 9400 : load, load, h([1, 5, 3, 4, 2], 12), [[10, me ? 11820 : low ? 9400 : load]]], [2, Math.round(p * 0.62), 9800, 9800, h([6, 9, 7, 8, 10], 25), [[9, 9800]]], [3, Math.round(p * 0.3), 7000, 7000]];
    return [String(9000000 + (srv === '376' ? 0 : 5000) + i), n, i === 1 ? 'R5' : i < 9 && i > 1 ? 'R4' : i < 45 ? 'R3' : 'R2', might, sanc, me ? 1420 : 300 + Math.floor(R() * 1600), me ? 486200 : Math.round(R() * 9e5), 10, me ? 2400 : Math.round(R() * 5000), me ? 6000 : Math.round(R() * 7000), me ? 1.3e6 : Math.round(R() * 2.4e6 - 2e5), sq];
  });
  // when the tracker last saw each squad: the main one lately, the others a few days before
  members.forEach((m, i) => m[11].forEach((q, j) => { if (q.length > 4) q.push(Math.round(t0 / 1000) - (15 + (i ? i * 5 % 60 : 9) + j * 47) * 3600); }));
  // cities: a hive, and three that stand somewhere else; each one's place on the server by might, kills and strongest squad
  const xy = Object.fromEntries(members.map((m, i) => [m[0], [22, 41, 63].includes(i) ? [[388, 466], [702, 95], [214, 640]][[22, 41, 63].indexOf(i)] : [400 + (i % 10) * 3, 250 + Math.floor(i / 10) * 3]]));
  const place = f => { const l = [...members].sort((a, b) => f(b) - f(a)); return u => 3 + l.findIndex(m => m[0] === u) * 4; }, pw = place(m => m[3]), ki = place(m => m[6]), sqp = place(m => m[11][0][1]);
  return { heroes: HERO, at: Math.round(t0 / 1000) - 15 * 3600, power: members.reduce((a, m) => a + m[3], 0), count: members.length, members, xy, ranks: Object.fromEntries(members.map(m => [m[0], [pw(m[0]), ki(m[0]), sqp(m[0])]])) };
}
// what build/extras.js brings: past caravans, the alliance's might by day and past KvKs
function extras(srv, today, t0, r) {
  const R = rnd(srv === '376' ? 91 : 97), M = r.members, w = m => [m[0], m[1]], trips = [], of = {};
  for (let i = 1; i <= 6; i++) { const on = [...M].map(m => [R(), m]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 20), c = M[9 + i * 3], g = M[2 + i]; if (i % 2 && !on.includes(M[0])) on[7] = M[0];
    const t = Date.parse(addD(today, -i) + 'T21:35:00Z') / 1000; trips.push([t, 0, w(c), [...w(g), i === 2 ? 'vip' : 'guard'], [0, 5, 10, 15].map(k => on.slice(k, k + 5).map(w)), i === 1 ? [['Grimble', 'FOX', 378, 0, t + 900]] : i === 4 ? [['Snagtooth', 'OWL', 381, 1, t + 600]] : []]);
    for (const m of on) { const x = of[m[0]] ||= [m[0], m[1], 0, 0, 0, t]; x[2]++; } (of[c[0]] ||= [c[0], c[1], 0, 0, 0, t])[3]++; (of[g[0]] ||= [g[0], g[1], 0, 0, 0, t])[4]++; }
  const hist = []; let v = r.power; for (let i = 0; i < 52; i++) { const j = R() < 0.25 ? 1 + Math.floor(R() * 3) : 0, l = R() < 0.25 ? 1 + Math.floor(R() * 2) : 0; hist.push([addD(today, -i), Math.round(v), M.length - (i % 3 ? 0 : 1), j, l]); v *= 1 - R() * 0.022 + 0.004; }
  const sat = addD(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 1) % 7 || 7));
  return { first: trips[5][0], trips, rides: Object.values(of), hist, kvk: [[sat, 456, 0, 1], [addD(sat, -7), 789, 1, 1], [addD(sat, -21), 374, 1, 0], [addD(sat, -28), 379, 0, 1]] };
}
// the same players a week before: lower levels, stars and power, for ⬆️ What went up and 💪 Who grew the most
function weekBefore(srv, r) {
  const R = rnd(srv === '376' ? 57 : 63), o = JSON.parse(JSON.stringify(r)); o.at -= 6 * 86400;
  o.members.forEach((m, i) => { const f = i ? R() : 0.8; m[6] = Math.round(m[6] * (1 - f * 0.05)); for (const q of m[11]) { q[1] = Math.round(q[1] * (1 - f * 0.09)); (q[4] || []).forEach((h, j) => { if (!i ? j % 2 === 0 : R() < f) { h[1] -= 1 + Math.floor(R() * 4); if (h[2] < 50) h[2] -= Math.floor(R() * 4); if (h[3]) h[3] -= 1; } }); } });
  return o;
}
function mightDays(srv, today, r) { const R = rnd(srv === '376' ? 71 : 77), out = {}; for (let i = 9; i >= 1; i--) if (i !== 6) out[addD(today, -i)] = Object.fromEntries(r.members.map(m => [m[0], Math.round(m[3] - Math.max(0, m[10]) * (i / 7) * (0.85 + R() * 0.3))])); out[today] = Object.fromEntries(r.members.map(m => [m[0], m[3]])); return out; }
function leadState(srv, today, r) {
  const players = r.members.map((m, i) => ({ id: 'p' + i, uid: m[0], name: m[1], rank: m[2], might: m[3], pw: m[3], sq: m[11][0][1], act: m[5], on: true }));
  const sun = addD(today, -new Date(today + 'T00:00:00Z').getUTCDay()), days = {};
  for (let i = -7; i < 14; i++) { const k = addD(sun, i); if (i < 11) days[k] = { c: 'p' + (12 + (i + 7) * 2), g: 'p' + (3 + (i + 7) % 6), ns: i === -3 ? ['p40'] : [] }; }
  days[addD(today, 2)].c = 'p0'; days[addD(sun, -6)].c = 'p0';
  const fri = addD(sun, 5), prev = addD(sun, -2), T = (o, n) => Array.from({ length: n }, (_, i) => 'p' + (o + i));
  const game = (date, team, time, o, me, res) => { const su = T(o, 24); if (me) su[7] = 'p0';
    const at = i => su[i];
    return { id: 'g' + team + date, date, team, time, su: su.map((id, i) => ({ id, sub: i >= 20 })), pos: { obs: [at(0), at(1)], al1: [at(2), at(3)], al2: [at(4), at(5)], mig: [at(6)], ht1: [at(7), at(8)], ht2: [at(9), at(10)], hit: [at(11), at(12), at(13)], cas: [at(0), at(7), at(11)], alt: [at(2), at(4)], rel: [at(12), at(13)] }, pl: res ? [...su.slice(0, 18), su[20]].map((id, i) => ({ id, pts: 5200000 - i * 211000 })) : [], res: !!res }; };
  return { v: 1, listAt: today, players, car: { days, minAct: 100 }, eli: { games: [game(prev, 'A', '09:00', 1, true, true), game(prev, 'B', '18:00', 30, false, true), game(fri, 'A', '09:00', 1, true), game(fri, 'B', '18:00', 30, false)] }, opt: { v: 1, cfg: { cap: 20, subCap: 10 }, weeks: { [fri]: signups(players) } } };
}
// who signed up in game for which Elixir time, and what they voted in the Discord poll
function signups(players) {
  const R = rnd(29), reg = {}, poll = {}; for (const p of players.slice(0, 58)) { const t = ['09', '18', '23'].filter((_, i) => R() < [0.62, 0.7, 0.3][i]); if (!t.length) t.push('18'); reg[p.id] = t; if (R() < 0.7) poll[p.id] = t.map(x => R() < 0.2 ? x + 's' : x).sort(); }
  return { reg, poll, pin: {}, adj: [] };
}
const POSTS = {
  '376': [['blue', 'blue', 'Undead Siege tonight', 'It starts at 16:30 server time\nPut your squads on your walls before you log off, and tick it in the app so the leaders know 🩵'], ['bramble', 'leader', 'Elixir teams are up', 'Check your spot in Alliance → Elixir. If you can’t make your time, message me before Friday'],
    ['clover', 'news', 'Server news', 'News from the server’s leaders shows up here, so everyone hears it at the same time'], ['blue', 'official', 'Patch notes', 'Short notes from the official game Discord show up here after each update'], ['tansy', 'rogue', 'Edition 12', 'This week’s gossip, awards and wins']],
  '402': [['blue', 'blue', 'Undead Siege tonight', 'It starts at 16:30 server time\nPut your squads on your walls before you log off, and tick it in the app so the leaders know 🩵'], ['fennel', 'leader', 'Elixir teams are up', 'Check your spot in Alliance → Elixir. If you can’t make your time, message me before Friday'],
    ['figwort', 'news', 'Server news', 'News from the server’s leaders shows up here, so everyone hears it at the same time'], ['blue', 'official', 'Patch notes', 'Short notes from the official game Discord show up here after each update']]
};

// t0: the moment the demo pretends it is (ms). Everything (server, build, pages) runs from there.
// prep(folder): adds more made-up files for the build (demo/make.mjs adds a KvK battle)
export async function startDemo({ out, t0, prep }) {
  fs.rmSync(out, { recursive: true, force: true }); const inD = path.join(out, 'in'), site = path.join(out, 'site'); fs.mkdirSync(inD, { recursive: true });
  const today = new Date(t0 - 72e5).toISOString().slice(0, 10), master = path.join(out, 'master.key'); fs.writeFileSync(master, randomBytes(32).toString('base64'));
  const might = {};
  for (const s of ['376', '402']) { const r = roster(s, t0); fs.writeFileSync(path.join(inD, `roster${s}.json`), JSON.stringify(r)); fs.writeFileSync(path.join(inD, `roster${s}.old.json`), JSON.stringify(weekBefore(s, r))); might[s] = mightDays(s, today, r); fs.writeFileSync(path.join(inD, `lead${s}.json`), JSON.stringify(leadState(s, today, r)));
    fs.writeFileSync(path.join(inD, `posts${s}.json`), JSON.stringify({ fields: { adopp: { day: today, s: '123' } } })); }
  fs.writeFileSync(path.join(inD, 'extras.json'), JSON.stringify({ at: Math.round(t0 / 1000) - 15 * 3600, ...Object.fromEntries(['376', '402'].map(s => [s, extras(s, today, t0, JSON.parse(fs.readFileSync(path.join(inD, `roster${s}.json`), 'utf8')))])) }));
  const act = {}; for (const s of ['376', '402']) { const M = JSON.parse(fs.readFileSync(path.join(inD, `roster${s}.json`), 'utf8')).members; act[s] = {};
    for (let i = 5; i >= 1; i--) act[s][addD(today, -i)] = Object.fromEntries(M.map((m, j) => [m[0], [29, 47, 66].includes(j) ? m[5] : Math.round(m[5] * Math.max(0.1, 1 - i * 0.18))])); }
  fs.writeFileSync(path.join(inD, 'hist.json'), JSON.stringify({ ...might, act }));
  fs.copyFileSync(path.join(REPO, 'site/hq.html'), path.join(inD, 'hq.html'));
  if (prep) prep(inD);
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
  const handle = b => { const r = S.handle(b), on = o => { if (o && typeof o === 'object') { if (o.picks || o.inbox) o.dcplan = true; else for (const k of ['feed', '376', '402']) on(o[k]); } }; on(r);
    if (b.op === 'activity') r.seen.forEach((x, i) => { x.at = i % 11 === 7 ? null : new Date(t0 - (i * 7 % 46 + 1) * 36e5).toISOString(); }); // when each one last opened the app
    return r; };
  return { ...S, handle, today, t0, site };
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
    DB.box.push({ id: DB.id++, u: me, srv: s, kind: 'help', lead: false, subject: 'Which hero next', body: 'I have enough shards for one more star. Who should get it?', status: 'done', reply: 'Zoya first, then finish Marlena’s stars', at: ago(30) });
    seedLead(s);
  }
  // the leaders' side: who holds which role, mail from members, a recap, time off, who's coming and a few jobs already ticked
  function seedLead(s) {
    const mm = Object.values(mem).filter(m => m.role !== 'king' && m.srvs.includes(s)), L = mm.filter(m => m.role !== 'member').map(m => m.u), U = mm.filter(m => m.role === 'member' && m.u !== USER[s]).map(m => m.u);
    const R = ['manager', 'godofwar', 'recruiter', 'shapeshifter', 'goddess', 'guide', 'progresstracker', 'diplomat'], council = U.slice(0, 2);
    DB.docs[s].roles = { v: { who: Object.fromEntries(R.map((r, i) => [r, [L[i]]])), council, names: Object.fromEntries([...L, ...council].map(u => [u, mem[u].n])) }, rev: 1 };
    [['safehouse', U[21], 'A problem with another player', 'x', 'new', 9], ['idea', U[17], 'An idea for the app', 'x', 'seen', 7], ['rank', U[14], 'Rank', 'Can I move up to R3? I’m on every day and I join all the rallies', 'working', 5], ['help', U[8], 'Undead Siege', 'My walls went down on wave 17. Which squad should I leave at home, and how many troops do I need?', 'new', 2]]
      .forEach(([kind, u, subject, body, status, h]) => DB.box.push({ id: DB.id++, u, srv: s, kind, lead: false, subject, body, status, reply: null, at: ago(h) }));
    DB.posts.unshift({ id: DB.id++, srv: s, author: 'blue', kind: 'recap', title: 'Server recap: Monday to Wednesday', body: 'What happened\n- The server’s leaders agreed the times for Saturday\n- Two alliances moved closer to the middle\n\nWhat’s next\n- The truce agreement goes up at 17:00 today\n- Remind everyone to shield before Saturday', urgent: false, at: ago(4) });
    const row = (u, a, b, note, src) => ({ id: 'aw' + u, u, n: mem[u].n, from: addD(today, a), to: addD(today, b), note, by: u, ...(src ? { src } : {}), at: t0 });
    DB.docs[s].away = { v: { rows: [row(U[11], -1, 2, 'Holiday, shield up'), row(U[19], 2, 5, 'Low activity'), row(U[26], 4, 9, 'Travelling', 'discord')] }, rev: 1 };
    const pick = (event, list) => list.forEach(([choice, a, b]) => U.slice(a, b).forEach(u => DB.picks.push({ srv: s, u, event, choice })));
    const ck = 'ch' + today.replace(/-/g, ''); pick(ck, [['c1', 0, 9], ['c2', 9, 14], ['off', 14, 18], ['no', 18, 20]]); pick('siege', [['in', 0, 24], ['no', 24, 27]]); pick('royal', [['in', 2, 21], ['no', 21, 23]]); pick('crystal', [['s1', 0, 8], ['s2', 8, 15], ['no', 15, 17]]);
    pick('walls' + today.replace(/-/g, ''), [['y', 0, 17]]); pick('reinf' + today.replace(/-/g, ''), [['y', 5, 7]]); pick('pandemic', [['L9d', 0, 6], ['L7', 6, 17]]);
    [['n-kw', 1], ['dccheck', 0], ['tech', 3]].forEach(([task, i]) => DB.duty.push({ srv: s, day: today, task, u: L[i], username: L[i], who: mem[L[i]].n, state: 'done', helping: false }));
    if (s === '376') DB.bot.links = [];
    DB.bot.links.push({ id: '10000000000000' + s, srv: s, u: U[33], typed: `[${s === '376' ? 'DEN' : 'PRSM'}] ${mem[U[33]].n}`, dname: 'sunnyside.up', st: 'pending', at: ago(0.3) }, ...[4, 9, 12].map(i => ({ id: '20000000000' + s + i, srv: s, u: U[i], typed: mem[U[i]].n, dname: mem[U[i]].n.toLowerCase() + '.plays', st: 'ok', at: ago(40 + i) })));
  }
}
