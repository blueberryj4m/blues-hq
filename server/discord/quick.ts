// Discord gives a bot three seconds to answer a tap, and a server that just woke up can need longer for its first look in the database.
// If the real answer isn't there after `ms`, Discord gets "working on it" first and the answer follows. Forms can't follow later, so their handlers must not wait on the database.
import { call } from './lang.ts';
// deno-lint-ignore no-explicit-any
type J = any;
export async function quick(i: J, run: () => Promise<J>, tok: () => Promise<string>, later: (p: Promise<unknown>) => void, ms = 1500): Promise<J> {
  const sorry = { type: 4, data: { content: 'Something went wrong, please try again in a minute', flags: 64 } };
  const p = run().catch(e => { console.error(e); return sorry; }), first = await Promise.race([p, new Promise<null>(k => setTimeout(() => k(null), ms))]); if (first) return first;
  const own = (i.type === 3 || /^(rep_qm|hq_qm|hq_sm)(:|$)/.test(String(i.data && i.data.custom_id))) && !!(Number(i.message && i.message.flags) & 64); // tapped inside a message only this person sees: that message changes. Otherwise they get a new one
  later((async () => {
    const r = await p, t = await tok(), hook = `/webhooks/${i.application_id}/${i.token}`, quiet = { allowed_mentions: { parse: [] } }; if (r.type === 6 && !own) { await call(t, 'PATCH', hook + '/messages/@original', { content: '✅', ...quiet }); return; } if (r.type === 5 || r.type === 6) return; // its own follow-up is on the way
    const d = r.type === 9 ? { content: '⏳ That took too long, please tap it again', components: [] } : { ...r.data, components: r.data.components || [] }; delete d.flags;
    if (r.type === 7 && !own) { await call(t, 'PATCH', `/channels/${i.channel_id || (i.message && i.message.channel_id)}/messages/${i.message.id}`, { ...quiet, ...d }); await call(t, 'PATCH', hook + '/messages/@original', { content: '✅', ...quiet }); }
    else if (own && (r.type === 4 || r.type === 9)) await call(t, 'POST', hook, { ...quiet, ...d, flags: 64 });
    else await call(t, 'PATCH', hook + '/messages/@original', { ...quiet, ...d });
  })());
  return own ? { type: 6 } : { type: 5, data: { flags: 64 } };
}
// Where a slow answer goes. A post everyone sees is changed by its own id: when "working on it" went out first, @original is that note and the post would keep its buttons.
export const whereTo = (i: J, update: boolean): string => update && i.message && !(Number(i.message.flags) & 64) ? `/channels/${i.channel_id || i.message.channel_id}/messages/${i.message.id}` : `/webhooks/${i.application_id}/${i.token}/messages/@original`;
