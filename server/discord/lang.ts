// Language channels for Server 376: the #welcome language picker, the channel builder and the role matcher.
// Used by index.ts. People: interactions whose custom_id starts with "lang_". Upkeep: ops with the x-lang-secret header.
// Rule (Blue, 25 Dec 2026): nobody's access changes. A language copy is visible only to people who
// (a) picked that language and (b) already hold a role that can see the original channel.
// Later that day: "i dont want people to see english if they dont speak it. just english til they choose their language".
// So op 'hide' takes the English original away, per person, wherever they have the copy. Normal roles are never touched.
import { MAIN, MORE } from './more.ts';
import { CATS2, GROUPS2, LAYOUT, NAMES2 } from './layout2.ts';
import { nextLabel } from './hq.ts';
import { intro } from './texts.ts';
// deno-lint-ignore no-explicit-any
type J = any;
export const GID = '1553468157606367344';
export const DAPI = 'https://discord.com/api/v10';
const B = (n: number) => 1n << BigInt(n);
export const P = { REACT: B(6), MCHAN: B(4), VIEW: B(10), SEND: B(11), MMSG: B(13), EMBED: B(14), ATTACH: B(15), HIST: B(16), MWEBHOOK: B(29), MTHREADS: B(34), PUBTHR: B(35), PRIVTHR: B(36), SENDTHR: B(38) };
const ADMIN = B(3);
// what a copy takes over from the original besides "can view"
export const COPY = P.REACT | P.SEND | P.HIST | P.PUBTHR | P.PRIVTHR | P.SENDTHR;
// webhooks and thread clean-up come from BabelBot's own server role (checked in 'plan'); our bot doesn't hold those rights
export const BABEL_ALLOW = P.VIEW | P.SEND | P.EMBED | P.HIST | P.REACT | P.PUBTHR | P.PRIVTHR | P.SENDTHR;
export const SELF_ALLOW = P.VIEW | P.SEND | P.MCHAN;
const MPERMS = B(28); // Manage Permissions

// the roles that open channels today, and what their language twin is called
export let GROUPS: Record<string, { id: string; name: string }> = {
  P: { id: '1553485742695776256', name: 'Player' },
  R: { id: '1553483948309614773', name: 'R5/R4' },
  T: { id: '1582413512066736279', name: '10' },
  N: { id: '1582858169519181885', name: 'Peace negotiating' },
};
export const LANGS: Record<string, { flag: string; name: string; ok: string; off: string }> = {
  en: { flag: '🇬🇧', name: 'English', ok: '✅ You’re set to English, so you only see the main channels', off: '' },
  ru: { flag: '🇷🇺', name: 'Русский', ok: '✅ Готово! Твои каналы на русском находятся внизу списка, в разделах с 🇷🇺', off: '⏳ Язык сохранён! Каналы на русском появятся, как только тебе дадут доступ к серверу' },
  de: { flag: '🇩🇪', name: 'Deutsch', ok: '✅ Fertig! Deine deutschen Kanäle findest du unten in der Liste, in den Bereichen mit 🇩🇪', off: '⏳ Sprache gespeichert! Die deutschen Kanäle erscheinen, sobald du Zugang zum Server bekommst' },
  fr: { flag: '🇫🇷', name: 'Français', ok: '✅ C’est fait ! Tes salons en français sont en bas de la liste, dans les catégories avec 🇫🇷', off: '⏳ Langue enregistrée ! Les salons en français apparaîtront dès que tu auras accès au serveur' },
  es: { flag: '🇪🇸', name: 'Español', ok: '✅ ¡Listo! Tus canales en español están abajo en la lista, en las categorías con 🇪🇸', off: '⏳ ¡Idioma guardado! Los canales en español aparecerán cuando te den acceso al servidor' },
  ja: { flag: '🇯🇵', name: '日本語', ok: '✅ 完了！日本語のチャンネルはリストの下の、🇯🇵 が付いたカテゴリにあります', off: '⏳ 言語を保存しました！サーバーへのアクセスが許可されると、日本語のチャンネルが表示されます' },
  uk: { flag: '🇺🇦', name: 'Українська', ok: '✅ Готово! Твої канали українською внизу списку, у розділах з 🇺🇦', off: '⏳ Мову збережено! Канали українською з’являться, щойно тобі дадуть доступ до сервера' },
  pt: { flag: '🇵🇹', name: 'Português', ok: '✅ Pronto! Os teus canais em português estão no fundo da lista, nas categorias com 🇵🇹', off: '⏳ Idioma guardado! Os canais em português aparecem assim que tiveres acesso ao servidor' },
};
// original channel -> its name in each language (order here = order in the category)
export let CHANS: [string, Record<string, string>][] = [
  ['1553468158667661323', { ru: '👑королевство-376', de: '👑königreich-376', fr: '👑royaume-376', es: '👑reino-376', ja: '👑キングダム376', uk: '👑королівство-376', pt: '👑reino-376' }],
  ['1553473012555055155', { ru: '🎁подарочные-коды', de: '🎁geschenkcodes', fr: '🎁codes-cadeaux', es: '🎁códigos-de-regalo', ja: '🎁ギフトコード', uk: '🎁подарункові-коди', pt: '🎁códigos-de-presente' }],
  ['1565794525820100668', { ru: '🏰война-королевств', de: '🏰königreichskrieg', fr: '🏰guerre-des-royaumes', es: '🏰guerra-de-reinos', ja: '🏰キングダム戦争', uk: '🏰війна-королівств', pt: '🏰guerra-dos-reinos' }],
  ['1575245630065090570', { ru: '☮️перемирие-и-правила', de: '☮️nap-und-uni', fr: '☮️nap-et-uni', es: '☮️nap-y-uni', ja: '☮️napとuni', uk: '☮️перемир’я-і-правила', pt: '☮️nap-e-uni' }],
  ['1577160477845233846', { ru: '✋🏽помогите-я-новичок', de: '✋🏽hilfe-ich-bin-neu', fr: '✋🏽aide-je-suis-nouveau', es: '✋🏽ayuda-soy-nuevo', ja: '✋🏽初心者ヘルプ', uk: '✋🏽допоможіть-я-новачок', pt: '✋🏽ajuda-sou-novo' }],
  ['1553474129212997667', { ru: '📚общие-гайды', de: '📚allgemeine-guides', fr: '📚guides-généraux', es: '📚guías-generales', ja: '📚総合ガイド', uk: '📚загальні-гайди', pt: '📚guias-gerais' }],
  ['1567685564491235401', { ru: '🏰гайды-по-войне-королевств', de: '🏰königreichskrieg-guides', fr: '🏰guides-guerre-des-royaumes', es: '🏰guías-guerra-de-reinos', ja: '🏰キングダム戦争ガイド', uk: '🏰гайди-війна-королівств', pt: '🏰guias-guerra-dos-reinos' }],
  ['1553474240978747412', { ru: '⁉️запросы-гайдов', de: '⁉️guide-anfragen', fr: '⁉️demandes-de-guides', es: '⁉️pedir-guías', ja: '⁉️ガイドのリクエスト', uk: '⁉️запити-гайдів', pt: '⁉️pedidos-de-guias' }],
  ['1577707686957551736', { ru: '🎭гайды-по-событиям', de: '🎭event-guides', fr: '🎭guides-des-événements', es: '🎭guías-de-eventos', ja: '🎭イベントガイド', uk: '🎭гайди-по-подіях', pt: '🎭guias-de-eventos' }],
  ['1578950502131957851', { ru: 'прошлые-стратегии', de: 'frühere-strategien', fr: 'anciennes-stratégies', es: 'estrategias-pasadas', ja: '過去の戦略', uk: 'минулі-стратегії', pt: 'estratégias-antigas' }],
  ['1579553658952097953', { ru: '👹гайд-король-демонов', de: '👹dämonenkönig-guide', fr: '👹guide-roi-démon', es: '👹guía-rey-demonio', ja: '👹魔王ガイド', uk: '👹гайд-король-демонів', pt: '👹guia-rei-demónio' }],
  ['1582858712656257045', { ru: 'мирный-чат', de: 'friedens-chat', fr: 'chat-de-paix', es: 'chat-de-paz', ja: '和平チャット', uk: 'мирний-чат', pt: 'chat-de-paz' }],
  ['1582858937684983951', { ru: 'итоги-и-заметки', de: 'zusammenfassungen-und-notizen', fr: 'résumés-et-notes', es: 'resúmenes-y-notas', ja: 'まとめとメモ', uk: 'підсумки-та-нотатки', pt: 'resumos-e-notas' }],
  ['1583197595466211379', { ru: 'предложения', de: 'vorschläge', fr: 'propositions', es: 'propuestas', ja: '提案', uk: 'пропозиції', pt: 'propostas' }],
  ['1583197716421414952', { ru: 'голосования', de: 'umfragen', fr: 'sondages', es: 'encuestas', ja: '投票', uk: 'голосування', pt: 'votações' }],
  ['1564384973673463959', { ru: 'голоса-и-объявления', de: 'abstimmungen-und-ankündigungen', fr: 'votes-et-annonces', es: 'votos-y-anuncios', ja: '投票とお知らせ', uk: 'голоси-й-оголошення', pt: 'votos-e-anúncios' }],
  ['1564514042779795546', { ru: '💥атаки-на-святилище-и-ресурсы', de: '💥sanctuary-und-ressourcen-angriffe', fr: '💥attaques-sanctuaire-et-ressources', es: '💥ataques-santuario-y-recursos', ja: '💥聖域と資源への攻撃', uk: '💥атаки-на-святилище-й-ресурси', pt: '💥ataques-santuário-e-recursos' }],
  ['1565415253938929785', { ru: '💥жалобы-на-грабежи', de: '💥plünderungs-beschwerden', fr: '💥plaintes-pillage', es: '💥quejas-de-saqueo', ja: '💥略奪の苦情', uk: '💥скарги-на-грабежі', pt: '💥queixas-de-saque' }],
  ['1570834728163090593', { ru: 'предупреждения-игрокам', de: 'spieler-verwarnungen', fr: 'avertissements-joueurs', es: 'avisos-a-jugadores', ja: 'プレイヤーへの警告', uk: 'попередження-гравцям', pt: 'avisos-a-jogadores' }],
  ['1553521902721703946', { ru: '👋знакомство', de: '👋vorstellungen', fr: '👋présentations', es: '👋presentaciones', ja: '👋自己紹介', uk: '👋знайомство', pt: '👋apresentações' }],
  ['1553475274539012196', { ru: '🌐общий-чат', de: '🌐allgemein', fr: '🌐général', es: '🌐general', ja: '🌐総合チャット', uk: '🌐загальний-чат', pt: '🌐geral' }],
  ['1553475314284363776', { ru: '😜мемы', de: '😜memes', fr: '😜mèmes', es: '😜memes', ja: '😜ミーム', uk: '😜меми', pt: '😜memes' }],
  ['1553475330776244305', { ru: '🐕питомцы', de: '🐕haustiere', fr: '🐕animaux', es: '🐕mascotas', ja: '🐕ペット', uk: '🐕улюбленці', pt: '🐕animais' }],
  ['1566597866963734528', { ru: '🥘еда', de: '🥘essen', fr: '🥘cuisine', es: '🥘comida', ja: '🥘食べ物', uk: '🥘їжа', pt: '🥘comida' }],
  ['1566601825166036992', { ru: '🧶творчество', de: '🧶basteln', fr: '🧶loisirs-créatifs', es: '🧶manualidades', ja: '🧶手芸', uk: '🧶творчість', pt: '🧶artesanato' }],
  ['1575256210876276746', { ru: 'помощь-с-голосованиями', de: 'hilfe-bei-umfragen', fr: 'aide-aux-votes', es: 'ayuda-con-votaciones', ja: '投票のお手伝い', uk: 'допомога-з-голосуванням', pt: 'ajuda-com-votações' }],
  ['1578804044775039057', { ru: 'праздничное-веселье', de: 'festlicher-spaß', fr: 'fêtes-pour-tous', es: 'diversión-festiva', ja: 'お祭り広場', uk: 'святкові-веселощі', pt: 'diversão-festiva' }],
  ['1582405634530349148', { ru: 'топ-10', de: 'top-10', fr: 'top-10', es: 'top-10', ja: 'トップ10', uk: 'топ-10', pt: 'top-10' }],
];
// forums, copied only once Blue says so (op 'build' with forums:true). Tested 25 Dec 2026: BabelBot can't copy a forum into a forum, but a forum
// into a normal channel works both ways, each post becoming a thread. Leaders can write in the threads but not start posts, same as in the originals.
export let FORUMS: [string, Record<string, string>][] = [
  ['1579950321453633576', { ru: 'форум-r4-r5', de: 'r4-r5-forum', fr: 'forum-r4-r5', es: 'foro-r4-r5', ja: 'r4-r5フォーラム', uk: 'форум-r4-r5', pt: 'fórum-r4-r5' }],
  ['1579859380034216048', { ru: 'стратегия-квк', de: 'kvk-strategie', fr: 'stratégie-kvk', es: 'estrategia-kvk', ja: 'kvk戦略', uk: 'стратегія-квк', pt: 'estratégia-kvk' }],
];
// the same categories as the originals (Blue, 25 Dec 2026: "make sure you replicate the categories too"), in the order they stand on the server
export let CATS: { key: string; names: Record<string, string>; ch: string[] }[] = [
  { key: 'news', names: { ru: '1️⃣ Объявления сервера', de: '1️⃣ Server-Ankündigungen', fr: '1️⃣ Annonces du serveur', es: '1️⃣ Anuncios del servidor', ja: '1️⃣ サーバーのお知らせ', uk: '1️⃣ Оголошення сервера', pt: '1️⃣ Anúncios do servidor' },
    ch: ['1553468158667661323', '1553473012555055155', '1565794525820100668', '1575245630065090570', '1577160477845233846'] },
  { key: 'game', names: { ru: '📖| Игровые материалы', de: '📖| Spielhilfen', fr: '📖| Ressources du jeu', es: '📖| Recursos del juego', ja: '📖| ゲーム資料', uk: '📖| Ігрові матеріали', pt: '📖| Recursos do jogo' },
    ch: ['1553474129212997667', '1567685564491235401', '1553474240978747412', '1577707686957551736', '1578950502131957851', '1579553658952097953'] },
  { key: 'peace', names: { ru: 'Мирный чат', de: 'Friedens-Chat', fr: 'Chat de paix', es: 'Chat de paz', ja: '和平チャット', uk: 'Мирний чат', pt: 'Chat de paz' },
    ch: ['1582858712656257045', '1582858937684983951', '1583197595466211379', '1583197716421414952'] },
  { key: 'r45', names: { ru: 'Обсуждения R4/R5', de: 'R4/R5-Besprechungen', fr: 'Discussions R4/R5', es: 'Debates R4/R5', ja: 'R4/R5の話し合い', uk: 'Обговорення R4/R5', pt: 'Discussões R4/R5' },
    ch: ['1579859380034216048', '1579950321453633576', '1564384973673463959'] },
  { key: 'rules', names: { ru: '📝Соблюдение правил', de: '📝Regeln', fr: '📝Respect des règles', es: '📝Cumplimiento de reglas', ja: '📝ルール管理', uk: '📝Дотримання правил', pt: '📝Cumprimento das regras' },
    ch: ['1564514042779795546', '1565415253938929785', '1570834728163090593'] },
  { key: 'talk', names: { ru: '🗣️Общение', de: '🗣️Allgemeine Gespräche', fr: '🗣️Discussions générales', es: '🗣️Charlas generales', ja: '🗣️雑談', uk: '🗣️Спілкування', pt: '🗣️Conversas gerais' },
    ch: ['1553521902721703946', '1553475274539012196', '1553475314284363776', '1553475330776244305', '1566597866963734528', '1566601825166036992', '1575256210876276746', '1578804044775039057'] },
  { key: 'old', names: { ru: 'Архив', de: 'Archiv', fr: 'Archives', es: 'Archivo', ja: 'アーカイブ', uk: 'Архів', pt: 'Arquivo' }, ch: ['1582405634530349148'] },
];
const CHOOSE: Record<string, string> = { ru: 'Выбери свой язык', de: 'Wähle deine Sprache', fr: 'Choisis ta langue', es: 'Elige tu idioma', ja: '言語を選んでください', uk: 'Обери свою мову', pt: 'Escolhe o teu idioma' };
export const THREADS: Record<string, string> = { ru: '💬 Каждый пост из форума {c} появляется здесь отдельной веткой. Нажми на значок веток вверху канала, чтобы их увидеть', de: '💬 Jeder Beitrag aus dem Forum {c} erscheint hier als Thread. Tippe oben im Kanal auf das Thread-Symbol, um sie zu sehen',
  fr: '💬 Chaque post du forum {c} apparaît ici sous forme de fil. Touche l’icône des fils en haut du salon pour les voir', es: '💬 Cada publicación del foro {c} aparece aquí como un hilo. Toca el icono de hilos arriba en el canal para verlos',
  ja: '💬 フォーラム {c} の投稿は、ここではスレッドとして表示されます。チャンネル上部のスレッドアイコンをタップすると見られます', uk: '💬 Кожен допис із форуму {c} з’являється тут окремою гілкою. Натисни на значок гілок угорі каналу, щоб їх побачити',
  pt: '💬 Cada publicação do fórum {c} aparece aqui como uma thread. Toca no ícone das threads no topo do canal para as veres',
  it: '💬 Ogni post del forum {c} appare qui come thread. Tocca l’icona dei thread in alto nel canale per vederli', pl: '💬 Każdy post z forum {c} pojawia się tutaj jako wątek. Dotknij ikony wątków na górze kanału, żeby je zobaczyć',
  tr: '💬 {c} forumundaki her gönderi burada bir alt başlık olarak görünür. Görmek için kanalın üstündeki alt başlık simgesine dokun', nl: '💬 Elk bericht uit het forum {c} verschijnt hier als thread. Tik bovenaan het kanaal op het threadicoon om ze te zien',
  sv: '💬 Varje inlägg i forumet {c} visas här som en tråd. Tryck på trådikonen högst upp i kanalen för att se dem', el: '💬 Κάθε δημοσίευση του φόρουμ {c} εμφανίζεται εδώ ως νήμα. Πάτα το εικονίδιο νημάτων στο πάνω μέρος του καναλιού για να τα δεις',
  vi: '💬 Mỗi bài trong diễn đàn {c} hiện ở đây dưới dạng một chủ đề. Nhấn vào biểu tượng chủ đề ở đầu kênh để xem', zh: '💬 论坛 {c} 的每个帖子在这里都会显示为一个子区。点击频道顶部的子区图标即可查看',
  ko: '💬 {c} 포럼의 각 게시글은 여기에서 스레드로 표시돼요. 채널 위쪽의 스레드 아이콘을 눌러 확인하세요' };
