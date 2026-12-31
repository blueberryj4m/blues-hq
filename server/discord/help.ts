// Server 376's help channel (Blue, 30 Dec 2026: "can there maybe be a channel where people can ask u permissions questions/ help?"): buttons with the common questions,
// answered by the bot from what it knows about the person who taps, in their language, and "Ask a mod" for the rest. A mod answers from the card in mod-reports and the bot passes it on in a private message.
import { big, call, GID, LANGS, loadState, type State } from './lang.ts';
import { allies, loadHq, md, nextLabel, nickFor, oneLine, people, person } from './hq.ts';
import { HOMES, rightsFor } from './move.ts';
import { LAYOUT, NAMES2, title } from './layout2.ts';
import { HELP_LANGS, ht } from './help-text.ts';
// deno-lint-ignore no-explicit-any
type J = any;
type Help = { ch?: string; msg?: string; open?: boolean; news?: Record<string, string>; asks?: Record<string, number[]> };
const MOD = (1n << 3n) | (1n << 28n), PL = '1553485742695776256', R45 = '1553483948309614773', BABEL = '1345392991413735434', HOUR = 3; // questions per person per hour
const none = { parse: [] }, ICON = ['', '🗳️', '🛡️', '⭐', '👑', '✏️', '🌐', '⚔️', '⏳', '🙋'];
const btn = (custom_id: string, label: string, style = 2, emoji = '') => ({ type: 2, style, custom_id, label: label.slice(0, 80), ...(emoji ? { emoji: { name: emoji } } : {}) });
const row = (...components: J[]) => ({ type: 1, components });
const load = async (db: J): Promise<Help> => { const { data, error } = await db.from('app_kv').select('v').eq('k', 'help376').maybeSingle(); if (error) throw new Error('help: ' + error.message); return (data && data.v) || {}; };
const save = async (db: J, v: Help) => { const { error } = await db.from('app_kv').upsert({ k: 'help376', v, updated_at: new Date().toISOString() }); if (error) throw new Error('help: ' + error.message); };
const lines = (s: unknown, max: number) => String(s || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const quote = (s: string) => '> ' + md(s).replace(/\n+/g, '\n> ');
const askRow = (l: string) => row(btn('help_ask:' + l, ht(l, 9), 2, ICON[9]));

// what somebody gets for a question: how it works, then how it is for them
export async function answerFor(db: J, uid: string, k: number, l: string): Promise<string> {
  const [s, h, ps, al] = await Promise.all([loadState(db), loadHq(db), people(db), allies(db)]), p = ps.find(q => q.discord_id === uid), inn = !!p && p.ok && !!p.tag, tag = inn ? p!.tag : (p && p.ptag) || '', a = al.find(q => q.tag === tag), b = a && ps.find(q => q.discord_id === a.boss), boss = inn && !!a && a.boss === uid, lead = boss || inn && p!.lead;
  const sees: Record<string, boolean> = { vote: boss, lead, plan: inn && !!a && a.kvk }, key = ({ 1: 'vote', 2: 'lead', 7: 'plan' } as Record<number, string>)[k] || '';
  const c = (() => { if (!key) return ''; const en = (s.ids || {})[key], id = l === 'en' ? en : ((s.chans || {})[l] || {})[en], x = LAYOUT.find(q => q.key === key)!; return sees[key] && id ? `<#${id}>` : `**${l === 'en' ? x.icon + title(x.en) : NAMES2[l].names[key]}**`; })(); // a link only to a chat they can open
  const v = { c, r: `<#${h.page}>`, s: `<#${s.home}>`, p: '🛡️ **Pick my R4s**', a: '**➕ Add an R4**', h: '**👑 Hand over your place as leader**', k: '⚔️ **We’re in for KvK**', b: `🛡️ **${nextLabel('en')}**`, t: md(tag) };
  const who = a && !a.blocked ? b ? ht(l, 18, { t: md(a.tag), n: `**${md(b.name)}**` }) : ht(l, 19, { t: md(a.tag) }) : '';
  const own = k === 5 ? inn ? ht(l, 21, { n: md(nickFor(p!.tag, p!.rank, p!.name)) }) : '' : k === 6 ? '' : k === 8 ? b ? who : '' : key && sees[key] ? ht(l, 20, v) : k === 3 && boss ? '' : who;
  return `${ICON[k]} **${ht(l, k)}**\n${ht(l, 9 + k, v)}${own ? '\n\n' + own : ''}`;
}
// a question for the mods: a card in mod-reports. Pings nobody
export async function askMods(tok: string, db: J, desk: string, q: { uid: string; name: string; l: string; text: string }): Promise<string> {
  const h = await load(db), now = Date.now(), asks = Object.fromEntries(Object.entries(h.asks || {}).map(([u, ts]) => [u, ts.filter(t => now - t < 36e5)]).filter(x => x[1].length)) as Record<string, number[]>; if ((asks[q.uid] || []).length >= HOUR) return ht(q.l, 24);
  const m = await call(tok, 'POST', `/channels/${desk}/messages`, { content: `🙋 **Help question** from <@${q.uid}> (${md(q.name)}) · ${LANGS[q.l].flag} ${LANGS[q.l].name}\n${quote(q.text)}`.slice(0, 1900), components: [row(btn(`help_an:${q.uid}:${q.l}`, 'Answer', 1, '💬'), btn('help_ok', 'Done', 2, '✅'))], allowed_mentions: none });
  if (!m.ok) throw new Error('question: ' + m.status); (asks[q.uid] ||= []).push(now); await save(db, { ...(await load(db)), asks }); return ht(q.l, 23);
}

// a mod's answer goes to the person who asked, as a private message, and under their question. With closed messages the question stays open
async function sendAnswer(tok: string, db: J, at: string, was: string, q: { uid: string; l: string; by: string; text: string }): Promise<boolean> {
  const h = await load(db), asked = was.split('\n').filter(x => x.startsWith('> ')).join('\n').slice(0, 400), d = await call(tok, 'POST', '/users/@me/channels', { recipient_id: q.uid });
  const m = d.ok ? await call(tok, 'POST', `/channels/${d.j.id}/messages`, { content: `💬 **${ht(q.l, 25)}** (Server 376)\n${asked}\n\n${q.text}`.slice(0, 2000), components: h.ch ? [row({ type: 2, style: 5, label: '❓ Help', url: `https://discord.com/channels/${GID}/${h.ch}` })] : [], allowed_mentions: none }) : d;
  const line = m.ok ? `💬 ${md(oneLine(q.by, 40))} answered: ${q.text.replace(/\n+/g, ' ').slice(0, 700)}` : `⚠️ I couldn’t send the answer from ${md(oneLine(q.by, 40))}, their private messages are closed. Please answer them in a chat they can see`;
  await call(tok, 'PATCH', at, { content: `${was.slice(0, 1100)}\n${line}`.slice(0, 2000), allowed_mentions: none, ...(m.ok ? { components: [] } : {}) }); return m.ok;
}
export async function helpInteraction(i: J, getTok: () => Promise<string>, db: J, later: (p: Promise<unknown>) => void): Promise<J> {
  const uid = String((i.member && i.member.user && i.member.user.id) || ''), [id, x = '', y = ''] = String((i.data && i.data.custom_id) || '').split(':');
  const reply = (content: string, components: J[] = []) => ({ type: 4, data: { content, flags: 64, components, allowed_mentions: none } });
  if (String(i.guild_id) !== GID || !/^\d{5,25}$/.test(uid)) return reply('Sorry, I don’t know that one');
  const mod = !!(big(i.member.permissions) & MOD), myName = String(i.member.nick || i.member.user.global_name || i.member.user.username), loc = String(i.locale || 'en').slice(0, 2), guess = HELP_LANGS.includes(loc) ? loc : 'en';
  // the language they picked, or the one their Discord is in. Forms have to be there within three seconds, so they only wait a second for it
  const mine = (async () => { const { data } = await db.from('lang_pick').select('lang').eq('gid', GID).eq('discord_id', uid).maybeSingle(); return data && HELP_LANGS.includes(data.lang) ? String(data.lang) : guess; })().catch(() => guess);
  const form = (custom_id: string, title: string, label: string, max: number) => ({ type: 9, data: { custom_id, title: title.slice(0, 45), components: [{ type: 18, label: label.slice(0, 45), component: { type: 4, custom_id: 'q', style: 2, required: true, min_length: 2, max_length: max } }] } });
  const typed = (max: number) => { let t = ''; const walk = (q: J) => { if (Array.isArray(q)) q.forEach(walk); else if (q && typeof q === 'object') { if (q.custom_id === 'q') t = String(q.value || ''); walk(q.components); walk(q.component); } }; walk(i.data.components || []); return lines(t, max); };
  if (id === 'help_ask') { const l = HELP_LANGS.includes(x) ? x : await Promise.race([mine, new Promise<string>(k => setTimeout(() => k(guess), 1100))]); return form('help_am:' + l, ht(l, 9), ht(l, 22), 800); }
  if (id === 'help_an') return mod ? form(`help_sm:${x}:${y}`, 'Answer the question', 'Your answer, sent in a private message', 1500) : reply('Only a mod can answer this one');
  if (id === 'help_ok') return mod ? { type: 7, data: { content: `${String(i.message.content).slice(0, 1800)}\n✅ Done (${md(oneLine(myName, 40))})`, components: [], allowed_mentions: none } } : reply('Only a mod can do this');
  if (id === 'help_my') { const l = await mine, p = await person(db, uid), have: string[] = (i.member.roles || []).map(String), inn = !!(p && p.ok) || have.includes(PL), q = (k: number) => btn(`help_q:${k}:${l}`, ht(l, k), 1, ICON[k]);
    const s = await loadState(db), en = (s.ids || {}).gen, gen = l === 'en' ? en : ((s.chans || {})[l] || {})[en];
    return reply(`❓ **${ht(l, 0)}**\n${ht(l, 26, { g: gen && inn ? `<#${gen}>` : genName(l) })}`, inn ? [row(q(1), q(2), q(3)), row(q(4), q(5), q(6)), row(q(7), askRow(l).components[0])] : [row(q(8), q(5), q(6)), askRow(l)]); }
  if (id === 'help_q') { const k = Number(x), l = HELP_LANGS.includes(y) ? y : await mine; if (!(k >= 1 && k <= 8)) return reply('Sorry, I don’t know that one'); return reply(await answerFor(db, uid, k, l), [askRow(l)]); }
  if (id === 'help_am') { const l = HELP_LANGS.includes(x) ? x : 'en', text = typed(800); if (text.length < 2) return reply(ht(l, 22)); const { data } = await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(); return reply(await askMods(await getTok(), db, String(data.v.ch.desk), { uid, name: myName, l, text })); }
  if (id === 'help_sm') { if (!mod) return reply('Only a mod can answer this one'); const text = typed(1500), was = String(i.message && i.message.content || ''), l = HELP_LANGS.includes(y) ? y : 'en'; if (text.length < 2) return reply('The answer was empty, nothing was sent');
    const own = async () => { await sendAnswer(await getTok(), db, `/channels/${i.channel_id || i.message.channel_id}/messages/${i.message.id}`, was, { uid: x, l, by: myName, text }); };
    later(own().catch(e => console.error(e))); return { type: 6 }; }
  return reply('Sorry, I don’t know that one');
}

// general by name, not as a link: everybody reads this page, but each language only opens its own general
const GEN = LAYOUT.find(q => q.key === 'gen')!, genName = (l: string) => `**${l === 'en' ? GEN.icon + title(GEN.en) : NAMES2[l].names.gen}**`;
const PAGE = () => ({ content: `❓ **Help**\n${ht('en', 0)}\n${ht('en', 26, { g: genName('en') })}`, embeds: [{ description: HELP_LANGS.filter(l => l !== 'en').map(l => `${LANGS[l].flag} ${ht(l, 0)} 🌐\n${ht(l, 26, { g: genName(l) })}`).join('\n\n') }], allowed_mentions: none,
  components: [row(...[1, 2, 3].map(k => btn(`help_q:${k}`, ht('en', k), 1, ICON[k]))), row(...[4, 5, 6].map(k => btn(`help_q:${k}`, ht('en', k), 1, ICON[k]))), row(btn('help_q:7', ht('en', 7), 1, ICON[7]), btn('help_my', 'My language · Язык · Sprache · Langue · Idioma', 3, '🌐'), btn('help_ask', ht('en', 9), 2, ICON[9]))] });
export async function helpOp(b: J, tok: string, db: J): Promise<J> {
  const h = await load(db), ok = (q: { ok: boolean; status: number; j: J }, what: string) => { if (!q.ok) throw new Error(`${what}: ${q.status} ${JSON.stringify(q.j).slice(0, 300)}`); return q.j; };
  if (b.a === 'helpstate') return { help: { ...h, asks: Object.keys(h.asks || {}).length } };
  if (b.a === 'helptry') return { text: await answerFor(db, String(b.uid), Number(b.k), String(b.l || 'en')) }; // reads only: what this person would get
  if (b.a === 'helpask') { const { data } = await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(); return { said: await askMods(tok, db, String(data.v.ch.desk), { uid: String(b.uid), name: '376 Helper', l: String(b.l || 'en'), text: String(b.text) }) }; } // a try of the mods' card
  if (b.a === 'helpdrop') { const { data } = await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(), at = `/channels/${data.v.ch.desk}/messages/${b.id}`, m = ok(await call(tok, 'GET', at), 'card'), me = ok(await call(tok, 'GET', '/users/@me'), 'me'); if (m.author.id !== me.id || !String(m.content).startsWith('🙋 **Help question**')) return { err: 'not one of ours' }; return { text: m.content, gone: b.go ? (await call(tok, 'DELETE', at)).status : 'would go' }; } // takes a try away again
  if (b.a === 'helpans') { // Blue's answer to one question card in the mods' chat: { id, text, go }. Only a card that's still open
    const { data } = await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(), at = `/channels/${data.v.ch.desk}/messages/${b.id}`, m = ok(await call(tok, 'GET', at), 'card'), an = (m.components || []).flatMap((q: J) => q.components || []).map((q: J) => String(q.custom_id || '')).find((q: string) => q.startsWith('help_an:')); if (!an) return { err: 'no open question', content: String(m.content).slice(0, 300) };
    const [, uid, l] = an.split(':'); if (!b.go) return { uid, l, content: m.content }; return { sent: await sendAnswer(tok, db, at, String(m.content), { uid, l: HELP_LANGS.includes(l) ? l : 'en', by: 'BlueberryJam', text: String(b.text).slice(0, 1500) }) }; }
  if (b.a === 'helpmake') { // the channel and its page. Only mods see it until b.open. Safe to run again, and it brings the page up to date
    const s = await loadState(db), ch = ok(await call(tok, 'GET', `/guilds/${GID}/channels`), 'channels') as J[], ro = ok(await call(tok, 'GET', `/guilds/${GID}/roles`), 'roles') as J[], me = ok(await call(tok, 'GET', '/users/@me'), 'me'), self = ro.find(q => q.tags && q.tags.bot_id === String(me.id)).id as string, out: string[] = [], n: Help = { ...h }, open = !!(b.open || h.open);
    const body = { name: '❓' + title('help'), topic: 'Only for help with this Discord. Questions about the game go in general', permission_overwrites: rightsFor(open ? 'PR' : '', '', { P: PL, R: R45, ...(s.groups || {}) }, [], self, BABEL).filter(q => q.id !== BABEL) }, was = ch.find(q => q.id === n.ch);
    if (!was) { out.push('new ' + body.name); if (b.go) { n.ch = String(ok(await call(tok, 'POST', `/guilds/${GID}/channels`, { ...body, type: 0, parent_id: HOMES.server }, 'Help channel'), 'channel').id); await save(db, { ...(await load(db)), ch: n.ch }); } }
    else if (b.open && !h.open) { out.push('open'); if (b.go) ok(await call(tok, 'PATCH', `/channels/${n.ch}`, body, 'Help channel'), 'open'); }
    else if (was.topic !== body.topic) { out.push('topic'); if (b.go) ok(await call(tok, 'PATCH', `/channels/${n.ch}`, { topic: body.topic }, 'Help channel'), 'topic'); }
    { const ask = (s.ids || {}).nap, kids = ch.filter(q => q.parent_id === HOMES.server).sort((p, q) => p.position - q.position || (big(p.id) < big(q.id) ? -1 : 1)).map(q => String(q.id)), rest = kids.filter(q => q !== n.ch), k = rest.indexOf(ask) + 1, want = [...rest.slice(0, k), n.ch!, ...rest.slice(k)]; // right under nap
      if (k && n.ch && want.join() !== kids.join()) { out.push('order'); if (b.go) ok(await call(tok, 'PATCH', `/guilds/${GID}/channels`, want.map((id, position) => ({ id, position }))), 'order'); } }
    if (n.ch && b.go) { if (h.msg) out.push('page ' + (await call(tok, 'PATCH', `/channels/${n.ch}/messages/${h.msg}`, PAGE())).status); else { const m = ok(await call(tok, 'POST', `/channels/${n.ch}/messages`, PAGE()), 'page'); n.msg = String(m.id); await call(tok, 'PUT', `/channels/${n.ch}/pins/${m.id}`); out.push('page'); } }
    if (b.go) { const now = await load(db); await save(db, { ...now, ch: n.ch, msg: n.msg, open }); } return { out, help: { ch: n.ch, msg: n.msg, open }, long: [PAGE().content.length, PAGE().embeds[0].description.length] };
  }
  if (b.a === 'helpnews') { // a line in announcements in every language, once. Pings nobody
    const s = await loadState(db), news = { ...(h.news || {}) }, ls = ['en', ...(s.langs || [])].filter(l => HELP_LANGS.includes(l)), todo = ls.filter(l => !news[l]), at = (l: string) => { const en = (s.ids || {}).ann; return l === 'en' ? en : ((s.chans || {})[l] || {})[en]; }, gen = (l: string) => { const en = (s.ids || {}).gen; return l === 'en' ? en : ((s.chans || {})[l] || {})[en]; }, text = (l: string) => `❓ <#${h.ch}>\n${ht(l, 0)}\n${ht(l, 26, { g: `<#${gen(l)}>` })}`;
    if (b.edit) { const out: J[] = []; for (const l of ls) if (news[l]) out.push([l, b.go ? (await call(tok, 'PATCH', `/channels/${at(l)}/messages/${news[l]}`, { content: text(l), allowed_mentions: none })).status : text(l)]); return { out }; } // brings the lines up to date, pings nobody
    if (!b.go || !h.open) return { todo, open: !!h.open, sample: text('en') };
    let fail = ''; for (const l of todo) { const m = await call(tok, 'POST', `/channels/${at(l)}/messages`, { content: text(l), allowed_mentions: none, flags: 4096 }); if (!m.ok) fail ||= `${l}: ${m.status}`; else { news[l] = String(m.j.id); await save(db, { ...(await load(db)), news }); } } return { sent: todo.length, fail };
  }
  throw new Error('unknown op');
}
