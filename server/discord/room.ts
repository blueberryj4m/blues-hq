// Server 376: a new translated chat, from the empty channel to its first posts (op 'room'). The chat itself is a line in layout2.ts.
// Order: make → lang ops build, cats, fit → BabelBot's link in its dashboard → open → fit, sync → guest, say.
// deno-lint-ignore-file no-explicit-any
import { call, GID, inThreads, LANGS, loadState, saveState, type State, THREAD_ONLY } from './lang.ts';
import { HOMES, rightsFor } from './move.ts';
import { LAYOUT, title } from './layout2.ts';
import { toForum } from './toforum.ts';
type J = any;
const PL = '1553485742695776256', R45 = '1553483948309614773', BABEL_ROLE = (ro: J[]) => String((ro.find(q => q.tags && q.tags.bot_id === '1345392991413735434') || {}).id || '');
export const chanOf = (s: State, l: string, key: string): string => { const id = (s.ids || {})[key]; return l === 'en' ? id || '' : ((s.chans || {})[l] || {})[id] || ''; };
// {r5}, {lead}, … in a text become the link to that chat in the same language
export const fill = (s: State, l: string, text: string) => text.replace(/\{(\w+)\}/g, (all, k) => chanOf(s, l, k) ? `<#${chanOf(s, l, k)}>` : all);

