// Alliance app data builder (Blue's DEN + PRSM members app).
// node build.mjs <inDir> <outDir> [--now <ms>]
// inDir: roster376.json, roster402.json (HQ db roster/<srv> data), den-state.json, prsm-state.json
//        (leadership pages' state JSON), posts376.json, posts402.json (HQ db posts/<srv> data, optional),
//        logins.json (HQ db logins/all data, optional on the first run)
// outDir: data.js (publish as the app's data.js), logins.json (save back to HQ db logins/all), report.json
// Never deletes a login: players who left get `left` and drop out of data.js; they keep their PIN if they come back.
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto as C, createHmac } from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const [inDir, outDir] = process.argv.slice(2);
const srcDir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src'); // the app's source (the posting-schedule planner is in p10.js)
const NOW = (() => { const i = process.argv.indexOf('--now'); return i > 0 ? +process.argv[i + 1] : Date.now(); })();
const rd = (f, opt) => { const p = path.join(inDir, f); if (!fs.existsSync(p)) { if (opt) return null; throw new Error('missing ' + p); } return JSON.parse(fs.readFileSync(p, 'utf8')); };
const unwrap = o => o && o.data && !Array.isArray(o.data) && (o.data.members || o.data.users || o.data.fields || o.data.saved) ? o.data : o; // accepts db_get lines too

const ITER = 150000;
const SRVS = { '376': { al: 'DEN', name: 'DEN OF ROGUES', state: 'den-state.json', blue: '407095828856' }, '402': { al: 'PRSM', name: 'Prism', state: 'prsm-state.json', blue: '447771558290' } };
const KING = 'blue';
// Blue's leader roles and her notices (config/roles.json: {"376": {"<uid>": "Diplomat", …}}; config/notes.json: {"all": [{title, text, urgent, date, until}], "376": […]})
const CONF = rd('roles.json', true) || {}, NOTES = rd('notes.json', true) || {};
// {srv: {uid: squad no.}}: the squad each player marked as their main in Blue's HQ (Me tab). The daily run reads it from the server.
const MAINPICK = rd('main-picks.json', true) || {};
const titleOf = (srv, uid) => String((CONF[srv] || {})[String(uid)] || '');

