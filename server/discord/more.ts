// The 9 languages from Ellie's old server that Server 376 didn't have yet. Discord stops at 500 channels and a full language takes 37,
// so these get the 14 main chats only; everything else stays in English for the people who pick them.
export const MAIN = ['1553468158667661323', '1553473012555055155', '1565794525820100668', '1575245630065090570', '1577160477845233846', // news
  '1553474129212997667', '1553474240978747412', '1577707686957551736', '1579553658952097953', // game
  '1582858712656257045', '1582858937684983951', '1583197595466211379', '1583197716421414952', // peace
  '1553475274539012196']; // general
type More = { flag: string; name: string; choose: string; ok: string; off: string; ch: string[]; cats: Record<string, string> };
// ch: names in the same order as MAIN
export const MORE: Record<string, More> = {
  it: { flag: '🇮🇹', name: 'Italiano', choose: 'Scegli la tua lingua', ok: '✅ Fatto! I tuoi canali in italiano sono in fondo alla lista, nelle categorie con 🇮🇹', off: '⏳ Lingua salvata! I canali in italiano appariranno appena avrai accesso al server',
    ch: ['👑regno-376', '🎁codici-regalo', '🏰guerra-dei-regni', '☮️nap-e-uni', '✋🏽aiuto-sono-nuovo', '📚guide-generali', '⁉️richieste-guide', '🎭guide-eventi', '👹guida-re-demone', 'chat-di-pace', 'riassunti-e-note', 'proposte', 'sondaggi', '🌐generale'],
    cats: { news: '1️⃣ Annunci del server', game: '📖| Risorse di gioco', peace: 'Chat di pace', talk: '🗣️Discussioni generali' } },
  pl: { flag: '🇵🇱', name: 'Polski', choose: 'Wybierz swój język', ok: '✅ Gotowe! Twoje kanały po polsku są na dole listy, w kategoriach z 🇵🇱', off: '⏳ Język zapisany! Kanały po polsku pojawią się, gdy dostaniesz dostęp do serwera',
    ch: ['👑królestwo-376', '🎁kody-podarunkowe', '🏰wojna-królestw', '☮️nap-i-uni', '✋🏽pomocy-jestem-tu-od-niedawna', '📚poradniki-ogólne', '⁉️prośby-o-poradniki', '🎭poradniki-do-wydarzeń', '👹poradnik-król-demonów', 'czat-pokojowy', 'podsumowania-i-notatki', 'propozycje', 'ankiety', '🌐ogólny'],
    cats: { news: '1️⃣ Ogłoszenia serwera', game: '📖| Materiały do gry', peace: 'Czat pokojowy', talk: '🗣️Rozmowy ogólne' } },
  tr: { flag: '🇹🇷', name: 'Türkçe', choose: 'Dilini seç', ok: '✅ Tamam! Türkçe kanalların listenin en altında, 🇹🇷 olan kategorilerde', off: '⏳ Dil kaydedildi! Sunucuya erişim aldığında Türkçe kanallar görünecek',
    ch: ['👑krallık-376', '🎁hediye-kodları', '🏰krallık-savaşı', '☮️nap-ve-uni', '✋🏽yardım-yeniyim', '📚genel-rehberler', '⁉️rehber-istekleri', '🎭etkinlik-rehberleri', '👹iblis-kral-rehberi', 'barış-sohbeti', 'özetler-ve-notlar', 'öneriler', 'anketler', '🌐genel'],
    cats: { news: '1️⃣ Sunucu duyuruları', game: '📖| Oyun kaynakları', peace: 'Barış sohbeti', talk: '🗣️Genel sohbetler' } },
  nl: { flag: '🇳🇱', name: 'Nederlands', choose: 'Kies je taal', ok: '✅ Klaar! Je Nederlandse kanalen staan onderaan de lijst, in de categorieën met 🇳🇱', off: '⏳ Taal opgeslagen! De Nederlandse kanalen verschijnen zodra je toegang krijgt tot de server',
    ch: ['👑koninkrijk-376', '🎁cadeaucodes', '🏰koninkrijksoorlog', '☮️nap-en-uni', '✋🏽help-ik-ben-nieuw', '📚algemene-gidsen', '⁉️gids-verzoeken', '🎭evenement-gidsen', '👹demonenkoning-gids', 'vredeschat', 'samenvattingen-en-notities', 'voorstellen', 'peilingen', '🌐algemeen'],
    cats: { news: '1️⃣ Serveraankondigingen', game: '📖| Spelinformatie', peace: 'Vredeschat', talk: '🗣️Algemene gesprekken' } },
  sv: { flag: '🇸🇪', name: 'Svenska', choose: 'Välj ditt språk', ok: '✅ Klart! Dina svenska kanaler finns längst ner i listan, i kategorierna med 🇸🇪', off: '⏳ Språket är sparat! De svenska kanalerna visas när du får tillgång till servern',
    ch: ['👑kungariket-376', '🎁presentkoder', '🏰kungarikeskrig', '☮️nap-och-uni', '✋🏽hjälp-jag-är-ny', '📚allmänna-guider', '⁉️önska-guider', '🎭eventguider', '👹demonkungen-guide', 'fredschatt', 'sammanfattningar-och-anteckningar', 'förslag', 'omröstningar', '🌐allmänt'],
    cats: { news: '1️⃣ Servermeddelanden', game: '📖| Spelresurser', peace: 'Fredschatt', talk: '🗣️Allmänt snack' } },
  el: { flag: '🇬🇷', name: 'Ελληνικά', choose: 'Διάλεξε τη γλώσσα σου', ok: '✅ Έτοιμο! Τα ελληνικά κανάλια σου είναι κάτω κάτω στη λίστα, στις κατηγορίες με 🇬🇷', off: '⏳ Η γλώσσα αποθηκεύτηκε! Τα ελληνικά κανάλια θα εμφανιστούν μόλις αποκτήσεις πρόσβαση στον server',
    ch: ['👑βασίλειο-376', '🎁κωδικοί-δώρων', '🏰πόλεμος-βασιλείων', '☮️nap-και-uni', '✋🏽βοήθεια-είμαι-νέο-μέλος', '📚γενικοί-οδηγοί', '⁉️αιτήματα-οδηγών', '🎭οδηγοί-εκδηλώσεων', '👹οδηγός-βασιλιά-δαιμόνων', 'συζήτηση-ειρήνης', 'περιλήψεις-και-σημειώσεις', 'προτάσεις', 'ψηφοφορίες', '🌐γενικά'],
    cats: { news: '1️⃣ Ανακοινώσεις του server', game: '📖| Υλικό παιχνιδιού', peace: 'Συζήτηση ειρήνης', talk: '🗣️Γενικές συζητήσεις' } },
  vi: { flag: '🇻🇳', name: 'Tiếng Việt', choose: 'Chọn ngôn ngữ của bạn', ok: '✅ Xong! Các kênh tiếng Việt của bạn ở cuối danh sách, trong các mục có 🇻🇳', off: '⏳ Đã lưu ngôn ngữ! Các kênh tiếng Việt sẽ hiện ra khi bạn được vào máy chủ',
    ch: ['👑vương-quốc-376', '🎁mã-quà-tặng', '🏰chiến-tranh-vương-quốc', '☮️nap-và-uni', '✋🏽giúp-với-tôi-là-người-mới', '📚hướng-dẫn-chung', '⁉️yêu-cầu-hướng-dẫn', '🎭hướng-dẫn-sự-kiện', '👹hướng-dẫn-quỷ-vương', 'trò-chuyện-hòa-bình', 'tóm-tắt-và-ghi-chú', 'đề-xuất', 'bình-chọn', '🌐chung'],
    cats: { news: '1️⃣ Thông báo máy chủ', game: '📖| Tài liệu trò chơi', peace: 'Trò chuyện hòa bình', talk: '🗣️Trò chuyện chung' } },
  zh: { flag: '🇨🇳', name: '简体中文', choose: '选择你的语言', ok: '✅ 完成！你的中文频道在列表底部带有 🇨🇳 的分类里', off: '⏳ 语言已保存！获得服务器权限后，中文频道就会出现',
    ch: ['👑王国376', '🎁礼包码', '🏰王国战争', '☮️nap与uni', '✋🏽新人求助', '📚综合攻略', '⁉️攻略请求', '🎭活动攻略', '👹魔王攻略', '和平聊天', '总结与笔记', '提案', '投票', '🌐综合聊天'],
    cats: { news: '1️⃣ 服务器公告', game: '📖| 游戏资料', peace: '和平聊天', talk: '🗣️综合讨论' } },
  ko: { flag: '🇰🇷', name: '한국어', choose: '언어를 선택하세요', ok: '✅ 완료! 한국어 채널은 목록 맨 아래 🇰🇷 표시가 있는 카테고리에 있어요', off: '⏳ 언어가 저장됐어요! 서버 이용 권한을 받으면 한국어 채널이 나타나요',
    ch: ['👑왕국-376', '🎁기프트-코드', '🏰왕국-전쟁', '☮️nap과-uni', '✋🏽도와주세요-처음이에요', '📚종합-가이드', '⁉️가이드-요청', '🎭이벤트-가이드', '👹마왕-가이드', '평화-채팅', '요약과-메모', '제안', '투표', '🌐일반'],
    cats: { news: '1️⃣ 서버 공지', game: '📖| 게임 자료', peace: '평화 채팅', talk: '🗣️일반 대화' } },
};