// the later languages (more.ts) only have the main chats
for (const l in MORE) {
  const m = MORE[l]; LANGS[l] = { flag: m.flag, name: m.name, ok: m.ok, off: m.off }; CHOOSE[l] = m.choose;
  for (const [n, id] of MAIN.entries()) CHANS.find(c => c[0] === id)![1][l] = m.ch[n];
  for (const c of CATS) if (m.cats[c.key]) c.names[l] = m.cats[c.key];
}
// the originals that are copied; with a language: the ones that language has a copy of
export const listOf = (s: State, l?: string) => (s.forums ? [...CHANS, ...FORUMS] : CHANS).filter(c => s.layout === 2 || !l || !MORE[l] || MAIN.includes(c[0]));
// The tidy-up of 29 Dec 2026: the state says which channel list counts. 1 = everything above, 2 = layout2.ts (15 channels, the same in all languages).
const V1 = { GROUPS, CHANS, FORUMS, CATS };
export function useLayout(s: State) {
  if (s.layout !== 2) { ({ GROUPS, CHANS, FORUMS, CATS } = V1); return; }
  const id = (k: string) => (s.ids || {})[k], rows = (forum: boolean) => LAYOUT.filter(c => !!c.forum === forum && id(c.key)).map(c => [id(c.key), Object.fromEntries(Object.keys(NAMES2).map(l => [l, NAMES2[l].names[c.key]]))] as [string, Record<string, string>]);
  GROUPS = Object.fromEntries(Object.keys(GROUPS2).map(g => [g, { id: V1.GROUPS[g] ? V1.GROUPS[g].id : (s.groups || {})[g] || '', name: GROUPS2[g] }]));
  CHANS = rows(false); FORUMS = rows(true);
  CATS = CATS2.map(k => ({ key: k, names: Object.fromEntries(Object.keys(NAMES2).map(l => [l, NAMES2[l].cats[k]])), ch: LAYOUT.filter(c => c.cat === k && id(c.key)).map(c => id(c.key)) }));
}
// guides and notes: the copies only get new posts, so with hide = 'chats' these stay visible in English
export const KEEP = ['1553474129212997667', '1567685564491235401', '1577707686957551736', '1578950502131957851', '1579553658952097953', '1582858937684983951'];

