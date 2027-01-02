// Unu HQ's daily data build (one alliance, server 376). Light on purpose: one tracker list a day, no squad pulls.
// node unu/build/build.mjs <inDir> <outDir> [--now <ms>]
// inDir:  lists.json   today's tracker list for Unu: {"376": {at, power, rows: [[uid, name, rank, might, lv, act, kills, honor, tech], …]}} (pull.js)
//         members.json the unu_members rows (export.sql): [{u, name, role, active, uids, rank, gone_by}]
//         look.json    the R5's Settings (docs 'all'/'look' v), optional
//         opp.json     leaders' week settings (docs '376'/'opp' v), optional
//         hist.json    daily might per player, last 10 days (for 7-day growth), optional
//         hq.html      Blue's HQ page (event times for the push plan), optional
// outDir: site/data.js + site/ver.json (sealed with keys from the Unu master secret; nothing readable without a login),
//         members.sql (new players get a login; leavers are switched off, never deleted), hist.json, report.json
// Logins belong to the R5 now: this build never changes a role, never touches a PIN of an existing login and never brings back a
// login a leader removed (gone_by). It only adds logins for new players and switches off players who left.
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto as C, createHmac } from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const [inDir, outDir] = process.argv.slice(2);
const NOW = (() => { const i = process.argv.indexOf('--now'); return i > 0 ? +process.argv[i + 1] : Date.now(); })();
const rd = (f, opt) => { const p = path.join(inDir, f); if (!fs.existsSync(p)) { if (opt) return null; throw new Error('missing ' + p); } return JSON.parse(fs.readFileSync(p, 'utf8')); };
const S = '376';
const LOOK = Object.assign({ app: 'UnU HQ', al: 'UnU', tag: 'UnU', pick: '17:00', pickEnd: '', cheese0: '', ranks: {} }, rd('look.json', true) || {});
const OPP = rd('opp.json', true) || {};

// ---------- names → usernames (same rules as Blue's HQ and the server) ----------
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e', ґ: 'g' };
const CAPS = { А: 'a', В: 'b', Е: 'e', К: 'k', М: 'm', Н: 'h', О: 'o', Р: 'p', С: 'c', Т: 't', У: 'y', Х: 'x', І: 'i' };
const LOOKS = { р: 'p', с: 'c', у: 'y', х: 'x', е: 'e', о: 'o', а: 'a', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', һ: 'h', ӏ: 'l', ԛ: 'q', ԝ: 'w', ѵ: 'v', ӧ: 'o', ё: 'e' };
export function uname(s) {
  const str = String(s || '').normalize('NFKC'), sound = /[бгджзийлптфцчшщъыьэюяБГДЖЗИЙЛПФЦЧШЩЪЫЬЭЮЯ]/.test(str);
  let out = '';
  for (const ch of str) {
    const lo = ch.toLowerCase();
    if (!sound && CAPS[ch]) out += CAPS[ch]; else if (!sound && LOOKS[ch]) out += LOOKS[ch]; else if (TR[lo] !== undefined) out += TR[lo];
    else out += ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  return out.replace(/[^a-z0-9]/g, '');
}

// ---------- crypto ----------
const enc = new TextEncoder();
const b64 = u8 => Buffer.from(u8).toString('base64');
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
const lookupId = async u => hex(new Uint8Array(await C.subtle.digest('SHA-256', enc.encode('lasylum-app|id|' + u)))).slice(0, 24);
const rawKey = raw => C.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
async function seal(key, obj) {
  const iv = C.getRandomValues(new Uint8Array(12));
  return b64(iv) + '.' + b64(new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))));
}
const newPin = used => { for (;;) { const p = String(C.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); if (used.has(p) || /^(\d)\1+$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p)) continue; used.add(p); return p; } };

// ---------- dates (server time is UTC−2) ----------
const sDay = ms => new Date(ms - 2 * 3600e3).toISOString().slice(0, 10);
const addD = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const sunday = k => addD(k, -new Date(k + 'T00:00:00Z').getUTCDay());
const today = sDay(NOW);

