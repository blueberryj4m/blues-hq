// In-memory stand-in for the parts of supabase-js the Unu server uses, so t/live.mjs runs the REAL server code
// (server/index.ts) against a pretend database. Tables, keys and defaults follow server/sql/unu_tables.sql.
const PK = { unu_app_kv: ['k'], unu_docs: ['srv', 'k'], unu_members: ['username'], unu_sessions: ['token_hash'], unu_duty: ['srv', 'day', 'task', 'username'], unu_guides: ['id'], unu_picks: ['srv', 'event', 'week', 'username'], unu_push_subs: ['endpoint'] };
const UNIQUE = { unu_push_log: ['key'], unu_members: ['login_name'] };
const CHECKS = {
  unu_members: { role: ['member', 'leader', 'king', 'maker'] }, unu_posts: { kind: ['r5', 'leader', 'news', 'auto'] },
  unu_sendbox: { kind: ['idea', 'help', 'safehouse', 'guide', 'rank', 'lang'], status: ['new', 'seen', 'working', 'done'] },
  unu_joins: { status: ['new', 'ok', 'no'] }, unu_wishes: { status: ['new', 'seen', 'planned', 'doing', 'done', 'no'] }, unu_guides: { srv: ['all', '376'] }
};
const now = () => new Date().toISOString();
const DEF = { created_at: now, updated_at: now, at: now, last_seen: now, sent_at: now };
const DEFV = { status: 'new', active: true, role: 'member', prefs: {}, uids: {}, srvs: [], deleted: false, urgent: false, about_leader: false, helping: false, fails: 0, n: 0, topics: [], pin_iter: 100000, ev: [], pics: [], rev: 1 };
export const DB = {}; let ID = 1;
const tab = n => DB[n] || (DB[n] = []);
const clone = x => JSON.parse(JSON.stringify(x));
const cmpv = v => (v instanceof Date ? v.toISOString() : v);
function withDefaults(t, r) {
  const o = { ...r };
  if (!PK[t] && o.id == null) o.id = ID++;
  for (const [k, f] of Object.entries(DEF)) if (o[k] === undefined && (k !== 'at' || ['unu_doc_log', 'unu_login_attempts', 'unu_duty', 'unu_picks'].includes(t)) && (k !== 'last_seen' || t === 'unu_sessions') && (k !== 'sent_at' || t === 'unu_push_log')) o[k] = f();
  for (const [k, v] of Object.entries(DEFV)) if (o[k] === undefined && COLS[t] && COLS[t].includes(k)) o[k] = clone(v);
  if (t === 'unu_guides' && o.srv === undefined) o.srv = 'all';
  if (t === 'unu_posts' && o.kind === undefined) o.kind = 'leader';
  if (t === 'unu_guides' && o.emoji === undefined) o.emoji = '📗';
  return o;
}
const COLS = {
  unu_members: ['username', 'login_name', 'name', 'role', 'srvs', 'active', 'pin', 'pin_salt', 'pin_hash', 'pin_iter', 'created_at', 'updated_at', 'rank', 'made', 'prefs', 'uids', 'added_by', 'gone_by'],
  unu_posts: ['deleted', 'urgent'], unu_sendbox: ['status', 'about_leader'], unu_joins: ['status'], unu_wishes: ['status'], unu_suggestions: ['status'],
  unu_push_subs: ['topics', 'srvs', 'fails'], unu_push_log: ['n'], unu_duty: ['helping'], unu_guides: ['ev', 'pics'], unu_docs: ['rev']
};
function check(t, r) {
  for (const [c, ok] of Object.entries(CHECKS[t] || {})) if (r[c] !== undefined && !ok.includes(r[c])) return { message: `check failed: ${t}.${c} = ${r[c]}`, code: '23514' };
  if (t === 'unu_members' && r.pin == null && r.pin_hash == null) return { message: 'check failed: pin or pin_hash', code: '23514' };
  return null;
}
const keyOf = (t, r, cols) => JSON.stringify(cols.map(c => r[c]));
function conflict(t, r, skip) {
  const pk = PK[t]; if (pk) { const k = keyOf(t, r, pk); const hit = tab(t).find(x => x !== skip && keyOf(t, x, pk) === k); if (hit) return { hit, pk: true }; }
  for (const c of UNIQUE[t] || []) if (r[c] != null && tab(t).some(x => x !== skip && x[c] === r[c])) return { hit: true, msg: `duplicate key ${t}.${c}` };
  return null;
}
function parseOr(s) { // `a.eq."x",b.eq."y"` and `a.is.null,a.gt.2026-…`
  return s.split(/,(?=[a-z_]+\.)/).map(p => { const m = /^([a-z_]+)\.(eq|is|gt|gte|lt|lte|neq)\.(.*)$/.exec(p); let v = m[3]; if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1); return [m[1], m[2], v === 'null' && m[2] === 'is' ? null : v]; });
}
const OPS = {
  eq: (a, b) => a != null && String(cmpv(a)) === String(cmpv(b)), neq: (a, b) => a == null || String(cmpv(a)) !== String(cmpv(b)), is: (a, b) => (b === null ? a == null : a === b),
  gt: (a, b) => a != null && cmpv(a) > cmpv(b), gte: (a, b) => a != null && cmpv(a) >= cmpv(b), lt: (a, b) => a != null && cmpv(a) < cmpv(b), lte: (a, b) => a != null && cmpv(a) <= cmpv(b),
  in: (a, b) => b.map(String).includes(String(a)), contains: (a, b) => Array.isArray(a) ? b.every(x => a.includes(x)) : Object.entries(b).every(([k, v]) => a && a[k] === v), overlaps: (a, b) => Array.isArray(a) && a.some(x => b.includes(x))
};
class Q {
  constructor(t) { this.t = t; this.f = []; this.mode = 'select'; this.cols = '*'; this.opt = {}; this.ord = []; this.lim = null; this.one = null; }
  select(cols = '*', opt = {}) { if (this.mode === 'select') { this.cols = cols; this.opt = opt; } else this.ret = cols; return this; }
  insert(rows) { this.mode = 'insert'; this.rows = Array.isArray(rows) ? rows : [rows]; return this; }
  upsert(rows, o = {}) { this.mode = 'upsert'; this.rows = Array.isArray(rows) ? rows : [rows]; this.onc = o.onConflict ? o.onConflict.split(',').map(s => s.trim()) : null; this.ign = !!o.ignoreDuplicates; return this; }
  update(v) { this.mode = 'update'; this.val = v; return this; }
  delete() { this.mode = 'delete'; return this; }
  eq(c, v) { this.f.push(r => OPS.eq(r[c], v)); return this; } neq(c, v) { this.f.push(r => OPS.neq(r[c], v)); return this; }
  gt(c, v) { this.f.push(r => OPS.gt(r[c], v)); return this; } gte(c, v) { this.f.push(r => OPS.gte(r[c], v)); return this; }
  lt(c, v) { this.f.push(r => OPS.lt(r[c], v)); return this; } lte(c, v) { this.f.push(r => OPS.lte(r[c], v)); return this; }
  is(c, v) { this.f.push(r => OPS.is(r[c], v)); return this; } in(c, v) { this.f.push(r => OPS.in(r[c], v)); return this; }
  contains(c, v) { this.f.push(r => OPS.contains(r[c], v)); return this; } overlaps(c, v) { this.f.push(r => OPS.overlaps(r[c], v)); return this; }
  match(o) { for (const [c, v] of Object.entries(o)) this.eq(c, v); return this; }
  not(c, op, v) { this.f.push(r => !OPS[op](r[c], v)); return this; }
  or(s) { const ps = parseOr(s); this.f.push(r => ps.some(([c, op, v]) => OPS[op](r[c], v))); return this; }
  order(c, o = {}) { this.ord.push([c, o.ascending !== false]); return this; }
  limit(n) { this.lim = n; return this; } range(a, b) { this.rng = [a, b]; return this; }
  maybeSingle() { this.one = 'maybe'; return this; } single() { this.one = 'single'; return this; }
  then(res, rej) { try { return Promise.resolve(this.run()).then(res, rej); } catch (e) { return Promise.reject(e).then(res, rej); } }
  pick(r) {
    if (this.cols === '*' || !this.cols) return clone(r);
    const o = {}; let cs = this.cols;
    const join = /,\s*(unu_\w+)!inner\(([^)]*)\)/.exec(cs);
    if (join) { cs = cs.replace(join[0], ''); const jt = join[1], jc = join[2].split(',').map(s => s.trim()); const m = tab(jt).find(x => x.username === r.username); if (!m) return null; o[jt] = Object.fromEntries(jc.map(c => [c, clone(m[c])])); }
    for (const c of cs.split(',').map(s => s.trim()).filter(Boolean)) o[c] = clone(r[c] === undefined ? null : r[c]);
    return o;
  }
  rowsOf() { let rs = tab(this.t).filter(r => this.f.every(f => f(r))); for (const [c, asc] of [...this.ord].reverse()) rs = [...rs].sort((a, b) => (cmpv(a[c]) > cmpv(b[c]) ? 1 : cmpv(a[c]) < cmpv(b[c]) ? -1 : 0) * (asc ? 1 : -1)); if (this.rng) rs = rs.slice(this.rng[0], this.rng[1] + 1); if (this.lim != null) rs = rs.slice(0, this.lim); return rs; }
  out(rows) {
    if (this.mode !== 'select' && this.ret === undefined) return { data: null, error: null, count: null };
    let data = rows.map(r => this.pick(r)).filter(Boolean);
    if (this.opt.head) return { data: null, error: null, count: data.length };
    if (this.one) { if (data.length > 1 || (this.one === 'single' && !data.length)) return { data: null, error: { message: 'not one row', code: 'PGRST116' } }; return { data: data[0] || null, error: null }; }
    return { data, error: null, count: this.opt.count ? data.length : null };
  }
  run() {
    const t = this.t, T = tab(t);
    if (this.mode === 'select') return this.out(this.rowsOf());
    if (this.mode === 'insert' || this.mode === 'upsert') {
      const done = [];
      for (const raw of this.rows) {
        const r = withDefaults(t, raw), e = check(t, r); if (e) return { data: null, error: e };
        let c = conflict(t, r);
        if (this.mode === 'upsert' && this.onc) { const k = keyOf(t, r, this.onc); const hit = T.find(x => keyOf(t, x, this.onc) === k); c = hit ? { hit, pk: true } : null; }
        if (c && this.mode === 'upsert' && c.pk) { if (!this.ign) Object.assign(c.hit, clone(raw)); done.push(c.hit); continue; }
        if (c) return { data: null, error: { message: c.msg || 'duplicate key value violates unique constraint', code: '23505' } };
        T.push(r); done.push(r);
      }
      return this.out(done);
    }
    const rs = this.rowsOf();
    if (this.mode === 'update') {
      for (const r of rs) { const n = { ...r, ...clone(this.val) }; const e = check(t, n) || (conflict(t, n, r) && !PK[t] ? { message: 'duplicate', code: '23505' } : null); if (e) return { data: null, error: e }; Object.assign(r, clone(this.val)); }
      return this.out(rs);
    }
    if (this.mode === 'delete') { DB[t] = T.filter(r => !rs.includes(r)); if (t === 'unu_members') for (const s of ['unu_sessions', 'unu_duty']) DB[s] = tab(s).filter(x => !rs.some(m => m.username === x.username)); return this.out(rs); }
  }
}
export const FILES = {};
export function createClient() {
  return {
    from: t => new Q(t),
    storage: { from: b => ({
      upload: async (p, body, o = {}) => { FILES[b + '/' + p] = { type: o.contentType, size: body.byteLength || body.length || body.size || 0 }; return { data: { path: p }, error: null }; },
      remove: async ps => { for (const p of ps) delete FILES[b + '/' + p]; return { data: ps, error: null }; },
      list: async () => ({ data: [], error: null })
    }) },
    rpc: async () => ({ data: null, error: { message: 'rpc not in the stand-in' } })
  };
}
