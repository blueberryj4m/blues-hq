// Server 376's report bot. Blue, 29 Dec 2026: "when there is a plunder report ... a bot that answers questions ... posts them to this chat, and sends a dm to the r5 and r4s of that alliance,
// and prompts them to respond in the chat? ... a log of all the plunders ... a weekly wrap up in another channel", "i also want them to have to upload a pic of the plunder",
// "a seperate page and button for general reports, bad behaviour etc." and a blacklist "where u can select who is blacklisted, and then have it update that post if the player changes their name".
// People: interactions whose custom_id starts with "rep_". Upkeep: ops starting with "rep". Does nothing until app_kv 'rep376' has on: true.
// How a plunder report travels: card with the picture in the bot's own thread under mod-reports → the bot forwards it into the thread for its kind (Blue, 29 Dec: "i just want one thread for caravan plunders, one for covert ops plunders, one for sanc hits")
// → BabelBot copies it into the same thread in every language and carries the answers across → the bot posts the status under each copy and keeps it up to date (there was a plunder-log for that; Blue, 29 Dec: gone). General reports go the same way into a thread per player ("there, each player can have their own thread", "make a report and reports log - add the general reports in there"); who sent one only the mods see, in mod-reports.
import { big, call, DAPI, GID, LANGS, loadState, P, saveState, type State } from './lang.ts';
import { type Ally, allies, allyMenus, findAlly, findBox, findRow, findRows, leadsOf, loadHq, md, note, oneLine, parseNick, people, type Person, person, say, tagKey, typedIn } from './hq.ts';
import { HOMES, rightsFor } from './move.ts';
import { LAYOUT, small, title } from './layout2.ts';
import { REP_LANGS, rt } from './rep-text.ts';
import { blackNotice, bn } from './black-text.ts';
import { repMove } from './black-move.ts';
import { whereTo } from './quick.ts';
// deno-lint-ignore no-explicit-any
type J = any;
type Rep = { on?: boolean; kt?: Record<string, Record<string, string>>; ch?: Record<string, string>; tags?: Record<string, string>; msgs?: Record<string, string>; black?: Record<string, string[]>; bt?: Record<string, Record<string, BlackPost>>; bwait?: boolean; bbusy?: string; news?: Record<string, string>; ply?: boolean; plyPosts?: Record<string, string> }; // ply: general reports have their own channel now
type BlackPost = { m: string; h?: string; t?: boolean }; // a blacklisted player's post in one language: its id (the thread under it has the same one), what it says, thread made
export type Case = { id: number; kind: string; by_id: string; by_name: string; by_tag: string; lang: string; hit: string; who: string; who_tag: string; who_uid: string | null; note: string; pics: number; at: string; card: string | null; thread: string | null;
  thr: Record<string, { t: string; m?: string; c?: string; u?: string[]; last?: string }>; dm: Record<string, string>; told: string | null; answered: string | null; answered_by: string | null; sorted: string | null; sorted_by: string | null; late: string | null };
const MOD = (1n << 3n) | (1n << 28n), PL = '1553485742695776256', R45 = '1553483948309614773', MUTED = '1553493093872042107', BABEL = '1345392991413735434';
const KIND: Record<string, [string, number]> = { sanc: ['🔥', 2], cara: ['🐫', 3], cov: ['🕵️', 4] };
const SIZE = 10 * 1024 * 1024, HOUR = 5; // a bot can't send bigger files; reports per person per hour
const none = { parse: [] };
const must = <X>(r: { data: X; error: J }, what: string): X => { if (r.error) throw new Error(what + ': ' + r.error.message); return r.data; };
const loadRep = async (db: J): Promise<Rep> => { const d = must<J>(await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(), 'rep'); return (d && d.v) || {}; };
const saveRep = async (db: J, r: Rep) => must(await db.from('app_kv').upsert({ k: 'rep376', v: r, updated_at: new Date().toISOString() }), 'rep not saved');
const setC = async (db: J, id: number, x: J) => must(await db.from('rep_case').update(x).eq('id', id), 'report not saved');
const genKey = (r: Rep) => r.ply ? 'ply' : 'rep'; // where the players' threads are
const langs = (s: State) => ['en', ...(s.langs || [])].filter(l => REP_LANGS.includes(l));
const chanIn = (s: State, l: string, key: string) => l === 'en' ? (s.ids || {})[key] : ((s.chans || {})[l] || {})[(s.ids || {})[key]];
const linkTo = (ch: string) => `https://discord.com/channels/${GID}/${ch}`;
const btn = (custom_id: string, label: string, style = 2, emoji = '') => ({ type: 2, style, custom_id, label: label.slice(0, 80), ...(emoji ? { emoji: { name: emoji } } : {}) });
const row = (...components: J[]) => ({ type: 1, components });
const tagged = (name: string, tag: string) => `**${md(name)}**${tag ? ` [${md(tag)}]` : ''}`;

// ---------- pictures: Discord's link to an upload stops working after a while, so the bot sends the file again ----------
type Pic = { name: string; type: string; data: Blob };
export async function fetchPics(list: J[]): Promise<Pic[] | null> {
  const out: Pic[] = [];
  for (const [n, a] of list.entries()) {
    if (Number(a.size) > SIZE || !/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(String(a.url))) return null;
    const r = await fetch(a.url); if (!r.ok) throw new Error('picture ' + r.status);
    out.push({ name: `${n + 1}-${String(a.filename || 'picture').replace(/[^\w.-]/g, '_').slice(-60)}`, type: String(a.content_type || 'application/octet-stream'), data: await r.blob() });
  }
  return out;
}
// thread = the name of a new post in forum ch, with this as its first message
export async function send(tok: string, ch: string, body: J, pics: Pic[], thread = ''): Promise<{ ok: boolean; status: number; j: J }> {
  const path = `/channels/${ch}/${thread ? 'threads' : 'messages'}`, wrap = (m: J) => thread ? { name: thread.slice(0, 100), message: m } : m;
  if (!pics.length) return await call(tok, 'POST', path, wrap(body));
  for (let t = 0; ; t++) {
    const f = new FormData(); f.set('payload_json', JSON.stringify(wrap({ ...body, attachments: pics.map((p, id) => ({ id, filename: p.name })) }))); pics.forEach((p, n) => f.set(`files[${n}]`, new Blob([p.data], { type: p.type }), p.name));
    const r = await fetch(DAPI + path, { method: 'POST', headers: { authorization: 'Bot ' + tok }, body: f }), j = await r.json().catch(() => null);
    if ((r.status === 429 || r.status >= 500) && t < 4) { await new Promise(k => setTimeout(k, Math.min(20e3, ((j && j.retry_after) || t + 1) * 1000 + 100))); continue; }
    return { ok: r.ok, status: r.status, j };
  }
}

// ---------- what a report looks like ----------
export function lines(c: Case, l: string): string { // who did it and who was hit, without a sentence, so names and tags stay as they are in every language
  return `${KIND[c.kind][0]} **${rt(l, KIND[c.kind][1])}** · #${c.id}\n${rt(l, 8)} ${tagged(c.who, c.who_tag)}\n${rt(l, 7)} ${tagged(c.hit, c.by_tag)}`;
}
export const cardText = (c: Case, again = 0): string => [lines(c, 'en'), `Reported by <@${c.by_id}>`, ...(c.note ? ['> ' + md(c.note).replace(/\n+/g, '\n> ')] : []), ...(again > 1 ? [`-# Report number ${again} about this player in 30 days`] : [])].join('\n').slice(0, 1990);
// the bot's post under a report, one in every language: how it stands, who has to answer, and the Sorted button
export function statusMsg(c: Case, l: string, o: { copy: boolean; users?: string[]; nobody?: boolean }): J {
  const t = md(c.who_tag), wait = !c.sorted && !c.answered, users = o.users || [];
  const st = c.sorted ? `✅ **${rt(l, 19)}** (${md(c.sorted_by || '')})` : `${c.answered ? '💬' : o.nobody ? '⚪' : c.late ? '⏰' : '🟡'} **${c.answered ? rt(l, 35, { t, n: md(c.answered_by || '') }) : rt(l, o.nobody ? 37 : c.late ? 36 : 38, { t })}**`;
  return { content: [...(o.copy ? [] : [lines(c, l)]), st, ...(wait && users.length ? [`${users.map(q => `<@${q}>`).join(' ')} ${rt(l, 16)}`] : []), `-# #${c.id}${c.sorted ? '' : ' · ' + rt(l, 29)}`].join('\n').slice(0, 1990), components: c.sorted ? [] : [row(btn(`rep_ok:${c.id}`, rt(l, 19), 3, '✅'))] };
}
export const leadersOf = (ps: Person[], al: Ally[], tag: string): Person[] => {
  const a = al.find(x => tagKey(x.tag) === tagKey(tag)); if (!a) return [];
  const boss = ps.filter(p => p.discord_id === a.boss && p.ok), top = [...boss, ...leadsOf(ps, a)];
  return top.length ? top : ps.filter(p => p.ok && p.tag === a.tag && p.rank !== 'M').slice(0, 5);
};
const refresh = async (tok: string, c: Case) => // the status in every language. Editing never pings again
  await Promise.all(Object.entries(c.thr).filter(q => q[1].m).map(([l, x]) => call(tok, 'PATCH', `/channels/${x.t}/messages/${x.m}`, { ...statusMsg(c, l, { copy: !!x.c, users: x.u }), allowed_mentions: none })));