// ---------- today's list ----------
const L = (rd('lists.json') || {})[S];
if (!L || !Array.isArray(L.rows) || L.rows.length < 10) throw new Error(`lists.json has ${L && L.rows ? L.rows.length : 0} rows for ${S}: tracker hiccup?`);
const HIST = rd('hist.json', true) || {};
const hs = HIST[S] = HIST[S] || {}, dk = sDay(L.at * 1000);
hs[dk] = Object.fromEntries(L.rows.map(x => [String(x[0]), x[3]]));
for (const k of Object.keys(hs).sort().slice(0, -10)) delete hs[k];
const back = Object.keys(hs).filter(k => k <= addD(dk, -7)).sort().pop(), base = back && back >= addD(dk, -9) ? hs[back] : null;
const nf = n => Number(n).toLocaleString('en-AU');
const list = L.rows.map(([uid, name, rank, might, sanc, act, kills, honor, tech]) => ({ uid: String(uid), name: String(name), rank: (String(rank || '').match(/^R\d/) || [String(rank || '')])[0], might: Number(might) || 0, sanc, act, kills, honor: honor ?? null, tech: tech ?? null, d7: base && base[String(uid)] != null ? might - base[String(uid)] : null }));
[...list].sort((a, b) => b.might - a.might).forEach((m, i) => m.rankNo = i + 1);
// tips from the player's own numbers (no squad pulls for Unu): tech donations, and weekly activity under half the alliance's middle player (the tip itself makes no comparison)
const acts = list.filter(m => m.act != null).map(m => m.act).sort((a, b) => a - b), medAct = acts.length ? acts[Math.floor(acts.length / 2)] : 0;
for (const m of list) {
  m.flags = [];
  if (m.tech === 0) m.flags.push({ k: 'tech', w: 0.5, t: 'No tech donated today when last checked', msg: 'donate to alliance tech every day before reset (it showed 0 today when we last checked)' });
  if (medAct && m.act != null && m.act < medAct * 0.5) m.flags.push({ k: 'lowact', w: 0.5, t: `Weekly activity ${nf(m.act)} (alliance middle ${nf(medAct)})`, msg: `doing your daily tasks each day will lift your weekly activity (it was ${nf(m.act)} this week)` });
  if (m.d7 != null && m.d7 < 0 && -m.d7 / m.might * 100 > 10) m.flags.push({ k: 'drop', w: 1, t: `Might down ${Math.round(-m.d7 / m.might * 100)}% in 7 days`, msg: 'drop' });
  m.score = m.flags.reduce((p, x) => p + (x.w || 0), 0);
}
const tips = m => m.flags.filter(f => f.msg && f.k !== 'drop').sort((a, b) => b.w - a.w).map(f => f.msg.charAt(0).toUpperCase() + f.msg.slice(1) + '.');
// Blue, 21 Dec: "the progress tracker messages are cringe. make them calm and guiding." Plain, friendly, step by step, no hype (same as Blue's HQ).
const dmText = m => {
  const t = m.flags.filter(f => f.msg && f.k !== 'drop').sort((a, b) => b.w - a.w).slice(0, 2), drop = m.flags.some(f => f.k === 'drop');
  if (!t.length && !drop) return '';
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const bits = [`Hi ${m.name},`];
  if (t.length === 1) bits.push(`I had a look at your account on the tracker. One thing that would help most right now: ${t[0].msg}.`);
  else if (t.length) bits.push('I had a look at your account on the tracker. Two things that would help most right now:', ...t.map((f, i) => `${i + 1}. ${cap(f.msg)}.`));
  if (drop) bits.push(t.length ? 'I also noticed your might went down a little this week. Is everything okay?' : 'I noticed your might went down a little this week. Is everything okay?');
  bits.push(t.length ? 'If you’d like a hand with any of it, just message me.' : 'If anything’s going on, or you’d like help getting back on track, just let me know.');
  return bits.join(' ').replace(/\s+/g, ' ').trim();
};
const isLeadRank = r => /^R[45]\b/.test(String(r || ''));