// ---------- names → usernames ----------
// look-alike and Cyrillic letters to Latin, so "Вluе" → "blue" and "Дрифтëp" → "driftep"
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e', ґ: 'g' };
// capital look-alikes keep their Latin look (В looks like B, Н like H, Р like P, С like C, Т like T, Х like X, К like K, М like M, А like A, Е like E, О like O, У like Y)
const CAPS = { А: 'a', В: 'b', Е: 'e', К: 'k', М: 'm', Н: 'h', О: 'o', Р: 'p', С: 'c', Т: 't', У: 'y', Х: 'x', І: 'i' };
// small letters that look Latin: р→p, с→c, у→y, х→x, е→e, о→o, а→a (the look wins over the sound for these)
const LOOK = { р: 'p', с: 'c', у: 'y', х: 'x', е: 'e', о: 'o', а: 'a', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', һ: 'h', ӏ: 'l', ԛ: 'q', ԝ: 'w', ѵ: 'v', ӧ: 'o', ё: 'e' };
export function uname(s) {
  const str = String(s || '').normalize('NFKC');
  // a real Cyrillic name (has letters with no Latin twin) is spelled by sound; look-alike names keep their look
  const sound = /[бгджзийлптфцчшщъыьэюяБГДЖЗИЙЛПФЦЧШЩЪЫЬЭЮЯ]/.test(str);
  let out = '';
  for (const ch of str) {
    const lo = ch.toLowerCase();
    if (!sound && CAPS[ch]) out += CAPS[ch];
    else if (!sound && LOOK[ch]) out += LOOK[ch];
    else if (TR[lo] !== undefined) out += TR[lo];
    else out += ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  return out.replace(/[^a-z0-9]/g, '');
}

// ---------- crypto (same as the page) ----------
const enc = new TextEncoder();
const b64 = u8 => Buffer.from(u8).toString('base64');
const sha = async s => new Uint8Array(await C.subtle.digest('SHA-256', enc.encode(s)));
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
export const lookupId = async u => hex(await sha('lasylum-app|id|' + u)).slice(0, 24);
async function pinKey(u, pin) {
  const salt = (await sha('lasylum-app|salt|' + u)).slice(0, 16);
  const base = await C.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  return C.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
}
const rawKey = async raw => C.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
async function seal(key, obj) {
  const iv = C.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
  return b64(iv) + '.' + b64(ct);
}
const newPin = used => { for (;;) { const p = String(C.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); if (used.has(p) || /^(\d)\1+$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p)) continue; used.add(p); return p; } };

// ---------- HQ's member maths (same rules as Blue's HQ › Alliance › Who needs help) ----------
const FLAG_DEF = { cap: 10, full: true, mixed: true, weak: true, stars: 0, drop: 10, act: 0 };
const SKCAP = { 0: 1, 4: 6, 5: 8, 6: 10, 7: 15, 8: 20, 9: 25, 10: 30 }; // skill cap by stars (game-mechanics.md; 1–3★ unconfirmed, left out)
const fm = n => n == null ? '–' : Math.abs(n) >= 1e9 ? (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B' : Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.abs(n) >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
const nf = n => Number(n).toLocaleString('en-AU');
function members(r, flags, picks) {
  const hn = id => (r.heroes && r.heroes[id]) || ('#' + id);
  const list = r.members.map(m => { const [uid, name, rank, might, sanc, act, kills, vip, honor, tech, d7, sq] = m;
    const full = sq.filter(q => q[1] > 0), pk = picks ? Number(picks[String(uid)]) : 0;
    const main = (pk && full.find(q => q[0] === pk)) || full.find(q => q[0] === 1 && q.length > 4) || full.find(q => q.length > 4) || full[0] || null;
    return { uid: String(uid), name, rank, might, sanc, act, kills, vip, honor, tech, d7, sq, full, main, mainPow: main ? main[1] : 0 }; });
  const ratios = list.filter(m => m.mainPow && m.might).map(m => m.mainPow / m.might).sort((a, b) => a - b), med = ratios.length ? ratios[Math.floor(ratios.length / 2)] : 0;
  const f = Object.assign({}, FLAG_DEF, flags || {});
  // a squad's flags, as if it were the main one (each player can pick their main squad in the app)
  const sqFlags = (m, main) => {
    const fl = [];
    if (!main) { fl.push({ k: 'none', t: 'No squad data yet', msg: '' }); return fl; }
    const [, mainPow, sold, load] = main, heroes = main[4] || [], troops = main[5] || [], cap = 5 * m.sanc, st = h => Math.floor(h[2] / 5);
    // weak = main squad power / might is 20%+ under the alliance's middle player. It only ranks people; the tips below say what to do.
    const weak = !!(f.weak && med && mainPow / m.might < med * 0.8);
    if (weak) fl.push({ k: 'weak', w: 3, t: `Main squad ${fm(mainPow)}, low for ${fm(m.might)} might`, msg: '' });
    const gap = weak ? Math.min(5, f.cap || 5) : f.cap;
    if (gap) { const low = heroes.filter(h => h[1] <= cap - gap).sort((a, b) => a[1] - b[1]); if (low.length) fl.push({ k: 'cap', w: low.length >= 3 ? 2 : 1, t: `${low.length} main-squad hero${low.length > 1 ? 'es' : ''} ${gap}+ levels under the cap (${cap})`, msg: `level up ${low.slice(0, 3).map(h => `${hn(h[0])} (Lv ${h[1]} → ${cap})`).join(', ')}${low.length > 3 ? ` and ${low.length - 3} more` : ''}, since your hero level cap is ${cap}` }); }
    const top = Math.max(...heroes.map(st)), lowS = heroes.filter(h => st(h) < 10).sort((a, b) => a[2] - b[2])[0];
    if (lowS && (weak || (f.stars && st(lowS) < f.stars) || top - st(lowS) >= 2)) { const s1 = st(lowS); fl.push({ k: 'stars', w: 1, t: `${hn(lowS[0])} only ${s1}★`, msg: `star up ${hn(lowS[0])} next whenever you get ${hn(lowS[0])} shards (${s1}★, the lowest in your main squad)${SKCAP[s1] && SKCAP[s1 + 1] ? `: ${s1 + 1}★ lifts the skill cap from Lv ${SKCAP[s1]} to Lv ${SKCAP[s1 + 1]}` : ''}` }); }
    if (f.full && load && sold < load * 0.9) fl.push({ k: 'full', w: 2, t: `Main squad ${nf(sold)}/${nf(load)} troops when last seen`, msg: `top up your main squad’s troops before rallies (it had ${nf(sold)} of ${nf(load)} when last seen)` });
    if (f.mixed && troops.length > 1) { const best = Math.max(...troops.map(t => t[0])); fl.push({ k: 'mixed', w: 1, t: `Mixed troops (${troops.map(t => 'T' + t[0]).join(' + ')})`, msg: `fill your main squad with T${best} only (it mixes ${troops.map(t => 'T' + t[0]).join(' and ')})` }); }
    if (weak && heroes.length && !fl.some(x => x.msg)) fl.push({ k: 'gear', w: 1, t: 'Heroes maxed: gap is gear, skills or Raven', msg: 'your main heroes are at max level and stars, so the gap is gear, skills or Raven (the tracker can’t see those). Gear first: your DPS heroes’ swords, then their gauntlets' });
    return fl;
  };
  list.forEach(m => {
    m.flags = sqFlags(m, m.main);
    if (!m.main) return;
    if (f.drop && m.d7 != null && m.d7 < 0 && -m.d7 / m.might * 100 > f.drop) m.flags.push({ k: 'drop', w: 1, t: `Might down ${Math.round(-m.d7 / m.might * 100)}% in 7 days`, msg: 'drop' });
    if (f.act && m.act != null && m.act < f.act) m.flags.push({ k: 'act', w: 1, t: `Weekly activity ${m.act}`, msg: 'doing your daily tasks each day will lift your weekly activity' });
  });
  // tips from the player's own stats (not squad): tech donations and weekly activity against the alliance's middle player
  const acts = list.filter(m => m.act != null).map(m => m.act).sort((a, b) => a - b), medAct = acts.length ? acts[Math.floor(acts.length / 2)] : 0;
  list.forEach(m => {
    if (m.tech === 0) m.flags.push({ k: 'tech', w: 0.5, t: 'No tech donated today when last checked', msg: 'donate to alliance tech every day before reset (it showed 0 today when we last checked)' });
    if (medAct && m.act != null && m.act < medAct * 0.5) m.flags.push({ k: 'lowact', w: 0.5, t: `Weekly activity ${nf(m.act)} (alliance middle ${nf(medAct)})`, msg: `doing your daily tasks each day will lift your weekly activity (it was ${nf(m.act)} this week)` });
  });
  list.forEach(m => m.score = m.flags.reduce((p, x) => p + (x.w || 0), 0));
  const NONSQ = new Set(['drop', 'act', 'tech', 'lowact']);
  list.forEach(m => { const other = m.flags.filter(x => NONSQ.has(x.k)); m.altFlags = Object.fromEntries(m.full.map(q => [q[0], sqFlags(m, q).concat(other)])); });
  [...list].sort((a, b) => b.might - a.might).forEach((m, i) => m.rankNo = i + 1);
  list.hn = hn;
  return list;
}
// Blue, 21 Dec: "the progress tracker messages are cringe. make them calm and guiding." Plain, friendly, step by step, no hype.
const dmText = (m, s) => {
  const tips = m.flags.filter(f => f.msg && f.k !== 'drop').sort((a, b) => b.w - a.w).slice(0, 2), drop = m.flags.some(f => f.k === 'drop');
  if (!tips.length && !drop) return '';
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const bits = [`Hi ${m.name},`];
  if (tips.length === 1) bits.push(`I had a look at your account on the tracker. One thing that would help most right now: ${tips[0].msg}.`);
  else if (tips.length) bits.push('I had a look at your account on the tracker. Two things that would help most right now:', ...tips.map((f, i) => `${i + 1}. ${cap(f.msg)}.`));
  if (drop) bits.push(tips.length ? 'I also noticed your might went down a little this week, so just checking everything’s okay' : 'I noticed your might went down a little this week, so just checking everything’s okay');
  bits.push(tips.length ? 'If you’d like a hand with any of it, just message me.' : 'If anything’s going on, or you’d like help getting back on track, just let me know.');
  return bits.join(' ').replace(/\s+/g, ' ').trim();
};
const myTips = m => { return m.flags.filter(f => f.msg && f.k !== 'drop').sort((a, b) => b.w - a.w).map(f => f.msg.charAt(0).toUpperCase() + f.msg.slice(1) + '.'); };
const isLeadRank = r => /^R[45]\b/.test(String(r || ''));

// ---------- leadership pages: caravan + Elixir ----------
const ELIB = [['obs', 'Observatory', '🔭', 1], ['al1', 'Alchemy 1', '⚗️', 1], ['al2', 'Alchemy 2', '⚗️', 1], ['mig', 'Migration Portal', '🌀', 1], ['ht1', 'Healing Tents 1 & 2', '⛺', 1], ['ht2', 'Healing Tents 3 & 4', '⛺', 1], ['hit', 'Enemy Hitters', '💥', 1], ['cas', 'Elixir Castle', '🏰', 2], ['alt', 'Cursed Altar', '💀', 2], ['rel', 'War Relic', '⚔️', 2]];
const sDay = ms => new Date(ms - 2 * 3600e3).toISOString().slice(0, 10); // server date (UTC−2)
const addD = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const sunday = k => addD(k, -new Date(k + 'T00:00:00Z').getUTCDay());

function leadInfo(st, today) {
  const P = new Map((st.players || []).map(p => [p.id, p]));
  const nm = id => (P.get(id) || {}).name || '';
  const uidOf = id => { const p = P.get(id); return p && p.uid ? String(p.uid) : ''; };
  const days = (st.car && st.car.days) || {};
  const from = addD(sunday(today), -7), to = addD(sunday(today), 13);
  const car = Object.keys(days).filter(k => k >= from && k <= to).sort().map(k => { const d = days[k]; return [k, nm(d.c), nm(d.g), (d.ns || []).map(nm).filter(Boolean)]; });
  // per player caravan history: turns (drove or picked), no-shows, upcoming days
  const per = {};
  const P_ = id => per[id] || (per[id] = { turns: 0, ns: 0, days: [], nsDays: [] });
  for (const [k, d] of Object.entries(days)) {
    if (d.c) { const x = P_(d.c); x.days.push(k); if (k < today) x.turns++; }
    for (const id of d.ns || []) { const x = P_(id); x.ns++; x.nsDays.push(k); if (d.c !== id && k < today) x.turns++; }
  }
  // Elixir: the last two game dates
  const games = ((st.eli && st.eli.games) || []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const dates = [...new Set(games.map(g => g.date))].slice(-2);
  const eg = games.filter(g => dates.includes(g.date)).map(g => ({
    date: g.date, team: g.team, time: g.time || '', res: !!g.res,
    pos: Object.fromEntries(ELIB.map(([b]) => [b, ((g.pos || {})[b] || []).map(nm)])),
    su: (g.su || []).map(x => [nm(x.id), x.sub ? 1 : 0]).filter(x => x[0]),
    pts: (g.pl || []).map(x => [nm(x.id), x.pts]).filter(x => x[0]).sort((a, b) => b[1] - a[1]),
    _su: g.su || [], _pos: g.pos || {}, _pl: g.pl || []
  }));
  const eliOf = id => eg.filter(g => g._su.some(x => x.id === id) || Object.values(g._pos).some(a => (a || []).includes(id))).map(g => {
    const s = g._su.find(x => x.id === id), pl = g._pl.find(x => x.id === id);
    return { date: g.date, team: g.team, time: g.time, sub: s ? !!s.sub : false, res: g.res, pts: pl ? pl.pts : null, spots: ELIB.filter(([b]) => ((g._pos[b] || []).includes(id))).map(([b, n, e, sec]) => [sec, e, n]) };
  });
  const pidByUid = new Map((st.players || []).filter(p => p.uid && !p.gone).map(p => [String(p.uid), p.id]));
  const noShows = Object.entries(per).filter(([, x]) => x.ns).map(([id, x]) => [nm(id), x.ns, x.nsDays.sort().pop()]).filter(x => x[0]).sort((a, b) => b[1] - a[1]);
  const turns = (st.players || []).filter(p => !p.gone && p.on !== false).map(p => [p.name, (per[p.id] || {}).turns || 0]).sort((a, b) => a[1] - b[1]);
  // top 10 guard picks (Blue, 22 Dec), same rule as the leaders' ⭐ guard ideas and the server's leadInfo
  const minAct = st.car && st.car.minAct != null ? st.car.minAct : 100;
  const guards = (st.players || []).filter(p => !p.gone && p.rank && p.sq && (st.noAct || (p.act != null && p.act >= minAct))).sort((a, b) => b.sq - a.sq).slice(0, 10).map(p => [p.name, p.sq]);
  return { car, eg: eg.map(({ _su, _pos, _pl, ...g }) => g), per, eliOf, pidByUid, noShows, turns, guards, listAt: st.listAt || '' };
}

// a leadership page's saved state, straight from its index.html (read_file copy)
function stateFromHtml(f) {
  const p = path.join(inDir, f); if (!fs.existsSync(p)) throw new Error('missing ' + f.replace('.html', '-state.json') + ' or ' + f);
  const m = fs.readFileSync(p, 'utf8').match(/<script type="application\/json" id="state">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no state in ' + f); return JSON.parse(m[1]);
}

// today's alliance member list (light pull: [uid, name, rank, might, sanctuary, weekly activity, kills]) over the last full roster:
// membership, rank, might, activity and kills from the list; squads (and vip/honor/tech) from the roster when it has that player
const LISTS = rd('lists.json', true), HIST = rd('hist.json', true) || {};
function mergeList(srv, r) {
  const L = LISTS && LISTS[srv]; if (!L || !L.rows || L.rows.length < 20) return r;
  const old = new Map(r.members.map(m => [String(m[0]), m])), hs = HIST[srv] = HIST[srv] || {}, dk = sDay(L.at * 1000);
  hs[dk] = Object.fromEntries(L.rows.map(x => [String(x[0]), x[3]]));
  for (const k of Object.keys(hs).sort().slice(0, -14)) delete hs[k]; // 14 lists: the might graph on the Me tab
  // Blue, 28 Dec: "i also want an activity tracker on the leaders page". Each day's weekly activity per player (21 days kept),
  // so the Leaders → 📈 Activity page can show who's gone quiet and since when. One tracker list a day, so one number a day.
  const ha = ((HIST.act ||= {})[srv] ||= {}); ha[dk] = Object.fromEntries(L.rows.map(x => [String(x[0]), x[5]]));
  for (const k of Object.keys(ha).sort().slice(0, -21)) delete ha[k];
  killSnap(srv, dk, L.rows.map(x => [x[0], x[6]]));
  const back = Object.keys(hs).filter(k => k <= addD(dk, -7)).sort().pop(), base = back && back >= addD(dk, -9) ? hs[back] : null;
  const fresh = NOW / 1000 - r.at < 2.5 * 86400;
  const members = L.rows.map(([uid, name, rank, might, lv, act, kills, honor, tech]) => { const o = old.get(String(uid));
    const d7 = base && base[String(uid)] != null ? might - base[String(uid)] : (o && fresh ? o[10] : null);
    return [uid, name, rank, might, lv, act, kills, o ? o[7] : null, honor ?? null, tech ?? null, d7, o ? o[11] : []]; });
  return { heroes: r.heroes, at: L.at, power: L.power ?? r.power, count: members.length, squadsAt: r.at, members };
}

// Kills by day (17 kept), so "What went up" and "Who grew the most" can show kills too (Blue, 30 Dec: "yep add all the stuff u find too")
function killSnap(srv, k, rows) {
  const h = ((HIST.kl ||= {})[srv] ||= {}), v = Object.fromEntries(rows.filter(x => x[1] != null).map(x => [String(x[0]), x[1]])); if (Object.keys(v).length) h[k] = v;
  for (const x of Object.keys(h).sort().slice(0, -17)) delete h[x];
}
// {uid: kills gained} from the day the squads are compared with (the nearest list within 2 days of it) to the newest list
function killsUp(srv, since) {
  const h = (HIST.kl || {})[srv] || {}, ks = Object.keys(h).sort(), to = ks[ks.length - 1]; if (!since || !to) return {};
  const from = ks.filter(k => k < to && k >= addD(since, -2) && k <= addD(since, 2)).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(since)) - Math.abs(Date.parse(b) - Date.parse(since)))[0]; if (!from) return {};
  return Object.fromEntries(Object.keys(h[to]).filter(u => h[from][u] != null).map(u => [u, Math.max(0, h[to][u] - h[from][u])]));
}

// ---------- more from the tracker (Blue, 30 Dec: "yep add all the stuff u find too"): build/extras.js and the xy and ranks in squads.js ----------
const EX = rd('extras.json', true) || {};
// the alliance's caravans, newest first: [start (unix s), still on the road, coachman, guest, 'vip' or 'guard', [4 wagons of names], [[name, tag, server, got through] of who tried to plunder it]]
function caravans(srv, list) {
  const now = new Map(list.map(m => [String(m.uid), m.name])), nm = p => p ? now.get(String(p[0])) || p[1] : '';
  return ((EX[srv] || {}).trips || []).slice().sort((a, b) => b[0] - a[0]).slice(0, 30).map(([t, road, c, g, w, raids]) => [t, road, nm(c), nm(g), g ? g[2] : '', w.map(x => x.map(nm)), (raids || []).map(x => x.slice(0, 4))]);
}
// who boarded how often in those caravans, for leaders: {from: first day on record, v: {uid: [rides, times coachman, times guest, last one (unix s)]}}
function rides(srv, list) {
  const x = EX[srv]; if (!x || !x.first) return null; const of = Object.fromEntries((x.rides || []).map(r => [r[0], r.slice(2)]));
  return { from: sDay(x.first * 1000), n: (x.trips || []).length, v: Object.fromEntries(list.filter(m => of[m.uid]).map(m => [m.uid, of[m.uid]])) };
}
// cities away from the hive. The hive is the biggest group of cities that stand within 15 tiles of each other; the number is how far off the nearest of them is.
function hive(raw, list) {
  const P = list.filter(m => (raw.xy || {})[m.uid]).map(m => [m.uid, ...raw.xy[m.uid]]); if (P.length < 10) return null;
  const far = (a, b) => Math.max(Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])), left = new Set(P); let H = [];
  while (left.size) { const st = [left.values().next().value], c = []; left.delete(st[0]); while (st.length) { const a = st.pop(); c.push(a); for (const b of [...left]) if (far(a, b) <= 15) { left.delete(b); st.push(b); } } if (c.length > H.length) H = c; }
  if (H.length < P.length / 2) return null; // no one hive to measure from
  const mid = i => H.map(p => p[i]).sort((a, b) => a - b)[Math.floor(H.length / 2)], hs = new Set(H);
  return { at: raw.at || null, c: [mid(1), mid(2)], n: H.length, of: P.length, out: P.filter(p => !hs.has(p)).map(p => [...p, Math.min(...H.map(h => far(p, h)))]).sort((a, b) => b[3] - a[3]) };
}

