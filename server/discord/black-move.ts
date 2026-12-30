// Server 376's blacklist. Ellie, 30 Dec 2026: "add all the related messages for each blacklisted player to the relevant player thread and get rid of them on the main blacklist channel".
// Op 'repmove': { id: player, ids: [posts in the main channel], th: [old threads about them], go } copies them into the player's own thread in the order they were written: who, when, the text and the pictures (sent again as files,
// because Discord drops an upload together with its post). Safe to run again, it goes on where it stopped (app_kv 'bl376'). { check: true } counts text and pictures on both sides. { drop: [ids], go } takes a post off the main channel, only when its copy is there ({ nocopy: [ids] } = Ellie said yes to losing that one).
// { from: [[channel, post]] } = posts from other channels. A player who isn't on the blacklist goes to their thread in the reports log instead (rep.ts, { gen: report }).
// Which posts belong to whom isn't in this public file.
import { big, call, GID } from './lang.ts';
import { cut, posts, type Row, rowOf } from './old.ts';
// deno-lint-ignore no-explicit-any
type J = any;
type Done = Record<string, Record<string, string>>; // player → old post → its copy
const none = { parse: [] }, MAX = 10 * 1024 * 1024;
const files = (m: J): J[] => [m, ...(m.message_snapshots || []).map((x: J) => x.message || {})].flatMap((x: J) => x.attachments || []);
export async function repMove(b: J, tok: string, db: J, main: string, send: (tok: string, ch: string, body: J, pics: J[]) => Promise<{ ok: boolean; status: number; j: J }>): Promise<J> {
  const kv = await db.from('app_kv').select('v').eq('k', 'bl376').maybeSingle(); if (kv.error) throw new Error(kv.error.message); const st: { done: Done; head?: Record<string, string> } = (kv.data && kv.data.v) || { done: {} };
  const save = async () => { const { error } = await db.from('app_kv').upsert({ k: 'bl376', v: st, updated_at: new Date().toISOString() }); if (error) throw new Error('not saved: ' + error.message); };
  const get = async (p: string) => { const r = await call(tok, 'GET', p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.j; };
  const every = async (t: string) => { const out: J[] = []; for (let x = '0';;) { const l = (await get(`/channels/${t}/messages?after=${x}&limit=100`) as J[]).sort((p, q) => big(p.id) < big(q.id) ? -1 : 1); out.push(...l); if (l.length < 100) return out; x = l[l.length - 1].id; } };
  if (b.drop) { // the originals go: only with a copy that is really there; "started a thread" lines hold nothing and need none (their thread stays)
    const out: J = { gone: [], kept: [] }, all = Object.assign({}, ...Object.entries(st.done).map(([p, x]) => Object.fromEntries(Object.entries(x).map(([m, c]) => [m, [p, c]])))) as Record<string, [string, string]>;
    for (const id of b.drop as string[]) { const m = await call(tok, 'GET', `/channels/${main}/messages/${id}`); if (m.status === 404) { out.gone.push([id, 'already']); continue; } if (!m.ok) { out.kept.push([id, m.status]); continue; }
      if (m.j.type !== 18 && !(b.nocopy || []).includes(id)) { const c = all[id], q = c ? await call(tok, 'GET', `/channels/${b.at[c[0]]}/messages/${c[1]}`) : null; if (!q || !q.ok) { out.kept.push([id, 'no copy']); continue; } }
      if (!b.go) { out.gone.push([id, 'would go', m.j.author.username, String(m.j.content).slice(0, 40)]); continue; }
      const d = await call(tok, 'DELETE', `/channels/${main}/messages/${id}`); (d.ok ? out.gone : out.kept).push([id, d.status]); }
    return out; }
  const out5 = async (content: string, pics: J[]): Promise<string> => { let last = ''; // up to 5 pictures a post; if Discord says that's too much at once, one by one
    for (let first = true; first || pics.length; first = false) { const some = pics.splice(0, 5), body = (c: string) => ({ content: c, flags: 4096, allowed_mentions: none }); let q = await send(tok, to, body(first ? content : ''), some);
      if (q.status === 413 && some.length > 1) for (const [i, x] of some.entries()) { q = await send(tok, to, body(first && !i ? content : ''), [x]); if (!q.ok) break; if (!i) last ||= String(q.j.id); }
      if (!q.ok) throw new Error(`post: ${q.status} ${JSON.stringify(q.j).slice(0, 200)}`); last ||= String(q.j.id); }
    return last; };
  const pid = String(b.id), to = String(b.to), done = st.done[pid] ||= {}, names: Record<string, string> = {}, end = Date.now() + 1e5;
  const nm = async (u: J) => { const id = String(u.id); if (names[id]) return names[id]; const m = await call(tok, 'GET', `/guilds/${GID}/members/${id}`); return names[id] = ((m.ok && (m.j.nick || m.j.user.global_name)) || u.global_name || u.username || '?').replace(/[*_`~|]/g, ''); };
  const src: J[] = []; for (const id of (b.ids || []) as string[]) src.push(await get(`/channels/${main}/messages/${id}`)); for (const [c, id] of (b.from || []) as [string, string][]) src.push(await get(`/channels/${c}/messages/${id}`)); for (const t of (b.th || []) as string[]) src.push(...await every(t)); src.sort((p, q) => big(p.id) < big(q.id) ? -1 : 1);
  const rows: { r: Row & { tr: string }; f: J[] }[] = [], skip: J[] = [], seen = new Set<string>();
  for (const m of src) { if (seen.has(m.id)) continue; seen.add(m.id); const r = rowOf(m, main, '');
    if (!r) { if (![18, 21].includes(m.type)) skip.push([m.id, m.type, m.author.username, String(m.content || '').slice(0, 60)]); continue; }
    r.who = await nm(m.author); if (r.re) r.re = await nm(m.referenced_message.author); const f = files(m), ref = m.message_reference;
    const from = (m.message_snapshots || []).length && ref ? `-# ↪ https://discord.com/channels/${ref.guild_id || GID}/${ref.channel_id}/${ref.message_id}\n` : '', extra = r.pics.filter(p => !f.some(x => x.url === p)); // stickers stay a link
    rows.push({ r: { ...r, pics: [], tr: from + [r.body, ...extra].filter(Boolean).join('\n') }, f }); }
  const count = { posts: rows.length, pics: rows.reduce((n, x) => n + x.f.length, 0), chars: rows.reduce((n, x) => n + x.r.body.length, 0) };
  if (b.check) { const ids = new Set(Object.values(done)), have = await every(to), miss = rows.filter(x => !done[x.r.mid] || !have.some(m => m.id === done[x.r.mid])).map(x => x.r.mid), text = have.map(m => String(m.content)).join('\n').replace(/\s+/g, ''); // every line of every old post has to be in the thread
    const lost = rows.filter(x => x.r.body.split('\n').some(q => q.trim() && !text.includes(q.slice(0, 200).replace(/\s+/g, '')))).map(x => [x.r.mid, x.r.body.slice(0, 50)]), pics = have.filter(m => m.author.bot).reduce((n, m) => n + (m.attachments || []).length, 0);
    return { old: count, copies: ids.size, pics, miss, lost, skip }; }
  if (!b.go) return { old: count, todo: rows.filter(x => !done[x.r.mid]).length, big: rows.flatMap(x => x.f).filter(x => Number(x.size) > MAX).map(x => [x.filename, x.size]), first: rows.slice(0, 3).map(x => x.r.tr.slice(0, 80)), skip };
  if (!(st.head ||= {})[pid]) { const q = await call(tok, 'POST', `/channels/${to}/messages`, { content: '📜 **Earlier posts about this player**', flags: 4096, allowed_mentions: none }); if (!q.ok) throw new Error('head: ' + q.status); st.head[pid] = String(q.j.id); await save(); }
  let n = 0; const todo = rows.filter(x => !done[x.r.mid]);
  while (todo.length) { if (Date.now() > end) return { more: todo.length, n };
    let k = 0; while (k < todo.length - 1 && !todo[k].f.length && k < 30) k++; const run = todo.splice(0, k + 1), f = run[run.length - 1].f, small = f.filter(x => Number(x.size) <= MAX), bigs = f.filter(x => Number(x.size) > MAX); // a picture closes a post, so it sits under its own message
    if (bigs.length) run[run.length - 1].r.tr += '\n' + bigs.map(x => x.url).join('\n');
    const pics: J[] = []; for (const [i, a] of small.entries()) { const r = await fetch(a.url); if (!r.ok) throw new Error(`picture ${a.filename}: ${r.status}`); pics.push({ name: `${i + 1}-${String(a.filename || 'picture').replace(/[^\w.-]/g, '_').slice(-60)}`, type: String(a.content_type || 'application/octet-stream'), data: await r.blob() }); }
    const ps = posts(run.map(x => x.r), ''); let last = '';
    for (const [i, p] of ps.entries()) { const bits = cut(p.text, 1990); for (const [j, t] of bits.entries()) { last = await out5(t, i === ps.length - 1 && j === bits.length - 1 ? pics : []); n++; } for (const m of p.mids) done[m] = last; }
    for (const x of run) done[x.r.mid] ||= last; await save(); }
  return { all: true, n };
}
