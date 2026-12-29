// Server 376's report bot. Ellie, 29 Dec 2026: "when there is a plunder report ... a bot that answers questions ... posts them to this chat, and sends a dm to the r5 and r4s of that alliance,
// and prompts them to respond in the chat? ... a log of all the plunders ... a weekly wrap up in another channel", "i also want them to have to upload a pic of the plunder",
// "a seperate page and button for general reports, bad behaviour etc." and a blacklist "where u can select who is blacklisted, and then have it update that post if the player changes their name".
// People: interactions whose custom_id starts with "rep_". Upkeep: ops starting with "rep". Does nothing until app_kv 'rep376' has on: true.
// How a plunder report travels: card with the picture in plunder-log → the bot forwards it into a new post in the reports forum → BabelBot makes the same thread in every language and carries the replies across.
import { big, call, DAPI, GID, LANGS, loadState, P, type State } from './lang.ts';
import { type Ally, allies, byTag, leadsOf, loadHq, md, note, oneLine, parseNick, people, type Person, person, say, tagKey } from './hq.ts';
import { HOMES, rightsFor } from './move.ts';
import { title } from './layout2.ts';
import { REP_LANGS, rt } from './rep-text.ts';
// deno-lint-ignore no-explicit-any
type J = any;
type Rep = { on?: boolean; ch?: Record<string, string>; tags?: Record<string, string>; msgs?: Record<string, string>; black?: Record<string, string[]>; news?: Record<string, string> };
export type Case = { id: number; kind: string; by_id: string; by_name: string; by_tag: string; lang: string; hit: string; who: string; who_tag: string; who_uid: string | null; note: string; pics: number; at: string; card: string | null; thread: string | null;
  thr: Record<string, { t: string; m?: string; last?: string }>; dm: Record<string, string>; told: string | null; answered: string | null; answered_by: string | null; sorted: string | null; sorted_by: string | null; late: string | null };
const MOD = (1n << 3n) | (1n << 28n), PL = '1553485742695776256', R45 = '1553483948309614773', MUTED = '1553493093872042107', BABEL = '1345392991413735434';
const KIND: Record<string, [string, number]> = { sanc: ['🔥', 2], cara: ['🐫', 3], cov: ['🕵️', 4] };
const SIZE = 10 * 1024 * 1024, HOUR = 5; // a bot can't send bigger files; reports per person per hour
const none = { parse: [] };
const must = <X>(r: { data: X; error: J }, what: string): X => { if (r.error) throw new Error(what + ': ' + r.error.message); return r.data; };
const loadRep = async (db: J): Promise<Rep> => { const d = must<J>(await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(), 'rep'); return (d && d.v) || {}; };
const saveRep = async (db: J, r: Rep) => must(await db.from('app_kv').upsert({ k: 'rep376', v: r, updated_at: new Date().toISOString() }), 'rep not saved');
const setC = async (db: J, id: number, x: J) => must(await db.from('rep_case').update(x).eq('id', id), 'report not saved');
const langs = (s: State) => ['en', ...(s.langs || [])].filter(l => REP_LANGS.includes(l));
const chanIn = (s: State, l: string, key: string) => l === 'en' ? (s.ids || {})[key] : ((s.chans || {})[l] || {})[(s.ids || {})[key]];
const linkTo = (ch: string) => `https://discord.com/channels/${GID}/${ch}`;
const btn = (custom_id: string, label: string, style = 2, emoji = '') => ({ type: 2, style, custom_id, label: label.slice(0, 80), ...(emoji ? { emoji: { name: emoji } } : {}) });
const row = (...components: J[]) => ({ type: 1, components });
const tagged = (name: string, tag: string) => `**${md(name)}**${tag ? ` [${md(tag)}]` : ''}`;

// ---------- pictures: Discord's link to an upload stops working after a while, so the bot sends the file again ----------
type Pic = { name: string; type: string; data: Blob };
async function fetchPics(list: J[]): Promise<Pic[] | null> {
  const out: Pic[] = [];
  for (const [n, a] of list.entries()) {
    if (Number(a.size) > SIZE || !/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(String(a.url))) return null;
    const r = await fetch(a.url); if (!r.ok) throw new Error('picture ' + r.status);
    out.push({ name: `${n + 1}-${String(a.filename || 'picture').replace(/[^\w.-]/g, '_').slice(-60)}`, type: String(a.content_type || 'application/octet-stream'), data: await r.blob() });
  }
  return out;
}
async function send(tok: string, ch: string, body: J, pics: Pic[]): Promise<{ ok: boolean; status: number; j: J }> {
  if (!pics.length) return await call(tok, 'POST', `/channels/${ch}/messages`, body);
  for (let t = 0; ; t++) {
    const f = new FormData(); f.set('payload_json', JSON.stringify({ ...body, attachments: pics.map((p, id) => ({ id, filename: p.name })) })); pics.forEach((p, n) => f.set(`files[${n}]`, new Blob([p.data], { type: p.type }), p.name));
    const r = await fetch(`${DAPI}/channels/${ch}/messages`, { method: 'POST', headers: { authorization: 'Bot ' + tok }, body: f }), j = await r.json().catch(() => null);
    if ((r.status === 429 || r.status >= 500) && t < 4) { await new Promise(k => setTimeout(k, Math.min(20e3, ((j && j.retry_after) || t + 1) * 1000 + 100))); continue; }
    return { ok: r.ok, status: r.status, j };
  }
}