// What went up (Blue, 30 Dec: "yes" to showing what each person gained, and who grew the most for leaders). hist.json keeps the squads of
// each refresh that pulled them, by the server day of the pull (10 kept): {uid: [[[squad, power], ...], {hero id: [level, star steps, Hall of Honor]}]}.
// Gains cover about a week, because the tracker only sees a squad every few days: the newest snapshot against the newest one that's at least
// 7 days older (14 at most). When there's none that old yet, the oldest one we have.
function squadSnap(srv, r) {
  if (!r || !r.at || !Array.isArray(r.members)) return;
  const hs = ((HIST.sq ||= {})[srv] ||= {}), k = sDay(r.at * 1000), v = {};
  for (const m of r.members) { const sq = m[11] || [], h = {};
    for (const q of sq) for (const x of q[4] || []) { const o = h[x[0]] || [0, 0, null]; h[x[0]] = [Math.max(o[0], x[1]), Math.max(o[1], x[2]), x[3] == null ? o[2] : Math.max(o[2] || 0, x[3])]; }
    if (sq.some(q => q[1] > 0)) v[String(m[0])] = [sq.filter(q => q[1] > 0).map(q => [q[0], q[1]]), h]; }
  if (Object.keys(v).length) hs[k] = v;
  if (!((HIST.kl || {})[srv] || {})[k]) killSnap(srv, k, r.members.map(m => [m[0], m[6]]));
  for (const x of Object.keys(hs).sort().slice(0, -10)) delete hs[x];
}
// [first day, [days after it, might], ...]
function mightDays(srv, uid) {
  const l = Object.keys(HIST[srv] || {}).sort().map(k => [k, HIST[srv][k][uid]]).filter(x => x[1] != null); if (!l.length) return null;
  return [l[0][0], ...l.map(([k, v]) => [Math.round((Date.parse(k) - Date.parse(l[0][0])) / 864e5), v])];
}
function gains(srv, r) {
  const hs = (HIST.sq || {})[srv] || {}, k = r.squadsAt || r.at ? sDay((r.squadsAt || r.at) * 1000) : '', days = Object.keys(hs).filter(x => x < k && x >= addD(k, -14)).sort();
  const from = days.filter(x => x <= addD(k, -7)).pop() || days[0], out = { since: from || null, to: k || null, of: {} }; if (!from || !hs[k]) return out;
  for (const [uid, [sq, h]] of Object.entries(hs[k])) { const o = hs[from][uid]; if (!o) continue;
    const was = Object.fromEntries(o[0]), s = sq.filter(q => was[q[0]] > 0 && q[1] !== was[q[0]]).map(q => [q[0], q[1] - was[q[0]]]);
    const up = Object.entries(h).filter(([id]) => o[1][id]).map(([id, x]) => { const y = o[1][id]; return [id, y[0], x[0], y[1], x[1], y[2], x[2]]; })
      .filter(x => x[2] > x[1] || x[4] > x[3] || (x[5] != null && x[6] > x[5]));
    out.of[uid] = { s, h: up }; }
  return out;
}

