// Server 376 after the tidy-up (Blue's layout, 29 Dec 2026): the translated channels in 5 categories, the same set in all 16 languages.
// Blue closed the questions channel on 30 Dec: game questions go in general, Discord help in the help channel (help.ts)
// from = the channel that is renamed, so its old messages stay. No 'from' = made new.
// see / talk / reply = the groups that may read / write / only answer in threads (only for channels whose rights change; the others keep the rights they have).
// polls = the real polls are in the English one, so that stays open next to the copy, and each copy gets a line with the link.
export type Chan = { key: string; cat: string; icon: string; en: string; from?: string; forum?: boolean; see?: string; talk?: string; reply?: string; polls?: boolean };
export const LAYOUT: Chan[] = [
  { key: 'ann', cat: 'server', icon: '📢', en: 'announcements', from: '1553468158667661323' },
  { key: 'nap', cat: 'server', icon: '☮️', en: 'nap', from: '1575245630065090570' },
  { key: 'rep', cat: 'reports', icon: '📒', en: 'reports-log', from: '1580576734594469941', forum: true, see: 'PR', talk: '', reply: 'R' }, // Blankie's sanctuary-and-resource-attacks forum
  { key: 'ply', cat: 'reports', icon: '📝', en: 'player-reports', forum: true, see: 'PR', talk: '', reply: 'R' }, // Blue, 30 Dec: "player reports should have their own channel with threads". Made by rep.ts (repply)
  { key: 'black', cat: 'server', icon: '⛔', en: 'blacklist', from: '1553474956761895034', see: 'PR', talk: '' }, // enemy-list
  { key: 'plan', cat: 'server', icon: '🏰', en: 'kvk-plan', from: '1567685564491235401', see: 'K', talk: 'M' },
  { key: 'guide', cat: 'guides', icon: '📚', en: 'guides', from: '1579964037247148244', forum: true, see: 'P', talk: 'R' }, // Blankie's hero-guides-new forum
  { key: 'past', cat: 'guides', icon: '📜', en: 'historic-strategies', from: '1578950502131957851' },
  { key: 'r5', cat: 'leaders', icon: '👑', en: 'r5-chat', see: 'F', talk: 'F' },
  { key: 'vote', cat: 'leaders', icon: '🗳️', en: 'votes-and-announcements', from: '1564384973673463959', see: 'F', talk: 'F', polls: true },
  { key: 'vote2', cat: 'leaders', icon: '📊', en: 'main-polls', see: 'F', talk: 'F', polls: true }, // Blue, 31 Dec: "create a new poll channel with apex. don't let them in that one" (= votes), "just main polls" for the name. Their R5 is added by name
  { key: 'res', cat: 'leaders', icon: '📈', en: 'poll-results', see: 'RL', talk: '' }, // Blue, 31 Dec: all R4s and R5s see the votes live ("not every player needs to see the live rankings"), "no one can post" (polls.ts)
  { key: 'lead', cat: 'leaders', icon: '🛡️', en: 'leaders-chat', see: 'L', talk: 'L' },
  { key: 'note', cat: 'leaders', icon: '📌', en: 'leaders-notices', forum: true, see: 'L', talk: 'F' }, // a forum since 31 Dec (toforum.ts): R5s post, the R4s they picked read
  { key: 'prop', cat: 'leaders', icon: '💡', en: 'proposals', forum: true, see: 'RL', talk: 'F' }, // Blue, 31 Dec: "all r4s and r5s should be able to see proposals", "only r5s can post in proposals tho". Apart from leaders-notices
  { key: 'kvk', cat: 'leaders', icon: '⚔️', en: 'kvk-discussions', from: '1579859380034216048', forum: true, see: 'M', talk: 'M' },
  { key: 'apex', cat: 'leaders', icon: '🕊️', en: 'apex-mediation', see: 'F', talk: 'F' }, // Blue, 30 Dec: "all languages pls. only for r5s, nominated r4s plus" one guest, who is added by name. Made by hqapex
  { key: 'gen', cat: 'chat', icon: '🌐', en: 'general', from: '1553475274539012196' },
  { key: 'fun', cat: 'chat', icon: '😜', en: 'fun', from: '1553475314284363776' },
];
// the groups that open channels. P and R are the roles people have today, the other four are new
export const GROUPS2: Record<string, string> = { P: 'Player', R: 'R5/R4', F: 'R5', L: 'Leader', K: 'KvK', M: 'KvK leader' };
export const CATS2 = ['server', 'reports', 'guides', 'leaders', 'chat']; // reports: Blue, 31 Dec, "put reports in their own category", with make-a-report (rep.ts)
// categories in small caps (Blue, 29 Dec: "categories in small caps ykwim. the usual discord stuff"). Accents stay; scripts without small caps keep their capitals
const SC: Record<string, string> = Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]));
export const small = (s: string) => s.replace(/đ/gi, 'ᴆ').replace(/ł/gi, 'ᴌ').replace(/ß/g, 'ss').replace(/ı/g, 'i').normalize('NFD').replace(/[A-Z]/gi, c => SC[c.toUpperCase()]).normalize('NFC');
// channels too, with ・ between the words, like DEN and PRSM (Blue: "category yes but alswo channel titles")
export const title = (s: string) => small(s.replace(/-+/g, '・'));
export const EN_CATS: Record<string, string> = { server: small('SERVER'), reports: small('REPORTS'), guides: small('GUIDES'), leaders: small('LEADERS'), chat: small('CHAT'), mods: small('MODS'), archive: small('ARCHIVE') };
const row = (names: string, cats: string) => ({ names: Object.fromEntries(names.split('|').map((n, i) => [LAYOUT[i].key, LAYOUT[i].icon + title(n)])) as Record<string, string>, cats: Object.fromEntries(cats.split('|').map((n, i) => [CATS2[i], small(n)])) as Record<string, string> });
// channel names in the order of LAYOUT, then the 5 categories
export const NAMES2: Record<string, { names: Record<string, string>; cats: Record<string, string> }> = {
  ru: row('объявления|перемирие|журнал-жалоб|жалобы-на-игроков|чёрный-список|план-квк|гайды|прошлые-стратегии|чат-r5|голоса-и-объявления|главные-голосования|итоги-голосований|чат-лидеров|итоги-для-лидеров|предложения|обсуждение-квк|переговоры-apex|общий-чат|веселье', 'СЕРВЕР|ЖАЛОБЫ|ГАЙДЫ|ЛИДЕРЫ|ОБЩЕНИЕ'),
  de: row('ankündigungen|nap|meldungs-log|spieler-meldungen|schwarze-liste|kvk-plan|guides|frühere-strategien|r5-chat|abstimmungen-und-ankündigungen|hauptabstimmungen|abstimmungsergebnisse|anführer-chat|anführer-infos|vorschläge|kvk-besprechung|apex-vermittlung|allgemein|spaß', 'SERVER|MELDUNGEN|GUIDES|ANFÜHRER|CHAT'),
  fr: row('annonces|nap|journal-des-signalements|signalements-de-joueurs|liste-noire|plan-kvk|guides|anciennes-stratégies|chat-r5|votes-et-annonces|votes-principaux|résultats-des-votes|chat-des-chefs|infos-des-chefs|propositions|discussions-kvk|médiation-apex|général|détente', 'SERVEUR|SIGNALEMENTS|GUIDES|CHEFS|DISCUSSION'),
  es: row('anuncios|nap|registro-de-reportes|reportes-de-jugadores|lista-negra|plan-kvk|guías|estrategias-pasadas|chat-r5|votos-y-anuncios|votaciones-principales|resultados-de-votaciones|chat-de-líderes|avisos-de-líderes|propuestas|debates-kvk|mediación-apex|general|diversión', 'SERVIDOR|REPORTES|GUÍAS|LÍDERES|CHAT'),
  ja: row('お知らせ|nap|通報ログ|プレイヤー通報|ブラックリスト|kvk作戦|ガイド|過去の戦略|r5チャット|投票とお知らせ|メイン投票|投票結果|リーダーチャット|リーダー向けお知らせ|提案|kvk話し合い|apex調停|総合チャット|お楽しみ', 'サーバー|通報|ガイド|リーダー|チャット'),
  uk: row('оголошення|перемир’я|журнал-скарг|скарги-на-гравців|чорний-список|план-квк|гайди|минулі-стратегії|чат-r5|голоси-й-оголошення|головні-голосування|результати-голосувань|чат-лідерів|підсумки-для-лідерів|пропозиції|обговорення-квк|перемовини-apex|загальний-чат|розваги', 'СЕРВЕР|СКАРГИ|ГАЙДИ|ЛІДЕРИ|СПІЛКУВАННЯ'),
  pt: row('anúncios|nap|registo-de-denúncias|denúncias-de-jogadores|lista-negra|plano-kvk|guias|estratégias-antigas|chat-r5|votos-e-anúncios|votações-principais|resultados-das-votações|chat-dos-líderes|avisos-dos-líderes|propostas|debates-kvk|mediação-apex|geral|diversão', 'SERVIDOR|DENÚNCIAS|GUIAS|LÍDERES|CHAT'),
  it: row('annunci|nap|registro-segnalazioni|segnalazioni-giocatori|lista-nera|piano-kvk|guide|strategie-passate|chat-r5|voti-e-annunci|votazioni-principali|risultati-votazioni|chat-dei-leader|avvisi-dei-leader|proposte|discussioni-kvk|mediazione-apex|generale|divertimento', 'SERVER|SEGNALAZIONI|GUIDE|LEADER|CHAT'),
  pl: row('ogłoszenia|nap|dziennik-zgłoszeń|zgłoszenia-graczy|czarna-lista|plan-kvk|poradniki|dawne-strategie|czat-r5|głosowania-i-ogłoszenia|główne-głosowania|wyniki-głosowań|czat-liderów|informacje-dla-liderów|propozycje|dyskusje-kvk|mediacja-apex|ogólny|zabawa', 'SERWER|ZGŁOSZENIA|PORADNIKI|LIDERZY|CZAT'),
  tr: row('duyurular|nap|şikayet-kayıtları|oyuncu-şikayetleri|kara-liste|kvk-planı|rehberler|geçmiş-stratejiler|r5-sohbeti|oylamalar-ve-duyurular|ana-oylamalar|oylama-sonuçları|lider-sohbeti|lider-duyuruları|öneriler|kvk-tartışmaları|apex-arabuluculuk|genel|eğlence', 'SUNUCU|ŞİKAYETLER|REHBERLER|LİDERLER|SOHBET'),
  nl: row('aankondigingen|nap|meldingen-log|spelersmeldingen|zwarte-lijst|kvk-plan|gidsen|eerdere-strategieën|r5-chat|stemmingen-en-aankondigingen|hoofdstemmingen|stemresultaten|leiderschat|leidersberichten|voorstellen|kvk-overleg|apex-bemiddeling|algemeen|plezier', 'SERVER|MELDINGEN|GIDSEN|LEIDERS|CHAT'),
  sv: row('meddelanden|nap|rapportlogg|spelarrapporter|svarta-listan|kvk-plan|guider|tidigare-strategier|r5-chatt|omröstningar-och-meddelanden|huvudomröstningar|röstresultat|ledarchatt|ledarinfo|förslag|kvk-diskussioner|apex-medling|allmänt|skoj', 'SERVER|RAPPORTER|GUIDER|LEDARE|CHATT'),
  el: row('ανακοινώσεις|nap|αρχείο-αναφορών|αναφορές-παικτών|μαύρη-λίστα|σχέδιο-kvk|οδηγοί|παλιές-στρατηγικές|συζήτηση-r5|ψηφοφορίες-και-ανακοινώσεις|κύριες-ψηφοφορίες|αποτελέσματα-ψηφοφοριών|συζήτηση-αρχηγών|ενημερώσεις-αρχηγών|προτάσεις|συζητήσεις-kvk|διαμεσολάβηση-apex|γενικά|διασκέδαση', 'SERVER|ΑΝΑΦΟΡΕΣ|ΟΔΗΓΟΙ|ΑΡΧΗΓΟΙ|ΣΥΖΗΤΗΣΗ'),
  vi: row('thông-báo|nap|nhật-ký-báo-cáo|báo-cáo-người-chơi|danh-sách-đen|kế-hoạch-kvk|hướng-dẫn|chiến-lược-cũ|trò-chuyện-r5|bình-chọn-và-thông-báo|bình-chọn-chính|kết-quả-bình-chọn|trò-chuyện-lãnh-đạo|thông-báo-lãnh-đạo|đề-xuất|thảo-luận-kvk|hòa-giải-apex|chung|giải-trí', 'MÁY CHỦ|BÁO CÁO|HƯỚNG DẪN|LÃNH ĐẠO|TRÒ CHUYỆN'),
  zh: row('公告|nap|举报记录|玩家举报|黑名单|kvk计划|攻略|往期策略|r5聊天|投票与公告|主要投票|投票结果|领袖聊天|领袖通知|提案|kvk讨论|apex调解|综合聊天|娱乐', '服务器|举报|攻略|领袖|聊天'),
  ko: row('공지|nap|신고-기록|플레이어-신고|블랙리스트|kvk-계획|가이드|지난-전략|r5-채팅|투표와-공지|메인-투표|투표-결과|리더-채팅|리더-공지|제안|kvk-토론|apex-중재|일반|재미', '서버|신고|가이드|리더|채팅'),
};
