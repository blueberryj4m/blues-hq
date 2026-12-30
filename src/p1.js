// ---------- Blue's HQ, phase 1: Notices, speedup rounds, minister helper, checklist, calendar, roles, tutorial ----------
const BRAND = 'Blue’s HQ';
const VANNA = 'https://claude.ai/artifact/Q6QYXg3saAvvGMQZgK5Smc';
const TIP_URL = 'https://ko-fi.com/blueberryjam'; // Blue's tip page (e.g. Ko-fi) once she has one
const tipCard = () => `<details class="card tipc"><summary class="small">💙 Help keep Blue’s HQ running</summary><p class="small" style="margin:8px 0">Blue’s HQ is made with love and will always be free 💙 If it’s helped you and you’d like to give back, tips go towards keeping it running. Never expected, always appreciated.</p>${TIP_URL ? `<a class="btn alt sm" href="${TIP_URL}" target="_blank" rel="noopener">Tip on Ko-fi</a>` : '<p class="small" style="margin:0;opacity:.7">Tip link coming soon.</p>'}</details>`;
const NAV = [['notices', '📣', 'Notices'], ['today', '☀️', 'Today'], ['events', '📅', 'Events'], ['guides', '📘', 'Guides'], ['alliance', '🛡️', 'Alliance'], ['me', '👤', 'Me']];
// Blue's roles (plan doc, 20 Dec). Shown on "Who does what" and on each leader's own page.
const ROLE_INFO = {
  'Diplomat': ['Main contact for other alliances', 'Tracks plunders and attacks, and follows up', 'Keeps up with server news and politics', 'Leads city talks with the God of War', 'Keeps the list of peace deals and truces current'],
  'Recruiter': ['A friendly face in kingdom chat', 'Accepts applications and welcomes each new member', 'Makes sure everyone is on Discord', 'Adjusts ranks based on activity', 'Sends new members their app login'],
  'Goddess': ['Runs alliance events: Cheese Thief, Hunt Battle, Undead Siege and the caravan', 'Keeps an eye on solo events', 'Tracks who joins events', 'Plans reminders with the Manager', 'Sets Cheese Thief the day after it runs'],
  'God of War': ['Runs Canyon Conquest and Elixir Scramble teams', 'Gets the alliance ready for KvK', 'Leads city talks with the Diplomat', 'Helps members with their squads'],
  'Shapeshifter': ['R5 deputy', 'Helps set and watch alliance tech', 'Watches donations', 'Encourages daily rallies', 'Covers any role when needed'],
  'Manager': ['Stays on top of how members are going: Alliance Duel points, Pandemic Experience and other events', 'Posts the Alliance Duel check-in', 'Keeps track of how we’re going as an alliance, KvK included', 'Posts notices, mail and reminders in game and on Discord'],
  'Progress Tracker': ['Watches rallies and kindly helps anyone stuck', 'Squad advice with the God of War', 'Coaches players', 'Sets Alliance Duel point goals', 'Celebrates wins with the Guide', 'Checks who needs help each week'],
  'Guide': ['Answers questions in chat', 'Adds guides to Discord and notices', 'Clears old notices', 'Shout-outs for alliance and player wins', 'Reviews submitted guides'],
  'Council': ['Picked by Blue from our R3s', 'Helps with decisions', 'Supports wherever needed', 'Picks up open jobs']
};
const ROLE_E = { 'Diplomat': '🕊️', 'Recruiter': '🤝', 'Goddess': '🌸', 'God of War': '⚔️', 'Shapeshifter': '🦊', 'Manager': '📋', 'Progress Tracker': '📈', 'Guide': '📚', 'Council': '🪶' };
const rankOf = r => (String(r || '').match(/^R\d/) || [r || ''])[0];
function titleTxt(m) { if (ONLINE) return title2(m); if (!m) return ''; if (S && S.role === 'king') return 'King · R5'; return m.title ? `${m.title} · ${rankOf(m.rank)}` : rankOf(m.rank); }

// ---------- device ticks and settings ----------
const tick = (k, id) => !!(DEV.ticks && DEV.ticks.k === k && DEV.ticks.t[SET.srv + ':' + id]);
function setTick(k, id, on) { if (!DEV.ticks || DEV.ticks.k !== k) DEV.ticks = { k, t: {} }; if (on) DEV.ticks.t[SET.srv + ':' + id] = 1; else delete DEV.ticks.t[SET.srv + ':' + id]; saveDev(); }
let openTip = '', tut = -1, tutSet = 'm'; // tutSet: 'm' the members' tour, 'l' the leaders' tour

