// ---------- 📋 p10: Blue's posting schedule and leaders' jobs ----------
// Blue, 21 Dec: her full spec, word for word, is in alliance-app/posting-schedule.md ("dont build it in stages just build it").
// planDay() turns one server day into: Discord posts (automatic or manual), one reset mail + one end-of-day mail, notices,
// and the leaders' jobs with copy-ready text. The app shows it on Leaders → ✅ Today (and 👀 Preview); the daily build runs the
// same planner (between the <plan> markers) so the server can post the automatic Discord parts at their times.
// Things the build can't know are {{placeholders}} the server fills in when it posts (coachman, opponents, Elixir times...).
// <plan>
// Sunday's blight event (Blue, 27 Dec: "this week, wandering blight is 376 and shadow blight is 402"). Leaders pick it in 🗓️ This week on
// Saturday or Sunday; it's kept as sblight on the week that Sunday starts (wander / shadow). Not picked = the line that names both.
// The Wandering Phantom tip is from Blue's guide; the 3-blight tip is her old Sunday line. The server (dcFill) has the same texts.
// Blue confirmed the Shadow Blight times on a card (28 Dec): 00:00, 06:00 and 12:00 server time
const SBL = { wander: ['Wandering Phantom', 'Wandering Blights are all over the map, so join every rally you can. Joining is free and you get rewards for up to 20 rallies'], shadow: ['Shadow Blight', '3 blights show up, at 00:00, 06:00 and 12:00 server time. Hit each one 3 times before it’s defeated to push us up the leaderboard'], '': ['Blight event (Shadow Blight or Wandering Phantom)', 'If it’s the one where 3 blights show up, hit each one 3 times before it’s defeated to push us up the leaderboard'] };
// One-off events with a last-day line in that alliance's daily mail (server dates)
const PLAN_ONCE = [
  { srv: '402', last: '2026-12-27', t: 'STRANGE BAZAAR', lines: ['Last day today', 'Unused Strange Coins carry over to the next Bazaar'] },
  { srv: '376', last: '2027-01-03', t: 'STRANGE BAZAAR', lines: ['Last day today', 'Unused Strange Coins carry over to the next Bazaar'] },
  { srv: '376', last: '2026-12-27', t: 'SURPRISE ENCOUNTER', lines: ['Last day today', 'Do your free Encounter, claim the free pack in Encounter Offer and spend your Surprise Coins in the Encounter Shop'] }];
const PLAN_GK = { ad: 'Alliance Duel guide', caravan: 'Alliance caravan guide', raid: 'Raid day guide', ooc: 'Origin of the Curse guide', blight: 'Demon Blight damage guide', kw: 'Kingdom War guide', kvk: 'KvK points guide', elixir: 'Elixir sign-up guide', elixirplan: 'Elixir team plan', canyon: 'Canyon Conquest guide', lanes: 'Canyon lanes guide', shop: 'Shop guide', celia: 'Celia’s Hunting Day guide', hunt: 'Hunt Battle guide', crystal: 'Crystal Cluster guide', royal: 'Royal City Scramble guide', pandemic: 'Pandemic Experience guide', cheese: 'Cheese Thief guide', thief: 'Thief Hunt guide', undead: 'Undead Siege guide' };
// Origin of the Curse, from the guide library (guides-events.md 7): how members earn points
const OOC_HOW = ['Collect Cursed Potions in the cursed zone. The nearer the Royal City, the more you get', 'Priority: Runic Idols, then Beast Bones, then Healing Kits', 'Bring Bones and Idols home early. Attacks can take them, but the potions you’ve earned are safe', 'Low power: shield in the Outskirts. Mid power: move in for Bones and Idols. High power: gather early, plunder late', 'Never attack our own server. ✏️ Add which servers are fair game'];
const OOC_R = 'rounds on Saturday at 00:10 and 12:30 server time (30 minutes each, your best round counts)';
// servers with Raven epigraphs (Blue, 22 Dec: "376 has epigraphs woo", "yes dens can have it"): their Monday duel posts mention UR epigraph shards
// 402 too since Blue, 1 Jan 2027 02:12 UTC: "402 just unlocked epigraphs"
const EPI_SRV = ['376', '402'], EPI_TXT = 'UR epigraph shards score 1,125 points each today';
const PLAN_GAPP = { dwarf: 'dwarven-mine', bazaar: 'strange-bazaar', elixir: 'elixir-signup', canyon: 'canyon', crystal: 'crystal', hunt: 'hunt', pandemic: 'pandemic', ooc: 'origin-of-the-curse', kw: 'kingdom-war-points', kvk: 'kvk-battle-day', celia: 'celia', royal: 'royal-city', undead: 'undead-siege', raid: 'duel-day-6-sat', shop: 'shops', caravan: 'caravans', thief: 'one-hero-rally' };
// the guide for a link key on day k (the Alliance Duel one changes with the day). Blue, 28 Dec: "if it’s on the app it should be on the discord":
// posts link the guide's own post in the alliance's Discord guides forum (docs gth, from the guide poster), else its picture on the site
const PLAN_ADG = ['', 'duel-day-1-mon', 'duel-day-2-tue', 'duel-day-3-wed', 'duel-day-4-thu', 'duel-day-5-fri', 'duel-day-6-sat'];
const planGApp = (key, k) => key === 'ad' ? PLAN_ADG[dow(k)] || '' : PLAN_GAPP[key] || ''; // Blue's Clues pictures on the public site
const PLAN_SH = { '376': 'DEN', '402': 'PRSM' };
// Blue's in-game notice layout (her HQ, 14 Dec): title, opening line, then » CAPS headings with • bullets, a blank line between
// every part, 1,000 bytes at most (Blue, 22 Dec: "the kingdom war notice is shit. i had a rlly good one before", "put paragraph spaces between the notices too")
const planNote = N => {
  const f = s => [N.t, N.lead, ...s.map(([h, it]) => [h, (it || []).filter(Boolean)]).filter(([, it]) => it.length).map(([h, it]) => `${PLAN_H}${h.toUpperCase()}\n${it.map(x => PLAN_B + x).join('\n')}`), N.end].filter(Boolean).join('\n\n');
  const s = (N.secs || []).slice(); let t = f(s); while (planBytes(planLinks(t)) > 1000 && s.length > 1) { s.pop(); t = f(s); }
  // game-mechanics.md, in-game text limits: only single-codepoint emoji survive on the notice board (⚔️ and 🗳️ break), so drop the
  // two-part ones (✏️ stays: it marks a gap a leader fills in before posting)
  return planNoDot(t.replace(/(?!\u270F)\p{Extended_Pictographic}\uFE0F ?/gu, '')); };