// ---------- logins: match today's players to unu_members by game id (or by name, for logins the R5 made by hand) ----------
const MEM = rd('members.json');
const byUid = new Map(), byName = new Map(), taken = new Set();
for (const x of MEM) { taken.add(x.u); if (x.login) taken.add(x.login); const id = x.uids && x.uids[S]; if (id) byUid.set(String(id), x); else if (x.active && x.role !== 'maker') byName.set(uname(x.name), x); }
const report = { today, made: [], left: [], back: [], renamed: [], linked: [], count: list.length };
const ups = [], ins = [], used = new Set(), seen = new Set();
for (const m of list) {
  let x = byUid.get(m.uid);
  if (!x) { const y = byName.get(uname(m.name)); if (y) { x = y; byName.delete(uname(m.name)); x.uids = { ...(x.uids || {}), [S]: m.uid }; byUid.set(m.uid, x); report.linked.push(x.u); } }
  if (!x) {
    let b = uname(m.name) || 'player', n = b.length < 2 ? b + 'player' : b, i = 2; while (taken.has(n)) n = (b.length < 2 ? b + 'player' : b) + i++;
    taken.add(n); report.made.push(n);
    x = { u: n, name: m.name, role: isLeadRank(m.rank) ? 'leader' : 'member', active: true, uids: { [S]: m.uid }, rank: m.rank, isNew: true };
    ins.push({ ...x, pin: newPin(used) }); byUid.set(m.uid, x);
  } else {
    const ch = {};
    if (x.name !== m.name) { report.renamed.push([x.u, x.name, m.name]); ch.name = m.name; }
    if ((x.rank || '') !== m.rank) ch.rank = m.rank;
    if (report.linked.includes(x.u)) ch.uids = x.uids;
    if (!x.active && x.gone_by === 'build') { ch.active = true; ch.gone_by = null; report.back.push(x.u); x.active = true; }
    if (Object.keys(ch).length) ups.push([x.u, ch]);
    x.name = m.name; x.rank = m.rank;
  }
  m.u = x.active ? x.u : ''; seen.add(x.u);
}
// players who left the alliance: switch their login off (kept, never deleted). Logins with no game id (made by hand) stay as they are.
for (const x of MEM) if (x.active && x.uids && x.uids[S] && !seen.has(x.u) && x.role !== 'maker') { ups.push([x.u, { active: false, gone_by: 'build' }]); report.left.push(x.u); x.active = false; }

// ---------- what the app shows ----------
const RN = r => (LOOK.ranks && LOOK.ranks[r]) || r;
const wkKey = sunday(today), opW = (OPP.weeks || {})[wkKey] || null;
const AL = { srv: S, al: LOOK.tag, name: LOOK.al, count: list.length, power: L.power ?? null, at: L.at, listAt: '', car: [], eli: [],
  opp: opW && (opW.s || opW.noKvk) ? { day: addD(wkKey, 6), s: String(opW.s || ''), noKvk: !!opW.noKvk } : null,
  leaders: list.filter(m => isLeadRank(m.rank)).sort((a, b) => b.might - a.might).map(m => [m.name, m.rank, '']), notes: [] };
const LEAD = { roster: list.map(m => [m.uid, m.name, m.rank, m.might, m.sanc, m.act, m.kills, m.d7, 0, m.score, m.flags.map(x => x.t), dmText(m), [], [], [], [m.honor, m.tech]]), noShows: [], turns: [] };
const ME = {};
for (const m of list) ME[m.uid] = { srv: S, name: m.name, rank: m.rank, title: '', don: [m.honor, m.tech], might: m.might, sanc: m.sanc, act: m.act, kills: m.kills, d7: m.d7, rankNo: m.rankNo, count: list.length,
  main: null, sq: [], tips: tips(m), mainN: null, mains: {}, bb: { uid: m.uid, at: L.at, sq: [] }, car: { turns: 0, ns: 0, days: [] }, eli: [], inCar: false };

