// Server 376: the daily look at the whole Discord. Ellie, 30 Dec 2026: "every refresh alongside w checking things, you can check that everything is updated on the disc,
// like if new channels were added or ppl etc. make sure permissions are okay all that jazz". Op 'watch' only reads and says what is different since the last save;
// {save: true} makes today the new "last time", {fine: [...]} = lines of 'odd' that are meant to be so. Fixing is done with the other ops, or by Ellie.
import { allTwins, big, call, effective, GID, GROUPS, isOurs, loadState, P } from './lang.ts';
import { loadHq, people } from './hq.ts';
import { HOMES } from './move.ts';
import { LAYOUT } from './layout2.ts';
// deno-lint-ignore no-explicit-any
type J = any;
type Snap = { at: number; ch: Record<string, [string, number, string, string[] | null]>; ro: Record<string, [string, string]>; me: Record<string, string>; adm: string[]; fine?: string[] };
const ADMIN = 8n, KIND: Record<number, string> = { 10: 'channel made', 11: 'channel changed', 12: 'channel deleted', 13: 'rule added', 14: 'rule changed', 15: 'rule taken off', 20: 'kicked', 22: 'banned', 25: 'roles changed', 28: 'bot added', 30: 'role made', 31: 'role changed', 32: 'role deleted' };
const NAMES: [bigint, string][] = [[P.VIEW, 'see'], [P.SEND, 'write'], [P.SENDTHR, 'write in threads'], [P.PUBTHR, 'open threads'], [P.HIST, 'read old messages'], [P.REACT, 'react'], [P.MCHAN, 'manage channel'], [P.MMSG, 'delete messages'], [1n << 28n, 'manage roles']];
const says = (x: bigint) => { const known = NAMES.filter(([b]) => x & b).map(n => n[1]), rest = x & ~NAMES.reduce((t, [b]) => t | b, 0n); return [...known, ...(rest ? ['other ' + rest] : [])].join(', '); };