// the chats where the real polls are: English stays open there next to the copy
export const pollChats = (s: State): string[] => s.layout === 2 ? LAYOUT.filter(c => c.polls && (s.ids || {})[c.key]).map(c => (s.ids || {})[c.key]) : [];
// a poll as text (Blue, 31 Dec: "make it so that the question and answers are typed in the post too when a poll is posted"), brought in as a forward: BabelBot only carries the bot's forwarded posts over
export const pollText = (m: J): string => [`📊 **${String((m.poll.question || {}).text || '').replace(/\*/g, '').trim()}**`, ...((m.poll.answers || []) as J[]).map(a => { const q = a.poll_media || {}; return `• ${q.emoji && !q.emoji.id && q.emoji.name ? q.emoji.name + ' ' : ''}${q.text || ''}`.trimEnd(); })].join('\n');
async function typePoll(tok: string, db: J, to: string, content: string): Promise<boolean> {
  const q = await db.from('app_kv').select('v').eq('k', 'rep376').maybeSingle(), box = q.data && q.data.v && q.data.v.ch && q.data.v.ch.box; if (!box) return false; // the mods' thread where the bot writes first
  const d = await call(tok, 'POST', `/channels/${box}/messages`, { content, flags: 4100, allowed_mentions: { parse: [] } }); if (!d.ok) return false;
  const f = await call(tok, 'POST', `/channels/${to}/messages`, { message_reference: { type: 1, guild_id: GID, channel_id: box, message_id: String(d.j.id) }, flags: 4096 }); await call(tok, 'DELETE', `/channels/${box}/messages/${d.j.id}`); return f.ok;
}

// ---------- permissions ----------
export type Ow = { id: string; type: number; allow: string; deny: string };
export type Role = { id: string; name: string; permissions: string; position: number; managed?: boolean; tags?: J };
export const big = (x: unknown) => BigInt(String(x ?? '0'));
// what someone holding exactly these roles can do in a channel
export function effective(roleIds: string[], ow: Ow[], perms: Record<string, bigint>, gid = GID): bigint {
  let b = perms[gid] || 0n;
  for (const r of roleIds) b |= perms[r] || 0n;
  if (b & ADMIN) return ~0n;
  const e = ow.find(o => o.id === gid);
  if (e) b = (b & ~big(e.deny)) | big(e.allow);
  let a = 0n, d = 0n;
  for (const o of ow) if (o.type === 0 && o.id !== gid && roleIds.includes(o.id)) { a |= big(o.allow); d |= big(o.deny); }
  return (b & ~d) | a;
}
export function copyOverwrites(orig: Ow[], perms: Record<string, bigint>, lr: Record<string, string>, self: string, babel: string, gid = GID): Ow[] {
  const out: Ow[] = [];
  const put = (id: string, a: bigint, d: bigint) => { if (a || d) out.push({ id, type: 0, allow: String(a), deny: String(d) }); };
  const e = orig.find(o => o.id === gid);
  put(gid, e ? big(e.allow) & COPY : 0n, (e ? big(e.deny) & COPY : 0n) | P.VIEW);
  for (const o of orig) if (o.type === 0 && o.id !== gid && o.id !== self && o.id !== babel && (Object.values(GROUPS).some(g => g.id === o.id) || o.id === '1553493093872042107'))
    put(o.id, big(o.allow) & COPY, big(o.deny) & COPY);
  for (const g in GROUPS) if (lr[g] && (effective([GROUPS[g].id], orig, perms, gid) & P.VIEW)) put(lr[g], P.VIEW, 0n);
  put(self, SELF_ALLOW, 0n);
  put(babel, BABEL_ALLOW, 0n);
  return out;
}
// A forum's copies are normal chats. BabelBot shows every forum post there as a thread, and answers go both ways, but a post that starts in a copy never reaches the English forum (tried on 31 Dec). So in the copies of these forums people only write inside the threads
export const THREAD_ONLY = ['note', 'prop'];
export const inThreads = (allow: bigint) => allow & ~(P.SEND | P.PUBTHR | P.PRIVTHR);
export const forCopy = (s: State, c: J): Ow[] => THREAD_ONLY.some(k => (s.ids || {})[k] === c.id) ? (c.permission_overwrites as Ow[]).map(o => ({ ...o, allow: String(inThreads(big(o.allow))) })) : c.permission_overwrites;
export const groupsOf = (roles: string[]) => Object.keys(GROUPS).filter(g => roles.includes(GROUPS[g].id));
export const twinsFor = (roles: string[], lr: Record<string, string>) => groupsOf(roles).map(g => lr[g]).filter(Boolean);
// every mix of the four roles: can they see and write in the copy exactly as in the original?
export function checkCopy(orig: Ow[], copy: Ow[], perms: Record<string, bigint>, lr: Record<string, string>, gid = GID): string[] {
  const ks = Object.keys(GROUPS), bad: string[] = [];
  for (let m = 0; m < 1 << ks.length; m++) {
    const held = ks.filter((_, i) => m & (1 << i)), ids = held.map(k => GROUPS[k].id);
    const o = effective(ids, orig, perms, gid), withLang = effective([...ids, ...held.map(k => lr[k])], copy, perms, gid), noLang = effective(ids, copy, perms, gid);
    const see = !!(o & P.VIEW), see2 = !!(withLang & P.VIEW);
    // people with no role at all (not let in yet) get their language once they have a role
    if (see !== see2 && held.length) bad.push(`${held.join('+') || 'none'} view ${see}->${see2}`);
    if (noLang & P.VIEW) bad.push(`${held.join('+') || 'none'} sees it without the language`);
    if (see && held.length && (o & COPY) !== (withLang & COPY)) bad.push(`${held.join('+')} rights differ`);
  }
  return bad;
}