// the last 14 days of each current member's weekly activity for 📈 Activity (null = no list that day or not in it)
function actOut(srv, list) {
  const ha = (HIST.act || {})[srv] || {}, days = Object.keys(ha).sort().slice(-14);
  return { days, v: Object.fromEntries(list.map(m => [String(m.uid), days.map(d => ha[d][String(m.uid)] ?? null)])) };
}

// KvK attendance (Blue, 28 Dec: yes to a list in Blue's HQ, updated at each refresh). kvk.json (build/kvk.js, optional) holds the last Saturday
// battle: who the tracker saw around the Royal City, every 5 minutes. hist.json keeps 8 battles, each with the member list from right after it,
// so people who joined later never show as "not seen".
function kvkOut(srv, list) {
  const K = rd('kvk.json', true), x = K && K[srv], h = ((HIST.kvk ||= {})[srv] ||= {}), now = new Map(list.map(m => [String(m.uid), m]));
  if (x && x.day && x.start && x.end && Array.isArray(x.rows)) {
    const old = h[x.day] || {}, ls = HIST[srv] || {}, lk = Object.keys(ls).filter(k => k >= x.day).sort()[0];
    h[x.day] = { foe: x.foe, side: x.side, start: x.start, end: x.end, won: x.won, hold: x.hold, times: x.times,
      on: old.on || (lk && lk <= addD(x.day, 2) ? Object.keys(ls[lk]) : null), seen: { ...old.seen, ...Object.fromEntries(x.rows.map(r => [String(r[0]), [r[1], r[2]]])) } };
  }
  for (const k of Object.keys(h).sort().slice(0, -8)) delete h[k];
  return Object.keys(h).sort().reverse().map(k => {
    const b = h[k], T = b.times.filter(t => t >= b.start && t <= b.end), rows = [], early = [];
    for (const [uid, [name, iv]] of Object.entries(b.seen)) {
      const z = t => (iv.find(([, f, to]) => t >= f && t <= to) || [0])[0], hit = T.filter(z), nm = now.has(uid) ? now.get(uid).name : name;
      // [uid, name, looks they were seen at, zones (1 = Cursed Land, 2 = near the Royal City), first look, last look, still in the alliance]
      if (hit.length) rows.push([uid, nm, hit.length, [...new Set(hit.map(z))].sort(), hit[0], hit[hit.length - 1], now.has(uid) ? 1 : 0]); else early.push([uid, nm, Math.min(...iv.map(i => i[1])), now.has(uid) ? 1 : 0]);
    }
    const got = new Set(rows.concat(early).map(r => r[0])), on = b.on || [...now.keys()], miss = on.filter(u => !got.has(u));
    return { k, foe: b.foe, side: b.side, start: b.start, end: b.end, won: b.won, hold: b.hold, n: T.length, of: miss.length + got.size, rows, early, miss: miss.filter(u => now.has(u)).map(u => [u, now.get(u).name]), gone: miss.filter(u => !now.has(u)).length };
  });
}