// ---------- speedup rounds: every type, now or next, with a planning line ----------
const ROUND_N = { Build: 'Building', Train: 'Training', Tech: 'Research', Raven: 'Raven', Heroes: 'Heroes' };
const ROUND_TIP = {
  Build: 'Have upgrades finish inside the round, or hold finished builds and tap them then.',
  Train: 'Start promotions, claim them, then start more inside the 4 hours. Points come from training and promoting, not from collecting.', // Blue, 21 Dec
  Tech: 'Time research to finish inside the round, then collect it.',
  Raven: 'Rally and spend your stamina in the round.',
  Heroes: 'Recruiting heroes and using antitoxin both give SB points in the round.'
};
// Monday's Heroes rounds (Blue, 22 Dec): "today only antitoxin counts towards [the duel] ... leave antitoxin upgrades til the last SB ... antitoxin is the push, otherwise it can be saved for thursday"
const HERO_MON = 'Recruiting and antitoxin both give SB points, but today only antitoxin counts for AD. Antitoxin is the push: leave it for the last Heroes round, and if Raven items already have us ahead, save it for Thursday.';
const roundTip = x => x.r === 'Heroes' && dow(x.k) === 1 ? HERO_MON : ROUND_TIP[x.r];
const dayTag = (c, k) => SET.local || k === c.k ? '' : `${DN[dow(k)]} `;
function nextRounds(c) {
  const t = now(), out = [];
  for (const r of Object.keys(SBN)) {
    let hit = null;
    // a live round also gets the one after it (Blue, 21 Dec: "even if it's training SB rn, i still want to know how many hours til the next one")
    for (let i = 0; i < 9 && !(hit && (!hit.on || hit.nx)); i++) { const k = add(c.k, i), d = dow(k); SB[d].forEach((x, j) => { if (x !== r) return; const s = +at(k, j * 4);
      if (!hit) { if (s + 4 * 3600e3 > t) hit = { r, k, h: j * 4, s, on: s <= t, dd: AD[d].match.includes(r) }; }
      else if (hit.on && !hit.nx && s > hit.s) hit.nx = { k, h: j * 4, s }; }); }
    if (hit) out.push(hit);
  }
  return out.sort((a, b) => (a.on === b.on ? a.s - b.s : a.on ? -1 : 1));
}
function roundsCard(c) {
  const rows = nextRounds(c).map(x => {
    const when = x.on ? `<b>now</b> · ends ${tx(x.k, x.h + 4)}${x.nx ? `<small class="rnx"><span>Next round</span> ${dayTag(c, x.nx.k)}${tx(x.nx.k, x.nx.h)} · <b>in ${inTxt(x.nx.s - now())}</b></small>` : ''}` : `${dayTag(c, x.k)}${tx(x.k, x.h)} · <b>in ${inTxt(x.s - now())}</b>`;
    return `<li class="rd${x.on ? ' on' : ''}"><span class="re">${SBN[x.r][0]}</span><div><div class="rh"><b>${ROUND_N[x.r]}</b>${x.dd ? ' <span class="chip dd">✨ AD</span>' : ''}<span class="rw">${when}</span></div>${x.on || openTip === 'r' + x.r ? `<div class="small muted">${roundTip(x)}${RD_GUIDE[x.r] ? ` <button class="chip gbtn gch" data-guide="${RD_GUIDE[x.r]}">📘 Training guide</button>` : ''}</div>` : ''}</div>${x.on ? '' : `<button class="ti" data-tip="r${x.r}" aria-expanded="${openTip === 'r' + x.r}" aria-label="How to plan for it">${openTip === 'r' + x.r ? '–' : 'i'}</button>`}</li>`;
  }).join('');
  return `<section class="card"><h2>⏳ Speedup rounds <small>Survival Battle, every 4 h</small></h2><ul class="rds">${rows}</ul>
<p class="note">Plan ahead: start things so they finish inside the right round. Tap ⓘ for how. ✨ = it scores in the Alliance Duel too.</p></section>`;
}

const tms = ms => { if (SET.local) return myTime(new Date(ms)); const d = new Date(ms - 2 * 3600e3); return hm(d.getUTCHours() + d.getUTCMinutes() / 60); };
// ---------- minister helper (each holder gets 5 minutes, Blue confirmed 21 Dec) ----------
function ministerCard(c) {
  const [title, why, r] = c.ad.buff, q = Math.max(0, Math.min(99, +(DEV.minQ || 0))), wait = q * 5;
  const targets = [];
  if (r) for (let i = 0; i < 2; i++) { const k = add(c.k, i); rounds(k, r).forEach(h => { const s = +at(k, h); if (s + 4 * 3600e3 > now()) targets.push({ k, h, s }); }); }
  const lines = targets.slice(0, 3).map(x => { const apply = x.s - wait * 6e4, late = apply < now();
    return `<li>${SBN[r][1]} round ${dayTag(c, x.k)}${tx(x.k, x.h)}: ${late ? `<b>apply now</b> <span class="muted small">(the round has started or is too close)</span>` : `apply at <b>${tms(apply)}</b> <span class="cd">in ${inTxt(apply - now())}</span> <button class="chip tmin" data-tmin="${apply}|${esc(SBN[r][1])}|${esc(title)}" aria-label="Add a timer">⏱️ Add timer</button>${alarmBtn(apply, 'Minister: ' + SBN[r][1], 'chip al')}`}</li>`; }).join('');
  return `<details class="card"><summary><h2 style="display:inline">👑 Minister timing</h2></summary>
<p class="small" style="margin:8px 0 6px">Today’s pick: <b>${esc(title)}</b>, for ${esc(why)}.</p>
<label class="mq">People in the queue ahead of you <input id="mq" type="number" inputmode="numeric" min="0" max="99" value="${q}" data-mq></label>
<p class="small muted" style="margin:6px 0">Each person holds it for 5 minutes, so your wait is about <b>${wait} min</b>.</p>
${lines ? `<ul class="plain">${lines}</ul>` : `<p class="small" style="margin:0">No matching round left today. Apply when you’re ready to start.</p>`}
<p class="note">The title only boosts what you start while you hold it, so start your builds, research or training the moment you get it.</p></details>`;
}

// ---------- prep for tomorrow ----------
function prepCard(c) {
  const t = add(c.k, 1), d = dow(t), a = AD[d], p = prepOf(c), dd = (a.match || []).map(m => rounds(t, m).map(h => `${SBN[m][1]} ${tx(t, h)}`).join(', ')).filter(Boolean).join(' · ');
  return `<section class="card"><h2>🌙 Prep for tomorrow <small>${DF[d]}: ${esc(a.theme)}</small></h2>${p ? `<p style="margin:0 0 6px">${esc(p)}.</p>` : ''}${dd ? `<p class="small muted" style="margin:0">Double-dip rounds tomorrow: ${dd}</p>` : ''}${d === 1 && dd ? '<p class="small muted" style="margin:4px 0 0">In the Enhance Heroes rounds, only antitoxin counts for AD.</p>' : ''}</section>`;
}

