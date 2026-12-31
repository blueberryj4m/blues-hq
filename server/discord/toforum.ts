// Server 376: a text chat that becomes a forum (Blue, 31 Dec: "leaders notices should be forum"). Discord can't change one into the other, so a new forum takes over.
// Order: forum (made, closed) → copy (the old messages, one thread per subject) → BabelBot's link in its dashboard → swap (same people, the old chat goes to Archive, read only).
// The copies in the other languages stay the channels they are: BabelBot shows each forum post there as a thread. Nothing is deleted. Every step only does it with go: true.
// deno-lint-ignore-file no-explicit-any
import { call, GID, isOurs, loadState, type Ow, saveState, THREADS } from './lang.ts';
import { HOMES, readOnly } from './move.ts';
import type { Chan } from './layout2.ts';
import { archiveNote } from './texts.ts';
import { cut } from './old.ts';
import { fetchPics, send } from './rep.ts';
type J = any;
type St = { old: string; id: string; threads: Record<string, { id: string; done: string[] }>; swapped?: number; said: string[] };

export async function toForum(b: J, tok: string, db: J, x: Chan, w: { ch: J[]; roles: J[]; ow: (see: string, talk: string, old?: Ow[]) => Ow[] }): Promise<J> {
  const s = await loadState(db), kv = await db.from('app_kv').select('v').eq('k', 'forum376').maybeSingle(); if (kv.error) throw new Error(kv.error.message);
  const all: Record<string, St> = (kv.data && kv.data.v) || {}, st = all[x.key], go = !!b.go, must = (r: J, what: string) => { if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
  const note = async (n: St) => { all[x.key] = n; const { error } = await db.from('app_kv').upsert({ k: 'forum376', v: all, updated_at: new Date().toISOString() }); if (error) throw new Error('not saved: ' + error.message); };
  const old = w.ch.find(c => c.id === (st ? st.old : (s.ids || {})[x.key])), made = st && w.ch.find(c => c.id === st.id); if (!old || !x.forum) return { err: 'which chat?' };
  if (b.step === 'forum') { if (made) return { already: made.id }; if (old.type === 15) return { err: 'it is a forum already' }; if (!go) return { would: old.name };
    const r = must(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: old.name, type: 15, parent_id: old.parent_id, position: old.position, topic: String(b.topic || '').slice(0, 1000), default_forum_layout: 1, default_sort_order: 0, default_auto_archive_duration: 10080, permission_overwrites: w.ow('', '') }, 'New forum'), 'forum');
    await note({ old: old.id, id: String(r.id), threads: {}, said: [] }); return { id: r.id }; }
  if (!st || !made) return { err: 'forum first' };
  if (b.step === 'copy') { // b.threads = [{ name, src: [[message id, who wrote it if a bot brought it here]] }]. Plain posts of ours, so BabelBot doesn't send them to the languages again: they are there already
    const names: Record<string, string> = {}, out: J[] = [], nick = async (u: J) => names[u.id] ||= await (async () => { const m = await call(tok, 'GET', `/guilds/${GID}/members/${u.id}`); return String((m.ok && (m.j.nick || m.j.user.global_name)) || u.global_name || u.username).replace(/[*_`~|]/g, ''); })();
    for (const t of b.threads as { name: string; src: string[][] }[]) { let th = st.threads[t.name]; const rep: J[] = [];
      for (const [mid, by] of t.src) { if (th && th.done.includes(mid)) { rep.push([mid, 'done']); continue; }
        const m = must(await call(tok, 'GET', `/channels/${old.id}/messages/${mid}`), 'message ' + mid), parts = [m, ...((m.message_snapshots || []) as J[]).map(q => q.message)].filter(q => q && (q.content || (q.attachments || []).length || (q.embeds || []).length));
        const files = parts.flatMap(q => q.attachments || []), at = Math.floor(Date.parse((parts[0] || m).timestamp || m.timestamp) / 1000), text = cut(`-# **${by || await nick(m.author)}** · <t:${at}:f>\n${parts.map(q => String(q.content || '')).filter(Boolean).join('\n')}`.trim(), 1990);
        rep.push([mid, text.map(q => q.length), files.map((f: J) => [f.filename, f.size]), parts.flatMap(q => q.embeds || []).length, text[0].slice(0, Number(b.cut) || 120)]); if (!go) continue;
        const pics = await fetchPics(files.slice(0, 10)); if (!pics || files.length > 10) throw new Error('too big: ' + mid);
        for (const [n, content] of text.entries()) { const body = { content, flags: 4, allowed_mentions: { parse: [] } }, p = n === text.length - 1 ? pics : [];
          const r = must(await send(tok, th ? th.id : made.id, body, p, th ? '' : t.name), t.name); if (!th) { th = { id: String(r.id), done: [] }; st.threads[t.name] = th; await note(st); } }
        th!.done.push(mid); await note(st); }
      out.push({ name: t.name, id: th && th.id, rep }); }
    return { out }; }
  if (b.step === 'swap') { const langs = s.langs || [], bots = w.roles.filter(r => r.tags && r.tags.bot_id).map(r => String(r.id)), said = (k: string) => st.said.includes(k), out: J = { said: [], fail: [] };
    // the same people: the groups from the layout, mods and helpers as they were, anyone added by name, and our own rules that hide the English one from leaders who read their own language
    const rows = [...w.ow(x.see!, x.talk!, old.permission_overwrites), ...(old.permission_overwrites as Ow[]).filter(o => o.type === 1)];
    if (!go) return { rows: rows.length, hide: rows.filter(o => o.type === 1 && isOurs(o)).length, named: rows.filter(o => o.type === 1 && !isOurs(o)).map(o => o.id), copies: langs.filter(l => (s.chans || {})[l][st.swapped ? st.id : st.old]).length, done: st.swapped };
    if (!st.swapped) { must(await call(tok, 'PATCH', `/channels/${made.id}`, { permission_overwrites: rows }, 'Forum takes over'), 'rights');
      const n = await loadState(db); n.ids = { ...n.ids, [x.key]: made.id }; n.opens = { ...n.opens, [made.id]: (n.opens || {})[old.id] }; delete n.opens[old.id];
      for (const l of langs) { const c = n.chans![l]; if (c[old.id]) { c[made.id] = c[old.id]; delete c[old.id]; } } await saveState(db, n);
      const mv = await db.from('app_kv').select('v').eq('k', 'mv376').maybeSingle(); if (mv.data) await db.from('app_kv').upsert({ k: 'mv376', v: { ...mv.data.v, made: { ...(mv.data.v.made || {}), [x.key]: made.id } }, updated_at: new Date().toISOString() });
      const { data, error } = await db.from('lang_pick').select('discord_id, hid, named').eq('gid', GID).limit(5000); if (error) throw new Error(error.message); const sub = (q: string[] | null) => (q || []).map(i => i === old.id ? made.id : i); // who has the English one hidden: the rule is on the forum already
      for (const p of (data || []) as J[]) if ((p.hid || []).includes(old.id)) { const r = await db.from('lang_pick').update({ hid: sub(p.hid), named: sub(p.named) }).eq('gid', GID).eq('discord_id', p.discord_id); if (r.error) throw new Error(r.error.message); }
      st.swapped = Date.now(); await note(st); }
    const now = must(await call(tok, 'GET', `/channels/${old.id}`), 'old'); if (now.parent_id !== HOMES.archive) must(await call(tok, 'PATCH', `/channels/${old.id}`, { parent_id: HOMES.archive, permission_overwrites: readOnly((now.permission_overwrites as Ow[]).filter(o => !(o.type === 1 && isOurs(o))), bots) }, 'Archive is read only'), 'archive');
    const say = async (k: string, ch: string, content: string) => { if (said(k)) return; const r = await call(tok, 'POST', `/channels/${ch}/messages`, { content, flags: 4096, allowed_mentions: { parse: [] } }); if (r.ok) { st.said.push(k); await note(st); out.said.push(k); } else out.fail.push(`${k}: ${r.status}`); };
    await say('old', old.id, archiveNote(`<#${made.id}>`)); const t = await loadState(db); for (const l of langs) await say(l, t.chans![l][made.id], THREADS[l].replace('{c}', `#${made.name}`));
    return out; }
  return { err: 'step?' };
}