// ---------- what a report looks like ----------
export function lines(c: Case, l: string): string { // who did it and who was hit, without a sentence, so names and tags stay as they are in every language
  return `${KIND[c.kind][0]} **${rt(l, KIND[c.kind][1])}** · #${c.id}\n${rt(l, 8)} ${tagged(c.who, c.who_tag)}\n${rt(l, 7)} ${tagged(c.hit, c.by_tag)}`;
}
export function cardText(c: Case, again = 0): string {
  const st = c.sorted ? `✅ Sorted (${md(c.sorted_by || '')})` : c.answered ? `💬 ${md(c.who_tag)} answered (${md(c.answered_by || '')})` : c.late ? '⏰ No answer after 2 hours' : c.told ? '🟡 Waiting for an answer' : '', dm = Object.values(c.dm || {}), no = Object.entries(c.dm || {}).filter(x => x[1] === 'no').map(x => `<@${x[0]}>`);
  return [lines(c, 'en'), `Reported by <@${c.by_id}>`, ...(c.note ? ['> ' + md(c.note).replace(/\n+/g, '\n> ')] : []), ...(again > 1 ? [`-# Report number ${again} about this player in 30 days`] : []),
    ...(c.told ? [`-# ${!dm.length ? `Nobody from ${md(c.who_tag)} is on this server yet` : `${dm.length - no.length} of ${dm.length} leaders got a DM${no.length ? `, ${no.join(' ')} can’t get DMs and got a tag in the thread` : ''}`}`] : []), ...(st ? [st] : [])].join('\n').slice(0, 1990);
}
export const leadersOf = (ps: Person[], al: Ally[], tag: string): Person[] => {
  const a = al.find(x => tagKey(x.tag) === tagKey(tag)); if (!a) return [];
  const boss = ps.filter(p => p.discord_id === a.boss && p.ok), top = [...boss, ...leadsOf(ps, a)];
  return top.length ? top : ps.filter(p => p.ok && p.tag === a.tag && p.rank !== 'M').slice(0, 5);
};
const tagsFor = (r: Rep, c: Case) => [c.kind, c.sorted ? 'done' : c.answered ? 'talk' : 'wait'].map(k => (r.tags || {})[k]).filter(Boolean);
async function refresh(tok: string, r: Rep, c: Case) { // the card in the log and the labels on the English post
  if (c.card) await call(tok, 'PATCH', `/channels/${r.ch!.log}/messages/${c.card}`, { content: cardText(c), components: c.sorted ? [] : [row(btn(`rep_ok:${c.id}`, 'Sorted', 3, '✅'), ...(c.thread ? [{ type: 2, style: 5, label: 'Open the report', url: linkTo(c.thread) }] : []))], allowed_mentions: none });
  if (c.thread) await call(tok, 'PATCH', `/channels/${c.thread}`, { applied_tags: tagsFor(r, c) });
}