// ---------- a new report ----------
async function submit(tok: string, db: J, r: Rep, x: { kind: string; uid: string; name: string; l: string; tag: string; hit: string; who: string; whoTag: string; note: string; files: J[]; id?: number }): Promise<string> {
  const kt = (r.kt || {})[x.kind] || {}, since = new Date(Date.now() - 36e5).toISOString(); if (!kt.en) throw new Error('no thread for ' + x.kind);
  const recent = must<J[]>(await db.from('rep_case').select('id').eq('gid', GID).eq('by_id', x.uid).gte('at', since).limit(50), 'reports'); if (recent.length >= HOUR) return rt(x.l, 15);
  const pics = await fetchPics(x.files); if (!pics || !pics.length) return rt(x.l, 14);
  const al = await allies(db), known = (t: string) => (al.find(a => tagKey(a.tag) === tagKey(t)) || { tag: oneLine(t, 8) }).tag, whoTag = known(x.whoTag), city = must<J[]>(await db.from('rep_city').select('uid').eq('gid', GID).eq('k', tagKey(x.who)).limit(2), 'players');
  const c = must<Case>(await db.from('rep_case').insert({ ...(x.id ? { id: x.id } : {}), gid: GID, kind: x.kind, by_id: x.uid, by_name: x.name, by_tag: known(x.tag), lang: x.l, hit: x.hit, who: x.who, who_tag: whoTag, who_uid: city.length === 1 ? city[0].uid : null, note: x.note, pics: pics.length }).select('*').single(), 'report');
  const month = must<Case[]>(await db.from('rep_case').select('*').eq('gid', GID).gte('at', new Date(Date.now() - 30 * 864e5).toISOString()).limit(2000), 'reports'), again = month.filter(y => sameWho(y, c)).length;
  const card = await send(tok, r.ch!.box, { content: cardText(c, again), allowed_mentions: none }, pics); if (!card.ok) throw new Error(`card: ${card.status} ${JSON.stringify(card.j).slice(0, 200)}`);
  await setC(db, c.id, { card: String(card.j.id) });
  const f = await call(tok, 'POST', `/channels/${kt.en}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: r.ch!.box, message_id: String(card.j.id) } }); if (!f.ok) throw new Error(`forward: ${f.status} ${JSON.stringify(f.j).slice(0, 200)}`);
  await setC(db, c.id, { thread: `${kt.en}/${f.j.id}` }); // 'thread/message', ready for a link
  return rt(x.l, leadersOf(await people(db), al, whoTag).length ? 12 : 13, { n: c.id, t: md(whoTag), c: `<#${kt[x.l] || kt.en}>` });
}
const sameWho = (a: Case, b: Case) => a.who_uid && b.who_uid ? a.who_uid === b.who_uid : tagKey(a.who) === tagKey(b.who) && (!!tagKey(a.who) || a.who === b.who);

// ---------- every minute: tell the other side, and notice when they answer ----------
const born = (id: string) => Number((big(id) >> 22n) + 1420070400000n);
export async function due(tok: string, db: J, force = false): Promise<J> {
  const r = await loadRep(db); if (!r.on && !force) return { off: true };
  const open = must<Case[]>(await db.from('rep_case').select('*').eq('gid', GID).is('answered', null).is('sorted', null).gte('at', new Date(Date.now() - 21 * 864e5).toISOString()).order('id').limit(200), 'reports').filter(c => c.thread);
  if (!open.length) return { due: 0 };
  const s = await loadState(db), th = await call(tok, 'GET', `/guilds/${GID}/threads/active`); if (!th.ok) throw new Error('threads: ' + th.status);
  const act = th.j.threads as J[], ps = await people(db), al = await allies(db), picks = Object.fromEntries((must<J[]>(await db.from('lang_pick').select('discord_id, lang').eq('gid', GID).limit(5000), 'languages')).map(p => [p.discord_id, p.lang])), lang = (id: string) => LANGS[picks[id]] ? picks[id] : 'en';
  let told = 0, answers = 0, waits = 0, work = 0; // one run can't do more than about 100 calls that change something
  const got: Record<string, J[]> = {}, after = async (t: string, x: string): Promise<J[]> => { const k = t + '/' + x; if (!got[k]) { const m = await call(tok, 'GET', `/channels/${t}/messages?after=${x}&limit=100`); if (!m.ok) return []; got[k] = m.j as J[]; } return got[k]; };
  // BabelBot's copy of a report: the message with its number in that language's thread
  const find = async (c: Case, l: string): Promise<{ t: string; c: string } | null> => { const [t, m] = c.thread!.split('/'), at = ((r.kt || {})[c.kind] || {})[l]; if (l === 'en') return { t, c: m }; if (!at) return null;
    const y = (await after(at, m)).find(q => q.webhook_id && new RegExp(`[#＃]\\s?${c.id}(?!\\d)`).test([q.content, ...(q.embeds || []).map((e: J) => e.description)].join(' '))); return y ? { t: at, c: String(y.id) } : null; };
  for (const c of open.filter(x => !x.told && x.thread!.includes('/')).slice(0, 5)) { if (work > 40) break;
    const age = Date.now() - Date.parse(c.at); if (age < 25e3) { waits++; continue; }
    const top = leadersOf(ps, al, c.who_tag), need = [...new Set(['en', c.lang, ...top.map(p => lang(p.discord_id))])], all = langs(s), at: Record<string, { t: string; c: string } | null> = {}; await Promise.all(all.map(async l => { at[l] = await find(c, l); }));
    if (need.some(l => !at[l]) && age < 8 * 6e4 || all.some(l => !at[l]) && age < 2 * 6e4) { waits++; continue; } // BabelBot is still at it
    c.told = new Date().toISOString(); await setC(db, c.id, { told: c.told }); // saved before anything is sent: nobody gets it twice
    const first = c.thread!.split('/')[1];
    const nobody = !ps.some(p => p.ok && tagKey(p.tag) === tagKey(c.who_tag));
    await Promise.all(all.map(async l => { const kt = ((r.kt || {})[c.kind] || {})[l], users = top.filter(p => lang(p.discord_id) === l).map(p => p.discord_id), to = at[l] ? at[l]!.t : kt || chanIn(s, l, 'rep'); if (!to) return;
      const m = await call(tok, 'POST', `/channels/${to}/messages`, { ...statusMsg(c, l, { copy: !!at[l], users, nobody }), allowed_mentions: { parse: [], users, replied_user: false }, ...(at[l] ? { message_reference: { message_id: at[l]!.c, fail_if_not_exists: false } } : {}) });
      c.thr[l] = m.ok ? { t: to, m: String(m.j.id), ...(at[l] ? { c: at[l]!.c } : {}), ...(users.length ? { u: users } : {}), last: String(m.j.id) } : { t: to, last: first }; }));
    for (const p of top) {
      const l = lang(p.discord_id), d = await call(tok, 'POST', '/users/@me/channels', { recipient_id: p.discord_id });
      const m = d.ok ? await call(tok, 'POST', `/channels/${d.j.id}/messages`, { content: `**376 Helper** · Server 376\n${rt(l, 17)}\n\n${lines(c, l)}\n\n${rt(l, 16)}`, components: [row({ type: 2, style: 5, label: rt(l, 18), url: linkTo(at[l] ? `${at[l]!.t}/${at[l]!.c}` : c.thr[l] ? `${c.thr[l].t}/${c.thr[l].m}` : c.thread!) })], allowed_mentions: none }) : d;
      c.dm[p.discord_id] = m.ok ? 'ok' : 'no';
    }
    await setC(db, c.id, { thr: c.thr, dm: c.dm }); told++; work += all.length + 2 * top.length;
    // BabelBot's "couldn't translate" notes under our own post say nothing useful
const [en] = c.thread!.split('/'), q = await call(tok, 'GET', `/channels/${en}/messages?after=${first}&limit=20`); if (q.ok) for (const m of q.j as J[]) if (String(m.author.id) === BABEL && !m.content && (m.embeds || []).some((e: J) => /failed/i.test(String(e.title || '')))) await call(tok, 'DELETE', `/channels/${en}/messages/${m.id}`);
  }
  const tell = open.filter(x => x.told);
  for (const c of tell) { if (work > 70) break; // the rest a minute later
    const theirs = ps.filter(p => p.ok && tagKey(p.tag) === tagKey(c.who_tag)); if (!theirs.length) continue; let by = '', moved = false;
    for (const l in c.thr) { const x = c.thr[l], t = act.find(y => y.id === x.t); if (!t || !t.last_message_id || big(t.last_message_id) <= big(x.last || '0')) continue;
      const ms = await after(x.t, x.last || '0'); x.last = String(t.last_message_id); moved = true;
      // many reports share a thread: a reply counts for the report it answers, anything else for the newest open one about that alliance
      const ours = (y: J) => { const ref = String((y.message_reference || {}).message_id || ''), to = ref && tell.find(q => q.thr[l] && q.thr[l].t === x.t && (q.thr[l].m === ref || q.thr[l].c === ref)); if (to) return to.id === c.id;
        return !tell.some(q => q.id > c.id && q.kind === c.kind && tagKey(q.who_tag) === tagKey(c.who_tag) && born(String(y.id)) > Date.parse(q.told!)); };
      const hit = ms.find(y => !y.webhook_id && theirs.some(p => p.discord_id === String(y.author.id)) && ours(y)); if (hit) by ||= theirs.find(p => p.discord_id === String(hit.author.id))!.name; }
    if (by) { c.answered = new Date().toISOString(); c.answered_by = by; answers++; await setC(db, c.id, { answered: c.answered, answered_by: by, thr: c.thr }); await refresh(tok, c); work += Object.keys(c.thr).length; }
    else { if (moved) await setC(db, c.id, { thr: c.thr });
      if (!c.late && Date.now() - Date.parse(c.told!) > 72e5) { c.late = new Date().toISOString(); await setC(db, c.id, { late: c.late }); await refresh(tok, c); work += Object.keys(c.thr).length; } } // 376's own rules give leaders two hours to answer
  }
  return { due: open.length, told, waits, answers };
}

// ---------- the weekly wrap-up ----------
export type Week = { n: number; again: [string, string, number][]; al: [string, number, string[]][]; wait: [string, [number, string][]][]; from: string; to: string };
export function wrap(all: Case[], now = Date.now()): Week { // the server's week ends Monday 02:00 UTC
  const end = now - (now - Date.UTC(2026, 11, 28, 2)) % (7 * 864e5), from = end - 7 * 864e5, month = all.filter(c => Date.parse(c.at) > end - 30 * 864e5 && Date.parse(c.at) < end), week = month.filter(c => Date.parse(c.at) >= from);
  const ppl: Case[][] = []; for (const c of [...month].sort((x, y) => y.id - x.id)) { const g = ppl.find(q => sameWho(q[0], c)); if (g) g.push(c); else ppl.push([c]); }
  const tags = [...new Set(week.map(c => c.who_tag))].map(t => { const w = week.filter(c => c.who_tag === t); return [t, w.length, [...new Set(w.map(c => c.who))]] as [string, number, string[]]; }).sort((x, y) => y[1] - x[1]);
  const open = month.filter(c => c.told && !c.answered && !c.sorted), wt = [...new Set(open.map(c => c.who_tag))].map(t => [t, open.filter(c => c.who_tag === t).map(c => [c.id, c.thread || ''] as [number, string])] as [string, [number, string][]]).sort((x, y) => y[1].length - x[1].length);
  return { n: week.length, again: ppl.filter(q => q.length > 1).map(q => [q[0].who, q[0].who_tag, q.length] as [string, string, number]).sort((x, y) => y[2] - x[2]), al: tags, wait: wt, from: new Date(from).toISOString(), to: new Date(end).toISOString() };
}
export function weekText(w: Week, l: string): string {
  const t = (d: string, off = 0) => new Intl.DateTimeFormat(l === 'pt' ? 'pt-BR' : l, { day: 'numeric', month: 'short', timeZone: 'Etc/GMT+2' }).format(Date.parse(d) - off), out = [`📊 **${rt(l, 30)}** · ${t(w.from)} – ${t(w.to, 36e5)}`, w.n ? `**${w.n}** 🚨` : rt(l, 34)];
  const part = (n: number, icon: string, xs: string[]) => { if (xs.length) out.push('', `${icon} **${rt(l, n)}**`, ...xs.slice(0, 15).map(x => '• ' + x), ...(xs.length > 15 ? [`-# +${xs.length - 15}`] : [])); };
  part(31, '🔁', w.again.map(([n, tag, k]) => `${tagged(n, tag)} · ${k}`)); part(32, '🛡️', w.al.map(([tag, k, ps]) => `**${md(tag)}** · ${k} · ${ps.slice(0, 6).map(md).join(', ')}`)); part(33, '🟡', w.wait.map(([tag, xs]) => `**${md(tag)}** · ${xs.slice(0, 8).map(([n, th]) => l === 'en' && th ? `[#${n}](${linkTo(th)})` : '#' + n).join(', ')}`));
  let s = ''; for (const x of out) { if ((s + '\n' + x).length > 1950) break; s += (s ? '\n' : '') + x; } return s;
}

// ---------- blacklist ----------
export type Black = { id: number; uid: string | null; name: string; tag: string; why: string; why_tr?: Record<string, string>; old: string[]; draft: boolean; at: string; off_at: string | null };
const listed = async (db: J): Promise<Black[]> => (must<Black[]>(await db.from('rep_black').select('*').eq('gid', GID).eq('draft', false).is('off_at', null).order('id').limit(500), 'blacklist'));
// one post per player with a thread under it for the updates. `why_tr` holds the reason in the other languages; a reason a mod typed stays as they typed it
const dayOf = (at: string | null) => Number.isFinite(Date.parse(at || '')) ? `<t:${Math.floor(Date.parse(at!) / 1000)}:D>` : '?';
export const blackCard = (b: Black, l: string): string => { const why = (b.why_tr || {})[l] || b.why;
  return (b.off_at ? [`✅ ~~${tagged(b.name, b.tag)}~~`, bn(l, 5, { d: dayOf(b.off_at) })] : [`⛔ ${tagged(b.name, b.tag)}`, ...(b.old.length ? [`${rt(l, 28)} ${b.old.slice(-5).map(md).join(', ')}`] : []), ...(why ? [md(why)] : []), bn(l, 0, { d: dayOf(b.at) })]).join('\n').slice(0, 1990); };
const blackName = (b: Black) => `${b.off_at ? '✅' : '⛔'} ${b.name}`.slice(0, 100);
const hash = (t: string) => { let h = 5381; for (let n = 0; n < t.length; n++) h = (h * 33 ^ t.charCodeAt(n)) >>> 0; return h.toString(36); };
// says something in a player's thread, in every language: text(language)
async function blackSay(tok: string, db: J, b: Black, text: (l: string) => string): Promise<J> { const bt = ((await loadRep(db)).bt || {})[b.id] || {}; let said = 0; const fail: string[] = [];
  for (const l in bt) { const t = text(l); if (!bt[l].t || !t) continue; const send = () => call(tok, 'POST', `/channels/${bt[l].m}/messages`, { content: t.slice(0, 1990), allowed_mentions: none, flags: 4096 }); let q = await send();
    if (!q.ok && q.status !== 404) { await call(tok, 'PATCH', `/channels/${bt[l].m}`, { archived: false }); q = await send(); } if (q.ok) said++; else fail.push(`${l}: ${q.status}`); }
  return { said, fail }; }
// the bot's own blacklist in every language: the notice, then a post with a thread per player. Only sends what changed; what doesn't fit in one run goes on with the next minute's
export async function blackPage(tok: string, db: J, o: { langs?: string[]; ids?: number[]; force?: boolean } = {}): Promise<J> {
  const s = await loadState(db), xs = must<Black[]>(await db.from('rep_black').select('*').eq('gid', GID).eq('draft', false).order('id').limit(500), 'blacklist'); let r = await loadRep(db);
  if (r.bbusy && Date.now() - Date.parse(r.bbusy) < 15e4) { r.bwait = true; await saveRep(db, r); return { busy: true }; }
  if (!xs.some(b => !b.off_at) && !r.black && !r.bt) return { empty: true };
  const keep = async (f: (n: Rep) => void) => { r = await loadRep(db); f(r); await saveRep(db, r); }, end = Date.now() + 1e5, fail: string[] = []; let posts = 0, threads = 0, full = false;
  await keep(n => { n.bbusy = new Date().toISOString(); n.bwait = false; });
  try { for (const l of langs(s)) { const ch = chanIn(s, l, 'black'); if (!ch || o.langs && !o.langs.includes(l)) continue;
    const put = async (id: string | undefined, content: string): Promise<string> => { let q = id ? await call(tok, 'PATCH', `/channels/${ch}/messages/${id}`, { content, allowed_mentions: none }) : null; if (!q || q.status === 404) q = await call(tok, 'POST', `/channels/${ch}/messages`, { content, allowed_mentions: none, flags: 4096 }); if (q.ok) { posts++; return String(q.j.id || id); } fail.push(`${l}: ${q.status}`); return ''; };
    if (!(r.black || {})[l] || o.force) { const id = await put(((r.black || {})[l] || [])[0], blackNotice(l)); if (id) await keep(n => { (n.black ||= {})[l] = [id, ...(n.black![l] || []).slice(1)]; }); }
    for (const b of xs) { if (o.ids && !o.ids.includes(Number(b.id))) continue; if (Date.now() > end) { full = true; break; }
      let p: BlackPost | undefined = { ...(((r.bt || {})[b.id] || {})[l]) } as BlackPost; const had = !!p.m, spare = had ? '' : ((r.black || {})[l] || [])[1]; if (!had && b.off_at) continue; // spare = the old list with all the names: it turns into the first player's post
      const text = blackCard(b, l), h = hash(text + blackName(b)); if (p.h !== h || o.force) { const id = await put(p.m || spare, text); if (!id) continue; if (had && p.t && id === p.m) { const q = await call(tok, 'PATCH', `/channels/${id}`, { name: blackName(b), archived: false }); if (!q.ok) fail.push(`${l} name: ${q.status}`); } p = { m: id, h, ...(id === p.m && p.t ? { t: true } : {}) };
        await keep(n => { ((n.bt ||= {})[b.id] ||= {})[l] = p!; if (spare && n.black && n.black[l]) n.black[l] = [n.black[l][0], ...n.black[l].slice(2)]; }); }
      if (!p.t) { const q = await call(tok, 'POST', `/channels/${ch}/messages/${p.m}/threads`, { name: blackName(b), auto_archive_duration: 10080 }); if (q.ok || q.j && q.j.code === 160004) { threads++; await call(tok, 'POST', `/channels/${p.m}/messages`, { content: `-# ${bn(l, 1)}`, allowed_mentions: none, flags: 4096 }); p = { ...p, t: true }; await keep(n => { n.bt![b.id][l] = p!; }); } else { fail.push(`${l} thread: ${q.status}`); full = true; } }
    } if (full) break; } }
  finally { await keep(n => { delete n.bbusy; if (full) n.bwait = true; }); }
  return { posts, threads, ...(full ? { more: true } : {}), fail: fail.length ? fail : 0 };
}
// names from the tracker: rows = [uid, name, tag, might, sanctuary]. Follows blacklisted players by their number
export async function names(tok: string, db: J, rows: J[][]): Promise<J> {
  const at = new Date().toISOString(), xs = rows.filter(x => /^\d{3,20}$/.test(String(x[0])) && x[1]).map(x => ({ gid: GID, uid: String(x[0]), name: oneLine(x[1], 40), k: tagKey(x[1]), tag: oneLine(x[2] || '', 12), might: Math.round(Number(x[3]) || 0), sanct: Math.round(Number(x[4]) || 0), seen: at }));
  if (rows.length <= 50) for (const x of xs) if (!x.might) { const q = must<J>(await db.from('rep_city').select('might, sanct').eq('gid', GID).eq('uid', x.uid).maybeSingle(), 'players'); if (q) { x.might = Number(q.might) || 0; x.sanct ||= Number(q.sanct) || 0; } } // a few players looked up one by one: name and alliance only
  for (let n = 0; n < xs.length; n += 1000) must(await db.from('rep_city').upsert(xs.slice(n, n + 1000)), 'players not saved');
  const by = new Map(xs.map(x => [x.uid, x])), out: string[] = [], news: [Black, J][] = []; const h = await loadHq(db);
  for (const b of await listed(db)) {
    let x = b.uid ? by.get(b.uid) : undefined; const same = b.uid ? [] : xs.filter(y => tagKey(y.name) && tagKey(y.name) === tagKey(b.name)); if (!b.uid && same.length === 1) x = same[0]; if (!x) continue;
    if (x.name === b.name && x.tag === b.tag && b.uid) continue;
    must(await db.from('rep_black').update({ uid: x.uid, name: x.name, tag: x.tag, old: x.name !== b.name && b.uid ? [...b.old, b.name].slice(-10) : b.old }).eq('id', b.id), 'blacklist not saved');
    if (b.uid) news.push([b, x]);
    if (x.name !== b.name && b.uid) { out.push(`${b.name} → ${x.name}`); await note(tok, h, `⛔ ${md(b.name)} is now called ${md(x.name)}${x.tag ? ` [${md(x.tag)}]` : ''}. The blacklist is updated`); }
    else if (b.uid) { out.push(`${x.name}: ${b.tag || '-'} → ${x.tag || '-'}`); await note(tok, h, `⛔ ${md(x.name)} moved from ${md(b.tag) || 'no alliance'} to ${md(x.tag) || 'no alliance'}`); }
    else out.push(`${x.name}: found on the tracker`);
  }
  const page = out.length ? await blackPage(tok, db) : undefined, said: J[] = [];
  for (const [b, x] of news) said.push(await blackSay(tok, db, b, l => [...(x.name !== b.name ? ['🏷️ ' + bn(l, 2, { a: md(b.name), b: `**${md(x.name)}**` })] : []), ...(x.tag !== b.tag ? ['🛡️ ' + bn(l, 3, { a: md(b.tag) || bn(l, 4), b: `**${md(x.tag) || bn(l, 4)}**` })] : [])].join('\n')));
  return { players: xs.length, changed: out, page, said };
}

// ---------- someone taps something ----------
export async function repInteraction(i: J, getTok: () => Promise<string>, db: J, later: (p: Promise<unknown>) => void): Promise<J> {
  const uid = String((i.member && i.member.user && i.member.user.id) || ''), [id, x = '', y = '', z = ''] = String((i.data && i.data.custom_id) || '').split(':'), v: string[] = ((i.data && i.data.values) || []).map(String), have: string[] = ((i.member && i.member.roles) || []).map(String);
  const reply = (content: string, components: J[] = []) => ({ type: 4, data: { content, flags: 64, components, allowed_mentions: none } }), swap = (content: string, components: J[] = []) => ({ type: 7, data: { content, components, allowed_mentions: none } });
  if (String(i.guild_id) !== GID || !/^\d{5,25}$/.test(uid)) return reply('Sorry, I don’t know that one');
  // forms have to be there within three seconds, so they don't wait for the database: the language comes with the button, or has a second to be found
  const form = ['rep_al', 'rep_g', 'rep_ba', 'rep_q'].includes(id), mod = !!(big(i.member.permissions) & MOD), myName = String(i.member.nick || i.member.user.global_name || i.member.user.username);
  const mine = (async () => { const { data } = await db.from('lang_pick').select('lang').eq('gid', GID).eq('discord_id', uid).maybeSingle(); return data && LANGS[data.lang] ? String(data.lang) : 'en'; })().catch(() => 'en');
  const loc = String(i.locale || 'en').slice(0, 2), l = LANGS[z] ? z : form ? await Promise.race([mine, new Promise<string>(k => setTimeout(() => k(REP_LANGS.includes(loc) ? loc : 'en'), 1100))]) : await mine;
  const [r, tok] = form ? [{} as Rep, ''] : await Promise.all([loadRep(db), getTok()]); if (!form && !r.on && !mod) return reply('⏳ This isn’t open yet, try again soon');
  const finish = (fn: () => Promise<string | { text: string; rows?: J[] }>, update = false) => { later((async () => { let q: string | { text: string; rows?: J[] };
    try { q = await fn(); } catch (e) { console.error(e); q = 'Something went wrong, please try again in a minute'; } const o = typeof q === 'string' ? { text: q } : q;
    await call(tok, 'PATCH', whereTo(i, update), { content: o.text, components: o.rows || [], allowed_mentions: none }); })()); return update ? { type: 6 } : { type: 5, data: { flags: 64 } }; };
  // forms: every box sits in a labelled frame, and the answers come back the same way
  const box = (label: string, component: J) => ({ type: 18, label: label.slice(0, 45), component }), text = (custom_id: string, max: number, o: J = {}) => { const { value, ...q } = o; return { type: 4, custom_id, style: 1, required: true, min_length: q.required === false ? 0 : 1, max_length: max, ...q, ...(value ? { value: String(value).slice(0, max) } : {}) }; };
  const got: Record<string, J> = {}; const walk = (q: J) => { if (Array.isArray(q)) q.forEach(walk); else if (q && typeof q === 'object') { if (q.custom_id) got[q.custom_id] = q; walk(q.components); walk(q.component); } }; if (i.type === 5) walk(i.data.components);
  const field = (k: string, max: number, many = false) => many ? String((got[k] && got[k].value) || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : oneLine(got[k] && got[k].value, max);
  const files = (k: string): J[] => ((got[k] && got[k].values) || []).map((q: string) => ((i.data.resolved || {}).attachments || {})[q]).filter(Boolean);
  if (['rep_k', 'rep_q', 'rep_qm', 'rep_al', 'rep_m', 'rep_g', 'rep_gm'].includes(id) && (have.includes(MUTED) || !mod && !have.includes(PL) && !have.includes(R45))) return reply(have.includes(MUTED) ? 'You can’t do this while you’re muted' : '👋 start-here');

  // ----- plunder report: what happened → which alliance → the form -----
  const again = `rep_q:${x}::${l}`, unlisted = `rep_al:${x}:none:${l}`;
  if (id === 'rep_k' && KIND[x]) return reply(`${KIND[x][0]} **${rt(l, 5)}**`, [findRow(l, again, unlisted), ...allyMenus(await allies(db), n => `rep_al:${x}:${n}:${l}`)]);
  if (id === 'rep_q' && KIND[x]) return findBox(l, `rep_qm:${x}::${l}`);
  if (id === 'rep_qm' && KIND[x]) { const q = typedIn(i), hits = findAlly(await allies(db), q); return swap(hits.length ? `${KIND[x][0]} **${rt(l, 5)}**` : `🔎 ${md(q)}: ${say(l, 2)}`, findRows(l, hits, t => `rep_al:${x}:=${t}:${l}`, again, unlisted)); }
  if (id === 'rep_al' && KIND[x]) {
    const t = y === 'none' ? '?' : y.startsWith('=') ? y.slice(1) : v[0] || '?', me = parseNick(myName) || { tag: '', name: myName };
    return { type: 9, data: { custom_id: `rep_m:${x}:${t}`, title: rt(l, KIND[x][1]).slice(0, 45), components: [box(rt(l, 6), text('me', 8, { value: me.tag })), box(rt(l, 7), text('hit', 40, { value: me.name })), ...(t === '?' ? [box(rt(l, 11), text('tag', 8))] : []), box(rt(l, 8), text('who', 40)),
      box(rt(l, 9), { type: 19, custom_id: 'pic', min_values: 1, max_values: 5, required: true }), ...(t === '?' ? [] : [box(rt(l, 10), text('note', 500, { style: 2, required: false }))])] } };
  }
  if (id === 'rep_m' && KIND[x]) {
    const fs = files('pic'), who = field('who', 40), hit = field('hit', 40), tag = field('me', 8), whoTag = y === '?' ? field('tag', 8) : y;
    if (!who || !hit || !tag || !whoTag) return reply(rt(l, 22)); if (!fs.length || fs.some(f => Number(f.size) > SIZE || !/^image\//.test(String(f.content_type)))) return reply(rt(l, 14));
    const rp = { kind: x, uid, name: myName, l, tag, hit, who, whoTag, note: field('note', 500, true), files: fs };
    if (r.on) return finish(() => submit(tok, db, r, rp));
    return finish(async () => { // not open yet: a mod is trying it out. Shows what would be posted, tells nobody
      const pics = await fetchPics(fs); if (!pics || !pics.length) return rt(l, 14);
      const m = await send(tok, r.ch!.box, { content: '🧪 **Test, nobody was told**\n' + cardText({ id: 0, by_id: uid, by_tag: tag, hit, who, who_tag: whoTag, note: rp.note, kind: x, dm: {} } as unknown as Case), allowed_mentions: none }, pics); if (!m.ok) throw new Error('test card: ' + m.status);
      return { text: `✅ It works. This was only a test, so nobody was told. Your report is in <#${r.ch!.box}>\n\nReady to open the reports for everyone?`, rows: big(i.member.permissions) & 8n ? [row(btn('rep_open', 'Open it for everyone', 3, '🚀'))] : [] }; });
  }
  if (id === 'rep_ok') {
    const c = must<Case | null>(await db.from('rep_case').select('*').eq('gid', GID).eq('id', Number(x) || 0).maybeSingle(), 'report'), me = await person(db, uid); if (!c) return reply('That report is gone');
    if (!(mod || c.by_id === uid || !!me && me.ok && !!me.tag && me.rank !== 'M' && tagKey(me.tag) === tagKey(c.by_tag))) return reply(rt(l, 20));
    return finish(async () => {
      if (!c.sorted) { c.sorted = new Date().toISOString(); c.sorted_by = me ? me.name : myName; await setC(db, c.id, { sorted: c.sorted, sorted_by: c.sorted_by }); await refresh(tok, c); }
      return `✅ ${rt(l, 19)} · #${c.id}`; });
  }

  // ----- general report: only the mods see it -----
  if (id === 'rep_g') return { type: 9, data: { custom_id: 'rep_gm', title: rt(l, 26).slice(0, 45), components: [box(rt(l, 21), text('who', 60)), box(rt(l, 11), text('tag', 8, { required: false })), { ...box(rt(l, 22), text('what', 1200, { style: 2 })), description: rt(l, 1).slice(0, 100) }, box(rt(l, 23), text('when', 80, { required: false })), box(rt(l, 24), { type: 19, custom_id: 'pic', min_values: 0, max_values: 10, required: false })] } };
  if (id === 'rep_gm') {
    const fs = files('pic'), who = field('who', 60), what = field('what', 1200, true); if (!who || !what) return reply(rt(l, 22)); if (fs.some(f => Number(f.size) > SIZE)) return reply(rt(l, 14));
    return finish(async () => {
      const recent = must<J[]>(await db.from('rep_gen').select('id').eq('gid', GID).eq('by_id', uid).gte('at', new Date(Date.now() - 36e5).toISOString()).limit(50), 'reports'); if (recent.length >= HOUR) return rt(l, 15);
      const pics = await fetchPics(fs); if (!pics) return rt(l, 14);
      const g = must<J>(await db.from('rep_gen').insert({ gid: GID, by_id: uid, by_name: myName, who, who_tag: field('tag', 8), what, when_txt: field('when', 80), pics: pics.length }).select('*').single(), 'report');
      const s = await loadState(db); await general(tok, db, r, s, g, pics); return rt(l, 25, { c: `<#${chanIn(s, l, genKey(r))}>` }); });
  }
  if (id === 'rep_gok') { if (!mod) return reply('Only a mod can do this'); const g = must<J>(await db.from('rep_gen').select('*').eq('gid', GID).eq('id', Number(x) || 0).maybeSingle(), 'report'); if (!g) return reply('That report is gone');
    if (!g.sorted) { g.sorted = new Date().toISOString(); g.sorted_by = myName; must(await db.from('rep_gen').update({ sorted: g.sorted, sorted_by: myName }).eq('id', g.id), 'report'); if (g.thread) later(genSorted(tok, db, r, g)); } const d = genDesk(g); return swap(d.content, d.components); }
  if (id === 'rep_open') { if (!(big(i.member.permissions) & 8n)) return reply('Only an admin can do this'); if (r.on) return swap('✅ It’s already open');
    return finish(async () => { await repOp({ a: 'repmake', go: true, open: true }, tok, db); await repOp({ a: 'repset', set: { on: true } }, tok, db); const n = await repOp({ a: 'repnews', go: true }, tok, db); if (n.fail) console.error('news', n.fail);
      await note(tok, await loadHq(db), `🚀 ${md(myName)} opened the plunder reports and general reports for everyone`); return '🚀 It’s open. Everyone can see the two report channels now, and announcements has a short intro in every language, without a ping'; }, true); }
  if (id === 'rep_w') { const d = must<J>(await db.from('app_kv').select('v').eq('k', 'rep376w:' + x.replace(/[^\d-]/g, '')).maybeSingle(), 'week'); return reply(d ? weekText(d.v, l) : 'That week is gone'); }

  // ----- blacklist, mods only -----
  if (['rep_bl', 'rep_ba', 'rep_bam', 'rep_bs', 'rep_bt', 'rep_br', 'rep_brs'].includes(id) && !mod) return reply('Only a mod can change the blacklist');
  if (id === 'rep_bl') { const xs = await listed(db); return reply(`⛔ **Blacklist** · ${xs.length} ${xs.length === 1 ? 'player' : 'players'}`, [row(btn('rep_ba', 'Add a player', 1, '➕'), ...(xs.length ? [btn('rep_br', 'Take someone off', 2, '➖')] : []))]); }
  if (id === 'rep_ba') return { type: 9, data: { custom_id: 'rep_bam', title: 'Add to the blacklist', components: [{ ...box('Player’s name, or part of it', text('q', 40)), description: 'You pick the right player from a list after this' }, { ...box('Reason', text('why', 150, { required: false })), description: 'Everyone who can open the blacklist sees this' }] } };
  if (id === 'rep_bam') {
    const q = field('q', 40), why = field('why', 150); if (q.length < 2) return reply('Type at least 2 letters of the name');
    const k = tagKey(q), hits = must<J[]>(await db.from('rep_city').select('uid, name, tag, sanct').eq('gid', GID).ilike(k.length >= 2 ? 'k' : 'name', `%${(k.length >= 2 ? k : q).replace(/[\\%_]/g, '\\$&')}%`).order('might', { ascending: false }).limit(25), 'players');
    const d = must<J>(await db.from('rep_black').insert({ gid: GID, name: q, why, by_name: myName }).select('id').single(), 'blacklist');
    return reply(hits.length ? `Which one is **${md(q)}**?` : `I can’t find **${md(q)}** in the player list. You can still add the name as you typed it, and I’ll link it once the player shows up`, [...(hits.length ? [row({ type: 3, custom_id: `rep_bs:${d.id}`, options: hits.map(h => ({ label: h.name.slice(0, 100), value: h.uid, description: `${h.tag || 'no alliance'} · Sanctuary ${h.sanct}`.slice(0, 100) })) })] : []), row(btn(`rep_bt:${d.id}`, `Add “${q}” as typed`))]);
  }
  if (id === 'rep_bs' || id === 'rep_bt') return finish(async () => {
    const d = must<Black | null>(await db.from('rep_black').select('*').eq('gid', GID).eq('id', Number(x) || 0).maybeSingle(), 'blacklist'); if (!d || !d.draft) return 'That one is already done';
    const c = id === 'rep_bs' ? must<J>(await db.from('rep_city').select('*').eq('gid', GID).eq('uid', v[0] || '').maybeSingle(), 'player') : null; if (id === 'rep_bs' && !c) return 'That player is gone from the list, please search again';
    if ((await listed(db)).some(b => c ? b.uid === c.uid : b.name === d.name)) return `${md(c ? c.name : d.name)} is already on the blacklist`;
    must(await db.from('rep_black').update({ draft: false, at: new Date().toISOString(), ...(c ? { uid: c.uid, name: c.name, tag: c.tag } : {}) }).eq('id', d.id), 'blacklist not saved');
    await blackPage(tok, db); await note(tok, await loadHq(db), `⛔ ${md(myName)} put ${tagged(c ? c.name : d.name, c ? c.tag : '')} on the blacklist${d.why ? ' · ' + md(d.why) : ''}`); return `⛔ ${tagged(c ? c.name : d.name, c ? c.tag : '')} is on the blacklist now`; }, true);
  if (id === 'rep_br') { const xs = (await listed(db)).slice(0, 100), rows: J[] = []; if (!xs.length) return swap('Nobody is on the list'); for (let n = 0; n < xs.length; n += 25) rows.push(row({ type: 3, custom_id: `rep_brs:${n}`, placeholder: 'Who comes off the list?', options: xs.slice(n, n + 25).map(b => ({ label: b.name.slice(0, 100), value: String(b.id), description: (b.tag || 'no alliance').slice(0, 100) })) })); return swap('Who comes off the list?', rows); }
  if (id === 'rep_brs') return finish(async () => { const b = (await listed(db)).find(q => String(q.id) === v[0]); if (!b) return 'They’re already off the list';
    must(await db.from('rep_black').update({ off_at: new Date().toISOString(), off_by: myName }).eq('id', b.id), 'blacklist not saved'); await blackPage(tok, db); await blackSay(tok, db, b, l => '✅ ' + bn(l, 5, { d: dayOf(new Date().toISOString()) })); await note(tok, await loadHq(db), `✅ ${md(myName)} took ${tagged(b.name, b.tag)} off the blacklist`); return `✅ ${tagged(b.name, b.tag)} is off the blacklist`; }, true);
  return reply('Sorry, I don’t know that one');
}
// ---------- general reports: one thread per player in the reports log, and a line for the mods with who sent it ----------
const sameName = async (db: J, g: J): Promise<J[]> => { const k = (q: J) => tagKey(q.who) || q.who; return must<J[]>(await db.from('rep_gen').select('*').eq('gid', GID).order('id').limit(3000), 'reports').filter(q => k(q) === k(g)); };
const genText = (g: J) => [`📝 **General report ${g.id}**`, `About ${tagged(g.who, g.who_tag)}`, ...(g.when_txt ? ['When: ' + md(g.when_txt)] : []), '> ' + md(g.what).replace(/\n+/g, '\n> ')].join('\n').slice(0, 1990); // everyone reads this one: never who sent it
const genDesk = (g: J) => ({ content: [`📝 **General report ${g.id}** about ${tagged(g.who, g.who_tag)}`, `From <@${g.by_id}> (${md(g.by_name)})`, ...(g.sorted ? [`✅ Sorted (${md(g.sorted_by || '')})`] : [])].join('\n'), components: [row(...(g.sorted ? [] : [btn(`rep_gok:${g.id}`, 'Sorted', 3, '✅')]), { type: 2, style: 5, label: 'Open the report', url: linkTo(g.thread) })] });
const forward = async (tok: string, r: Rep, to: string, id: string) => await call(tok, 'POST', `/channels/${to}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: r.ch!.box, message_id: id } }); // BabelBot only carries the bot's forwarded posts into the other languages
const genTags = async (tok: string, r: Rep, g: J, open: boolean) => await call(tok, 'PATCH', `/channels/${g.thread}`, { applied_tags: (r.ply ? [(r.tags || {})[open ? 'popen' : 'pdone']] : [(r.tags || {}).gen, open ? '' : (r.tags || {}).gdone]).filter(Boolean) });
async function genSorted(tok: string, db: J, r: Rep, g: J) { const m = await send(tok, r.ch!.box, { content: `✅ General report ${g.id} is sorted`, allowed_mentions: none }, []); if (m.ok) await forward(tok, r, g.thread, String(m.j.id)); await genTags(tok, r, g, (await sameName(db, g)).some(q => !q.sorted)); }
async function general(tok: string, db: J, r: Rep, s: State, g: J, pics: Pic[]) {
  const card = await send(tok, r.ch!.box, { content: genText(g), allowed_mentions: none }, pics); if (!card.ok) throw new Error(`general: ${card.status} ${JSON.stringify(card.j).slice(0, 200)}`);
  g.thread = (await sameName(db, g)).map(q => q.thread).filter(Boolean).pop() || ''; let m = g.thread ? await forward(tok, r, g.thread, String(card.j.id)) : null;
  if (!m || m.status === 404) { const t = await call(tok, 'POST', `/channels/${chanIn(s, 'en', genKey(r))}/threads`, { name: `${r.ply ? '' : '📝 '}${g.who}${g.who_tag ? ` [${g.who_tag}]` : ''}`.slice(0, 100), auto_archive_duration: 10080, applied_tags: [(r.tags || {})[r.ply ? 'popen' : 'gen']].filter(Boolean), message: { content: '↓', allowed_mentions: none } });
    if (!t.ok) throw new Error(`player thread: ${t.status} ${JSON.stringify(t.j).slice(0, 200)}`); g.thread = String(t.j.id); m = await forward(tok, r, g.thread, String(card.j.id)); } else if (m.ok) await genTags(tok, r, g, true);
  if (!m.ok) throw new Error(`general forward: ${m.status} ${JSON.stringify(m.j).slice(0, 200)}`);
  const d = await call(tok, 'POST', `/channels/${r.ch!.desk}/messages`, { ...genDesk(g), allowed_mentions: none }); must(await db.from('rep_gen').update({ card: d.ok ? String(d.j.id) : null, thread: g.thread }).eq('id', g.id), 'report');
}

// ---------- upkeep (called with the secret only) ----------
export const pageText = (n: number, icon: string, head: string, more: string) => `${icon} **${head}**\n${more}\n\n${REP_LANGS.filter(l => l !== 'en').map(l => `${LANGS[l].flag} ${rt(l, n)}`).join('\n')}`;
const CH: Record<string, { name: string; cat: string; topic: string; see: string }> = {
  page: { name: '🚨' + title('make-a-report'), cat: 'reports', topic: 'Attacked, plundered or treated badly by someone from 376? Report it here', see: 'PR' },
  wrap: { name: '📊' + title('weekly-wrap-up'), cat: 'leaders', topic: 'Every Monday: who was reported, and who hasn’t answered', see: 'LF' },
  desk: { name: '🔒' + title('mod-reports'), cat: 'mods', topic: 'Who sent each general report, and the blacklist button. For mods only', see: '' } };
const GONE: Record<string, string> = { log: 'plunder-log', gen: 'general-reports', ppl: 'player-reports' }; // from the first evening: everything is in make-a-report and reports-log now
// first words in each of the three threads; BabelBot carries them into every language
const KINDS: Record<string, string> = { sanc: 'Every sanctuary attack report lands here. Leaders, please answer here and reply to the report you mean', cara: 'Every caravan plunder report lands here. Leaders, please answer here and reply to the report you mean', cov: 'Every Covert Ops plunder report lands here. Leaders, please answer here and reply to the report you mean' };
const TAGS: [string, string, string][] = [['sanc', 'Sanctuary attack', '🔥'], ['cara', 'Caravan plunder', '🐫'], ['cov', 'Covert Ops plunder', '🕵️'], ['gen', 'Player report', '📝'], ['gdone', 'Sorted', '✅']];
const OLDTAGS = ['Waiting for answer', 'Answered']; // from when every report had its own post
const must2 = (q: { ok: boolean; status: number; j: J }, what: string) => { if (!q.ok) throw new Error(`${what}: ${q.status} ${JSON.stringify(q.j).slice(0, 300)}`); return q.j; };
export async function repOp(b: J, tok: string, db: J): Promise<J> {
  const r = await loadRep(db);
  if (b.a === 'repstate') return { rep: r };
  if (b.a === 'repset') { const n = { ...r, ...b.set }; await saveRep(db, n); return { rep: n }; }
  if (b.a === 'repdue') { if (r.bwait) return { black: await blackPage(tok, db), ...(await due(tok, db, !!b.force)) }; return await due(tok, db, !!b.force); }
  if (b.a === 'reptest') return { said: await submit(tok, db, r, { kind: String(b.kind || 'cara'), uid: String(b.uid), name: '376 Helper', l: 'en', tag: 'TEST', hit: 'Test player', who: 'Test', whoTag: 'TEST', note: 'Only a test of the report bot, please ignore', files: [{ url: String(b.pic), size: 1, content_type: 'image/png', filename: 'test.png' }], id: Number(b.id) || 900001 }) };
  if (b.a === 'repuntest') { // takes the 🧪 cards out of the bot's thread: tries from before the reports were open
    const m = await call(tok, 'GET', `/channels/${r.ch!.box}/messages?limit=100`), me = await call(tok, 'GET', '/users/@me'); if (!m.ok || !me.ok) throw new Error('log: ' + m.status);
    const xs = (m.j as J[]).filter(q => q.author.id === me.j.id && String(q.content).startsWith('🧪')), out: J[] = []; for (const q of xs) out.push([q.id, String(q.content).slice(0, 300), b.go ? (await call(tok, 'DELETE', `/channels/${r.ch!.box}/messages/${q.id}`)).status : 'would go']); return { out, inLog: m.j.length }; }
  if (b.a === 'repdrop') { // takes one report away again, everywhere the bot put it: for tries. Only says what it would do unless b.go
    const c = must<Case>(await db.from('rep_case').select('*').eq('id', Number(b.id)).eq('gid', GID).single(), 'report'), me = String((await call(tok, 'GET', '/users/@me')).j.id), th = (await call(tok, 'GET', `/guilds/${GID}/threads/active`)).j.threads as J[], out: J[] = [], [t0, m0] = String(c.thread || '').split('/');
    const del = async (what: string, path: string) => { out.push([what, b.go ? (await call(tok, 'DELETE', path)).status : 'would go']); };
    if (!m0) { for (const t of th.filter(q => [t0, ...Object.values(c.thr).map(y => y.t)].includes(String(q.id)) && [me, BABEL].includes(String(q.owner_id)) && String(q.name).startsWith(`#${c.id} `))) await del(t.name, `/channels/${t.id}`); }
    else for (const l of langs(await loadState(db))) { const t = ((r.kt || {})[c.kind] || {})[l]; if (!t) continue; const m = await call(tok, 'GET', `/channels/${t}/messages?after=${big(m0) - 1n}&limit=100`); if (!m.ok) continue;
      const cp = (m.j as J[]).find(q => q.webhook_id && new RegExp(`[#＃]\\s?${c.id}(?!\\d)`).test(String(q.content))); for (const q of m.j as J[]) if (l === 'en' && String(q.id) === m0 || String(q.id) === (c.thr[l] || {}).m || cp && q.webhook_id && String(q.author.username).startsWith('376 Helper') && Math.abs(born(String(q.id)) - born(String(cp.id))) < 3e4) await del(l, `/channels/${t}/messages/${q.id}`); }
    if (c.card) await del('card', `/channels/${r.ch!.box}/messages/${c.card}`);
    for (const p of Object.keys(c.dm).filter(q => c.dm[q] === 'ok')) { const d = await call(tok, 'POST', '/users/@me/channels', { recipient_id: p }), m = d.ok ? await call(tok, 'GET', `/channels/${d.j.id}/messages?limit=50`) : d; if (m.ok) for (const q of m.j as J[]) if (String(q.author.id) === me && new RegExp(`· #${c.id}\\n`).test(String(q.content))) await del('DM', `/channels/${d.j.id}/messages/${q.id}`); }
    if (b.go) must(await db.from('rep_case').update({ gid: 'test' }).eq('id', c.id), 'report'); return { out }; }
  if (b.a === 'repkinds') { // the three threads of the reports forum in every language. First run makes the English ones and lets BabelBot link them, the next ones find and name BabelBot's
    const s = await loadState(db), kt: Record<string, Record<string, string>> = JSON.parse(JSON.stringify(r.kt || {})), out: J[] = [], rep = chanIn(s, 'en', 'rep'), save = async () => await saveRep(db, { ...(await loadRep(db)), kt }), nm = (k: string, l: string) => `${KIND[k][0]} ${small(rt(l, KIND[k][1]))}`.slice(0, 100);
    for (const k in KIND) { if ((kt[k] ||= {}).en) continue; out.push('new ' + nm(k, 'en')); if (!b.go) continue;
      const t = await call(tok, 'POST', `/channels/${rep}/threads`, { name: nm(k, 'en'), auto_archive_duration: 10080, applied_tags: [(r.tags || {})[k]].filter(Boolean), message: { content: '↓', allowed_mentions: none } }); if (!t.ok) throw new Error(`thread: ${t.status} ${JSON.stringify(t.j).slice(0, 200)}`); kt[k].en = String(t.j.id); await save();
      const m = await call(tok, 'POST', `/channels/${r.ch!.desk}/messages`, { content: `${KIND[k][0]} ${KINDS[k]}`, allowed_mentions: none, flags: 4096 }); if (!m.ok) throw new Error('text: ' + m.status);
      const f = await call(tok, 'POST', `/channels/${kt[k].en}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: r.ch!.desk, message_id: String(m.j.id) } }); await call(tok, 'DELETE', `/channels/${r.ch!.desk}/messages/${m.j.id}`); if (!f.ok) throw new Error('forward: ' + f.status); }
    const th = (await call(tok, 'GET', `/guilds/${GID}/threads/active`)).j.threads as J[];
    for (const k in KIND) if (kt[k] && kt[k].en) for (const l of langs(s)) if (l !== 'en' && !kt[k][l]) { const t = th.filter(q => q.parent_id === chanIn(s, l, 'rep') && String(q.owner_id) === BABEL && born(String(q.id)) >= born(kt[k].en) && String(q.name).startsWith(KIND[k][0])); if (t.length !== 1) { out.push(`${l} ${k}: ${t.length}`); continue; }
      if (!b.go) { out.push(`${l} ${k}: ${t[0].name}`); continue; } const q = await call(tok, 'PATCH', `/channels/${t[0].id}`, { name: nm(k, l), auto_archive_duration: 10080 }); if (!q.ok) { out.push(`${l} ${k}: ${q.status}`); continue; } kt[k][l] = String(t[0].id); await save(); }
    return { out, kt }; }
  if (b.a === 'repfit') { // once: leaders answer in the threads and don't open new ones, the labels of the old way go, and the first post in every language says how it works now
    const s = await loadState(db), rep = chanIn(s, 'en', 'rep'), c = await call(tok, 'GET', `/channels/${rep}`), out: J[] = []; if (!c.ok) throw new Error('forum: ' + c.status); const kt = r.kt || {};
    const ow = (c.j.permission_overwrites as J[]).map(q => q.id === R45 ? { ...q, allow: String(big(q.allow) & ~(P.SEND | P.PUBTHR | P.PRIVTHR) | P.SENDTHR) } : q), tags = (c.j.available_tags as J[]).filter(q => !OLDTAGS.includes(q.name));
    if (JSON.stringify(ow) !== JSON.stringify(c.j.permission_overwrites)) { out.push('rights'); if (b.go) out.push((await call(tok, 'PATCH', `/channels/${rep}`, { permission_overwrites: ow }, 'Report bot')).status); }
    if (tags.length !== c.j.available_tags.length) { out.push('labels'); if (b.go) out.push((await call(tok, 'PATCH', `/channels/${rep}`, { available_tags: tags }, 'Report bot')).status); }
    const posted = ((must<J>(await db.from('app_kv').select('v').eq('k', 'mv376').maybeSingle(), 'posts') || {}).v || {}).posted || {};
    for (const l of langs(s)) { const id = posted[`${l}:rep`], ch = l === 'en' ? id : chanIn(s, l, 'rep'); if (!id || Object.keys(KIND).some(k => !(kt[k] || {})[l])) { out.push('no first post or threads: ' + l); continue; }
      const content = ['👋', ...Object.keys(KIND).map(k => `${KIND[k][0]} <#${kt[k][l]}>`), '', `🚨 <#${r.ch!.page}>`, rt(l, 0)].join('\n'); if (!b.go) { if (l === 'en') out.push(content); continue; } const m = await call(tok, 'PATCH', `/channels/${ch}/messages/${id}`, { content, allowed_mentions: none }); if (!m.ok) out.push(`${l}: ${m.status}`); }
    return { out }; }
  if (b.a === 'repply') { // the players' own channel. b.step: 'make' = the English forum, only for the bot and mods, so the language copies (op build) and BabelBot's link can be made first · 'place' = under the reports log everywhere · 'open' = everyone in, first posts, and new reports go there (then fit, sync). Only says what it would do unless b.go
    const s = await loadState(db), ids = s.ids || {}, ch = await call(tok, 'GET', `/guilds/${GID}/channels`), ro = await call(tok, 'GET', `/guilds/${GID}/roles`), me = await call(tok, 'GET', '/users/@me'), out: J[] = []; if (!ch.ok || !ro.ok || !me.ok) throw new Error('can’t read the server');
    const self = (ro.j as J[]).find(q => q.tags && q.tags.bot_id === String(me.j.id)).id as string, x = LAYOUT.find(q => q.key === 'ply')!, ow = (see: string) => rightsFor(see, '', { P: PL, R: R45, ...(s.groups || {}) }, [], self, BABEL, see ? x.reply : ''), was = (ch.j as J[]).find(q => q.id === ids.ply);
    if (b.step === 'make') { if (was) return { already: ids.ply }; out.push('new ' + x.icon + title(x.en)); if (!b.go) return { out };
      const q = must2(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: x.icon + title(x.en), type: 15, parent_id: HOMES[x.cat], topic: `One thread per player, with everything that was reported about them. Want to add something? Tap Bad behaviour or something else in #${title('make-a-report')}\n\nOnly the mods see who sent a report`, permission_overwrites: ow(''), available_tags: [{ name: 'Open', emoji_name: '📝' }, { name: 'Sorted', emoji_name: '✅' }], default_forum_layout: 1 }, 'Player reports'), 'forum');
      const s1 = await loadState(db); s1.ids = { ...(s1.ids || {}), ply: String(q.id) }; s1.opens = { ...(s1.opens || {}), [String(q.id)]: '' }; await saveState(db, s1); const tg = (n: string) => (q.available_tags as J[]).find(t => t.name === n).id; await saveRep(db, { ...(await loadRep(db)), tags: { ...(r.tags || {}), popen: tg('Open'), pdone: tg('Sorted') } }); return { out, id: q.id }; }
    if (!was) return { err: 'make it first' };
    if (b.step === 'place') { const moves: J[] = []; for (const l of langs(s)) { const rep = chanIn(s, l, 'rep'), ply = chanIn(s, l, 'ply'), home = (ch.j as J[]).find(q => q.id === rep), here = (ch.j as J[]).find(q => q.id === ply); if (!home || !here) { out.push('no channel: ' + l); continue; }
        const kids = (ch.j as J[]).filter(q => q.parent_id === home.parent_id).sort((p, q) => p.position - q.position || (big(p.id) < big(q.id) ? -1 : 1)).map(q => String(q.id)), rest = kids.filter(q => q !== ply), k = rest.indexOf(rep) + 1, want = [...rest.slice(0, k), ply, ...rest.slice(k)]; if (want.join() === kids.join()) continue; out.push(l); moves.push(...want.map((id, position) => ({ id, position }))); }
      if (b.go && moves.length) must2(await call(tok, 'PATCH', `/guilds/${GID}/channels`, moves), 'order'); return { out }; }
    if (b.step === 'open') { const miss = langs(s).filter(l => !(ch.j as J[]).some(q => q.id === chanIn(s, l, 'ply'))); if (miss.length) return { err: 'no channel', miss }; if (!b.go) return { would: ow('PR').length, first: `🚨 <#${r.ch!.page}>\n${rt('en', 0)}` };
      must2(await call(tok, 'PATCH', `/channels/${ids.ply}`, { permission_overwrites: ow('PR') }, 'Player reports'), 'rights'); const s1 = await loadState(db); s1.opens = { ...(s1.opens || {}), [ids.ply]: 'PR' }; await saveState(db, s1); await saveRep(db, { ...(await loadRep(db)), ply: true });
      for (const l of langs(s)) { if (l === 'en' || (r.plyPosts || {})[l]) continue; const m = await call(tok, 'POST', `/channels/${chanIn(s, l, 'ply')}/messages`, { content: `🚨 <#${r.ch!.page}>\n${rt(l, 0)}`, allowed_mentions: none, flags: 4096 }); if (!m.ok) { out.push([l, m.status]); continue; } const now = await loadRep(db); await saveRep(db, { ...now, plyPosts: { ...(now.plyPosts || {}), [l]: String(m.j.id) } }); } return { out, open: true }; }
    if (b.step === 'tags') { const f = (ch.j as J[]).find(q => q.id === ids.rep), keep = (f.available_tags as J[]).filter(q => !TAGS.some(t => t[0][0] === 'g' && t[1] === q.name)); out.push(`${f.available_tags.length} → ${keep.length}`); if (b.go && r.ply && keep.length < f.available_tags.length) must2(await call(tok, 'PATCH', `/channels/${ids.rep}`, { available_tags: keep }, 'Player reports'), 'labels'); return { out }; } // the reports log doesn't need the labels for players any more
    return { err: 'step?' }; }
  if (b.a === 'repblack') return await blackPage(tok, db, { langs: b.langs, ids: b.ids, force: b.force });
  if (b.a === 'repold') { // an old post about a player who isn't on the blacklist becomes a general report, dated when it was written: { who, tag, what, when, by_id, by_name, at, go }. The old posts themselves follow with repmove { gen: its number }
    const g0 = { gid: GID, by_id: String(b.by_id), by_name: String(b.by_name), who: String(b.who), who_tag: String(b.tag || ''), what: String(b.what), when_txt: String(b.when || ''), pics: 0, at: new Date(b.at).toISOString() }; if ((await sameName(db, g0)).length) return { err: 'already there' }; if (!b.go) return { text: genText({ ...g0, id: 0 }) };
    const g = must<J>(await db.from('rep_gen').insert(g0).select('*').single(), 'report'); await general(tok, db, r, await loadState(db), g, []); return { id: g.id, thread: g.thread }; }
  if (b.a === 'repmove') { const s = await loadState(db), gens = must<J[]>(await db.from('rep_gen').select('id, thread').eq('gid', GID).order('id').limit(3000), 'reports').filter(g => g.thread), at: Record<string, string> = Object.fromEntries([...Object.entries(r.bt || {}).map(([k, x]) => [k, (x.en || {}).m]), ...gens.map(g => ['g' + g.id, g.thread])]), id = b.gen ? 'g' + b.gen : String(b.id || '');
    if (!b.drop && !at[id]) return { err: 'no thread' }; return await repMove({ ...b, id, to: at[id], at }, tok, db, chanIn(s, 'en', 'black')!, send); } // the old posts into the players' threads
  if (b.a === 'repblacksay') { const x = must<Black | null>(await db.from('rep_black').select('*').eq('gid', GID).eq('id', Number(b.id) || 0).maybeSingle(), 'blacklist'); if (!x) return { err: 'no such player' }; return await blackSay(tok, db, x, l => String((b.text || {})[l] || '')); } // an update by hand: text = {en: '…', de: '…'}
  if (b.a === 'repnames') return await names(tok, db, b.rows || []);
  if (b.a === 'repweek') { // b.dry = only the text
    if (!r.on && !b.dry) return { off: true };
    const w = wrap(must<Case[]>(await db.from('rep_case').select('*').eq('gid', GID).gte('at', new Date(Date.now() - 45 * 864e5).toISOString()).limit(5000), 'reports')), k = w.from.slice(0, 10), text = weekText(w, 'en'); if (b.dry) return { text };
    if (must<J>(await db.from('app_kv').select('k').eq('k', 'rep376w:' + k).maybeSingle(), 'week')) return { already: k };
    must(await db.from('app_kv').upsert({ k: 'rep376w:' + k, v: w, updated_at: new Date().toISOString() }), 'week not saved');
    const m = await call(tok, 'POST', `/channels/${r.ch!.wrap}/messages`, { content: text, components: [row(btn('rep_w:' + k, 'My language', 2, '🌐'))], allowed_mentions: none }); return { posted: m.ok, week: k };
  }
  if (b.a === 'repmake') { // the channels, the labels of the reports forum and the bot's own pages. Only says what's missing unless b.go; b.open lets everyone in (before that only mods see the new channels)
    const s = await loadState(db), ch = await call(tok, 'GET', `/guilds/${GID}/channels`), ro = await call(tok, 'GET', `/guilds/${GID}/roles`), me = await call(tok, 'GET', '/users/@me'); if (!ch.ok || !ro.ok || !me.ok) throw new Error('can’t read the server');
    const self = (ro.j as J[]).find(q => q.tags && q.tags.bot_id === String(me.j.id)).id as string, g: Record<string, string> = { P: PL, R: R45, ...(s.groups || {}) }, out: string[] = [], n: Rep = { ...r, ch: { ...(r.ch || {}) }, tags: { ...(r.tags || {}) }, msgs: { ...(r.msgs || {}) } };
    const ok = (q: { ok: boolean; status: number; j: J }, what: string) => { if (!q.ok) throw new Error(`${what}: ${q.status} ${JSON.stringify(q.j).slice(0, 300)}`); return q.j; };
    for (const k in CH) { const c = CH[k], see = b.open || c.cat === 'mods' ? c.see : '', ow = rightsFor(see, '', g, [], self, BABEL).filter(q => q.id !== BABEL), was = (ch.j as J[]).find(q => q.id === n.ch![k]);
      if (!was) { out.push('new ' + c.name); if (b.go) { const q = ok(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: c.name, type: 0, topic: c.topic, parent_id: HOMES[c.cat], permission_overwrites: ow }, 'Report bot'), c.name);
        n.ch![k] = String(q.id); await saveRep(db, n); } }
      else if (b.open && !was.permission_overwrites.some((q: J) => q.id === PL || q.id === g.L)) { if (!c.see) continue; out.push('open ' + c.name); if (b.go) ok(await call(tok, 'PATCH', `/channels/${was.id}`, { permission_overwrites: ow }, 'Report bot'), c.name); }
      if (was && (was.name !== c.name || was.topic !== c.topic)) { out.push(`${was.name} → ${c.name}`); if (b.go) ok(await call(tok, 'PATCH', `/channels/${was.id}`, { name: c.name, topic: c.topic }, 'Report bot'), c.name); } }
    if (!n.ch!.box) { out.push('thread for the pictures'); if (b.go) { const q = ok(await call(tok, 'POST', `/channels/${n.ch!.desk}/threads`, { name: '📷 pictures of the reports', type: 12, invitable: false, auto_archive_duration: 10080 }, 'Report bot'), 'thread for the pictures'); n.ch!.box = String(q.id); await saveRep(db, n); } } // private: only the bot and mods, and in nobody's list
    for (const k in GONE) if (n.ch![k] && n.ch!.box) { // deleted only when there is nothing in it from anyone but the bot, else it moves to the Archive
      const id = n.ch![k], c = (ch.j as J[]).find(q => q.id === id); let keep = -1;
      if (!c) keep = 0; else if (c.type === 15) { const x = await call(tok, 'GET', `/guilds/${GID}/threads/active`), y = await call(tok, 'GET', `/channels/${id}/threads/archived/public?limit=10`); if (x.ok && y.ok) keep = (x.j.threads as J[]).filter(q => q.parent_id === id).length + y.j.threads.length; }
      else { const x = await call(tok, 'GET', `/channels/${id}/messages?limit=100`); if (x.ok) keep = (x.j as J[]).filter(q => String(q.author.id) !== String(me.j.id) || k === 'log').length; }
      out.push(`${GONE[k]}: ${!c ? 'already gone' : keep < 0 ? 'can’t look inside' : keep ? `to the Archive (${keep})` : 'empty, goes'}`); if (!b.go || keep < 0) continue;
      if (c) ok(keep ? await call(tok, 'PATCH', `/channels/${id}`, { parent_id: HOMES.archive }, 'Report bot') : await call(tok, 'DELETE', `/channels/${id}`, undefined, 'Report bot'), GONE[k]);
      delete n.ch![k]; delete n.msgs![k]; await saveRep(db, n); }
    { // make-a-report stands above the reports log
      const rep = String((s.ids || {}).rep), kids = (ch.j as J[]).filter(q => q.parent_id === HOMES.reports).sort((p, q) => p.position - q.position || (big(p.id) < big(q.id) ? -1 : 1)).map(q => String(q.id)), rest = kids.filter(q => q !== n.ch!.page), k = rest.indexOf(rep), want = [...rest.slice(0, k), n.ch!.page, ...rest.slice(k)];
      if (k >= 0 && n.ch!.page && kids.includes(n.ch!.page) && want.join() !== kids.join()) { out.push('order'); if (b.go) ok(await call(tok, 'PATCH', `/guilds/${GID}/channels`, want.map((id, position) => ({ id, position }))), 'order'); }
    }
    const forum = (ch.j as J[]).find(q => q.id === (s.ids || {}).rep), fn = '📒' + title('reports-log'); if (forum.name !== fn) { out.push(`${forum.name} → ${fn}`); if (b.go) ok(await call(tok, 'PATCH', `/channels/${forum.id}`, { name: fn }, 'Report bot'), fn); }
    const old = (forum.available_tags || []) as J[], miss = TAGS.filter(t => !(r.ply && t[0][0] === 'g') && !old.some(q => q.name === t[1]));
    if (miss.length) { out.push('labels ' + miss.map(t => t[1]).join(', ')); if (b.go) forum.available_tags = ok(await call(tok, 'PATCH', `/channels/${forum.id}`, { available_tags: [...old, ...miss.map(t => ({ name: t[1], emoji_name: t[2] }))] }, 'Report bot'), 'labels').available_tags; }
    for (const [k, name] of TAGS) { if (r.ply && k[0] === 'g') continue; const q = (forum.available_tags || []).find((z: J) => z.name === name); if (q) n.tags![k] = q.id; }
    const page: Record<string, [string, J]> = { page: ['page', { content: pageText(0, '🚨', 'Make a report', `Attacked, plundered or treated badly by someone from our server? Tap what happened\n\n- Plunders and attacks need a screenshot, and the leaders of that alliance get a message so they can answer\n${r.ply ? `- Attacks and plunders land in <#${forum.id}>, everything else in <#${chanIn(s, 'en', 'ply')}> with one thread per player. Everyone can read both` : `- Everything lands in <#${forum.id}>, where everyone can read it`}\n- For bad behaviour, only the mods see who sent the report`), components: [row(...Object.keys(KIND).map(k => btn('rep_k:' + k, rt('en', KIND[k][1]), 1, KIND[k][0])), btn('rep_g', rt('en', 26), 2, '📝'))] }],
      desk: ['desk', { content: '🔒 **Mod reports**\nEach general report gets a line here with who sent it. Only the mods can see that\n\n🙋 **Help questions**\nWhat people ask with the button in the help channel lands here. Tap Answer and I send it to them in a private message\n\n⛔ **Blacklist**\nAdd or remove players with the button. The list in the blacklist channel updates itself in all 17 languages, and names follow when a player renames', components: [row(btn('rep_bl', 'Manage the blacklist', 1, '⛔'))] }] };
    for (const k in page) { const [c, m] = page[k], body = { ...m, allowed_mentions: none }; if (!n.ch![c]) continue;
      if (n.msgs![k]) { if (b.go) out.push(`${k} page ${(await call(tok, 'PATCH', `/channels/${n.ch![c]}/messages/${n.msgs![k]}`, body)).status}`); continue; }
      out.push('page ' + k); if (!b.go) continue; const q = ok(await call(tok, 'POST', `/channels/${n.ch![c]}/messages`, body), k); n.msgs![k] = String(q.id); await call(tok, 'PUT', `/channels/${n.ch![c]}/pins/${q.id}`); }
    if (b.go) await saveRep(db, n); return { out, rep: n };
  }
  if (b.a === 'reprules') { // once: the rules of the two old complaint channels in every language, under BabelBot's copies, which stayed in English. The texts are in app_kv 'rep376_rules' = { lang: [13 parts] }
    const s = await loadState(db), t = must<J>(await db.from('app_kv').select('v').eq('k', 'rep376_rules').maybeSingle(), 'rules').v as Record<string, string[]>, done: Record<string, string> = { ...((r as J).rules || {}) }, th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), out: J[] = [];
    for (const l in t) for (const [icon, x] of [['💥 S', [0, 2, 3, -1, 5, 6, 7, 8, 9, 12]], ['🐫 P', [1, 2, 3, 4, 5, 10, 11, 8, 12]]] as [string, number[]][]) {
      const k = l + ':' + icon.slice(-1), at = (th.j.threads as J[]).filter(q => q.parent_id === chanIn(s, l, 'rep') && String(q.owner_id) === BABEL && q.name.startsWith(icon)); if (done[k]) continue; if (at.length !== 1 || t[l].length !== 13) { out.push([k, at.length, t[l].length]); continue; }
      const content = x.filter(q => q >= 0).map(q => q < 2 ? `**${t[l][q]}**\n` : q === 5 ? `\n**${t[l][5]}**` : q > 5 && q < 12 ? '- ' + t[l][q] : q === 12 ? '\n' + t[l][q] : t[l][q]).join('\n'); if (!b.go) { out.push([k, content.length]); continue; }
      const m = await call(tok, 'POST', `/channels/${at[0].id}/messages`, { content, allowed_mentions: none, flags: 4096 }); if (!m.ok) { out.push([k, m.status]); continue; } done[k] = String(m.j.id); await saveRep(db, { ...(await loadRep(db)), rules: done } as Rep); }
    return { posted: Object.keys(done).length, out };
  }
  if (b.a === 'repnews') { // a line in announcements in every language about the report page, once. Pings nobody. b.edit = bring the posts that are there up to date
    const s = await loadState(db), news = { ...(r.news || {}) }, todo = langs(s).filter(l => !!news[l] === !!b.edit), text = (l: string) => `🚨 <#${r.ch!.page}>\n${rt(l, 0)}\n\n📒 <#${chanIn(s, l, 'rep')}>${r.ply ? `\n📝 <#${chanIn(s, l, 'ply')}>` : ''}`; if (!b.go) return { todo, sample: text(todo[0] || 'en') };
    let fail = ''; for (const l of todo) { const at = `/channels/${chanIn(s, l, 'ann')}/messages`, m = await call(tok, b.edit ? 'PATCH' : 'POST', at + (b.edit ? '/' + news[l] : ''), { content: text(l), allowed_mentions: none, ...(b.edit ? {} : { flags: 4096 }) }); if (!m.ok) fail ||= `${l}: ${m.status}`; else if (!b.edit) { news[l] = String(m.j.id); await saveRep(db, { ...(await loadRep(db)), news }); } } return { sent: todo.length, fail };
  }
  if (b.a === 'repgtest') { const g = must<J>(await db.from('rep_gen').insert({ gid: GID, by_id: String(b.uid), by_name: '376 Helper', who: 'Test player', who_tag: 'TEST', what: 'Only a test of the report bot, please ignore', when_txt: 'Today', pics: 1 }).select('*').single(), 'report'), pics = await fetchPics([{ url: String(b.pic), size: 1, content_type: 'image/png', filename: 'test.png' }]); await general(tok, db, r, await loadState(db), g, pics || []); return { id: g.id, thread: g.thread }; }
  if (b.a === 'repextra') { // BabelBot's late copies of a thread that was taken away again: b.ids. Each one goes only if it's BabelBot's, sits in a language's report channel, a newer thread with the same name is right beside it, and nobody but BabelBot wrote in it
    const s = await loadState(db), th = (await call(tok, 'GET', `/guilds/${GID}/threads/active`)).j.threads as J[], homes = langs(s).filter(l => l !== 'en').flatMap(l => [chanIn(s, l, 'rep'), chanIn(s, l, 'ply')]), out: J[] = [];
    for (const id of (b.ids || []) as string[]) { const t = th.find(q => q.id === id); if (!t || String(t.owner_id) !== BABEL || !homes.includes(t.parent_id) || !th.some(q => q.parent_id === t.parent_id && q.name === t.name && String(q.owner_id) === BABEL && born(String(q.id)) > born(id))) { out.push([id, 'not a double']); continue; }
      const ms = await call(tok, 'GET', `/channels/${id}/messages?limit=100`); if (!ms.ok || (ms.j as J[]).some(m => !m.webhook_id && String(m.author.id) !== BABEL)) { out.push([id, 'someone wrote here', ms.status]); continue; }
      out.push([id, t.name, (ms.j as J[]).length, b.go ? (await call(tok, 'DELETE', `/channels/${id}`)).status : 'would go']); }
    return { out }; }
  if (b.a === 'repgdrop') { // takes a try away again: its thread in every language, and the mods' line. Only when nothing else is in that thread
    const g = must<J>(await db.from('rep_gen').select('*').eq('gid', GID).eq('id', Number(b.id)).single(), 'report'), s = await loadState(db), th = (await call(tok, 'GET', `/guilds/${GID}/threads/active`)).j.threads as J[], t0 = th.find(q => q.id === g.thread), out: J[] = []; if ((await sameName(db, g)).length > 1) return { err: 'more reports about this player' };
    const del = async (what: string, path: string) => { out.push([what, b.go ? (await call(tok, 'DELETE', path)).status : 'would go']); };
    if (t0) for (const l of langs(s)) for (const t of th.filter(q => [chanIn(s, l, 'rep'), chanIn(s, l, 'ply')].includes(q.parent_id) && (q.id === t0.id || String(q.owner_id) === BABEL && q.name === t0.name && born(String(q.id)) >= born(t0.id)))) await del(`${l} ${t.name}`, `/channels/${t.id}`);
    if (g.card) await del('mods', `/channels/${r.ch!.desk}/messages/${g.card}`); if (b.go) must(await db.from('rep_gen').update({ gid: 'test' }).eq('id', g.id), 'report'); return { out }; }
  throw new Error('unknown op');
}

// ---------- the player list, sent by the daily refresh with a key that lasts a few minutes (app_kv 'rep_key') ----------
export async function repUpload(b: J, tok: string, db: J): Promise<J> {
  const d = must<J>(await db.from('app_kv').select('v').eq('k', 'rep_key').maybeSingle(), 'key'), v = (d && d.v) || {};
  if (typeof v.tok !== 'string' || v.tok.length < 32 || b.rp !== v.tok || !(Date.parse(v.until) > Date.now())) return { err: 'no' };
  if (!Array.isArray(b.rows) || b.rows.length < 200 || b.rows.length > 30000) return { err: 'rows' };
  return await names(tok, db, b.rows);
}
