// The Server 376 tidy-up of 29 Dec 2026 (Blue: "i dont want any info gone. put all the chats ... under an archived english category").
// Every step says what it would do; it only does it with go: true, and every step is safe to run again.
import { allTwins, BABEL_ALLOW, big, call, effective, GID, isOurs, loadState, P, saveState, SELF_ALLOW } from './lang.ts';
import { hqOp, loadHq } from './hq.ts';
import { CATS2, EN_CATS, GROUPS2, LAYOUT, small, title } from './layout2.ts';
import { announcement, archiveNote, askLine, HOME_INTRO, INDEX, intro, INTROS, SWALLOWED } from './texts.ts';
// deno-lint-ignore no-explicit-any
type J = any;
type Ow = { id: string; type: number; allow: string; deny: string };
const PL = '1553485742695776256', R45 = '1553483948309614773', MUTED = '1553493093872042107';
const TALK = P.SEND | P.PUBTHR | P.PRIVTHR | P.SENDTHR;
// the English categories that are kept, under their new names
export const HOMES: Record<string, string> = { server: '1553468158667661322', reports: '1587998946419023952', guides: '1553473987844251748', leaders: '1553468158667661326', chat: '1553475233485299862', mods: '1570843642019709060', archive: '1564390484279955526' };
// what goes to the archive, and the channel (key in layout2, or home / page) that takes over
export const ARCHIVE: Record<string, string> = { '1553474129212997667': 'guide', '1577707686957551736': 'guide', '1579553658952097953': 'guide', '1580194513396301884': 'guide', '1553474240978747412': 'gen', '1575256210876276746': 'gen',
  '1582858712656257045': 'lead', '1583197595466211379': 'lead', '1583197716421414952': 'vote', '1579950321453633576': 'lead', '1565794525820100668': 'ann', '1553506760042741861': 'home', '1564514042779795546': 'rep', '1565415253938929785': 'rep', '1570834728163090593': 'rep',
  '1580487410549129306': 'black', '1553473012555055155': 'gen', '1553521902721703946': 'gen', '1553475330776244305': 'fun', '1566597866963734528': 'fun', '1566601825166036992': 'fun', '1578804044775039057': 'fun', '1582405634530349148': 'lead',
  '1570848402714009683': 'rep', '1570849271870390412': 'rep', '1570866481980514335': 'rep', '1582858937684983951': 'note' };
// new English channels that aren't translated
const EXTRA: Record<string, { name: string; cat: string; topic: string }> = {
  page: { name: '🛡️' + title('representatives'), cat: 'server', topic: 'Who speaks for each alliance' }, req: { name: '🙋' + title('access-requests'), cat: 'leaders', topic: 'New people waiting for a yes from their alliance' }, log: { name: '' + title('mods-log'), cat: 'mods', topic: 'What the bot changed, for mods only' } };
type Mv = { groups?: Record<string, string>; made?: Record<string, string>; bak?: Record<string, number>; snap?: number; posted?: Record<string, string> };
const loadMv = async (db: J): Promise<Mv> => { const { data, error } = await db.from('app_kv').select('v').eq('k', 'mv376').maybeSingle(); if (error) throw new Error(error.message); return (data && data.v) || {}; };
const put = async (db: J, k: string, v: J) => { const { error } = await db.from('app_kv').upsert({ k, v, updated_at: new Date().toISOString() }); if (error) throw new Error(k + ' not saved: ' + error.message); };
const o = (id: string, a: bigint, d: bigint, type = 0): Ow => ({ id, type, allow: String(a), deny: String(d) });
// the rights of a channel that only some groups may open. Bots and mod roles keep the rules they have there
export function rightsFor(see: string, talk: string, ids: Record<string, string>, old: Ow[], self: string, babel: string, reply = ''): Ow[] {
  const mine = new Set([GID, MUTED, self, babel, ...Object.values(ids), '1582413512066736279', '1582858169519181885']), all = [...new Set([...see, ...talk])];
  return [o(GID, 0n, P.VIEW | TALK), o(MUTED, 0n, P.REACT | P.SEND | P.SENDTHR), ...all.map(g => o(ids[g], P.VIEW | P.HIST | (talk.includes(g) ? TALK : reply.includes(g) ? P.SENDTHR : 0n), 0n)),
    o(self, SELF_ALLOW | 1n << 28n, 0n), o(babel, BABEL_ALLOW, 0n), ...old.filter(x => x.type === 0 && !mine.has(x.id))];
}
// read only for everyone who could write, open to exactly the same people. Our own per-person rules go: 'named' = people whose invite we had swapped, they get it back
export function archived(ow: Ow[], bots: string[], named: string[]): Ow[] {
  const out = ow.filter(x => !(x.type === 1 && isOurs(x) && !named.includes(x.id))).map(x => x.type === 1 && isOurs(x) ? o(x.id, P.VIEW, 0n, 1) : bots.includes(x.id) ? x : { ...x, allow: String(big(x.allow) & ~TALK), deny: String(x.id === GID ? big(x.deny) | TALK : big(x.deny)) });
  return out.some(x => x.id === GID) ? out : [o(GID, 0n, TALK), ...out];
}