// ---------- checklist (short lines, tips on tap) ----------
// Blue, 23 Dec: General at the top, then Start of the day ("i like the start of the day category"), Alliance, Alliance Duel / SB, Events,
// KvK, When you can and Before you log off. Leaders see their own list first, starting with "Check the Leadership tab".
const CK_GROUPS = [['lead', 'Leaders'], ['gen', 'General'], ['timed', 'Every few hours'], ['reset', 'Start of the day'], ['ally', 'Alliance'], ['ad', 'Alliance Duel'], ['sbr', 'Survival Battle'], ['ev', 'Events'], ['kvk', 'KvK'], ['when', 'When you can'], ['off', 'Before you log off']];
// where each task goes, in order: [id, group, new wording]. The shared task list (TASKS) stays as it is for Blue's own HQ;
// a task that isn't listed here keeps a group from its old one (CK_OLDG).
const CK_PLACE = [
  ['leadtab', 'lead'], ['chats', 'lead'], ['pull', 'lead'],
  ['quests', 'gen'], ['arena1', 'gen', 'Complete arena challenges'], ['arenalike', 'gen', 'Like the top players in the arena'], ['car1', 'gen'], ['car2', 'gen'], ['sancp', 'gen'],
  ['rewards', 'reset'], ['readnm', 'reset'], ['covert', 'reset', 'Send out covert ops'],
  ['caravanj', 'ally'], ['donate', 'ally', 'Donate to alliance tech'], ['gifts', 'ally', 'Claim alliance gift points'], ['allyops', 'ally'],
  ['minister', 'ad'], ['build', 'ad'],
  ['evtab', 'ev'], ['undead', 'ev'], ['blight', 'ev'], ['wblight', 'ev'], ['sunblight', 'ev'], ['quiz', 'ev'], ['celia', 'ev'], ['pandemic', 'ev'], ['thief', 'ev'], ['thiefshop', 'ev'],
  ['plunder', 'kvk'], ['enemyops', 'kvk'],
  ['gear', 'when'], ['explv', 'when'], ['shops', 'when'], ['exped', 'when'],
  ['train', 'off'], ['gather', 'off', 'Send squads out gathering'], ['canyonsq', 'off']
];
// Blue, 23 Dec: "take these outta the general daily checklist: set cheese (goddess role - alr in leader task), collect chests and diamonds
// from your bag, check survival battle (that’s a given)". Check mail and Check today’s events are replaced by the two new lines below.
const CK_GONE = new Set(['cheese', 'bag', 'sb', 'mail', 'events', 'arena2', 'raven', 'techc', 'promote']);
// Blue, 28 Dec: "have an alliance duel list where it’s everything that helps get points for the whole day. and then a survival battle list
// that updates every 4 hrs". Alliance Duel = today's duel steps (AD doNow, the same ones as the duel card) between the minister pick and
// the construction queue; Survival Battle = only the round that's on now, so its rows change (and untick) every 4 hours.
const SB_CK = { Raven: 'Rally in the Raven round for alliance gift points, and spend stamina', Tech: 'Collect tech upgrades in the research round',
  Train: 'Train Soldiers round: start promotions, claim them, then start more. Points come from starting, not collecting',
  Build: 'Building round: have upgrades finish inside the round, or tap your held finished builds', Heroes: 'Heroes round: recruit heroes and use antitoxin for SB points' };