// ---------- Discord ----------
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function call(tok: string, method: string, path: string, body?: unknown, reason?: string): Promise<{ ok: boolean; status: number; j: J }> {
  for (let t = 0; ; t++) {
    const r = await fetch(DAPI + path, { method, headers: { authorization: 'Bot ' + tok, 'content-type': 'application/json', ...(reason ? { 'x-audit-log-reason': encodeURIComponent(reason) } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = r.status === 204 ? null : await r.json().catch(() => null);
    if (r.status === 429 && t < 6 && !(j && j.retry_after > 45)) { // a longer wait would outlive the run: say so, the next run goes on
      await sleep(Math.min(60e3, Math.ceil(((j && j.retry_after) || 1) * 1000) + 100)); continue; }
    if (r.status >= 500 && t < 3) { await sleep(1000 * (t + 1)); continue; }
    return { ok: r.ok, status: r.status, j };
  }
}
export type State = { on?: boolean; langs?: string[]; roles?: Record<string, Record<string, string>>; cats?: Record<string, string>; tree?: Record<string, Record<string, string>>; chans?: Record<string, Record<string, string>>; home?: string; posts?: Record<string, string>; tests?: string[]; forums?: boolean;
  hide?: '' | 'chats' | 'all'; opens?: Record<string, string>; admins?: string[];
  layout?: number; ids?: Record<string, string>; groups?: Record<string, string>; hq?: boolean; help?: boolean; gone?: Record<string, Record<string, string>>; goneCats?: string[]; goneRoles?: string[] };
export const loadState = async (db: J): Promise<State> => { const { data } = await db.from('app_kv').select('v').eq('k', 'lang376').maybeSingle(); const s: State = (data && data.v) || {}; useLayout(s); return s; };
export const saveState = async (db: J, s: State) => { const { error } = await db.from('app_kv').upsert({ k: 'lang376', v: s, updated_at: new Date().toISOString() }); if (error) throw new Error('state not saved: ' + error.message); };
export const allTwins = (s: State) => new Set(Object.values(s.roles || {}).flatMap(o => Object.values(o)));
// add or take away only our own language roles; never touches any other role
async function match(tok: string, s: State, uid: string, have: string[], lang: string): Promise<{ add: string[]; del: string[]; fail: number }> {
  const want = new Set(lang === 'en' ? [] : twinsFor(have, (s.roles || {})[lang] || {})), ours = allTwins(s);
  const add = [...want].filter(r => !have.includes(r)), del = have.filter(r => ours.has(r) && !want.has(r));
  let fail = 0;
  for (const r of add) if (!(await call(tok, 'PUT', `/guilds/${GID}/members/${uid}/roles/${r}`, undefined, 'Language picker')).ok) fail++;
  for (const r of del) if (!(await call(tok, 'DELETE', `/guilds/${GID}/members/${uid}/roles/${r}`, undefined, 'Language picker')).ok) fail++;
  return { add, del, fail };
}
// the English channels someone doesn't need: the ones they have in their own language
export function hideList(s: State, have: string[], lang: string): string[] {
  if (!s.hide || lang === 'en' || have.some(r => (s.admins || []).includes(r))) return []; // Discord shows admins everything anyway
  const g = groupsOf(have), cm = (s.chans || {})[lang] || {}, lr = (s.roles || {})[lang] || {};
  return listOf(s).map(c => c[0]).filter(id => cm[id] && !(s.hide === 'chats' && KEEP.includes(id)) && g.some(k => lr[k] && ((s.opens || {})[id] || '').includes(k)));
}
type Pick = { discord_id: string; lang: string; hid?: string[] | null; named?: string[] | null };
const ruleFor = (c: J | undefined, uid: string): Ow | undefined => ((c || {}).permission_overwrites || []).find((o: Ow) => o.type === 1 && o.id === uid);
export const isOurs = (o?: Ow) => !!o && big(o.allow) === 0n && big(o.deny) === P.VIEW;
export const isInvite = (o?: Ow) => !!o && big(o.allow) === P.VIEW && big(o.deny) === 0n; // an admin added them to the channel by name, nothing more
// hides or brings back originals for one person. 'hid' = the ones we hid ourselves. 'named' = those of them where an admin had added the person by name:
// that invite is swapped for the copy, and given back with the original. Any other rule an admin made for someone is never touched
async function setHidden(tok: string, db: J, p: Pick, want: string[], chans: J[] | null): Promise<{ add: number; del: number; fail: number; err?: string }> {
  const uid = p.discord_id, now = new Set(p.hid || []), named = new Set(p.named || []), out: { add: number; del: number; fail: number; err?: string } = { add: 0, del: 0, fail: 0 };
  const save = async (hid: string[]) => { const { error } = await db.from('lang_pick').update({ hid, named: [...named] }).eq('gid', GID).eq('discord_id', uid); if (error) throw new Error('hidden list not saved: ' + error.message); p.hid = hid; p.named = [...named]; };
  const put = (id: string, allow: bigint, deny: bigint) => call(tok, 'PUT', `/channels/${id}/permissions/${uid}`, { type: 1, allow: String(allow), deny: String(deny) }, 'Language picker');
  for (const id of p.hid || []) if (!want.includes(id)) {
    let r = named.has(id) ? await put(id, P.VIEW, 0n) : null;
    if (!r || r.status === 404) r = await call(tok, 'DELETE', `/channels/${id}/permissions/${uid}`, undefined, 'Language picker');
    if (r.ok || r.status === 404) { now.delete(id); named.delete(id); out.del++; } else { out.fail++; out.err ||= `${id}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; }
  }
  const add = want.filter(id => !now.has(id));
  if (add.length) {
    let list = chans; if (!list) { const r = await call(tok, 'GET', `/guilds/${GID}/channels`); list = r.ok ? r.j as J[] : []; }
    const rule = (id: string) => ruleFor(list!.find(x => x.id === id), uid);
    const todo = add.filter(id => !rule(id) || isInvite(rule(id)));
    for (const id of todo) if (rule(id)) named.add(id); else named.delete(id);
    if (todo.length) await save([...new Set([...now, ...todo])]); // written first: if we stop half way, everything we may have hidden is still on the list
    for (const id of todo) {
      if (!list.some(x => x.id === id)) { out.fail++; now.delete(id); continue; }
      const r = await put(id, 0n, P.VIEW);
      if (r.ok) { now.add(id); out.add++; } else { named.delete(id); out.fail++; out.err ||= `${id}: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; }
    }
  }
  if (out.add || out.del || add.length) await save([...now]);
  return out;
}
// language roles and hidden originals together, in the order that never leaves someone with neither
async function apply(tok: string, db: J, s: State, p: Pick, have: string[], chans: J[] | null) {
  const hid = p.hid || [], want = hideList(s, have, p.lang);
  const back = hid.some(id => !want.includes(id)) ? await setHidden(tok, db, p, hid.filter(id => want.includes(id)), chans) : { add: 0, del: 0, fail: 0 };
  if (back.fail) return { add: [] as string[], del: [] as string[], fail: back.fail, hidden: 0, shown: back.del, err: back.err };
  const r = await match(tok, s, p.discord_id, have, p.lang);
  if (r.fail) return { ...r, hidden: 0, shown: back.del, err: 'role' };
  const h = await setHidden(tok, db, p, want, chans);
  return { ...r, fail: h.fail, hidden: h.add, shown: back.del, err: h.err };
}
const nextRow = (l: string) => ({ type: 1, components: [{ type: 2, style: 1, custom_id: 'hq_me', label: nextLabel(l), emoji: { name: '🛡️' } }] });
const pickerMsg = (s: State) => ({
  content: ['🌐 **Choose your language**', ...(s.langs || []).map(l => CHOOSE[l]).filter(Boolean),
    '', s.hide ? '-# Your chats switch to the language you pick. Pick English any time to switch back' + (s.hq ? '\n\n🛡️ Then tap **Name and alliance** to set your alliance, role and in-game name' : '') : '-# You’ll get the same chats you can see now, in your own language. You can change it here any time'].join('\n'),
  components: [{ type: 1, components: [{ type: 3, custom_id: 'lang_pick', placeholder: '🌐 Language · Язык · Sprache · Langue · Idioma', min_values: 1, max_values: 1,
    options: ['en', ...(s.langs || [])].map(l => ({ label: LANGS[l].name, value: l, emoji: { name: LANGS[l].flag } })) }] }, ...(s.hq ? [{ type: 1, components: [...nextRow('en').components, ...(s.help ? [{ type: 2, style: 2, custom_id: 'help_my', label: 'Help', emoji: { name: '❓' } }] : [])] }] : [])],
  allowed_mentions: { parse: [] },
});

// ---------- someone picks a language ----------
export async function langInteraction(i: J, tok: string, db: J, later: (p: Promise<unknown>) => void): Promise<J> {
  const eph = (content: string) => ({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });
  const uid = String((i.member && i.member.user && i.member.user.id) || ''), l = String(((i.data && i.data.values) || [])[0] || '');
  const s = await loadState(db);
  if (String(i.guild_id) !== GID || !/^\d{5,25}$/.test(uid) || !(l === 'en' || (s.langs || []).includes(l))) return eph('Sorry, that one isn’t ready yet');
  if (!s.on) return eph('⏳ The language channels aren’t open yet, try again soon');
  const have: string[] = (i.member.roles || []).map(String);
  later((async () => {
    const { error } = await db.from('lang_pick').upsert({ gid: GID, discord_id: uid, lang: l, by: 'self', at: new Date().toISOString() });
    const { data: row } = await db.from('lang_pick').select('hid, named').eq('gid', GID).eq('discord_id', uid).maybeSingle();
    const r = error ? { fail: 1 } : await apply(tok, db, s, { discord_id: uid, lang: l, hid: row && row.hid, named: row && row.named }, have, null);
    const text = r.fail ? 'Something went wrong, please try again in a minute' : l === 'en' || twinsFor(have, (s.roles || {})[l]).length ? LANGS[l].ok : LANGS[l].off;
    await call(tok, 'PATCH', `/webhooks/${i.application_id}/${i.token}/messages/@original`, { content: text, components: s.hq && !r.fail ? [nextRow(l)] : [], allowed_mentions: { parse: [] } });
  })());
  return { type: 5, data: { flags: 64 } };
}

// ---------- upkeep (called with the secret only) ----------
export async function langOp(b: J, tok: string, db: J): Promise<J> {
  const t0 = Date.now(), budget = 100e3, a = String(b.a || ''), s = await loadState(db);
  const live = async () => {
    const [ch, ro, me] = [await call(tok, 'GET', `/guilds/${GID}/channels`), await call(tok, 'GET', `/guilds/${GID}/roles`), await call(tok, 'GET', '/users/@me')];
    if (!ch.ok || !ro.ok || !me.ok) throw new Error(`can’t read the server (${ch.status}/${ro.status}/${me.status})`);
    const roles = ro.j as Role[], perms: Record<string, bigint> = Object.fromEntries(roles.map(r => [r.id, big(r.permissions)]));
    const self = roles.find(r => r.tags && r.tags.bot_id === String(me.j.id)), babel = roles.find(r => r.tags && r.tags.bot_id === '1345392991413735434');
    if (!self || !babel) throw new Error('bot role missing: ' + (!self ? 'ours' : 'BabelBot'));
    // Discord only shows a bot the channels it can open, and ours stays out of the private ones.
    // Their settings are read once from Blue's own view and kept in app_kv 'lang_orig' (op 'orig').
    const { data: od } = await db.from('app_kv').select('v').eq('k', 'lang_orig').maybeSingle();
    const origs = ((od && od.v && od.v.rows) || []) as J[], seen = ch.j as J[];
    const orig = (id: string) => seen.find(c => c.id === id) || origs.find(c => c.id === id);
    return { chans: seen, orig, roles, perms, self: self.id, babel: babel.id };
  };
  if (a === 'orig') { // rows "id type slowmode G0/400,P400/0" (hex allow/deny), names in the same order
    const L: Record<string, string> = { G: GID, X: '1553493093872042107', ...Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, g.id])) };
    const rows = (b.rows as string[]).map((r, n) => { const [id, type, slow, ow] = r.split(' ');
      return { id, name: String(b.names[n]), type: Number(type), rate_limit_per_user: Number(slow), permission_overwrites: (ow || '').split(',').filter(Boolean).map(o => { const [al, de] = o.slice(1).split('/'); if (!L[o[0]]) throw new Error('unknown role ' + o); return { id: L[o[0]], type: 0, allow: String(BigInt('0x' + al)), deny: String(BigInt('0x' + de)) }; }) }; });
    const known = [...CHANS, ...FORUMS].map(c => c[0]); if (!rows.length || rows.some(r => !known.includes(r.id))) throw new Error('rows don’t match the channel list');
    const { data: old } = await db.from('app_kv').select('v').eq('k', 'lang_orig').maybeSingle();
    const all = [...((old && old.v && old.v.rows) || []).filter((o: J) => !rows.some(r => r.id === o.id)), ...rows].sort((x, y) => known.indexOf(x.id) - known.indexOf(y.id));
    const { error } = await db.from('app_kv').upsert({ k: 'lang_orig', v: { rows: all }, updated_at: new Date().toISOString() }); if (error) throw new Error(error.message);
    const w = await live(); // where the bot can see the original itself, both readings must agree
    const differs = rows.filter(r => { const c = w.chans.find(x => x.id === r.id); return c && (c.name !== r.name || Object.values(L).some(id => { const f = (o: Ow[]) => { const x = o.find(y => y.id === id); return x ? `${big(x.allow) & (COPY | P.VIEW)}/${big(x.deny) & (COPY | P.VIEW)}` : '0/0'; }; return f(c.permission_overwrites) !== f(r.permission_overwrites); })); }).map(r => r.name);
    return { saved: rows.length, compared: rows.filter(r => w.chans.some(x => x.id === r.id)).length, differs };
  }
  if (a === 'state') return { state: s };
  if (a === 'roster') { // reads only: who holds a leader role, and how often each person wrote in b.ch (channels or threads) over the last b.days days
    const ro = await call(tok, 'GET', `/guilds/${GID}/roles`), m = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000`); if (!ro.ok || !m.ok) throw new Error(`roster: ${ro.status}/${m.status}`);
    const name = Object.fromEntries((ro.j as J[]).map(r => [r.id, r.name])), ours = allTwins(s), from = String((BigInt(Date.now() - Number(b.days || 14) * 864e5) - 1420070400000n) << 22n), said: Record<string, J> = {}, read: J = {};
    // b.copies: also the threads people write in under the language copies of these originals, counted together
    const list: [string, string][] = (b.ch || []).map((c: unknown) => [clean(c), clean(c)]);
    if (b.copies) { const th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), of = new Map<string, string>(); if (!th.ok) throw new Error('roster threads: ' + th.status);
      for (const l of s.langs || []) for (const o of b.copies) { const c = ((s.chans || {})[l] || {})[String(o)]; if (c) { of.set(c, o); list.push([c, 'copies ' + o]); } }
      for (const t of th.j.threads as J[]) if (of.has(t.parent_id)) list.push([t.id, 'copies ' + of.get(t.parent_id)]); }
    for (const [id, c] of list) { let after = from, n = 0;
      for (let i = 0; i < 40; i++) { const r = await call(tok, 'GET', `/channels/${id}/messages?after=${after}&limit=100`); if (!r.ok) { read[c + ' ' + id] = 'error ' + r.status; break; } const l = r.j as J[]; if (!l.length) break;
        for (const x of l) if (!x.webhook_id && !x.author.bot) { const p = said[x.author.id] ||= {}; p[c] = (p[c] || 0) + 1; n++; }
        after = l.reduce((t, x) => big(x.id) > big(t) ? x.id : t, after); if (l.length < 100) break; }
      read[c] = (read[c] || 0) + n; }
    return { read, roles: (ro.j as J[]).filter(r => !ours.has(r.id)).map(r => [r.id, r.name, r.position]), people: (m.j as J[]).filter(x => !x.user.bot).map(x => [x.user.id, x.nick || x.user.global_name || x.user.username, x.joined_at.slice(0, 10), (x.roles as string[]).filter(r => !ours.has(r)).map(r => name[r]).join(','), said[x.user.id] || 0]) };
  }
  if (a === 'look') { // reads only: the originals' settings as they are now, and what the bot itself may do there
    const w = await live(), me = await call(tok, 'GET', '/users/@me'), m = await call(tok, 'GET', `/guilds/${GID}/members/${me.j.id}`), mine = (m.j.roles || []).map(String);
    const bits = (x: bigint) => Array.from({ length: 53 }, (_, i) => i).filter(i => x >> BigInt(i) & 1n).join(','), name = (id: string) => id === GID ? '@everyone' : (w.roles.find(r => r.id === id) || { name: id }).name;
    return { bot: mine.map(name), guild: bits(mine.reduce((x: bigint, r: string) => x | w.perms[r], w.perms[GID])), out: listOf(s).map(([id]) => w.chans.find(c => c.id === id)).filter(c => c && (!b.ids || b.ids.includes(c.id))).map((c: J) => ({ id: c.id, name: c.name, bot: bits(effective(mine, c.permission_overwrites, w.perms)), people: c.permission_overwrites.filter((o: Ow) => o.type === 1).length,
      byAdmins: c.permission_overwrites.filter((o: Ow) => o.type === 1 && !isOurs(o)).map((o: Ow) => `${o.id} +${bits(big(o.allow))} -${bits(big(o.deny))}`),
      ow: c.permission_overwrites.filter((o: Ow) => o.type === 0).map((o: Ow) => `${name(o.id)} +${bits(big(o.allow))} -${bits(big(o.deny))}`) })) };
  }
  if (a === 'named') { // reads only: everyone an admin added to an original by name, and whether their roles open it (and so its copy) too
    const w = await live(), out: J[] = [], who: Record<string, J> = {};
    for (const [id] of listOf(s)) { const c = w.chans.find(x => x.id === id); for (const o of (c ? c.permission_overwrites : []) as Ow[]) if (o.type === 1 && !isOurs(o)) {
      const m = who[o.id] ||= await call(tok, 'GET', `/guilds/${GID}/members/${o.id}`), have = m.ok ? (m.j.roles || []).map(String) : [], e = effective(have, c!.permission_overwrites, w.perms);
      out.push([c!.name, o.id, m.ok ? m.j.nick || m.j.user.global_name || m.j.user.username : 'left', `+${big(o.allow)} -${big(o.deny)}`, e & P.VIEW ? 'role too' : 'NAME ONLY', groupsOf(have).join('')].join(' | ')); } }
    return { out };
  }
  if (a === 'myrole') { // the bot's own role carries the account's name: b.name renames it here (Blue, 29 Dec: "i don’t want blue’s HQ in the 376 server")
    const ro = await call(tok, 'GET', `/guilds/${GID}/roles`), me = await call(tok, 'GET', '/users/@me'), r = (ro.j as J[]).find(x => x.tags && x.tags.bot_id === me.j.id); if (!r) throw new Error('no role');
    if (!b.name) return { id: r.id, name: r.name, hoist: r.hoist }; const q = await call(tok, 'PATCH', `/guilds/${GID}/roles/${r.id}`, { name: String(b.name).slice(0, 100) }, 'New name'); return { ok: q.ok, status: q.status, name: q.j && q.j.name, err: q.ok ? '' : JSON.stringify(q.j).slice(0, 200) };
  }
  if (a === 'nick') { const r = await call(tok, 'PATCH', `/guilds/${GID}/members/@me`, { nick: String(b.nick || '').slice(0, 32) }, 'Language picker'); return { ok: r.ok, status: r.status, nick: r.j && r.j.nick, err: r.ok ? undefined : r.j }; }
  if (a === 'plan') { // dry run: reads only
    const w = await live(), lr: Record<string, string> = Object.fromEntries(Object.keys(GROUPS).map(g => [g, 'x' + g])), out: J[] = [];
    for (const [id] of [...CHANS, ...FORUMS]) { const c = w.orig(id); if (!c) { out.push({ id, missing: true }); continue; }
      const cp = copyOverwrites(forCopy(s, c), w.perms, lr, w.self, w.babel);
      out.push({ id, name: c.name, type: c.type, sees: Object.keys(GROUPS).filter(g => cp.some(o => o.id === lr[g])).join(''), bad: checkCopy(forCopy(s, c), cp, w.perms, lr) }); }
    const has = (r: string) => Object.entries(P).filter(([, v]) => ((w.perms[r] | w.perms[GID]) & v) === v).map(([k]) => k).join(' ');
    return { total: w.chans.length, roles: w.roles.length, ours: has(w.self), babel: has(w.babel), out };
  }
  if (a === 'build') { // makes what is missing, then stops; safe to run again
    const w = await live(), langs = ((b.langs as string[]) || s.langs || []).filter(l => LANGS[l] && l !== 'en'), made: string[] = [], left = () => budget - (Date.now() - t0);
    s.langs = langs; if (b.forums) s.forums = true; s.roles ||= {}; s.cats ||= {}; s.chans ||= {};
    const must = (r: { ok: boolean; status: number; j: J }, what: string) => { if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
    for (const l of langs) {
      const L = LANGS[l], lr = (s.roles[l] ||= {}), cm = (s.chans[l] ||= {});
      for (const g in GROUPS) if (!lr[g] || !w.roles.some(r => r.id === lr[g])) {
        lr[g] = must(await call(tok, 'POST', `/guilds/${GID}/roles`, { name: `${L.flag} ${GROUPS[g].name}`, permissions: '0', color: 0, hoist: false, mentionable: false }, 'Language channels'), 'role').id;
        await saveState(db, s); made.push('role ' + l + g);
      }
      if (!s.cats[l] || !w.chans.some(c => c.id === s.cats![l])) {
        const ow = [{ id: GID, type: 0, allow: '0', deny: String(P.VIEW) }, ...Object.values(lr).map(id => ({ id, type: 0, allow: String(P.VIEW), deny: '0' })), { id: w.self, type: 0, allow: String(SELF_ALLOW), deny: '0' }, { id: w.babel, type: 0, allow: String(BABEL_ALLOW), deny: '0' }];
        s.cats[l] = must(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: `${L.flag} ${L.name}`, type: 4, permission_overwrites: ow }, 'Language channels'), 'category').id;
        await saveState(db, s); made.push('category ' + l);
      }
      for (const [k, [id, names]] of listOf(s, l).entries()) {
        if (cm[id] && w.chans.some(c => c.id === cm[id])) continue;
        if (left() < 8000) return { done: false, made };
        const c = w.orig(id); if (!c) throw new Error('original gone: ' + id);
        const ow = copyOverwrites(forCopy(s, c), w.perms, lr, w.self, w.babel), bad = checkCopy(forCopy(s, c), ow, w.perms, lr);
        if (bad.length) throw new Error(`${c.name}: ${bad.join('; ')}`);
        cm[id] = must(await call(tok, 'POST', `/guilds/${GID}/channels`, { name: names[l], type: 0, parent_id: ((s.tree || {})[l] || {})[(CATS.find(x => x.ch.includes(id)) || CATS[0]).key] || s.cats[l], position: k, topic: `= #${c.name}`, rate_limit_per_user: c.rate_limit_per_user || 0, permission_overwrites: ow }, 'Language channels'), names[l]).id;
        await saveState(db, s); made.push(l + ' ' + c.name);
        if (FORUMS.some(f => f[0] === id)) must(await call(tok, 'POST', `/channels/${cm[id]}/messages`, { content: THREADS[l].replace('{c}', `#${c.name}`), allowed_mentions: { parse: [] } }), 'note');
      }
    }
    return { done: true, made };
  }
  if (a === 'cats') { // sorts every language's channels into the same categories as the originals; safe to run again
    const w = await live(), made: string[] = []; let moved = 0; s.tree ||= {};
    const must = (r: { ok: boolean; status: number; j: J }, what: string) => { if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); return r.j; };
    for (const l of s.langs || []) {
      const lr = (s.roles || {})[l] || {}, cm = (s.chans || {})[l] || {}, tr = (s.tree[l] ||= {});
      for (const [n, c] of CATS.entries()) {
        const kids = c.ch.map(id => cm[id]).filter(Boolean); if (!kids.length) continue;
        // the category opens for a language role only if at least one channel in it does
        const sees = Object.values(lr).filter(r => kids.some(k => { const x = w.chans.find(y => y.id === k); const o = x && x.permission_overwrites.find((y: Ow) => y.id === r); return o && (big(o.allow) & P.VIEW); }));
        const body = { name: `${LANGS[l].flag} ${c.names[l]}`, permission_overwrites: [{ id: GID, type: 0, allow: '0', deny: String(P.VIEW) }, ...sees.map(id => ({ id, type: 0, allow: String(P.VIEW), deny: '0' })),
          { id: w.self, type: 0, allow: String(SELF_ALLOW), deny: '0' }, { id: w.babel, type: 0, allow: String(BABEL_ALLOW), deny: '0' }] };
        if (!tr[c.key] || !w.chans.some(x => x.id === tr[c.key])) {
          if (Date.now() - t0 > budget - 8000) return { done: false, made, moved };
          const old = n === 0 && s.cats && s.cats[l] && w.chans.some(x => x.id === s.cats![l]) ? s.cats[l] : ''; // the single category made first becomes the first of the seven
          tr[c.key] = must(old ? await call(tok, 'PATCH', `/channels/${old}`, body, 'Language channels') : await call(tok, 'POST', `/guilds/${GID}/channels`, { ...body, type: 4 }, 'Language channels'), 'category').id;
          await saveState(db, s); made.push(`${l} ${c.key}`);
        }
        for (const [k, id] of kids.entries()) { const x = w.chans.find(y => y.id === id); if (!x || (x.parent_id === tr[c.key] && !b.sort)) continue;
          if (Date.now() - t0 > budget - 8000) return { done: false, made, moved };
          if (x.parent_id !== tr[c.key]) { must(await call(tok, 'PATCH', `/channels/${id}`, { parent_id: tr[c.key], position: k }, 'Language channels'), 'move'); moved++; } }
      }
    }
    // our own categories only: one language after the other, below everything else
    const order = (s.langs || []).flatMap((l, i) => CATS.map((c, n) => ({ id: s.tree![l][c.key], position: 100 + i * 10 + n }))).filter(x => x.id);
    must(await call(tok, 'PATCH', `/guilds/${GID}/channels`, order, 'Language channels'), 'order');
    return { done: true, made, moved };
  }
  if (a === 'fit') { // brings the copies and categories that already exist in line with their originals: name, category, rights. Only says what differs unless b.go
    const w = await live(), out: string[] = []; let left = 0;
    const rows = (o: Ow[]) => o.filter(x => x.type === 0).map(x => `${x.id}:${big(x.allow)}:${big(x.deny)}`).sort().join(' ');
    const fix = async (c: J, body: J, what: string) => { const diff = Object.keys(body).filter(k => k === 'permission_overwrites' ? rows(c[k]) !== rows(body[k]) : k === 'name' ? c.name.toLowerCase() !== body.name.toLowerCase() : c[k] !== body[k]); if (!diff.length) return;
      if (b.go && (Date.now() - t0 > budget - 8000 || out.length >= 110)) { left++; return; }
      if (b.go) { const r = await call(tok, 'PATCH', `/channels/${c.id}`, Object.fromEntries(diff.map(k => [k, body[k]])), 'Language channels'); if (!r.ok) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); }
      out.push(`${what}: ${diff.join(',')}`); };
    for (const l of s.langs || []) { const lr = (s.roles || {})[l] || {}, cm = (s.chans || {})[l] || {}, tr = (s.tree || {})[l] || {};
      for (const c of CATS) { const x = w.chans.find(y => y.id === tr[c.key]); if (!x) continue;
        const sees = Object.keys(GROUPS).filter(g => lr[g] && c.ch.some(id => { const o = w.orig(id); return o && (effective([GROUPS[g].id], o.permission_overwrites, w.perms) & P.VIEW); })).map(g => lr[g]);
        await fix(x, { name: `${LANGS[l].flag} ${c.names[l]}`, permission_overwrites: [{ id: GID, type: 0, allow: '0', deny: String(P.VIEW) }, ...sees.map(id => ({ id, type: 0, allow: String(P.VIEW), deny: '0' })), { id: w.self, type: 0, allow: String(SELF_ALLOW), deny: '0' }, { id: w.babel, type: 0, allow: String(BABEL_ALLOW), deny: '0' }] }, `${l} ${c.key}`); }
      for (const [id, names] of listOf(s, l)) { const x = w.chans.find(y => y.id === cm[id]), o = w.orig(id); if (!x || !o) continue;
        const ow = copyOverwrites(forCopy(s, o), w.perms, lr, w.self, w.babel), bad = checkCopy(forCopy(s, o), ow, w.perms, lr); if (bad.length) throw new Error(`${l} ${o.name}: ${bad.join('; ')}`);
        const cat = tr[(CATS.find(c => c.ch.includes(id)) || CATS[0]).key]; await fix(x, { name: names[l], ...(x.type === 15 ? {} : { topic: `= #${o.name}` }), permission_overwrites: [...ow, ...(x.permission_overwrites as Ow[]).filter(q => q.type === 1)], ...(cat ? { parent_id: cat } : {}) }, `${l} ${o.name}`); } }
    return { done: !left, left, changed: out };
  }
  if (a === 'verify') { // compares every copy as it really is with its original
    const w = await live(), out: string[] = []; let n = 0;
    for (const l of s.langs || []) for (const [id] of listOf(s, l)) {
      const o = w.orig(id), c = w.chans.find(x => x.id === ((s.chans || {})[l] || {})[id]); n++;
      if (!o || !c) { out.push(`${l} ${id} missing`); continue; }
      for (const x of checkCopy(forCopy(s, o), c.permission_overwrites, w.perms, (s.roles || {})[l])) out.push(`${l} ${o.name}: ${x}`);
    }
    let cats = 0;
    for (const l of s.langs || []) for (const c of CATS) { const t = ((s.tree || {})[l] || {})[c.key], x = w.chans.find(y => y.id === t); if (!t) continue; cats++; if (!x) { out.push(`${l} ${c.key} category missing`); continue; }
      if (effective(Object.values(GROUPS).map(g => g.id), x.permission_overwrites, w.perms) & P.VIEW) out.push(`${l} ${c.key} category shows without the language`);
      for (const id of c.ch.filter(i => listOf(s, l).some(x => x[0] === i))) { const k = w.chans.find(y => y.id === ((s.chans || {})[l] || {})[id]); if (!k || k.parent_id !== t) out.push(`${l} ${id} in the wrong category`); } }
    return { checked: n, cats, problems: out };
  }
  if (a === 'mktest') { // a throwaway channel only admins and the two bots can open; 'rmtest' deletes every one made here and nothing else
    const w = await live(), type = Number(b.type) === 15 ? 15 : 0;
    const r = await call(tok, 'POST', `/guilds/${GID}/channels`, { name: String(b.name || 'test').slice(0, 60), type, permission_overwrites: [{ id: GID, type: 0, allow: '0', deny: String(P.VIEW) },
      { id: w.self, type: 0, allow: String(SELF_ALLOW), deny: '0' }, { id: w.babel, type: 0, allow: String(BABEL_ALLOW), deny: '0' }] }, 'Language channels test');
    if (!r.ok) throw new Error(`mktest: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`);
    (s.tests ||= []).push(String(r.j.id)); await saveState(db, s); return { made: r.j.id, type: r.j.type };
  }
  if (a === 'rmtest') { const out: J[] = []; for (const id of s.tests || []) out.push([id, (await call(tok, 'DELETE', `/channels/${id}`, undefined, 'Language channels test')).status]); s.tests = []; await saveState(db, s); return { out }; }
  if (a === 'home') { // a read-only channel for the picker next to #welcome, because people with only the R5/R4 role can't open #welcome
    const by = clean(b.by), w = await live(), wel = w.chans.find(c => c.id === by); if (!wel) throw new Error('can’t see that channel');
    if (s.home && w.chans.some(c => c.id === s.home)) return { home: s.home };
    const talk = P.SEND | P.PUBTHR | P.PRIVTHR | P.SENDTHR | P.REACT;
    const r = await call(tok, 'POST', `/guilds/${GID}/channels`, { name: '🌐choose-your-language', type: 0, parent_id: wel.parent_id, position: wel.position, permission_overwrites: [
      { id: GID, type: 0, allow: String(P.VIEW | P.HIST), deny: String(talk) }, { id: w.self, type: 0, allow: String(P.VIEW | P.SEND), deny: '0' }] }, 'Language picker');
    if (!r.ok) throw new Error(`home: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`);
    s.home = String(r.j.id); await saveState(db, s); return { home: s.home };
  }
  if (a === 'post') { // puts the picker in b.ch, and brings every picker already posted up to date. b.hq = with the name and alliance button
    const ch = clean(b.ch), done: J[] = []; s.posts ||= {}; if (typeof b.hq === 'boolean') { s.hq = b.hq; await saveState(db, s); } if (typeof b.help === 'boolean') { s.help = b.help; await saveState(db, s); }
    if (ch && !s.posts[ch]) { const r = await call(tok, 'POST', `/channels/${ch}/messages`, pickerMsg(s)); if (!r.ok) throw new Error(`post: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`); s.posts[ch] = String(r.j.id); await saveState(db, s); done.push({ ch, new: true }); }
    for (const c in s.posts) if (c !== ch || !done.length) done.push({ ch: c, status: (await call(tok, 'PATCH', `/channels/${c}/messages/${s.posts[c]}`, pickerMsg(s))).status });
    return { posts: s.posts, done };
  }
  if (a === 'hide') { // b.mode: 'chats' | 'all' | '' (off), b.skip = chats to leave visible. Only sets the rule; 'sync' then applies it, or undoes it
    // only votes stays visible in English next to the copy: the real polls are there. The other leader chats show the copy alone (Blue, 30 Dec: "yes hide the english ones, as long as they can see their versions")
    const stay = [...(b.skip || []), ...pollChats(s)];
    const mode = String(b.mode || '') as State['hide']; if (!['', 'chats', 'all'].includes(mode!)) throw new Error('mode?');
    if (mode) {
      const w = await live(), opens: Record<string, string> = {}, bad: string[] = [];
      const me = await call(tok, 'GET', '/users/@me'), m = await call(tok, 'GET', `/guilds/${GID}/members/${me.j && me.j.id}`); if (!m.ok) throw new Error('can’t read the bot’s roles: ' + m.status);
      for (const [id] of listOf(s)) {
        const c = w.chans.find(x => x.id === id); if (!c) { bad.push(id + ' can’t be opened by the bot'); continue; }
        // where the bot isn’t allowed Manage Permissions, Discord refuses: that chat stays visible in English
        if (stay.includes(id) || !(effective((m.j.roles || []).map(String), c.permission_overwrites, w.perms) & MPERMS)) { opens[id] = ''; continue; }
        opens[id] = Object.keys(GROUPS).filter(g => effective([GROUPS[g].id], c.permission_overwrites, w.perms) & P.VIEW).join('');
        for (const l of s.langs || []) if (listOf(s, l).some(x => x[0] === id) && !w.chans.some(x => x.id === ((s.chans || {})[l] || {})[id])) bad.push(`${c.name} has no ${l} copy`);
      }
      if (bad.length) return { hide: s.hide || '', bad };
      s.opens = opens; s.admins = w.roles.filter(r => big(r.permissions) & ADMIN).map(r => r.id);
    }
    s.hide = mode; await saveState(db, s); return { hide: s.hide, cant: Object.keys(s.opens || {}).filter(id => mode && !s.opens![id]), opens: s.opens, admins: s.admins };
  }
  if (a === 'people') { // reads only: for everyone who picked, what can they open in English, in their language and in the others?
    const w = await live(), out: J[] = [], problems: string[] = [];
    const sees = (uid: string, have: string[], c: J) => { const e = effective(have, c.permission_overwrites, w.perms); if (e === ~0n) return true; const m = c.permission_overwrites.find((o: Ow) => o.type === 1 && o.id === uid); return !!((m ? (e & ~big(m.deny)) | big(m.allow) : e) & P.VIEW); };
    const { data } = await db.from('lang_pick').select('discord_id, lang, hid').eq('gid', GID).limit(1000);
    for (const p of (data || []) as Pick[]) {
      const m = await call(tok, 'GET', `/guilds/${GID}/members/${p.discord_id}`); if (!m.ok) continue;
      const have = (m.j.roles || []).map(String), name = m.j.nick || m.j.user.global_name || m.j.user.username, n = { en: 0, own: 0, other: 0 }, admin = have.some((r: string) => (w.perms[r] || 0n) & ADMIN);
      for (const [id] of listOf(s)) {
        const o = w.orig(id), en = sees(p.discord_id, have, o), rule = ruleFor(o, p.discord_id), ours = isOurs(rule), should = rule && !ours ? en : !!(effective(have, o.permission_overwrites, w.perms) & P.VIEW); // with a rule an admin made just for them
        const mine = w.chans.find(x => x.id === ((s.chans || {})[p.lang] || {})[id]), own = !!mine && sees(p.discord_id, have, mine);
        if (en) n.en++; if (own) n.own++;
        for (const l of s.langs || []) if (l !== p.lang) { const x = w.chans.find(y => y.id === ((s.chans || {})[l] || {})[id]); if (x && sees(p.discord_id, have, x)) n.other++; }
        if (admin) continue;
        if (should && !en && !own) problems.push(`${name}: lost ${o.name}`);
        if (own && !should) problems.push(`${name}: gained ${o.name}`);
        if (should && !own && p.lang !== 'en' && listOf(s, p.lang).some(x => x[0] === id)) problems.push(`${name}: no ${p.lang} copy of ${o.name}`);
        if (s.hide && en && own && !(rule && !ours && !isInvite(rule)) && (s.opens || {})[id] && !(s.hide === 'chats' && KEEP.includes(id))) problems.push(`${name}: still sees English ${o.name}`);
      }
      if (!admin && n.other) problems.push(`${name}: sees ${n.other} channels in other languages`);
      out.push([name, p.lang, n.en, n.own, n.other, admin ? 'admin' : ''].join(' | '));
    }
    return { problems, out };
  }
  if (a === 'polltext') { // polls that were there before: b.ids in chat b.ch, all in one post under them
    const got: J[] = []; for (const id of (b.ids || []) as string[]) { const r = await call(tok, 'GET', `/channels/${b.ch}/messages/${id}`); if (!r.ok || !r.j.poll) return { err: id }; got.push(r.j); }
    const text = [String(b.head || ''), ...got.map(m => `${pollText(m)}\nhttps://discord.com/channels/${GID}/${b.ch}/${m.id}`)].filter(Boolean).join('\n\n'); if (!got.length || text.length > 2000) return { err: 'length', n: text.length };
    return b.go ? { ok: await typePoll(tok, db, String(b.ch), text) } : { text };
  }
  if (a === 'pings') { // BabelBot's copies don't ping, so people who no longer see the English message would miss it. We repeat the ping under the copy.
    if (!s.on || !s.hide) return { off: true };
    const [ch, th, st, pk] = [await call(tok, 'GET', `/guilds/${GID}/channels`), await call(tok, 'GET', `/guilds/${GID}/threads/active`), await db.from('app_kv').select('v').eq('k', 'lang_ping').maybeSingle(), await db.from('lang_pick').select('discord_id, lang, hid').eq('gid', GID).neq('lang', 'en').limit(1000)];
    if (!ch.ok || !th.ok || st.error || pk.error) throw new Error(`pings: ${ch.status}/${th.status}`);
    const last: Record<string, string> = (st.data && st.data.v && st.data.v.last) || {}, first = !st.data, threads = th.j.threads as J[], picks = (pk.data || []) as Pick[];
    const src = listOf(s).map(c => c[0]).filter(id => !(s.hide === 'chats' && KEEP.includes(id)));
    const polls: { m: J; ch: string }[] = [], todo: { m: J; id: string; thread: boolean }[] = [], tags: { m: J; id: string; thread: boolean; refs: Ref[] }[] = [], next: Record<string, string> = {}; // only what still exists stays on the list
    const links = linksIn(s, threads);
    for (const c of [...(ch.j as J[]).filter(c => src.includes(c.id) && c.type !== 15).map(c => ({ c, id: c.id, thread: false })), ...threads.filter(t => src.includes(t.parent_id)).map(c => ({ c, id: c.parent_id, thread: true }))]) {
      const top = String(c.c.last_message_id || '0'); if (first) { next[c.c.id] = top; continue; }
      const from = last[c.c.id] || (c.thread ? String(big(c.c.id) - 1n) : top); // a new post in a forum counts from its first message
      if (big(top) <= big(from)) { next[c.c.id] = from; continue; }
      const r = await call(tok, 'GET', `/channels/${c.c.id}/messages?after=${from}&limit=100`);
      if (!r.ok) { next[c.c.id] = from; continue; }
      next[c.c.id] = (r.j as J[]).reduce((x, m) => big(m.id) > big(x) ? m.id : x, top);
      polls.push(...(r.j as J[]).filter(m => m.poll).map(m => ({ m, ch: String(c.c.id) })));
      for (const m of r.j as J[]) if (!m.webhook_id && !(m.author && m.author.bot) && (m.mention_everyone || (m.mention_roles || []).length || (m.mentions || []).length)) todo.push({ m, id: c.id, thread: c.thread });
      // a link to a chat only opens for people who have that chat: everyone else gets the link to their own (Blue, 30 Dec: "when someone tags a chat, it tags that chat in their language")
      for (const m of r.j as J[]) if (m.webhook_id || !(m.author && m.author.bot)) { const refs = links(m, c.id); if (refs.length) tags.push({ m, id: c.id, thread: c.thread, refs }); }
    }
    // saved before anything is sent: a ping may be missed after a crash, but never comes twice
    const { error } = await db.from('app_kv').upsert({ k: 'lang_ping', v: { last: next }, updated_at: new Date().toISOString() }); if (error) throw new Error(error.message);
    // forum: BabelBot's thread is the one under the copy that got a message right after this one
    const nearTo = (m: J, to: string) => { const gap = (t: J) => Number((big(t.last_message_id) >> 22n) - (big(m.id) >> 22n)); return threads.filter(t => t.parent_id === to && t.last_message_id && gap(t) >= 0 && gap(t) < 60e3).sort((x, y) => gap(x) - gap(y))[0]; };
    let sent = 0, fail = 0;
    const real = pollChats(s); // BabelBot can't share a poll: its question and answers are typed under it, which BabelBot does translate, and the poll chats get a line with the link to the real one in every language
    if (s.layout === 2) for (const { m, ch: at } of polls.sort((x, y) => big(x.m.id) < big(y.m.id) ? -1 : 1)) { const typed = await typePoll(tok, db, at, pollText(m)); if (typed) sent++; else fail++; if (!real.includes(at)) continue;
      for (const l of s.langs || []) { const to = ((s.chans || {})[l] || {})[at]; if (!to) continue;
        const r = await call(tok, 'POST', `/channels/${to}/messages`, { content: `🗳️ ${intro(l, 'poll', s.ids!)}${typed ? '' : '\n> ' + String((m.poll.question || {}).text || '').slice(0, 300)}\nhttps://discord.com/channels/${GID}/${at}/${m.id}`, allowed_mentions: { parse: [] } }); if (r.ok) sent++; else fail++; } }
    for (const { m, id, thread } of todo.sort((x, y) => big(x.m.id) < big(y.m.id) ? -1 : 1)) for (const l of s.langs || []) {
      const people = picks.filter(p => p.lang === l && (p.hid || []).includes(id)); if (!people.length) continue;
      const to = (s.chans || {})[l][id], open = (s.opens || {})[id] || '';
      const roles = Object.keys(GROUPS).filter(g => open.includes(g) && (m.mention_everyone || (m.mention_roles || []).includes(GROUPS[g].id))).map(g => (s.roles || {})[l][g]);
      const users = (m.mentions || []).map((u: J) => String(u.id)).filter((u: string) => u !== String(m.author && m.author.id) && people.some(p => p.discord_id === u));
      if (!roles.length && !users.length) continue;
      const near = thread ? nearTo(m, to) : null;
      const r = await call(tok, 'POST', `/channels/${near ? near.id : to}/messages`, { content: '🔔 ' + [...roles.map(x => `<@&${x}>`), ...users.map((u: string) => `<@${u}>`)].join(' '), allowed_mentions: { parse: [], roles, users } });
      if (r.ok) sent++; else fail++;
    }
    let linked = 0; const names: Record<string, string> = {};
    for (const { m, id, thread, refs } of tags.sort((x, y) => big(x.m.id) < big(y.m.id) ? -1 : 1)) for (const l of ['en', ...(s.langs || [])]) {
      if (l !== 'en' && !picks.some(p => p.lang === l)) continue; // nobody reads that language
      const mine = refs.filter(x => x.l !== l && inLang(s, l, x.id)); if (!mine.length) continue;
      const to = inLang(s, l, id), near = thread && l !== 'en' ? nearTo(m, to) : null, out: string[] = []; if (!to || (thread && !near)) continue;
      for (const x of mine) { const t = x.msg ? await twinOf(tok, x, inLang(s, l, x.id), names) : ''; out.push(t ? `https://discord.com/channels/${GID}/${inLang(s, l, x.id)}/${t}` : `<#${inLang(s, l, x.id)}>`); }
      const r = await call(tok, 'POST', `/channels/${near ? near.id : to}/messages`, { content: '🔗 ' + out.join(' '), flags: 4100, allowed_mentions: { parse: [] } }); if (r.ok) linked++; else fail++;
    }
    return { first, looked: todo.length, sent, linked, fail };
  }
  if (a === 'greet' || a === 'call') { // the picker channel is where everyone starts
    if (!s.on || !s.home) return { off: true };
    const people: J[] = [];
    for (let after = '0'; ;) { const r = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000&after=${after}`); if (!r.ok) throw new Error(`can’t read the member list: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`); people.push(...r.j as J[]); if (r.j.length < 1000) break; after = r.j[r.j.length - 1].user.id; }
    const [st, pk] = [await db.from('app_kv').select('v').eq('k', 'lang_greet').maybeSingle(), await db.from('lang_pick').select('discord_id').eq('gid', GID).limit(5000)]; if (st.error || pk.error) throw new Error('greet: can’t read the notes');
    const g: { since: number; msgs: Record<string, string>; calls: string[]; called?: number; names?: Record<string, string[]>; menu?: string } = (st.data && st.data.v) || { since: Date.now(), msgs: {}, calls: [] }, picked = new Set((pk.data || []).map((p: J) => p.discord_id));
    const note = async () => { const { error } = await db.from('app_kv').upsert({ k: 'lang_greet', v: g, updated_at: new Date().toISOString() }); if (error) throw new Error('greet not saved: ' + error.message); };
    if (a === 'greet') { // new people only see start-here until someone confirms them (hq.ts). hqSync takes the role off again
      const q = await db.from('app_kv').select('v').eq('k', 'hq376').maybeSingle(), lk = q.data && q.data.v && q.data.v.lock;
      if (lk && lk.on && lk.role) for (const m of people) { const r = (m.roles || []).map(String); if (!m.user.bot && Date.parse(m.joined_at) > lk.since && !r.includes(lk.role) && !r.includes('1553485742695776256')) await call(tok, 'PUT', `/guilds/${GID}/members/${m.user.id}/roles/${lk.role}`, undefined, 'start-here'); }
    }
    const humans = people.filter(m => !m.user.bot && !picked.has(m.user.id)), base = pickerMsg(s);
    const say = (ids: string[], text: string) => call(tok, 'POST', `/channels/${s.home}/messages`, { ...base, content: text, allowed_mentions: { parse: [], users: ids } });
    // the tags are one small list of names over several posts, with the menu under the last one
    const tags = (ids: string[], menu: boolean) => ({ content: '-# ' + ids.map(u => `<@${u}>`).join(' '), components: menu ? base.components : [], allowed_mentions: { parse: [], users: ids } });
    if (a === 'call') { // once: tags everyone already here who hasn't picked yet. Admins see every language anyway. b.send = really do it
      const ids = humans.filter(m => !(m.roles || []).some((r: string) => (s.admins || []).includes(String(r)))).map(m => String(m.user.id)), parts: string[][] = [];
      for (let i = 0; i < ids.length; i += 80) parts.push(ids.slice(i, i + 80)); // a post holds 2,000 characters
      if (!b.send) return { members: people.length, bots: people.filter(m => m.user.bot).length, tag: ids.length, posts: parts.length, called: g.called };
      if (g.called) return { already: g.called };
      g.called = Date.now(); await note(); // saved before anything is sent: never twice
      let sent = 0, err; for (const x of parts) { const r = await call(tok, 'POST', `/channels/${s.home}/messages`, tags(x, x === parts[parts.length - 1])); if (r.ok) { sent++; const id = String(r.j.id); g.calls.push(id); (g.names ||= {})[id] = x; g.menu = id; } else err ||= `${r.status} ${JSON.stringify(r.j).slice(0, 200)}`; }
      await note(); return { tagged: ids.length, sent, err };
    }
    // every minute: tag each new person under a picker of their own. It goes away once they picked, left, or after a week
    if (!st.data) { await note(); return { first: true, members: people.length }; }
    const joined = (m: J) => Date.parse(m.joined_at), fresh = humans.filter(m => joined(m) > g.since).sort((x, y) => joined(x) - joined(y)).slice(0, 10);
    if (fresh.length) { g.since = joined(fresh[fresh.length - 1]); await note(); }
    let sent = 0, gone = 0, fail = 0; const age = (id: string) => Date.now() - Number((big(id) >> 22n) + 1420070400000n);
    for (const m of fresh) { const u = String(m.user.id), r = await say([u], `👋 <@${u}>\n` + base.content); if (r.ok) { g.msgs[u] = String(r.j.id); sent++; } else fail++; }
    const here = new Set(people.map(m => String(m.user.id))), drop = async (id: string) => { const r = await call(tok, 'DELETE', `/channels/${s.home}/messages/${id}`); if (r.ok || r.status === 404) { gone++; return true; } fail++; return false; };
    for (const u in g.msgs) if (picked.has(u) || !here.has(u) || age(g.msgs[u]) > 7 * 864e5) if (await drop(g.msgs[u])) delete g.msgs[u];
    // names drop off the list as people pick. Editing never pings again
    const names = g.names ||= {}, left: Record<string, string[]> = {}; let edits = 0;
    for (const id of [...g.calls]) {
      if (!names[id]) { const r = await call(tok, 'GET', `/channels/${s.home}/messages/${id}`); if (!r.ok && r.status !== 404) { fail++; left[id] = ['?']; continue; } names[id] = r.ok ? [...String(r.j.content).matchAll(/<@(\d+)>/g)].map(x => x[1]) : []; g.menu = undefined; edits++; }
      left[id] = age(id) > 14 * 864e5 ? [] : names[id].filter(u => here.has(u) && !picked.has(u));
      if (!left[id].length && await drop(id)) { g.calls = g.calls.filter(x => x !== id); delete names[id]; }
    }
    const menu = g.calls[g.calls.length - 1];
    for (const id of g.calls) if (names[id] && left[id].length && (left[id].length !== names[id].length || (g.menu !== menu && (!g.menu || id === menu)))) {
      const r = await call(tok, 'PATCH', `/channels/${s.home}/messages/${id}`, tags(left[id], id === menu)); if (r.ok) { names[id] = left[id]; edits++; } else if (r.status === 404) { g.calls = g.calls.filter(x => x !== id); delete names[id]; gone++; } else fail++; // 404: a mod took the list away, so leave it at that
    }
    if (g.menu !== menu && !fail) { g.menu = menu; edits++; }
    if (sent || gone || edits) await note();
    return { greeted: sent, gone, fail, waiting: Object.keys(g.msgs).length, listed: Object.values(names).reduce((n, x) => n + x.length, 0) };
  }
  if (a === 'on' || a === 'off') { s.on = a === 'on'; await saveState(db, s); return { on: s.on }; }
  if (a === 'sync') { // keeps language roles matched to normal roles; b.dry = only say what would change
    if (!s.on && !b.dry && !b.force) return { off: true };
    const { data } = await db.from('lang_pick').select('discord_id, lang, hid, named').eq('gid', GID).order('at', { ascending: false }).limit(1000);
    const cl = b.dry ? null : await call(tok, 'GET', `/guilds/${GID}/channels`); if (cl && !cl.ok) throw new Error('can’t read the channels: ' + cl.status);
    const out: J[] = []; let seen = 0, writes = 0, more = false;
    for (const p of (data || []) as Pick[]) {
      if (b.uid && p.discord_id !== String(b.uid)) continue; // one person only
      if (Date.now() - t0 > budget || writes > 80) { more = true; break; } // the server stops a run that does too much; the next one goes on from here
      const m = await call(tok, 'GET', `/guilds/${GID}/members/${p.discord_id}`);
      if (!m.ok) { // someone who left: take our per-person rules off the channels again
        if (m.status !== 404) out.push({ id: p.discord_id, err: m.status });
        else if ((p.hid || []).length && !b.dry) out.push({ id: p.discord_id, left: true, ...(await setHidden(tok, db, p, [], cl!.j)) });
        continue; }
      seen++;
      const have = (m.j.roles || []).map(String), name = m.j.nick || (m.j.user && (m.j.user.global_name || m.j.user.username));
      if (b.dry) { const want = p.lang === 'en' ? [] : groupsOf(have); out.push({ id: p.discord_id, name, lang: p.lang, groups: want.join(''), hides: hideList(s, have, p.lang).length, hid: (p.hid || []).length }); continue; }
      // b.repair: a run that was cut off may have noted chats as hidden that it never got to. An entry that isn’t exactly ours was made by an admin, so it’s not on the list
      if (b.repair) p.hid = (p.hid || []).filter(id => isOurs(ruleFor((cl!.j as J[]).find(c => c.id === id), p.discord_id)));
      const r = await apply(tok, db, s, p, have, cl!.j); writes += r.add.length + r.del.length + r.hidden + r.shown + r.fail;
      if (r.add.length || r.del.length || r.hidden || r.shown || r.fail) out.push({ id: p.discord_id, name, lang: p.lang, add: r.add.length, del: r.del.length, hidden: r.hidden, shown: r.shown, fail: r.fail, err: r.err });
    }
    return { picks: (data || []).length, seen, more, changed: out };
  }
  throw new Error('unknown op');
}
// links to chats: which chat (the original's id), in which language's copy, and which message in it
type Ref = { id: string; l: string; ch: string; msg: string };
const inLang = (s: State, l: string, id: string): string => l === 'en' ? id : ((s.chans || {})[l] || {})[id] || '';
function linksIn(s: State, threads: J[]) {
  const back: Record<string, [string, string]> = Object.fromEntries([...listOf(s).map(c => [c[0], [c[0], 'en']]), ...(s.langs || []).flatMap(l => Object.entries((s.chans || {})[l] || {}).map(([id, c]) => [c, [id, l]]))]);
  return (m: J, here: string): Ref[] => { const out: Ref[] = [], text = String(m.content || '').split('\n').filter(x => !x.startsWith('-# ↩️')).join('\n'); // BabelBot starts an answer with a link to what it answers
    for (const x of text.matchAll(new RegExp(`<#(\\d+)>|discord(?:app)?\\.com/channels/${GID}/(\\d+)(?:/(\\d+))?`, 'g'))) { const t = threads.find(q => q.id === (x[1] || x[2])), ch = String(t ? t.parent_id : x[1] || x[2]), of = back[ch], msg = t ? '' : x[3] || '';
      if (!of || (s.opens || {})[of[0]] === '' || (of[0] === here && !msg)) continue; // chats that everyone has in English (votes: the real polls), and the chat it's written in
      const had = out.find(q => q.id === of[0]); if (!had) out.push({ id: of[0], l: of[1], ch, msg }); else if (msg && !had.msg) Object.assign(had, { ch, msg }); }
    return out.slice(0, 5); };
}
// the same message in another language: written by the same person within a minute. '' = not sure, then the link goes to the chat
async function twinOf(tok: string, x: Ref, to: string, names: Record<string, string>): Promise<string> {
  const when = (id: string) => Number(big(id) >> 22n), who = (m: J) => String(m.author.username).split(' • ')[0];
  if (!(x.msg in names)) { const m = await call(tok, 'GET', `/channels/${x.ch}/messages/${x.msg}`); names[x.msg] = ''; if (m.ok) { if (m.j.webhook_id) names[x.msg] = who(m.j); else { const p = await call(tok, 'GET', `/guilds/${GID}/members/${m.j.author.id}`); names[x.msg] = String((p.ok && p.j.nick) || m.j.author.global_name || m.j.author.username); } } }
  if (!names[x.msg]) return '';
  const r = await call(tok, 'GET', `/channels/${to}/messages?around=${x.msg}&limit=30`); if (!r.ok) return '';
  const hit = (r.j as J[]).filter(m => m.webhook_id && who(m) === names[x.msg] && Math.abs(when(m.id) - when(x.msg)) < 60e3).sort((p, q) => Math.abs(when(p.id) - when(x.msg)) - Math.abs(when(q.id) - when(x.msg)))[0]; return hit ? String(hit.id) : '';
}
const clean = (x: unknown) => String(x ?? '').replace(/\D/g, '').slice(0, 25);