export async function watchOp(b: J, tok: string, db: J): Promise<J> {
  const kv = async (k: string) => { const { data, error } = await db.from('app_kv').select('v').eq('k', k).maybeSingle(); if (error) throw new Error(k + ': ' + error.message); return data && data.v; };
  const get = async (path: string) => { const r = await call(tok, 'GET', path); if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status}`); return r.j; };
  const [s, h, ps, gf, was] = [await loadState(db), await loadHq(db), await people(db), (await kv('gf376')) || {}, (await kv('watch376')) as Snap | null];
  const [ch, ro, me, th, self] = await Promise.all([get(`/guilds/${GID}/channels`), get(`/guilds/${GID}/roles`), get(`/guilds/${GID}/members?limit=1000`), get(`/guilds/${GID}/threads/active`), get('/users/@me')]) as [J[], J[], J[], J, J];
  const perms = Object.fromEntries(ro.map(r => [r.id, big(r.permissions)])), twins = allTwins(s), isAdm = (r: string) => !!((perms[r] || 0n) & ADMIN), flat = (o: J) => Object.values(o || {}).flatMap((x: J) => typeof x === 'string' ? [x] : Object.values(x || {})) as string[];
  const copies = new Set([...flat(s.chans), ...flat(s.tree), ...flat(gf.forum), ...flat(gf.feed)]), nickOf = (m: J) => String(m.nick || m.user.global_name || m.user.username);
  const names: Record<string, string> = { ...Object.fromEntries(ro.map(r => [r.id, r.id === GID ? '@everyone' : r.name])), ...Object.fromEntries(me.map(m => [m.user.id, nickOf(m)])), ...Object.fromEntries(ch.map(c => [c.id, c.name])) }, n = (id: string) => names[id] || (was && (was.me[id] || (was.ro[id] || [])[0] || (was.ch[id] || [])[0])) || id;
  const line = (o: J) => `${o.id}|${big(o.allow)}|${big(o.deny)}`, read = (x: string) => { const [id, a, d] = x.split('|'); return [n(id), says(big(a)) ? 'may ' + says(big(a)) : '', says(big(d)) ? 'may not ' + says(big(d)) : ''].filter(Boolean).join(' · '); };
  const own = (c: J) => (c.permission_overwrites as J[] || []).filter(o => !(o.type === 1 && isOurs(o))).map(line).sort(); // the bot's own per-person lines change whenever somebody picks a language
  const now: Snap = { at: Date.now(), ch: Object.fromEntries(ch.map(c => [c.id, [c.name, c.type, c.parent_id || '', copies.has(c.id) ? null : own(c)]])), ro: Object.fromEntries(ro.map(r => [r.id, [r.name, String(r.permissions)]])), me: Object.fromEntries(me.map(m => [m.user.id, nickOf(m)])),
    adm: me.filter(m => (m.roles as string[]).some(isAdm)).map(m => m.user.id), fine: [...new Set([...((was && was.fine) || []), ...((b.fine as string[]) || [])])] };
  // who can see it: @everyone, or the roles that open it. Admins always can
  const opens = (c: J) => effective([], c.permission_overwrites || [], perms) & P.VIEW ? ['@everyone'] : ro.filter(r => r.id !== GID && !isAdm(r.id) && !twins.has(r.id) && !(r.tags && r.tags.bot_id) && effective([r.id], c.permission_overwrites || [], perms) & P.VIEW).map(r => r.name);
  const byName = (c: J) => (c.permission_overwrites as J[] || []).filter(o => o.type === 1 && big(o.allow) & P.VIEW && !me.some(m => m.user.id === o.id && m.user.bot)).map(o => n(o.id));
  // the rooms whose rights Ellie decided: nobody else may see or write there
  const odd: string[] = [], ids = s.ids || {}, group = Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, g.name]));
  const room = (id: string, label: string, see: string) => { const c = ch.find(x => x.id === id); if (!c) { odd.push(`${label}: the channel is gone`); return; } const ok = [...see].map(k => names[(GROUPS[k] || {}).id] || group[k]);
    for (const x of opens(c)) if (!ok.includes(x)) odd.push(`${label}: ${x} can see it`); for (const x of byName(c)) odd.push(`${label}: ${x} can see it by name`);
    for (const k of see) if (GROUPS[k] && !(effective([GROUPS[k].id], c.permission_overwrites || [], perms) & P.VIEW)) odd.push(`${label}: ${names[GROUPS[k].id]} can’t see it any more`); };
  for (const c of LAYOUT) if (c.see !== undefined) room(ids[c.key], c.en, [...new Set([...c.see, ...c.talk!])].join(''));
  if (h.req) room(h.req, 'access-requests', 'FL'); for (const c of ch) if (c.parent_id === HOMES.mods) room(c.id, c.name, '');
  for (const c of ch) if (c.parent_id === HOMES.archive && (effective(Object.values(GROUPS).map(g => g.id), c.permission_overwrites || [], perms) & P.SEND)) odd.push(`archive, ${c.name}: people can write there`);
  for (const p of ps) if (p.ok && !now.me[p.discord_id]) odd.push(`${p.name} [${p.tag}] is on our list but left the server`);
  const out: J = { first: !was, since: was ? new Date(was.at).toISOString() : null, channels: ch.length, roles: ro.length, people: me.filter(m => !m.user.bot).length, threads: `${(th.threads || []).length} of 1000`, odd: odd.filter(x => !now.fine!.includes(x)) };
  if (was) {
    const gone = (x: J, y: J) => Object.keys(x).filter(k => !(k in y)), bots = new Set(me.filter(m => m.user.bot).map(m => m.user.id));
    out.newChannels = gone(now.ch, was.ch).map(id => { const c = ch.find(x => x.id === id)!; return { id, name: c.name, type: c.type, in: c.parent_id ? n(c.parent_id) : '', copy: copies.has(id), opens: opens(c), byName: byName(c) }; });
    out.goneChannels = gone(was.ch, now.ch).map(id => was.ch[id][0]); out.changed = [];
    for (const id in now.ch) { const x = was.ch[id], y = now.ch[id]; if (!x) continue; const d: string[] = []; if (x[0] !== y[0]) d.push(`was called ${x[0]}`); if (x[2] !== y[2]) d.push(`moved from ${n(x[2])} to ${n(y[2])}`);
      if (x[3] && y[3]) { d.push(...y[3].filter(r => !x[3]!.includes(r)).map(r => 'now: ' + read(r)), ...x[3].filter(r => !y[3]!.includes(r)).map(r => 'before: ' + read(r))); } if (d.length) out.changed.push([id, y[0], ...d]); }
    out.newRoles = gone(now.ro, was.ro).map(id => now.ro[id][0]); out.goneRoles = gone(was.ro, now.ro).map(id => was.ro[id][0]);
    out.changedRoles = Object.keys(now.ro).filter(id => was.ro[id] && (was.ro[id][0] !== now.ro[id][0] || was.ro[id][1] !== now.ro[id][1])).map(id => { const a = big(was.ro[id][1]), z = big(now.ro[id][1]); return [now.ro[id][0], was.ro[id][0] !== now.ro[id][0] ? 'was called ' + was.ro[id][0] : '', z & ~a ? 'gained ' + says(z & ~a) : '', a & ~z ? 'lost ' + says(a & ~z) : ''].filter(Boolean).join(' · '); });
    out.newAdmins = now.adm.filter(id => !was.adm.includes(id)).map(n); out.oldAdmins = was.adm.filter(id => !now.adm.includes(id)).map(n);
    out.joined = gone(now.me, was.me).map(id => [id, now.me[id], bots.has(id) ? 'bot' : (ps.find(p => p.discord_id === id && p.ok) ? 'let in' : 'not let in yet')]); out.left = gone(was.me, now.me).map(id => was.me[id]);
    // what people (not our bots) did by hand since then
    const hand: J[] = []; for (const t of Object.keys(KIND)) { const r = await get(`/guilds/${GID}/audit-logs?limit=100&action_type=${t}`), who = Object.fromEntries((r.users as J[]).map(u => [u.id, u.bot ? '' : u.global_name || u.username]));
      for (const e of r.audit_log_entries as J[]) { const at = Number((big(e.id) >> 22n) + 1420070400000n); if (at <= was.at || e.user_id === self.id || !who[e.user_id]) continue; const ch2 = (e.changes || []) as J[];
        hand.push([at, `${n(e.user_id)}: ${KIND[Number(t)]}, ${e.target_id ? n(e.target_id) : ''}${e.options && (e.options.role_name || e.options.id) ? ' for ' + (e.options.role_name || n(e.options.id)) : ''}`, ...ch2.filter(c => /^\$|^name$|^allow$|^deny$/.test(c.key)).map(c => c.key[0] === '$' ? `${c.key === '$add' ? 'got' : 'lost'} ${(c.new_value as J[]).map(x => x.name).join(', ')}` : c.key === 'name' ? `${c.old_value || ''} → ${c.new_value || ''}` : `${c.key === 'allow' ? 'may' : 'may not'}: ${says(big(c.old_value)) || 'nothing'} → ${says(big(c.new_value)) || 'nothing'}`)]); } }
    out.byHand = hand.sort((x, y) => x[0] - y[0]).slice(-80).map(x => [new Date(x[0]).toISOString().slice(0, 16), ...x.slice(1)]);
  }
  if (b.save) { const { error } = await db.from('app_kv').upsert({ k: 'watch376', v: now, updated_at: new Date().toISOString() }); if (error) throw new Error('not saved: ' + error.message); out.saved = true; }
  return out;
}