const SB_HOLD = { Build: /^Finished builds/, Train: /^Training speedups|^Soldiers in training/, Tech: /^Research speedups|^Finished research/, Raven: /^Raven Essence|^Stamina/, Heroes: /^Hero shards|^Recruit tickets|^Skill badges|^Antitoxin/ };
const sbNow = c => { const t = now(); for (let j = 0; j < 6; j++) { const s = +at(c.k, j * 4); if (t >= s && t < s + 4 * 3600e3) return j; } return t < +at(c.k, 0) ? 0 : 5; };
function sbRows(c) {
  const j = sbNow(c), r = SB[c.d][j], dd = AD[c.d].match.includes(r), tmr = (c.d + 1) % 7;
  const hold = SAVE.filter(([n, ds]) => SB_HOLD[r].test(n) && ds.includes(tmr) && !ds.includes(c.d)).map(([n]) => n.replace(/ \(.*\)$/, '').toLowerCase());
  const tip = [r === 'Heroes' && c.d === 1 ? HERO_MON.replace(/\.$/, '') : r === 'Tech' ? ROUND_TIP.Tech.replace(/\.$/, '') : '', r === 'Tech' && c.d === 2 ? 'Big research should finish tomorrow (tech day)' : r === 'Tech' && c.d === 3 ? 'Tech day: finish big research today' : '',
    dd ? 'This round scores in the Alliance Duel too' : '', hold.length ? `Hold your ${planListL(hold)} for tomorrow’s AD` : ''].filter(Boolean).join('. ');
  return [{ g: 'sbr', id: `sbr${j}-${r.toLowerCase()}`, base: r === 'Train' ? 'promote' : '', name: SB_CK[r], tip, o: 0 }];
}
// Blue, 28 Dec: "under alliance duel - in tasks. make it so it’s clear what time we gotta do certain things to get double points": each duel row
// says which Survival Battle round makes it count twice (the same rule as the mail's double dip: rounds whose type is in today's AD match list)
const AD_DD = [['Build', /construction|hammers?\b|builds?\b/i], ['Tech', /research speedups?/i], ['Train', /\btrain/i], ['Heroes', /hero shards|recruit tickets|skill badges|antitoxin/i], ['Raven', /Raven Essence|Raven Fruit|stamina/i]];
function adDD(c, t) {
  const m = AD[c.d].match || [];
  let ty = /^Use speedups/i.test(t) ? ['Build', 'Train', 'Tech'].filter(r => m.includes(r)) : AD_DD.filter(([r, re]) => m.includes(r) && re.test(t)).map(([r]) => r);
  if (c.d === 1) ty = ty.filter(r => r !== 'Heroes' || /antitoxin/i.test(t)); // Monday: in Enhance Heroes only antitoxin counts for AD
  const w = ty.flatMap(r => SB[c.d].map((x, i) => x === r ? [r, i * 4] : null).filter(Boolean)).sort((a, b) => a[1] - b[1]);
  return w.length ? w.map(([r, h]) => `${tx(c.k, h)}–${tx(c.k, h + 4)}${ty.length > 1 ? ` (${SBN[r][1]})` : ''}`).join(', ') : '';
}
const planListL = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function ckGroupX(c, g) { // what follows a group's name: today's duel theme, the SB round on now and its window
  if (g === 'ad') return ` <span class="lbx">· <span>${esc(c.d ? AD[c.d].theme : 'Prep day')}</span></span>`;
  if (g === 'sbr') { const j = sbNow(c), r = SB[c.d][j]; return ` <span class="lbx">· ${SBN[r][0]} <span>${esc(SBN[r][1])}</span> ${tx(c.k, j * 4)}–${tx(c.k, j * 4 + 4)}${AD[c.d].match.includes(r) ? ' <span class="chip dd">✨ AD</span>' : ''}</span>`; }
  return '';
}
const CK_OLDG = { reset: 'reset', timed: 'sb', day: 'gen', off: 'off', lead: 'lead' };
const CK_NEW = [
  ['lead', 'leadtab', 'Check the Leadership tab'], // "when they click it it takes them to the page"
  ['reset', 'readnm', 'Read notices and mail'],
  ['ev', 'evtab', 'View the Events tab for today', null, c => c.ev.rows.map(r => `${r.n} ${tx(c.k, r.h)}`).join(' · ') || 'no timed events today'],
  // Blue, 28 Dec: "also on days with events like thief hunt, celia’s, pandemic. add it to their lists". Wording from her guides and the event reminders.
  // Blue, 28 Dec: "also everyone’s gotta fight one wandering blight a day at least" (tip from the rally guide's Blights line)
  ['ev', 'wblight', 'Fight at least one Wandering Blight', null, () => 'Join or start a rally. Fill all 5 spots, and skip the levels that are too high'],
  ['ev', 'celia', 'Join the Celia’s Hunting Day rallies', c => c.ev.wt === 'pandemic' && (c.d === 1 || c.d === 2), c => c.d === 2 ? 'Last day. Joining is free and uses no stamina. Tap Claim on your Celia shards (3 and 5 rallies) before reset' : 'Joining is free and uses no stamina. There are Celia shards at 3 rallies and again at 5, so tap Claim'],
  ['ev', 'pandemic', 'Do the Pandemic Experience', c => c.ev.wt === 'pandemic' && c.d >= 3 && c.d <= 5, c => c.d === 5 ? 'Last day, it ends at Saturday reset. Pick the highest level you can. Ignore the No Chance of Victory message and try anyway. If your squad dies, rally it or ask for a carry' : 'Pick the highest level you can. Ignore the No Chance of Victory message and try anyway. If your squad dies, rally it or ask for a carry'],
  ['ev', 'thief', 'Hunt the Gold Thieves', c => c.ev.wt === 'thief' && c.d >= 3 && c.d <= 5, c => c.d === 5 ? 'Last day, they leave at Saturday reset. If you can’t beat a boss you found, post its coordinates in AC or WC' : 'If you can’t beat a boss you found, post its coordinates in AC or WC'],
  // Blue, 29 Dec: "don’t add falcon quests to the daily checklist on days that it’s not counted for ad. maybe say check falcon quest capacity" and
  // "making sure you claim a couple so that it keeps generating": off days (not Mon, Wed, Fri) get this instead of the Falcon Quests timer
  ['day', 'falcap', 'Check your Falcon Quest capacity', c => !adFalc(c), () => 'Falcon Quests don’t count for AD today, so save them for Mon, Wed and Fri. If you’re at your Falcon Tower limit, claim a couple so new ones keep coming'],
  // Blue, 29 Dec: "402 has dwarven mine rn" (tip from her Dwarven Mine guide)
  ['ev', 'bazaar', 'Spend any Strange Coins in the Strange Bazaar', c => typeof bazaarOn === 'function' && bazaarOn(c.srv, c.k), () => 'Strange Coins only come from paid packs, so it’s fine to skip. Leftover coins stay with you for the next Bazaar'],
  ['ev', 'dwarf', 'Dig in the Dwarven Mine (or save your pickaxes)', c => typeof dwarfOn === 'function' && dwarfOn(c.srv, c.k), () => 'Pick your special prize first. Unused pickaxes stay in your bag, so save up for floor 100 or dig now for quick rewards'],
  ['ev', 'thiefshop', 'Spend your Lion Coins in the Thief Hunt shop', c => c.ev.wt === 'thief' && c.d === 5, () => 'It ends at Saturday reset. Awakening Shards and Recruit Tickets first, resources last']
];
const adFalc = c => (AD[c.d].doNow || []).some(t => /Falcon Quests/.test(t)); // Falcon days: the duel counts Falcon Quests (Mon, Wed, Fri)
const CK_OPEN = { leadtab: 'lead', evtab: 'events' };
const RD_GUIDE = { Train: 'ladder' }, CK_GUIDE = { promote: 'ladder', shops: 'shops', celia: 'celia', pandemic: 'pandemic', thief: 'one-hero-rally', thiefshop: 'thief-shop', blight: 'demon-blight', wblight: 'rally-guide', dwarf: 'dwarven-mine', bazaar: 'strange-bazaar', falcap: 'falcon-quests', falc: 'falcon-quests' }; // Blue, 21 Dec: "link to the ladder troop training guide"; 28 Dec: "when it says check the shops in the tasks, make it have a link to the shop guide"
const CK_TIPS = { arena1: 'Do half near the start of the day and half near the end. When Triangular Arena is on instead, it’s 30 challenges a day.', cheese: 'Set it the day after it runs.', covert: 'Set timers so you can claim on time.', plunder: 'Plunders on our KvK opponent’s server count for KvK points.', donate: 'Alliance tech donations help everyone’s research.',
  // Blue, 23 Dec: "make sure you put as the tip, in order for a squad to garrison after you’ve ticked it - you must keep that squad at your sanctuary. don’t send it out to gather if you need reinforcements"
  exped: 'New rounds start on Sunday, Tuesday and Thursday at reset',
  gather: 'For a squad to garrison after you’ve ticked it, you must keep that squad at your sanctuary. Don’t send it out to gather if you need reinforcements' };