// ---------- push plan: what to send when, for the next ~36 hours (the server's tick sends them) ----------
function hqCalendar() {
  const hq = fs.existsSync(path.join(inDir, 'hq.html')) ? fs.readFileSync(path.join(inDir, 'hq.html'), 'utf8') : '';
  const a = hq.indexOf('const esc = '), b = hq.indexOf("// ---------- Blue's daily list ----------");
  if (a < 0 || b < a) return null;
  const ctx = { window: {}, Intl, Date, Math, JSON, String, Number, Object, Array, Set, Map, console };
  vm.createContext(ctx);
  // Blue's posting schedule planner (src/p10.js, between its <plan> markers) runs on the same calendar
  const p10 = fs.existsSync(path.join(srcDir, 'p10.js')) ? fs.readFileSync(path.join(srcDir, 'p10.js'), 'utf8') : '', pa = p10.indexOf('// <plan>'), pb = p10.indexOf('// </plan>');
  const plan = pa >= 0 && pb > pa ? p10.slice(pa, pb) : 'const planPosts = null;';
  vm.runInContext(hq.slice(a, b) + '\n' + plan + '\n;globalThis.__HQ = { SRV, SB, SBN, AD, SAVE, events, rounds, at, add, dow, wk, pickH, cheeseDay, hm, planPosts, setNoKvk: f => { globalThis.noKvk = f; } };', ctx, { timeout: 5000 });
  return ctx.__HQ;
}
// Caravan and Elixir live in Supabase now (docs k 'lead'): the server works out members' views and reminders from them.
const LIVE_LEAD = true;
function pushPlan(userOf) {
  const H = hqCalendar(); if (!H) return [];
  const items = [], from = NOW, to = NOW + 36 * 3600e3, wkOf = k => { const d = (new Date(k + 'T00:00:00Z').getUTCDay() + 6) % 7; return addD(k, -d); };
  H.setNoKvk(c => { const o = AL[c.srv] && AL[c.srv].opp; return !!(o && o.noKvk && H.wk(o.day) === H.wk(c.k)); });
  const add = (it) => { if (it.at > from && it.at <= to) items.push(it); };
  const min = 60e3;
  for (let i = 0; i < 3; i++) {
    const k = addD(sDay(NOW), i), d = H.dow(k), ad = H.AD[d], nx = H.AD[(d + 1) % 7];
    const keep = H.SAVE.filter(([, ds]) => ds.includes((d + 1) % 7) && !ds.includes(d)).map(([n]) => n.toLowerCase()).slice(0, 3);
    add({ key: `duel-${k}`, at: H.at(k, 0).getTime() + 10 * min, topic: 'duel', srvs: Object.keys(SRVS),
      title: d === 0 ? '🗓️ No Alliance Duel today' : `⚔️ ${ad.n}: ${ad.theme}`,
      body: `${ad.sub}${(d + 1) % 7 ? ` Tomorrow is ${nx.theme}${keep.length ? `, so hold your ${keep.join(', ')}` : ''}.` : ''}`.slice(0, 200) });
    add({ key: `reset-${k}`, at: H.at(k, 24).getTime() - 30 * min, topic: 'reset', srvs: Object.keys(SRVS), title: '⏰ Reset in 30 minutes', body: ((ad.points || []).some(p => p[2] === 'falcon') ? 'Claim all your Falcon Quests for the duel, finish your arena' : 'Finish your arena') + ', donate to alliance tech and send gatherers out before the day ends.' }); // Blue, 28 Dec: claim all Falcon Quests 30 min before reset on Falcon days
    for (const s of Object.keys(SRVS)) {
      const cfg = H.SRV[s], ev = H.events(cfg, k), al = SRVS[s].al;
      for (const r of ev.rows) {
        add({ key: `ev-${s}-${k}-${r.n}`, at: H.at(k, r.h).getTime() - 10 * min, topic: 'events', srvs: [s], title: `${r.e} ${r.n} in 10 minutes`, body: `${al}: ${r.n} starts at ${H.hm(r.h)} server time.${r.note ? ' ' + r.note.charAt(0).toUpperCase() + r.note.slice(1) + '.' : ''}` });
        const m = /^Cheese Thief (\d)$/.exec(r.n);
        if (m) add({ key: `cheese-${s}-${k}-${m[1]}`, at: H.at(k, r.h).getTime() - 15 * min, topic: 'cheese', srvs: [s], pick: { srv: s, event: 'ch' + k.replace(/-/g, ''), week: wkOf(k), choices: ['c' + m[1]] }, title: `🧀 Your Cheese Thief ${m[1]} in 15 minutes`, body: `You picked this one. It starts at ${H.hm(r.h)} server time.` });
      }
      // caravan turns and Elixir games, per player
      const pick = H.pickH(cfg);
      for (const [key, me] of Object.entries(ME)) {
        if (!key.startsWith(s + ':') || !userOf[key]) continue;
        if (LIVE_LEAD) continue;
        if ((me.car && me.car.days || []).includes(k)) add({ key: `car-${s}-${k}-${userOf[key]}`, at: H.at(k, pick).getTime() - 15 * min, topic: 'caravan', srvs: [s], users: [userOf[key]], title: '🚚 Your caravan turn today', body: `${al}: the coachman is picked at ${H.hm(pick)} server time. Be online to drive it.` });
        for (const g of me.eli || []) if (g.date === k && /^\d\d?:\d\d$/.test(g.time || '')) { const [hh, mm] = g.time.split(':').map(Number);
          add({ key: `eli-${s}-${k}-${g.team}-${userOf[key]}`, at: H.at(k, hh + mm / 60).getTime() - 30 * min, topic: 'elixir', srvs: [s], users: [userOf[key]], title: `🧪 Elixir Scramble at ${g.time}`, body: g.sub ? `You’re a sub for team ${g.team}. Be ready in case you’re needed.` : `You’re on team ${g.team}${g.spots && g.spots.length ? ` at ${g.spots.map(x => x[2]).join(', ')}` : ''}.` }); }
      }
    }
  }
  // Blue's posting schedule (21 Dec): each day's Discord posts and the leaders' job post, 3 days ahead; the server fills the {{bits}} and posts them
  if (H.planPosts) for (let i = 0; i < 3; i++) {
    const k = addD(sDay(NOW), i);
    for (const s of Object.keys(SRVS)) {
      const P = H.planPosts(s, k), carry = [];
      for (const j of [1, 2]) { const k2 = addD(k, -j); for (const t of H.planPosts(s, k2).tasks) if (t[4] >= j) carry.push({ day: k2, t }); }
      const put = it => { if (it.at > from && it.at <= NOW + 74 * 3600e3) items.push(it); };
      for (const p of P.posts) put({ key: `dc-${s}-${k}-${p.id}`, at: H.at(k, p.at).getTime(), topic: '', srvs: [s], title: p.t, body: '', dc: { ch: p.ch, b: p.b, ping: p.ping, need: p.need, ev: p.ev, k, srv: s } });
      put({ key: `dc-${s}-${k}-lead`, at: H.at(k, 0.05).getTime(), topic: '', srvs: [s], title: 'Leader jobs', body: '', dc: { ch: 'lead', b: [], tasks: P.tasks, carry, k, srv: s } });
    }
  }
  return items.sort((x, y) => x.at - y.at);
}