// ---------- push plan for the next ~36 hours (the server's tick sends them) ----------
function hqCalendar() {
  const hq = fs.existsSync(path.join(inDir, 'hq.html')) ? fs.readFileSync(path.join(inDir, 'hq.html'), 'utf8') : '';
  const a = hq.indexOf('const esc = '), b = hq.indexOf("// ---------- Blue's daily list ----------");
  if (a < 0 || b < a) return null;
  const ctx = { window: {}, Intl, Date, Math, JSON, String, Number, Object, Array, Set, Map, console };
  vm.createContext(ctx);
  vm.runInContext(hq.slice(a, b) + '\n;globalThis.__HQ = { SRV, AD, SAVE, events, at, add, dow, wk, hm, CANYON_OFF, HUNT_ON, setNoKvk: f => { globalThis.noKvk = f; } };', ctx, { timeout: 5000 });
  return ctx.__HQ;
}
// the R5's own event timetable (look.ev, set in Settings → 📅 Events; Blue, 21 Dec: none of Blue's), same rules as u0.js unuEvOn
const dowOf = k => new Date(k + 'T00:00:00Z').getUTCDay();
const evOn = (x, k) => x.rep === 'once' ? x.from === k : x.rep === '2d' ? !!x.from && ((Math.round((Date.parse(k) - Date.parse(x.from)) / 864e5) % 2) + 2) % 2 === 0 : (x.days || []).includes(dowOf(k));
const unuRows = k => (Array.isArray(LOOK.ev) ? LOOK.ev : []).filter(x => x && x.n && /^\d{1,2}:\d\d$/.test(x.t || '') && evOn(x, k))
  .map(x => { const [h, m] = x.t.split(':').map(Number); return { h: h + m / 60, e: x.e || '📅', n: x.n, note: x.note || '' }; }).sort((a, b) => a.h - b.h);
function pushPlan() {
  const H = hqCalendar(); if (!H) return [];
  // Unu's own settings over the shared calendar: name, Cheese Thief day, the leaders' Canyon/Hunt weeks
  Object.assign(H.SRV[S], { al: LOOK.tag, name: LOOK.al, pick: LOOK.pick || '17:00', pickEnd: LOOK.pickEnd || '' }); if (LOOK.cheese0) H.SRV[S].cheese0 = LOOK.cheese0;
  const W = OPP.weeks || {};
  H.CANYON_OFF[S] = Object.keys(W).filter(w => W[w].canyonOff).map(w => H.add(w, 2)); H.HUNT_ON[S] = Object.keys(W).filter(w => W[w].hunt).map(w => H.add(w, 2));
  H.setNoKvk(c => { const o = W[sunday(c.k)]; return !!(c.srv === S && o && o.noKvk); });
  const items = [], from = NOW, to = NOW + 36 * 3600e3, min = 60e3, add = it => { if (it.at > from && it.at <= to) items.push(it); };
  for (let i = 0; i < 3; i++) {
    const k = addD(today, i), d = H.dow(k), ad = H.AD[d], nx = H.AD[(d + 1) % 7];
    const keep = H.SAVE.filter(([, ds]) => ds.includes((d + 1) % 7) && !ds.includes(d)).map(([n]) => n.toLowerCase()).slice(0, 3);
    add({ key: `duel-${k}`, at: H.at(k, 0).getTime() + 10 * min, topic: 'duel', srvs: [S], title: d === 0 ? '🗓️ No Alliance Duel today' : `⚔️ ${ad.n}: ${ad.theme}`,
      body: `${ad.sub}${(d + 1) % 7 ? ` Tomorrow is ${nx.theme}${keep.length ? `, so hold your ${keep.join(', ')}` : ''}.` : ''}`.slice(0, 200) });
    add({ key: `reset-${k}`, at: H.at(k, 24).getTime() - 30 * min, topic: 'reset', srvs: [S], title: '⏰ Reset in 30 minutes', body: 'Finish your arena, donate to alliance tech and send gatherers out before the day ends.' });
    const rows = unuRows(k), cz = rows.filter(x => /^cheese thief\b/i.test(x.n.trim()));
    for (const r of rows) {
      add({ key: `ev-${S}-${k}-${r.h}-${r.n}`, at: H.at(k, r.h).getTime() - 10 * min, topic: 'events', srvs: [S], title: `${r.e} ${r.n} in 10 minutes`, body: `${LOOK.tag}: ${r.n} starts at ${H.hm(r.h)} server time.${r.note ? ' ' + r.note.charAt(0).toUpperCase() + r.note.slice(1) + '.' : ''}` });
      const ci = cz.indexOf(r) + 1, m = ci ? [null, String(Math.min(ci, 2))] : null; // the day's 1st and 2nd Cheese Thief events
      if (m && LOOK.feat?.cheese !== false) add({ key: `cheese-${S}-${k}-${m[1]}`, at: H.at(k, r.h).getTime() - 15 * min, topic: 'cheese', srvs: [S], pick: { srv: S, event: 'cheese', week: addD(k, -((new Date(k + 'T00:00:00Z').getUTCDay() + 6) % 7)), choices: ['c' + m[1], 'both'] }, title: `🧀 Your Cheese Thief ${m[1]} in 15 minutes`, body: `You picked this one. It starts at ${H.hm(r.h)} server time.` });
    }
  }
  return items.sort((x, y) => x.at - y.at);
}