export const readOnly = (ow: Ow[], bots: string[]): Ow[] => { const n = ow.map(x => bots.includes(x.id) ? x : { ...x, allow: String(big(x.allow) & ~TALK), deny: String(x.id === GID ? big(x.deny) | TALK : big(x.deny)) }); return n.some(x => x.id === GID) ? n : [o(GID, 0n, TALK), ...n]; };
export async function mvOp(b: J, tok: string, db: J): Promise<J> {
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
  const t0 = Date.now(), left = () => 90e3 - (Date.now() - t0), go = !!b.go, m = await loadMv(db), s = await loadState(db);
  const read = async () => { const ch = await call(tok, 'GET', `/guilds/${GID}/channels`), ro = await call(tok, 'GET', `/guilds/${GID}/roles`), me = await call(tok, 'GET', '/users/@me'); if (!ch.ok || !ro.ok || !me.ok) throw new Error(`can’t read the server (${ch.status}/${ro.status}/${me.status})`);
    const roles = ro.j as J[], self = roles.find(r => r.tags && r.tags.bot_id === String(me.j.id)), babel = roles.find(r => r.tags && r.tags.bot_id === '1345392991413735434'); if (!self || !babel) throw new Error('bot role missing');
    return { ch: ch.j as J[], roles, self: self.id as string, babel: babel.id as string, bots: roles.filter(r => r.tags && r.tags.bot_id).map(r => String(r.id)) }; };
  const must = (r: { ok: boolean; status: number; j: J }, what: string) => { if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
  const rows = (x: Ow[]) => x.map(y => `${y.type}:${y.id}:${big(y.allow)}:${big(y.deny)}`).sort().join(' ');
  if (a === 'mvsnap') { // the whole server as it was, once, so anything can be put back
    if (m.snap) return { already: m.snap };
    const w = await read(), picks = (await db.from('lang_pick').select('discord_id, lang, hid, named').eq('gid', GID).limit(5000)).data;
    await put(db, 'mv376_snap', { at: Date.now(), state: s, picks, roles: w.roles, channels: w.ch.map(c => ({ id: c.id, name: c.name, type: c.type, parent_id: c.parent_id, position: c.position, topic: c.topic, permission_overwrites: c.permission_overwrites })) });
    await put(db, 'mv376', { ...m, snap: Date.now() }); return { channels: w.ch.length, roles: w.roles.length };
  }
  const keep = new Set(LAYOUT.map(c => c.from).filter(Boolean) as string[]);
  const gone = () => Object.entries(s.layout === 2 ? s.gone || {} : s.chans || {}).flatMap(([l, cm]) => Object.entries(cm).filter(([id]) => !keep.has(id)).map(([id, c]) => ({ l, id, c })));
  if (a === 'mvbak') { // saves every message of the copies that will go. One channel is noted as done only when all of it is in
    const list = gone(), bak = { ...(m.bak || {}) }, th = must(await call(tok, 'GET', `/guilds/${GID}/threads/active`), 'threads').threads as J[]; let n = 0;
    const grab = async (ch: string, l: string, id: string, t: string) => { let before = '', k = 0;
      for (;;) { const r = must(await call(tok, 'GET', `/channels/${t || ch}/messages?limit=100${before ? '&before=' + before : ''}`), 'messages ' + ch) as J[]; if (!r.length) return k;
        const { error } = await db.from('mv_bak').upsert(r.map(x => ({ gid: GID, mid: x.id, ch, th: t || null, lang: l, orig: id, by: x.author ? x.author.global_name || x.author.username : '', at: x.timestamp, body: x.content || '', files: (x.attachments || []).map((f: J) => [f.filename, f.url]), more: x.embeds && x.embeds.length || x.poll ? { embeds: x.embeds, poll: x.poll } : null }))); if (error) throw new Error('backup: ' + error.message);
        k += r.length; before = r.reduce((q, x) => big(x.id) < big(q) ? x.id : q, r[0].id); if (r.length < 100) return k; } };
    for (const { l, id, c } of list) { if (c in bak && !b.again) continue; if (left() < 15e3) break;
      let k = await grab(c, l, id, ''); const old: J[] = [];
      for (let before = ''; ;) { const r = must(await call(tok, 'GET', `/channels/${c}/threads/archived/public?limit=100${before ? '&before=' + encodeURIComponent(before) : ''}`), 'old threads'); old.push(...r.threads); if (!r.has_more || !r.threads.length) break; before = r.threads[r.threads.length - 1].thread_metadata.archive_timestamp; }
      for (const t of [...th.filter(t => t.parent_id === c), ...old]) k += await grab(c, l, id, t.id);
      bak[c] = k; n++; if (n % 5 === 0) await put(db, 'mv376', { ...(await loadMv(db)), bak }); }
    await put(db, 'mv376', { ...(await loadMv(db)), bak }); const todo = list.filter(x => !(x.c in bak)).length;
    return { copies: list.length, now: n, todo, messages: Object.values(bak).reduce((x, y) => x + y, 0) };
  }
  if (a === 'mvroles') { // R5, Leader, KvK, KvK leader: they carry no rights of their own, they only open channels
    const w = await read(), g = { ...(m.groups || {}) }, made: string[] = [];
    for (const k of ['F', 'L', 'K', 'M']) if (!g[k] || !w.roles.some(r => r.id === g[k])) { made.push(GROUPS2[k]); if (!go) continue; g[k] = String(must(await call(tok, 'POST', `/guilds/${GID}/roles`, { name: GROUPS2[k], permissions: '0', color: 0, hoist: false, mentionable: false }, 'Tidy-up'), 'role').id); await put(db, 'mv376', { ...(await loadMv(db)), groups: g }); }
    if (go) await hqOp({ a: 'hqset', set: { roles: g } }, tok, db);
    return { made, groups: g };
  }
  const ids = (): Record<string, string> => { const made = m.made || {}; return Object.fromEntries(LAYOUT.map(c => [c.key, c.from || made[c.key] || '']).filter(x => x[1])); };
  if (a === 'mveng') { // the English side: new channels, new names, new rights, new places
    const w = await read(), g: Record<string, string> = { P: PL, R: R45, ...(m.groups || {}) }, made = { ...(m.made || {}) }, out: string[] = [], odd: string[] = []; if (['F', 'L', 'K', 'M'].some(k => !g[k])) throw new Error('roles first');
    const open = (talk: bigint): Ow[] => [o(GID, P.VIEW | P.HIST, TALK | P.REACT & ~talk), o(w.self, SELF_ALLOW | 1n << 28n, 0n)];
    const extra = (k: string): Ow[] => k === 'page' ? open(0n) : [o(GID, 0n, P.VIEW | TALK), ...(k === 'req' ? [o(g.L, P.VIEW | P.HIST, 0n), o(g.F, P.VIEW | P.HIST, 0n)] : []), o(w.self, SELF_ALLOW, 0n)];
    const create = async (k: string, body: J) => { if (made[k] && w.ch.some(c => c.id === made[k])) return; out.push('new ' + body.name); if (!go) return;
      const r = must(await call(tok, 'POST', `/guilds/${GID}/channels`, body, 'Tidy-up'), body.name); made[k] = String(r.id); await put(db, 'mv376', { ...(await loadMv(db)), made }); };
    for (const c of LAYOUT) if (!c.from) await create(c.key, { name: c.icon + title(c.en), type: c.forum ? 15 : 0, parent_id: HOMES[c.cat], permission_overwrites: rightsFor(c.see!, c.talk!, g, [], w.self, w.babel, c.reply) });
    for (const k in EXTRA) await create(k, { name: EXTRA[k].name, type: 0, topic: EXTRA[k].topic, parent_id: HOMES[EXTRA[k].cat], permission_overwrites: extra(k) });
    const fix = async (id: string, body: J) => { const c = w.ch.find(x => x.id === id); if (!c) { if (!Object.values(made).includes(id)) odd.push('missing ' + id); return; }
      const diff = Object.keys(body).filter(k => k === 'permission_overwrites' ? rows(c[k]) !== rows(body[k]) : c[k] !== body[k]); if (!diff.length) return; out.push(`${c.name}: ${diff.map(k => k === 'name' ? '→ ' + body.name : k === 'parent_id' ? 'moves' : 'rights').join(', ')}`);
      if (go) must(await call(tok, 'PATCH', `/channels/${id}`, Object.fromEntries(diff.map(k => [k, body[k]])), 'Tidy-up'), c.name); };
    for (const k in EN_CATS) await fix(HOMES[k], { name: EN_CATS[k] });
    if (s.home) await fix(s.home, { name: '👋' + title('start-here'), parent_id: HOMES.server });
    for (const c of LAYOUT) if (c.from) { const x = w.ch.find(y => y.id === c.from), named = x ? (x.permission_overwrites as Ow[]).filter(y => y.type === 1 && !isOurs(y)) : [];
      if (c.see !== undefined && named.length) odd.push(`${c.en}: ${named.length} people added by name`);
      await fix(c.from, { name: c.icon + title(c.en), parent_id: HOMES[c.cat], ...(c.see !== undefined && x ? { permission_overwrites: rightsFor(c.see, c.talk!, g, x.permission_overwrites, w.self, w.babel, c.reply) } : {}) }); }
    if (go) await hqOp({ a: 'hqset', set: { page: made.page, req: made.req, log: made.log } }, tok, db);
    return { out, odd, made };
  }
  if (a === 'mvswitch') { // from here on the language side follows the new list
    if (s.layout === 2) return { already: true, ids: s.ids };
    const id = ids(); if (Object.keys(id).length !== LAYOUT.length || !m.groups) throw new Error('mveng first');
    const n = { ...s, layout: 2, ids: id, groups: m.groups, forums: true, gone: {} as J, chans: {} as J, tree: {} as J, goneCats: [] as string[], goneRoles: [] as string[], roles: {} as J };
    for (const l in s.chans || {}) { const cm = s.chans![l], tr = (s.tree || {})[l] || {}, ro = (s.roles || {})[l] || {};
      n.gone[l] = Object.fromEntries(Object.entries(cm).filter(([x]) => !keep.has(x))); n.chans[l] = Object.fromEntries(Object.entries(cm).filter(([x]) => keep.has(x)));
      n.tree[l] = { server: tr.news, guides: tr.game, leaders: tr.r45, chat: tr.talk }; n.goneCats.push(...[tr.peace, tr.rules, tr.old].filter(Boolean));
      n.roles[l] = Object.fromEntries(Object.entries(ro).filter(([k]) => k in GROUPS2)); n.goneRoles.push(...Object.entries(ro).filter(([k]) => !(k in GROUPS2)).map(x => x[1])); }
    const w = await read(), perms = Object.fromEntries(w.roles.map(r => [r.id, big(r.permissions)])), g: Record<string, string> = { P: PL, R: R45, ...m.groups };
    n.opens = Object.fromEntries((Object.values(id) as string[]).map(x => [x, Object.keys(g).filter(k => effective([g[k]], w.ch.find(c => c.id === x).permission_overwrites, perms) & P.VIEW).join('')]));
    n.opens![id.vote] = ''; // English stays visible there: that's where the real poll is
    if (go) await saveState(db, n);
    return { opens: Object.fromEntries(Object.entries(id).map(([k, x]) => [k, n.opens![x]])), kept: Object.values(n.chans).reduce((x: number, y: J) => x + Object.keys(y).length, 0), gone: Object.values(n.gone).reduce((x: number, y: J) => x + Object.keys(y).length, 0), goneCats: n.goneCats.length, goneRoles: n.goneRoles.length };
  }
  if (a === 'mvarch') { // the old English chats: same people, read only, all in ARCHIVE. Also clears our per-person rules on channels whose rights changed
    if (s.layout !== 2) throw new Error('mvswitch first');
    const w = await read(), out: string[] = [], { data, error } = await db.from('lang_pick').select('discord_id, hid, named').eq('gid', GID).limit(5000); if (error) throw new Error(error.message);
    const picks = data as J[], done: string[] = [], id = ids(); let todo = 0;
    for (const x of Object.keys(ARCHIVE)) { const c = w.ch.find(y => y.id === x); if (!c) { out.push('missing ' + x); continue; }
      const ow = archived(c.permission_overwrites, w.bots, picks.filter(p => (p.named || []).includes(x)).map(p => p.discord_id)), body: J = {}; if (rows(ow) !== rows(c.permission_overwrites)) body.permission_overwrites = ow; if (c.parent_id !== HOMES.archive) body.parent_id = HOMES.archive;
      if (Object.keys(body).length) { if (go && left() < 10e3) { todo++; continue; } out.push(`${c.name}: ${Object.keys(body).map(k => k === 'parent_id' ? 'moves' : `rights, ${c.permission_overwrites.filter((y: Ow) => y.type === 1).length} → ${ow.filter(y => y.type === 1).length} people by name`).join(', ')}`); if (go) must(await call(tok, 'PATCH', `/channels/${x}`, body, 'Tidy-up'), c.name); }
      done.push(x); }
    for (const c of LAYOUT) if (c.see !== undefined) done.push(id[c.key]); // their rights were set fresh in mveng: nobody has a rule of ours there unless it's really on the channel
    let cleaned = 0; for (const p of picks) { const off = (x: string) => done.includes(x) && !((w.ch.find(c => c.id === x) || {}).permission_overwrites || []).some((y: Ow) => !(x in ARCHIVE) && y.type === 1 && y.id === p.discord_id && isOurs(y));
      const hid = (p.hid || []).filter((x: string) => !off(x)), named = (p.named || []).filter((x: string) => !off(x)); if (hid.length === (p.hid || []).length && named.length === (p.named || []).length) continue; cleaned++; if (go) { const r = await db.from('lang_pick').update({ hid, named }).eq('gid', GID).eq('discord_id', p.discord_id); if (r.error) throw new Error(r.error.message); } }
    return { out, todo, cleaned };
  }
  if (a === 'mvread') { // nobody types in the archive any more (Blue, 29 Dec: "don't let anyone type on the archived chats"). Who can read what stays as it is. Admins can't be stopped, Discord always lets them
    const w = await read(), out: string[] = [], fail: string[] = [];
    for (const c of w.ch) { if (c.id !== HOMES.archive && c.parent_id !== HOMES.archive) continue; const ow = c.permission_overwrites as Ow[], n = readOnly(ow, w.bots); if (rows(n) === rows(ow)) continue;
      const who = ow.filter(x => !w.bots.includes(x.id) && big(x.allow) & TALK).length; out.push(`${c.name}${who ? `: ${who} could write by a rule of their own` : ''}`); if (go) { const r = await call(tok, 'PATCH', `/channels/${c.id}`, { permission_overwrites: n }, 'Archive is read only'); if (!r.ok) fail.push(`${c.name}: ${r.status}`); } }
    return { out, fail };
  }
  if (a === 'mvcat') { // a new English category right under SERVER (Blue, 31 Dec: "put reports in their own category"). First run makes it, for b.name; its id goes into HOMES. After that it brings in the chats of LAYOUT with that cat, and b.ids. Nobody's rights change; the languages follow with 'cats'
    const w = await read(), key = String(b.key || ''), home = HOMES[key], cats = w.ch.filter(c => c.type === 4);
    if (!home) { const name = small(String(b.name || '')), was = cats.find(c => c.name === name); if (!name) return { err: 'which name?' }; if (was) return { already: was.id }; const body = { name, type: 4, position: (cats.find(c => c.id === HOMES.server) || { position: 0 }).position, permission_overwrites: rightsFor('PR', '', { P: PL, R: R45 }, [], w.self, w.babel) }; if (!go) return { would: body };
      return { id: must(await call(tok, 'POST', `/guilds/${GID}/channels`, body, 'New category'), 'category').id }; }
    if (!cats.some(c => c.id === home)) return { err: 'no such category' }; const id = ids(), out: string[] = [];
    for (const x of [...LAYOUT.filter(c => c.cat === key).map(c => (s.ids || {})[c.key] || id[c.key]), ...(b.ids || []).map(String)]) { const c = w.ch.find(q => q.id === x); if (!c) { out.push('missing ' + x); continue; } if (c.parent_id === home) continue; out.push(c.name); if (!go) continue;
      const n = must(await call(tok, 'PATCH', `/channels/${x}`, { parent_id: home }, 'New category'), c.name); if (rows(n.permission_overwrites) !== rows(c.permission_overwrites)) out.push('RIGHTS CHANGED: ' + c.name); }
    return { out }; }
  if (a === 'mvpos') { // the order of everything: the English categories first, the languages below, ARCHIVE last
    const w = await read(), id = ids(), made = m.made || {}, order: J[] = [], at = (x: string | undefined, position: number) => { if (x && w.ch.some(c => c.id === x)) order.push({ id: x, position }); };
    CATS2.forEach((k, n) => at(HOMES[k], n)); w.ch.filter(c => c.type === 4 && !Object.values(HOMES).includes(c.id) && !/^\p{RI}\p{RI}/u.test(c.name)).forEach((c, n) => at(c.id, 10 + n)); at(HOMES.mods, 30); at(HOMES.archive, 900);
    [s.home, ...LAYOUT.filter(c => c.cat === 'server').map(c => id[c.key]), made.page].forEach((x, n) => at(x, n)); for (const k of CATS2.slice(1)) [...LAYOUT.filter(c => c.cat === k).map(c => id[c.key]), k === 'leaders' ? made.req : ''].forEach((x, n) => at(x, n));
    for (const l of s.langs || []) LAYOUT.forEach((c, n) => at(((s.chans || {})[l] || {})[id[c.key]], n)); at(made.log, 5);
    if (go) must(await call(tok, 'PATCH', `/guilds/${GID}/channels`, order, 'Tidy-up'), 'order'); return { order: order.length };
  }
  if (a === 'mvdel') { // only the copies, categories and roles we made ourselves and that the move left over, and only copies whose text is saved
    if (s.layout !== 2) throw new Error('mvswitch first');
    const w = await read(), list = gone(), bak = m.bak || {}, bad = list.filter(x => !(x.c in bak) || !/^= #/.test((w.ch.find(c => c.id === x.c) || { topic: '= #' }).topic || '')), del: string[] = []; let n = 0, fail = 0;
    if (bad.length) return { stop: 'not saved, or not one of our copies', bad: bad.slice(0, 20) };
    if (!go) return { copies: list.length, here: list.filter(x => w.ch.some(c => c.id === x.c)).length, cats: (s.goneCats || []).map(x => (w.ch.find(c => c.id === x) || {}).name), roles: (s.goneRoles || []).map(x => (w.roles.find(r => r.id === x) || {}).name) };
    for (const { l, id, c } of list) { if (left() < 5e3 || n >= 120) break; const r = await call(tok, 'DELETE', `/channels/${c}`, undefined, 'Tidy-up: copy of an archived chat'); if (r.ok || r.status === 404) { delete s.gone![l][id]; del.push(c); n++; } else fail++; if (n % 10 === 0) await saveState(db, s); }
    await saveState(db, s);
    if (!gone().length) { const now = await read();
      for (const x of [...(s.goneCats || [])]) { if (now.ch.some(c => c.parent_id === x)) { fail++; continue; } const r = await call(tok, 'DELETE', `/channels/${x}`, undefined, 'Tidy-up: empty language category'); if (r.ok || r.status === 404) s.goneCats = s.goneCats!.filter(y => y !== x); else fail++; }
      const live = allTwins(s); for (const x of [...(s.goneRoles || [])]) { if (live.has(x)) { fail++; continue; } const r = await call(tok, 'DELETE', `/guilds/${GID}/roles/${x}`, undefined, 'Tidy-up: language role no channel uses'); if (r.ok || r.status === 404) s.goneRoles = s.goneRoles!.filter(y => y !== x); else fail++; }
      await saveState(db, s); }
    return { deleted: n, fail, left: gone().length, cats: (s.goneCats || []).length, roles: (s.goneRoles || []).length };
  }
  if (a === 'mvintro' || a === 'mvnote' || a === 'mvsay') { // our own posts, each once: first posts in the new channels · last posts in the archive · the announcement
    if (s.layout !== 2) throw new Error('mvswitch first');
    const w = await read(), id = ids(), made = m.made || {}, posted = { ...(m.posted || {}) }, jobs: { k: string; ch: string; text: string; title?: string; ping?: J }[] = [], langs = ['en', ...(b.langs || s.langs || [])] as string[];
    const own = (l: string): Record<string, string> => l === 'en' ? id : Object.fromEntries(Object.entries(id).map(([k, x]) => [k, ((s.chans || {})[l] || {})[x]]));
    if (a === 'mvintro') { jobs.push({ k: 'en:home', ch: s.home!, text: HOME_INTRO }); for (const l of langs) for (const k of INTROS) jobs.push({ k: `${l}:${k}`, ch: own(l)[k], text: '👋 ' + intro(l, k, own(l)), title: '👋 Start here' }); }
    if (a === 'mvnote') for (const [x, k] of Object.entries(ARCHIVE)) { const c = LAYOUT.find(y => y.key === k); jobs.push({ k: 'arch:' + x, ch: x, text: archiveNote(k === 'home' ? `<#${s.home}>` : c!.see && !c!.see.includes('P') ? `**${title(c!.en)}**` : `<#${id[k]}>`), title: '📦 Archived' }); }
    if (a === 'mvsay') for (const l of langs) { const tw = l === 'en' ? [] : ['P', 'R'].map(g => ((s.roles || {})[l] || {})[g]).filter(Boolean);
      jobs.push({ k: 'say:' + l, ch: own(l).ann, text: (l === 'en' ? '@everyone\n' : tw.map(x => `<@&${x}>`).join(' ') + '\n') + announcement(l, own(l), s.home!, made.page), ping: l === 'en' ? { parse: ['everyone'] } : { parse: [], roles: tw } }); }
    const todo = jobs.filter(j => !posted[j.k]), miss = todo.filter(j => !w.ch.some(c => c.id === j.ch)).map(j => j.k), long = todo.filter(j => j.text.length > 2000).map(j => j.k); let n = 0, fail = '';
    if (miss.length || long.length || !go) return { todo: todo.length, miss, long, sample: todo.slice(0, 3) };
    for (const j of todo) { if (left() < 8e3 || n >= 110) break; const forum = w.ch.find(c => c.id === j.ch).type === 15;
      // noted before it's sent, so a run that is cut off can never post the announcement twice
      if (a === 'mvsay') { posted[j.k] = '?'; await put(db, 'mv376', { ...(await loadMv(db)), posted }); }
      const msg = { content: j.text, allowed_mentions: j.ping || { parse: [] } }, r = forum ? await call(tok, 'POST', `/channels/${j.ch}/threads`, { name: j.title, message: msg }) : await call(tok, 'POST', `/channels/${j.ch}/messages`, msg);
      if (!r.ok) { fail ||= `${j.k}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; if (a === 'mvsay') delete posted[j.k]; continue; } posted[j.k] = String(r.j.id); n++;
      if (forum && a === 'mvintro') await call(tok, 'PATCH', `/channels/${r.j.id}`, { flags: 2 }); }
    await put(db, 'mv376', { ...(await loadMv(db)), posted }); return { sent: n, fail, left: jobs.filter(j => !posted[j.k]).length };
  }
  if (a === 'mvask') { // the questions channel closed (Blue, 30 Dec: "general questions abt the game they can ask in the general chat"): our own posts that still point at it now point at general. Edits only, pings nobody
    const old = String(b.old), id = ids(), copy = (b.copies || {}) as Record<string, string>, posted = m.posted || {}, out: J[] = [];
    const jobs = [...['en', ...(s.langs || [])].map(l => ({ k: 'say:' + l, l, ch: l === 'en' ? id.ann : ((s.chans || {})[l] || {})[id.ann] })), ...Object.entries(ARCHIVE).filter(x => x[1] === 'gen').map(([x]) => ({ k: 'arch:' + x, l: 'en', ch: x }))];
    for (const j of jobs) { if (left() < 5e3) { out.push(['more']); break; } if (!posted[j.k]) continue; const at = `/channels/${j.ch}/messages/${posted[j.k]}`, r = await call(tok, 'GET', at), from = `<#${j.l === 'en' ? old : copy[j.l]}>`; if (!r.ok) { out.push([j.k, r.status]); continue; }
      const was = String(r.j.content), gen = j.l === 'en' ? id.gen : ((s.chans || {})[j.l] || {})[id.gen]; if (!was.includes(from) || !gen) { out.push([j.k, 'no link']); continue; }
      const text = j.k.startsWith('arch:') ? was.replace(from, `<#${gen}>`) : was.split('\n').map(q => q.includes(from) ? askLine(j.l, gen) : q).join('\n');
      out.push([j.k, go ? (await call(tok, 'PATCH', at, { content: text, allowed_mentions: { parse: [] } })).status : text.split('\n').find(q => q.includes(`<#${gen}>`))]); }
    return { out };
  }
  if (a === 'mvcaps') { // the English channel names in small caps, words apart with ・ (Blue: "category yes but alswo channel titles"). The language copies follow with 'fit'. b.skip = ids to leave alone
    const w = await read(), flags = /^\p{RI}\p{RI}/u, cat = Object.fromEntries(w.ch.filter(c => c.type === 4).map(c => [c.id, c.name])), skip = (b.skip || []) as string[], out: string[] = []; let more = 0, fail = '';
    for (const c of w.ch) { if (c.type === 4 || skip.includes(c.id) || flags.test(cat[c.parent_id] || '')) continue; const n = title(c.name); if (n === c.name) continue;
      if (go && left() < 8e3) { more++; continue; }
      if (go) { const r = await call(tok, 'PATCH', `/channels/${c.id}`, { name: n }, 'Small caps'); if (!r.ok) { fail ||= `${c.name}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; continue; } out.push(`${c.name} → ${r.j.name}`); }
      else out.push(`${c.id} ${c.type} ${c.name} → ${n}`); }
    return { out, more, fail };
  }
  if (a === 'mvguide') { // the useful parts of the archived chats, forwarded by the bot into their new places (text and pictures stay as they were). The list is in app_kv 'gd376', not in this public file
    if (s.layout !== 2) throw new Error('mvswitch first');
    const gd = ((await db.from('app_kv').select('v').eq('k', 'gd376').maybeSingle()).data || {}).v || {}, id = ids(), w = await read(), posted = { ...(m.posted || {}) }, out: string[] = []; let n = 0, fail = '';
    const items = (gd.items || []) as { k: string; ch: string; tag?: string; src: [string, string, string][] }[], tt = gd.titles || {}, name = (k: string) => `${tt[k].icon} ${tt[k].en}`.slice(0, 100);
    const bad = items.filter(x => !tt[x.k] || !id[x.ch] || !x.src.length).map(x => x.k), todo = items.filter(x => x.src.some((_, i) => !posted[`gd:${x.k}:${i}`]));
    if (bad.length || !go) return { bad, todo: todo.map(x => `${x.ch}: ${name(x.k)} (${x.src.length})`), tags: (w.ch.find(c => c.id === id.guide) || {}).available_tags };
    const note = async (k: string, v: string) => { posted[k] = v; n++; await put(db, 'mv376', { ...(await loadMv(db)), posted }); };
    let tags = (w.ch.find(c => c.id === id.guide).available_tags || []) as J[]; const miss = ((gd.tags || []) as [string, string][]).filter(t => !tags.some(x => x.name === t[0]));
    if (miss.length) tags = must(await call(tok, 'PATCH', `/channels/${id.guide}`, { available_tags: [...tags, ...miss.map(t => ({ name: t[0], emoji_name: t[1] }))] }, 'Tidy-up'), 'tags').available_tags;
    const tagOf = (x: string | undefined) => tags.filter(t => t.name === x).map(t => t.id);
    for (const [th, t] of (gd.tagged || []) as [string, string][]) if (!posted['tag:' + th]) { const r = await call(tok, 'PATCH', `/channels/${th}`, { applied_tags: tagOf(t) }); if (r.ok) await note('tag:' + th, t); else fail ||= `tag ${th}: ${r.status}`; }
    for (const x of todo) { if (left() < 12e3) break; const ch = w.ch.find(c => c.id === id[x.ch]), first = `-# ${gd.from || 'Copied from the archive'}`; let to = posted['gd:' + x.k];
      if (!to) { const forum = ch.type === 15, r = forum ? await call(tok, 'POST', `/channels/${ch.id}/threads`, { name: name(x.k), ...(x.ch === 'guide' ? { applied_tags: tagOf(x.tag) } : {}), message: { content: first, flags: 4096, allowed_mentions: { parse: [] } } }) : await call(tok, 'POST', `/channels/${ch.id}/messages`, { content: `**${name(x.k)}**\n${first}`, flags: 4096, allowed_mentions: { parse: [] } });
        if (!r.ok) { fail ||= `${x.k}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; if (r.status === 429) break; continue; } to = forum ? String(r.j.id) : ch.id; await note('gd:' + x.k, to!); }
      for (const [i, [c, mid, who]] of x.src.entries()) { const k = `gd:${x.k}:${i}`; if (posted[k]) continue; if (left() < 5e3) break;
        if (who && who !== (x.src[i - 1] || [])[2] && !posted[k + 'w']) { const r = await call(tok, 'POST', `/channels/${to}/messages`, { content: `-# ${who}`, flags: 4096, allowed_mentions: { parse: [] } }); if (r.ok) await note(k + 'w', String(r.j.id)); }
        const r = await call(tok, 'POST', `/channels/${to}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: c, message_id: mid }, flags: 4096 });
        if (!r.ok) { fail ||= `${k}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; break; } await note(k, String(r.j.id)); }
      out.push(x.k); }
    return { sent: n, fail, left: items.filter(x => x.src.some((_, i) => !posted[`gd:${x.k}:${i}`])).length };
  }
  if (a === 'mvindex') { // one thread per old channel in the guides forum and its copies, with links to that channel's guides. b.langs = only these
    const gd = ((await db.from('app_kv').select('v').eq('k', 'gd376').maybeSingle()).data || {}).v || {}, id = ids(), w = await read(), posted = { ...(m.posted || {}) }, tt = gd.titles || {};
    const act = must(await call(tok, 'GET', `/guilds/${GID}/threads/active`), 'threads').threads as J[], me = must(await call(tok, 'GET', '/users/@me'), 'me').id, out: J[] = []; let n = 0, more = 0, fail = '';
    const tags = (w.ch.find(c => c.id === id.guide).available_tags || []) as J[], note = async (k: string, v: string) => { posted[k] = v; await put(db, 'mv376', { ...(await loadMv(db)), posted }); };
    for (const l of (b.langs || Object.keys(INDEX)) as string[]) { const t = INDEX[l], ch = l === 'en' ? id.guide : ((s.chans || {})[l] || {})[id.guide]; if (!t || !ch) { fail ||= 'lang ' + l; continue; }
      for (const [i, x] of SWALLOWED.entries()) { const k = `ix:${l}:${x.key}`; if (posted[k] && !b.again) continue;
        const keys = [...((gd.items || []) as { k: string; ch: string; src: string[][] }[]).filter(y => y.ch === 'guide' && y.src.some(z => x.from.includes(z[0]))).map(y => y.k), ...(x.also || [])];
        const links = keys.map(y => l === 'en' ? posted['gd:' + y] || (x.also ? y : '') : (act.filter(z => z.parent_id === ch && z.name === `${tt[y].icon} ${tt[y][l]}`.slice(0, 100)).sort((p, q) => Number(q.owner_id === me) - Number(p.owner_id === me))[0] || {}).id || '');
        const name = `${x.icon} ${t[i]}`, text = [`**${name}**`, t[5], '', ...links.filter(Boolean).map(y => `• <#${y}>`), ...(x.old ? ['', `-# ${t[6]}: <#${x.old}>`] : [])].join('\n'), miss = keys.filter((_, y) => !links[y]);
        if (!go) { out.push([k, name, links.length, miss, text.length]); continue; } if (miss.length) { fail ||= `${k}: ${miss.length} not found`; continue; } if (left() < 9e3) { more++; continue; }
        const r = l === 'en' ? await call(tok, 'POST', `/channels/${ch}/threads`, { name, applied_tags: tags.filter(y => y.name === x.tag).map(y => y.id), message: { content: text, flags: 4096, allowed_mentions: { parse: [] } } }) : await call(tok, 'POST', `/channels/${ch}/threads`, { name, type: 11, auto_archive_duration: 10080 });
        if (!r.ok) { fail ||= `${k}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; if (r.status === 429) { more++; break; } continue; } await note(k, String(r.j.id)); n++;
        if (l !== 'en') { const q = await call(tok, 'POST', `/channels/${r.j.id}/messages`, { content: text, flags: 4096, allowed_mentions: { parse: [] } }); if (!q.ok) fail ||= `${k} text: ${q.status}`; } }
      if (go && more) break; }
    return { n, more, fail, out };
  }
  if (a === 'mvsrc') { // reads English channels and forums (b.ch, last b.days if given) into mv_bak as 'en', to pick what is copied to its new place
    const from = b.days ? String((BigInt(Date.now() - Number(b.days) * 864e5) - 1420070400000n) << 22n) : '0', th = must(await call(tok, 'GET', `/guilds/${GID}/threads/active`), 'threads').threads as J[], out: J[] = [];
    const grab = async (orig: string, t: J | null) => { let k = 0; for (let x = from; ;) { const r = (must(await call(tok, 'GET', `/channels/${t ? t.id : orig}/messages?after=${x}&limit=100`), 'messages ' + orig) as J[]).sort((p, q) => big(p.id) < big(q.id) ? -1 : 1); if (!r.length) break;
        const rows = r.map(m => { const all = [m, ...(m.message_snapshots || []).map((y: J) => y.message || {})]; return { gid: GID, mid: m.id, ch: orig, th: t ? t.id : null, lang: 'en', orig, by: m.author ? m.author.global_name || m.author.username : '', at: m.timestamp, body: all.map((y: J) => y.content || '').filter(Boolean).join('\n'), files: all.flatMap((y: J) => (y.attachments || []).map((f: J) => [f.filename, f.url])), more: { thname: t ? t.name : '', uid: m.author && m.author.id, bot: !!(m.webhook_id || (m.author && m.author.bot)), type: m.type, fwd: !!(m.message_snapshots || []).length, poll: !!m.poll, embeds: (m.embeds || []).slice(0, 4) } }; });
        const { error } = await db.from('mv_bak').upsert(rows); if (error) throw new Error(error.message); k += r.length; if (r.length < 100) break; x = r[r.length - 1].id; } return k; };
    for (const ch of (b.ch || []) as string[]) { const c = must(await call(tok, 'GET', `/channels/${ch}`), 'channel'), old = must(await call(tok, 'GET', `/channels/${ch}/threads/archived/public?limit=100`), 'old threads').threads as J[];
      if (c.type !== 15) out.push([c.name, await grab(ch, null)]); for (const t of [...th.filter(t => t.parent_id === ch), ...old]) if (big(t.last_message_id) > big(from)) out.push([c.name, t.name, await grab(ch, t)]); }
    return { out };
  }
  if (a === 'mvstate') return { mv: { ...m, bak: Object.keys(m.bak || {}).length }, hq: await loadHq(db), ids: s.ids };
  throw new Error('unknown op');
}