// ---------- build ----------
const logins = unwrap(rd('logins.json', true)) || { v: 1, users: {} };
logins.users = logins.users || {};
const today = sDay(NOW);
const used = new Set(Object.values(logins.users).map(u => u.pin));
const byUid = new Map(); for (const [u, x] of Object.entries(logins.users)) for (const [s, uid] of x.acc || []) byUid.set(s + ':' + uid, u);
const taken = new Set(Object.keys(logins.users));
const report = { today, made: [], left: [], back: [], renamed: [], counts: {} };
const AL = {}, LEAD = {}, ME = {}, SEEN = new Set();

for (const [srv, cfg] of Object.entries(SRVS)) {
  const raw = unwrap(rd(`roster${srv}.json`)), was = rd(`roster${srv}.old.json`, true); // .old: the squads from before this refresh (squads.py)
  if (was) squadSnap(srv, unwrap(was)); squadSnap(srv, raw);
  const r = mergeList(srv, raw), G = gains(srv, r), st = rd(cfg.state, true) || (fs.existsSync(path.join(inDir, cfg.state.replace('-state.json', '.html'))) ? stateFromHtml(cfg.state.replace('-state.json', '.html')) : {}), posts = unwrap(rd(`posts${srv}.json`, true)) || { fields: {} };
  const list = members(r, null, MAINPICK[srv]), li = leadInfo(st, today), kUp = killsUp(srv, G.since), rk = raw.ranks || {}, ex = EX[srv] || {};
  const f = posts.fields || {};
  AL[srv] = { srv, al: cfg.al, name: cfg.name, count: r.members.length, power: r.power ?? null, at: r.at, listAt: li.listAt, car: li.car, cv: caravans(srv, list), eli: li.eg, guards: li.guards,
    opp: f.adopp && f.adopp.day ? { day: f.adopp.day, s: String(f.adopp.s || ''), noKvk: f.adopp.kvk === 'No KvK this week' } : null,
    leaders: list.filter(m => isLeadRank(m.rank) || titleOf(srv, m.uid)).sort((a, b) => b.might - a.might).map(m => [m.name, (String(m.rank).match(/^R\d/) || [m.rank])[0], titleOf(srv, m.uid)]),
    notes: [...(NOTES.all || []), ...(NOTES[srv] || [])].filter(n => n && n.text && (!n.until || n.until >= today)) };
  LEAD[srv] = { roster: list.map(m => [m.uid, m.name, m.rank, m.might, m.sanc, m.act, m.kills, m.d7, m.mainPow, m.score, m.flags.map(x => x.t), dmText(m, srv), m.main ? (m.main[4] || []).map(h => [list.hn(h[0]), h[1], Math.floor(h[2] / 5)]) : [], m.main ? m.main[5] : [], m.sq.map(q => [q[0], q[1]]), [m.honor ?? null, m.tech ?? null]]),
    rides: rides(srv, list), hive: hive(raw, list), rk: Object.fromEntries(list.filter(m => rk[m.uid]).map(m => [m.uid, rk[m.uid]])), // rk: place on the server by might, kills and strongest squad
    hist: (ex.hist || []).slice().sort((a, b) => a[0] < b[0] ? -1 : 1), kvh: (ex.kvk || []).slice().sort((a, b) => a[0] < b[0] ? 1 : -1), // [day, might, members, joined, left]; [Saturday, opponent, we defended, we won the battle]
    noShows: li.noShows, turns: li.turns, act: actOut(srv, list), kvk: kvkOut(srv, list),
    // who grew: [squad power, hero levels, star steps, Hall of Honor levels, kills] gained since G.since
    grow: G.since ? { since: G.since, v: Object.fromEntries(list.filter(m => G.of[m.uid]).map(m => { const g = G.of[m.uid], sum = f => g.h.reduce((a, x) => a + Math.max(0, f(x)), 0);
      return [m.uid, [g.s.reduce((a, q) => a + q[1], 0), sum(x => x[2] - x[1]), sum(x => x[4] - x[3]), sum(x => x[5] == null ? 0 : x[6] - x[5]), kUp[m.uid] || 0]]; })) } : null };
  for (const m of list) {
    const pid = li.pidByUid.get(m.uid), cx = pid ? li.per[pid] : null;
    ME[srv + ':' + m.uid] = { srv, name: m.name, rank: m.rank, title: titleOf(srv, m.uid), don: [m.honor ?? null, m.tech ?? null], might: m.might, sanc: m.sanc, act: m.act, kills: m.kills, d7: m.d7, rankNo: m.rankNo, count: list.length,
      main: m.main ? { pow: m.main[1], sold: m.main[2], load: m.main[3], heroes: (m.main[4] || []).map(h => [list.hn(h[0]), h[1], Math.floor(h[2] / 5), h[2] % 5]), troops: m.main[5] || [] } : null,
      sq: m.sq.map(q => [q[0], q[1]]), tips: myTips(m), mainN: m.main ? m.main[0] : null,
      // every squad with heroes, with tips as if it were the main one: the app shows the one the player picks (Me tab)
      mains: Object.fromEntries(m.full.map(q => [q[0], { pow: q[1], sold: q[2], load: q[3], heroes: (q[4] || []).map(h => [list.hn(h[0]), h[1], Math.floor(h[2] / 5), h[2] % 5, h[3] || 0]), troops: q[5] || [], tips: myTips({ flags: m.altFlags[q[0]] }), ...(q[6] ? { seen: q[6] } : {}) }])), // seen: when the tracker last saw this squad (unix s)
      up: G.of[m.uid] ? { since: G.since, s: G.of[m.uid].s.filter(q => q[1] > 0), h: G.of[m.uid].h.map(x => [list.hn(x[0]), ...x.slice(1)]), k: kUp[m.uid] || 0 } : null, // what went up: [squad, +power], [hero, level from, to, star steps from, to, Honor from, to], kills
      rk: rk[m.uid] || null, // place on the server: [might, kills, strongest squad]
      mh: mightDays(srv, String(m.uid)), // might by day, for the graph
      bb: { uid: String(m.uid), at: r.squadsAt || r.at || null, sq: m.sq.filter(q => q.length > 4).map(q => [q[0], q[4].map(h => [list.hn(h[0]), h[1], h[2], h[3] || 0])]),
        sanc: m.sanc || 0, st: m.sq.filter(q => q.length > 6 && q[6]).map(q => [q[0], q[1], q[2], q[3], q[5] || [], Math.round(q[6])]) }, // Battle Builder: level, star steps (50 = 10★) and Hall of Honor per squad; Sanctuary; [squad, power, soldiers, room, [[tier, soldiers]], last seen]
      car: cx ? { turns: cx.turns, ns: cx.ns, days: cx.days.sort() } : { turns: 0, ns: 0, days: [] }, eli: pid ? li.eliOf(pid) : [], inCar: !!pid };
    // logins: one per account, Blue's two accounts share "blue"
    const key = srv + ':' + m.uid;
    let u = byUid.get(key);
    if (!u && m.uid === cfg.blue) { u = KING; if (!logins.users[KING]) { logins.users[KING] = { pin: newPin(used), acc: [], name: 'Blue', role: 'king', made: today }; report.made.push(KING); } const acc = logins.users[KING].acc; if (!acc.some(a => a[0] === srv)) acc.push([srv, m.uid]); byUid.set(key, KING); taken.add(KING); }
    if (!u) { let base = uname(m.name) || 'player', n = base, i = 2; while (taken.has(n)) n = base + i++; u = n; taken.add(u); logins.users[u] = { pin: newPin(used), acc: [[srv, m.uid]], name: m.name, made: today }; byUid.set(key, u); report.made.push(u); }
    const x = logins.users[u];
    if (u !== KING && x.name !== m.name) { report.renamed.push([u, x.name, m.name]); x.name = m.name; }
    if (x.left) { delete x.left; report.back.push(u); }
    x.rank = x.rank || {}; x.rank[srv] = m.rank; x.seen = today; SEEN.add(u);
  }
  report.counts[srv] = list.length;
}
// players no longer in either roster: mark left (never delete)
for (const [u, x] of Object.entries(logins.users)) { if (!SEEN.has(u) && !x.left) { x.left = today; report.left.push(u); } }