export async function roomOp(b: J, tok: string, db: J): Promise<J> {
  const s = await loadState(db), x = LAYOUT.find(c => c.key === b.key), langs = ['en', ...(s.langs || [])]; if (!x || s.layout !== 2) return { err: 'which chat?' };
  if (b.step === 'say') { // b.texts = { en: '…', de: '…' } goes into that chat, each language in its own copy. b.ids = { de: message id } changes posts of ours instead. Never pings
    const odd = Object.keys(b.texts || {}).filter(l => !langs.includes(l) || !chanOf(s, l, x.key)), out: J = {}; if (odd.length) return { err: 'no chat for ' + odd.join(', ') };
    for (const [l, t] of Object.entries(b.texts || {}) as [string, string][]) { const content = fill(s, l, t).slice(0, 2000), id = (b.ids || {})[l]; if (/\{\w+\}/.test(content)) return { err: `${l}: ${content.match(/\{\w+\}/)![0]}` }; if (b.ids && !id) { out[l] = 'no post'; continue; } if (!b.go) { out[l] = content; continue; }
      const r = await call(tok, id ? 'PATCH' : 'POST', `/channels/${chanOf(s, l, x.key)}/messages${id ? '/' + id : ''}`, { content, flags: 4, allowed_mentions: { parse: [] } }); out[l] = r.ok ? String(r.j.id) : 'failed ' + r.status; }
    return { out }; }
  const [ch, ro, me] = [await call(tok, 'GET', `/guilds/${GID}/channels`), await call(tok, 'GET', `/guilds/${GID}/roles`), await call(tok, 'GET', '/users/@me')]; if (!ch.ok || !ro.ok || !me.ok) throw new Error('can’t read the server');
  const self = String((ro.j as J[]).find(q => q.tags && q.tags.bot_id === String(me.j.id)).id), babel = BABEL_ROLE(ro.j), was = (ch.j as J[]).find(q => q.id === (s.ids || {})[x.key]); if (!babel) throw new Error('no BabelBot');
  const ow = (see: string, talk: string) => rightsFor(see, talk, { P: PL, R: R45, ...(s.groups || {}) }, [], self, babel, see ? x.reply : '');
  const note = async (id: string, see: string) => { const n = await loadState(db); n.ids = { ...(n.ids || {}), [x.key]: id }; n.opens = { ...(n.opens || {}), [id]: see }; await saveState(db, n); };
  if (b.step === 'make') { // the English channel, only for the two bots and admins until 'open'
    if (was) return { already: was.id }; if (!b.go) return { would: x.icon + title(x.en) };
    const r = await call(tok, 'POST', `/guilds/${GID}/channels`, { name: x.icon + title(x.en), type: x.forum ? 15 : 0, parent_id: HOMES[x.cat], ...(b.topic ? { topic: String(b.topic).slice(0, 1000) } : {}), permission_overwrites: ow('', '') }, 'New chat'); if (!r.ok) throw new Error(`make: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`);
    await note(String(r.j.id), ''); return { id: r.j.id }; }
  if (/^(forum|copy|swap)$/.test(b.step)) return await toForum(b, tok, db, x, { ch: ch.j, roles: ro.j, ow: (see, talk, old = []) => rightsFor(see, talk, { P: PL, R: R45, ...(s.groups || {}) }, old, self, babel, see ? x.reply : '') });
  if (!was) return { err: 'make it first' };
  if (b.step === 'place') { // right under the chat before it in the layout, in every language. The same position puts the newer one second
    const same = LAYOUT.filter(c => c.cat === x.cat), prev = same.slice(0, same.indexOf(x)).reverse(), all = ch.j as J[], rows: J[] = [], at = (l: string, k: string) => all.find(q => q.id === (l === 'en' ? (s.ids || {})[k] : chanOf(s, l, k)));
    for (const l of langs) { const me = at(l, x.key), up = prev.map(c => at(l, c.key)).find(Boolean); if (me && up && me.position !== up.position) rows.push({ id: me.id, position: up.position }); }
    if (!b.go || !rows.length) return { would: rows }; const r = await call(tok, 'PATCH', `/guilds/${GID}/channels`, rows, 'Order'); return { ok: r.ok, status: r.status, n: rows.length }; }
  if (b.step === 'name') { const name = x.icon + title(x.en), topic = b.topic ? { topic: String(b.topic).slice(0, 1000) } : {}; if (!b.go) return { was: was.name, name, ...topic }; const r = await call(tok, 'PATCH', `/channels/${was.id}`, { name, ...topic }, 'New name'); if (!r.ok) throw new Error('name: ' + r.status); return { was: was.name, name: r.j.name }; } // the copies follow with fit
  if (b.step === 'open') { const miss = langs.filter(l => !(ch.j as J[]).some(q => q.id === chanOf(s, l, x.key))); if (miss.length) return { err: 'no copy', miss }; const rows = [...ow(x.see!, x.talk!), ...(was.permission_overwrites as J[]).filter(q => q.type === 1)]; if (!b.go) return { would: rows };
    const r = await call(tok, 'PATCH', `/channels/${was.id}`, { permission_overwrites: rows }, 'New chat'); if (!r.ok) throw new Error('open: ' + r.status); await note(was.id, x.polls ? '' : [...new Set([...x.see!, ...x.talk!])].join('')); return { open: true }; }
  if (b.step === 'try') { // does a post in one language's copy reach the others? Only while the chat is still closed. BabelBot carries what the bot forwards, so: write it in mods-only b.box, forward it, clear the draft. b.drop = [[channel, message id or '' for the whole thread]] takes test posts of ours or BabelBot's away again
    const opened = !!(s.opens || {})[was.id], out: J[] = [], test = (m: J) => [String(me.j.id), '1345392991413735434'].includes(m.author.id) || !!m.webhook_id && String(m.author.username).startsWith('376 Helper • '); if (opened && !b.drop) return { err: 'open already' };
    if (b.drop) { for (const [c, m] of b.drop as string[][]) { const g = await call(tok, 'GET', m ? `/channels/${c}/messages/${m}` : `/channels/${c}`), ok = g.ok && (m ? test(g.j) && langs.some(l => chanOf(s, l, x.key) === c) : !opened && [10, 11].includes(g.j.type) && langs.some(l => chanOf(s, l, x.key) === g.j.parent_id)); if (!ok) { out.push([c, m, 'no']); continue; } if (!b.go) { out.push([c, m, g.j.name || g.j.content]); continue; } const r = await call(tok, 'DELETE', m ? `/channels/${c}/messages/${m}` : `/channels/${c}`); out.push([c, m, r.status]); } return { out }; }
    const to = chanOf(s, String(b.l || 'de'), x.key); if (!b.go) return { to }; const d = await call(tok, 'POST', `/channels/${b.box}/messages`, { content: String(b.text), flags: 4096, allowed_mentions: { parse: [] } }); if (!d.ok) return { err: 'draft ' + d.status };
    const th = b.thread ? await call(tok, 'POST', `/channels/${to}/threads`, { name: String(b.thread), type: 11, auto_archive_duration: 10080 }) : null, at = th ? String(th.j.id) : to; // b.thread: in a new thread of that copy
    const f = await call(tok, 'POST', `/channels/${at}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: String(b.box), message_id: String(d.j.id) } }); await call(tok, 'DELETE', `/channels/${b.box}/messages/${d.j.id}`); return { ok: f.ok, status: f.status, to: at, id: f.j && f.j.id }; }
  if (b.step === 'guest') { // one person by name, in one language, with the same rights as everyone who may write there. b.off takes it away again
    const id = chanOf(s, String(b.l || 'en'), x.key), uid = String(b.uid || ''); if (!LANGS[String(b.l || 'en')] || !id || !/^\d{15,25}$/.test(uid)) return { err: 'who, and which language?' };
    const m = await call(tok, 'GET', `/guilds/${GID}/members/${uid}`); if (!m.ok) return { err: 'not on this server' }; const who = m.j.nick || m.j.user.global_name || m.j.user.username, full = ow(x.see!, x.talk!).find(q => q.id === (s.groups || {})[x.talk![0]])!.allow, allow = String(b.l && b.l !== 'en' && THREAD_ONLY.includes(x.key) ? inThreads(BigInt(full)) : full); if (!b.go) return { who, id, allow };
    const r = await call(tok, b.off ? 'DELETE' : 'PUT', `/channels/${id}/permissions/${uid}`, b.off ? undefined : { type: 1, allow, deny: '0' }, 'New chat'); return { who, id, ok: r.ok, status: r.status }; }
  return { err: 'step?' };
}