function checkItems(c) {
  const lead = isLead(), kvk = !noKvk(c), at = new Map(CK_PLACE.map((p, i) => [p[0], i]));
  // Blue, 28 Dec: "when i tick claim falcon quests can u do the timed thing for every 6 hrs": on Falcon days the duel's Claim row is the 6-hour timer
  // Blue, 29 Dec: no Falcon Quests timer on the other days either (they get 'Check your Falcon Quest capacity')
  const cyRows = CYC.filter(cy => CYC_CK[cy[0]] && cy[0] !== 'falc').map(cy => ['timed', cy[0], CYC_CK[cy[0]]]); // the repeating timers (Stamina, Tavern…)
  return [...TASKS, ...CK_NEW, ...cyRows].filter(([, id, , cond]) => !CK_GONE.has(id) && (!cond || cond(c))).map(([g0, id, txt, , det]) => {
    const pl = CK_PLACE[at.get(id)], g = pl ? (pl[1] === 'kvk' && !kvk ? 'gen' : pl[1]) : g0 === 'timed' ? 'timed' : CK_OLDG[g0] || 'gen'; // no KvK this week: those go under General
    let name = (pl && pl[2]) || txt;
    // Blue, 27 + 29 Dec: new Expedition rounds start Sunday, Tuesday and Thursday at reset ("expedition started again today")
    if (id === 'exped' && [0, 2, 4].includes(c.d)) name = 'New Expedition round today: complete your levels';
    if (id === 'plunder' && kvk) { let ks = ''; try { ks = String(planWeek(c.srv, planWkM(c.k)).kvs || '').replace(/\D/g, ''); } catch (e) {} if (ks) name = `Plunder 4 caravans from server ${ks}`; }
    const d = id === 'arena1' ? (triOn(c.srv, c.k) ? 'Triangular Arena is on, so it’s 30 challenges today' : '10 battles a day') : det ? det(c) : '';
    const cy = cyOf(id), tip = [d, CK_TIPS[id] || ''].filter(Boolean).join('. ');
    return { g, id, name, tip: tip || (cy ? ' ' : ''), cy, o: at.has(id) ? at.get(id) : 999 };
  }).concat((AD[c.d].doNow || []).map((t, i) => /Falcon Quests/.test(t)
    ? { g: 'ad', id: 'falc', name: t, cy: cyOf('falc'), tip: 'They come back every 6 hours, so claim again when this unticks. Claim them all again 30 minutes before reset', o: (at.get('minister') || 0) + (i + 1) / 100 }
    : { g: 'ad', id: 'ad' + (i + 1), name: t, tip: '', dd: adDD(c, t), o: (at.get('minister') || 0) + (i + 1) / 100 }),
    // Blue, 28 Dec: "on mondays after a certain day, we can open epigraph chests. on 376 we can" (EPI_SRV in p10)
    c.d === 1 && EPI_SRV.includes(c.srv) ? [{ g: 'ad', id: 'adepi', name: 'Open your Epigraph Chests', tip: EPI_TXT, o: (at.get('minister') || 0) + 0.095 }] : [], sbRows(c))
    .filter(x => x.g !== 'lead' || lead).sort((a, b) => a.o - b.o);
}
// test hook (t/live.mjs): the plunder row's name with a KvK server put in This week, then put back
window.bhqPlunderTest = ks => { const f = FS[SET.srv]; if (!f) return 'no feed'; f.docs = f.docs || {}; const old = f.docs.week, k = planWkM(today()), w = JSON.parse(JSON.stringify((old && old.v && old.v.w) || {}));
  w[k] = Object.assign({}, w[k], { kvs: ks, nokvk: false }); f.docs.week = { v: { w }, rev: old ? old.rev : 1 };
  try { const x = checkItems(ctx(today())).find(r => r.id === 'plunder'); return x ? x.name : 'no row'; } finally { if (old) f.docs.week = old; else delete f.docs.week; } };