// ---------- seal and write ----------
const MASTER_FILE = process.env.UNU_MASTER || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'private', 'master.key');
if (!fs.existsSync(MASTER_FILE)) throw new Error('no master key at ' + MASTER_FILE);
const M = Buffer.from(fs.readFileSync(MASTER_FILE, 'utf8').trim(), 'base64');
if (M.length < 32) throw new Error('master key too short');
const dkey = label => rawKey(new Uint8Array(createHmac('sha256', M).update(label).digest()));
const site = { v: 2, built: NOW, cal: { canyonOff: null, huntOn: null }, at: { [S]: L.at }, al: { [S]: await seal(await dkey(`al|${S}|${NOW}`), AL) }, ld: { [S]: await seal(await dkey(`ld|${S}|${NOW}`), LEAD) }, me: {}, sched: '' };
const live = [...byUid.values()].filter(x => x.active);
for (const x of live) { const uid = x.uids[S]; site.me[await lookupId(x.u)] = await seal(await dkey(`me|${x.u}|${NOW}`), { u: x.u, n: x.name, me: { [S]: ME[uid] || null } }); }
const items = pushPlan();
site.sched = await seal(await dkey(`sched|${NOW}`), { items });
fs.mkdirSync(path.join(outDir, 'site'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'site', 'data.js'), '/* Unu HQ data: built ' + new Date(NOW).toISOString() + '. Sealed; it opens only after you log in. */\nwindow.APPDATA = ' + JSON.stringify(site) + ';\n');
fs.writeFileSync(path.join(outDir, 'site', 'ver.json'), JSON.stringify({ built: NOW }));
// members: new logins (plain PIN until the player sets their own, like Blue's HQ) and changes for existing ones
const q = v => v == null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
let sql = '';
if (ins.length) sql += `insert into public.unu_members (username,name,role,srvs,active,pin,rank,made,uids,added_by) values\n${ins.map(r => `(${q(r.u)},${q(r.name)},${q(r.role)},'{${S}}',true,${q(r.pin)},${q(r.rank)},${q(today)},${q(JSON.stringify(r.uids))}::jsonb,'build')`).join(',\n')}\non conflict (username) do nothing;\n`;
for (const [u, ch] of ups) sql += `update public.unu_members set ${Object.entries(ch).map(([k, v]) => k === 'uids' ? `uids=${q(JSON.stringify(v))}::jsonb` : k === 'active' ? `active=${v}` : `${k}=${q(v)}`).join(', ')}, updated_at=now() where username=${q(u)};\n`;
fs.writeFileSync(path.join(outDir, 'members.sql'), sql ? 'begin;\n' + sql + 'commit;\n' : '');
fs.writeFileSync(path.join(outDir, 'hist.json'), JSON.stringify(HIST));
report.pushes = items.length; report.users = live.length; report.memberChanges = ins.length + ups.length;
const asc = s => s.replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
fs.writeFileSync(path.join(outDir, 'report.json'), asc(JSON.stringify(report, null, 1)));
console.log(JSON.stringify({ users: report.users, made: report.made.length, left: report.left.length, back: report.back.length, renamed: report.renamed.length, linked: report.linked.length, pushes: items.length, bytes: fs.statSync(path.join(outDir, 'site', 'data.js')).size }));
