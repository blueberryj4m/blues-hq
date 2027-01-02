// ---------- Leaders' Caravan and Elixir (p7, from Blue's HQ) ----------
// Blue, 21 Dec: "i want it to all be integrated like the rest. optimizer should also just be part of elixir."
// The tools (mountCar, mountEli, mountOpt) are in site/lead.js, made by build/leadmods.py from the old leadership pages; it loads
// only when a leader opens Caravan or Elixir. Each alliance gets its own boxes, kept between Blue's HQ's redraws: leadView() leaves
// an empty #ltslot and ltPlace() moves the live boxes into it, so typing, open forms and screenshots in progress survive.
// The record is the Supabase doc 'lead' for that alliance (op doc; op put with its rev, so two leaders can't overwrite each other).
// Blue's HQ's own click/input handlers ignore anything inside #ltool (the tools listen for themselves), and the translator skips it.
const LT = {}, LT_MS = window.__AUTO_MS || 3000, LT_OPT_MS = window.__AUTO_MS || 12000;
let ltLib = null, ltLibP = null, ltBox = null, ltEsub = (() => { try { return localStorage.getItem('uhq.lt.esub') || 'eli'; } catch { return 'eli'; } })();
const ltWanted = () => !!(ONLINE && S && isLead() && tab === 'lead' && (lsub === 'caravan' || lsub === 'elixir'));
const ltPart = () => lsub === 'caravan' ? 'car' : ltEsub === 'opt' ? 'opt' : 'eli';
const ltCan = s => !!S && isLead() && (S.srvs || []).includes(s);
const ltIn = e => !!(e.target && e.target.closest && e.target.closest('#ltool'));
const ltKey = s => 'uhq.lt.draft.' + s;
const ltStore = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };

function ltLoadLib() {
  if (ltLib) return Promise.resolve(ltLib);
  return ltLibP || (ltLibP = new Promise((ok, no) => {
    const sc = document.createElement('script'); sc.src = 'lead.js';
    const fail = () => { ltLibP = null; sc.remove(); no(new Error('Couldn’t load the leaders’ tools. Check your connection and try again.')); };
    sc.onload = () => {
      if (!window.BHQ_LEAD) return fail();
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
    if (!d || !d.v) throw new Error('There’s no leaders’ record yet. It starts with the first daily update after the alliance is set up.');
    let v = d.v, dirty = false;
    try { const dr = JSON.parse(localStorage.getItem(ltKey(st.s)) || 'null'); if (dr && dr.rev === d.rev && dr.state) { v = dr.state; dirty = true; } else if (dr) ltStore(ltKey(st.s), null); } catch {}
    st.rev = d.rev; st.ROOT = ltLink(structuredClone(v)); st.dirty = dirty; st.undo = [];
    if (!st.m) ltMount(st, L); else ltBind(st);
    st.stale = new Set(['car', 'eli', 'opt']);
    if (dirty) ltQueue(st);
  })();
  st.p.catch(e => { st.err = (e && e.message) || 'Couldn’t open this just now. Try again in a minute.'; st.p = null; }).finally(() => ltShow());
  return st.p;
}
function ltMount(st, L) {
  const M = L.make(L.CFGS[st.s]), el = k => st.box.querySelector('#' + k);
  const ctxFor = key => ({
    root: el(key),
    get slice() { return st.ROOT[key]; },
    change: fn => ltChange(st, fn),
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
  for (const m of [car, eli, opt]) m.caps(caps);
}
const ltBind = st => { st.m.car.bind(st.ROOT.car); st.m.eli.bind(st.ROOT.eli); st.m.opt.bind(st.ROOT.opt); };
const ltDraft = st => ltStore(ltKey(st.s), JSON.stringify({ rev: st.rev, state: st.ROOT }));
function ltChange(st, fn) {
  st.undo.push(JSON.stringify(st.ROOT)); if (st.undo.length > 40) st.undo.shift();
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
    st.saving = false; st.rev = r.rev; st.ROOT.updated = v.updated;
    st.dirty = st.n !== n0; // more taps while it was saving: they go out next
    if (st.dirty) { ltDraft(st); ltQueue(st); } else ltStore(ltKey(st.s), null);
    ltToast(st, 'Saved ✓ everyone sees this now', true);
    if (ONLINE && S) loadLive(st.s); // members' Me and Today pick it up straight away
  } catch (e) {
    st.saving = false;
    if (/someone else/i.test((e && e.message) || '')) {
      ltStore('uhq.lt.lost.' + st.s, JSON.stringify({ at: Date.now(), rev: st.rev, state: st.ROOT })); // kept on this phone, in case it's needed
      ltStore(ltKey(st.s), null); st.dirty = false; st.undo = [];
      ltToast(st, 'Another leader saved a newer version just now. Loading theirs, so check and redo your change.');
      st.p = null; ltLoad(st);
    } else { ltToast(st, (e && e.message) || 'Couldn’t save just now. Try again in a moment.'); ltQueue(st); }
  }
}
function ltOpenElixir(st, id) {
  if (st.m) { st.m.eli.open(id); st.stale.add('eli'); }
  ltEsub = 'eli'; ltStore('uhq.lt.esub', 'eli'); tab = 'lead'; lsub = 'elixir'; render();
  requestAnimationFrame(() => { const el = id && document.getElementById('card-' + id); if (el) el.scrollIntoView({ block: 'start' }); else scrollTo(0, 0); });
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
function ltClick(e) {
  const b = e.target.closest('[data-lt]'); if (!b) return;
  const st = LT[SET.srv], a = b.dataset.lt; if (!st) return;
  if (a === 'retry') { st.err = ''; ltShow(); }
  else if (a === 'save') { clearTimeout(st.timer); ltSave(st); }
  else if (a === 'undo') { const s = st.undo.pop(); if (s) { st.ROOT = ltLink(JSON.parse(s)); ltBind(st); st.n++; st.dirty = true; ltDraft(st); st.stale = new Set(['car', 'eli', 'opt']); ltRedraw(st); ltQueue(st); } }
}
// Elixir has two parts: the games (team sheets, results, no-shows) and the team builder (the old optimizer)
function ltEsubBar() {
  const o = [['opt', '✨ Team builder'], ['eli', '🧪 Games & results']];
  return `<div class="seg ltseg" role="group" aria-label="Elixir">${o.map(([k, l]) => `<button class="${ltEsub === k ? 'on' : ''}" aria-pressed="${ltEsub === k}" data-ltesub="${k}">${l}</button>`).join('')}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ltesub]'); if (b) { ltEsub = b.dataset.ltesub; ltStore('uhq.lt.esub', ltEsub); render(); } });
// leaving with unsaved changes: save them first if we can
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') for (const st of Object.values(LT)) if (st.dirty && !st.saving) ltSave(st); });
window.__LT = LT;
