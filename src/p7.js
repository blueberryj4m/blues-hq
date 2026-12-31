// ---------- Leaders' Caravan and Elixir, part of Blue's HQ (p7) ----------
// Blue, 21 Dec: "i want it to all be integrated like the rest. optimizer should also just be part of elixir."
// The tools (mountCar, mountEli, mountOpt) are in site/lead.js, made by build/leadmods.py from the old leadership pages; it loads
// only when a leader opens Caravan or Elixir. Each alliance gets its own boxes, kept between Blue's HQ's redraws: leadView() leaves
// an empty #ltslot and ltPlace() moves the live boxes into it, so typing, open forms and screenshots in progress survive.
// The record is the Supabase doc 'lead' for that alliance (op doc; op put with its rev, so two leaders can't overwrite each other).
// Blue's HQ's own click/input handlers ignore anything inside #ltool (the tools listen for themselves), and the translator skips it.
const LT = {}, LT_MS = window.__AUTO_MS || 3000, LT_OPT_MS = window.__AUTO_MS || 12000;
let ltLib = null, ltLibP = null, ltFont = Promise.resolve(), ltBox = null, ltEsub = (() => { try { return localStorage.getItem('bhq.lt.esub') || 'eli'; } catch { return 'eli'; } })();
const ltWanted = () => !!(ONLINE && S && isLead() && tab === 'lead' && (lsub === 'caravan' || lsub === 'elixir'));
const ltPart = () => lsub === 'caravan' ? 'car' : ltEsub === 'opt' ? 'opt' : 'eli';
const ltCan = s => !!S && isLead() && (S.srvs || []).includes(s);
const ltIn = e => !!(e.target && e.target.closest && e.target.closest('#ltool'));
const ltKey = s => 'bhq.lt.draft.' + s;
const ltStore = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };

