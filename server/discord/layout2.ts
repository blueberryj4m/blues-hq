// Server 376 after the tidy-up (Ellie's layout, 29 Dec 2026): 15 translated channels in 4 categories, the same set in all 16 languages.
// from = the channel that is renamed, so its old messages stay. No 'from' = made new.
// see / talk / reply = the groups that may read / write / only answer in threads (only for channels whose rights change; the others keep the rights they have).
export type Chan = { key: string; cat: string; icon: string; en: string; from?: string; forum?: boolean; see?: string; talk?: string; reply?: string };
export const LAYOUT: Chan[] = [
  { key: 'ann', cat: 'server', icon: '📢', en: 'announcements', from: '1553468158667661323' },
  { key: 'nap', cat: 'server', icon: '☮️', en: 'nap', from: '1575245630065090570' },
  { key: 'ask', cat: 'server', icon: '✋🏽', en: 'questions', from: '1577160477845233846' },
  { key: 'rep', cat: 'server', icon: '📒', en: 'reports-log', from: '1580576734594469941', forum: true, see: 'PR', talk: '', reply: 'R' }, // Blankie's sanctuary-and-resource-attacks forum
  { key: 'ply', cat: 'server', icon: '📝', en: 'player-reports', forum: true, see: 'PR', talk: '', reply: 'R' }, // Ellie, 30 Dec: "player reports should have their own channel with threads". Made by rep.ts (repply)
  { key: 'black', cat: 'server', icon: '⛔', en: 'blacklist', from: '1553474956761895034', see: 'PR', talk: '' }, // enemy-list
  { key: 'plan', cat: 'server', icon: '🏰', en: 'kvk-plan', from: '1567685564491235401', see: 'K', talk: 'M' },
  { key: 'guide', cat: 'guides', icon: '📚', en: 'guides', from: '1579964037247148244', forum: true, see: 'P', talk: 'R' }, // Blankie's hero-guides-new forum
  { key: 'past', cat: 'guides', icon: '📜', en: 'historic-strategies', from: '1578950502131957851' },
  { key: 'r5', cat: 'leaders', icon: '👑', en: 'r5-chat', see: 'F', talk: 'F' },
  { key: 'vote', cat: 'leaders', icon: '🗳️', en: 'votes-and-announcements', from: '1564384973673463959', see: 'F', talk: 'F' },
  { key: 'lead', cat: 'leaders', icon: '🛡️', en: 'leaders-chat', see: 'L', talk: 'L' },
  { key: 'note', cat: 'leaders', icon: '📌', en: 'leaders-notices', from: '1582858937684983951', see: 'L', talk: 'F' },
  { key: 'kvk', cat: 'leaders', icon: '⚔️', en: 'kvk-discussions', from: '1579859380034216048', forum: true, see: 'M', talk: 'M' },
  { key: 'gen', cat: 'chat', icon: '🌐', en: 'general', from: '1553475274539012196' },
  { key: 'fun', cat: 'chat', icon: '😜', en: 'fun', from: '1553475314284363776' },
];
// the groups that open channels. P and R are the roles people have today, the other four are new
export const GROUPS2: Record<string, string> = { P: 'Player', R: 'R5/R4', F: 'R5', L: 'Leader', K: 'KvK', M: 'KvK leader' };
export const CATS2 = ['server', 'guides', 'leaders', 'chat'];
// categories in small caps (Ellie, 29 Dec: "categories in small caps ykwim. the usual discord stuff"). Accents stay; scripts without small caps keep their capitals
const SC: Record<string, string> = Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]));
export const small = (s: string) => s.replace(/đ/gi, 'ᴆ').replace(/ł/gi, 'ᴌ').replace(/ß/g, 'ss').replace(/ı/g, 'i').normalize('NFD').replace(/[A-Z]/gi, c => SC[c.toUpperCase()]).normalize('NFC');
// channels too, with ・ between the words, like DEN and PRSM (Ellie: "category yes but alswo channel titles")
export const title = (s: string) => small(s.replace(/-+/g, '・'));
export const EN_CATS: Record<string, string> = { server: small('SERVER'), guides: small('GUIDES'), leaders: small('LEADERS'), chat: small('CHAT'), mods: small('MODS'), archive: small('ARCHIVE') };
const row = (names: string, cats: string) => ({ names: Object.fromEntries(names.split('|').map((n, i) => [LAYOUT[i].key, LAYOUT[i].icon + title(n)])) as Record<string, string>, cats: Object.fromEntries(cats.split('|').map((n, i) => [CATS2[i], small(n)])) as Record<string, string> });
// channel names in the order of LAYOUT, then the 4 categories
export const NAMES2: Record<string, { names: Record<string, string>; cats: Record<string, string> }> = {
  ru: row('объявления|перемирие|вопросы|журнал-жалоб|жалобы-на-игроков|чёрный-список|план-квк|гайды|прошлые-стратегии|чат-r5|голоса-и-объявления|чат-лидеров|итоги-для-лидеров|обсуждение-квк|общий-чат|веселье', 'СЕРВЕР|ГАЙДЫ|ЛИДЕРЫ|ОБЩЕНИЕ'),
  de: row('ankündigungen|nap|fragen|meldungs-log|spieler-meldungen|schwarze-liste|kvk-plan|guides|frühere-strategien|r5-chat|abstimmungen-und-ankündigungen|anführer-chat|anführer-infos|kvk-besprechung|allgemein|spaß', 'SERVER|GUIDES|ANFÜHRER|CHAT'),
  fr: row('annonces|nap|questions|journal-des-signalements|signalements-de-joueurs|liste-noire|plan-kvk|guides|anciennes-stratégies|chat-r5|votes-et-annonces|chat-des-chefs|infos-des-chefs|discussions-kvk|général|détente', 'SERVEUR|GUIDES|CHEFS|DISCUSSION'),
  es: row('anuncios|nap|preguntas|registro-de-reportes|reportes-de-jugadores|lista-negra|plan-kvk|guías|estrategias-pasadas|chat-r5|votos-y-anuncios|chat-de-líderes|avisos-de-líderes|debates-kvk|general|diversión', 'SERVIDOR|GUÍAS|LÍDERES|CHAT'),
  ja: row('お知らせ|nap|質問|通報ログ|プレイヤー通報|ブラックリスト|kvk作戦|ガイド|過去の戦略|r5チャット|投票とお知らせ|リーダーチャット|リーダー向けお知らせ|kvk話し合い|総合チャット|お楽しみ', 'サーバー|ガイド|リーダー|チャット'),
  uk: row('оголошення|перемир’я|питання|журнал-скарг|скарги-на-гравців|чорний-список|план-квк|гайди|минулі-стратегії|чат-r5|голоси-й-оголошення|чат-лідерів|підсумки-для-лідерів|обговорення-квк|загальний-чат|розваги', 'СЕРВЕР|ГАЙДИ|ЛІДЕРИ|СПІЛКУВАННЯ'),
  pt: row('anúncios|nap|perguntas|registo-de-denúncias|denúncias-de-jogadores|lista-negra|plano-kvk|guias|estratégias-antigas|chat-r5|votos-e-anúncios|chat-dos-líderes|avisos-dos-líderes|debates-kvk|geral|diversão', 'SERVIDOR|GUIAS|LÍDERES|CHAT'),
  it: row('annunci|nap|domande|registro-segnalazioni|segnalazioni-giocatori|lista-nera|piano-kvk|guide|strategie-passate|chat-r5|voti-e-annunci|chat-dei-leader|avvisi-dei-leader|discussioni-kvk|generale|divertimento', 'SERVER|GUIDE|LEADER|CHAT'),
  pl: row('ogłoszenia|nap|pytania|dziennik-zgłoszeń|zgłoszenia-graczy|czarna-lista|plan-kvk|poradniki|dawne-strategie|czat-r5|głosowania-i-ogłoszenia|czat-liderów|informacje-dla-liderów|dyskusje-kvk|ogólny|zabawa', 'SERWER|PORADNIKI|LIDERZY|CZAT'),
  tr: row('duyurular|nap|sorular|şikayet-kayıtları|oyuncu-şikayetleri|kara-liste|kvk-planı|rehberler|geçmiş-stratejiler|r5-sohbeti|oylamalar-ve-duyurular|lider-sohbeti|lider-duyuruları|kvk-tartışmaları|genel|eğlence', 'SUNUCU|REHBERLER|LİDERLER|SOHBET'),
  nl: row('aankondigingen|nap|vragen|meldingen-log|spelersmeldingen|zwarte-lijst|kvk-plan|gidsen|eerdere-strategieën|r5-chat|stemmingen-en-aankondigingen|leiderschat|leidersberichten|kvk-overleg|algemeen|plezier', 'SERVER|GIDSEN|LEIDERS|CHAT'),
  sv: row('meddelanden|nap|frågor|rapportlogg|spelarrapporter|svarta-listan|kvk-plan|guider|tidigare-strategier|r5-chatt|omröstningar-och-meddelanden|ledarchatt|ledarinfo|kvk-diskussioner|allmänt|skoj', 'SERVER|GUIDER|LEDARE|CHATT'),
  el: row('ανακοινώσεις|nap|ερωτήσεις|αρχείο-αναφορών|αναφορές-παικτών|μαύρη-λίστα|σχέδιο-kvk|οδηγοί|παλιές-στρατηγικές|συζήτηση-r5|ψηφοφορίες-και-ανακοινώσεις|συζήτηση-αρχηγών|ενημερώσεις-αρχηγών|συζητήσεις-kvk|γενικά|διασκέδαση', 'SERVER|ΟΔΗΓΟΙ|ΑΡΧΗΓΟΙ|ΣΥΖΗΤΗΣΗ'),
  vi: row('thông-báo|nap|hỏi-đáp|nhật-ký-báo-cáo|báo-cáo-người-chơi|danh-sách-đen|kế-hoạch-kvk|hướng-dẫn|chiến-lược-cũ|trò-chuyện-r5|bình-chọn-và-thông-báo|trò-chuyện-lãnh-đạo|thông-báo-lãnh-đạo|thảo-luận-kvk|chung|giải-trí', 'MÁY CHỦ|HƯỚNG DẪN|LÃNH ĐẠO|TRÒ CHUYỆN'),
  zh: row('公告|nap|提问|举报记录|玩家举报|黑名单|kvk计划|攻略|往期策略|r5聊天|投票与公告|领袖聊天|领袖通知|kvk讨论|综合聊天|娱乐', '服务器|攻略|领袖|聊天'),
  ko: row('공지|nap|질문|신고-기록|플레이어-신고|블랙리스트|kvk-계획|가이드|지난-전략|r5-채팅|투표와-공지|리더-채팅|리더-공지|kvk-토론|일반|재미', '서버|가이드|리더|채팅'),
};