// calendar switches Blue keeps in her HQ (Canyon off weeks, confirmed Hunt Battle dates), so both apps show the same week
const hqHtml = fs.existsSync(path.join(inDir, 'hq.html')) ? fs.readFileSync(path.join(inDir, 'hq.html'), 'utf8') : '';
const jsObj = (re) => { const m = hqHtml.match(re); if (!m) return null; try { return JSON.parse(m[1].replace(/'/g, '"').replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":')); } catch { return null; } };
const cal = { canyonOff: jsObj(/const CANYON_OFF = window\.__CANYON_OFF \|\| (\{[^;]*?\});/), huntOn: jsObj(/const HUNT_ON = (\{[^;]*?\});/) };
report.cal = cal;
// keys
const rnd = () => C.getRandomValues(new Uint8Array(32));
const AK = {}, LK = {}; for (const s of Object.keys(SRVS)) { AK[s] = rnd(); LK[s] = rnd(); }
const KK = rnd();
const out = { v: 1, built: NOW, iter: ITER, cal, at: Object.fromEntries(Object.keys(SRVS).map(s => [s, AL[s].at])), u: {}, al: {}, ld: {}, kg: '' };
for (const s of Object.keys(SRVS)) { out.al[s] = await seal(await rawKey(AK[s]), AL[s]); out.ld[s] = await seal(await rawKey(LK[s]), LEAD[s]); }
const roleOf = x => x.role || (Object.values(x.rank || {}).some(isLeadRank) || (x.acc || []).some(a => titleOf(a[0], a[1])) ? 'leader' : 'member');
const live = Object.entries(logins.users).filter(([, x]) => !x.left);
logins.since = logins.since || today;
out.kg = await seal(await rawKey(KK), { since: logins.since, logins: live.map(([u, x]) => [u, x.pin, x.name, x.acc.map(a => a[0]).join('+'), roleOf(x), x.made, (x.acc || []).map(a => (ME[a[0] + ':' + a[1]] || {}).rank || '').join('/')]).sort((a, b) => a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : a[2].localeCompare(b[2])) });
for (const [u, x] of live) {
  const role = roleOf(x), srvs = (x.acc || []).map(a => a[0]);
  const blob = { u, n: x.name, role, srvs, me: {}, ak: {}, lk: {} };
  for (const [s, uid] of x.acc) { blob.me[s] = ME[s + ':' + uid] || null; blob.ak[s] = b64(AK[s]); if (role !== 'member') blob.lk[s] = b64(LK[s]); }
  if (role === 'king') { for (const s of Object.keys(SRVS)) { blob.ak[s] = b64(AK[s]); blob.lk[s] = b64(LK[s]); } blob.srvs = Object.keys(SRVS); blob.kk = b64(KK); }
  out.u[await lookupId(u)] = await seal(await pinKey(u, x.pin), blob);
}
report.users = live.length;
report.roles = live.reduce((o, [, x]) => (o[roleOf(x)] = (o[roleOf(x)] || 0) + 1, o), {});
fs.mkdirSync(outDir, { recursive: true });
// escape non-ASCII so look-alike letters survive any copy step
const asc = s => s.replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
fs.writeFileSync(path.join(outDir, 'data.js'), '/* Alliance app data: built ' + new Date(NOW).toISOString() + '. Locked per login; nothing readable without a PIN. */\nwindow.APPDATA = ' + JSON.stringify(out) + ';\n');
fs.writeFileSync(path.join(outDir, 'logins.json'), asc(JSON.stringify(logins)));
// ---------- v2: Blue's HQ on GitHub (public site). Sealed with keys the server makes from the master secret after login. ----------
const MASTER_FILE = process.env.BLUES_MASTER || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'private', 'master.key');
if (fs.existsSync(MASTER_FILE)) {
  const M = Buffer.from(fs.readFileSync(MASTER_FILE, 'utf8').trim(), 'base64');
  const dkey = label => rawKey(new Uint8Array(createHmac('sha256', M).update(label).digest()));
  const site = { v: 2, built: NOW, cal, at: out.at, al: {}, ld: {}, me: {}, sched: '' };
  for (const s of Object.keys(SRVS)) { site.al[s] = await seal(await dkey(`al|${s}|${NOW}`), AL[s]); site.ld[s] = await seal(await dkey(`ld|${s}|${NOW}`), LEAD[s]); }
  const userOf = {};
  for (const [u, x] of live) {
    const me = {}; for (const [s, uid] of x.acc) { me[s] = ME[s + ':' + uid] || null; userOf[s + ':' + uid] = u; }
    site.me[await lookupId(u)] = await seal(await dkey(`me|${u}|${NOW}`), { u, n: x.name, me });
  }
  const items = pushPlan(userOf);
  site.sched = await seal(await dkey(`sched|${NOW}`), { items });
  fs.mkdirSync(path.join(outDir, 'site'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'site', 'data.js'), '/* Blue’s HQ data: built ' + new Date(NOW).toISOString() + '. Sealed; it opens only after you log in. */\nwindow.APPDATA = ' + JSON.stringify(site) + ';\n');
  fs.writeFileSync(path.join(outDir, 'site', 'ver.json'), JSON.stringify({ built: NOW }));
  report.pushes = items.length;
  // members table changes for Supabase (only rows that changed since the last sync)
  const uidsOf = x => Object.fromEntries((x.acc || []).map(a => [a[0], String(a[1])]));
  const rows = live.map(([u, x]) => ({ u, name: x.name, role: roleOf(x), srvs: roleOf(x) === 'king' ? Object.keys(SRVS) : [...new Set(x.acc.map(a => a[0]))], rank: (x.acc || []).map(a => (ME[a[0] + ':' + a[1]] || {}).rank || '').filter(Boolean).join('/') || null, made: x.made || null, pin: x.pin, active: true, uids: uidsOf(x) }))
    .concat(Object.entries(logins.users).filter(([, x]) => x.left).map(([u, x]) => ({ u, name: x.name, role: roleOf(x), srvs: [...new Set((x.acc || []).map(a => a[0]))], rank: null, made: x.made || null, pin: x.pin, active: false, uids: uidsOf(x) })));
  const prevF = path.join(inDir, 'members-synced.json'), prev = fs.existsSync(prevF) ? JSON.parse(fs.readFileSync(prevF, 'utf8')) : {};
  const key = r => JSON.stringify([r.name, r.role, r.srvs, r.rank, r.made, r.active, r.uids]);
  const changed = rows.filter(r => prev[r.u] !== key(r));
  const q = v => v == null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
  const sql = changed.length ? `insert into public.members (username,name,role,srvs,active,pin,rank,made,uids) values\n${changed.map(r => `(${q(r.u)},${q(r.name)},${q(r.role)},'{${r.srvs.join(',')}}',${r.active},${q(r.pin)},${q(r.rank)},${q(r.made)},${q(JSON.stringify(r.uids))}::jsonb)`).join(',\n')}\non conflict (username) do update set name=excluded.name, role=excluded.role, srvs=excluded.srvs, active=excluded.active, rank=excluded.rank, made=excluded.made, uids=excluded.uids, updated_at=now();\n` : '';
  fs.writeFileSync(path.join(outDir, 'members.sql'), sql);
  fs.writeFileSync(path.join(outDir, 'members-synced.json'), JSON.stringify(Object.fromEntries(rows.map(r => [r.u, key(r)]))));
  report.memberRows = changed.length;
}

fs.writeFileSync(path.join(outDir, 'hist.json'), JSON.stringify(HIST));
fs.writeFileSync(path.join(outDir, 'report.json'), asc(JSON.stringify(report, null, 1)));
console.log(JSON.stringify({ users: report.users, roles: report.roles, made: report.made.length, left: report.left.length, back: report.back.length, renamed: report.renamed.length, counts: report.counts, bytes: fs.statSync(path.join(outDir, 'data.js')).size }));