window.bhqCkTest = k => { const c = ctx(k); return { wt: c.ev.wt, ids: checkItems(c).map(x => x.id) }; }; // test hook: a day's checklist row ids on this alliance
function checklistCard(c) {
  const items = checkItems(c), isOn = x => x.cy ? cyOn(x.cy) : tick(c.k, x.id), done = items.filter(isOn).length, all = !!DEV.tipsOn;
  const jobs = dayJobs(c, { den: c.srv === '376' }).filter(j => !CANYON_JOB.test(j)); // Canyon's Edit Troop line is under 'Before you log off'
  const grp = CK_GROUPS.map(([g, label]) => { const xs = items.filter(x => x.g === g); if (!xs.length) return '';
    return `<div class="lbl"><span class="lbn">${label}</span>${ckGroupX(c, g)}</div>${xs.map(x => { const on = isOn(x), show = all || openTip === x.id, nx = x.cy && on ? cyNext(x.cy) : 0;
      return `<div class="ck${on ? ' done' : ''}">${x.cy && !on && DEV.alarm && IOS && !DEV.tbuzz && (DEV.ckal || []).includes(x.cy[0]) ? `<a class="cb" href="#" data-ck="${x.id}" data-ckal="1" aria-pressed="false" aria-label="Not done: ${esc(x.name)}"></a>` : `<button class="cb" data-ck="${x.id}" aria-pressed="${on}" aria-label="${on ? 'Done' : 'Not done'}: ${esc(x.name)}">${on ? '✓' : ''}</button>`}<div class="ckb">${CK_OPEN[x.id] ? `<button class="lk ckt" data-ckopen="${x.id}|${CK_OPEN[x.id]}">${esc(x.name)} →</button>` : `<span class="ckt">${esc(x.name)}</span>`}${x.dd ? `<div class="small ckp ckdd">✨ <span>Double points</span> <span>${esc(x.dd)}</span></div>` : ''}${nx ? `<div class="small muted ckp ckcy">⏱️ Ready again <span>${esc(tWhen(nx))}</span> · <span>${inTxt(nx - now())}</span> ${alarmBtn(nx, tmName(x.cy[1] + ' ready', SET.srv))}</div>` : ''}${CK_GUIDE[x.base || x.id] ? ` <button class="chip gbtn gch" data-guide="${CK_GUIDE[x.base || x.id]}">📘 Guide</button>` : ''}${x.tip ? `${show ? `<div class="small muted ckp">${esc(x.tip.trim())}${x.cy ? `${x.tip.trim() ? ' ' : ''}<span>Every ${x.cy[2]} hours. Tick it when you’ve done it: it unticks itself when it’s ready again and pings your phone.</span>${x.cy[3] && !/^every/.test(x.cy[3]) ? ` (<span>${esc(x.cy[3])}</span>)` : ''}` : ''}${ONLINE ? ` <button class="lk" data-askhelp="${esc(x.name)}">Ask for help</button>` : ''}</div>` : ''}` : ''}</div>${x.tip && !all ? `<button class="ti" data-tip="${x.id}" aria-expanded="${show}" aria-label="Tip">${show ? '–' : 'i'}</button>` : ''}</div>`; }).join('')}`; }).join('');
  return `<section class="card"><h2>✅ Today’s checklist <small>${done} of ${items.length} done</small></h2>
${jobs.length ? `<ul class="plain jobs">${jobs.map(j => `<li>${esc(j)}</li>`).join('')}</ul>` : ''}${grp}
<label class="kp" style="margin-top:10px"><input type="checkbox" data-tipson ${all ? 'checked' : ''}> Always show tips</label>
${CYM ? `<p class="small tmsg">${esc(CYM)}</p>` : ''}<p class="note">Ticks are saved on this phone and clear at reset.</p><p class="note">${!tmOnline() ? 'The ones with a ⏱️ countdown untick themselves when they’re ready again.' : DEV.push && DEV.push.on ? 'The ones with a ⏱️ countdown untick themselves when they’re ready again and ping your phone.' : 'The ones with a ⏱️ countdown untick themselves when they’re ready again. Turn on notifications in 👤 Me to get a ping.'}</p></section>`;
}