// Blue, 23 Dec: "don’t add a full stop at the end either. That goes for all posts and notices", and "none [emoji] work on mail".
// planNoDot drops a full stop that ends a line (keeps … and ..., and a closing * or **); planMail also drops emoji (✏️ stays:
// it marks a gap a leader fills in before sending)
// Blue, 23 Dec: "remove any invisible spacer characters (like the blank space before your ♡) first, as the notice filter is stricter
// than alliance chat" (Hangul fillers, braille blank, zero-width spaces, soft hyphen; the zero-width joiner stays for Discord emoji)
const PLAN_SPACERS = /[\u3164\u115F\u1160\uFFA0\u2800\u200B\u200C\u2060-\u2064\uFEFF\u180E\u00AD]/g;
// Blue, 23 Dec: "stay consistent with certain things. like subheadings should always look the same. dot points etc.": every mail
// and notice uses the same heading mark and bullet (the notice style she liked on 22 Dec: "the » is nice")
// Blue picked the bullet on 23 Dec: "i want the small dot points pls" (・, from her list of symbols that work in game)
const PLAN_H = '» ', PLAN_B = '・ ';
const planNoDot = t => String(t).replace(PLAN_SPACERS, '').split('\n').map(l => l.replace(/(?<![.…])\.(\*{0,2})(\s*)$/, '$1$2')).join('\n');
// a mail line: "- x" → bullet, ">> Heading" or a CAPS line → heading (once; a line already marked stays as it is)
const planMailLine = l => /^- /.test(l) ? PLAN_B + l.slice(2) : /^>> /.test(l) ? PLAN_H + l.slice(3).toUpperCase()
  : !l.startsWith(PLAN_H) && !/^\s/.test(l) && !/\p{Ll}/u.test(l) && /\p{Lu}.*\p{Lu}/u.test(l) && !/^[({]/.test(l) ? PLAN_H + l : l;
// game mail shows no emoji, but Blue's text symbols work (her chat test, 23 Dec): ♥ ▶ ⚠ stay, like ✏️ (a gap a leader fills in)
const planMail = t => planNoDot(String(t).replace(/(?![\u270F\u2665\u25B6\u26A0])\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)* ?/gu, '').replace(/\uFE0F/g, '').replace(/[ \t]+$/gm, '')).split('\n').map(planMailLine).join('\n');
// in-game server links work on notices only: §S381§ → <link=500&500&381>S381</link> (her HQ's own format)
const planLinks = t => String(t).replace(/§S(\d+)§/g, (m, n) => `<link=500&500&${n}>S${n}</link>`).replace(/§S([^§\n]*)§/g, 'S$1');
const planBytes = t => { let n = 0; for (const ch of t) { const c = ch.codePointAt(0); n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; } return n; }; // UTF-8 bytes (the build's sandbox has no TextEncoder)
// Blue, 27 Dec: "stop doing the comment emoji it’s not landing": notices no longer end with it (planNote leaves out an empty end)
const planEng = () => '';
// the opponent's server on its own line between hearts (her 14 Dec notices)
const planTele = s => `🩵 §S${s}§ 🩵 < click here to teleport`;
// Blue's Elixir time poll, word for word (her HQ, 14 Dec): multiple choice, public (not anonymous), open for 48 hours
const PLAN_ELIPOLL = 'ELIXIR - Vote for every time you can make. You still need to sign up in game.\n\n' + ['09:00', '09:00 (sub)', '18:00', '18:00 (sub)', '23:00', '23:00 (sub)'] /* Blue, 28 Dec: "instead of reserve put (sub)" */.map(o => '○ ' + o).join('\n');
// Blue, 22 Dec ("this is how i want the dc ad update to look", "it has a tip in there too"): her post is
// "⚔ AD UPDATE 🩵" / blank / **We’re behind in AD today and need a push.** / "Every point helps! Hero antitoxin will boost us today if you
// have no more raven items to contribute 🙂" / blank / *Tomorrow: Territory Development. Hold your …*. Monday's tip is hers word for word;
// the other days use the AD day's own line from her HQ (AD[d].sub).
// Blue, 22 Dec: "alliance duel update option: it’s a close one"
const PLAN_AD = { win: 'We’re ahead in AD today, nice work', close: 'It’s a close one in AD today', push: 'We’re behind in AD today and need a push', gap: 'We’re behind in AD today and the gap is too big to close' };
const PLAN_ADTIP = { 1: 'Hero antitoxin will boost us today if you have no more raven items to contribute 🙂' };
const planAdTip = (st, d) => { const day = PLAN_ADTIP[d] || ((AD[d] || {}).sub ? AD[d].sub.replace(/\.$/, '') + ' 🙂' : '');
  return st === 'win' ? `Keep scoring to stay ahead! ${day}`.trim() : st === 'close' ? `Every point counts! ${day}`.trim() : st === 'push' ? `Every point helps! ${day}`.trim() : st === 'gap' ? 'Get your max rewards, then save your items for next week 🙂' : ''; };
const PLAN_ADL = { win: '🟢 Winning comfortably', close: '🟡 It’s a close one', push: '🟠 Behind, need to push', gap: '🔴 Gap too big, save for next week' };
const planHm = h => hm(((h % 24) + 24) % 24);
// what to use in each Survival Battle round on a double-dip day (same advice as the Today tab's speedup rounds, p1.js ROUND_TIP;
// research in Blue’s own words from her Blueprint mail, 23 Dec: "Save your research speedups for this window so they count twice")
const PLAN_DIP_USE = {
  Build: 'Have upgrades finish inside the round, or hold finished builds and tap them then',
  Train: 'Start training and promotions inside the round. Points come from training and promoting, not from collecting',
  Tech: 'Save your research speedups for this window so they count twice',
  Raven: 'Rally and spend your stamina inside the round',
  Heroes: 'Recruit heroes and use antitoxin inside the round'
};
// Monday (Blue, 22 Dec): "today only antitoxin counts towards SB ... leave antitoxin upgrades til the last SB ... otherwise it can be saved for thursday"
const PLAN_DIP_HERO_MON = 'Only antitoxin counts for AD today. Leave it for the last Heroes round, or save it for Thursday if Raven items have us ahead';
// Saturday (raid day): only speedups score in the duel, so the double dip is leftover speedups in their own round (DEN 7 Day Plan)
const PLAN_DIP_SAT = {
  Build: 'Leftover construction speedups count twice',
  Train: 'Leftover training speedups count twice',
  Tech: 'Leftover research speedups count twice'
};
const planList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const planDd = k => `${DN[dow(k)]} ${kd(k).getUTCDate()} ${MN[kd(k).getUTCMonth()]}`;
// In-game mail wraps at a fixed width and cuts words in half (Blue's screenshots 14 and 22 Dec: "yo / u", "Ho / ld"), so every mail
// the app gives breaks its own lines between words. Rough letter widths from her screenshots: a mail line holds about 28 units, so
// lines stay at 26 or less, and a bullet carries on indented by two spaces.
const PLAN_MCW = ch => ch === '・' ? 2 : /[il'’.,:;!| ]/.test(ch) ? 0.45 : /[tfrj()\-\[\]]/.test(ch) ? 0.62 : /[mw]/.test(ch) ? 1.5 : /[MW]/.test(ch) ? 1.65 : /[A-Z]/.test(ch) ? 1.25 : /\d/.test(ch) ? 1.05 : 1;
const planMw = x => [...x].reduce((a, ch) => a + PLAN_MCW(ch), 0);
const planWrap = (t, cap = 26) => String(t).split('\n').map(line => {
  if (planMw(line) <= cap) return line;
  const ind = /^[-•・»] /.test(line) ? '  ' : '', out = []; let cur = '';
  // a short last word (“<3”, “x”) may use the last 2 units of the line instead of sitting alone on a line of its own
  const ws = line.split(' ');
  ws.forEach((wd, i) => { const nx = cur ? cur + ' ' + wd : wd, room = i === ws.length - 1 && [...wd].length <= 2 ? cap + 2 : cap; if (cur.trim() && planMw(nx) > room) { out.push(cur); cur = ind + wd; } else cur = nx; });
  if (cur) out.push(cur);
  return out.join('\n');
}).join('\n');
// split mail lines into parts of up to 1,000 characters (numbered when there's more than one), after wrapping them
function mailParts(lines) {
  const parts = [], cap = 985; let cur = [];
  // a section (heading and its bullets, up to the next blank line) stays in one mail when it fits, and a wrapped bullet never
  // splits across two mails (a bullet's wrapped end used to start the next part)
  const secs = [[]];
  for (const l of lines) { if (l === '' && secs[secs.length - 1].length) secs.push([]); secs[secs.length - 1].push(planWrap(planMail(l)).split('\n')); }
  const len = a => a.join('\n').length, room = cap - 8;
  for (const sec of secs) {
    const flat = sec.flat();
    if (cur.length && len(cur.concat(flat)) > room && len(flat) <= room) { parts.push(cur); cur = []; }
    for (const b of sec) {
      if (cur.length && len(cur.concat(b)) > room) { parts.push(cur); cur = []; }
      for (const l of b) { if (cur.length && len(cur.concat(l)) > room) { parts.push(cur); cur = []; } cur.push(l.length > cap ? l.slice(0, cap) : l); }
    }
  }
  if (cur.length) parts.push(cur);
  const n = parts.length;
  // Blue, 2 Jan: "maybe put the 1/2 at the end of the msg, not the start": the (1/2) is the last line, after a blank one
  return parts.map((p, i) => p.join('\n').replace(/^\n+|\n+$/g, '') + (n > 1 ? `\n\n(${i + 1}/${n})` : ''));
}
// Christmas Day, 25 Dec server time (Blue, 25 Dec 2026: "make the discord auto messages for today christmas themed as well. make alllll the
// messages today christmas themed"): festive emoji in place of 🩵, a Christmas title on the daily and end-of-day posts, a greeting in both
// mails, and a Christmas line on every post, notice and leaders' copy text. Game mail shows no emoji, so the mail lines use her symbols
const XMAS_EMO = ['🎄', '🎁', '❄️', '⛄', '🎅', '✨'], XMAS_NOTE = ['🎄', '🎁', '🎅'], XMAS_RE = /🎄|🎁|❄️|⛄|🎅|✨/u;
function planXmas(out) {
  let i = 0;
  const next = () => XMAS_EMO[i++ % XMAS_EMO.length];
  // one festive emoji per line, so a pair like "🩵 §S381§ 🩵" stays a matching pair
  const swap = t => String(t).split('\n').map(l => l.includes('🩵') ? l.replace(/🩵/gu, next()) : l).join('\n');
  const tail = (lines, e) => { for (let n = lines.length - 1; n >= 0; n--) if (!/^\s*\{\{/.test(lines[n]) && lines[n].trim()) { lines[n] = lines[n].replace(/(?<!\.)\.?\s*$/, ' ' + e); return; } };
  // notices: the same text on the notice and on its leader job, so the emoji go by line number, not by a running count
  const note = t0 => {
    let t = String(t0).split('\n').map((l, n) => l.includes('🩵') ? l.replace(/🩵/gu, XMAS_NOTE[n % XMAS_NOTE.length]) : l).join('\n');
    if (!XMAS_RE.test(t.split('\n')[0])) t = t.replace(/^([^\n]*)/, '$1 🎄');
    const end = t + '\n\nMerry Christmas everyone 🎁';
    return planBytes(planLinks(end)) <= 1000 ? end : planBytes(planLinks(t)) <= 1000 ? t : t0;
  };
  for (const p of out.posts) {
    p.t = swap(p.t).replace('‧˚ʚ Daily Mail ɞ˚‧｡', '‧˚ʚ Christmas Daily Mail ɞ˚‧｡ 🎄').replace('‧˚ʚ End of Day ɞ˚‧｡', '‧˚ʚ Christmas End of Day ɞ˚‧｡ 🎄')
      .replace('🐪 The caravan is set up', '🐪 The Christmas caravan is set up');
    p.b = p.b.map(swap);
    if (p.id === 'reset') p.b.splice(1, 0, `\n🎅 Merry Christmas, ${out.al}! Thank you for being such a lovely alliance this year 🎁`);
    if (p.id === 'eod') p.b.push('\nMerry Christmas everyone, enjoy the rest of your day 🎄');
    if (!XMAS_RE.test(p.t + p.b.join('\n'))) tail(p.b, next());
  }
  for (const n of out.notices) n.text = note(n.text);
  const M = out.mail;
  if (M.reset.length) M.reset.unshift('⋆˙⟡ Merry Christmas ⟡˙⋆', 'Thank you for being such a lovely alliance this year ♡', '');
  if (M.eod.length) { M.eod = M.eod.map(l => l === 'We’re near the end of the day <3' ? 'We’re near the end of Christmas Day <3' : l); M.eod.push('', 'Merry Christmas everyone ♡'); }
  for (const t of out.tasks) for (const c of t.copy || []) {
    if (c.k === 'notice') { c.text = note(c.text); continue; }
    if (/^m/.test(c.k) || c.k === 'poll') continue;
    c.text = swap(c.text);
    if (!XMAS_RE.test(c.text)) { const L = c.text.split('\n'); tail(L, next()); c.text = L.join('\n'); }
  }
}
function planDay(srv, k, X) {
  X = X || {};
  const cfg = SRV[srv], d = dow(k), ev = events(cfg, k), A = AD[d], AN = AD[(d + 1) % 7], al = PLAN_SH[srv] || srv;
  const v = (n, fb) => X.ph ? `{{${n}}}` : (X[n] != null && X[n] !== '' ? X[n] : fb);
  const rowsN = n => ev.rows.filter(r => r.n.startsWith(n)), tagN = n => ev.tags.find(t => t.n.startsWith(n));
  const kw = X.ph ? true : !X.nokvk; // KvK weeks: in the build, KvK-only lines start with {{kw}} and posts carry need 'kw'; the server drops them in weeks the leaders mark as no KvK
  const KW = X.ph ? '{{kw}}' : '';
  // Blue, 22 Dec: "when we dont have kvk, we have origin of the curse event instead. same drill" (build: lines start with {{ooc}} and posts carry need 'ooc'; the server keeps them only in no-KvK weeks)
  const ooc = X.ph ? true : !!X.nokvk, OC = X.ph ? '{{ooc}}' : '';
  const canyon = canyonOn(srv, k), celia = !!tagN('Celia'), pan = !!tagN('Pandemic'), thief = !!tagN('Gold Thieves');
  const cheese = rowsN('Cheese Thief'), undead = rowsN('Undead Siege')[0], crystal = rowsN('Crystal Cluster'), royal = rowsN('Royal City')[0];
  const hunt = rowsN('Hunt Battle').find(r => r.note === 'scheduled' || r.added || r.moved), kvkB = rowsN('KvK battle')[0];
  const out = { srv, k, d, al, posts: [], mail: { reset: [], eod: [] }, notices: [], tasks: [] };
  const G = key => `{{G:${key}}}`; // a guide link line: becomes the guide's #tag (or a short link), or goes away while there's no guide yet
  // Blue, 23 Dec ("this is shockingly ugly … to be done like this", her template): guide #tags sit inside the line, times and days in her symbols
  const T = (key, name) => `{{T:${key}:${name}}}`; // the guide's #tag where the alliance has one on Discord, else the name
  // Blue, 28 Dec: "that thing surrounding the times looks stupid", "just bold the letters": times and days are just bold now
  const tW = h => `**${planHm(h)}**`, dW = x => `**${x}**`, LAST = '⚠ last day ⚠';
  // Blue, 28 Dec: "if i haven’t put the AD or kvk opponent in, don’t add it. it looks weird when it says ad opponent…": a bit that names
  // an opponent shows only once a leader has filled it in (in the build: {{?kvs}}…{{:}}…{{/}}, which the server keeps or drops)
  const opt = (n, s, e = '') => X.ph ? `{{?${n}}}${s}${e ? `{{:}}${e}` : ''}{{/}}` : (X[n] ? s : e), has = n => !!(X.ph || X[n]);
  const kvSrv = opt('kvs', `server ${v('kvs', '')}`, 'the KvK server');
  // Blue, 2 Jan 2027: "i wanna be able to select whether either has been agreed to as peaceful": the 🕊️ ticks in 🗓️ This week (kvp = KvK,
  // adp = raid day with the AD opponent). On only when that opponent is filled in, so these lines can name the server
  const noHit = 'so please don’t attack their sanctuaries', kvPeace = `We’ve agreed to keep KvK peaceful with server ${v('kvs', '')}, ${noHit}`, adPeace = `We’ve agreed to a peaceful raid day with our AD opponent (server ${v('ado', '')}), so please don’t attack them`;
  const post = (id, at, ch, t, b, o) => out.posts.push(Object.assign({ id, at, ch, t, b: b.filter(x => x != null && x !== ''), auto: true }, o || {}));
  const task = (slot, id, role, e, t, more, o) => out.tasks.push(Object.assign({ slot, id, role, e, t, more, copy: [] }, o || {}));
  const notice = (id, role, t, N, o) => { const n = Object.assign({ id, role, t, text: planNote(N) }, o || {}); out.notices.push(n); task('reset', 'n-' + id, role, '📌', 'Notice: ' + t, n.pic ? `Post this on notices with ${n.pic}.` : 'Post this on notices.', { copy: [{ k: 'notice', l: 'Notice', text: n.text }], need: n.need }); };
  const R = { dc: [], mail: [], dcE: [], mailE: [] }; // reset Discord + mail bits, end-of-day (17:00) bits

  // ---- what's on today (one list for Discord and mail) ----
  const on = [], onM = [];
  if (cheese.length) { const t = planList(cheese.map(r => planHm(r.h))); on.push(`🧀 Cheese Thief at ${t}`); onM.push(`Cheese Thief at ${t}`); }
  if (undead) { on.push(`🧟 Undead Siege at ${planHm(undead.h)}, right after Cheese Thief 1${v('undead', '')}`); onM.push(`Undead Siege at ${planHm(undead.h)}${v('undead', '')}`); }
  if (crystal.length) { const t = planList(crystal.map(r => planHm(r.h))); on.push(`💎 Crystal Cluster Valley at ${t} (pick one slot)`); onM.push(`Crystal Cluster Valley at ${t} (pick one slot)`); }
  if (royal) { on.push(`👑 Royal City Scramble at ${planHm(royal.h)}`); onM.push(`Royal City Scramble at ${planHm(royal.h)}`); }
  if (hunt) { on.push(`🎯 Hunt Battle at ${planHm(hunt.h)}`); onM.push(`Hunt Battle at ${planHm(hunt.h)}`); }
  if (kvkB && kw) { on.push(`${KW}⚔️ KvK battle at ${planHm(kvkB.h)}`); onM.push(`KvK battle at ${planHm(kvkB.h)}`); }
  if (d === 6 && ooc) { on.push(`${OC}🌋 Origin of the Curse rounds at 00:10 and 12:30`); onM.push('Origin of the Curse rounds at 00:10 and 12:30'); }
  if (d === 5) { on.push(`🧪 Elixir Scramble at ${v('eli', 'two of 09:00, 18:00 and 23:00')}`); onM.push(`Elixir Scramble at ${v('eli', 'two of 09:00, 18:00 and 23:00')}`); }
  for (const r of ev.rows) if (r.added && !/Cheese|Undead|Crystal|Royal|Hunt|KvK/.test(r.n)) { on.push(`${r.e} ${r.n} at ${planHm(r.h)}`); onM.push(`${r.n} at ${planHm(r.h)}`); }
  if (celia) { const last = d === 2; on.push(`🏹 Celia’s Hunting Day (${last ? 'last day' : 'today and tomorrow'})`); onM.push(`Celia’s Hunting Day (${last ? 'last day' : 'today and tomorrow'})`); }
  if (pan) { on.push(`🧬 Pandemic Experience (${d === 5 ? 'last day' : 'Wednesday to Friday'})`); onM.push(`Pandemic Experience (${d === 5 ? 'last day' : 'Wednesday to Friday'})`); }
  if (thief) { on.push(`💰 Thief Hunt (${d === 5 ? 'last day' : 'Wednesday to Friday'})`); onM.push(`Thief Hunt (${d === 5 ? 'last day' : 'Wednesday to Friday'})`); }
  if (canyon && d === 1) { on.push('🏜️ Canyon Conquest registration'); onM.push('Canyon Conquest registration'); }
  else if (canyon && (d >= 3 || d === 0)) { const r = d === 0 ? 5 : d - 2; on.push(`🏜️ Canyon Conquest round ${r} of 5`); onM.push(`Canyon Conquest round ${r} of 5`); }
  if (d >= 1 && d <= 3) { on.push(`🧪 Elixir Scramble sign-ups${d === 3 ? ' (last day)' : ''}`); onM.push(`Elixir Scramble sign-ups${d === 3 ? ' (last day)' : ''}`); }
  if (d === 0) { on.push('👻 ' + v('sbl', SBL[''][0])); onM.push(v('sbl', SBL[''][0])); }
  if (d === 6) { on.push('💥 Raid day'); onM.push('Raid day'); }

  // ---- Alliance Duel and double dips ----
  // Blue, 23 Dec: "you didn’t put the double dip times in the daily mail. always put the double dip times": each matching Survival Battle
  // round with its window in server time (start to end) and what to use in it
  const dipW = r => planList(rounds(k, r).map(h => `${planHm(h)} to ${planHm(h + 4)}`));
  const dipR = A.match.filter(r => rounds(k, r).length).sort((x, y) => rounds(k, x)[0] - rounds(k, y)[0]); // in time order
  const dips = dipR.map(r => `${SBN[r][1]} ${dipW(r)}`);
  const dipM = dipR.flatMap(r => [`- ${SBN[r][1]}: ${dipW(r)} server time`, `- ${d === 1 && r === 'Heroes' ? PLAN_DIP_HERO_MON : d === 6 ? PLAN_DIP_SAT[r] : PLAN_DIP_USE[r]}`]);
  const keep = SAVE.filter(([, ds]) => ds.includes((d + 1) % 7) && !ds.includes(d)).map(([n]) => n.replace(/ \(.*\)$/, '').replace(/^[A-Z][a-z]+(?= [a-z])/, w => w.toLowerCase())).slice(0, 3);
  const steps = (A.doNow || []).slice(0, 3);
  const kwDay = kw && d >= 2 && d <= 6, oocDay = ooc && d >= 2 && d <= 6, blightL0 = 'Hit Demon Blight all 10 times';

  // ================= RESET =================
  // Discord: one post with the day's list, need-to-knows and the coachman (Blue: "all the info to be in one post")
  const epi = d === 1 && EPI_SRV.includes(srv), doNow = (A.doNow || []).concat(epi ? [EPI_TXT] : [], d === 6 && X.adp ? [adPeace] : []);
  const onD = [];
  if (cheese.length) onD.push(`🧀 ${T('cheese', 'Cheese Thief')} at ${planList(cheese.map(r => tW(r.h)))}`);
  if (undead) onD.push(`🧟 ${T('undead', 'Undead Siege')} at ${tW(undead.h)}, right after Cheese Thief 1${v('undead', '')}`);
  if (crystal.length) onD.push(`💎 ${T('crystal', 'Crystal Cluster Valley')} at ${planList(crystal.map(r => tW(r.h)))} (pick one slot)`);
  if (royal) onD.push(`👑 ${T('royal', 'Royal City Scramble')} at ${tW(royal.h)}`);
  if (hunt) onD.push(`🎯 ${T('hunt', 'Hunt Battle')} at ${tW(hunt.h)}`);
  if (kvkB && kw) onD.push(`${KW}⚔️ ${T('kvk', 'KvK battle')} at ${tW(kvkB.h)}`);
  if (kwDay && d <= 5) onD.push(`${KW}🏰 ${T('kw', 'Kingdom War')}: ${blightL0.replace(/^Hit/, 'hit')} and plunder caravans from ${kvSrv}`);
  if (d === 6 && ooc) onD.push(`${OC}🌋 ${T('ooc', 'Origin of the Curse')} rounds at ${tW(1 / 6)} and ${tW(12.5)}`);
  else if (oocDay && d <= 5) onD.push(`${OC}🌋 ${T('ooc', 'Origin of the Curse')} preview is open (rounds on ${dW('Saturday')})`);
  if (d === 5) onD.push(`🧪 ${T('elixirplan', 'Elixir Scramble')} at ${v('elit', 'two of **09:00**, **18:00** and **23:00**')}`);
  for (const r of ev.rows) if (r.added && !/Cheese|Undead|Crystal|Royal|Hunt|KvK/.test(r.n)) onD.push(`${r.e} ${r.n} at ${tW(r.h)}`);
  // Blue, 29 Dec: "402 has dwarven mine rn" (DWARF_ON in hq.html)
  const dwarf = tagN('Dwarven Mine');
  if (dwarf) onD.push(`⛏️ ${T('dwarf', 'Dwarven Mine')}${dwarf.note === 'last day today' ? ` (${LAST})` : /^until /.test(dwarf.note || '') ? ` (until ${dW(dwarf.note.slice(6))})` : ''}`);
  // Blue, 29 Dec: "376 has strange bazaar" (BAZAAR_ON in hq.html; its last-day mail lines are in PLAN_ONCE)
  const bazaar = tagN('Strange Bazaar');
  if (bazaar) onD.push(`🪙 ${T('bazaar', 'Strange Bazaar')}${bazaar.note === 'last day today' ? ` (${LAST})` : /^until /.test(bazaar.note || '') ? ` (until ${dW(bazaar.note.slice(6))})` : ''}`);
  if (dwarf && dwarf.note === 'last day today') R.mail.push('', 'DWARVEN MINE', '- Last day today', '- Unused pickaxes stay in your bag for the next one');
  if (celia) onD.push(`🏹 ${T('celia', 'Celia’s Hunting Day')} (${d === 2 ? LAST : `until ${dW('Tuesday')}`})`);
  if (pan) onD.push(`🧬 ${T('pandemic', 'Pandemic Experience')} (${d === 5 ? LAST : `${dW('Wednesday')} to ${dW('Friday')}`})`);
  if (thief) onD.push(`💰 ${T('thief', 'Thief Hunt')} (${d === 5 ? `${LAST}) Trade in your coins for rewards before it ends` : `${dW('Wednesday')} to ${dW('Friday')})`}`);
  if (canyon && d === 1) onD.push(`🏜️ ${T('canyon', 'Canyon Conquest')} registration`);
  else if (canyon && (d >= 3 || d === 0)) onD.push(`🏜️ ${T('canyon', 'Canyon Conquest')} round ${d === 0 ? 5 : d - 2} of 5`);
  if (d >= 1 && d <= 3) onD.push(`🧪 ${T('elixir', 'Elixir Scramble')} signups${d === 3 ? ` (${LAST})` : ''}`);
  if (d === 0) onD.push('👻 ' + v('sbl', SBL[''][0]));
  if (d === 6) onD.push(`💥 ${T('raid', 'Raid day')}`);
  R.dc.push(`📅 · ${planDd(k)}`);
  if (d === 0) R.dc.push('\n🗓️ No Alliance Duel today, so it’s a calmer one 🩵');
  else R.dc.push(`\n⚔️ **${A.n}: ${A.theme}!**`, ...A.sub.replace(/\.$/, '').split(', ').map(x => '• ' + x.charAt(0).toUpperCase() + x.slice(1)), ...(epi ? ['• ' + EPI_TXT] : []), G('ad'));
  if (dipR.length) R.dc.push('\n**🎯 Double dip:**', ...dipR.map(r => `${SBN[r][1]} rounds at ${planList(rounds(k, r).map(tW))}`));
  if (onD.length) R.dc.push('\n**On today**', ...onD.map(x => x.startsWith('{{') ? x.replace(/^(\{\{\w+\}\})/, '$1• ') : '• ' + x));
  R.dc.push(`\n🐪 ${T('caravan', 'Alliance caravan')}`, `Coachman: ${v('coachtag', '…')}`);
  const dc0 = R.dc.length; // from here on: one paragraph each, with a blank line before it
  R.mail.push(d === 0 ? 'ALLIANCE DUEL' : `ALLIANCE DUEL ${A.n.replace(/^AD /, '').toUpperCase()}`, d === 0 ? '- No AD today, so it’s a calmer one' : `- ${A.theme}: ${A.sub}`); // short headings: with the » mark the long ones wrapped mid-name
  if (epi) R.mail.push('- ' + EPI_TXT);
  if (dipM.length) R.mail.push('', 'DOUBLE DIP', ...dipM);
  if (onM.length) R.mail.push('', 'ON TODAY', ...onM.map(x => '- ' + x));
  R.mail.push('', 'COACHMAN TODAY', `- ${v('coach', '…')}`, '', 'ARENA', '- Use up your arena attempts. Tip: use half at the start of the day and half at the end',
    '', 'ALLIANCE TECH', '- Don’t forget to donate to alliance tech today'); // Blue, 23 Dec: "don’t forget to remind people to donate to alliance tech at reset as part of mail"
  // the duel notice (Blue: "Notice: alliance duel + double dip"; in KvK weeks the full daily AD guide)
  if (d !== 0) notice('ad', 'guide', `${A.n}: ${A.theme}`, { t: `🏆 Alliance Duel Day ${d}: ${A.theme}`, lead: A.sub, secs: [['What to do', doNow], ['Double dip (server time)', dips.length ? [...dips, 'Use your items in those rounds and they count in Survival Battle too'] : []], ['Hold for tomorrow', keep.map(x => x.charAt(0).toUpperCase() + x.slice(1))]] }, { pic: kwDay || oocDay ? 'today’s AD picture guide' : '' });

  // ---- Kingdom War (KvK weeks) ----
  const blightL = blightL0, plunL = `Plunder caravans from ${kvSrv} only`;
  // her KvK opponent notice (14 Dec) + her 21 Dec spec: KvK server with link, AD opponent with link, how to earn KvK points through the week
  const kvT = X.kvs ? `§S${X.kvs}§` : 'the KvK server';
  const kwPts = () => ['How to earn KvK points (Sunday to Friday)', ['Use all 10 Demon Blight attacks every day except Sunday', `Plunder caravans on ${kvT}. They’re the only plunders that count for KvK points`, 'Use all 4 of your caravan plunders there. Only unplundered caravans, once each', `Covert ops: you can plunder any server, but check ${kvT} first to weaken them`, 'Survival Battle: aim to win your group']];
  const adNote = X.adp ? '\n\nWe’ve agreed to a peaceful raid day with them, so please don’t attack them on Saturday' : '';
  const oppLead = () => [X.kvs ? `This week’s KvK opponent is:\n\n${planTele(X.kvs)}${X.kvp ? `\n\nWe’ve agreed to keep KvK peaceful, ${noHit}` : ''}` : '', X.ado ? `This week’s Alliance Duel opponent is:\n\n${planTele(X.ado)}${adNote}` : ''].filter(Boolean).join('\n\n');
  const kwNote = (t, extra) => ({ t, lead: oppLead(), secs: [...(extra || []), kwPts()], end: planEng('kw', k) });
  if (d === 1 && kw) {
    const L = [`🏰 Kingdom War this week${opt('kvs', `: server ${v('kvs', '')}`)}.${opt('ado', ` Alliance Duel opponent: server ${v('ado', '')}.`)}${opt('kvp', ` 🕊️ ${kvPeace}.`)}${opt('adp', ` 🕊️ ${adPeace}.`)}`, `• Every day: ${blightL.replace(/^Hit/, 'hit')} and plunder caravans from ${kvSrv}`, G('kw'), G('blight')];
    R.dc.push(...L.map(x => KW + x));
    R.mail.push('', 'THIS WEEK', ...(has('kvs') ? [`- Kingdom War opponent: server ${v('kvs', '')}${X.kvp ? ' (peaceful KvK agreed)' : ''}`] : []), ...(has('ado') ? [`- Alliance Duel opponent: server ${v('ado', '')}${X.adp ? ' (peaceful raid day agreed)' : ''}`] : []), '- See notices for how to earn Kingdom War points', `- Every day: ${blightL.toLowerCase()} and plunder caravans from ${kvSrv}`);
    notice('kw', 'godofwar', 'Kingdom War and AD opponents', kwNote(X.kvs || X.ado ? '🏰 Kingdom War (KvK) and Alliance Duel opponents' : '🏰 Kingdom War (KvK) this week'), { pic: 'the Kingdom War guide picture (once it’s made)', need: ['kw'] });
  }
  if (kwDay) {
    R.mail.push('', 'KINGDOM WAR', `- ${blightL}`, `- ${plunL}`, '', 'AD STEPS', ...steps.map(x => '- ' + x));
    if (d === 3 || d === 5) notice('kw', 'godofwar', 'Kingdom War reminder', kwNote('🏰 Kingdom War (KvK) reminder', d === 5 ? [['Today', ['Last day for KvK points. They stop at reset']]] : []), { pic: 'the Kingdom War guide picture (once it’s made)', need: ['kw'] });
  }
  // ---- Origin of the Curse (weeks with no KvK): the same drill ----
  const oocPic = 'the Origin of the Curse guide picture (once it’s made)';
  if (d === 1 && ooc) {
    R.dc.push(...[`🌋 Origin of the Curse this week, instead of Kingdom War.${opt('ado', ` Alliance Duel opponent: server ${v('ado', '')}.`)}${opt('adp', ` 🕊️ ${adPeace}.`)}`, `• Preview Tuesday to Friday, ${OOC_R}.`, G('ooc'), G('blight')].map(x => OC + x));
    R.mail.push('', 'THIS WEEK', '- Origin of the Curse instead of Kingdom War', ...(has('ado') ? [`- Alliance Duel opponent: server ${v('ado', '')}${X.adp ? ' (peaceful raid day agreed)' : ''}`] : []), `- Origin of the Curse ${OOC_R}`, '- See notices for how to earn points');
    notice('ooc', 'godofwar', 'Origin of the Curse and AD opponent', { t: '🌋 Origin of the Curse and Alliance Duel opponent', lead: `There’s no KvK this week. We have Origin of the Curse instead 🩵${X.ado ? `\n\nThis week’s Alliance Duel opponent is:\n\n${planTele(X.ado)}${adNote}` : ''}`, secs: [['When (server time)', ['Preview: Tuesday to Friday', 'Rounds: Saturday 00:10–00:40 and 12:30–13:00. Your best round counts']], ['How to earn points', OOC_HOW]], end: planEng('ooc', k) }, { pic: oocPic, need: ['ooc'] });
  }
  if (oocDay) {
    if (d <= 5) R.mail.push('', 'ORIGIN OF THE CURSE', '- Preview is open. Rounds on Saturday at 00:10 and 12:30 server time');
    R.mail.push('', 'AD STEPS', ...steps.map(x => '- ' + x));
    if (d === 3 || d === 5) notice('ooc', 'godofwar', 'Origin of the Curse reminder', { t: '🌋 Origin of the Curse reminder', lead: 'Rounds are on Saturday at 00:10 and 12:30 server time. Your best round counts 🩵', secs: [['How to earn points', OOC_HOW]] }, { pic: oocPic, need: ['ooc'] });
  }
  if (d === 6) {
    R.dc.push('🛡️ Bubble up and set timers. Blue’s HQ → Today → My timers has 🛡️ shield timers.', G('raid'));
    R.mail.push('', 'RAID DAY', '- Bubble up and set timers (Blue’s HQ: Today, My timers, shield buttons)', ...(X.adp ? ['- ' + adPeace] : []));
    if (X.ph || X.adp) R.dc.push(opt('adp', `🕊️ ${adPeace}.`));
    if (kw) {
      // Blue, 1 Jan: "we don’t know if we’re attacking or defending til saturday reset", so the side is its own bit and the line still goes out without it
      R.dc.push(KW + `⚔️ KvK today{{?kside}}: we’re {{kside}}{{/}}${opt('kvs', ` against server ${v('kvs', '')}`)}.${opt('kvp', ` 🕊️ ${kvPeace}.`)}`, KW + '🏰 How to earn points during KvK: see the notice. On our server, only mud tile attacks are allowed while KvK is on.', KW + G('kvk'));
      R.mail.push('- KvK today{{?kside}}: we’re {{kside}}{{/}}', ...(X.kvp ? ['- ' + kvPeace] : []), '- How to earn points during KvK: see notices');
      task('reset', 'kvkside', 'godofwar', '⚔️', 'Pick whether we’re attacking or defending in KvK', 'It’s decided at the Saturday reset. Once you can see it in game, pick it in 🗓️ This week first, then the KvK notice and the mail say it. Not picked = the mail leaves it out.', { need: ['kw'] });
      notice('kvkpts', 'godofwar', 'How to earn points during KvK', { t: '🏰 KvK today', lead: `Today is ${X.kvs ? `the battle against §S${X.kvs}§` : 'KvK battle day'} and we’re ${v('kside', '✏️ attacking or defending')} 🩵\n\nKvK starts at 12:00 server time${X.kvp ? `\n\nWe’ve agreed to keep it peaceful, ${noHit}` : ''}`, secs: [
        // Blue, 1 Jan: "royal city scramble and kvk- don’t say how long they run for", so only the start time
        // Blue, 26 Dec: "take out the points stopped at reset / 00:05 relocation - that whole bit. just say kvk starts at 12:00 and goes until one
        // kingdom wins", "take out follow the kvk plan (bc sometimes there isn’t one)", and her screenshot of the game's Points Acquisition list
        // (most points first; no numbers, her "no one needs the stats" rule)
        // a peaceful KvK leaves out the lines about hitting their cities
        ['How to earn points during KvK', [X.kvp ? '' : 'Displace enemy players’ cities (by far the most points)', 'Beat enemy soldiers in the Royal City or a turret (most points per soldier)', 'Beat enemy soldiers in the Cursed Land. Losing soldiers to the enemy there counts too', 'Stay garrisoned in the Royal City or a turret (points every second)', ...(X.kvp ? [] : ['Beat enemy soldiers anywhere else', 'Lower an enemy city’s defence']), 'Turret kills count while you’re garrisoned in it']], ['On our server', ['Only mud tile attacks between us while KvK is on']], ['Troops', ['Only lose as many troops as you can realistically train back in a week']]], end: planEng('kvkpts', k) }, { pic: 'the KvK points guide picture (once it’s made)', need: ['kw'] });
    }
    if (ooc) {
      R.dc.push(OC + '🌋 Origin of the Curse: each round lasts 30 minutes and your best round counts. How to earn points: see the notice.', OC + G('ooc'));
      R.mail.push('- Origin of the Curse: how to earn points is in notices');
      notice('oocpts', 'godofwar', 'How to earn points in Origin of the Curse', { t: '🌋 Origin of the Curse today', lead: 'Rounds at 00:10–00:40 and 12:30–13:00 server time. Each one lasts 30 minutes and your best round counts 🩵', secs: [['How to earn points', OOC_HOW]], end: planEng('oocpts', k) }, { pic: oocPic, need: ['ooc'] });
    }
    // Blue: "Reminder to bubble posted every 7 and a half hours"
    for (const h of [7.5, 15, 22.5]) post('bubble' + h, h, 'ann', '🛡️ Bubble check', ['If you’re not fighting, renew your shield now so it doesn’t drop. Blue’s HQ → Today → My timers has 🛡️ shield timers.'], { ping: true });
  }
  if (d === 0) {
    R.dc.push(`👻 ${v('sbl', SBL[''][0])} today. ${v('sbltip', SBL[''][1])}`, '🛒 Buy what you need from the shops before they reset.', G('shop'), G('blight'));
    R.mail.push('', 'BLIGHT EVENT', `- ${v('sbl', SBL[''][0])} today`, `- ${v('sbltip', SBL[''][1])}`, '', 'SHOPS', '- Buy what you need from the shops before they reset');
  }

  // ---- Elixir Scramble (sign-ups Mon to Wed, teams Thu, games Fri) ----
  if (d === 1) {
    R.dc.push('🧪 Elixir Scramble registration is open! The in-game time poll is open for 48 hours, so vote for the times you can make 🩵', G('elixir'));
    R.mail.push('', 'ELIXIR SCRAMBLE', '- Registration is open', '- The time poll is open in game for 48 hours. Vote for the times you can make');
    notice('eli1', 'goddess', 'How to sign up for Elixir Scramble', { t: '🧪 Elixir Scramble sign-ups are open', lead: `For ${planDd(add(k, 4))} 🩵`, secs: [['How to sign up', ['Events › Elixir Scramble › Select Participants › Request to Battle', 'Tick every time you can make: 09:00, 18:00 or 23:00 (server time)', 'Vote in the in-game poll too. The poll alone doesn’t sign you up']], ['When', ['The times with the most interest are picked at Wednesday’s reset, so sign up before then', 'Teams are finalised on Wednesday at 17:00']], ['Remember', ['Only people who signed up can play', 'Matchmaking uses your Might even if you don’t show, so only sign up if you’ll be there']]], end: planEng('eli1', k) }, { pic: 'the Elixir sign-up guide picture' });
    task('reset', 'elipoll', 'goddess', '🗳️', 'Make the Elixir time poll in game', 'Poll settings: Multiple choice, Public (not anonymous), open for 48 hours.', { copy: [{ k: 'poll', l: 'In-game poll', text: PLAN_ELIPOLL }] });
  }
  if (d === 2) {
    R.dc.push('🧪 Elixir Scramble: vote in the time poll and register in game. The times are decided at Wednesday’s reset, so register before then.', G('elixir'));
    R.mail.push('', 'ELIXIR SCRAMBLE', '- Vote in the time poll and register in game', '- The times are decided at reset, so register before then');
  }
  if (d === 3) {
    R.mail.push('', 'ELIXIR SCRAMBLE', '- Last day to sign up', '- The game times are chosen and posted on notices today, keep an eye out', '- Teams are finalised at 17:00');
    post('eli3', 0.05, 'evt', '🧪 Elixir Scramble: last day to sign up', [`The time poll is closed. This week’s times: ${v('eli', '…')} (server time).`, 'To change your availability or sign up for one of these times, do it before 17:00, when teams are finalised.', G('elixir')], { auto: false, role: 'goddess' });
    task('reset', 'elitimes', 'goddess', '🧪', 'Pick the Elixir times', 'Open 🧪 Elixir → ✨ Team builder, check the poll and sign-ups, then 🔒 lock the times. Not enough people for two teams? Tap 1 team there. You can also choose which time Team A and Team B get. Post the times on Discord and notices.', { eli: 1, dc: 'eli3' });
    notice('elitimes', 'goddess', 'Elixir Scramble times', { t: '🧪 Elixir Scramble times', lead: `This week’s times: ${v('eli', '…')} (server time) 🩵`, secs: [['Changes', ['To change your availability or sign up for one of these times, do it before 17:00 today', 'Teams are finalised at 17:00']]], end: planEng('elitimes', k) });
    R.mailE.push('', 'Elixir Scramble teams are set! Teams and plans go up at reset. If you need a change before then, message our Goddess and we’ll do our best to fit you in');
    // Blue, 24 Dec: the team plan thread is tagged "in any posts that mention it" (📘 Guide links → Elixir team plan)
    R.dcE.push(`🧪 Elixir teams are being finalised now. Teams and plans go up at reset, with each team’s plan in ${T('elixirplan', 'the team plan thread')}. If you need a change before then, message our Goddess and we’ll do our best`);
    task('eod', 'elifinal', 'goddess', '🧪', 'Finalise the Elixir teams', `Open 🧪 Elixir → ✨ Team builder, step 2: take in sign-up changes since the times went out, then make the team list and plan pictures. Send them to ${srv === '376' ? 'event planning' : 'leadership chat'} ready for reset. Each team’s plan picture also posts itself in the team plan thread on Discord 5 minutes after the last change, and a newer one replaces it.`);
  }
  if (d === 4) {
    R.mail.push('', 'ELIXIR SCRAMBLE', '- Teams are posted today. Check notices to see your team');
    post('eliteams', 0.05, 'evt', '🧪 Elixir Scramble teams', ['✏️ Paste the team list (text and picture).'], { auto: false, role: 'goddess' });
    task('reset', 'eliteams', 'goddess', '🧪', 'Post the Elixir teams', 'Post the team list (text and picture) on Discord and notices.', { dc: 'eliteams' });
    notice('eliteams', 'goddess', 'Elixir Scramble teams', { t: '🧪 Elixir Scramble teams', lead: `For ${planDd(add(k, 1))} 🩵`, secs: [['Times (server)', [v('eli', '…')]], ['Teams', ['✏️ Paste the team list (and add the picture)']], ['Before you play', ['Your team and position are on the team sheet', 'Go everywhere in pairs', 'When the Elixir Castle opens, everyone heads there']]], end: 'If you can’t make it anymore, message our Goddess or an R4' }, { pic: 'the team list picture' });
  }
  // Blue, 22 Dec: "i have a raid day guide on discord if you wanna do an automatic discord post an hour before saturday reset. add it where relevant" (DEN's guide;
  // the post only goes where the alliance has a raid day guide link in 📘 Guide links)
  if (d === 5 && (X.ph || (X.gl && X.gl.raid))) post('raid', 23, 'ann', '💥 Raid day starts at reset, in 1 hour', ['Have a read of the raid day guide so you’re ready. If you’re not fighting, bubble up before reset.' + opt('adp', ` 🕊️ ${adPeace}.`), G('raid')], { need: ['g:raid'] });
  if (d === 5) {
    R.mail.push('', 'ELIXIR SCRAMBLE', '- Plans are posted today. Please read yours before your game time');
    post('eliplans', 0.05, 'evt', '🧪 Elixir Scramble plans', [`Each team’s plan is up in ${T('elixirplan', 'the team plan thread')}. Please read yours before your game time 🩵`], { auto: false, role: 'goddess' });
    task('reset', 'eliplans', 'goddess', '🧪', 'Post the Elixir plans', 'The plan pictures post themselves in the team plan thread on Discord once the teams are saved in 🧪 Elixir. Post the plans in notices in game, and the short Discord post below. The 1-hour and 10-minute game alerts go out by themselves, tagging the players who linked Discord.', { dc: 'eliplans' });
  }

  // ---- Canyon Conquest (registration Monday, matchmaking Tuesday, rounds Wednesday to Sunday) ----
  if (canyon && d === 1) {
    R.dc.push('🏜️ Canyon Conquest sign-ups are open today. Everyone who registers gets rewards, even if their squad doesn’t fight, so it’s worth signing up 🩵', G('canyon'));
    R.mail.push('', 'CANYON CONQUEST', '- Register today. Everyone who registers gets rewards, even if their squad doesn’t fight');
    notice('canyon', 'godofwar', 'How to register for Canyon Conquest', { t: '🌵 Canyon Conquest', lead: 'Sign up today 🩵', secs: [['Sign up', ['Everyone who signs up gets the rewards, even if your squad doesn’t fight', 'Sign up and leadership sorts out the lanes']], ['Every day before 19:00 server time', ['After you upgrade your squad, heroes or gear, go to the event tab and press Edit Troop', 'Registration only saves your squad as it was when you signed up']], ['Rounds', ['One round a day, Wednesday to Sunday (5 rounds)']]], end: planEng('canyon', k) }, { pic: 'the Canyon Conquest guide picture' });
    R.dcE.push(`🏜️ Last chance to register for ${T('canyon', 'Canyon Conquest')} before reset. Everyone who signs up gets rewards 🩵`);
  }
  if (canyon && (d >= 3 || d === 0)) R.dcE.push(`🏜️ ${T('canyon', 'Canyon Conquest')}: press Edit Troop so your newest squad fights in today’s battle`); // goes under its own Before 19:00 heading
  if (canyon && (d >= 3 || d === 0)) task('reset', 'canfb', 'progresstracker', '🏜️', 'Squad feedback from Canyon Conquest', 'Look at yesterday’s Canyon battles and give friendly squad feedback to anyone who could do better.');
  // Blue, 24 Dec: "update lanes and stuff for canyon conquest at the end of the day ... it needs to be done by 8am melbourne time ... the battle happens then.
  // so everyone needs to press edit troop before then and lanes need to be done": each round is fought at 19:00 server time (8 AM Melbourne in summer)
  if (canyon && (d >= 3 || d === 0)) task('eod', 'lanes', 'godofwar', '🏜️', 'Set Canyon Conquest lanes before 19:00', 'Today’s battle starts at 19:00 server time. Check the opponent’s earlier battles for a weak or strong lane, set the lanes and squads, and remind everyone to press Edit Troop before then.');

  // ---- Celia’s Hunting Day (Monday and Tuesday: Monday reset to Wednesday reset, Blue 22 Dec) ----
  if (celia) {
    R.mail.push('', 'CELIA’S HUNTING DAY', d === 1 ? '- On today and tomorrow. Join every rally you can, it costs no stamina. See notices' : '- Last day today');
    if (d === 1) notice('celia', 'goddess', 'Celia’s Hunting Day', { t: '🏹 Celia’s Hunting Day', lead: 'On Monday and Tuesday (server time). Blights are out around our territory, so let’s rally them together 🩵', secs: [
      // from Blue's screenshots of the event (22 Dec): rally quests give Celia shards; starting a rally costs stamina, joining is free
      ['How it works', ['Starting a rally uses stamina. Joining one doesn’t', 'Every rally you start gives you 2 random rewards', 'Joining rallies gives rewards too, up to 20 times', 'Finish the rally quests in the event for Celia shards']],
      ['What to do', ['Join every rally you see, it’s free', 'If you have stamina to spare, start a rally so others can join', 'Claim your quest rewards before it ends']]], end: planEng('celia', k) }, { pic: 'the Celia guide picture (once it’s made)' });
    if (d === 2) { R.dcE.push(`🏹 ${T('celia', 'Celia’s Hunting Day')} ends at reset, so claim your rewards before then 🩵`); R.mailE.push('', 'Celia’s Hunting Day ends at reset, so claim your rewards before then'); }
  }
  // ---- One-off events: a mail reminder on their last day (Blue, 22 Dec: "make sure to add both of these things to mail reminders on their last day"; both end at the Sunday to Monday reset) ----
  for (const o of PLAN_ONCE) if (o.srv === srv && o.last === k) R.mail.push('', o.t, ...o.lines.map(x => '- ' + x));
  // ---- Pandemic Experience and Thief Hunt (Wednesday to Friday; Blue, 25 Dec: "the thief and pandemic event actually go til sat reset";
  // 30 Dec: "thief hunt is wednesday - friday" ... "you worded it weirdly ... in the mail and stuff", so posts say Wednesday to Friday) ----
  for (const [on_, id, name, help, last] of [[pan, 'pandemic', 'Pandemic Experience', 'Ignore the No Chance of Victory message and try anyway. If your squad dies, rally it', ''], [thief, 'thief', 'Thief Hunt', 'If a thief is too strong for you, send its coordinates to alliance chat or kingdom chat', 'Trade in your coins for rewards before it ends']]) {
    if (!on_) continue;
    if (d === 3) { R.mail.push('', name.toUpperCase(), '- Runs Wednesday to Friday', ...(id === 'pandemic' ? ['- Pick the highest level you can'] : []), '- ' + help); notice(id, 'goddess', name, { t: `${id === 'thief' ? '💰' : '🧬'} ${name}`, lead: 'Runs Wednesday to Friday 🩵', secs: [['The plan', id === 'thief' ? ['Defeat Gold Thieves to find bosses', help, 'You still get good rewards when someone else defeats it', 'Trade in your coins for rewards before it ends'] : ['Pick the highest level you can. Higher levels give better rewards', 'Ignore the No Chance of Victory message. You won’t know if you can beat a nurse until you try', 'If your squad dies, rally it or ask, other members can carry you', 'An R4 spawns Hell Doctors once enough of us have cleared a level, and everyone gets the rewards no matter who joins']]] }, { pic: `the ${name} guide picture` }); }
    if (d === 4) R.mail.push('', name.toUpperCase(), '- ' + help, '- Reach out if you need help');
    if (d === 5) { R.mail.push('', name.toUpperCase(), '- Last day to get rewards', ...(last ? ['- ' + last] : [])); }
    // Blue, 24 Dec: the Manager is "about staying on top of people’s progress. like checking AD points, posting the AD check in" and "make it their job to check how people are going in pandemic experience and stuff. like there’s a lot on the goddess’s plate"
    // Blue, 23 Dec: "add check thief hunt leaderboard to end of day", "also add check member pandemic experience player process for eod too"
    if (id === 'pandemic' && d !== 5) task('eod', 'panprog', 'manager', '🧬', 'Check members’ Pandemic Experience progress', 'See who still has their level to do, and help them with a rally or a carry before reset.');
    if (id === 'pandemic' && d === 5) task('eod', 'panchk', 'manager', '🧬', 'Pandemic: last checks', 'Before it ends, check everyone has finished their level (🧬 on 📅 Events shows who has).');
    // Blue, 24 Dec: "add leader task on pandemic days, that eod the goddess checks all hell doctors from pandemic event have been summoned"
    if (id === 'pandemic') task('eod', 'panhd', 'manager', '🧬', 'Check every Hell Doctor has been summoned', 'Before reset, check all the Hell Doctors we’ve unlocked in Pandemic Experience have been summoned, so everyone gets the rewards.');
    if (id === 'thief') task('eod', 'thiefchk', 'manager', '💰', 'Check the Thief Hunt leaderboard', 'See where we are on the leaderboard before the day ends.');
  }
  // ---- Hunt Battle ----
  if (hunt) {
    R.mail.push('', 'HUNT BATTLE', `- Today at ${planHm(hunt.h)}. See notices for more`);
    notice('hunt', 'goddess', 'Hunt Battle', { t: '🎯 Hunt Battle', lead: `Today at ${planHm(hunt.h)} server time 🩵`, secs: [ // matches Blue's Hunt Battle guide picture (22 Dec: "make sure hunt battle text guide is accurate"); no stats
      ['How it works', ['5 minutes to get ready, then 5 waves of Blights, each one harder than the last', 'The more Blights we kill before each wave’s time runs out, the better the rewards']],
      ['What to do', ['Be on time so you’re ready before the first wave', 'Green circle = Blight. Attack 1 at a time so everyone gets rewards', 'March lines on a Blight mean someone’s already on it, so pick another', 'Gold circle = boss. Everyone can hit it together', 'Keep sending marches. It’s 15 seconds there and 15 seconds back, wherever your sanctuary is', 'If you can’t find one, tap the red button in the top left to find a Blight']]] }, { pic: 'the Hunt Battle guide picture' });
  }
  if (d === 1 && weekType(cfg, k) === 'thief') task('reset', 'huntsched', 'goddess', '🎯', `Schedule the Hunt Battle for Tuesday ${planHm((events(cfg, add(k, 1)).rows.find(r => r.n === 'Hunt Battle') || { h: 17 }).h)} server time`, `It shows up on Monday to be scheduled. Set it for Tuesday at ${planHm((events(cfg, add(k, 1)).rows.find(r => r.n === 'Hunt Battle') || { h: 17 }).h)} server time, like the calendar says: Event → Hunt Battle → pick the level → Select Difficulty → Summon Settings → Start Time → OK. Then add it in Events → ✏️ Change the schedule so the posts and alerts go out.`); // Blue, 28 Dec: "put in the leader tasks when to schedule the hunt battle for"
  // ---- Cheese Thief and Undead Siege ----
  if (undead) {
    R.dc.push(`🧟 Undead Siege: shield before you log off. Put your squads on your walls and tick it in Blue’s HQ. If you meet the Sanctuary level but still need reinforcements, ask in the app.`);
    R.mail.push('', 'UNDEAD SIEGE', '- Shield before you log off', '- Put your squads on your walls', '- If you meet the Sanctuary level but still need reinforcements, let us know');
    R.dcE.push('🧟 Undead Siege is done, thank you all! You can take your squads off your walls now 🩵');
    // Blue, 23 Dec: "say upload a screenshot"; and the Cheese Thief review ask goes in the same paragraph ("loop it into the eod mail with undead")
    R.mailE.push('', `Undead Siege is over, you can take your squads off your walls now! If you get a chance, rate ${cheese.length ? 'Cheese Thief 1 and Undead Siege' : 'the level'} in Blue’s HQ (Events tab) and tell us if you got through all 20 waves without reinforcements. If you garrisoned but burned before wave 20, add the wave you burned at and upload a screenshot of your battle report in Blue’s HQ x`);
  }
  else if (cheese.some(r => r.h < 17)) R.mailE.push('', 'If you did Cheese Thief 1 today, rate the level in Blue’s HQ (Events tab) when you get a chance so we pick the right one next time x');
  // Blue, 28 Dec: "make setting cheese thief and setting undead siege separate tasks. because right now undead is on cooldown" (its search has a 48-hour cooldown)
  if (!cheese.length) {
    task('reset', 'lvls', 'goddess', '🧀', 'Set the next Cheese Thief', 'Set it in game, then enter the level in Events → 🏆 Event levels.');
    task('reset', 'lvlu', 'goddess', '🧟', 'Set the next Undead Siege', 'Its search has a 48-hour cooldown. If the button says On CD, come back when the time under it runs out. Then enter the level, might needed and lowest Sanctuary level in Events → 🏆 Event levels.');
  }
  // ---- Crystal Cluster Valley and Royal City Scramble ----
  if (crystal.length) {
    R.mail.push('', 'CRYSTAL CLUSTER VALLEY', `- On today at ${planList(crystal.map(r => planHm(r.h)))}. See the guide on notices`);
    notice('crystal', 'guide', 'Crystal Cluster Valley', { t: '💎 Crystal Cluster Valley', lead: `It’s solo, so pick one slot: ${planList(crystal.map(r => planHm(r.h)))} server time 🩵`, secs: [['The plan', ['Don’t attack other players. You lose troops and it isn’t worth it', 'At the start, put your Sanctuary away from others, near a high-ish level cluster, and farm rats in peace', 'When the middle opens, keep sending your main squad there', 'Keep killing rats and keep a squad on a cluster', 'Purple instant clusters are the Lv 4 ones']]] }, { pic: 'the Crystal Cluster guide picture' });
    R.mailE.push('', `Crystal Cluster Valley has one more slot at ${planHm(crystal[crystal.length - 1].h)}, so jump in if you haven’t played yet`);
  }
  if (royal) {
    R.dc.push(`👑 Royal City Scramble: ${v('royal', '') ? `${v('royal', '')} is taking the Royal City.` : 'Leaders will confirm which alliance is taking the Royal City.'} It’s usually peaceful: on our server, only mud tile attacks are allowed while it’s on. Get points by sending your troops to a gathering tile in the mud.`, G('royal'));
    notice('royal', 'goddess', 'Royal City Scramble', { t: '👑 Royal City Scramble', lead: `${planHm(royal.h)} server time 🩵`, secs: [['Taking the Royal City', [v('royal', '✏️ which alliance')]], ['How to get points', ['It’s usually peaceful', 'Send your troops to a gathering tile in the mud to get points (your troops, not your base)']], ['On our server', ['Only mud tile attacks are allowed while the Royal City Scramble is on']]] }, { pic: 'the Royal City guide picture (if made)' });
  }
  // ---- polls (Blue: "if a poll is posted, briefly mention in mail and discord ... to ask ppl to vote within the timeframe") ----
  // Blue, 28 Dec: "can we put on the poll on tuesdays (48 hrs) about kvk attendance": KvK weeks, God of War, open Tuesday and Wednesday
  if (d === 2 && kw) {
    R.dc.push(`${KW}🗳️ The KvK attendance poll is up in game for 48 hours, so please vote before the end of Wednesday 🩵`); R.mail.push('', 'POLL', '- KvK attendance poll is up in game for 48 hours. Vote before the end of Wednesday');
    task('reset', 'kvkpoll', 'godofwar', '🗳️', 'Make the KvK attendance poll in game', 'Poll settings: Single choice, Public (not anonymous), open for 48 hours (Tuesday and Wednesday), so you know who’s in before Friday’s KvK strategy.', { need: ['kw'], copy: [
      { k: 'poll', l: 'In-game poll', text: 'KvK attendance\n\n' + ['I’m in', 'I can’t play, I’ll be shielded'].map(o => '○ ' + o).join('\n') }] });
  }
  // Blue, 29 Dec: "make the truce poll go up today. 24 hrs" (a Tuesday): the AD truce poll moved from Wednesday to Tuesday, follow-up and agreement to Wednesday
  if (d === 2) { R.dc.push('🗳️ An alliance duel truce poll goes up in game today, so please vote before reset tmrw ♡'); R.mail.push('', 'POLL', '- Alliance Duel truce poll goes up in game today. Vote within 24 hours'); } // Blue, 23 Dec: "specify that the truce poll is for AD"
  R.dc.push('{{polls}}'); R.mail.push('{{pollsm}}');

  // ================= END OF DAY (17:00) =================
  // Blue, 24 Dec: "canyon squads need to say update before the time, not reset" and "usually i do my eod mail after this time. so if its before, add it. if its after, dont":
  // {{pre19}} lines show only while it's still before 19:00 server time that day (planFill drops them after)
  R.mailE.unshift('We’re near the end of the day <3', '', '>> Reminders', ...(canyon && (d >= 3 || d === 0) ? ['{{pre19}}- Press Edit Troop in Canyon Conquest before the 19:00 battle'] : []), ...(d === 0 ? [] : ['- Hit Demon Blight all 10 times if you haven’t yet']), ...((typeof FALCON !== 'undefined' ? FALCON : [1, 3, 5]).includes(d) ? ['- Collect your Falcon Quests before reset'] : []), '- Send your caravans out if you haven’t already', '- Use up all your helps and plunders', '- Use up your arena attempts');
  if (d === 1 && kw) {
    post('blightchat', 17, 'chat', '👹 Demon Blight', ['Quick reminder to get your 10 Demon Blight hits in if you haven’t yet 🩵'], { need: ['kw'] });
  }
  // Blue, 27 Dec: "on sunday we actually know our kvk opponent so we can announce it now for next week" + "after saturday ends, it’s basically
  // the start of the new week", then "kvk opponent ... should say kvk opponent this week, from today": on Sundays 🗓️ This week edits the new week, the 17:00 post and mail name the opponent ({{nkvs}}: left out
  // until a leader fills it in) and the God of War posts the notice. Weeks marked No KvK get none of it.
  if (d === 0 && !X.nnokvk) {
    R.dcE.push(`🏰 This week’s KvK opponent: server {{nkvs}}${opt('nkvp', `. 🕊️ We’ve agreed to keep KvK peaceful, ${noHit}`)}`);
    R.mailE.push('', `This week’s KvK opponent: server {{nkvs}}${X.nkvp ? `. We’ve agreed to keep KvK peaceful, ${noHit}` : ''}`);
    notice('kvknext', 'godofwar', 'This week’s KvK opponent', { t: '🏰 This week’s KvK opponent', lead: `This week’s KvK opponent is:\n\n${X.ph || X.nkvs ? planTele(v('nkvs', '…')) : '✏️ Fill in this week’s KvK opponent in This week first'}${X.nkvp ? `\n\nWe’ve agreed to keep KvK peaceful, ${noHit}` : ''}`, secs: [kwPts(v('nkvs', '…'))], end: planEng('kvknext', k) }, { pic: 'the Kingdom War guide picture (once it’s made)' });
  }
  // Blue, 28 Dec: "before the end of the day, remind people to go collect" (Shadow Blight Sundays only; the server checks the week's pick)
  if (d === 0) post('sblcollect', 22, 'evt', '👹 Shadow Blight ends in 2 hours', ['Go collect your Shadow Blight rewards before reset 🩵'], { need: ['shadow'] });
  if (d === 0) { R.dcE.push('📅 Get ready for Monday’s AD (gathering), and don’t forget to claim your blight rewards 🩵'); R.mailE.push('', 'Tomorrow is Monday’s AD (gathering), so get ready for it and don’t forget to claim your blight rewards'); }

  // ---- Discord posts with times ----
  for (let i = dc0; i < R.dc.length; i++) if (!/^(\{\{\w+\}\})?(\{\{G:|• )/.test(R.dc[i])) R.dc[i] = '\n' + R.dc[i]; // a bullet or a guide tag stays with the line above
  // Blue, 31 Dec: "instead of posting daily mail to announcements" + "also might be good to have a seperate leader tasks chat for the daily leader tasks post":
  // the Daily Mail and End of Day posts go to ᴅᴀɪʟʏ・ᴍᴀɪʟ ('mail'; #announcements if it isn't set up), the job list to ʟᴇᴀᴅᴇʀ・ᴛᴀꜱᴋꜱ ('lead')
  post('reset', 0.05, 'mail', '# ‧˚ʚ Daily Mail ɞ˚‧｡', R.dc);
  const dcB = x => /^\{\{G:/.test(x) ? x : '• ' + x, e19 = R.dcE.filter(x => /press Edit Troop/.test(x)), eRs = R.dcE.filter(x => !/press Edit Troop/.test(x)); // the Canyon battle is at 19:00, before reset
  if (R.dcE.length) post('eod', 17, 'mail', '# ‧˚ʚ End of Day ɞ˚‧｡', [`📅 · ${planDd(k)}`, ...(e19.length ? ['\n**Before 19:00 server time**', ...e19.map(dcB)] : []), ...(eRs.length ? ['\n**Before reset**', ...eRs.map(dcB)] : [])]);
  const pick = pickH(cfg);
  post('coach', pick - 0.25, 'evt', '🐪 Caravan in 15 minutes', [`Hey ${v('coachtag', '…')}, the caravan gets picked in 15 minutes, so please hop online 🩵`], { need: ['coach'] });
  post('car', Math.max(18, pick + 0.25), 'evt', '🐪 The caravan is set up', ['Jump on whenever you’re ready 🩵']); // Blue's spec: "caravan is set up, jump on" (members join it, they don't send their own)
  // event alerts: 1 hour and 10 minutes before (Blue: Cheese, Crystal, Royal City, Hunt Battle; Elixir games are added by the server from the locked times)
  // Blue, 25 Dec: "@everyone for event announcements" + "i meant in prsm and den": these ping @everyone in both alliances
  // Blue, 2 Jan 2027: "make a separate channel for event announcements, have the announcements channel be for important stuff": event alerts, Elixir Scramble,
  // the caravan and the Shadow Blight reminder go to ᴇᴠᴇɴᴛ・ᴀɴɴᴏᴜɴᴄᴇᴍᴇɴᴛꜱ ('evt'; #announcements if it isn't set up); raid day, bubble checks, KvK and the AD update stay in #announcements
  for (const r of [...cheese, ...crystal, ...(royal ? [royal] : []), ...(hunt ? [hunt] : [])]) for (const m of [60, 10])
    out.posts.push({ id: `ev${m}-${r.n}-${r.h}`, at: r.h - m / 60, ch: 'evt', t: `${r.e} ${r.n} in ${m === 60 ? '1 hour' : '10 minutes'}`, b: [`Starts at ${planHm(r.h)} server time, ${m === 60 ? 'see you there' : 'time to jump on'} 🩵`, ...(m === 60 ? [G(/Cheese/.test(r.n) ? 'cheese' : /Crystal/.test(r.n) ? 'crystal' : /Royal/.test(r.n) ? 'royal' : 'hunt')] : [])], auto: true, ping: true, ev: { n: r.n, h: r.h, m } });
  // manual Alliance Duel status at 17:00 (the leader picks one)
  if (d >= 1 && d <= 6) {
    post('adst', 17, 'ann', '⚔️ AD UPDATE 🩵', ['\n**{{adst}}**', '{{adtip}}', `\n*${d === 6 ? 'No AD tomorrow, so get ready for Survival Battle: score it with things you’re not saving.' : `Tomorrow: ${AN.theme}${keep.length ? `. Hold your ${planList(keep)}` : ''}.`}*`], { auto: false, role: 'manager', ad: 1 });
    task('eod', 'adst', 'manager', '⚔️', 'AD check: post how we’re doing', 'Check the Alliance Duel score, pick how we’re doing, then post it to Discord and send the mail.', { ad: 1, dc: 'adst' });
  }

  // ---- the mails ----
  out.mail.reset = R.mail.filter(x => x != null);
  R.mailE.push('', 'See you at reset! ʕ•́ᴥ•̀ʔっ♡'); // Blue, 23 Dec: "add : See you at reset! ʕ•́ᴥ•̀ʔっ♡ to the bottom of the eod mails"
  out.mail.eod = R.mailE;
  // ---- leaders' jobs (Blue's weekday list) ----
  task('reset', 'mail', 'leader', '📮', 'Post the daily mail', 'Post it at reset. It’s ready below (split into parts of up to 1,000 characters).', { mail: 'reset' });
  // 'dccheck' (Check the Discord posts went out) taken off the job list: Blue, 1 Jan 2027: "also get rid of the check discord posts tasks"
  task('reset', 'tech', 'shapeshifter', '🏛️', 'Check alliance tech and update the app', 'Check what’s being researched and update Leaders → 🏛️ Tech.');
  task('eod', 'eodmail', 'manager', '🌇', 'Post the end-of-day mail', 'Post it at 17:00. It’s ready below.', { mail: 'eod' });
  task('eod', 'car', 'goddess', '🐪', 'Assign the caravan and update the app', 'Pick tomorrow’s coachman in 🐪 Caravan, for both alliances.');
  // Blue, 21 Dec: "sundays is where goddess does the weekly caravan roster. posting it and the pic to discord announcements and notices."
  if (d === 0) task('eod', 'carweek', 'goddess', '🐪', 'Post the weekly caravan roster', 'Make next week’s caravan roster in 🐪 Caravan, then post it with its picture to Discord #event announcements and to notices.', { post: 1, carpic: 1 });
  // Blue, 27 Dec: "add a post for sunday about alliance duel results": the duel week ends at Sunday's reset, so the Manager posts how
  // it went (win or lose) on Discord and in a mail. {{ado}} is the AD opponent from This week (Sunday belongs to the week before)
  if (d === 0) task('reset', 'adres', 'manager', '🏆', 'Post the Alliance Duel results', 'Check how this week’s Alliance Duel ended, then post the result and thank everyone on Discord and in a mail (separate from the daily mail).', { copy: [
    { k: 'dcwin', l: 'Discord if we won', text: '🏆 Alliance Duel results: we won this week{{?ado}} against server {{ado}}{{/}}!\nThank you all for every point you put in. Enjoy the rewards 🩵' },
    { k: 'dclose', l: 'Discord if we lost', text: '⚔️ Alliance Duel results: {{?ado}}server {{ado}}{{:}}our opponent{{/}} took it this week.\nThank you all for every point you put in. A new AD starts tomorrow 🩵' },
    { k: 'mwin', l: 'Mail if we won', text: 'ALLIANCE DUEL RESULTS\n- We won this week{{?ado}} against server {{ado}}{{/}}!\n- Thank you all for every point you put in. Enjoy the rewards' },
    { k: 'mlose', l: 'Mail if we lost', text: 'ALLIANCE DUEL RESULTS\n- {{?ado}}Server {{ado}}{{:}}Our opponent{{/}} took it this week\n- Thank you all for every point you put in. A new AD starts tomorrow' }] });
  if (d === 2) task('reset', 'truce', 'diplomat', '🕊️', 'Post the AD truce poll (24 hours)', 'Post the Alliance Duel truce poll in game (a truce with our AD opponent on raid day). Poll settings: Single choice, Public (not anonymous), open for 24 hours. We need 75% or more to agree before asking them.', { post: 1, copy: [
    { k: 'poll', l: 'In-game poll', text: 'Raid day truce with our Alliance Duel opponent{{?ado}} (server {{ado}}){{/}}\n\n' + ['Yes, a truce all day', 'Yes, but only for the duration of KvK', 'No, we want to burn them'].map(o => '○ ' + o).join('\n') }] });
  if (d === 3) task('reset', 'trucefu', 'diplomat', '🕊️', 'Follow up with the AD opponents', 'Follow up with our Alliance Duel opponents depending on the truce poll results.');
  if (d === 3) task('eod', 'truceok', 'diplomat', '🕊️', 'Post the truce agreement', 'If we went with a truce, tick 🕊️ Peaceful raid day agreed in 🗓️ This week so the posts and mails say it too, then post the agreement to Discord, mail and notices.', { post: 1, carry: 2 });
  // Blue, 24 Dec: "we need a post on thursdays from gow explaining how important kvk is, and then a poll about participation" (KvK weeks only),
  // then her wording: "if u can’t play u must shield. kvk is the event that starts at 12", "we want as many den team members in the top 100 as possible ...",
  // "should only be 2 options for the poll", "don’t say poll below, there is no poll below", and "fuck sorry kick is saturday at 12:00" (KvK is Saturday, not Friday)
// The poll moved to Tuesday for 48 hours (Blue, 28 Dec), so Thursday is the notice only
  if (d === 4 && kw) {
    const kvkWhy = ['KvK is the biggest event of the week for our server, and every player who shows up makes a real difference', `\nWe want as many ${al} members in the top 100 as possible. Even if you’re not the strongest, you’ll make a big impact garrisoning or rallying with others`, '\nAim to get as many points as you can during the event 🩷', '\nIf you can’t play, you must shield before it starts on Saturday', ...(X.kvp ? ['\n' + kvPeace] : [])];
    post('kvkwhy', 0.05, 'ann', '⚔ KvK starts Saturday at 12:00 server time 🩵', kvkWhy, { auto: false, role: 'godofwar', need: ['kw'] });
    task('reset', 'kvkwhy', 'godofwar', '⚔️', 'Post the KvK notice', 'Post the KvK notice below in game (and on Discord if you like).', { dc: 'kvkwhy', need: ['kw'], copy: [
      { k: 'n', l: 'In-game notice', text: ['⚔ KvK starts Saturday at 12:00 server time 🩵', '', ...kvkWhy.map(x => x.replace(/^\n/, '')).flatMap((x, n) => n ? ['', x] : [x])].join('\n') }] });
  }
  if (d === 5 && kw) task('eod', 'kvkstrat', 'godofwar', '🗺️', 'Share the KvK strategy', 'When it’s ready, share the KvK strategy through notices, mail and the KvK channel on Discord. God of War or Diplomat.', { post: 1, carry: 2, need: ['kw'] });
  if (d === 6 && kw) task('eod', 'kvkres', 'leader', '🏆', 'Announce the KvK result', 'Win or lose, post the result and thank everyone on Discord and in a mail (separate from the end-of-day mail).', { need: ['kw'], copy: [
    { k: 'dcwin', l: 'Discord if we won', text: '🏆 KvK result: we won{{?kvs}} against server {{kvs}}{{/}}!\nThank you all for every point, rally and plunder this week.' },
    { k: 'dclose', l: 'Discord if we lost', text: '⚔️ KvK result: {{?kvs}}server {{kvs}}{{:}}our opponent{{/}} took it this time.\nThank you all for every point, rally and plunder this week. We come back stronger.' },
    { k: 'mwin', l: 'Mail if we won', text: 'KVK RESULT\n- We won{{?kvs}} against server {{kvs}}{{/}}!\n- Thank you all for every point, rally and plunder this week' },
    { k: 'mlose', l: 'Mail if we lost', text: 'KVK RESULT\n- {{?kvs}}Server {{kvs}}{{:}}Our opponent{{/}} took it this time\n- Thank you all for every point, rally and plunder this week. We come back stronger' }] });
  if (d === 5 && ooc) task('eod', 'oocstrat', 'godofwar', '🗺️', 'Share the Origin of the Curse plan', 'When it’s ready, share the plan (which servers are fair game, when to move in) through notices, mail and Discord before Saturday’s first round at 00:10. God of War or Diplomat.', { post: 1, carry: 1, need: ['ooc'] });
  if (d === 6 && ooc) task('eod', 'oocres', 'leader', '🏆', 'Announce the Origin of the Curse results', 'Post our alliance rank and thank everyone on Discord and in a mail (separate from the end-of-day mail).', { need: ['ooc'], copy: [
    { k: 'dc', l: 'Discord', text: '🌋 Origin of the Curse: our alliance finished ✏️ rank … this week.\nThank you all for every potion, idol and bone you brought home.' },
    { k: 'm', l: 'Mail', text: 'ORIGIN OF THE CURSE\n- Our alliance finished ✏️ rank …\n- Thank you all for every potion, idol and bone you brought home' }] });
  if (!kw) out.tasks = out.tasks.filter(t => !(t.need || []).includes('kw'));
  if (!ooc) out.tasks = out.tasks.filter(t => !(t.need || []).includes('ooc'));
  if (k.slice(5) === '12-25') planXmas(out);
  out.posts.forEach(p => { p.b = p.b.map(planNoDot); });
  out.tasks.forEach(t => (t.copy || []).forEach(c => { c.text = /^m/.test(c.k) ? planMail(c.text) : c.k === 'poll' ? c.text : planNoDot(c.text); }));
  return out;
}
// the daily build: Discord posts and the leaders' task post, with placeholders the server fills in
function planPosts(srv, k) {
  const P = planDay(srv, k, { ph: 1 });
  const gl = l => l.split('\n').map(x => x.replace(/^(\{\{(?:kw|ooc)\}\})?\{\{G:(\w+)\}\}$/, (m, kw, key) => `${kw || ''}{{G:${key}:${PLAN_GK[key] || 'Guide'}:${planGApp(key, k)}}}`)
    .replace(/\{\{T:(\w+):([^:}]*)\}\}/g, (m, key, name) => `{{T:${key}:${name}:${planGApp(key, k)}}}`)).join('\n');
  return { posts: P.posts.filter(p => p.auto).map(p => ({ id: p.id, at: p.at, ch: p.ch, t: p.t, b: p.b.map(gl), ping: !!p.ping, need: p.need || [], ev: p.ev || null })),
    tasks: P.tasks.map(t => [t.slot, t.id, t.role, `${t.e} ${t.t}`, t.carry || 0, t.need || []]) };
}
// </plan>

// ================= in the app =================
const PL_SITE = () => location.origin + location.pathname.replace(/[^/]*$/, '');
const planMon = k => add(k, -((dow(k) + 6) % 7));
const weekDoc = (srv = SET.srv) => { const f = FS[srv], d = f && f.docs && f.docs.week; return { v: (d && d.v) || {}, rev: d ? d.rev : undefined }; };
const gLinks = (srv = SET.srv) => { const f = FS[srv], d = f && f.docs && f.docs.glinks; return { v: (d && d.v) || {}, rev: d ? d.rev : undefined }; };
const gThread = (app, srv = SET.srv) => { const f = FS[srv], d = f && f.docs && f.docs.gth; return app && d && d.v ? d.v[app] || '' : ''; };
const gLink = (key, srv = SET.srv, k = today()) => { const l = gLinks(srv).v[key], a = planGApp(key, k); return l || gThread(a, srv) || (a ? PL_SITE() + 'guides/' + a + '.webp' : ''); };
const planWeek = (srv, k) => ((weekDoc(srv).v.w || {})[planMon(k)]) || {};
// Blue, 27 Dec: "after saturday ends, it’s basically the start of the new week": on Sundays 🗓️ This week fills in the week that starts tomorrow
const planWkM = k => dow(k) === 0 ? add(k, 1) : planMon(k);
const eliTxt = a => a && a.length ? planList(a.map(s => s + ':00')) : '';
function undeadTxt(srv, k) {
  const x = (typeof EVD !== 'undefined' && EVD[srv] || {})['siege-' + k]; if (!x || !(x.lvl || x.might || x.sanc)) return '';
  const m = x.might || (typeof SIEGE_M !== 'undefined' && SIEGE_M[x.lvl]) || '';
  return ` (${[x.lvl ? 'Lv ' + x.lvl : '', m ? m + ' might' : '', x.sanc ? `Sanctuary Lv ${x.sanc}+` : ''].filter(Boolean).join(' · ')})`;
}
function planX(srv, k) {
  const W = planWeek(srv, k), N = planWeek(srv, add(planMon(k), 7)), car = ((LIVE[srv] || {}).al || {}).car || [], c = (car.find(x => x[0] === k) || [])[1] || '';
  return { coach: c, coachtag: c ? `${c}` : '', ado: W.ado || '', kvs: W.kvs || '', adp: !!(W.adp && W.ado), kvp: !!(W.kvp && W.kvs && !W.nokvk), nkvp: !!(N.kvp && N.kvs && !N.nokvk), royal: W.royal || '', kside: W.side === 'att' ? 'attacking' : W.side === 'def' ? 'defending' : '', nokvk: !!W.nokvk, eli: eliTxt(W.eli), elit: eliTxt(W.eli).split(' and ').filter(Boolean).map(t => `**${t}**`).join(' and '), undead: undeadTxt(srv, k), gl: gLinks(srv).v, nkvs: N.nokvk ? '' : N.kvs || '', nnokvk: !!N.nokvk, sbl: N.sblight && SBL[N.sblight] ? SBL[N.sblight][0] : '', sbltip: N.sblight && SBL[N.sblight] ? SBL[N.sblight][1] : '' };
}
// the Sunday blight event leaders picked for that Sunday ('' = not picked); the Events tab and Today use it
const sunBl = (srv, k) => { try { const s = planWeek(srv, add(planMon(k), 7)).sblight; return s && SBL[s] ? SBL[s][0] : ''; } catch (e) { return ''; } };
// the week whose Sunday blight the This week card edits: tomorrow's on Saturday, today's on Sunday (kept on the week that Sunday starts)
const planSbK = k => dow(k) === 0 ? add(k, 1) : dow(k) === 6 ? add(k, 2) : '';
const planPolls = (srv, k) => (weekDoc(srv).v.polls || []).filter(p => p && p.t && (!p.until || p.until >= at(k, 0).toISOString()) && (!p.from || p.from <= at(k, 24).toISOString()));
// fill the {{...}} bits the planner leaves for live data (the server does the same when it posts)
// Blue, 22 Dec: "the links are too long. can't u tag the guides like #": same as the server's gLine (a Discord channel or forum-post link becomes a #tag)
const planGTag = (name, u) => { const m = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/\d+\/(\d+)\/?$/.exec(u); return m ? `<#${m[1]}>` : `[${name}](<${u}>)`; };
const planGLine = planGTag; // Blue's template (23 Dec): the #tag on its own, no 📘
function planFill(text, srv, k, extra) {
  const X = Object.assign(planX(srv, k), extra || {}), pl = planPolls(srv, k), seen = new Set();
  const untilTxt = p => p.until ? ` (vote by ${fd(sDayOf(p.until))} ${hm(srvH(p.until))})` : '';
  return String(text).split('\n').map(l => {
    if (l.startsWith('{{pre19}}')) { if (Date.now() >= at(k, 19).getTime()) return null; l = l.slice(9); } // only before that day's 19:00 server time
    if (l.includes('{{royal}} is taking') && !X.royal) l = l.replace(/\{\{royal\}\} is taking the Royal City\.?/, 'Leaders will confirm which alliance is taking the Royal City'); // not picked yet
    l = l.replace(/\{\{\?(\w+)\}\}([\s\S]*?)(?:\{\{:\}\}([\s\S]*?))?\{\{\/\}\}/g, (m, n, a, b) => X[n] ? a : b || ''); // an opponent etc. only once it's filled in
    if (l === '{{polls}}') return pl.map(p => `🗳️ Poll: ${p.t}${untilTxt(p)}`).join('\n') || null;
    if (l === '{{pollsm}}') return pl.length ? ['', 'POLLS', ...pl.map(p => `- ${p.t}${untilTxt(p)}`)].join('\n') : null;
    const g = /^\{\{G:(\w+)\}\}$/.exec(l); if (g) { const u = gLink(g[1], srv, k); if (!u || seen.has(g[1])) return null; seen.add(g[1]); return planGLine(PLAN_GK[g[1]] || 'Guide', u); }
    l = l.replace(/\{\{T:(\w+):([^:}]*)\}\}/g, (m, key, name) => { const u = gLink(key, srv, k); if (!u) return name; seen.add(key); return planGTag(name, u); });
    if (/\{\{(adst|adtip|kside|nkvs)\}\}/.test(l) && [...l.matchAll(/\{\{(adst|adtip|kside|nkvs)\}\}/g)].some(m => !X[m[1]])) return null;
    return l.replace(/\{\{(\w+)\}\}/g, (m, n) => X[n] != null && X[n] !== '' ? X[n] : n === 'undead' || n === 'adst' ? '' : '…');
  }).filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim().replace(/§S(\d+)§|§S([^§\n]*)§/g, (m, n, o) => n ? `<link=500&500&${n}>S${n}</link>` : 'S' + o);
}
const sDayOf = iso => new Date(Date.parse(iso) - 2 * 3600e3).toISOString().slice(0, 10);
const srvH = iso => { const d = new Date(Date.parse(iso) - 2 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60; };
const planDcText = (p, srv, k, extra) => planFill(`${p.t}\n${p.b.join('\n')}`, srv, k, extra);
// who does a job today: the role's holders, Blue for 'leader'; Blue can move a job to another role (roles doc taskRole)
const PL_ROLE = { leader: 'Leader', goddess: 'Goddess', godofwar: 'God of War', shapeshifter: 'Shapeshifter', manager: 'Manager', progresstracker: 'Progress Tracker', diplomat: 'Diplomat', guide: 'Guide', recruiter: 'Recruiter', any: 'Every leader' };
const rolesRaw = (srv = SET.srv) => { const f = FS[srv], d = f && f.docs && f.docs.roles; return (d && d.v) || {}; };
const awayOn = (srv, u, k) => { const f = FS[srv], d = f && f.docs && f.docs.away; return (((d && d.v) || {}).rows || []).some(r => r.u === u && r.from <= k && r.to >= k); };
function taskWho(t, srv, k) {
  const R = rolesDoc(srv), role = (rolesRaw(srv).taskRole || {})[t.id] || t.role, nm = u => u === 'blue' ? 'Blue' : (R.names[u] || u);
  const own = role === 'leader' ? ['blue'] : role === 'any' ? [] : (R.who[role] || []);
  const here = own.filter(u => !awayOn(srv, u, k));
  if (own.length && !here.length) { const cov = (R.who.shapeshifter || []).find(u => !awayOn(srv, u, k)) || 'blue'; return { role, users: [cov], names: [nm(cov)], note: `Passed on to ${nm(cov)} due to leave` }; }
  return { role, users: here, names: here.map(nm), note: own.length ? '' : role === 'any' ? '' : 'No one holds this role yet, so anyone can take it' };
}
// the day's jobs, plus ones carried over (truce agreement, KvK strategy) that weren't ticked off yet
function planTasks(srv, k) {
  const rows = (F() || {}).duty || [], done = (day, id) => rows.some(r => (r.day || today()) === day && r.task === id && r.state === 'done');
  const P = planDay(srv, k, planX(srv, k)), out = P.tasks.map(t => ({ ...t, day: k }));
  for (const j of [1, 2]) { const k2 = add(k, -j); for (const t of planDay(srv, k2, planX(srv, k2)).tasks) if ((t.carry || 0) >= j && !done(k2, t.id)) out.push({ ...t, day: k2, carried: true }); }
  out.push(...pollJobs().map(t => ({ ...t, slot: 'reset', role: 'any', day: k, copy: [] })));
  return { P, tasks: out.sort((a, b) => (a.slot === b.slot ? 0 : a.slot === 'reset' ? -1 : 1)) };
}
let plByK = ''; // Blue, 24 Dec: "gimme the option to say another leader finished a task, or that the leader allocated did"
let plOpen = '', plMsg = '', plPrev = '', plAd = {}, plWk = false, plGl = false, plBusy = false, plWho = '', plWkOk = false;
const PCOPY = [];
const pcopy = (text, label) => { PCOPY.push(text); return `<button class="chip gbtn" data-plcopy="${PCOPY.length - 1}">${copied === 'pl' + (PCOPY.length - 1) ? '✓ Copied' : '📋 ' + esc(label || 'Copy')}</button>`; };
// Blue, 28 Dec: "let me copy each bit separately. same w all polls": the game takes a poll one box at a time, so the question and each option get their own Copy
const pPoll = (text, label) => { const [q, ...rest] = String(text).split(/\n\s*\n/), opts = rest.join('\n').split('\n').map(s => s.replace(/^○\s*/, '').trim()).filter(Boolean), Q = q.trim();
  return `<div class="plbox plpoll"><div class="plbh"><b class="small">${esc(label)}</b><span class="small muted">One Copy per box</span></div><div class="plpr"><div class="plpt"><span class="small muted">Question</span>${esc(Q)}</div>${pcopy(Q, 'Copy')}</div>${opts.map((o, i) => `<div class="plpr"><div class="plpt"><span class="small muted">Option ${i + 1}</span>${esc(o)}</div>${pcopy(o, 'Copy')}</div>`).join('')}</div>`; };
const pBox = (text, label) => `<div class="plbox"><div class="plbh"><b class="small">${esc(label)}</b>${pcopy(text, 'Copy')}</div><pre class="plpre">${esc(text)}</pre></div>`;
const slotAt = (k, slot) => at(k, slot === 'reset' ? 0 : 17).getTime();
function planTaskRow(t, srv, k, ro) {
  const rows = ((F() || {}).duty || []).filter(r => (r.day || today()) === t.day && r.task === t.id), me = S.u, W = taskWho(t, srv, k), o = plOpen === t.day + t.id;
  const done = rows.find(r => r.state === 'done'), on = rows.filter(r => r.state === 'mine'), mineOn = rows.some(r => r.username === me && r.state === 'mine'), mineAny = rows.some(r => r.username === me);
  const st = done ? `✅ Done by ${esc(rows.filter(r => r.state === 'done').map(r => (r.who || r.username) + (r.set_by && r.set_by !== r.username ? ` (ticked by ${r.byn || r.set_by})` : '')).join(', '))}` : on.length ? on.map(r => `🙋 ${esc(r.who || r.username)} is on it`).join(' · ') : '';
  const P = planDay(srv, t.day, planX(srv, t.day));
  let body = '';
  if (o) {
    const bits = [`<p class="small" style="margin:0 0 8px">${esc(t.more)}</p>`];
    if (W.note) bits.push(`<p class="small pw">🏖️ ${esc(W.note)}</p>`);
    if (t.carried) bits.push(`<p class="small muted">Carried over from ${fd(t.day)} because it isn’t ticked off yet.</p>`);
    if (t.mail) { const parts = mailParts(planFill(P.mail[t.mail].join('\n'), srv, t.day).split('\n')); parts.forEach((x, i) => bits.push(pBox(x, `Mail${parts.length > 1 ? ` part ${i + 1} of ${parts.length}` : ''}`))); }
    for (const c of t.copy || []) { const x = planFill(c.text, srv, t.day); bits.push(c.k === 'poll' ? pPoll(x, c.l) : pBox(/^m/.test(c.k || '') ? planWrap(x) : x, c.l)); } // mail kinds (m, mwin, mlose) get mail line breaks
    if (t.ad) bits.push(`<div class="chips">${Object.keys(PLAN_AD).map(x => `<button class="chip gbtn${plAd[t.day] === x ? ' on' : ''}" data-plad="${t.day}|${x}">${PLAN_ADL[x]}</button>`).join('')}</div>`);
    if (t.dc) {
      const p = P.posts.find(x => x.id === t.dc);
      if (p && (!t.ad || plAd[t.day])) {
        const ex = t.ad ? { adst: PLAN_AD[plAd[t.day]], adtip: planAdTip(plAd[t.day], dow(t.day)) } : {}, txt = planDcText(p, srv, t.day, ex);
        bits.push(pBox(txt, `Discord (#${planCh(p.ch)})`));
        if (t.ad) { const m = mailParts(['AD UPDATE', ...planFill(p.b.join('\n'), srv, t.day, ex).split('\n').filter(x => x.trim()).map(x => '- ' + x.replace(/\*/g, '').replace(/\.$/, ''))]); m.forEach(x => bits.push(pBox(x, 'Mail'))); }
        if (!ro) bits.push(`<div class="chips"><button class="chip gbtn" data-pldc="${t.day}|${t.dc}">📤 Post to Discord</button><button class="chip gbtn" data-pldc="${t.day}|${t.dc}|1">📤 Post with @everyone (urgent)</button></div>`);
      }
    }
    // Blue, 22 Dec: "i want the weekly caravan schedule pic back": straight to 🐪 Caravan's Week picture
    if (t.carpic) bits.push('<div class="chips"><button class="chip gbtn" data-plcarpic="1">🐪 Open the weekly caravan picture</button></div><p class="small muted">Making next week’s roster? Open ✏️ Leader tools there and pick next week first, then the picture shows that week.</p>');
    if (t.eli) { const W2 = planWeek(srv, t.day); bits.push(`<p class="small">${W2.eli && W2.eli.length ? `🔒 Locked times: <b>${esc(eliTxt(W2.eli))}</b>` : 'No times locked yet. Lock them in 🧪 Elixir → ✨ Team builder, or set them in 🗓️ This week below.'}</p>`); }
    if (t.dccheck) {
      const sent = new Set((F() || {}).dcsent || []), n = Date.now();
      bits.push(`<ul class="plain small">${P.posts.filter(p => p.auto).sort((a, b) => a.at - b.at).map(p => { const key = `dc-${srv}-${t.day}-${p.id}`, due = at(t.day, p.at).getTime() <= n; return `<li>${sent.has(key) ? '✅' : due ? '⚠️' : '⏳'} ${hm(p.at)} ${esc(p.t)}${!sent.has(key) && due ? ' <span class="muted">(not sent: is Discord posting on?)</span>' : ''}</li>`; }).join('') || '<li class="muted">No automatic posts today.</li>'}</ul>`);
    }
    if (!ro) {
      const later = slotAt(t.day, t.slot) > Date.now();
      // done by the leader it was given to, or by another leader (they get the credit; the row keeps who ticked it)
      const R2 = rolesDoc(srv), nm2 = u => u === 'blue' ? 'Blue' : (R2.names[u] || u), alloc = W.users.filter(u => u !== me);
      const others = [...new Set(['blue', ...Object.values(R2.who).flat()])].filter(u => u && u !== me && !alloc.includes(u)).sort((a, b) => nm2(a).localeCompare(nm2(b)));
      const byRow = rows.find(r => r.state === 'done' && r.set_by && r.username !== me && (r.set_by === me || S.role === 'king'));
      const undo = mineAny ? `<button class="chip gbtn" data-plset="${t.day}|${t.id}|">↩︎ Not done yet</button>` : byRow ? `<button class="chip gbtn" data-plset="${t.day}|${t.id}||${esc(byRow.username)}">↩︎ Not done yet</button>` : '';
      const doneBy = alloc.map(u => `<button class="chip gbtn" data-plset="${t.day}|${t.id}|done|${esc(u)}">✓ ${esc(nm2(u))} did it</button>`).join('') + (others.length ? `<button class="chip gbtn${plByK === t.day + t.id ? ' on' : ''}" data-plby="${t.day}${t.id}">👥 Another leader did it</button>` : '');
      bits.push(`<div class="chips">${done ? undo : `${mineOn ? `<button class="chip gbtn" data-plset="${t.day}|${t.id}|">Not me after all</button>` : `<button class="chip gbtn" data-plset="${t.day}|${t.id}|mine">🙋 I’ll do it</button>`}<button class="chip gbtn on" data-plset="${t.day}|${t.id}|done">✓ Done</button>${doneBy}`}${later && !done ? `<button class="chip gbtn" data-plrem="${t.day}|${t.slot}|${esc(t.t)}">⏱️ Timer for ${t.slot === 'reset' ? 'reset' : '17:00'}</button>` : ''}</div>`);
      if (!done && plByK === t.day + t.id && others.length) bits.push(`<div class="chips"><span class="small muted">Who finished it:</span> ${others.map(u => `<button class="chip gbtn" data-plset="${t.day}|${t.id}|done|${esc(u)}">✓ ${esc(nm2(u))}</button>`).join('')}</div>`);
      if (S.role === 'king') bits.push(`<div class="plrole small"><span class="muted">Whose job:</span> ${Object.keys(PL_ROLE).filter(r => r !== 'any').map(r => `<button class="chip gbtn${W.role === r ? ' on' : ''}" data-plrole="${t.id}|${r}">${esc(PL_ROLE[r])}</button>`).join('')}</div>`);
    }
    body = `<div class="djb">${bits.join('')}</div>`;
  }
  const who = t.role === 'any' ? 'Every leader who can see it' : `${esc(PL_ROLE[W.role] || W.role)}${W.names.length ? ': ' + W.names.map(esc).join(', ') : ''}`;
  return `<div class="dj${done ? ' done' : ''}${W.users.includes(me) ? ' mine' : ''}"><button class="djh" data-plopen="${t.day}${t.id}" aria-expanded="${o}"><span class="dje">${done ? '✅' : t.e}</span><span class="djt"><b>${esc(t.t)}${t.carried ? ' <span class="tag">carried over</span>' : ''}</b><span class="small muted">${who}${W.note ? ' · 🏖️ on leave cover' : ''}</span>${st ? `<span class="small djs">${st}</span>` : ''}</span><span class="djc">${o ? '▴' : '▾'}</span></button>${body}</div>`;
}
function planBoard(k, ro) {
  const srv = SET.srv, { P, tasks } = planTasks(srv, k), done = t => ((F() || {}).duty || []).some(r => (r.day || today()) === t.day && r.task === t.id && r.state === 'done');
  const sec = (slot, h) => { const l = tasks.filter(t => t.slot === slot); return l.length ? `<h3 class="plh">${h}</h3><div class="djl">${l.map(t => planTaskRow(t, srv, k, ro)).join('')}</div>` : ''; };
  const n = tasks.filter(done).length;
  return { P, n, total: tasks.length, html: sec('reset', '🌅 At reset (00:00)') + sec('eod', '🌇 End of day (17:00)') };
}
const planCh = c => ({ ann: 'announcements', evt: 'event announcements', mail: 'daily mail', chat: 'alliance chat', lead: 'leader tasks' })[c] || 'announcements';
function planPreview(k) {
  const srv = SET.srv, B = planBoard(k, true), P = B.P;
  const posts = P.posts.slice().sort((a, b) => a.at - b.at).map(p => `<details class="role"><summary><b>${hm(p.at)}</b> <span class="plt">${esc(p.t.replace(/^#+\s*/, ''))}</span> <span class="rn">${p.auto ? '🤖 automatic' : '✋ a leader posts it'} · #${planCh(p.ch)}${p.ping ? ' · @everyone' : ''}</span></summary><pre class="plpre">${esc(planDcText(p, srv, k, p.ad ? { adst: '(the leader picks: winning / push / gap too big)' } : {}))}</pre></details>`).join('');
  const mails = ['reset', 'eod'].map(s => { const parts = mailParts(planFill(P.mail[s].join('\n'), srv, k).split('\n')); return `<details class="role"><summary><b>${s === 'reset' ? '00:00 daily mail' : '17:00 end-of-day mail'}</b> <span class="rn">${parts.length} part${parts.length > 1 ? 's' : ''}</span></summary>${parts.map(x => `<pre class="plpre">${esc(x)}</pre>`).join('')}</details>`; }).join('');
  const nots = P.notices.map(x => `<details class="role"><summary><b>📌 ${esc(x.t)}</b> <span class="rn">${esc(PL_ROLE[x.role] || x.role)}${x.pic ? ' · with ' + esc(x.pic) : ''}</span></summary><pre class="plpre">${esc(planFill(x.text, srv, k))}</pre></details>`).join('');
  return `<section class="card"><div class="plnav"><button class="chip gbtn" data-plprev="${add(k, -1)}" aria-label="Day before">‹</button><b>👀 ${fd(k)}</b><button class="chip gbtn" data-plprev="${add(k, 1)}" aria-label="Day after">›</button><button class="chip gbtn" data-plprev="">✕ Close</button></div>
<p class="note">Everything planned for this day in ${esc(SRV[srv].al)}, so you can get ready. Discord posts marked 🤖 go out by themselves${planOn() ? '' : ' once you turn on the new schedule posts (Leaders → 🤖 Discord automation)'}.</p>
<h3 class="plh">💬 Discord</h3>${posts || '<p class="muted small">Nothing.</p>'}<h3 class="plh">📮 Mail</h3>${mails}<h3 class="plh">📌 Notices</h3>${nots || '<p class="muted small">None today.</p>'}<h3 class="plh">✅ Leaders’ jobs</h3>${B.html}</section>`;
}
const planOn = () => !!(F() || {}).dcplan;
function weekCard() {
  const srv = SET.srv, k = today(), m = planWkM(k), W = planWeek(srv, m), wd = weekDoc(srv), pl = (wd.v.polls || []).filter(p => !p.until || p.until > new Date().toISOString());
  if (!plWk) return '';
  const sbK = planSbK(k), SB = sbK ? planWeek(srv, sbK).sblight || '' : '';
  return `<section class="card wkb" id="wkb"><h2>🗓️ This week <small>from ${fd(m)} · fills in the posts and mails</small></h2>
<div class="evf plf"><label>AD opponent server<input id="plw-ado" inputmode="numeric" maxlength="5" value="${esc(W.ado || '')}" placeholder="e.g. 404"></label>
<label class="plck"><input type="checkbox" id="plw-adp"${W.adp ? ' checked' : ''}> 🕊️ Peaceful raid day agreed</label><label>Kingdom War opponent server<input id="plw-kvs" inputmode="numeric" maxlength="5" value="${esc(W.kvs || '')}" placeholder="e.g. 398"></label>
<label class="plck"><input type="checkbox" id="plw-kvp"${W.kvp ? ' checked' : ''}> 🕊️ Peaceful KvK agreed</label>
<label class="plck"><input type="checkbox" id="plw-nokvk"${W.nokvk ? ' checked' : ''}> No KvK this week (Origin of the Curse instead)</label><label>Saturday’s KvK: we’re<select id="plw-side"><option value="">not known yet</option><option value="att"${W.side === 'att' ? ' selected' : ''}>attacking</option><option value="def"${W.side === 'def' ? ' selected' : ''}>defending</option></select></label><label>Alliance taking the Royal City (Friday)<input id="plw-royal" maxlength="40" value="${esc(W.royal || '')}"></label>
${sbK ? `<label>${dow(k) === 0 ? 'Today’s' : 'Tomorrow’s'} blight event (Sunday)<select id="plw-sbl"><option value="">not known yet</option>${['wander', 'shadow'].map(x => `<option value="${x}"${SB === x ? ' selected' : ''}>${SBL[x][0]}</option>`).join('')}</select></label>` : ''}
<div><span class="small muted">Elixir times (Friday)</span><div class="chips">${['09', '18', '23'].map(s => `<button class="chip gbtn${(W.eli || []).includes(s) ? ' on' : ''}" data-plweli="${s}">${s}:00</button>`).join('')}</div></div></div>
<h3 class="plh">🗳️ Polls to mention in mail and Discord</h3>${pl.length ? `<ul class="plain small">${pl.map(p => `<li>${esc(p.t)}${p.until ? ` · until ${fd(sDayOf(p.until))} ${hm(srvH(p.until))}` : ''} <button class="chip gbtn" data-plpdel="${esc(p.id)}">✕</button></li>`).join('')}</ul>` : '<p class="small muted">None right now.</p>'}
<div class="evf plf"><input id="plp-t" maxlength="80" placeholder="What the poll is about"><label>Open for<select id="plp-h"><option value="24">24 hours</option><option value="48">48 hours</option><option value="72">3 days</option></select></label><button class="chip gbtn" data-plpadd>＋ Add poll</button></div>
${plMsg ? `<p class="small err">${esc(plMsg)}</p>` : ''}<div class="chips" style="margin-top:8px"><button class="btn sm" data-plwsave>Save</button><button class="btn alt sm" data-plwk>Close</button></div></section>`;
}
// 🗓️ This week sits at the top of the Leaders tab (Blue, 22 Dec: "it’s super important that we update that on mondays so our notices are correct").
// It is loud while something the posts need is missing: the AD opponent and KvK (Mon–Sat), Elixir times (Wed–Fri), attacking or defending (Sat: it’s only known from the Saturday reset; Blue, 1 Jan).
function weekNeeds(srv = SET.srv, k = today()) {
  const W = planWeek(srv, k), d = dow(k), miss = [];
  if (d === 0) { const N = planWeek(srv, add(k, 1)); if (!N.nokvk && !N.kvs) miss.push('KvK opponent (or tick No KvK)'); return miss; } // Blue, 27 Dec: known on Sunday
  if (!W.ado) miss.push('AD opponent');
  if (!W.nokvk && !W.kvs) miss.push('KvK opponent (or tick No KvK)');
  if (d >= 3 && d <= 5 && !(W.eli && W.eli.length)) miss.push('Elixir times');
  if (d === 6 && !W.nokvk && !W.side) miss.push('KvK: attacking or defending');
  return miss;
}
function weekBanner() {
  if (!ONLINE) return '';
  if (plWk) return weekCard();
  const srv = SET.srv, k = today(), W = planWeek(srv, planWkM(k)), miss = weekNeeds(srv, k), wn = 'This week';
  const sbK = planSbK(k), sb = sbK ? planWeek(srv, sbK).sblight : '';
  const have = [sb && SBL[sb] ? `👻 ${dow(k) === 0 ? 'Today' : 'Tomorrow'}: ${SBL[sb][0]}` : '', W.ado ? `⚔️ AD vs S${esc(W.ado)}${W.adp ? ', 🕊️ peaceful' : ''}` : '', W.nokvk ? '🌀 Origin of the Curse (no KvK)' : W.kvs ? `🎖️ KvK vs S${esc(W.kvs)}${W.side === 'att' ? ', attacking' : W.side === 'def' ? ', defending' : ''}${W.kvp ? ', 🕊️ peaceful' : ''}` : '', W.eli && W.eli.length ? `🧪 Elixir ${W.eli.map(s => s + ':00').join(' and ')}` : '', W.royal ? `👑 Royal City: ${esc(W.royal)}` : ''].filter(Boolean);
  if (miss.length) return `<section class="card wkb warn" id="wkb"><h2>🗓️ Fill in ${wn}${dow(k) === 1 ? ' <small>it’s Monday</small>' : ''}</h2><p class="small" style="margin:4px 0">The notices, mails and Discord posts use it, so they’re wrong until it’s done. Still missing: <b>${miss.map(esc).join(', ')}</b>.</p>${have.length ? `<p class="small" style="margin:4px 0">${have.join(' · ')}</p>` : ''}<button class="btn wide" data-plwk>🗓️ Fill in ${wn}</button></section>`;
  return `<section class="card wkb" id="wkb"><div class="wkrow"><div><b>🗓️ ${wn}</b> ${have.length ? `<span class="small ok">✓ ${plWkOk ? 'Saved, the posts use it now' : 'All set'}</span>` : ''}<p class="small" style="margin:2px 0 0">${have.join(' · ') || 'Fill it in on Monday for the new week.'}</p></div><button class="btn alt sm" data-plwk>Edit</button></div></section>`;
}
function glCard() {
  if (!plGl) return `<button class="btn alt sm" data-plgl style="margin-top:8px">📘 Guide links for Discord</button>`;
  const L = gLinks().v, k = today(), miss = Object.keys(PLAN_GK).filter(x => !L[x] && !planGApp(x, k));
  return `<section class="card"><h2>📘 Guide links <small>${esc(SRV[SET.srv].al)} Discord</small></h2><p class="note">Paste the Discord link to each guide (in Discord: ⋯ on the message → Copy Message Link). Posts link it wherever it fits. Left empty, posts link the Blue’s Clues guide in your guides forum.</p>
<div class="evf plf">${Object.entries(PLAN_GK).map(([x, n]) => `<label>${esc(n)}${!L[x] && planGApp(x, k) ? ` <span class="muted">(${gThread(planGApp(x, k)) ? 'guides forum post' : 'app picture'} for now)</span>` : ''}<input id="plg-${x}" inputmode="url" maxlength="200" value="${esc(L[x] || '')}" placeholder="https://discord.com/channels/…"></label>`).join('')}</div>
${miss.length ? `<p class="small"><b>📝 Guides to make:</b> ${miss.map(x => esc(PLAN_GK[x])).join(', ')}</p>` : ''}<div class="chips"><button class="btn sm" data-plgsave>Save</button><button class="btn alt sm" data-plgl>Close</button></div></section>`;
}
// the new duty board (replaces p3's): Blue's job list by time, who's on it, copy-ready posts, time-off cover, carry-overs
dutyView = function () {
  if (plPrev) return planPreview(plPrev) + (plMsg ? `<p class="err">${esc(plMsg)}</p>` : '');
  const k = today(), B = planBoard(k, false), king = S.role === 'king';
  const tom = add(k, 1), au = planOn() ? [] : autoOn().map(t => AUL[t]).filter(Boolean);
  return (au.length ? `<section class="card dcn"><p class="small" style="margin:0">🤖 <b>Posting by itself in ${alOf(SET.srv)}’s Discord:</b> ${au.join(', ')}. No need to post these by hand.</p></section>` : '') + `<section class="card"><h2>✅ Today’s jobs <small>${esc(SRV[SET.srv].al)} · ${B.n} of ${B.total} done</small></h2><div class="dbar"><span style="width:${B.total ? Math.round(B.n / B.total * 100) : 0}%"></span></div>
<p class="note">The ready-made posts are only there to make it easier. Use your own words whenever you like 🩵</p><div class="chips" style="margin:8px 0"><button class="chip gbtn" data-plprev="${tom}">👀 Preview the next reset</button></div>${B.html}
<p class="note">Tap a job for its ready-to-copy mail, notice or Discord post. Anyone can pick up a job. When someone is on leave, their jobs pass to the Shapeshifter (or Blue).</p>${plMsg ? `<p class="err">${esc(plMsg)}</p>` : ''}${dMsg ? `<p class="err">${esc(dMsg)}</p>` : ''}
<details class="role"><summary><b>🤖 Already automatic</b> <span class="rn">nothing to do</span></summary><ul class="plain small"><li>Members get an app ping 10 minutes before each event, plus their caravan, Cheese Thief and Elixir turns</li><li>${planOn() ? 'Discord: the Daily Mail and End of Day posts in daily mail, 17:00 reminders, coachman tag, caravan set-up, event alerts 1 hour and 10 minutes before (with @everyone), and this job list in leader tasks' : 'Discord posts from your schedule, once Blue turns them on (until then the older Discord reminders keep going)'}</li></ul></details>
<details class="role"><summary><b>🔁 Every day, as needed</b> <span class="rn">no tick needed</span></summary><ul class="plain small"><li>🤝 Recruiter: welcome new members, accept applications, share the Discord and their app login</li><li>📈 Progress Tracker: watch rallies and kindly help anyone stuck</li><li>🕊️ Diplomat: follow up plunders or attacks, keep up with server news</li><li>📚 Guide: answer questions, repost guides, clear old notices</li></ul></details>
${glCard()}${king ? ` <button class="btn alt sm" data-dhist style="margin-top:8px">📜 History (only you see this)</button>` : ''}</section>${king && dHist ? dutyHist() : ''}`;
};
async function planPut(k, v, rev) { const r = await api('put', { srv: SET.srv, k, v, rev }); const f = F(); f.docs = f.docs || {}; f.docs[k] = { v, rev: r.rev }; }
function onClick10(b) {
  const d = b.dataset, f = F();
  if (d.plopen) { plOpen = plOpen === d.plopen ? '' : d.plopen; render(); return true; }
  if ('plprev' in d) { plPrev = d.plprev; plOpen = ''; render(); pageTo(0); return true; }
  if (d.plcopy) { copyText(PCOPY[+d.plcopy] || '', 'pl' + d.plcopy); return true; }
  if (d.plad) { const [k, x] = d.plad.split('|'); plAd[k] = x; render(); return true; }
  if (d.plcarpic) { lsub = 'caravan'; render(); let n = 0; const go = () => { const w = document.querySelector('#ltool [data-act="pick"][data-v="week"]'); if (!w) { if (++n < 40) setTimeout(go, 150); return; } w.click(); setTimeout(() => { const c = document.querySelector('#ltool .card.pic'); if (c) c.scrollIntoView({ block: 'start' }); }, 350); }; go(); return true; }
  if (d.plby) { plByK = plByK === d.plby ? '' : d.plby; render(); return true; }
  if (d.plset) { const [day, task, state, by] = d.plset.split('|'); plMsg = ''; if (state === 'done') plByK = ''; act(async () => { const r = await api('dutyset', { srv: SET.srv, day, task, state, ...(by ? { by } : {}) }); if (f) f.duty = r.duty; }, m => { plMsg = m; }); return true; }
  // Blue, 24 Dec: "have the option to create a timer also wherever you can request a ping": the job's reminder is a ⏱️ My timers timer (shows straight away, pings when due)
  if (d.plrem) { const [k, slot, t] = d.plrem.split('|'), end = slotAt(k, slot); if (end > now() + 3e4) tmAdd('other', t, end, tmOnline() ? end : null).then(ok => { plMsg = ok ? '⏱️ Added to My timers on 🏠 Today.' : TM.msg; render(); }); return true; }
  if (d.plrole) { const [id, role] = d.plrole.split('|'), R = rolesDoc(), v = { ...rolesRaw() }; v.taskRole = { ...(v.taskRole || {}), [id]: role }; act(async () => { await planPut('roles', v, R.rev); }, m => { plMsg = m; }); return true; }
  if (d.pldc) {
    const [k, id, ping] = d.pldc.split('|'), p = planDay(SET.srv, k, planX(SET.srv, k)).posts.find(x => x.id === id); if (!p) return true;
    const text = planDcText(p, SET.srv, k, p.ad ? { adst: PLAN_AD[plAd[k]] || '', adtip: planAdTip(plAd[k], dow(k)) } : {});
    act(async () => { await api('dcpost', { srv: SET.srv, text, ping: !!ping, key: `${k}-${id}` }); plMsg = '✓ Posted to Discord.'; }, m => { plMsg = m; }); return true;
  }
  if ('plwk' in d) { plWk = !plWk; plMsg = ''; plWkOk = false; render(); if (plWk) { const e = document.getElementById('wkb'); if (e) e.scrollIntoView({ block: 'nearest' }); } return true; }
  if ('plgl' in d) { plGl = !plGl; render(); return true; }
  if (d.plweli) { const wd = weekDoc(), m = planWkM(today()), v = JSON.parse(JSON.stringify(wd.v)); v.w = v.w || {}; const W = v.w[m] = v.w[m] || {}; const s = new Set(W.eli || []); if (s.has(d.plweli)) s.delete(d.plweli); else if (s.size < 2) s.add(d.plweli); W.eli = [...s].sort(); act(async () => { await planPut('week', v, wd.rev); }, e => { plMsg = e; }); return true; }
  if ('plwsave' in d) {
    const wd = weekDoc(), m = planWkM(today()), v = JSON.parse(JSON.stringify(wd.v)), g = id => (document.getElementById(id) || {}).value || '';
    v.w = v.w || {}; const W = v.w[m] = v.w[m] || {};
    W.ado = g('plw-ado').replace(/\D/g, '').slice(0, 5); W.kvs = g('plw-kvs').replace(/\D/g, '').slice(0, 5); W.royal = g('plw-royal').trim().slice(0, 40); W.nokvk = !!(document.getElementById('plw-nokvk') || {}).checked; W.adp = !!(document.getElementById('plw-adp') || {}).checked; W.kvp = !!(document.getElementById('plw-kvp') || {}).checked; W.side = ['att', 'def'].includes(g('plw-side')) ? g('plw-side') : '';
    const sbK = planSbK(today()); if (sbK && document.getElementById('plw-sbl')) { const B = v.w[sbK] = v.w[sbK] || {}; B.sblight = ['wander', 'shadow'].includes(g('plw-sbl')) ? g('plw-sbl') : ''; }
    for (const x of Object.keys(v.w)) if (x < add(m, -21)) delete v.w[x];
    act(async () => { await planPut('week', v, wd.rev); plMsg = ''; plWk = false; plWkOk = true; }, e => { plMsg = e; }); return true;
  }
  if ('plpadd' in d) {
    const t = ((document.getElementById('plp-t') || {}).value || '').trim().slice(0, 80), h = +((document.getElementById('plp-h') || {}).value || 24); if (!t) { plMsg = 'Write what the poll is about first.'; render(); return true; }
    const wd = weekDoc(), v = JSON.parse(JSON.stringify(wd.v)); v.polls = (v.polls || []).filter(p => !p.until || p.until > new Date(Date.now() - 864e5).toISOString());
    v.polls.push({ id: Date.now().toString(36), t, from: new Date().toISOString(), until: new Date(Date.now() + h * 3600e3).toISOString() });
    act(async () => { await planPut('week', v, wd.rev); plMsg = ''; }, e => { plMsg = e; }); return true;
  }
  if (d.plpdel) { const wd = weekDoc(), v = JSON.parse(JSON.stringify(wd.v)); v.polls = (v.polls || []).filter(p => p.id !== d.plpdel); act(async () => { await planPut('week', v, wd.rev); }, e => { plMsg = e; }); return true; }
  if ('plgsave' in d) {
    const gl = gLinks(), v = {};
    for (const x of Object.keys(PLAN_GK)) { const u = ((document.getElementById('plg-' + x) || {}).value || '').trim(); if (u) { if (!/^https:\/\/(?:[\w-]+\.)*(?:discord(?:app)?\.com|github\.io)\/\S+$/.test(u)) { plMsg = `${PLAN_GK[x]}: paste a Discord link (https://discord.com/channels/…).`; render(); return true; } v[x] = u.slice(0, 200); } }
    act(async () => { await planPut('glinks', v, gl.rev); plMsg = '✓ Guide links saved.'; }, e => { plMsg = e; }); return true;
  }
  return false;
}
{ const C0 = onClickGC; onClickGC = b => onClick10(b) || C0(b); }

// ---------- 🧟 Undead Siege day card (Today tab) ----------
// Blue, 21 Dec schedule: "Day of undead you should make people tick (I have put my squads on my walls to prepare for undead siege) and then
// at 17:00 you can tell them that undead is over and they can remove them" + "let us know if you meet the sanc lvl requirement and still need reinforcements. Add this feature to the app too."
function undeadCard() {
  if (!S || !ONLINE) return '';
  const k = today(), r = events(SRV[SET.srv], k).rows.find(x => x.n.startsWith('Undead Siege')); if (!r) return '';
  const f = F() || {}, mine = f.myPicks || {}, ev = 'walls' + k.replace(/-/g, ''), rq = 'reinf' + k.replace(/-/g, ''), over = Date.now() >= at(k, 17).getTime(), info = undeadTxt(SET.srv, k);
  if (over) return mine[ev] ? `<section class="card"><h2>🧟 Undead Siege</h2><p class="small" style="margin:0">✅ Undead Siege is over. You can take your squads off your walls.</p></section>` : '';
  const lead = isLead() && f.picks ? (() => { const w = f.picks.filter(p => p.event === ev), q = f.picks.filter(p => p.event === rq); return `<p class="small muted" style="margin:8px 0 0">Leaders: ${w.length} on their walls${q.length ? ` · 🆘 need reinforcements: <b>${q.map(p => esc(p.who)).join(', ')}</b>` : ''}</p>`; })() : '';
  return `<section class="card"><h2>🧟 Undead Siege today <small>${hm(r.h)}${esc(info)}</small></h2><p class="small" style="margin:0 0 8px">Before you log off, shield up and put your squads on your walls.</p>
<div class="chips"><button class="chip gbtn${mine[ev] ? ' on' : ''}" data-pick="${ev}|y">${mine[ev] ? '✅' : '🏰'} My squads are on my walls</button><button class="chip gbtn${mine[rq] ? ' on' : ''}" data-pick="${rq}|y">🆘 I meet the Sanctuary level but need reinforcements</button></div>${mine[rq] ? '<p class="small muted" style="margin:6px 0 0">Leaders can see who asked and will send help.</p>' : ''}${lead}</section>`;
}
// Blue, 22 Dec: "maybe on undead siege days, it comes up as a pop up reminder w sir cheddar. when you click the events tab" and
// "if u tick it, it also ticks the current spot": the pop-up's button is the same pick as the card's, so ticking either ticks both.
// Shows until it's ticked, the siege is over, or Later is pressed (then not again that day on this phone).
function undeadPop() {
  if (!S || !ONLINE) return '';
  const k = today(), r = events(SRV[SET.srv], k).rows.find(x => x.n.startsWith('Undead Siege')) || (window.bhqUndeadTest ? { h: 0.5 } : null); if (!r) return '';
  const f = F() || {}, mine = f.myPicks || {}, ev = 'walls' + k.replace(/-/g, ''), key = `bhq.undpop.${SET.srv}.${k}`;
  let off = false; try { off = !!localStorage.getItem(key); } catch {}
  if (mine[ev] || off || (!window.bhqUndeadTest && Date.now() >= at(k, 17).getTime())) return '';
  return `<div class="tut" id="undpop" role="dialog" aria-modal="true" aria-labelledby="undh"><div class="tutc"><div class="tutp"><img src="${SPK.rat[0]}" alt="" width="64" height="64"><b>${SPK.rat[1]}</b></div><h2 id="undh">🧟 Undead Siege today at <span translate="no">${hm(r.h)}</span></h2><p>Before you log off, shield up and put your squads on your walls. Then tick it here so the leaders know.</p>
<div class="tutn"><button class="btn alt sm" data-undpop="${key}">Later</button><button class="btn sm" data-pick="${ev}|y">🏰 My squads are on my walls</button></div></div></div>`;
}
window.bhqUndeadDay = () => 'walls' + today().replace(/-/g, '');
// 🧬 Pandemic Experience (Blue, 24 Dec: "add an option where u can select what level you did of pandemic and then also click when you’ve completed it.
// it should come up with a pop up at reset on the last day of the event. in the events tab"). One pick a week ('pandemic'): "L7" = level 7,
// "L7d" = level 7, completed. Leaders see everyone's on the card. On Friday (its last day) Sir Cheddar asks from reset until it's ticked or Later.
const panOn = k => events(SRV[SET.srv], k).tags.some(t => t.n === 'Pandemic Experience') || !!window.bhqPanTest;
const panMine = () => { const m = /^L(\d{1,3})(d?)$/.exec(((F() || {}).myPicks || {}).pandemic || ''); return m ? { lv: +m[1], done: !!m[2] } : { lv: 0, done: false }; };
const panForm = () => { const { lv, done } = panMine();
  return `<div class="panf"><label class="fl"><span>Level you did</span> <input type="number" inputmode="numeric" min="1" max="999" placeholder="e.g. 7" value="${lv || ''}" data-panlv></label><button class="chip gbtn${done ? ' on' : ''}" data-pandone${lv ? '' : ' disabled'}>${done ? '✅ Completed' : '✓ I’ve completed it'}</button></div>`; };
function panCard() {
  if (!S || !ONLINE) return '';
  const k = today(); if (!panOn(k)) return '';
  const f = F() || {}, last = dow(k) === 5 || window.bhqPanTest === 'last';
  const lead = isLead() && f.picks ? (() => { const ps = f.picks.filter(p => p.event === 'pandemic').map(p => { const m = /^L(\d+)(d?)$/.exec(p.choice || '') || []; return { who: p.who, lv: +m[1] || 0, done: !!m[2] }; }).sort((a, b) => b.lv - a.lv);
    const dn = ps.filter(p => p.done), td = ps.filter(p => !p.done), nm = l => l.map(p => `${esc(p.who)} <span class="muted">Lv ${p.lv}</span>`).join(', ');
    return `<details class="small lsum"><summary>Leaders: ✅ ${dn.length} completed · ⏳ ${td.length} still going</summary>${dn.length ? `<p style="margin:4px 0 0"><b>Completed</b>: ${nm(dn)}</p>` : ''}${td.length ? `<p style="margin:4px 0 0"><b>Still going</b>: ${nm(td)}</p>` : ''}${ps.length ? '' : '<p style="margin:4px 0 0" class="muted">Nobody has answered yet.</p>'}</details>`; })() : '';
  return `<section class="card" id="pancard"><h2>🧬 Pandemic Experience <small>${last ? 'last day today' : 'Wednesday to Friday'}</small></h2><p class="small" style="margin:0 0 8px">Pick the highest level you can. Put in the level you did, then tick it once you’ve completed it so the leaders know.</p>${panForm()}${lead}</section>`;
}
function panPop() {
  if (!S || !ONLINE) return '';
  const k = today(); if (!panOn(k) || !(dow(k) === 5 || window.bhqPanTest === 'last')) return '';
  const key = `bhq.panpop.${SET.srv}.${k}`; let off = false; try { off = !!localStorage.getItem(key); } catch {}
  if (off || panMine().done) return '';
  return `<div class="tut" id="panpop" role="dialog" aria-modal="true" aria-labelledby="panh"><div class="tutc"><div class="tutp"><img src="${SPK.rat[0]}" alt="" width="64" height="64"><b>${SPK.rat[1]}</b></div><h2 id="panh">🧬 Last day of Pandemic Experience</h2><p>Which level did you do? Put it in, then tick it once you’ve completed it so the leaders know.</p>${panForm()}
<div class="tutn"><button class="btn alt sm" data-undpop="${key}">Later</button></div></div></div>`;
}
function panSave(choice) {
  const f = F(); if (!f) return; f.myPicks = { ...(f.myPicks || {}), pandemic: choice };
  if (f.picks) { f.picks = f.picks.filter(p => !(p.event === 'pandemic' && p.who === S.n)); if (choice) f.picks.push({ event: 'pandemic', who: S.n, choice }); }
  render(); api('pick', { event: 'pandemic', choice }).catch(e => { msg = e.message; render(); });
}
document.addEventListener('change', e => { if (!e.target.dataset || !('panlv' in e.target.dataset)) return; const n = Math.max(0, Math.min(999, Math.floor(+e.target.value || 0))); panSave(n ? `L${n}${panMine().done ? 'd' : ''}` : ''); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pandone]'); if (!b) return; e.preventDefault(); const { lv, done } = panMine(); if (lv) panSave(`L${lv}${done ? '' : 'd'}`); }); // test hook (t/live.mjs): window.bhqUndeadTest = 1 makes today an Undead day
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-undpop]'); if (!b) return; e.preventDefault(); try { localStorage.setItem(b.dataset.undpop, '1'); } catch {} render(); });
{ const E0 = evCard; evCard = mode => (mode === 'today' ? undeadCard() + panCard() : mode === 'week' ? undeadPop() : '') + E0(mode); }
// Elixir team builder step 1 (🔒 Lock these times, site/lead.js via build/leadmods.py) saves the times here, so the leaders' jobs,
// the Friday 1 hour / 10 minute Discord alerts and members' Elixir lines all use them.
// One at a time, on the newest copy: leaders can tap a few times in a row (31 Dec: which team plays when can be changed after locking).
let eliLockQ = Promise.resolve();
document.addEventListener('bhq-elixir-lock', e => {
  const { W, pair } = (e && e.detail) || {}, srv = SET.srv; if (!W || !isLead()) return;
  const save = async again => {
    const wd = weekDoc(srv), m = planMon(W), v = JSON.parse(JSON.stringify(wd.v)); v.w = v.w || {};
    const x = v.w[m] = v.w[m] || {}, want = pair && pair.length ? pair.slice().sort() : null;
    if (JSON.stringify(x.eli || null) === JSON.stringify(want)) return x.eli;
    if (want) x.eli = want; else delete x.eli;
    try { const r = await api('put', { srv, k: 'week', v, rev: wd.rev }), f = FS[srv]; if (f) { f.docs = f.docs || {}; f.docs.week = { v, rev: r.rev }; } return x.eli; }
    catch (err) {
      if (again || !/someone else/i.test((err && err.message) || '')) throw err;
      const d = await api('doc', { srv, k: 'week' }), f = FS[srv]; if (!d || !d.v || !f) throw err;
      f.docs = f.docs || {}; f.docs.week = { v: d.v, rev: d.rev }; return save(true);
    }
  };
  eliLockQ = eliLockQ.then(() => save()).then(eli => { plMsg = pair ? `✓ Elixir times ${eliTxt(eli)} saved for the app and Discord.` : '✓ Elixir times cleared.'; })
    .catch(err => { plMsg = (err && err.message) || 'Couldn’t save the Elixir times. Set them in 🗓️ This week.'; if (LT[srv]) ltToast(LT[srv], 'The teams are saved here, but the times didn’t reach the pings and Discord. Set them in 🗓️ This week.'); });
});
// job names for 📜 Duty history (p3.js): the schedule's jobs over the last week
const PLAB = {};
function planLab(id) {
  if (!(id in PLAB)) { PLAB[id] = ''; for (let i = 0; i < 8 && !PLAB[id]; i++) { const k = add(today(), -i); try { const t = planDay(SET.srv, k, planX(SET.srv, k)).tasks.find(x => x.id === id); if (t) PLAB[id] = t.t; } catch (e) { break; } } }
  return PLAB[id];
}

// ---------- 📣 Posts: only the posts on Blue's schedule, and the one you need opens straight away ----------
// Blue, 21 Dec: "when i press the posts, take me to exactly the one i need ... i don't wanna have access to posts that i haven't put in the schedule".
// It replaces the old HQ posts library (hq.html) on the Leaders tab. Each post is its job from the schedule, so ticking it ticks the job.
const isPostJob = t => !!(t.post || t.mail || t.dc || (t.copy && t.copy.length));
let pstAuto = '';
function postsView() {
  const srv = SET.srv, k = today(), me = S.u, rows = (F() || {}).duty || [];
  const done = t => rows.some(r => (r.day || today()) === t.day && r.task === t.id && r.state === 'done');
  const jobs = planTasks(srv, k).tasks.filter(isPostJob), mine = t => taskWho(t, srv, t.day).users.includes(me);
  const due = t => t.carried || slotAt(t.day, t.slot) <= Date.now();
  const rank = t => (done(t) ? 8 : 0) + (mine(t) ? 0 : 4) + (due(t) ? 0 : 2) + (t.slot === 'reset' ? 0 : 1);
  jobs.sort((a, b) => rank(a) - rank(b));
  const pick = jobs.find(t => !done(t) && mine(t) && due(t)) || jobs.find(t => !done(t) && mine(t));
  // open the one you need the first time the page opens today; after that, what you tap stays open
  if (pick && pstAuto !== srv + k) { pstAuto = srv + k; plOpen = pick.day + pick.id; }
  const yours = jobs.filter(mine), others = jobs.filter(t => !mine(t));
  const head = pick ? `<p class="small" style="margin:0 0 8px">${due(pick) ? 'Your post for now' : 'Your next post'}: <b>${esc(pick.t)}</b>${due(pick) ? '' : ` at ${pick.slot === 'reset' ? 'reset' : '17:00'}`}.</p>`
    : `<p class="small" style="margin:0 0 8px">${yours.length ? '✅ All your posts for today are done.' : 'No posts on the schedule for you today.'}</p>`;
  return `<section class="card"><h2>📣 Posts <small>${esc(SRV[srv].al)} · ${fd(k)}</small></h2>${head}
${yours.length ? `<div class="djl">${yours.map(t => planTaskRow(t, srv, k)).join('')}</div>` : ''}
${others.length ? `<details class="pstoth"><summary class="small">Other leaders’ posts today (${others.filter(done).length} of ${others.length} done)</summary><div class="djl">${others.map(t => planTaskRow(t, srv, k)).join('')}</div></details>` : ''}
${plMsg ? `<p class="small err">${esc(plMsg)}</p>` : ''}<p class="note">Only the posts on Blue’s schedule. Automatic Discord posts aren’t listed because nobody needs to post them. See tomorrow’s in ✅ Today → 👀 Preview the next reset.</p></section>`;
}
