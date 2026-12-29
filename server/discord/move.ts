// The Server 376 tidy-up of 29 Dec 2026 (Ellie: "i dont want any info gone. put all the chats ... under an archived english category").
// Every step says what it would do; it only does it with go: true, and every step is safe to run again.
import { big, call, GID } from './lang.ts';
// deno-lint-ignore no-explicit-any
type J = any;

export async function mvOp(b: J, tok: string, _db: J): Promise<J> {
  const a = String(b.a);
  if (a === 'mvlook') { // reads only: every channel that isn't a language copy
    const ch = await call(tok, 'GET', `/guilds/${GID}/channels`), ro = await call(tok, 'GET', `/guilds/${GID}/roles`), th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), g = await call(tok, 'GET', `/guilds/${GID}`);
    if (!ch.ok || !ro.ok || !th.ok) throw new Error(`look: ${ch.status}/${ro.status}/${th.status}`);
    const name = Object.fromEntries((ro.j as J[]).map(r => [r.id, r.name])), bits = (x: unknown) => Array.from({ length: 53 }, (_, i) => i).filter(i => big(x) >> BigInt(i) & 1n).join(',');
    const flags = /^\p{RI}\p{RI}/u, cat = Object.fromEntries((ch.j as J[]).filter(c => c.type === 4).map(c => [c.id, c.name]));
    const list = (ch.j as J[]).filter(c => c.type === 4 ? !flags.test(c.name) : !flags.test(cat[c.parent_id] || '')).sort((x, y) => x.position - y.position);
    return { total: ch.j.length, features: g.ok ? g.j.features : g.status, sys: g.ok ? [g.j.system_channel_id, g.j.rules_channel_id, g.j.afk_channel_id] : 0, roles: (ro.j as J[]).filter(r => !/^\p{RI}/u.test(r.name)).map(r => [r.id, r.name, r.position, bits(r.permissions), r.managed ? 'bot' : '']),
      list: list.map(c => ({ id: c.id, n: c.name, t: c.type, p: c.parent_id || '', pos: c.position, topic: c.topic || '', people: c.permission_overwrites.filter((o: J) => o.type === 1).length, th: (th.j.threads as J[]).filter(t => t.parent_id === c.id).map(t => [t.id, t.name, t.message_count]),
        ow: c.permission_overwrites.filter((o: J) => o.type === 0).map((o: J) => `${o.id === GID ? '@everyone' : name[o.id]}(${o.id.slice(-4)}) +${bits(o.allow)} -${bits(o.deny)}`), tags: (c.available_tags || []).map((x: J) => x.name) })) };
  }
  throw new Error('unknown op');
}
