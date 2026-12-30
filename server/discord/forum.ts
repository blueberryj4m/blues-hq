// Server 376's guides forum (Ellie, 29 Dec 2026: "set them up with category tags like i have in my discord, not with threads called war guides etc.
// just have them be named properly and have them tagged accordingly", "make sure every language matches too").
// Every language has a real forum with the same tags and the same guides. BabelBot can only link a forum to a normal channel, so each language's old
// channel stays behind the scenes as BabelBot's feed, and this file carries new posts and replies between the feed and the forum.
// Titles and texts are in app_kv 'gd376', what's done is in app_kv 'gf376'. gftick is the only one that writes while it copies, every 2 minutes.
import { BABEL_ALLOW, big, call, checkCopy, copyOverwrites, GID, loadState, P, saveState, SELF_ALLOW } from './lang.ts';
import { NAMES2, small } from './layout2.ts';
import { HEAD } from './old.ts';
// deno-lint-ignore no-explicit-any
type J = any;
const BABEL = '1345392991413735434', none = { parse: [] }, SILENT = 4096;
const TAGS = ['dev', 'squad', 'event', 'dk', 'kvk', 'proc'], OLD: Record<string, string> = { dev: 'Getting started', squad: 'Heroes', event: 'Events', dk: 'Demon King', kvk: 'KvK', proc: 'Raven' };
// the tags in the order of TAGS (20 letters at most), then what the top of the forum says
const T: Record<string, string> = {
  en: 'DEVELOPMENT|SQUAD DEVELOPMENT|EVENTS|DEMON KING|KvK|PROCESSES|One post per guide. Tap a tag to see only those guides',
  ru: 'РАЗВИТИЕ|РАЗВИТИЕ ОТРЯДА|СОБЫТИЯ|КОРОЛЬ ДЕМОНОВ|КвК|КАК ВСЁ УСТРОЕНО|Каждый гайд в отдельной публикации. Нажми на тег, чтобы видеть только такие гайды',
  de: 'ENTWICKLUNG|TRUPPENTWICKLUNG|EVENTS|DÄMONENKÖNIG|KvK|ABLÄUFE|Jeder Guide hat seinen eigenen Beitrag. Tippe auf ein Tag, um nur diese Guides zu sehen',
  fr: 'DÉVELOPPEMENT|ÉQUIPES|ÉVÉNEMENTS|ROI DÉMON|KvK|PROCÉDURES|Un post par guide. Touche un tag pour ne voir que ces guides',
  es: 'DESARROLLO|EQUIPOS|EVENTOS|REY DEMONIO|KvK|PROCESOS|Una publicación por guía. Toca una etiqueta para ver solo esas guías',
  ja: '育成|部隊育成|イベント|魔王|KvK|手順|ガイドごとに1つの投稿です。タグをタップすると、その種類のガイドだけが表示されます',
  uk: 'РОЗВИТОК|РОЗВИТОК ЗАГОНУ|ПОДІЇ|КОРОЛЬ ДЕМОНІВ|КвК|ЯК УСЕ ПРАЦЮЄ|Кожен гайд в окремому дописі. Натисни на тег, щоб бачити лише такі гайди',
  pt: 'DESENVOLVIMENTO|EQUIPAS|EVENTOS|REI DEMÓNIO|KvK|PROCESSOS|Uma publicação por guia. Toca numa etiqueta para ver só esses guias',
  it: 'SVILUPPO|SVILUPPO SQUADRE|EVENTI|RE DEMONE|KvK|PROCEDURE|Un post per ogni guida. Tocca un tag per vedere solo quelle guide',
  pl: 'ROZWÓJ|ROZWÓJ SKŁADU|WYDARZENIA|KRÓL DEMONÓW|KvK|PROCEDURY|Każdy poradnik ma swój post. Dotknij tagu, żeby zobaczyć tylko te poradniki',
  tr: 'GELİŞİM|EKİP GELİŞİMİ|ETKİNLİKLER|İBLİS KRAL|KvK|SÜREÇLER|Her rehberin kendi gönderisi var. Yalnızca o rehberleri görmek için bir etikete dokun',
  nl: 'ONTWIKKELING|TEAMONTWIKKELING|EVENTS|DEMON KING|KvK|PROCESSEN|Eén bericht per gids. Tik op een tag om alleen die gidsen te zien',
  sv: 'UTVECKLING|LAGUTVECKLING|EVENT|DEMON KING|KvK|RUTINER|Ett inlägg per guide. Tryck på en tagg för att bara se de guiderna',
  el: 'ΑΝΑΠΤΥΞΗ|ΑΝΑΠΤΥΞΗ ΟΜΑΔΑΣ|EVENTS|DEMON KING|KvK|ΔΙΑΔΙΚΑΣΙΕΣ|Μία δημοσίευση για κάθε οδηγό. Πάτα μια ετικέτα για να δεις μόνο αυτούς τους οδηγούς',
  vi: 'PHÁT TRIỂN|PHÁT TRIỂN ĐỘI|SỰ KIỆN|QUỶ VƯƠNG|KvK|QUY TRÌNH|Mỗi hướng dẫn một bài. Nhấn vào thẻ để chỉ xem các hướng dẫn đó',
  zh: '发展|阵容发展|活动|魔王|KvK|流程|每篇攻略一个帖子。点击标签只看该类攻略',
  ko: '성장|부대 성장|이벤트|마왕|KvK|절차|가이드마다 게시글이 하나씩 있어요. 태그를 누르면 그 가이드만 볼 수 있어요',
};
const word = (l: string, t: string) => T[l].split('|')[TAGS.indexOf(t)], top = (l: string) => T[l].split('|')[6];
type Post = { id: string; n: number; done?: boolean };
type St = { step?: 'copy' | 'ready' | 'sync'; forum: Record<string, string>; feed: Record<string, string>; tags: Record<string, Record<string, string>>; en: Record<string, string>; tagged: Record<string, string[]>; names: Record<string, string>;
  post: Record<string, Record<string, Post>>; feeds: Record<string, Record<string, string>>; seen: Record<string, string>; cat?: string; err?: string };