// ---------- a new report ----------
async function submit(tok: string, db: J, r: Rep, x: { kind: string; uid: string; name: string; l: string; tag: string; hit: string; who: string; whoTag: string; note: string; files: J[]; id?: number }): Promise<string> {
  const s = await loadState(db), since = new Date(Date.now() - 36e5).toISOString();
  const recent = must<J[]>(await db.from('rep_case').select('id').eq('gid', GID).eq('by_id', x.uid).gte('at', since).limit(50), 'reports'); if (recent.length >= HOUR) return rt(x.l, 15);
  const pics = await fetchPics(x.files); if (!pics || !pics.length) return rt(x.l, 14);
  const al = await allies(db), known = (t: string) => (al.find(a => tagKey(a.tag) === tagKey(t)) || { tag: oneLine(t, 8) }).tag, whoTag = known(x.whoTag), city = must<J[]>(await db.from('rep_city').select('uid').eq('gid', GID).eq('k', tagKey(x.who)).limit(2), 'players');
  const c = must<Case>(await db.from('rep_case').insert({ ...(x.id ? { id: x.id } : {}), gid: GID, kind: x.kind, by_id: x.uid, by_name: x.name, by_tag: known(x.tag), lang: x.l, hit: x.hit, who: x.who, who_tag: whoTag, who_uid: city.length === 1 ? city[0].uid : null, note: x.note, pics: pics.length }).select('*').single(), 'report');
  const month = must<Case[]>(await db.from('rep_case').select('*').eq('gid', GID).gte('at', new Date(Date.now() - 30 * 864e5).toISOString()).limit(2000), 'reports'), again = month.filter(y => sameWho(y, c)).length;
  const card = await send(tok, r.ch!.log, { content: cardText(c, again), allowed_mentions: none }, pics); if (!card.ok) throw new Error(`card: ${card.status} ${JSON.stringify(card.j).slice(0, 200)}`);
  await setC(db, c.id, { card: String(card.j.id) });
  const head = `${KIND[c.kind][0]} ${rt('en', KIND[c.kind][1])}, report #${c.id}`, th = await call(tok, 'POST', `/channels/${chanIn(s, 'en', 'rep')}/threads`, { name: `#${c.id} ${KIND[c.kind][0]} ${c.who} [${c.who_tag}]`.slice(0, 100), auto_archive_duration: 10080, applied_tags: tagsFor(r, c), message: { content: head, allowed_mentions: none } });
  if (!th.ok) throw new Error(`thread: ${th.status} ${JSON.stringify(th.j).slice(0, 200)}`);
  await setC(db, c.id, { thread: String(th.j.id) });
  await call(tok, 'POST', `/channels/${th.j.id}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: r.ch!.log, message_id: String(card.j.id) } });
  return rt(x.l, leadersOf(await people(db), al, whoTag).length ? 12 : 13, { n: c.id, t: md(whoTag), c: `<#${chanIn(s, x.l, 'rep') || chanIn(s, 'en', 'rep')}>` });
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
  let told = 0, answers = 0, waits = 0;
  // BabelBot keeps the number in the name of its thread; if it didn't, the one it made right after ours
  const find = (c: Case, l: string) => { if (l === 'en') return c.thread!; const kids = act.filter(t => t.parent_id === chanIn(s, l, 'rep') && String(t.owner_id) === BABEL && born(t.id) >= born(c.thread!)), n = kids.find(t => new RegExp(`#\\s?${c.id}(?!\\d)`).test(t.name)); if (n) return String(n.id);
    const near = kids.filter(t => !/#\s?\d/.test(t.name) && born(t.id) - born(c.thread!) < 6e4).sort((x, y) => born(x.id) - born(y.id))[0]; return near ? String(near.id) : ''; };
  for (const c of open.filter(x => !x.told).slice(0, 5)) {
    const age = Date.now() - Date.parse(c.at); if (age < 45e3) { waits++; continue; }
    const top = leadersOf(ps, al, c.who_tag), need = [...new Set(['en', c.lang, ...top.map(p => lang(p.discord_id))])], at = Object.fromEntries(need.map(l => [l, find(c, l)]));
    if (need.some(l => !at[l]) && age < 8 * 6e4) { waits++; continue; } // BabelBot is still at it
    c.told = new Date().toISOString(); await setC(db, c.id, { told: c.told }); // saved before anything is sent: nobody gets it twice
    for (const l of langs(s)) { if (!need.includes(l)) { const t = find(c, l); if (t) c.thr[l] = { t, last: t }; continue; } // BabelBot's copy has the text and the picture; only watched for answers
      const mine = top.filter(p => lang(p.discord_id) === l), to = at[l] || chanIn(s, l, 'rep'); if (!to) continue;
      const m = await call(tok, 'POST', `/channels/${to}/messages`, { content: [...(at[l] ? [] : [lines(c, l)]), ...(mine.length ? [`${mine.map(p => `<@${p.discord_id}>`).join(' ')} ${rt(l, 16)}`] : top.length || l !== 'en' ? [] : [`-# Nobody from ${md(c.who_tag)} is on this server yet`]), `-# ${rt(l, 29)}`].join('\n'),
        components: [row(btn(`rep_ok:${c.id}`, rt(l, 19), 3, '✅'))], allowed_mentions: { parse: [], users: mine.map(p => p.discord_id) } });
      if (m.ok) c.thr[l] = { t: to, m: String(m.j.id), last: String(m.j.id) };
    }
    for (const p of top) {
      const l = lang(p.discord_id), d = await call(tok, 'POST', '/users/@me/channels', { recipient_id: p.discord_id });
      const m = d.ok ? await call(tok, 'POST', `/channels/${d.j.id}/messages`, { content: `**376 Helper** · Server 376\n${rt(l, 17)}\n\n${lines(c, l)}\n\n${rt(l, 16)}`, components: [row({ type: 2, style: 5, label: rt(l, 18), url: linkTo(at[l] || chanIn(s, l, 'rep') || c.thread!) })], allowed_mentions: none }) : d;
      c.dm[p.discord_id] = m.ok ? 'ok' : 'no';
    }
    await setC(db, c.id, { thr: c.thr, dm: c.dm }); await refresh(tok, r, c); told++;
    // BabelBot's "couldn't translate" notes under our own post say nothing useful
    const q = await call(tok, 'GET', `/channels/${c.thread}/messages?limit=20`); if (q.ok) for (const m of q.j as J[]) if (String(m.author.id) === BABEL && !m.content && (m.embeds || []).some((e: J) => /failed/i.test(String(e.title || '')))) await call(tok, 'DELETE', `/channels/${c.thread}/messages/${m.id}`);
  }
  for (const c of open.filter(x => x.told)) {
    const theirs = ps.filter(p => p.ok && tagKey(p.tag) === tagKey(c.who_tag)); if (!theirs.length) continue; let by = '', moved = false;
    for (const l in c.thr) { const x = c.thr[l], t = act.find(y => y.id === x.t); if (!t || !t.last_message_id || big(t.last_message_id) <= big(x.last || '0')) continue;
      const m = await call(tok, 'GET', `/channels/${x.t}/messages?after=${x.last}&limit=100`); if (!m.ok) continue; x.last = String(t.last_message_id); moved = true;
      const hit = (m.j as J[]).find(y => !y.webhook_id && theirs.some(p => p.discord_id === String(y.author.id))); if (hit) by ||= theirs.find(p => p.discord_id === String(hit.author.id))!.name; }
    if (by) { c.answered = new Date().toISOString(); c.answered_by = by; answers++; await setC(db, c.id, { answered: c.answered, answered_by: by, thr: c.thr }); await refresh(tok, r, c); }
    else { if (moved) await setC(db, c.id, { thr: c.thr });
      if (!c.late && Date.now() - Date.parse(c.told!) > 72e5) { c.late = new Date().toISOString(); await setC(db, c.id, { late: c.late }); await refresh(tok, r, c); } } // 376's own rules give leaders two hours to answer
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
export type Black = { id: number; uid: string | null; name: string; tag: string; why: string; old: string[]; draft: boolean; at: string; off_at: string | null };
const listed = async (db: J): Promise<Black[]> => (must<Black[]>(await db.from('rep_black').select('*').eq('gid', GID).eq('draft', false).is('off_at', null).order('id').limit(500), 'blacklist'));
export function blackText(xs: Black[], blocked: string[], l: string): string[] {
  const out = [`⛔ **${rt(l, 27)}**\n`]; for (const x of [...blocked.map(t => `• 🛡️ **${md(t)}**`), ...xs.map(b => `• ${tagged(b.name, b.tag)}${b.old.length ? ` (${rt(l, 28)} ${b.old.slice(-3).map(md).join(', ')})` : ''}${b.why ? ' · ' + md(b.why) : ''}`)])
    if ((out[out.length - 1] + '\n' + x).length > 1900) out.push(x); else out[out.length - 1] += '\n' + x;
  return out;
}
export async function blackPage(tok: string, db: J): Promise<J> { // the bot's own list in the blacklist channel of every language. Nothing is posted before the first name is on it
  const r = await loadRep(db), s = await loadState(db), xs = await listed(db), all = { ...(r.black || {}) }; let posts = 0, fail = 0;
  if (!xs.length && !Object.keys(all).length) return { empty: true };
  const blocked = (await allies(db)).filter(a => a.blocked).map(a => a.tag);
  for (const l of langs(s)) { const ch = chanIn(s, l, 'black'); if (!ch) continue; const text = blackText(xs, blocked, l), ids = [...(all[l] || [])];
    for (const [n, content] of text.entries()) { let q = ids[n] ? await call(tok, 'PATCH', `/channels/${ch}/messages/${ids[n]}`, { content, allowed_mentions: none }) : null;
      if (!q || q.status === 404) { q = await call(tok, 'POST', `/channels/${ch}/messages`, { content, allowed_mentions: none, flags: 4096 }); if (q.ok) ids[n] = String(q.j.id); } if (q.ok) posts++; else fail++; }
    for (const id of ids.splice(text.length)) await call(tok, 'DELETE', `/channels/${ch}/messages/${id}`); all[l] = ids; } // only the list's own extra posts
  const now = await loadRep(db); now.black = all; await saveRep(db, now); return { posts, fail };
}
// names from the tracker: rows = [uid, name, tag, might, sanctuary]. Follows blacklisted players by their number
export async function names(tok: string, db: J, rows: J[][]): Promise<J> {
  const at = new Date().toISOString(), xs = rows.filter(x => /^\d{3,20}$/.test(String(x[0])) && x[1]).map(x => ({ gid: GID, uid: String(x[0]), name: oneLine(x[1], 40), k: tagKey(x[1]), tag: oneLine(x[2] || '', 12), might: Math.round(Number(x[3]) || 0), sanct: Math.round(Number(x[4]) || 0), seen: at }));
  for (let n = 0; n < xs.length; n += 1000) must(await db.from('rep_city').upsert(xs.slice(n, n + 1000)), 'players not saved');
  const by = new Map(xs.map(x => [x.uid, x])), out: string[] = []; const h = await loadHq(db);
  for (const b of await listed(db)) {
    let x = b.uid ? by.get(b.uid) : undefined; const same = b.uid ? [] : xs.filter(y => tagKey(y.name) && tagKey(y.name) === tagKey(b.name)); if (!b.uid && same.length === 1) x = same[0]; if (!x) continue;
    if (x.name === b.name && x.tag === b.tag && b.uid) continue;
    must(await db.from('rep_black').update({ uid: x.uid, name: x.name, tag: x.tag, old: x.name !== b.name && b.uid ? [...b.old, b.name].slice(-10) : b.old }).eq('id', b.id), 'blacklist not saved');
    if (x.name !== b.name && b.uid) { out.push(`${b.name} → ${x.name}`); await note(tok, h, `⛔ ${md(b.name)} is now called ${md(x.name)}${x.tag ? ` [${md(x.tag)}]` : ''}. The blacklist is updated`); }
    else if (b.uid) { out.push(`${x.name}: ${b.tag || '-'} → ${x.tag || '-'}`); await note(tok, h, `⛔ ${md(x.name)} moved from ${md(b.tag) || 'no alliance'} to ${md(x.tag) || 'no alliance'}`); }
    else out.push(`${x.name}: found on the tracker`);
  }
  return { players: xs.length, changed: out, page: out.length ? await blackPage(tok, db) : undefined };
}

// ---------- someone taps something ----------
export async function repInteraction(i: J, getTok: () => Promise<string>, db: J, later: (p: Promise<unknown>) => void): Promise<J> {
  const uid = String((i.member && i.member.user && i.member.user.id) || ''), [id, x = '', y = '', z = ''] = String((i.data && i.data.custom_id) || '').split(':'), v: string[] = ((i.data && i.data.values) || []).map(String), have: string[] = ((i.member && i.member.roles) || []).map(String);
  const reply = (content: string, components: J[] = []) => ({ type: 4, data: { content, flags: 64, components, allowed_mentions: none } }), swap = (content: string, components: J[] = []) => ({ type: 7, data: { content, components, allowed_mentions: none } });
  if (String(i.guild_id) !== GID || !/^\d{5,25}$/.test(uid)) return reply('Sorry, I don’t know that one');
  // forms have to be there within three seconds, so they don't wait for the database: the language comes with the button, or has a second to be found
  const form = ['rep_al', 'rep_g', 'rep_ba'].includes(id), mod = !!(big(i.member.permissions) & MOD), myName = String(i.member.nick || i.member.user.global_name || i.member.user.username);
  const mine = (async () => { const { data } = await db.from('lang_pick').select('lang').eq('gid', GID).eq('discord_id', uid).maybeSingle(); return data && LANGS[data.lang] ? String(data.lang) : 'en'; })().catch(() => 'en');
  const loc = String(i.locale || 'en').slice(0, 2), l = LANGS[z] ? z : form ? await Promise.race([mine, new Promise<string>(k => setTimeout(() => k(REP_LANGS.includes(loc) ? loc : 'en'), 1100))]) : await mine;
  const [r, tok] = form ? [{} as Rep, ''] : await Promise.all([loadRep(db), getTok()]); if (!form && !r.on && !mod) return reply('⏳ This isn’t open yet, try again soon');
  const finish = (fn: () => Promise<string | { text: string; rows?: J[] }>, update = false) => { later((async () => { let q: string | { text: string; rows?: J[] };
    try { q = await fn(); } catch (e) { console.error(e); q = 'Something went wrong, please try again in a minute'; } const o = typeof q === 'string' ? { text: q } : q;
    await call(tok, 'PATCH', `/webhooks/${i.application_id}/${i.token}/messages/@original`, { content: o.text, components: o.rows || [], allowed_mentions: none }); })()); return update ? { type: 6 } : { type: 5, data: { flags: 64 } }; };
  // forms: every box sits in a labelled frame, and the answers come back the same way
  const box = (label: string, component: J) => ({ type: 18, label: label.slice(0, 45), component }), text = (custom_id: string, max: number, o: J = {}) => { const { value, ...q } = o; return { type: 4, custom_id, style: 1, required: true, min_length: q.required === false ? 0 : 1, max_length: max, ...q, ...(value ? { value: String(value).slice(0, max) } : {}) }; };
  const got: Record<string, J> = {}; const walk = (q: J) => { if (Array.isArray(q)) q.forEach(walk); else if (q && typeof q === 'object') { if (q.custom_id) got[q.custom_id] = q; walk(q.components); walk(q.component); } }; if (i.type === 5) walk(i.data.components);
  const field = (k: string, max: number, many = false) => many ? String((got[k] && got[k].value) || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : oneLine(got[k] && got[k].value, max);
  const files = (k: string): J[] => ((got[k] && got[k].values) || []).map((q: string) => ((i.data.resolved || {}).attachments || {})[q]).filter(Boolean);
  if (['rep_k', 'rep_al', 'rep_m', 'rep_g', 'rep_gm'].includes(id) && (have.includes(MUTED) || !mod && !have.includes(PL) && !have.includes(R45))) return reply(have.includes(MUTED) ? 'You can’t do this while you’re muted' : '👋 start-here');

  // ----- plunder report: what happened → which alliance → the form -----
  if (id === 'rep_k' && KIND[x]) {
    const al = byTag((await allies(db)).filter(a => a.rank < 900).slice(0, 100)), rows: J[] = [];
    for (let n = 0; n < al.length; n += 25) { const part = al.slice(n, n + 25); rows.push(row({ type: 3, custom_id: `rep_al:${x}:${n}:${l}`, placeholder: `${part[0].tag} … ${part[part.length - 1].tag}`, options: part.map(a => ({ label: a.tag, value: a.tag })) })); }
    rows.push(row(btn(`rep_al:${x}:none:${l}`, say(l, 2)))); return reply(`${KIND[x][0]} **${rt(l, 5)}**`, rows.slice(-5));
  }
  if (id === 'rep_al' && KIND[x]) {
    const t = y === 'none' ? '?' : v[0] || '?', me = parseNick(myName) || { tag: '', name: myName };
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
      const m = await send(tok, r.ch!.log, { content: '🧪 **Test, nobody was told**\n' + cardText({ id: 0, by_id: uid, by_tag: tag, hit, who, who_tag: whoTag, note: rp.note, kind: x, dm: {} } as unknown as Case), allowed_mentions: none }, pics); if (!m.ok) throw new Error('test card: ' + m.status);
      return { text: `✅ It works. This was only a test, so nobody was told. Your report is in <#${r.ch!.log}>\n\nReady to open the reports for everyone?`, rows: big(i.member.permissions) & 8n ? [row(btn('rep_open', 'Open it for everyone', 3, '🚀'))] : [] }; });
  }
  if (id === 'rep_ok') {
    const c = must<Case | null>(await db.from('rep_case').select('*').eq('gid', GID).eq('id', Number(x) || 0).maybeSingle(), 'report'), me = await person(db, uid); if (!c) return reply('That report is gone');
    if (!(mod || c.by_id === uid || !!me && me.ok && !!me.tag && me.rank !== 'M' && tagKey(me.tag) === tagKey(c.by_tag))) return reply(rt(l, 20));
    return finish(async () => {
      if (!c.sorted) { c.sorted = new Date().toISOString(); c.sorted_by = me ? me.name : myName; await setC(db, c.id, { sorted: c.sorted, sorted_by: c.sorted_by }); await refresh(tok, r, c);
        for (const [q, t] of Object.entries(c.thr)) if (t.m) await call(tok, 'PATCH', `/channels/${t.t}/messages/${t.m}`, { content: `✅ ${rt(q, 19)} (${md(c.sorted_by)})`, components: [], allowed_mentions: none }); }
      return `✅ ${rt(l, 19)} · #${c.id}`; });
  }

  // ----- general report: only the mods see it -----
  if (id === 'rep_g') return { type: 9, data: { custom_id: 'rep_gm', title: rt(l, 26).slice(0, 45), components: [box(rt(l, 21), text('who', 60)), box(rt(l, 11), text('tag', 8, { required: false })), box(rt(l, 22), text('what', 1200, { style: 2 })), box(rt(l, 23), text('when', 80, { required: false })), box(rt(l, 24), { type: 19, custom_id: 'pic', min_values: 0, max_values: 10, required: false })] } };
  if (id === 'rep_gm') {
    const fs = files('pic'), who = field('who', 60), what = field('what', 1200, true); if (!who || !what) return reply(rt(l, 22)); if (fs.some(f => Number(f.size) > SIZE)) return reply(rt(l, 14));
    return finish(async () => {
      const recent = must<J[]>(await db.from('rep_gen').select('id').eq('gid', GID).eq('by_id', uid).gte('at', new Date(Date.now() - 36e5).toISOString()).limit(50), 'reports'); if (recent.length >= HOUR) return rt(l, 15);
      const pics = await fetchPics(fs); if (!pics) return rt(l, 14);
      const g = must<J>(await db.from('rep_gen').insert({ gid: GID, by_id: uid, by_name: myName, who, who_tag: field('tag', 8), what, when_txt: field('when', 80), pics: pics.length }).select('*').single(), 'report');
      const m = await send(tok, r.ch!.desk, { content: genText(g), components: [row(btn(`rep_gok:${g.id}`, 'Sorted', 3, '✅'))], allowed_mentions: none }, pics); if (!m.ok) throw new Error(`general: ${m.status} ${JSON.stringify(m.j).slice(0, 200)}`);
      must(await db.from('rep_gen').update({ card: String(m.j.id) }).eq('id', g.id), 'report'); return rt(l, 25); });
  }
  if (id === 'rep_gok') { if (!mod) return reply('Only a mod can do this'); const g = must<J>(await db.from('rep_gen').select('*').eq('gid', GID).eq('id', Number(x) || 0).maybeSingle(), 'report'); if (!g) return reply('That report is gone');
    if (!g.sorted) { g.sorted = new Date().toISOString(); g.sorted_by = myName; must(await db.from('rep_gen').update({ sorted: g.sorted, sorted_by: myName }).eq('id', g.id), 'report'); } return swap(genText(g)); }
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
    must(await db.from('rep_black').update({ off_at: new Date().toISOString(), off_by: myName }).eq('id', b.id), 'blacklist not saved'); await blackPage(tok, db); await note(tok, await loadHq(db), `✅ ${md(myName)} took ${tagged(b.name, b.tag)} off the blacklist`); return `✅ ${tagged(b.name, b.tag)} is off the blacklist`; }, true);
  return reply('Sorry, I don’t know that one');
}
const genText = (g: J) => [`📝 **General report ${g.id}**`, `About ${tagged(g.who, g.who_tag)}`, `From <@${g.by_id}> (${md(g.by_name)})`, ...(g.when_txt ? ['When: ' + md(g.when_txt)] : []), '> ' + md(g.what).replace(/\n+/g, '\n> '), ...(g.sorted ? [`✅ Sorted (${md(g.sorted_by || '')})`] : [])].join('\n').slice(0, 1990);

// ---------- upkeep (called with the secret only) ----------
export const pageText = (n: number, icon: string, head: string, more: string) => `${icon} **${head}**\n${more}\n\n${REP_LANGS.filter(l => l !== 'en').map(l => `${LANGS[l].flag} ${rt(l, n)}`).join('\n')}`;
const CH: Record<string, { name: string; cat: string; topic: string; see: string }> = {
  page: { name: '🚨' + title('report-a-plunder'), cat: 'server', topic: 'Attacked or plundered by someone from 376? Report it here', see: 'PR' }, gen: { name: '📝' + title('general-reports'), cat: 'server', topic: 'Report bad behaviour. Only the mods see it', see: 'PR' },
  log: { name: '📒' + title('plunder-log'), cat: 'leaders', topic: 'Every plunder report and whether it’s sorted', see: 'LF' }, wrap: { name: '📊' + title('weekly-wrap-up'), cat: 'leaders', topic: 'Every Monday: who was reported, and who hasn’t answered', see: 'LF' },
  desk: { name: '🔒' + title('mod-reports'), cat: 'mods', topic: 'General reports and the blacklist, for mods only', see: '' } };
const TAGS: [string, string, string][] = [['sanc', 'Sanctuary attack', '🔥'], ['cara', 'Caravan plunder', '🐫'], ['cov', 'Covert Ops plunder', '🕵️'], ['wait', 'Waiting for answer', '🟡'], ['talk', 'Answered', '💬'], ['done', 'Sorted', '✅']];
export async function repOp(b: J, tok: string, db: J): Promise<J> {
  const r = await loadRep(db);
  if (b.a === 'repstate') return { rep: r };
  if (b.a === 'repset') { const n = { ...r, ...b.set }; await saveRep(db, n); return { rep: n }; }
  if (b.a === 'repdue') return await due(tok, db, !!b.force);
  if (b.a === 'reptest' && b.clear) { // takes the test report away again: only the threads that carry its number
    const c = must<Case>(await db.from('rep_case').select('*').eq('id', 900001).single(), 'test'), out: J[] = [], th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), s = await loadState(db), homes = langs(s).map(l => chanIn(s, l, 'rep'));
    for (const t of (th.j.threads as J[]).filter(q => homes.includes(q.parent_id) && q.name.startsWith('#900001 '))) out.push((await call(tok, 'DELETE', `/channels/${t.id}`)).status);
    if (c.card) out.push((await call(tok, 'DELETE', `/channels/${r.ch!.log}/messages/${c.card}`)).status); must(await db.from('rep_case').update({ gid: 'test' }).eq('id', 900001), 'test'); return { out }; }
  if (b.a === 'reptest') return { said: await submit(tok, db, r, { kind: 'cara', uid: String(b.uid), name: '376 Helper', l: 'en', tag: 'TEST', hit: 'Test player', who: 'Test', whoTag: 'TEST', note: 'Only a test of the report bot, please ignore', files: [{ url: String(b.pic), size: 1, content_type: 'image/png', filename: 'test.png' }], id: 900001 }) };
  if (b.a === 'repuntest') { // takes the 🧪 cards out of the log: tries from before the reports were open
    const m = await call(tok, 'GET', `/channels/${r.ch!.log}/messages?limit=100`), me = await call(tok, 'GET', '/users/@me'); if (!m.ok || !me.ok) throw new Error('log: ' + m.status);
    const xs = (m.j as J[]).filter(q => q.author.id === me.j.id && String(q.content).startsWith('🧪')), out: J[] = []; for (const q of xs) out.push([q.id, String(q.content).slice(0, 300), b.go ? (await call(tok, 'DELETE', `/channels/${r.ch!.log}/messages/${q.id}`)).status : 'would go']); return { out, inLog: m.j.length }; }
  if (b.a === 'repblack') return await blackPage(tok, db);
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
    for (const k in CH) { const c = CH[k], see = b.open || k === 'desk' ? c.see : '', ow = rightsFor(see, '', g, [], self, BABEL).filter(q => q.id !== BABEL), was = (ch.j as J[]).find(q => q.id === n.ch![k]);
      if (!was) { out.push('new ' + c.name); if (b.go) { n.ch![k] = String(ok(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: c.name, type: 0, topic: c.topic, parent_id: HOMES[c.cat], permission_overwrites: ow }, 'Report bot'), c.name).id); await saveRep(db, n); } }
      else if (b.open && !was.permission_overwrites.some((q: J) => q.id === PL || q.id === g.L)) { if (!c.see) continue; out.push('open ' + c.name); if (b.go) ok(await call(tok, 'PATCH', `/channels/${was.id}`, { permission_overwrites: ow }, 'Report bot'), c.name); } }
    { // the two report pages stand around the reports forum
      const rep = String((s.ids || {}).rep), kids = (ch.j as J[]).filter(q => q.parent_id === HOMES.server).sort((p, q) => p.position - q.position || (big(p.id) < big(q.id) ? -1 : 1)).map(q => String(q.id)), rest = kids.filter(q => q !== n.ch!.page && q !== n.ch!.gen), k = rest.indexOf(rep), want = [...rest.slice(0, k), n.ch!.page, rep, n.ch!.gen, ...rest.slice(k + 1)];
      if (k >= 0 && n.ch!.page && n.ch!.gen && kids.includes(n.ch!.page) && kids.includes(n.ch!.gen) && want.join() !== kids.join()) { out.push('order'); if (b.go) ok(await call(tok, 'PATCH', `/guilds/${GID}/channels`, want.map((id, position) => ({ id, position }))), 'order'); }
    }
    const forum = (ch.j as J[]).find(q => q.id === (s.ids || {}).rep), old = (forum.available_tags || []) as J[], miss = TAGS.filter(t => !old.some(q => q.name === t[1]));
    if (miss.length) { out.push('labels ' + miss.map(t => t[1]).join(', ')); if (b.go) forum.available_tags = ok(await call(tok, 'PATCH', `/channels/${forum.id}`, { available_tags: [...old, ...miss.map(t => ({ name: t[1], emoji_name: t[2] }))] }, 'Report bot'), 'labels').available_tags; }
    for (const [k, name] of TAGS) { const q = (forum.available_tags || []).find((z: J) => z.name === name); if (q) n.tags![k] = q.id; }
    const page: Record<string, [string, J]> = { page: ['page', { content: pageText(0, '🚨', 'Report a plunder or attack', 'Attacked or plundered by someone from our server? Tap what happened. You’ll need a screenshot. The report goes into the reports chat, and the leaders of that alliance get a message so they can answer there'), components: [row(...Object.keys(KIND).map(k => btn('rep_k:' + k, rt('en', KIND[k][1]), 1, KIND[k][0])))] }],
      gen: ['gen', { content: pageText(1, '📝', 'General reports', 'Report bad behaviour here and add screenshots if you have them. Only the mods can see it'), components: [row(btn('rep_g', rt('en', 26), 1, '📝'))] }],
      desk: ['desk', { content: '🔒 **Mod reports**\nGeneral reports land here. Only mods can see this channel\n\n⛔ **Blacklist**\nAdd or remove players with the button. The list in the blacklist channel updates itself in all 17 languages, and names follow when a player renames', components: [row(btn('rep_bl', 'Manage the blacklist', 1, '⛔'))] }] };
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
  if (b.a === 'repnews') { // once: a line in announcements in every language about the two new pages. Pings nobody
    const s = await loadState(db), news = { ...(r.news || {}) }, todo = langs(s).filter(l => !news[l]), text = (l: string) => `🚨 <#${r.ch!.page}>\n${rt(l, 0)}\n\n📝 <#${r.ch!.gen}>\n${rt(l, 1)}`; if (!b.go) return { todo, sample: text(todo[0] || 'en') };
    let fail = ''; for (const l of todo) { const m = await call(tok, 'POST', `/channels/${chanIn(s, l, 'ann')}/messages`, { content: text(l), allowed_mentions: none, flags: 4096 }); if (m.ok) { news[l] = String(m.j.id); await saveRep(db, { ...(await loadRep(db)), news }); } else fail ||= `${l}: ${m.status}`; } return { sent: todo.length, fail };
  }
  throw new Error('unknown op');
}

// ---------- the player list, sent by the daily refresh with a key that lasts a few minutes (app_kv 'rep_key') ----------
export async function repUpload(b: J, tok: string, db: J): Promise<J> {
  const d = must<J>(await db.from('app_kv').select('v').eq('k', 'rep_key').maybeSingle(), 'key'), v = (d && d.v) || {};
  if (typeof v.tok !== 'string' || v.tok.length < 32 || b.rp !== v.tok || !(Date.parse(v.until) > Date.now())) return { err: 'no' };
  if (!Array.isArray(b.rows) || b.rows.length < 200 || b.rows.length > 30000) return { err: 'rows' };
  return await names(tok, db, b.rows);
}