// ---------- calendar files (.ics) ----------
const icsT = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const icsEsc = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
function icsFile(evs) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Blues HQ//EN', 'CALSCALE:GREGORIAN'];
  evs.forEach((e, i) => (e.s = +e.s, L.push('BEGIN:VEVENT', `UID:${e.s}-${i}-${SET.srv}@blues-hq`, `DTSTAMP:${icsT(now())}`, `DTSTART:${icsT(e.s)}`, `DTEND:${icsT(e.s + (e.mins || 30) * 6e4)}`, `SUMMARY:${icsEsc(e.n)}`), (e.alarms || [10]).forEach(m => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.n)}`, m ? `TRIGGER:-PT${m}M` : 'TRIGGER:PT0S', 'END:VALARM')), L.push('END:VEVENT')));
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
function saveIcs(evs, name) {
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([icsFile(evs)], { type: 'text/calendar' })); a.download = name + '.ics'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  catch { msg = 'Calendar files can’t be saved here. Open Blue’s HQ in your phone’s browser to add reminders.'; render(); }
}
function myCaravanEvs() { const m = myAcc(), cfg = SRV[SET.srv], t = today(); return ((m && m.car && m.car.days) || []).filter(k => k >= t).map(k => ({ s: +at(k, pickH(cfg)), n: `🐪 Caravan: you’re coachman (${cfg.al})`, mins: 20 })); }

// ---------- Notices (home) ----------
function soonList(c, hrs) {
  const out = [];
  for (let i = 0; i < 2; i++) { const k = add(c.k, i); for (const r of events(c.cfg, k).rows) { const ms = at(k, r.h) - now(); if (ms > -15 * 6e4 && ms < hrs * 3600e3) out.push({ k, r, ms }); } }
  return out.sort((a, b) => a.ms - b.ms);
}
function noticesView(c) {
  const a = myAl(), m = myAcc(), notes = (a && a.notes) || [];
  const blue = notes.map(n => `<section class="card note-b${n.urgent ? ' urgent' : ''}"><div class="eyebrow">${n.urgent ? '❗ Urgent · ' : ''}from Blue${n.date ? ` · ${fd(n.date)}` : ''}</div>${n.title ? `<h2>${esc(n.title)}</h2>` : ''}<p style="margin:0;white-space:pre-line">${esc(n.text)}</p></section>`).join('');
  const soon = soonList(c, 3);
  const soonHtml = soon.length ? `<section class="card"><h2>⏰ Starting soon</h2><ul class="ev">${soon.map(x => `<li>${tp(x.k, x.r.h, x.k !== c.k)}<span><b>${x.r.e} ${esc(x.r.n)}</b></span><span class="cd">${x.ms > 0 ? 'in ' + inTxt(x.ms) : 'now'}${alarmBtn(now() + x.ms, x.r.e + ' ' + x.r.n)}</span></li>`).join('')}</ul></section>` : '';
  const duel = `<section class="card hero mini"><div class="eyebrow">Alliance Duel (League) · ${DF[c.d]}</div><div class="theme">${esc(c.ad.theme)}</div><div class="muted small">${esc(c.ad.sub)}</div>${c.ad.doNow.length ? `<p class="small" style="margin:8px 0 0">${c.ad.doNow[0]}</p>` : ''}<button class="btn alt sm" data-tab="today" style="margin-top:10px">Today’s full plan</button></section>`;
  const you = m ? youCard(c) : '';
  const empty = !blue && !soon.length ? '<p class="small muted" style="margin:0 2px 10px">No urgent notices right now.</p>' : '';
  if (ONLINE) { const top = postsTop(); return (net ? `<div class="banner">You’re offline, so this is your saved copy. <button class="lk" data-refresh>Try again</button></div>` : '') + top + blue + installCard() + (!top && !blue && !soon.length ? '<p class="small muted" style="margin:0 2px 10px">No urgent notices right now.</p>' : '') + you + soonHtml + duel + postsMore() + composerCard(); }
  return blue + installCard() + empty + you + soonHtml + duel;
}

// ---------- Home Screen app ----------
const ON_WEB = /(^|\.)github\.io$/.test(location.hostname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const STANDALONE = (() => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch { return false; } })();
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let instEv = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; if (S) render(); });
if (ON_WEB && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
// A Home Screen app can stay open for days, so it never saw the day's update (Blue, 24 Dec: "it didn’t fix it. the battle builder
// link still opens as the github link for me"). When the app comes back to the screen, or every 30 min, it checks ver.json and
// reloads itself if there's a newer build. Never while something is being typed, and only once for each build.
async function updCheck() {
  if (!ON_WEB || document.hidden || !APP || !APP.built) return;
  const el = document.activeElement; if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
  try {
    const v = await (await fetch('ver.json?x=' + Date.now(), { cache: 'no-store' })).json(), b = +(v && v.built) || 0;
    if (b > APP.built && sessionStorage.getItem('bhq.reload') !== String(b)) { sessionStorage.setItem('bhq.reload', String(b)); location.reload(); }
  } catch {}
}
if (ON_WEB) { document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); }); setInterval(updCheck, 30 * 60e3); setTimeout(updCheck, 8000); }
function installCard() {
  if (!ON_WEB || STANDALONE || DEV.inst) return '';
  const how = IOS ? ' In Safari, tap <b>Share</b> (the square with an arrow), then <b>Add to Home Screen</b>.' : instEv ? '' : ' In Chrome, tap <b>⋮</b>, then <b>Add to Home screen</b> or <b>Install app</b>.';
  return `<section class="card inst"><h2>📲 Put Blue’s HQ on your Home Screen</h2><p class="small" style="margin:0 0 10px">It opens like an app and keeps you logged in. Notifications will need it too.${how}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${instEv ? '<button class="btn sm" id="inst">Install</button>' : ''}<button class="btn alt sm" id="instx">Not now</button></div></section>`;
}

// ---------- roles ----------
function rolesCard() {
  const a = myAl(); if (!a || !a.leaders) return '';
  const byRole = {}; a.leaders.forEach(([n, r, t]) => { const k = t || (r === 'R5' ? 'R5' : 'R4'); (byRole[k] = byRole[k] || []).push(n); });
  const order = ['R5', ...Object.keys(ROLE_INFO).filter(k => k !== 'Council'), 'R4', 'Council'].filter(k => byRole[k]);
  const row = k => { const info = ROLE_INFO[k]; return `<details class="role"><summary><span class="re">${ROLE_E[k] || (k === 'R5' ? '👑' : '🛡️')}</span><b>${k === 'R5' ? 'Leader (R5)' : k === 'R4' ? 'R4' : esc(k)}</b><span class="rn">${byRole[k].map(esc).join(', ')}</span></summary>${info ? `<ul class="plain small">${info.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="small muted" style="margin:6px 0 0">${k === 'R4' ? 'Leaders without a set role yet.' : 'Runs the alliance.'}</p>`}</details>`; };
  return `<section class="card"><h2>🧭 Who does what</h2>${order.map(row).join('')}<p class="note">Tap a role to see what they look after. Ask them first for anything in their area.</p></section>`;
}
function myRoleCard() {
  const m = myAcc(); if (!m || !m.title || !ROLE_INFO[m.title]) return '';
  return `<section class="card you"><h2>${ROLE_E[m.title] || ''} Your role: ${esc(m.title)}</h2><ul class="plain">${ROLE_INFO[m.title].map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
}

// ---------- tutorial and help ----------
const SPK = { blue: ['art/blue.webp', 'Blue'], rat: ['art/rat.webp', 'Sir Cheddar'], cheer: ['art/blue-cheer.webp', 'Blue'] };
const TUT = [
  ['blue', 'Welcome to Blue’s HQ!', 'Hi, I’m Blue! This is our alliance’s home base. Sir Cheddar, my royal rat, will show you around. Everything here is for your own account and alliance.'],
  ['rat', '🏠 Put it on your Home Screen', 'iPhone: open this page in Safari, tap Share (the square with the arrow), then Add to Home Screen. Android: tap ⋮ in Chrome, then Add to Home screen or Install app. Then open Blue’s HQ from its icon, like any app.'],
  ['blue', '🔔 Turn on notifications', 'Open the app from your Home Screen icon, go to 👤 Me → 🔔 Notifications, tap Turn on and press Allow. Then pick what you want: urgent notices, your caravan turn, Cheese Thief and more. On iPhone this only works from the Home Screen icon.'],
  ['rat', '📣 Notices first', 'Each time you open the app, Notices shows anything urgent, what’s just for you today, and what starts soon.'],
  ['blue', '☀️ Today', 'Tap the buttons at the top: ✅ My day for your checklist and the time until reset, ⏱️ Timers for your timers, ⚔️ AD & SB for the AD plan and speedup rounds. Tap ⓘ on a checklist line for a tip.'],
  ['rat', '📅 Events', 'Tap the buttons at the top: 📍 Today for sign-ups and today’s events, 🗓️ Week for the whole week, 🏆 Levels for event levels and ratings.'],
  ['blue', '🛡️ Alliance', 'The caravan, the Elixir teams, alliance tech and 🎁 gift codes, each under its own button at the top.'],
  ['rat', '👤 Me', 'Your account, main squad and tips. Times show in server time; tap 🕒 at the top to switch to your own time.'],
  ['rat', '📮 Mailbox and alerts', 'In Me you can send Blue an idea, ask the leaders for help, or make a private Safe House report. You can also turn on notifications and pick what you get.'],
  ['cheer', '❓ Need help?', 'Tap ? at the top any time to see this again. Have fun, and see you in AD!']
];
// the quick tour: the must-dos, then one card for where things are
const TUTQ = [TUT[0], TUT[1], TUT[2],
  ['rat', '🗺️ Where things are', '📣 Notices: urgent news and what’s on. ☀️ Today: your checklist, timers and the AD plan. 📅 Events: today’s events and the week ahead. 🛡️ Alliance: caravan, Elixir, tech and gift codes. 👤 Me: your account, mailbox and notifications.'],
  TUT[TUT.length - 1]];
// the leaders' tour (Blue, 21 Dec: "can u also add a leader tutorial"): on a leader's first visit to the Leaders tab, and from 🎓 Tour there
const TUTL = [
  ['blue', 'Welcome, leader!', 'This tab is where we run the alliance together. It’s shared live: what you change, the other leaders see. 🗓️ This week sits at the top: fill it in every Monday so the posts are right.'],
  ['rat', '✅ Today', 'Today’s leader jobs and who’s on each one. Tick a job when it’s done. If you do someone else’s, it shows as you helping out, never as them falling behind.'],
  ['blue', '📮 Mailbox', 'Help requests from members land here for you to answer. Ideas, guides and private Safe House reports go to Blue; you only see their topic.'],
  ['rat', '🧭 Roles', 'Who does what in leadership. Only Blue changes roles, but you can suggest a change for Blue to sign off.'],
  ['blue', '🐪 Caravan', 'Plan the coachmen for the week, re-pick if someone’s offline, mark no-shows and save the picture to post. Members see it on their Me and Today tabs straight away.'],
  ['rat', '🧪 Elixir', 'Team builder: sign-ups, poll votes and the best times, then Team A and B with positions. Games & results: team sheets to post, results and no-shows.'],
  ['blue', '💾 Saving', 'Changes save for everyone a few seconds after your last tap. The bar at the bottom has Undo and Save now. If two leaders save at once, the app says so and loads the newer one.'],
  ['rat', '📣 Posts', 'Today’s posts, ready to copy as a notice, a Discord message or a mail. Tick each one when it’s posted so nobody posts it twice.'],
  ['blue', '🧑‍🏫 Who needs help and Roster', 'Who’s falling behind, with real steps and a DM ready to send. Roster has everyone’s might, squads and activity.'],
  ['cheer', '📊 Stats and 🏛️ Tech', 'How the alliance is growing, top donors, and the alliance tech to research next. Tap 🎓 Tour on this tab any time to see this again.']
];
const CHANGES = [{ v: 'Live', date: '2026-12-21', items: ['Log in once and stay logged in', 'Posts from Blue and the leaders on Notices', 'Server news, plus ROGUE for DEN', 'Pick your Cheese Thief', 'Mailbox: ideas, help, Safe House, guides', 'Phone notifications you choose', 'Change your username, PIN and picture', 'Roles set by Blue'] }, { v: 'Phase 1', date: '2026-12-21', items: ['New name: Blue’s HQ', 'Notices open first', 'Every speedup round with hours to the next one', 'Minister timing helper', 'Prep for tomorrow', 'Short daily checklist with tips', 'Calendar reminders', 'This tour'] }];
function tutView() {
  if (tut < 0) return '';
  const T = tutSet === 'l' ? TUTL : tutSet === 'q' ? TUTQ : TUT; if (!T[tut]) { tut = -1; return ''; }
  const [who, h, p] = T[tut], last = tut === T.length - 1, [img, name] = SPK[who];
  return `<div class="tut" role="dialog" aria-modal="true" aria-labelledby="tuth"><div class="tutc"><div class="tutp"><img src="${img}" alt="" width="64" height="64"><b>${esc(name)}</b></div><h2 id="tuth">${esc(h)}</h2><p>${esc(p)}</p>
${tut === 0 && tutSet !== 'l' ? `<div class="tutq"><button class="btn sm${tutSet === 'q' ? '' : ' alt'}" data-tutset="q" aria-pressed="${tutSet === 'q'}">⚡ Quick tour (${TUTQ.length} steps)</button><button class="btn sm${tutSet === 'q' ? ' alt' : ''}" data-tutset="m" aria-pressed="${tutSet !== 'q'}">📖 Full tour (${TUT.length} steps)</button></div>` : ''}
${last && tutSet !== 'l' ? `<details class="small"><summary>What’s new</summary>${CHANGES.map(x => `<p style="margin:6px 0 2px"><b>${esc(x.v)}</b> · ${fd(x.date)}</p><ul class="plain">${x.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}</details>` : ''}
<div class="tutn"><span class="small muted">${tut + 1} / ${T.length}</span><span>${tut ? '<button class="btn alt sm" data-tut="back">Back</button>' : '<button class="btn alt sm" data-tut="done">Skip</button>'}<button class="btn sm" data-tut="${last ? 'done' : 'next'}">${last ? 'Let’s go' : 'Next'}</button></span></div></div></div>`;
}