const load = async (db: J): Promise<St> => { const { data, error } = await db.from('app_kv').select('v').eq('k', 'gf376').maybeSingle(); if (error) throw new Error(error.message); return { forum: {}, feed: {}, tags: {}, en: {}, tagged: {}, names: {}, post: {}, feeds: {}, seen: {}, ...((data && data.v) || {}) }; };
const flat = (o: J) => (o || []).filter((x: J) => x.type === 0).map((x: J) => `${x.id}:${big(x.allow)}:${big(x.deny)}`).sort().join(' ');
const asc = (m: J[]) => [...m].sort((p, q) => big(p.id) < big(q.id) ? -1 : 1);
const splitText = (s: string, max = 1990) => { const out: string[] = []; while (s.length > max) { let n = s.lastIndexOf('\n', max); if (n < max / 3) n = s.lastIndexOf(' ', max); if (n < max / 3) n = max; out.push(s.slice(0, n)); s = s.slice(n).trimStart(); } if (s.trim()) out.push(s); return out; };

export async function gfOp(b: J, tok: string, db: J): Promise<J> {
  const t0 = Date.now(), left = () => 95e3 - (Date.now() - t0), a = String(b.a), s = await loadState(db), st = await load(db), G = (s.ids || {}).guide, langs = s.langs || [];
  let chain = Promise.resolve(); const save = () => { const v = JSON.parse(JSON.stringify(st)); return chain = chain.then(async () => { const { error } = await db.from('app_kv').upsert({ k: 'gf376', v, updated_at: new Date().toISOString() }); if (error) throw new Error('not saved: ' + error.message); }); };
  const ok = (r: { ok: boolean; status: number; j: J }, what: string) => { if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
  const get = async (p: string) => ok(await call(tok, 'GET', p), p);
  const gd = async () => ((await db.from('app_kv').select('v').eq('k', 'gd376').maybeSingle()).data || {}).v || {};
  const me = async () => String((await get('/users/@me')).id), tagIds = (l: string, k: string) => (st.tagged[k] || []).map(t => (st.tags[l] || {})[t]).filter(Boolean);
  const newThread = (ch: string, name: string, tags: string[], content = '↓') => call(tok, 'POST', `/channels/${ch}/threads`, { name: name.slice(0, 100), auto_archive_duration: 10080, applied_tags: tags, message: { content, flags: SILENT, allowed_mentions: none } });
  if (!G) throw new Error('no guides forum');

  if (a === 'gfmake') { // the tags in English, and a forum per language that nobody but the bots can see yet. b.plan = { English thread: [tags] }, in the order they should be made
    const out: string[] = [], ch = await get(`/guilds/${GID}/channels`) as J[], ro = await get(`/guilds/${GID}/roles`) as J[], id = await me(), self = ro.find(r => r.tags && r.tags.bot_id === id).id, en = ch.find(c => c.id === G);
    if (b.plan) { for (const [k, v] of Object.entries(b.plan) as [string, { en: string; t: string[] }][]) { if (!v.en || v.t.some(t => !TAGS.includes(t))) throw new Error('plan ' + k); st.en[k] = v.en; st.tagged[k] = v.t; } if (b.go) await save(); }
    const want = TAGS.map(t => { const o = (en.available_tags as J[]).find(x => x.name === word('en', t)) || (en.available_tags as J[]).find(x => x.name === OLD[t]); return { ...(o ? { id: o.id } : {}), name: word('en', t), moderated: false, emoji_id: null, emoji_name: null }; });
    if (en.topic !== top('en') || en.available_tags.length !== TAGS.length || want.some(w => !(en.available_tags as J[]).some(x => x.name === w.name && !x.emoji_name))) { out.push('english tags'); if (b.go) ok(await call(tok, 'PATCH', `/channels/${G}`, { available_tags: want, topic: top('en') }, 'Guides forum'), 'tags'); }
    if (b.go) { const c = await get(`/channels/${G}`); st.tags.en = Object.fromEntries(TAGS.map(t => [t, (c.available_tags as J[]).find(x => x.name === word('en', t)).id])); await save(); }
    for (const l of langs) { if (st.forum[l] && ch.some(c => c.id === st.forum[l])) continue; const long = TAGS.filter(t => word(l, t).length > 20); if (long.length || !T[l]) throw new Error(`${l}: ${long}`); out.push('forum ' + l); if (!b.go) continue;
      const note = 'it pl tr nl sv el vi zh ko'.split(' ').includes(l) ? '\n' + HEAD[l][1].split('\n')[1].replace(/^-# /, '') : '';
      const c = ok(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: NAMES2[l].names.guide, type: 15, topic: top(l) + note, parent_id: s.tree![l].guides, available_tags: TAGS.map(t => ({ name: word(l, t) })), default_auto_archive_duration: 10080, default_forum_layout: en.default_forum_layout || 0,
        permission_overwrites: [{ id: GID, type: 0, allow: '0', deny: String(P.VIEW) }, { id: self, type: 0, allow: String(SELF_ALLOW), deny: '0' }] }, 'Guides forum'), 'forum ' + l);
      st.forum[l] = String(c.id); st.feed[l] = (s.chans || {})[l][G]; st.tags[l] = Object.fromEntries(TAGS.map(t => [t, (c.available_tags as J[]).find(x => x.name === word(l, t)).id])); await save(); }
    return { out, forum: st.forum };
  }
  if (a === 'gfen') { // English: proper names, one tag set, ↓ on top; the bot's own list threads and its first post go
    const out: J[] = [], g = await gd(), id = await me(), posted = (((await db.from('app_kv').select('v').eq('k', 'mv376').maybeSingle()).data || {}).v || {}).posted || {};
    for (const k in st.en) { const t = await call(tok, 'GET', `/channels/${st.en[k]}`); if (!t.ok) { out.push([k, t.status]); continue; } const name = small(g.titles[k].en).slice(0, 100), tags = tagIds('en', k); st.names[t.j.name] = k; st.names[name] = k; st.names[`${g.titles[k].icon} ${g.titles[k].en}`] = k;
      const same = t.j.name === name && [...(t.j.applied_tags || [])].sort().join() === [...tags].sort().join(); if (!same) { out.push(`${t.j.name} → ${name} [${st.tagged[k]}]`); if (b.go) { const r = await call(tok, 'PATCH', `/channels/${st.en[k]}`, { ...(t.j.thread_metadata.archived ? { archived: false } : {}), name, applied_tags: tags }, 'Guides forum'); if (!r.ok) out.push([k, r.status, r.j]); else { const m = await call(tok, 'GET', `/channels/${st.en[k]}/messages?limit=5`); for (const q of (m.ok ? m.j : []) as J[]) if (q.type === 4 && q.author.id === id) await call(tok, 'DELETE', `/channels/${st.en[k]}/messages/${q.id}`); } } }
      if (String(t.j.owner_id) === id) { const m = await call(tok, 'GET', `/channels/${st.en[k]}/messages/${st.en[k]}`); if (m.ok && m.j.content !== '↓') { if (b.go) { const r = await call(tok, 'PATCH', `/channels/${st.en[k]}/messages/${st.en[k]}`, { content: '↓' }); if (!r.ok) out.push([k, 'first', r.status]); } else out.push('first: ' + m.j.content); } } }
    for (const k of ['ix:en:general', 'ix:en:event', 'ix:en:demon', 'ix:en:war', 'ix:en:hero', 'en:guide']) { const x = posted[k]; if (!x) { out.push('? ' + k); continue; } const t = await call(tok, 'GET', `/channels/${x}`); if (!t.ok) { if (t.status !== 404) out.push([k, t.status]); continue; }
      if (String(t.j.owner_id) !== id || t.j.parent_id !== G) { out.push('not ours ' + k); continue; } const m = await get(`/channels/${x}/messages?limit=50`) as J[], other = m.filter(q => q.author.id !== id); if (other.length) { out.push(`${t.j.name}: ${other.length} messages from others`); continue; }
      out.push('away: ' + t.j.name); if (b.go) out.push((await call(tok, 'DELETE', `/channels/${x}`, undefined, 'Guides forum')).status); }
    if (b.go) await save(); return { out };
  }
  if (a === 'gfstep') { if (!['copy', 'ready', 'sync'].includes(b.step)) throw new Error('step?'); st.step = b.step; delete st.err; await save(); return { step: st.step }; }
  if (a === 'gfstate') return { step: st.step, err: st.err, en: Object.keys(st.en).length, done: Object.fromEntries(langs.map(l => [l, Object.values(st.post[l] || {}).filter(p => p.done).length])), forum: b.full ? st.forum : undefined, feed: b.full ? st.feed : undefined };
  if (a === 'gftick' && st.step === 'copy') { // the guides as they already stand in each language's old channel, word for word, into its forum
    const g = await gd(), id = await me(), open = (await get(`/guilds/${GID}/threads/active`)).threads as J[], act = open.filter(t => String(t.owner_id) === id), todo = langs.filter(l => Object.keys(st.en).some(k => !((st.post[l] || {})[k] || {}).done)), miss: string[] = []; let n = 0, stop = '';
    const one = async (l: string) => { const mine = act.filter(t => t.parent_id === st.feed[l]); st.post[l] ||= {};
      for (const k in st.en) { if (left() < 12e3 || stop) return; const p0 = st.post[l][k]; if (p0 && p0.done) continue; const name = `${g.titles[k].icon} ${g.titles[k][l]}`.slice(0, 100), own = mine.filter(t => t.name === name), from = own.length ? own : open.filter(t => t.parent_id === st.feed[l] && t.name === name); if (from.length !== 1) { miss.push(`${l} ${name}: ${from.length}`); continue; }
        const r = await call(tok, 'GET', `/channels/${from[0].id}/messages?limit=100`); if (!r.ok) { miss.push(`${l} ${k}: ${r.status}`); continue; } const ms = asc((r.j as J[]).filter(m => m.author.id === id && m.type === 0 && !m.webhook_id && m.content)); if (!ms.length) { miss.push(`${l} ${name}: empty`); continue; }
        let text = ms.map(m => String(m.content)); for (const h of HEAD[l]) if (text[0].startsWith(h)) text[0] = text[0].slice(h.length).trimStart(); text = text.filter(x => x.trim());
        const urls = [...new Set(text.flatMap(x => x.match(/https:\/\/(?:cdn|media)\.discordapp\.(?:com|net)\/attachments\/[^\s)>]+/g) || []))]; // picture links run out, so they get a fresh date
        for (let i = 0; i < urls.length; i += 50) { const f = await call(tok, 'POST', '/attachments/refresh-urls', { attachment_urls: urls.slice(i, i + 50) }); if (f.ok) for (const u of f.j.refreshed_urls as J[]) text = text.map(x => { const y = x.replaceAll(u.original, u.refreshed); return y.length <= 2000 ? y : x; }); }
        let p = p0; if (!p) { const t = await newThread(st.forum[l], small(g.titles[k][l]), tagIds(l, k)); if (!t.ok) { stop = `${l}: ${t.status} ${JSON.stringify(t.j).slice(0, 160)}`; return; } p = st.post[l][k] = { id: String(t.j.id), n: 0 }; n++; await save(); }
        for (; p.n < text.length;) { if (left() < 6e3) return; const m = await call(tok, 'POST', `/channels/${p.id}/messages`, { content: text[p.n], flags: SILENT, allowed_mentions: none }); if (!m.ok) { stop = `${l} ${k}: ${m.status} ${JSON.stringify(m.j).slice(0, 160)}`; return; } p.n++; st.seen[p.id] = String(m.j.id); await save(); }
        p.done = true; await save(); } };
    const q = [...todo]; await Promise.all(Array.from({ length: 6 }, async () => { for (let l; (l = q.shift());) await one(l); }));
    const over = langs.every(l => Object.keys(st.en).every(k => ((st.post[l] || {})[k] || {}).done)); if (over) st.step = 'ready'; st.err = [stop, ...miss.slice(0, 5)].filter(Boolean).join(' · ') || undefined; await save(); return { n, over, stop, miss };
  }
  if (a === 'gfcheck') { // reads only: as many pictures and as much text in each forum post as in the old thread?
    const act = (await get(`/guilds/${GID}/threads/active`)).threads as J[], g = await gd(), id = await me(), out: string[] = [], sum: J = {};
    for (const l of (b.langs || langs) as string[]) { const f = act.filter(t => t.parent_id === st.forum[l]); sum[l] = [f.length, f.filter(t => !(t.applied_tags || []).length).length]; if (new Set(f.map(t => t.name)).size !== f.length) out.push(l + ' double names');
      for (const k in st.en) { if (left() < 6e3) return { more: l, out, sum }; const p = (st.post[l] || {})[k], same = act.filter(t => t.parent_id === st.feed[l] && t.name === `${g.titles[k].icon} ${g.titles[k][l]}`.slice(0, 100)), old = same.find(t => String(t.owner_id) === id) || same[0]; if (!p || !old) { out.push(`${l} ${k} missing`); continue; }
        const [x, y] = await Promise.all([p.id, old.id].map(async t => asc(await get(`/channels/${t}/messages?limit=100`)).filter(q => !q.webhook_id))), pics = (m: J[]) => m.reduce((n, q) => n + (String(q.content).match(/\]\(https/g) || []).length, 0), len = (m: J[]) => m.reduce((n, q) => n + String(q.content).replace(/https:\S+/g, '').length, 0), hu = y.filter(q => !q.author.bot && !q.webhook_id).length;
        const d = len(y) - len(x); if (pics(x) !== pics(y) || d < -5 || d > 260 || hu) out.push(`${l} ${small(g.titles[k].en)}: pics ${pics(y)}→${pics(x)}, text ${len(y)}→${len(x)}${hu ? `, ${hu} from people` : ''}`); } }
    return { out, sum };
  }
  if (a === 'gfswap') { // people get the forum instead of the old channel, with the same rights; the old channel becomes BabelBot's feed and only mods still see it
    if (st.step !== 'ready' && !b.force) throw new Error('not copied yet'); const out: string[] = [], ch = await get(`/guilds/${GID}/channels`) as J[], ro = await get(`/guilds/${GID}/roles`) as J[], id = await me(), self = ro.find(r => r.tags && r.tags.bot_id === id).id, babel = ro.find(r => r.tags && r.tags.bot_id === BABEL).id, perms = Object.fromEntries(ro.map(r => [r.id, big(r.permissions)])), en = ch.find(c => c.id === G);
    const shut = [{ id: GID, type: 0, allow: '0', deny: String(P.VIEW) }, { id: self, type: 0, allow: String(SELF_ALLOW), deny: '0' }, { id: babel, type: 0, allow: String(BABEL_ALLOW), deny: '0' }];
    if (!st.cat || !ch.some(c => c.id === st.cat)) { out.push('category'); if (b.go) { st.cat = String(ok(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: small('BABELBOT'), type: 4, permission_overwrites: shut }, 'Guides forum'), 'category').id); await save(); } }
    for (const l of (b.langs || langs) as string[]) { if (b.go && left() < 8e3) return { more: true, out }; const lr = (s.roles || {})[l], f = ch.find(c => c.id === st.forum[l]), o = ch.find(c => c.id === st.feed[l]); if (!f || !o || !lr) { out.push('? ' + l); continue; }
      const ow = copyOverwrites(en.permission_overwrites, perms, lr, self, babel), bad = checkCopy(en.permission_overwrites, ow, perms, lr); if (bad.length) throw new Error(`${l}: ${bad.join('; ')}`);
      if (flat(f.permission_overwrites) !== flat(ow)) { out.push('open ' + l); if (b.go) ok(await call(tok, 'PATCH', `/channels/${f.id}`, { permission_overwrites: ow, position: o.position }, 'Guides forum'), 'open ' + l); }
      if ((s.chans || {})[l][G] !== f.id) { out.push('state ' + l); if (b.go) { const n = await loadState(db); n.chans![l][G] = f.id; await saveState(db, n); } }
      if (o.parent_id !== st.cat || flat(o.permission_overwrites) !== flat(shut)) { out.push('feed ' + l); if (b.go) ok(await call(tok, 'PATCH', `/channels/${o.id}`, { name: `🤖${small('guides')}・${l}`, topic: 'BabelBot puts its translations here and 376 Helper copies them into the forum. Leave this one alone', parent_id: st.cat, permission_overwrites: shut }, 'Guides forum'), 'feed ' + l); } }
    return { out };
  }
  if (a === 'gftest') { // a made-up English guide from the bot, to see it arrive in every language. With b.drop (its id, while the step isn't sync) it's taken away again everywhere
    const name = small('TEST GUIDE'), id = await me(), k = String(b.drop || '');
    if (!k) { const desk = (((await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle()).data || {}).v || {}).ch.desk, t = await newThread(G, name, [st.tags.en.event].filter(Boolean)); if (!t.ok) return { err: t.status };
      const d = await call(tok, 'POST', `/channels/${desk}/messages`, { content: 'Only a test, this guide goes away in a few minutes', flags: SILENT, allowed_mentions: none }), f = await call(tok, 'POST', `/channels/${t.j.id}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: desk, message_id: String(d.j.id) } }); await call(tok, 'DELETE', `/channels/${desk}/messages/${d.j.id}`); return { id: String(t.j.id), forward: f.status }; }
    if (st.step === 'sync') return { err: 'pause first' }; const out: J[] = [], gone = [k, ...langs.flatMap(l => [(st.feeds[l] || {})[k], ((st.post[l] || {})[k] || {}).id])].filter(Boolean) as string[];
    for (const c of gone) { const t = await call(tok, 'GET', `/channels/${c}`); if (!t.ok || t.j.name !== name || ![id, BABEL].includes(String(t.j.owner_id))) { out.push([c, t.status, t.ok ? t.j.name : '']); continue; } out.push([c, b.go ? (await call(tok, 'DELETE', `/channels/${c}`)).status : 'would go']); }
    if (b.go) { delete st.en[k]; delete st.tagged[k]; for (const n in st.names) if (st.names[n] === k) delete st.names[n]; for (const l of langs) { delete (st.feeds[l] || {})[k]; delete (st.post[l] || {})[k]; } for (const c of gone) delete st.seen[c]; await save(); }
    return { out };
  }
  if (a === 'gfdrop') { // takes one guide (b.id, its key in st.en) down in every language, while the step isn't sync. Only posts made by the bots in our own forums and feeds, and nothing at all if a person wrote in one of them. A dry run without b.go
    const k = String(b.id || ''), id = await me(), out: J[] = [], keep: J[] = []; if (!st.en[k]) throw new Error('no such guide'); if (b.go && st.step === 'sync') return { err: 'pause first' };
    const list = [[st.en[k], G], ...langs.flatMap(l => [[((st.post[l] || {})[k] || {}).id, st.forum[l]], [(st.feeds[l] || {})[k], st.feed[l]]])].filter(x => x[0]) as string[][], here: string[] = [];
    for (const [c, parent] of list) { const t = await call(tok, 'GET', `/channels/${c}`); if (t.status === 404) { out.push([c, 'gone already']); continue; } const m = t.ok ? await call(tok, 'GET', `/channels/${c}/messages?limit=100`) : t;
      const why = !t.ok || !m.ok ? `${t.status}/${m.status}` : t.j.parent_id !== parent ? 'other channel' : ![id, BABEL].includes(String(t.j.owner_id)) ? 'made by a person' : m.j.length >= 100 || (m.j as J[]).some(q => !q.webhook_id && ![id, BABEL].includes(String(q.author.id))) ? 'people wrote in it' : ''; if (why) keep.push([c, why]); else { here.push(c); out.push([c, t.j.name]); } }
    if (keep.length || !b.go) return { out, keep };
    const fail: J[] = []; for (const c of here) { const r = await call(tok, 'DELETE', `/channels/${c}`, undefined, 'Guide taken down'); if (!r.ok && r.status !== 404) fail.push([c, r.status]); } if (fail.length) return { out, fail }; // run it again: what's gone already is skipped
    delete st.en[k]; delete st.tagged[k]; for (const n in st.names) if (st.names[n] === k) delete st.names[n]; for (const l of langs) { delete (st.feeds[l] || {})[k]; delete (st.post[l] || {})[k]; } for (const [c] of list) delete st.seen[c]; await save(); return { out, done: here.length };
  }
  if (a === 'gfclose') { // a server holds 1,000 open threads: the bot's own guide threads in the old channels close (nothing is deleted) once everyone in that language is on the forum
    const id = await me(), act = (await get(`/guilds/${GID}/threads/active`)).threads as J[], out: J = { open: act.length }; let bad = '';
    for (const l of (b.langs || langs) as string[]) { if ((s.chans || {})[l][G] !== st.forum[l] || Object.keys(st.en).some(k => !((st.post[l] || {})[k] || {}).done)) { out[l] = 'not moved yet'; continue; }
      const q = act.filter(t => t.parent_id === st.feed[l] && String(t.owner_id) === id); out[l] = q.length; if (!b.go) continue; let n = 0;
      await Promise.all(Array.from({ length: 5 }, async () => { for (let t; left() > 6e3 && (t = q.shift());) { const r = await call(tok, 'PATCH', `/channels/${t.id}`, { archived: true }, 'Guides forum'); if (r.ok) n++; else bad ||= `${l}: ${r.status}`; } })); out[l] = n; if (left() < 8e3) return { more: l, out, bad }; }
    return { out, bad };
  }
  if (a === 'gflinks') { // the bot's own posts that still point at the old channel
    const out: string[] = []; for (const l of (b.langs || langs) as string[]) for (const c of Object.values((s.chans || {})[l]) as string[]) { if (left() < 6e3) return { more: l, out }; if (c === st.forum[l]) continue; const r = await call(tok, 'GET', `/channels/${c}/messages?limit=100`); if (!r.ok) continue;
      for (const m of r.j as J[]) if (String(m.content).includes(st.feed[l])) { out.push(`${l} ${m.author.username} ${m.webhook_id ? 'hook' : ''}`); if (b.go && m.author.bot && !m.webhook_id) { const p = await call(tok, 'PATCH', `/channels/${c}/messages/${m.id}`, { content: String(m.content).replaceAll(st.feed[l], st.forum[l]), allowed_mentions: none }); if (!p.ok) out.push('! ' + p.status); } } }
    return { out };
  }
  if (a === 'gfmap') { // finds BabelBot's own threads for the guides that exist (they were closed), so a reply to an old guide finds its way
    const out: J = {}, act = (await get(`/guilds/${GID}/threads/active`)).threads as J[];
    for (const l of langs) { const r = await get(`/channels/${st.feed[l]}/threads/archived/public?limit=100`); st.feeds[l] ||= {}; let n = 0, other = 0; for (const t of [...r.threads as J[], ...act.filter(x => x.parent_id === st.feed[l])]) if (String(t.owner_id) === BABEL) { st.seen[t.id] = String(t.last_message_id || t.id); const k = st.names[t.name]; if (k) { st.feeds[l][k] ||= String(t.id); n++; } else other++; } out[l] = [n, other, r.has_more]; }
    await save(); return { out };
  }
  if (a === 'gftick' && st.step === 'sync') return await sync(st, save, tok, db, s, await me(), left, !!b.dry);
  return { step: st.step || 'off' };
}

// ---------- new posts and replies ----------
// feed → forum: what BabelBot wrote in the feed is copied under the guide. forum → feed: a leader's message is forwarded into the feed, so BabelBot translates it for everyone.
async function sync(st: St, save: () => Promise<void>, tok: string, db: J, s: J, id: string, left: () => number, dry: boolean): Promise<J> {
  const G = s.ids.guide, act = await call(tok, 'GET', `/guilds/${GID}/threads/active`); if (!act.ok) throw new Error('threads: ' + act.status);
  const th = act.j.threads as J[], rev = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])), out: string[] = [], byId = rev(st.en); let dirty = false;
  const desk = (((await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle()).data || {}).v || {}).ch.desk;
  const links = (m: J) => [...(m.attachments || []), ...(m.message_snapshots || []).flatMap((q: J) => q.message.attachments || [])].map((x: J) => String(x.url)), body = (m: J) => [m.content, ...(m.message_snapshots || []).map((q: J) => q.message.content)].filter(Boolean).join('\n');
  const tagKeys = (l: string, ids: string[]) => Object.entries(st.tags[l] || {}).filter(([, v]) => (ids || []).includes(v)).map(([k]) => k);
  const fresh = async (t: J, first: string) => { const from = st.seen[t.id] || first; if (big(t.last_message_id) <= big(from)) return []; const r = await call(tok, 'GET', `/channels/${t.id}/messages?after=${from}&limit=100`); return r.ok ? asc(r.j) : []; };
  // English posts that are new
  for (const t of th) if (t.parent_id === G && !byId[t.id]) { const k = String(t.id); if (dry) { out.push('new ' + t.name); continue; }
    const mine = Object.keys(st.tagged).find(x => !st.en[x] && st.names[t.name] === x && String(t.owner_id) === BABEL); // a post that started in another language comes back as BabelBot's English one
    if (mine) { st.en[mine] = k; byId[k] = mine; if (!(t.applied_tags || []).length && st.tagged[mine].length) await call(tok, 'PATCH', `/channels/${k}`, { applied_tags: st.tagged[mine].map(x => st.tags.en[x]) }); }
    else { st.en[k] = k; byId[k] = k; st.names[t.name] = k; st.tagged[k] = tagKeys('en', t.applied_tags); } dirty = true; out.push('new ' + t.name); }
  for (const t of th) if (t.parent_id === G && byId[t.id]) { const k = byId[t.id], tags = tagKeys('en', t.applied_tags); if (st.names[t.name] !== k) { st.names[t.name] = k; dirty = true; }
    if (tags.length && [...tags].sort().join() !== [...(st.tagged[k] || [])].sort().join()) { out.push('tags ' + t.name); if (dry) continue; st.tagged[k] = tags; dirty = true; for (const l of s.langs) if ((st.post[l] || {})[k]) await call(tok, 'PATCH', `/channels/${st.post[l][k].id}`, { applied_tags: tags.map(x => st.tags[l][x]) }); } }
  for (const l of s.langs as string[]) { const forumOf = Object.fromEntries(Object.entries(st.post[l] || {}).map(([k, p]) => [p.id, k])), feedOf = rev(st.feeds[l] || {}); st.post[l] ||= {}; st.feeds[l] ||= {};
    for (const t of th.filter(x => x.parent_id === st.feed[l])) { if (left() < 15e3) break; if (String(t.owner_id) === id && !feedOf[t.id]) continue; // our own old copies
      const k = feedOf[t.id] || st.names[t.name]; if (!k) { out.push(`${l}: no guide for ${t.name}`); continue; } if (!feedOf[t.id] && !dry) { st.feeds[l][k] = String(t.id); dirty = true; }
      const ms = (await fresh(t, String(big(t.id) - 1n))).filter(m => m.webhook_id && (m.content || links(m).length)); if (dry) { if (ms.length) out.push(`${l} feed ${t.name}: ${ms.length}`); continue; }
      const last = String(t.last_message_id || t.id); if (!ms.length) { if (st.seen[t.id] !== last) { st.seen[t.id] = last; dirty = true; } continue; }
      let p = st.post[l][k]; if (!p) { const r = await call(tok, 'POST', `/channels/${st.forum[l]}/threads`, { name: t.name, auto_archive_duration: 10080, applied_tags: (st.tagged[k] || []).map(x => st.tags[l][x]).filter(Boolean), message: { content: '↓', flags: SILENT, allowed_mentions: none } }); if (!r.ok) { out.push(`${l}: ${r.status}`); continue; } p = st.post[l][k] = { id: String(r.j.id), n: 0, done: true }; dirty = true; }
      for (const m of ms) { const who = String(m.author.username).split(' • ')[0], text = body(m).replace(/^Forwarded message\s*/i, ''), head = who === '376 Helper' ? '' : `-# **${who}**\n`, all = [head + text, ...links(m)].filter(x => x.trim()).join('\n'); let good = true;
        for (const c of splitText(all)) { const r = await call(tok, 'POST', `/channels/${p.id}/messages`, { content: c, flags: SILENT, allowed_mentions: none }); if (!r.ok) { good = false; out.push(`${l}: ${r.status}`); break; } }
        if (!good) break; st.seen[t.id] = String(m.id); dirty = true; await save(); }
      out.push(`${l} ← ${t.name}: ${ms.length}`); }
    for (const t of th.filter(x => x.parent_id === st.forum[l])) { if (left() < 15e3) break; const known = forumOf[t.id], ms = (await fresh(t, String(big(t.id) - 1n))).filter(m => !m.author.bot && !m.webhook_id && [0, 19].includes(m.type) && (body(m) || links(m).length)); if (dry) { if (ms.length) out.push(`${l} forum ${t.name}: ${ms.length}`); continue; }
      const last = String(t.last_message_id || t.id); if (!ms.length) { if (st.seen[t.id] !== last) { st.seen[t.id] = last; dirty = true; } continue; }
      let k = known; if (!k) { k = String(t.id); st.post[l][k] = { id: k, n: 0, done: true }; st.tagged[k] = tagKeys(l, t.applied_tags); st.names[t.name] = k; dirty = true; }
      let feed = st.feeds[l][k]; if (!feed) { const r = await call(tok, 'POST', `/channels/${st.feed[l]}/threads`, { name: t.name, type: 11, auto_archive_duration: 10080 }); if (!r.ok) { out.push(`${l}: ${r.status}`); continue; } feed = st.feeds[l][k] = String(r.j.id); dirty = true; await save(); }
      for (const m of ms) { const who = String((m.member && m.member.nick) || m.author.global_name || m.author.username), all = [`**${who}:** ${body(m)}`, ...links(m)].join('\n'); let good = true;
        for (const c of splitText(all)) { const d = await call(tok, 'POST', `/channels/${desk}/messages`, { content: c, flags: SILENT, allowed_mentions: none }); if (!d.ok) { good = false; out.push(`desk: ${d.status}`); break; }
          const f = await call(tok, 'POST', `/channels/${feed}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: desk, message_id: String(d.j.id) } }); await call(tok, 'DELETE', `/channels/${desk}/messages/${d.j.id}`); if (!f.ok) { good = false; out.push(`${l} forward: ${f.status}`); break; } }
        if (!good) break; st.seen[t.id] = String(m.id); dirty = true; await save(); }
      out.push(`${l} → ${t.name}: ${ms.length}`); } }
  if (dirty && !dry) await save(); return { out };
}