// Fredoka for the team sheet and caravan pictures (the old leadership pages had it; at most 1.5 s, then the pictures use the phone's font)
let ltFontP = null;
const ltFontLoad = () => ltFontP || (ltFontP = new Promise(res => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap';
  const done = () => (document.fonts ? Promise.all(['600 30px Fredoka', '700 30px Fredoka'].map(f => document.fonts.load(f))) : Promise.resolve()).then(res, res);
  l.onload = done; l.onerror = res; setTimeout(res, 1500); document.head.append(l);
}));
function ltLoadLib() {
  if (ltLib) return Promise.resolve(ltLib);
  ltFont = ltFontLoad();
  return ltLibP || (ltLibP = new Promise((ok, no) => {
    const sc = document.createElement('script'); sc.src = 'lead.js';
    const fail = () => { ltLibP = null; sc.remove(); no(new Error('Couldn’t load the leaders’ tools. Check your connection and try again.')); };
    sc.onload = async () => {
      if (!window.BHQ_LEAD) return fail();
      await ltFont; // the posted pictures are drawn in Fredoka, so it has to be here before the tools start
      ltLib = window.BHQ_LEAD;
      const st = document.createElement('style'); st.id = 'ltcss'; st.textContent = ltLib.CSS; document.head.append(st);
      ok(ltLib);
    };
    sc.onerror = fail;
    document.head.append(sc);
  }));
}
// one record per alliance: players are shared by the caravan and Elixir parts (same as the old leadership pages)
function ltLink(r) {
  const cl = s => String(s ?? '').normalize('NFC').trim();
  r.car = r.car || { days: {} }; r.eli = r.eli || { games: [] }; r.opt = r.opt || {};
  r.players = (r.players || []).map(p => Object.assign({}, p, { name: cl(p.name) }));
  for (const s of [r.car, r.eli]) for (const f of ['players', 'listAt', 'noAct', 'updated']) Object.defineProperty(s, f, { get: () => r[f], set: v => { r[f] = v; }, enumerable: false, configurable: true });
  return r;
}
function ltSt(s) {
  if (LT[s]) return LT[s];
  const box = document.createElement('div'); box.className = 'ltsrv'; box.dataset.srv = s;
  box.innerHTML = '<div class="ltmsg"></div><div id="car" hidden></div><div id="eli" hidden></div><div id="opt" hidden></div>';
  return (LT[s] = { s, box, ROOT: null, rev: 0, n: 0, dirty: false, undo: [], saving: false, timer: 0, msg: '', ok: false, err: '', p: null, m: null, shown: '', stale: new Set() });
}
function ltLoad(st) {
  if (st.p) return st.p;
  st.err = '';
  st.p = (async () => {
    const [L, d] = await Promise.all([ltLoadLib(), api('doc', { srv: st.s, k: 'lead' })]);
    if (!d || !d.v) throw new Error('There’s no leaders’ record for this alliance yet. Tell Blue.');
    let v = d.v, dirty = false;
    try { const dr = JSON.parse(localStorage.getItem(ltKey(st.s)) || 'null'); if (dr && dr.rev === d.rev && dr.state) { v = dr.state; dirty = true; } else if (dr) ltStore(ltKey(st.s), null); } catch {}
    st.rev = d.rev; st.base = JSON.stringify(d.v); st.ROOT = ltLink(structuredClone(v)); st.dirty = dirty; st.undo = [];
    if (!st.m) ltMount(st, L); else ltBind(st);
    st.stale = new Set(['car', 'eli', 'opt']);
    if (dirty) ltQueue(st);
    ltEliPics(st);
  })();
  st.p.catch(e => { st.err = (e && e.message) || 'Couldn’t open this just now. Try again in a minute.'; st.p = null; }).finally(() => ltShow());
  return st.p;
}
function ltMount(st, L) {
  const M = L.make(L.CFGS[st.s]), el = k => st.box.querySelector('#' + k);
  const ctxFor = key => ({
    root: el(key),
    get slice() { return st.ROOT[key]; },
    change: (fn, join) => ltChange(st, fn, join),
    toast: (t, ok) => ltToast(st, t, ok),
    active: () => ltWanted() && SET.srv === st.s && ltPart() === key,
    all: () => st.ROOT,
    B: () => st.m.eli.B(), sheet: g => st.m.eli.sheet(g), posts: g => st.m.eli.posts(g),
    openElixir: id => ltOpenElixir(st, id),
  });
  const car = M.mountCar(ctxFor('car')), eli = M.mountEli(ctxFor('eli')), opt = M.mountOpt(ctxFor('opt'));
  st.m = { car, eli, opt };
  const can = ltCan(st.s), caps = { ART: can ? {} : null, RO: !can, SMP: null, IMG: null, DL: { save: async ({ filename, data }) => {
    const u = URL.createObjectURL(data), a = document.createElement('a');
    a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  } } };
  for (const m of [car, eli]) m.caps(Object.assign({}, caps, can ? { SMP: LT_SMP, IMG: LT_IMG } : {})); // screenshots read on the phone
  opt.caps(caps);
}
// Screenshots for the caravan and Elixir tools are read ON THE PHONE (Blue, 22 Dec: "why can’t i add elixir teams and results by
// screenshot anymore"). The leaders' tools ask SMP.json(prompt, {images}) the way they asked Claude on the old leadership pages;
// here the same call reads each picture with Tesseract (p5 ocrWorker, site/ocr/) and matches every line to the member list that
// the prompt carries, so the tools' own matching, look-alike choices and Save work as before.
const LT_IMG = { mediaTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif'], maxCount: 10 };
const ltFold = x => String(x || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// edit distance between a member's name and the closest stretch of the line (the rank, picture noise and points around it are free)
function ltSemi(t, r) {
  let p = new Array(t.length + 1).fill(0);
  for (let i = 1; i <= r.length; i++) { const q = [i]; for (let j = 1; j <= t.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (r[i - 1] === t[j - 1] ? 0 : 1)); p = q; }
  return Math.min(...p);
}
// the member list in the prompt: the lines after "...matches one:" up to the blank line before "Reply"
function ltRoster(prompt) {
  const a = prompt.lastIndexOf('one:\n'), b = prompt.indexOf('\n\nReply', a);
  if (a < 0 || b < 0) return [];
  return prompt.slice(a + 5, b).split('\n').map(x => { const m = x.match(/^(.*?)\s+\(([^()]*)\)\s*$/); return m ? { n: m[1].trim(), p: ltBig(m[2]) } : { n: x.trim(), p: 0 }; })
    .filter(x => x.n).map(x => ({ ...x, f: ltFold(x.n) })).filter(x => x.f.length >= 3);
}
// the member whose name is closest to a stretch of this line: at most 30% of the letters off (none for names of 4 or fewer)
function ltBest(text, R) {
  const t = ltFold(text); if (t.length < 3) return null;
  // the line's letters once numbers and list words are out: a name has to be at least half of them, so a heading like
  // "Personal Points" or "Operation Results" never counts as a player whose name hides inside it
  const rest = ltFold(String(text).replace(/\d+/g, ' ').replace(/\b(online|offline|ago|might|power|points?|pts|lv|level|[smhd])\b/gi, ' ')).replace(/\d/g, '').length;
  let best = null, bs = 0;
  for (const r of R) {
    if (r.f.replace(/\d/g, '').length * 2 < rest) continue;
    const d = ltSemi(t, r.f), tol = r.f.length <= 4 ? 0 : Math.floor(r.f.length * 0.3); if (d > tol) continue;
    const s = 1 - d / r.f.length; if (s > bs || (s === bs && r.f.length > best.f.length)) { bs = s; best = r; }
  }
  return best;
}
const ltBig = t => { // points or might on the line: "5,099,967", "5099967", "35.7M", "1.2B"
  let v = 0; const S = String(t);
  for (const m of S.matchAll(/(\d+(?:[.,]\d+)?)\s*([KMB])\b/gi)) v = Math.max(v, Math.round(parseFloat(m[1].replace(',', '.')) * { k: 1e3, m: 1e6, b: 1e9 }[m[2].toLowerCase()]));
  for (const m of S.matchAll(/\d{1,3}(?:[,.' ]\d{3})+|\d{4,}/g)) v = Math.max(v, +m[0].replace(/\D/g, ''));
  return v;
};
async function ltOcrJson(prompt, images) {
  if (!images || !images.length) { const e = new Error('text only'); e.code = 'sampling_disabled'; throw e; }
  const kind = /"points"/.test(prompt) ? 'pts' : /"role"/.test(prompt) ? 'su' : 'on', R = ltRoster(prompt), out = new Map();
  const w = await ocrWorker();
  await w.setParameters({ tessedit_pageseg_mode: '6' }); // rows of a list: keep each row's name and number together
  try {
    for (const f of images) {
      const img = await (window.createImageBitmap ? createImageBitmap(f) : new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); }));
      for (const light of [false, true]) {
        const r = await w.recognize(ocrCanvas(img, light));
        let sub = false, last = null, gap = 0; // last: the row just read, for lists that put the number or Online/Offline on the line under the name
        const put = (o, t, below) => {
          const v = ltBig(t);
          if (kind === 'pts') { if (!v) return;
            // the Personal Points list puts each player's points on the line under the name; the summary at the top of the mail puts a
            // category score (with a coin the reader can take for a 7) beside the name, so a number from under the name always wins
            if (below) { o.points = o.src === 'b' ? Math.max(o.points, v) : v; o.src = 'b'; } else if (o.src !== 'b') o.points = Math.max(o.points || 0, v); }
          else if (kind === 'su' && v >= 1e5) { let x = v; const p = (R.find(r => r.n === o.name) || {}).p; // a lost or extra decimal point: 351M read for 35.1M
            if (p) for (const k of [1, 0.1, 10, 0.01, 100]) if (Math.abs(v * k / p - 1) < 0.25) { x = Math.round(v * k); break; }
            o.might = Math.max(o.might || 0, x); }
          else if (/online/i.test(t)) o.status = 'online';
          else if (/offline|ago|\b\d+\s*(?:m|min|h|d)\b/i.test(t) && o.status !== 'online') o.status = 'offline';
        };
        const done = o => kind === 'pts' ? o.src === 'b' : kind === 'su' ? o.might : o.status !== 'unknown';
        for (const line of String(r.data.text || '').split('\n')) {
          const t = line.trim(); if (!t) continue;
          const m = ltBest(t.replace(/^\s*\d{1,2}[\s.)]+/, ''), R);
          if (!m) {
            if (kind === 'su' && /\b(sub(stitute)?s?|reserves?)\b/i.test(t)) { sub = true; continue; }
            if (kind === 'su' && /\b(starters?|main)\b/i.test(t)) { sub = false; continue; }
            // the game puts the rank and bits of the picture between a name and its points: look up to 3 lines down
            if (last && (kind !== 'pts' || (/\d{1,3}(?:,\d{3})+/.test(t) && (!(last.points > 0) || (t.match(/\p{L}/gu) || []).length <= 5)))) { put(last, t, true); if (done(last)) { last = null; gap = 0; continue; } } // (a line with a name and points on it is another player's row)
            if (last && ++gap > 2) { last = null; gap = 0; }
            // a results row whose name isn't in the player list yet (a new member): one word on its own line, points under it
            // (not while a row above still waits for its points, not on a rank line like "12 |GSed", and never a word from the mail itself)
            const nm = kind === 'pts' && !last && !/^\d{1,2}\b/.test(t) && !/\d{1,3}(?:,\d{3})+/.test(t) ? t.split(/\s+/).filter(x => !/^[^\p{L}\p{N}]*$/u.test(x)) : [];
            while (nm.length > 1 && nm[0].length <= 3) nm.shift(); while (nm.length > 1 && nm[nm.length - 1].length <= 3) nm.pop();
            if (nm.length === 1 && nm[0].length >= 3 && nm[0].length <= 20 && (nm[0].match(/\p{L}/gu) || []).length >= 3 && !/^(win|defeat|victory|draw|score|highest|total|mail|favou?rite|delete|results?|points?|personal|operation|alliance)$/i.test(nm[0].replace(/[^\p{L}]/gu, ''))) {
              const raw = nm[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}~_\-.|]+$/gu, ''), k = '?' + ltFold(raw);
              if (k.length > 3) { const o = out.get(k) || { name: raw, unk: 1 }; out.set(k, o); last = o; gap = 0; }
            }
            continue;
          }
          const o = out.get(m.n) || { name: m.n, ...(kind === 'su' ? { role: sub ? 'sub' : 'starter' } : kind === 'on' ? { status: 'unknown' } : {}) };
          put(o, t.replace(new RegExp(m.n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ''), false);
          out.set(m.n, o); last = done(o) ? null : o; gap = 0;
        }
      }
    }
  } finally { try { await w.setParameters({ tessedit_pageseg_mode: '11' }); } catch {} }
  // results: a player row always has points on it or under it (a heading never does); a name not in the list needs them under it
  return { players: [...out.values()].filter(o => kind !== 'pts' || (o.points > 0 && (!o.unk || o.src === 'b'))).map(({ src, unk, ...o }) => o) };
}
const LT_SMP = { json: (prompt, o) => ltOcrJson(prompt, (o && o.images) || []) };
const ltBind = st => { st.m.car.bind(st.ROOT.car); st.m.eli.bind(st.ROOT.eli); st.m.opt.bind(st.ROOT.opt); };
const ltDraft = st => ltStore(ltKey(st.s), JSON.stringify({ rev: st.rev, state: st.ROOT }));
// Blue, 25 Dec ("the update now button is not working. won't remove her"): Meggimoos was saving Games & results while Blue used the
// team builder, so Blue's save clashed and her change was thrown away. Now a clash merges: what only this phone changed goes on top of
// the newer copy, down to single Elixir games, weeks and caravan days. Only the same thing changed on both phones still loses ours.
function ltM3(b, m, t, depth) {
  const J = x => JSON.stringify(x === undefined ? null : x), obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const ida = x => Array.isArray(x) && x.every(e => obj(e) && typeof e.id === 'string');
  if (J(m) === J(b) || J(m) === J(t)) return { v: t }; // not changed here, or changed the same way
  if (J(t) === J(b)) return { v: m }; // changed only here
  if (depth > 4) return null;
  if (obj(m) && obj(t) && (b == null || obj(b))) {
    const out = {};
    for (const k of new Set([...Object.keys(b || {}), ...Object.keys(m), ...Object.keys(t)])) { const r = ltM3((b || {})[k], m[k], t[k], depth + 1); if (!r) return null; if (r.v !== undefined) out[k] = r.v; }
    return { v: out };
  }
  if (ida(m) && ida(t) && (b == null || ida(b))) { // e.g. Elixir games and players: matched by id, their order first, then ones added here
    const B = new Map((b || []).map(e => [e.id, e])), M = new Map(m.map(e => [e.id, e])), T = new Map(t.map(e => [e.id, e])), out = [];
    for (const id of [...T.keys(), ...[...M.keys()].filter(id => !T.has(id))]) { const r = ltM3(B.get(id), M.get(id), T.get(id), depth + 1); if (!r) return null; if (r.v !== undefined) out.push(r.v); }
    return { v: out };
  }
  return null;
}
function ltMerge(base, mine, theirs) {
  const c = x => { const y = JSON.parse(JSON.stringify(x)); delete y.updated; return y; };
  const r = base && mine && theirs ? ltM3(c(base), c(mine), c(theirs), 0) : null;
  return r && r.v ? Object.assign(r.v, { updated: theirs.updated }) : null;
}
function ltChange(st, fn, join) { // join: belongs to the change just made (the plan going into Games & results), so one Undo takes back both
  if (!join || !st.undo.length) { st.undo.push(JSON.stringify(st.ROOT)); if (st.undo.length > 40) st.undo.shift(); }
  fn(); st.n++; st.dirty = true; st.msg = ''; ltDraft(st);
  st.stale = new Set(['car', 'eli', 'opt']); ltRedraw(st); ltQueue(st);
}
function ltToast(st, t, ok) { st.msg = t; st.ok = !!ok; ltBar(); clearTimeout(st.tt); st.tt = setTimeout(() => { if (st.msg === t) { st.msg = ''; ltBar(); } }, 5000); }
function ltQueue(st) { clearTimeout(st.timer); if (!ltCan(st.s) || !st.dirty) return; st.timer = setTimeout(() => ltSave(st), ltPart() === 'opt' ? LT_OPT_MS : LT_MS); }
async function ltSave(st) {
  if (!ltCan(st.s) || st.saving || !st.dirty || !st.m) return;
  clearTimeout(st.timer);
  if (st.m.car.busy() || st.m.eli.busy() || st.m.opt.busy()) { st.timer = setTimeout(() => ltSave(st), LT_MS); return; } // not while a picture or a typed list is half done
  const v = JSON.parse(JSON.stringify(st.ROOT)), n0 = st.n; v.updated = Date.now();
  st.saving = true; st.msg = ''; ltBar();
  try {
    const r = await api('put', { srv: st.s, k: 'lead', v, rev: st.rev });
    st.saving = false; st.rev = r.rev; st.base = JSON.stringify(v); st.ROOT.updated = v.updated; st.merges = 0;
    st.dirty = st.n !== n0; // more taps while it was saving: they go out next
    if (st.dirty) { ltDraft(st); ltQueue(st); } else ltStore(ltKey(st.s), null);
    ltToast(st, 'Saved ✓ everyone sees this now', true);
    ltEliPics(st);
    if (ONLINE && S) loadLive(st.s); // members' Me and Today pick it up straight away
  } catch (e) {
    st.saving = false;
    if (/someone else/i.test((e && e.message) || '') && (st.merges || 0) < 3) {
      let d = null, mv = null;
      try { d = await api('doc', { srv: st.s, k: 'lead' }); mv = d && d.v ? ltMerge(st.base ? JSON.parse(st.base) : null, JSON.parse(JSON.stringify(st.ROOT)), d.v) : null; } catch {}
      if (mv) { // both leaders' changes kept: save the merged copy straight away
        st.merges = (st.merges || 0) + 1; st.rev = d.rev; st.base = JSON.stringify(d.v); st.ROOT = ltLink(mv); ltBind(st); st.undo = []; st.n++; st.dirty = true; ltDraft(st);
        st.stale = new Set(['car', 'eli', 'opt']); ltRedraw(st); ltToast(st, 'Another leader saved at the same time. Both changes are kept, saving now…', true);
        return ltSave(st);
      }
    }
    if (/someone else/i.test((e && e.message) || '')) {
      st.merges = 0;
      ltStore('bhq.lt.lost.' + st.s, JSON.stringify({ at: Date.now(), rev: st.rev, state: st.ROOT })); // kept on this phone, in case it's needed
      ltStore(ltKey(st.s), null); st.dirty = false; st.undo = [];
      ltToast(st, 'Another leader changed the same thing just now. Loading theirs, so check and redo your change.');
      st.p = null; ltLoad(st);
    } else { ltToast(st, (e && e.message) || 'Couldn’t save just now. Try again in a moment.'); ltQueue(st); }
  }
}
// Blue, 24 Dec: "for elixir plans. when turb updates them, same as event schedule, they should go in here" (the team plan thread on
// Discord) + "if it gets updated: delete the old one and repost". After a leader's save, each game still to come that has people in
// spots gets its team sheet drawn here and sent up; the server posts it once it has sat unchanged for 5 minutes and takes the old one down.
async function ltEliPics(st) {
  if (st.eliRun || !ltCan(st.s) || !ONLINE || !st.m || !st.ROOT || !window.crypto || !crypto.subtle) return;
  st.eliRun = true;
  try {
    const day = today(), games = ((st.ROOT.eli || {}).games || []).filter(g => g && g.id && typeof g.date === 'string' && g.date >= day && Object.values(g.pos || {}).some(a => Array.isArray(a) && a.some(Boolean)));
    if (!games.length) return;
    if (!st.eliSigs) { const r = await api('elisigs', { srv: st.s }); st.eliSigs = r.sigs || {}; st.eliTimes = r.times || {}; }
    for (const g of games) {
      const c = await st.m.eli.sheet(g).catch(() => null); if (!c || !c.blob) continue;
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c.sig)), hex = [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
      const had = st.eliSigs[g.id], tm = st.eliTimes[g.id], moved = tm !== undefined && tm !== (g.time || ''); // same people, new time: the post names the time, so it goes up again
      if ((had === hex || String(had).startsWith(hex + '@')) && !moved) continue;
      const sig = had === hex && moved ? hex + '@' + (g.time || '') : hex;
      const bmp = await createImageBitmap(c.blob), cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; cv.getContext('2d').drawImage(bmp, 0, 0);
      const jb = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)); if (!jb) continue;
      const img = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = no; fr.readAsDataURL(jb); });
      await api('elipic', { srv: st.s, gid: g.id, sig, img, kind: 'image/jpeg' });
      st.eliSigs[g.id] = sig; st.eliTimes[g.id] = g.time || '';
    }
  } catch (e) { console.warn('Elixir plan picture', e); }
  finally { st.eliRun = false; }
}
function ltOpenElixir(st, id) {
  if (st.m) { st.m.eli.open(id); st.stale.add('eli'); }
  ltEsub = 'eli'; ltStore('bhq.lt.esub', 'eli'); tab = 'lead'; lsub = 'elixir'; render();
  requestAnimationFrame(() => { const el = id && document.getElementById('card-' + id); if (el) el.scrollIntoView({ block: 'start' }); else pageTo(0); });
}
// redraw the part on screen (if this alliance is the one showing); the others redraw when they're opened
function ltRedraw(st) {
  if (!st.m || !ltBox || !ltBox.isConnected || SET.srv !== st.s) { ltBar(); return; }
  const k = ltPart(); st.m[k].render(); st.stale.delete(k); st.shown = k; ltBar();
}
// called by render() after every redraw of the page: puts the live boxes back where the Leaders tab wants them
function ltPlace() {
  const slot = document.getElementById('ltslot');
  if (!slot) return;
  if (!ltBox) {
    ltBox = document.createElement('div'); ltBox.id = 'ltool'; ltBox.setAttribute('translate', 'no');
    ltBox.innerHTML = '<div class="ltbody"></div><div class="ltbar" aria-live="polite"></div>';
    ltBox.addEventListener('click', ltClick);
  }
  slot.replaceWith(ltBox);
  ltShow();
}
function ltShow() {
  if (!ltBox || !ltBox.isConnected || !ltWanted()) return;
  const st = ltSt(SET.srv), body = ltBox.querySelector('.ltbody'), k = ltPart(), msgEl = st.box.querySelector('.ltmsg');
  ltBox.className = 's' + st.s;
  if (body.firstChild !== st.box) body.replaceChildren(st.box);
  for (const x of ['car', 'eli', 'opt']) st.box.querySelector('#' + x).hidden = !st.m || x !== k;
  const errCard = st.err ? `<section class="card"><h2>Couldn’t open this</h2><p class="muted">${esc(st.err)}</p><button class="btn alt sm" data-lt="retry">Try again</button></section>` : '';
  if (!st.m) {
    msgEl.innerHTML = errCard || `<section class="card ltload"><p class="muted" style="margin:0">Opening ${SRV[st.s].al}’s ${k === 'car' ? 'caravan' : 'Elixir'} plans…</p></section>`;
    if (!st.err) ltLoad(st);
  } else {
    msgEl.innerHTML = errCard;
    if (st.stale.has(k) || st.shown !== k) { st.m[k].render(); st.stale.delete(k); st.shown = k; }
  }
  ltBar();
}
function ltBar() {
  if (!ltBox) return;
  const b = ltBox.querySelector('.ltbar'), st = LT[SET.srv];
  if (!st || !ltWanted() || !st.m) { b.innerHTML = ''; return; }
  b.innerHTML = st.dirty && ltCan(st.s)
    ? `<div class="hbar"><span>${esc(st.msg || (st.saving ? 'Saving for everyone…' : 'Saving for everyone in a few seconds…'))}</span>${!st.saving && st.undo.length ? '<button class="hb alt" data-lt="undo">Undo</button>' : ''}${st.saving ? '' : '<button class="hb" data-lt="save">Save now</button>'}</div>`
    : st.msg ? `<div class="hbar"><span class="${st.ok ? 'ok' : ''}">${esc(st.msg)}</span></div>` : '';
}
// Undo on locked Elixir times: the week's times (pings, jobs, Discord alerts) go back too
const ltLocks = R => Object.fromEntries(Object.entries((R.opt || {}).weeks || {}).filter(([k]) => k >= today()).map(([k, w]) => [k, (w.tlock && w.tlock.pair) || null]));
function ltRelock(a, b) { for (const W of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[W] || null) !== JSON.stringify(b[W] || null)) document.dispatchEvent(new CustomEvent('bhq-elixir-lock', { detail: { W, pair: b[W] || null } })); }
function ltClick(e) {
  const b = e.target.closest('[data-lt]'); if (!b) return;
  const st = LT[SET.srv], a = b.dataset.lt; if (!st) return;
  if (a === 'retry') { st.err = ''; ltShow(); }
  else if (a === 'save') { clearTimeout(st.timer); ltSave(st); }
  else if (a === 'undo') { const s = st.undo.pop(); if (s) { const was = ltLocks(st.ROOT); st.ROOT = ltLink(JSON.parse(s)); ltRelock(was, ltLocks(st.ROOT)); ltBind(st); st.n++; st.dirty = true; ltDraft(st); st.stale = new Set(['car', 'eli', 'opt']); ltRedraw(st); ltQueue(st); } }
}
// Elixir has two parts: the games (team sheets, results, no-shows) and the team builder (the old optimizer)
function ltEsubBar() {
  const o = [['opt', '✨ Team builder'], ['eli', '🧪 Games & results']];
  return `<div class="seg ltseg" role="group" aria-label="Elixir">${o.map(([k, l]) => `<button class="${ltEsub === k ? 'on' : ''}" aria-pressed="${ltEsub === k}" data-ltesub="${k}">${l}</button>`).join('')}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ltesub]'); if (b) { ltEsub = b.dataset.ltesub; ltStore('bhq.lt.esub', ltEsub); render(); } });
// leaving with unsaved changes: save them first if we can
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') for (const st of Object.values(LT)) if (st.dirty && !st.saving) ltSave(st); });
window.__LT = LT; window.__ltEliPics = ltEliPics; window.__ltChange = (k, fn) => ltChange(LT[k], () => fn(LT[k].ROOT)); window.__ltSave = k => ltSave(LT[k]); // for the tests
