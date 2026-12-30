// ---------- Leaders' duty board (Blue, 20 Dec): today's leader jobs, who owns each one, who's on it and what's done ----------
// Jobs come from the role duties plus today's events. Leaders tap a job to say "I'll do it" or "Done". Anyone can help out:
// it then reads "X is helping out", never as someone falling behind. Only Blue sees the history (op 'dutyhist'), with a search.
const DJ = (id, role, e, t, more, auto) => ({ id, role, e, t, more, auto });
function dutyJobs(c) {
  const ev = c.ev, has = n => ev.tags.some(t => t.n.startsWith(n)) || ev.rows.some(r => r.n.startsWith(n)), tag = n => ev.tags.find(t => t.n.startsWith(n));
  const timed = ev.rows.map(r => `${tx(c.k, r.h)} ${r.n}`).join(', ');
  const j = [
    DJ('mail', 'manager', '📮', 'Daily mail and notice', 'Post the daily mail at reset and pin today’s notice. 📣 Posts has them ready to copy.', autoJob('mail')),
    DJ('remind', 'manager', '🔔', 'Event reminders', timed ? `Today: ${timed}. Remind in ${dcOn('events') ? 'mail and notices' : 'mail, Discord and notices'} before each one.` : 'Nothing timed today. Remind people about today’s events in chat.', autoJob('remind')),
    DJ('car', 'goddess', '🐪', 'Caravan coachman', `The coachman is picked at ${pickTxt(c.cfg, c.k)} server time. Check 🐪 Caravan, post who it is and mark no-shows.`, autoJob('car')),
    DJ('recruit', 'recruiter', '👋', 'Welcome new members', 'Accept applications, welcome each new member, explain the rules and share the Discord. Be around in kingdom chat.', autoJob('recruit')),
    DJ('rally', 'progresstracker', '⚔️', 'Rallies and AD points', 'Watch rallies through the day. If someone isn’t rallying right, check in kindly. Keep an eye on AD points.'),
    DJ('diplo', 'diplomat', '🕊️', 'Plunders, attacks and server news', 'Follow up any plunders or attacks on us, and catch up on server chat and Discord.'),
    DJ('tech', 'shapeshifter', '🏛️', 'Alliance tech and donations', `Check the tech being researched and remind people to donate. Encourage daily rallies.${techNextTxt()} Leaders → 🏛️ Tech keeps the levels.`, autoJob('tech')),
    DJ('chat', 'guide', '💬', 'Questions in chat and notices', 'Answer questions in alliance chat, repost guides when needed and remove old notices. Shout out good effort.'),
  ];
  if (c.cheese) j.push(DJ('cheese', 'goddess', '🧀', 'Cheese Thief', 'Lead the rallies at 16:00 and 22:00 server time. Main squad until the damage target, then one weak hero for the offliners.', autoJob('cheese')));
  if (has('Hunt Battle')) j.push(DJ('hunt', 'goddess', '🎯', 'Hunt Battle', 'Organise and lead the Hunt Battle.'));
  if (has('Undead Siege')) j.push(DJ('siege', 'goddess', '🧟', 'Undead Siege', 'Organise and lead the Undead Siege.'));
  const solo = ['Gold Thieves', 'Pandemic Experience', 'Celia'].filter(has);
  if (solo.length) j.push(DJ('solo', 'goddess', '🎪', 'Solo events', `On today: ${solo.join(', ').replace('Celia', 'Celia’s Hunting Day')}. Remind people and see who’s joining.`));
  const cc = tag('Canyon Conquest'); if (cc) j.push(DJ('canyon', 'godofwar', '🏜️', `Canyon Conquest${cc.note ? ` (${cc.note})` : ''}`, cc.note === 'sign-ups' ? 'Get the sign-ups in today.' : 'Run today’s round and keep the team on track.'));
  const ex = tag('Elixir Scramble'); if (ex) j.push(DJ('elixir', 'godofwar', '🧪', `Elixir Scramble ${ex.note ? `(${ex.note})` : ''}`.trim(), 'Chase sign-ups and set the teams in 🧪 Elixir.', autoJob('elixir')));
  if (c.d === 6) j.push(DJ('kvk', 'godofwar', '🏰', 'KvK battle', 'Share the plan and keep the alliance together for the battle.'));
  const gs = allG().filter(g => g.ev.some(x => has(x)));
  if (gs.length) { const gj = DJ('guides', 'guide', '📘', `Post the ${gs.length > 1 ? 'guides' : 'guide'} for today`, `Repost ${gs.map(g => g.t).join(', ')} in notices and Discord so everyone has it before the event.`); gj.g = gs; j.push(gj); }
  return j;
}
let dOpen = '', dHist = null, dq = '', dMsg = '';
function dutyView() {
  const c = ctx(today()), R = rolesDoc(), f = F() || {}, rows = f.duty || [], me = S.u, nm = u => R.names[u] || u;
  const jobs = dutyJobs(c), mine = new Set(((S.jobs || {})[SET.srv]) || []);
  const st = j => { const r = rows.filter(x => x.task === j.id), owners = R.who[j.role] || [], help = u => owners.length && !owners.includes(u);
    const done = r.find(x => x.state === 'done'), on = r.filter(x => x.state === 'mine');
    const who = x => `${esc(x.who || nm(x.username))}${help(x.username) ? ' is helping out 🩵' : ''}`;
    return { done: !!done, on, txt: done ? `Done ✓ ${esc(r.filter(x => x.state === 'done').map(x => x.who || nm(x.username)).join(', '))}${help(done.username) ? ' (helping out 🩵)' : ''}` : on.length ? on.map(x => `${who(x)}${help(x.username) ? '' : ' is on it'}`).join(' · ') : '', mineOn: r.some(x => x.username === me && x.state === 'mine'), mineAny: r.some(x => x.username === me) }; };
  const list = jobs.map(j => ({ j, s: st(j) })).sort((a, b) => (a.s.done - b.s.done) || ((mine.has(b.j.role) ? 1 : 0) - (mine.has(a.j.role) ? 1 : 0)));
  const nDone = list.filter(x => x.s.done).length;
  const def = id => R.defs.find(d => d.id === id);
  const rowH = ({ j, s }) => { const d = def(j.role), owners = (R.who[j.role] || []).map(nm), o = dOpen === j.id;
    return `<div class="dj${s.done ? ' done' : ''}${mine.has(j.role) ? ' mine' : ''}"><button class="djh" data-dopen="${j.id}" aria-expanded="${o}"><span class="dje">${s.done ? '✅' : j.e}</span><span class="djt"><b>${esc(j.t)}${j.auto ? ' <span class="djauto" title="Partly automatic">🤖</span>' : ''}</b><span class="small muted">${d ? `${roleE(d.name)} ${esc(d.name)}${owners.length ? ': ' + owners.map(esc).join(', ') : ''}` : 'Anyone'}</span>${s.txt ? `<span class="small djs">${s.txt}</span>` : ''}</span><span class="djc">${o ? '▴' : '▾'}</span></button>
${o ? `<div class="djb"><p class="small" style="margin:0 0 8px">${esc(j.more)}</p>${j.auto ? `<p class="pw small djap">🤖 <b>Already automatic:</b> ${esc(j.auto)}</p>` : ''}<div class="chips">${(j.g || []).map(g => `<button class="chip gbtn" data-guide="${g.id}">📘 ${esc(g.t)}</button>`).join('')}${s.done ? (s.mineAny ? `<button class="chip gbtn" data-dset="${j.id}|">↩︎ Not done yet</button>` : '') : `${s.mineOn ? `<button class="chip gbtn" data-dset="${j.id}|">Not me after all</button>` : `<button class="chip gbtn" data-dset="${j.id}|mine">🙋 I’ll do it</button>`}<button class="chip gbtn on" data-dset="${j.id}|done">✓ Done</button>`}</div></div>` : ''}</div>`; };
  const king = S.role === 'king';
  return `<section class="card"><h2>✅ Today’s duties <small>${esc(SRV[SET.srv].al)} · ${nDone} of ${list.length} done</small></h2><div class="dbar"><span style="width:${list.length ? Math.round(nDone / list.length * 100) : 0}%"></span></div>
<div class="djl">${list.map(rowH).join('')}</div><p class="note">Tap a job for details. 🤖 marks jobs the app already does part of, so you only do the rest. Anyone can pick up a job, so jump in if you see one open.</p>${dMsg ? `<p class="err">${esc(dMsg)}</p>` : ''}${king ? `<button class="btn alt sm" data-dhist style="margin-top:8px">📜 History (only you see this)</button>` : ''}</section>${king && dHist ? dutyHist() : ''}`;
}
function dutyHist() {
  const q = dq.trim().toLowerCase(), J = {};
  for (const r of dHist) { const k = r.day + '|' + r.srv; (J[k] = J[k] || []).push(r); }
  const days = Object.keys(J).sort().reverse(), lab = id => { const j = dutyJobs(ctx(today())).find(x => x.id === id); return j ? j.t : (typeof planLab === 'function' && planLab(id)) || id; };
  const hit = r => !q || [r.who, r.username, lab(r.task), r.task, r.day, SRV[r.srv] ? SRV[r.srv].al : r.srv].some(x => String(x || '').toLowerCase().includes(q));
  const out = days.map(k => { const rs = J[k].filter(hit); if (!rs.length) return ''; const [day, srv] = k.split('|');
    return `<details class="role"${q ? ' open' : ''}><summary><b>${fd(day)}</b><span class="rn">${esc(SRV[srv] ? SRV[srv].al : srv)} · ${rs.filter(r => r.state === 'done').length} done</span></summary><ul class="plain small">${rs.map(r => `<li>${r.state === 'done' ? '✅' : '🙋'} <b>${esc(r.who || r.username)}</b> · ${esc(lab(r.task))}${r.helping ? ' · helping out' : ''}${r.set_by && r.set_by !== r.username ? ` · ticked by ${esc(r.byn || r.set_by)}` : ''}</li>`).join('')}</ul></details>`; }).join('');
  return `<section class="card"><h2>📜 Duty history <small>last 90 days</small></h2><input type="search" class="srch" id="dq" data-dq placeholder="Search a name, job or date" value="${esc(dq)}"><div style="margin-top:8px">${out || '<p class="muted small">Nothing found.</p>'}</div></section>`;
}
function onClick3(b) {
  const d = b.dataset;
  if (d.dopen) { dOpen = dOpen === d.dopen ? '' : d.dopen; render(); return true; }
  if (d.dset) { const [task, state] = d.dset.split('|'); dMsg = ''; act(async () => { const r = await api('dutyset', { srv: SET.srv, task, state }); const f = F(); if (f) f.duty = r.duty; }, m => { dMsg = m; }); return true; }
  if ('dhist' in d) { if (dHist) { dHist = null; render(); return true; } act(async () => { dHist = (await api('dutyhist')).rows || []; }, m => { dMsg = m; }); return true; }
  return false;
}
function onInput3(e) { if ('dq' in e.target.dataset) { dq = e.target.value; render(); return true; } return false; }

// ---------- Guides: Blue's Clues guides only (Blue, 20 Dec: "don't add any guides that aren't blues clues") ----------
// Images live in site/guides (name.jpg + name-t.webp thumbnail; big WebP pictures stay black on some iPhones, Blue 22 Dec). ev = event names that
// link to the guide, cat = category (GCAT), d = picture hash so the same picture never shows twice.
const GUIDES = [
  { id: 'elixir-signup', t: 'Elixir Scramble: how to sign up', e: '🧪', ev: ['Elixir Scramble'], cat: 'events', d: '4e0fc5e5a1abcbb9' },
  { id: 'elixir-team', t: 'Elixir Scramble: team plan', e: '🧪', ev: ['Elixir Scramble'], cat: 'events', d: '66661798182bcd39' },
  { id: 'canyon', t: 'Canyon Conquest: how to sign up', e: '🏜️', ev: ['Canyon Conquest'], cat: 'events', d: '69452d3db9272c1e' },
  { id: 'crystal', t: 'Crystal Cluster Valley', e: '💎', ev: ['Crystal Cluster'], cat: 'events', d: 'ed434747674b4f57' },
  { id: 'hunt', t: 'Hunt Battle', e: '🎯', ev: ['Hunt Battle'], cat: 'events', d: '134f474b5d436b27' },
  { id: 'pandemic', t: 'Pandemic Experience', e: '🧬', ev: ['Pandemic Experience'], cat: 'events', d: '5aec94ac88989c94' },
  { id: 'excavation', t: 'Alliance Excavation etiquette', e: '⛏️', ev: ['Excavation'], cat: 'events', d: 'cda6ce88d225869b' },
  { id: 'dwarven-mine', t: 'Dwarven Mine', e: '💰', ev: ['Dwarven Mine'], cat: 'events', d: '1ac6c0c8cbb9e6c4' },
  { id: 'might', t: 'Boost your might', e: '💪', ev: [], cat: 'dev', d: '72b0e699ac888897' },
  { id: 'ladder', t: 'Ladder troop training', e: '🪜', ev: [], cat: 'dev', d: 'ea8e909292be5451' },
  { id: 'shops', t: 'Shops: what to buy first', e: '🛍️', ev: [], cat: 'dev', d: '472b252b2b072a05' },
  { id: 'alliance-research', t: 'Alliance tech', e: '⭐', ev: [], cat: 'lead', d: '1a2b562a57575595' }, // Blue, 28 Dec: "alliance tech guide should go into r4 guides"
  { id: 'curios', t: 'Curios', e: '🏺', ev: [], cat: 'dev', d: '16571356154b2e2f' },
  // Blue's new ones (23 Dec, "i’m making all the missing guides now"); their text is the ready-made description with the same id (GDESC)
  { id: 'origin-of-the-curse', t: 'Origin of the Curse', e: '🔮', ev: ['Origin of the Curse'], cat: 'events', d: '175733ab23660b2b' },
  { id: 'kingdom-war-points', t: 'Kingdom War: how to earn points', e: '⚔️', ev: [], cat: 'kvk', d: '0aabaa9624650534' },
  { id: 'kvk-battle-day', t: 'KvK battle day', e: '🛡️', ev: ['KvK battle'], cat: 'kvk', d: '0a4b1167632b5707' },
  { id: 'celia', t: 'Celia’s Hunting Day', e: '🏹', ev: ['Celia’s Hunting Day'], cat: 'events', d: '0e492dcd554d3d3d' },
  { id: 'royal-city', t: 'Royal City Scramble', e: '👑', ev: ['Royal City Scramble'], cat: 'events', d: 'f3abaa16434e163e' },
  { id: 'canyon-lanes', t: 'Canyon lanes', e: '🗺️', ev: [], cat: 'lead', d: '5b57090b2b4b0757' },
  { id: 'strange-bazaar', t: 'Strange Bazaar', e: '🪙', ev: [], cat: 'events', d: '9e2f2125242d574f' },
  { id: 'surprise-encounter', t: 'Surprise Encounter', e: '🎁', ev: [], cat: 'events', d: '732b575664654e1d' },
  { id: 'epigraphs', t: 'Raven Epigraphs', e: '🐦‍⬛', ev: [], cat: 'squad', d: '0f2b25574b2a2351' },
  // Blue's 27 Dec batch (posted to both Discords the same day; she approved all 19 on a card)
  { id: 'quiz-of-wisdom', t: 'Quiz of Wisdom', e: '🦉', ev: ['Quiz of Wisdom'], cat: 'events', d: '322b63490d0d1917' },
  { id: 'wandering-phantom', t: 'Wandering Phantom', e: '👻', ev: ['Wandering Phantom'], cat: 'events', d: '0faa2b2b293f5524' },
  { id: 'expedition', t: 'Expedition', e: '🗺️', ev: ['Expedition'], cat: 'events', d: '0e17795a63396f26' },
  { id: 'undead-siege', t: 'Undead Siege', e: '🧟', ev: ['Undead Siege'], cat: 'events', d: '32ab9596754e890e' },
  { id: 'one-hero-rally', t: '1 hero rally', e: '🤝', ev: ['Thief Hunt', 'Pandemic Experience'], cat: 'events', d: '4fab23cb39911a1e' },
  { id: 'canyon-conquest', t: 'Canyon Conquest', e: '🏜️', ev: ['Canyon Conquest'], cat: 'events', d: 'aa2a18290d174a34' },
  { id: 'demon-blight', t: 'Demon Blight', e: '👹', ev: ['Demon Blight'], cat: 'events', d: '0f436b1b2b694d4d' }, // Blue, 30 Dec: made from the 3 damage guides she found
  { id: 'alliance-league', t: 'Alliance League', e: '🏆', ev: ['Alliance Duel'], cat: 'events', d: '3bab352d2d797c7c' },
  { id: 'smart-spending', t: 'Smart spending', e: '💎', ev: [], cat: 'dev', d: '2b2b2b1941154c2d', d2: '0f2b234915133764' },
  { id: 'falcon-quests', t: 'Falcon Quests', e: '🦅', ev: [], cat: 'dev', d: '46ab2b599b278636' }, // 29 Dec: hold them, but claim a few so new ones keep coming (Blue)
  { id: 'squad-f2p', t: 'Free to play plan', e: '⚔️', ev: [], cat: 'squad', d: '3a134531bd593357', d2: '1a57c95325555f37' },
  // Blue's 28 Dec batch (posted to both Discords the same day; she approved all 17 on a card)
  { id: 'gear', t: 'Gear upgrades', e: '🔨', ev: [], cat: 'dev', d: '2e2a2b0b19131b45', d2: '2e3737173599173f' },
  { id: 'gear-workshop', t: 'Gear Workshop', e: '⚒️', ev: [], cat: 'dev', d: 'ae2b2b2b596d150d' },
  { id: 'thief-shop', t: 'Thief Hunt shop', e: '🦁', ev: ['Thief Hunt'], cat: 'events', d: '2aab2b434b1335a9' },
  { id: 'building-priority', t: 'What to build first', e: '🏗️', ev: [], cat: 'dev', d: '8a3991372311132e' },
  { id: 'sanctuary-levels', t: 'Sanctuary levels', e: '🏰', ev: [], cat: 'dev', d: '2b7d5b4b4b4d8a13', d2: '2bfd0f4f4f071317' },
  { id: 'elite-troops', t: 'Elite Troops and T10', e: '🪖', ev: [], cat: 'dev', d: '8e2b191b231e0e06' },
  { id: 'survival-battle', t: 'Survival Battle', e: '⏳', ev: ['Survival Battle'], cat: 'events', d: 'b61f359561495663' },
  { id: 'resources', t: 'Save it or spend it', e: '💎', ev: [], cat: 'dev', d: '5e616919192b2b36' },
  { id: 'healing', t: 'Heal in batches', e: '🩹', ev: [], cat: 'dev', d: '4b2a69aa3db5363e' },
  { id: 'secret-ops', t: 'Covert Ops for badges', e: '🕵️', ev: [], cat: 'dev', d: '337733232b2b141f' },
  { id: 'battle-reports', t: 'Read your battle report', e: '🔎', ev: [], cat: 'dev', d: '0b2a2baa0d5747ac' },
  { id: 'might-march', t: 'Might or march power', e: '💪', ev: [], cat: 'dev', d: '0a2a2e2b8daaaa4d' },
  { id: 'kingdom-roles', t: 'Kingdom roles', e: '👑', ev: [], cat: 'dev', d: 'bb8d25ab199b9e1e' },
  { id: 'elixir-buildings', t: 'Elixir Scramble: how to play', e: '🧪', ev: ['Elixir Scramble'], cat: 'events', d: '339aaa2b2223432e', d2: '33baaa898d91562e' },
  { id: 'treasure-hunter', t: 'Treasure Hunter', e: '🗺️', ev: [], cat: 'dev', d: '1eab2ba913216b33' },
  { id: 'caravans', t: 'Caravans', e: '🎃', ev: [], cat: 'dev', d: '0eaaaa01abab133f' }, // 28 Dec: picture fixed to one alliance caravan a day (Blue)
  // Blue, 28 Dec: "i also have this guide for caravan in general. helpful for the alliance to know as well as the leaders so they can guide"
  { id: 'coachman', t: 'Coachman guide', e: '🐪', ev: [], cat: 'dev', d: '5d0b161ff93b68e1' },
  { id: 'bookmarks', t: 'Bookmark any spot', e: '⭐', ev: [], cat: 'dev', d: '1aabaaaa2b6c1317' },
  // Blue's 28 Dec batch 3 ("post everything, don’t ask (today)"): 4 for everyone, the rally guide (PRSM's Discord and the app only: "don’t post
  // the blues clues version to the den discord, post zuns. but post the blues clues to the app and to prsm"), and 5 leaders' setup guides
  { id: 'joy-multiplied', t: 'Joy Multiplied', e: '🧩', ev: [], cat: 'events', d: '4a2aaa2b3b9c2c05', d2: '1a2aaa29192d36a4' },
  { id: 'rally-guide', t: 'Rally guide', e: '⚔️', ev: ['Thief Hunt', 'Wandering Phantom'], cat: 'events', d: '2f350da996948f66' },
  { id: 'plundering', t: 'Finding good plunders', e: '🗺️', ev: [], cat: 'dev', d: '33aaab9415194d4f', d2: '33119d96119c1ab2' },
  { id: 'ops-claim', t: 'Claim Covert Ops fast', e: '⏱️', ev: [], cat: 'dev', d: '0e743696161d2f3b' },
  { id: 'squad-low', t: 'Low spender plan', e: '💰', ev: [], cat: 'squad', d: '2f0b561593112a2f', d2: '276d55153533531e' },
  // Blue's 28 Dec batch 4 (same "post everything" OK): the rest of the squad plans
  { id: 'squad-warrior', t: 'Warrior squad', e: '⚔️', ev: [], cat: 'squad', d: '1e5656554d647757', d2: '1e6b51d6178b535f' },
  { id: 'squad-ranger', t: 'Ranger squad', e: '🏹', ev: [], cat: 'squad', d: '2b6e4b474d65574e', d2: '2b5451530b1a4795' },
  { id: 'squad-high', t: 'Big spender plan', e: '👑', ev: [], cat: 'squad', d: '2b16965a6bad5f5f', d2: '2b3a2531b6a92e37' },
  { id: 'squad-modes', t: 'Best team for each mode', e: '🥊', ev: [], cat: 'squad', d: '1e943a4126cad757' },
  // Blue's 28 Dec batch 5 (same "post everything" OK): the last squad plan, hero skills, and 18 hero guides (Heroes section, Warriors, Rangers, Warlocks); 29 Dec: the last 13 heroes (Blue: "go")
  { id: 'squad-warlock', t: 'Warlock squad', e: '🔮', ev: [], cat: 'squad', d: '3e9696492d65786a', d2: '2a295953191b4b42' },
  { id: 'hero-skills', t: 'Hero skills and badges', e: '🎖️', ev: [], cat: 'squad', d: '16ad96a4b48e0c6d', d2: '568d968a8c88beaf' },
  { id: 'hero-marlena', t: 'Marlena: UR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '2a4c1f4331657516' },
  { id: 'hero-daskal', t: 'Daskal: UR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '1f2edd57b533613e' },
  { id: 'hero-zoya', t: 'Zoya: UR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '0f591cca98996929' },
  { id: 'hero-harper', t: 'Harper: UR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '0e4cd2493859761f' },
  { id: 'hero-arthur', t: 'Arthur: UR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '154c939390a37a27' },
  { id: 'hero-claire', t: 'Claire: SSR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '274f9b493353194d' },
  { id: 'hero-lucius', t: 'Lucius: SSR Warrior', e: '⚔️', ev: [], cat: 'squad', d: 'a3385d49ba719cbe' },
  { id: 'hero-bella', t: 'Bella: SSR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '926e1a6929293d2f' },
  { id: 'hero-kesso', t: 'Kesso: SSR Warrior', e: '⚔️', ev: [], cat: 'squad', d: 'b68a8c69a3b33f37' },
  { id: 'hero-sivir', t: 'Sivir: SSR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '8e1e1e55d7325bbf' },
  { id: 'hero-celia', t: 'Celia: SSR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '97791a09d9331c9c' },
  { id: 'hero-durant', t: 'Durant: SR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '332c8e4d1b119737' },
  { id: 'hero-william', t: 'William: SR Warrior', e: '⚔️', ev: [], cat: 'squad', d: '338c4d451a195c2e' },
  { id: 'hero-cynthia', t: 'Cynthia: UR Ranger', e: '🏹', ev: [], cat: 'squad', d: '370959531115370d' },
  { id: 'hero-red-lady', t: 'Red Lady: UR Ranger', e: '🏹', ev: [], cat: 'squad', d: '150f5f633373550d' },
  { id: 'hero-louis', t: 'Louis: UR Ranger', e: '🏹', ev: [], cat: 'squad', d: '4d091d5999715956' },
  { id: 'hero-shadow', t: 'Shadow: UR Ranger', e: '🏹', ev: [], cat: 'squad', d: '171e5f5333793d1f' },
  { id: 'hero-bell', t: 'Bell: UR Ranger', e: '🏹', ev: [], cat: 'squad', d: '4b4b8f0b3b235f45' },
  { id: 'hero-griffith', t: 'Griffith: SSR Ranger', e: '🏹', ev: [], cat: 'squad', d: '1f3aa949c5395937' },
  { id: 'hero-ash', t: 'Ash: SSR Ranger', e: '🏹', ev: [], cat: 'squad', d: '0b5d4d4d3331990c' },
  { id: 'hero-bestar', t: 'Bestar: SSR Ranger', e: '🏹', ev: [], cat: 'squad', d: '164e0e4929735d34' },
  { id: 'hero-robin', t: 'Robin: SR Ranger', e: '🏹', ev: [], cat: 'squad', d: '4f1a79555511362d' },
  { id: 'hero-ulfrid', t: 'Ulfrid: UR Warlock', e: '🔮', ev: [], cat: 'squad', d: '071f1b4933334d5d' },
  { id: 'hero-annie', t: 'Annie: UR Warlock', e: '🔮', ev: [], cat: 'squad', d: '840e374933311d2f' },
  { id: 'hero-joker', t: 'Joker: UR Warlock', e: '🔮', ev: [], cat: 'squad', d: '0e5e4f4911531d11' },
  { id: 'hero-nicole', t: 'Nicole: UR Warlock', e: '🔮', ev: [], cat: 'squad', d: '0f0d4b491931334a' },
  { id: 'hero-billy', t: 'Billy: UR Warlock', e: '🔮', ev: [], cat: 'squad', d: '1c0e5d5396314d39' },
  { id: 'hero-stellar', t: 'Stellar: SSR Warlock', e: '🔮', ev: [], cat: 'squad', d: '171b5e4d4d313d5d' },
  { id: 'hero-hastar', t: 'Hastar: SSR Warlock', e: '🔮', ev: [], cat: 'squad', d: '961f7b4d5d735535' },
  { id: 'hero-grenwald', t: 'Grenwald: SSR Warlock', e: '🔮', ev: [], cat: 'squad', d: '0f1b515553515775' },
  { id: 'hero-kafa', t: 'Kafa: SR Warlock', e: '🔮', ev: [], cat: 'squad', d: '0f0d4d651e19152c' },
  { id: 'elixir-setup', t: 'Setting up Elixir Scramble', e: '🧪', ev: ['Elixir Scramble'], cat: 'lead', d: '4bd717192f2d652e', d2: '6aaa2a491bab3e26' },
  { id: 'cheese-setup', t: 'Setting up Cheese Trap', e: '🧀', ev: ['Cheese Thief'], cat: 'lead', d: '2f2b2b2b8b4d5736', d2: '272a2b8c9b93565a' },
  { id: 'undead-setup', t: 'Setting up Undead Siege', e: '🧟', ev: ['Undead Siege'], cat: 'lead', d: '2eaa2b996d2b2f4f', d2: '8eab236997522f4d' },
  { id: 'hunt-setup', t: 'Setting up Hunt Battle', e: '🎯', ev: ['Hunt Battle'], cat: 'lead', d: '4f2b2b2b3947366f', d2: '0b2b2b3323164e6f' },
  { id: 'caravan-setup', t: 'Setting up the caravan', e: '🐪', ev: [], cat: 'lead', d: '2dab23ab321d3626', d2: '2da33b89aa2b3626' },
  { id: 'blues-hq', t: 'Blue’s HQ: how to use the app', e: '🩵', ev: [], cat: 'process', d: '9e1715571709130b' },
  { id: 'blues-hq-leaders', t: 'Blue’s HQ for leaders', e: '⭐', ev: [], cat: 'lead', d: '9649172b2b890113' },
  { id: 'duel-day-1-mon', t: 'Alliance Duel day 1: Enhance Raven', e: '⚔️', ev: [], cat: 'events', d: '0a1717354d131316' },
  { id: 'duel-day-2-tue', t: 'Alliance Duel day 2: Territory Development', e: '⚔️', ev: [], cat: 'events', d: '5b564d464e4f5227' },
  { id: 'duel-day-3-wed', t: 'Alliance Duel day 3: Tech Research', e: '⚔️', ev: [], cat: 'events', d: '03574d4d4555575d' },
  { id: 'duel-day-4-thu', t: 'Alliance Duel day 4: Enhance Heroes', e: '⚔️', ev: [], cat: 'events', d: '075757474d4d490e' },
  { id: 'duel-day-5-fri', t: 'Alliance Duel day 5: War Preparation', e: '⚔️', ev: [], cat: 'events', d: '1b17274b53569616' },
  { id: 'duel-day-6-sat', t: 'Alliance Duel day 6: Raid Enemy', e: '⚔️', ev: [], cat: 'events', d: '1a0b232b57571757' },
];
const guidesFor = name => allG().filter(g => g.ev.some(n => String(name || '').startsWith(n)));
const gChip = name => guidesFor(name).map(g => `<button class="chip gbtn gch" data-guide="${g.id}">📘 Guide</button>`).slice(0, 1).join('');
let gView = '';
// Blue, 22 Dec: "categorise everything into these categories" (her Discord guides-forum tags), "unless there’s less than 6 guides" in total;
// "only leaders can see r4 guides. maybe rename it to leaders guides"; her own guides show in both alliances, and each alliance's
// Guide's ones show in the other alliance too, under "Other alliance guides"; "avoid repeat pics".
const GCAT = [['events', '🏆', 'Events'], ['process', '⚡', 'Processes'], ['kvk', '🎖️', 'KvK'], ['dev', '✅', 'Development'], ['lead', '👑', 'Leaders’ guides'], ['squad', '🥊', 'Squad Development']];
const gCatOf = g => GCAT.some(c => c[0] === g.cat) ? g.cat : (g.ev || []).length ? 'events' : 'process';
// Blue, 28 Dec: "for the guides page, make them be able to minimise so i can scroll through categories easier. also have a search bar at the
// top. also make more categories to help ppl find things easier". The tab shows these smaller sections (GCAT stays for the Discord tags and
// the add-a-guide form); a guide not listed here goes by its own category. Each section folds up with a tap (or all at once), and stays how
// you left it on this phone.
const GSEC = [['duel', '⚔️', 'Alliance Duel and Survival Battle'], ['team', '🛡️', 'Alliance events'], ['events', '🎁', 'Other events'], ['kvk', '🎖️', 'KvK'],
  ['build', '🏗️', 'Building and research'], ['troops', '🪖', 'Troops and battles'], ['gear', '🛠️', 'Gear and curios'], ['spend', '💎', 'Resources and spending'],
  ['tips', '🧭', 'Handy tips'], ['squad', '🥊', 'Squads'], ['hero', '🦸', 'Heroes'], ['dev', '✅', 'More development'], ['process', '⚡', 'Processes'], ['lead', '👑', 'Leaders’ guides']];
const GSEC_ID = Object.fromEntries(Object.entries({
  duel: 'duel-day-1-mon duel-day-2-tue duel-day-3-wed duel-day-4-thu duel-day-5-fri duel-day-6-sat survival-battle falcon-quests',
  team: 'alliance-league canyon canyon-conquest elixir-signup elixir-team elixir-buildings hunt undead-siege royal-city crystal origin-of-the-curse excavation dwarven-mine',
  events: 'celia pandemic one-hero-rally thief-shop strange-bazaar surprise-encounter quiz-of-wisdom wandering-phantom expedition joy-multiplied rally-guide demon-blight',
  build: 'building-priority sanctuary-levels research', troops: 'ladder elite-troops healing battle-reports might might-march', gear: 'gear gear-workshop curios',
  spend: 'resources shops smart-spending caravans coachman plundering', tips: 'blues-hq bookmarks kingdom-roles secret-ops treasure-hunter ops-claim', squad: 'hero-skills epigraphs'
}).flatMap(([k, v]) => v.split(' ').map(id => [id, k])));
const gSecOf = g => { const c = gCatOf(g); return c === 'lead' ? 'lead' : GSEC_ID[g.id] || (/^hero-/.test(g.id) ? 'hero' : /^squad-/.test(g.id) ? 'squad' : c); };
let gQ = '', gOpen = {}; try { gOpen = JSON.parse(localStorage.getItem('bhq.gopen') || '{}') || {}; } catch { gOpen = {}; }
const gNormQ = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const gSecName = k => (GSEC.find(x => x[0] === k) || [])[2] || '';
const gHay = x => gNormQ([x.g.t, x.g.e, x.g.body || gDescText(x.g), gSecName(gSecOf(x.g)), (x.g.ev || []).join(' '), x.g.by || ''].join(' '));
const gHit = (hay, q) => { const ws = gNormQ(q).split(' ').filter(Boolean); return ws.every(w => hay.includes(w)); };
// filter the cards in place while typing (a full redraw would close the keyboard)
function gFilter() {
  const m = document.getElementById('main'); if (!m || !m.querySelector('#gq')) return;
  const q = gNormQ(gQ); let any = 0;
  m.querySelectorAll('.gcard[data-gs]').forEach(el => { el.hidden = !!q && !gHit(el.dataset.gs, q); if (!el.hidden) any++; });
  m.querySelectorAll('.gg').forEach(gg => { const vis = [...gg.querySelectorAll('.gcard')].some(x => !x.hidden), h = gg.previousElementSibling; gg.hidden = !vis; if (h && h.matches('h3.gother')) h.hidden = !vis; });
  m.querySelectorAll('details.gcat').forEach(sec => { const vis = [...sec.querySelectorAll('.gcard')].some(x => !x.hidden); sec.hidden = !vis; sec.open = q ? vis : gOpen[sec.dataset.sec] !== 0; });
  const n = m.querySelector('#gnone'); if (n) n.hidden = !q || any > 0;
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'gq') { gQ = e.target.value; gFilter(); } });
document.addEventListener('click', e => { const sm = e.target.closest && e.target.closest('details.gcat > summary'); if (!sm) return;
  const sec = sm.parentElement; setTimeout(() => { if (gNormQ(gQ)) return; gOpen[sec.dataset.sec] = sec.open ? 1 : 0; try { localStorage.setItem('bhq.gopen', JSON.stringify(gOpen)); } catch {} }, 0); });
const gHam = (a, b) => { let n = 0; for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } } return n; };
// a picture already in a guide: [title] or null
const gDupOf = d => { if (!d) return null; for (const x of gAll()) for (const p of x.kind === 'bc' ? gPics(x.g) : x.pics || []) if (p.d && gHam(p.d, d) <= 10) return x.g.t; return null; };
// every guide the tab shows, in order (Blue's Clues, this alliance, other alliance), with pictures already seen earlier taken out
function gAll() {
  const bc = GUIDES.filter(g => g.cat !== 'lead' || isLead()), seen = GUIDES.flatMap(g => g.d2 ? [g.d, g.d2] : [g.d]), out = bc.map(g => ({ g, kind: 'bc' }));
  const mine = XG.filter(g => g.srv === 'all' || g.srv === SET.srv), other = XG.filter(g => !mine.includes(g));
  for (const [list, kind] of [[mine, 'mine'], [other, 'other']]) for (const g of list) {
    if (gCatOf(g) === 'lead' && !isLead()) continue;
    const pics = gPics(g), keep = pics.filter(p => !p.d || !seen.some(d => gHam(d, p.d) <= 10));
    keep.forEach(p => p.d && seen.push(p.d));
    if (pics.length && !keep.length && !(g.body || '').trim()) continue;
    out.push({ g, kind, pics: keep });
  }
  return out;
}
let GSHOW = {}, gPop = '';
// Blue, 22 Dec: "if the guide uploads a guide, have a pop up w sir cheddar saying don’t forget to add this to our discord guides!"
const gPopView = () => gPop ? `<div class="tut" role="dialog" aria-modal="true" aria-labelledby="gpoph"><div class="tutc"><div class="tutp"><img src="${SPK.rat[0]}" alt="" width="64" height="64"><b>${SPK.rat[1]}</b></div><h2 id="gpoph">Don’t forget to add this to our Discord guides!</h2><p><span>Post</span> <b translate="no">“${esc(gPop)}”</b> <span>in the guides forum on Discord too, with the right tag, so everyone can find it there.</span></p><div class="tutn"><span></span><button class="btn sm" data-gpop>Got it</button></div></div></div>` : '';
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gpop]'); if (!b) return; e.preventDefault(); gPop = ''; render(); });
function guidesView() {
  xgLoad();
  const all = gAll(), can = XGcan.length > 0; GSHOW = {}; all.forEach(x => { if (x.pics) GSHOW[x.g.id] = x.pics; });
  const c = ctx(today()), names = c.ev.tags.map(t => t.n).concat(c.ev.rows.map(r => r.n)), on = x => names.some(n => (x.g.ev || []).some(e => n.startsWith(e)));
  const card = ({ g, kind, pics }) => {
    const p = kind === 'bc' ? { th: `guides/${g.id}-t.webp` } : (pics || [])[0] || {}, n = kind === 'bc' ? gPics(g).length : (pics || []).length;
    const by = kind === 'bc' ? '' : `<small class="gby"><span>Added by</span> <b translate="no">${esc(g.by)}</b>${kind === 'other' ? ` · <span translate="no">${g.srv === '376' ? 'DEN' : 'PRSM'}</span>` : ''}</small>`;
    const hay = gHay({ g }), hid = gNormQ(gQ) && !gHit(hay, gQ);
    return `<button class="gcard" data-guide="${esc(g.id)}" data-gs="${esc(hay)}"${hid ? ' hidden' : ''}>${p.th ? `<img src="${esc(p.th)}" alt="" loading="lazy" width="150" height="225">` : `<span class="gtx" translate="no"><i>${esc(g.e)}</i>${esc((g.body || '').slice(0, 140))}</span>`}${n > 1 ? `<b class="gcount">📷 ${n}</b>` : ''}<span>${esc(g.e)} ${esc(g.t)}</span>${by}</button>`;
  };
  const grid = L => {
    const a = L.filter(x => x.kind !== 'other'), b = L.filter(x => x.kind === 'other');
    return (a.length ? `<div class="gg">${a.map(card).join('')}</div>` : '') + (b.length ? `<h3 class="gh gother">Other alliance guides</h3><div class="gg">${b.map(card).join('')}</div>` : '');
  };
  const now_ = all.filter(on), q = gNormQ(gQ);
  if (q) setTimeout(gFilter, 0);
  const top = `<section class="card" id="gtop"><h2>📘 Guides <small>${all.length}</small></h2><p class="small muted" style="margin:0 0 10px">Blue’s Clues guides by Blue, and guides from the alliances’ Guides. Tap one to open it, then pinch to zoom.</p>`
    + `<div class="gqw"><input type="search" id="gq" class="gq" placeholder="🔍 Search guides" aria-label="Search guides" autocomplete="off" enterkeyhint="search" value="${esc(gQ)}"></div>`
    + `<p class="small muted" id="gnone"${q && !all.some(x => gHit(gHay(x), q)) ? '' : ' hidden'}>No guides match that. Try another word, or ask for one.</p>`
    + (all.length >= 6 ? `<p class="gfoldw"><button class="lk" data-gfold="${GSEC.some(([k]) => gOpen[k] !== 0) ? 1 : 0}">${GSEC.some(([k]) => gOpen[k] !== 0) ? '▸ Fold all sections' : '▾ Open all sections'}</button></p>` : '')
    + (ONLINE ? `<p class="gask"><button class="btn alt sm" data-gask="greq">🙋 Ask for a guide</button><button class="btn alt sm" data-gask="tip">💡 Share a tip</button></p>` : '')
    + (now_.length ? `<p class="gtoday"><b>On today:</b> ${now_.map(x => `<button class="chip gbtn" data-guide="${esc(x.g.id)}">📘 ${esc(x.g.t)}</button>`).join(' ')}</p>` : '')
    + (gNote && can ? `<p class="small" style="margin:0 0 10px;color:var(--ok,#2e6b3a);font-weight:600">${esc(gNote)}</p>` : '')
    + (can ? (gf ? gForm() : `<p style="margin:0"><button class="btn sm" data-gadd>➕ Add a guide</button></p>`) : '')
    + (all.length < 6 ? `<div style="margin-top:10px">${grid(all)}</div>` : '') + '</section>';
  if (all.length < 6) return top + gPopView();
  return top + gPopView() + GSEC.map(([k, e, n]) => { const L = all.filter(x => gSecOf(x.g) === k); if (!L.length) return ''; const vis = !q || L.some(x => gHit(gHay(x), q));
    return `<details class="card gcat" id="gcat-${k}" data-sec="${k}"${(q ? vis : gOpen[k] !== 0) ? ' open' : ''}${vis ? '' : ' hidden'}><summary><h2>${e} ${n} <small>${L.length}</small></h2></summary>${grid(L)}</details>`; }).join('');
}
function guideOpen(id) {
  const g = allG().find(x => x.id === id); if (!g) return;
  let ov = document.getElementById('gov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'gov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); document.body.append(ov);
    ov.addEventListener('click', e => { if (e.target.closest('[data-gclose]')) { gDel = ''; ov.hidden = true; document.documentElement.classList.remove('leadopen'); } }); }
  const pics = GSHOW[g.id] || gPics(g), tools = g.by ? `<div class="gtools"><span class="small">Added by</span> <b translate="no">${esc(g.by)}</b>${XGcan.includes(g.srv) ? `<button class="btn alt sm" data-gedit="${esc(g.id)}">✏️ Edit</button><button class="btn alt sm" data-gdel="${esc(g.id)}">${gDel === g.id ? 'Tap again to remove' : '🗑️ Remove'}</button>` : ''}</div>` : '';
  ov.innerHTML = `<div class="lobar"><button class="btn alt sm" data-gclose>← Back</button><b>${esc(g.e)} ${esc(g.t)}</b></div>${tools}${lang() !== 'en' && gPics(g).length ? gTrHelp() : ''}<div class="gimg">${(g.body || gDescText(g)) ? `<div class="gbody" translate="no">${gText(g.body || gDescText(g))}</div>` : ''}${pics.map((p, i) => `${pics.length > 1 ? `<div class="gpn">${i + 1} / ${pics.length}</div>` : ''}<figure class="gfig"${p.w && p.h ? ` style="aspect-ratio:${p.w}/${p.h}"` : ''}>${p.th ? `<img class="gph" src="${esc(p.th)}" alt="" aria-hidden="true">` : ''}<img class="gfull" src="${esc(p.img)}" alt="${esc(g.t)}${pics.length > 1 ? ' ' + (i + 1) : ''}, guide by ${esc(g.by || 'Blue')}"${i ? ' loading="lazy"' : ''} decoding="async"><figcaption class="gld">Loading the picture…</figcaption><figcaption class="gbad"><span>Couldn’t load this picture.</span> <button type="button" class="btn alt sm" data-gretry>Try again</button> <a class="btn alt sm" href="${esc(p.img)}" target="_blank" rel="noopener">Open it on its own</a></figcaption></figure>`).join('')}</div>`;
  ov.hidden = false; document.documentElement.classList.add('leadopen'); ov.querySelector('.gimg').scrollTop = 0;
  ov.querySelectorAll('img.gfull').forEach(gWatch);
  try { i18nApply(ov); } catch {}
}
// Guide pictures in other languages (Blue, 21 Dec: "make sure that images can also be translate, so that guides and everything make sense").
// The phone's own picture translation does it: Live Text on iPhone (iOS 15+, Apple support 120004), Google Lens on Android.
// Google is retiring Lens's link-by-URL endpoint, so the app gives steps instead of a link.
// Blue, 22 Dec: "the guides don’t open properly" (black screen on her iPhone). The small picture shows at once, the big one covers it when it
// has loaded, and if it can't load there's Try again and a link that opens the picture on its own.
function gWatch(im) {
  const f = im.closest('.gfig'), ok = () => { f.classList.add('ok'); f.classList.remove('bad'); }, bad = () => f.classList.add('bad');
  im.addEventListener('load', ok); im.addEventListener('error', bad);
  if (im.complete) (im.naturalWidth ? ok : bad)();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gretry]'); if (!b) return; e.preventDefault();
  const f = b.closest('.gfig'), im = f && f.querySelector('img.gfull'); if (!im) return; f.classList.remove('bad'); im.src = im.src.split('#')[0] + '#r' + Date.now(); });
const gTrHelp = () => `<details class="gtr"><summary>🌐 Translate the pictures</summary><p><b>iPhone:</b> Touch and hold the words on a picture, then tap Translate. If that doesn’t show, take a screenshot, open it in Photos, tap the text button in the corner, then tap Translate.</p><p><b>Android:</b> Take a screenshot, open it in Google Photos, tap Lens, then tap Translate.</p></details>`;
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-guide]'); if (b) { e.preventDefault(); guideOpen(b.dataset.guide); } });

// ---------- Guides added in Blue's HQ (Blue, 21 Dec: "i want my guide to be able to add guides to the app too") ----------
// Blue and whoever holds the Guide job can add, edit and remove them (server ops guides/guideadd/guideedit/guidepic/guidedel).
// A guide is a thread (Blue: "guides should be able to be threads for multiple screenshots or added text"): title, optional text, up to 12 pictures in order.
// They sit in their own "Alliance guides" card under Blue's Clues guides, and link to events like hers do.
const GEV = ['Cheese Thief', 'Undead Siege', 'Elixir Scramble', 'Canyon Conquest', 'Crystal Cluster', 'Hunt Battle', 'Pandemic Experience', 'Excavation', 'Dwarven Mine', 'Gold Thieves', 'KvK battle', 'Demon Blight', 'Royal City Scramble', 'Celia’s Hunting Day', 'Thief Hunt', 'Quiz of Wisdom', 'Origin of the Curse'];
// Ready-made text for the guides Blue is making (build/gdesc.py writes this line from guides/prompts/descriptions.json)
const GDESC = [{"id": "origin-of-the-curse", "t": "Origin of the Curse", "e": "🔮", "cat": "events", "ev": "Origin of the Curse", "body": "We get this one in weeks with no KvK 🔮\nThere are two rounds on Saturday, 00:10 and 12:30 server time, and only your best one counts, so one good round is plenty\nGrab Idols and Bones, bring them home early, and please don’t attack anyone from our server 🩵"}, {"id": "kingdom-war-points", "t": "Kingdom War: how to earn points", "e": "⚔️", "cat": "kvk", "ev": "", "body": "What everything is worth from Sunday to Friday, and how to plunder the other server’s caravans ⚔️\nShort on time? Use your 10 Demon Blight attacks (none on Sunday) and plunder 4 caravans\nThe server with more points gets to attack on Saturday 🩵"}, {"id": "kvk-battle-day", "t": "KvK battle day", "e": "🛡️", "cat": "kvk", "ev": "KvK battle", "body": "How we win, and what earns the most points 🛡️\nIt starts at 12:00 server time on Saturday and goes until one kingdom wins\nBetween our own server only mud tile attacks are allowed, so please look out for each other 🩵"}, {"id": "celia", "t": "Celia’s Hunting Day", "e": "🏹", "cat": "events", "ev": "Celia’s Hunting Day", "body": "In Pandemic week, we rally Blights together on Monday and Tuesday 🏹\nJoining is free and doesn’t use any stamina, so jump into the rallies you see\nThere are Celia shards at 3 rallies and again at 5, just remember to tap Claim before it ends 🩵"}, {"id": "shops", "t": "Shops: what to buy first", "e": "🛍️", "cat": "dev", "ev": "", "body": "Not sure what to spend your coins on? Start at the top of each list and work down 🛍️\nIt covers the VIP, Alliance, Honor, Expedition and Sanctuary shops\nThe Alliance Shop restocks on Monday, so use your Alliance Coins before then"}, {"id": "curios", "t": "Curios", "e": "🏺", "cat": "dev", "ev": "", "body": "Where curios come from, how to upgrade them and which ones to work on first 🏺"}, {"id": "canyon-lanes", "t": "Canyon lanes", "e": "🗺️", "cat": "lead", "ev": "Canyon Conquest", "body": "How to plan our Canyon Conquest lanes 🗺️\nWe only need 2 of the 3 lanes each round, so look at the other alliance’s earlier battles before placing squads\nSet the lanes at 17:00 server time, because the battle is at 19:00"}, {"id": "royal-city", "t": "Royal City Scramble", "e": "👑", "cat": "events", "ev": "Royal City Scramble", "body": "Friday at 12:00 server time, and it’s usually peaceful 👑\nFor your points, send your troops to a gathering tile in the mud, and leave your base where it is\nBetween our own server only mud tile attacks are allowed, so please be kind to each other 🩵"}, {"id": "strange-bazaar", "t": "Strange Bazaar", "e": "🪙", "cat": "events", "ev": "", "body": "A shop event that uses Strange Coins 🪙\nCoins only come from paid packs, so it’s completely fine to skip this one\nIf you do buy, any leftover coins stay with you for the next Bazaar"}, {"id": "surprise-encounter", "t": "Surprise Encounter", "e": "🎁", "cat": "events", "ev": "", "body": "Two freebies every day while it’s on 🎁\nTap Free on the Surprise Encounter tab, then Free on the Encounter Offer tab\nExtra Encounters cost diamonds, so check Reward Preview before you spend any"}, {"id": "alliance-research", "t": "Alliance tech", "e": "⭐", "cat": "lead", "ev": "", "body": "What our alliance is levelling, and in what order ⭐\nJust look for the one with the red thumbs-up and donate to it each day, because it speeds up building, research and training for all of us\nR4s and R5, please move the thumbs-up along when that one reaches its level 🩵"}, {"id": "research", "t": "Research Lab: what to level first", "e": "🧪", "cat": "dev", "ev": "", "body": "Not sure what to research next? This is the order we follow 🧪\nMax Development, Economy, Alliance Duel, Prosperous Economy and Squad 1 first, then rush Battlefield Veteran and Hero DMG to 5/5\nSave your research speedups for Wednesday 04:00 to 08:00 server time so they count twice"}, {"id": "gear", "t": "Gear upgrades", "e": "🔨", "cat": "dev", "ev": "", "body": "Which pieces to upgrade first, and where your blueprints should go 🔨\nPage 1 is levels, page 2 is stars, red gear and where to find more\nSave your Gearstones for the Gear Upgrade event at the weekend 🩵"}, {"id": "gear-workshop", "t": "Gear Workshop", "e": "⚒️", "cat": "dev", "ev": "", "body": "What every tab in the Gear Workshop does, and how to make UR gear ⚒️\nTick SSR and below before you dismantle, so your UR gear stays safe\nThe Gear upgrades guide shows who should get it 🩵"}, {"id": "secret-ops", "t": "Covert Ops for Skill Badges", "e": "🕵️", "cat": "dev", "ev": "", "body": "Got more diamonds than you know what to do with? This is for you 🕵️\nRefresh until you find a UR Covert Op with Skill Badges on it\nIf you’re saving your diamonds, skip this one 🩵"}, {"id": "ops-claim", "t": "Claim Covert Ops fast", "e": "⏱️", "cat": "dev", "ev": "", "body": "Here’s a trick to claim your Covert Ops the second they finish ⏱️\nGo to another server and keep tapping the top left box on your ops page\nIt just gives you an error until your op is ready, then you claim it straight away 🩵"}, {"id": "building-priority", "t": "Building priority", "e": "🏗️", "cat": "dev", "ev": "", "body": "What to build first, and which buildings you can leave alone 🏗️\nSanctuary and Research Lab come first, then whatever your next Sanctuary level asks for\nThe Sanctuary levels guide has the full list 🩵"}, {"id": "sanctuary-levels", "t": "Sanctuary levels", "e": "🏰", "cat": "dev", "ev": "", "body": "What you need for every Sanctuary upgrade from 5 to 30 🏰\nPage 1 goes up to 17, page 2 up to 30, with what opens along the way\nStart the next Research Lab early, almost every level asks for it 🩵"}, {"id": "elite-troops", "t": "Elite Troops and T10", "e": "🪖", "cat": "dev", "ev": "", "body": "How to get to T10 without wasting scrolls on the wrong research 🪖\nFinish Alliance Duel research first, then go straight for the last 4 Elite Troop steps\nMorale can wait until you have T10 🩵"}, {"id": "survival-battle", "t": "Survival Battle", "e": "⏳", "cat": "events", "ev": "", "body": "Every round, every day, and which ones count twice ⏳\nAim for 18 medals, that’s 2 UR Omni Shards a day for free\nClaim before each round ends, because they don’t come back 🩵"}, {"id": "cheese-setup", "t": "Setting up Cheese Trap", "e": "🧀", "cat": "lead", "ev": "Cheese Thief", "body": "How leaders set up both Cheese Traps, step by step 🧀\nPage 1 is all in the game, so anyone can use it\nPage 2 is how Blue’s HQ helps, with levels, who’s coming and reminders 🩵"}, {"id": "one-hero-rally", "t": "1 hero rally", "e": "🤝", "cat": "events", "ev": "Thief Hunt", "body": "Start the rally with your weakest blue hero, and let a strong player win it 🤝\nYou get the rewards and lose almost no troops\nAlways wait for the strong player to join first 🩵"}, {"id": "rally-guide", "t": "Rally guide", "e": "⚔️", "cat": "events", "ev": "Thief Hunt", "body": "Thief Leaders fight us one at a time, Wandering Blights fight us all at once ⚔️\nOn Thief Leaders, let the strong players go first\nOn Blights, fill all 5 spots and skip the levels that are too high 🩵"}, {"id": "joy-multiplied", "t": "Joy Multiplied", "e": "🧩", "cat": "events", "ev": "", "body": "Stack 10 of the same colour to clear it, and get rewards for every stage you finish 🧩\nPage 1 is how it works, and page 2 is the expert tips\nThere’s no timer, so take your time and keep the middle open 🩵"}, {"id": "thief-shop", "t": "Thief Hunt shop", "e": "🦁", "cat": "events", "ev": "Thief Hunt", "body": "What to spend your Lion Coins on, in order 🦁\nAwakening Shards and Recruit Tickets first, resources last\nThe event ends at Saturday reset, so spend them before then 🩵"}, {"id": "resources", "t": "Resource management", "e": "💎", "cat": "dev", "ev": "", "body": "What to save, what to spend, and what to never buy with diamonds 💎\nMost things score on one AD day, so keep them closed until then\nThe free daily list is worth checking every morning 🩵"}, {"id": "healing", "t": "Healing in batches", "e": "🩹", "cat": "dev", "ev": "", "body": "Heal about 100 at a time so every batch gets alliance help 🩹\nIt saves loads of speedups after a big fight\nKeep an eye on your beds, once they’re full soldiers die for good 🩵"}, {"id": "bookmarks", "t": "Bookmarks", "e": "⭐", "cat": "dev", "ev": "", "body": "How to save any spot on the map and get back to it in 4 taps ⭐\nAlliance tags show for everyone, Personal ones are just for you\nHandy for rally spots and raid day 🩵"}, {"id": "battle-reports", "t": "Battle reports", "e": "🔎", "cat": "dev", "ev": "", "body": "How to read a battle report and what to fix after a loss 🔎\nLook at which heroes died first and who did the damage\nThen change one thing at a time so you know what worked 🩵"}, {"id": "might-march", "t": "Might and march power", "e": "💪", "cat": "dev", "ev": "", "body": "The difference between your Might and the power of the squad you send 💪\nTroops are the quickest Might, but you lose it when they die\nFor fights, build one strong squad first 🩵"}, {"id": "canyon-conquest", "t": "Canyon Conquest", "e": "🏜️", "cat": "events", "ev": "Canyon Conquest", "body": "Sign up on Tuesday with your strongest squad, leaders set the lanes 🏜️\nPress Edit Troop before 19:00 server time whenever your squad gets stronger\nYou can’t lose any soldiers, so everyone should join 🩵"}, {"id": "kingdom-roles", "t": "Kingdom roles", "e": "👑", "cat": "dev", "ev": "", "body": "Which minister to ask for on which day, and how to apply 👑\nYou only get 5 minutes, but anything you start keeps the bonus\nHave your resources ready before your turn comes up 🩵"}, {"id": "elixir-buildings", "t": "Elixir Scramble: how to play", "e": "🧪", "cat": "events", "ev": "Elixir Scramble", "body": "What every building does and where to go at 10 minutes 🧪\nPage 2 is how to play, with the 2 minute teleport and your 200,000 point goal\nSign up only if you can be there 🩵"}, {"id": "elixir-setup", "t": "Setting up Elixir Scramble", "e": "🧪", "cat": "lead", "ev": "Elixir Scramble", "body": "How leaders set up Elixir Scramble, from the Monday sign ups to game day 🧪\nPage 1 is all in the game, so anyone can use it\nPage 2 is the quicker way, with the Team builder in Blue’s HQ 🩵"}, {"id": "treasure-hunter", "t": "Treasure Hunter", "e": "🗺️", "cat": "dev", "ev": "", "body": "When to use your map pieces, and who to pick from the chest 🗺️\nMain hero below 8★? Use them now\nWaiting for Daskal, Red Lady or Ulfrid? Save them for the Frozen Era 🩵"}, {"id": "caravans", "t": "Caravans", "e": "🎃", "cat": "dev", "ev": "", "body": "How to get more from your caravans, and how to unlock the Pumpkin Carriage 🎃\nOnly send UR ones, they score on Tuesday and Saturday\nThe Pumpkin can only be robbed once 🩵"}, {"id": "coachman", "t": "Coachman guide", "e": "🐪", "cat": "dev", "ev": "", "body": "It’s your turn to run the alliance caravan? Here’s what to press, step by step 🐪\nGet it to gold early, pick a strong guard, and ask which 2 carriages they want\nCan’t make your day? Tell a leader first 🩵"}, {"id": "caravan-setup", "t": "Setting up the caravan", "e": "🐪", "cat": "lead", "ev": "", "body": "How leaders pick the coachman and get the caravan ready every day 🐪\nPage 1 is all in the game, so anyone can use it\nPage 2 is how Blue’s HQ plans the week for you 🩵"}, {"id": "plundering", "t": "Finding good plunders", "e": "🗺️", "cat": "dev", "ev": "", "body": "How to find caravans and covert ops on other servers, with or without the server link 🗺️\nPage 1 is how to get there, and page 2 is which ones are worth it\nPlease never rob our own server 🩵"}, {"id": "duel-day-1-mon", "t": "Alliance Duel day 1: Enhance Raven", "e": "⚔️", "cat": "events", "ev": "", "body": "Raven items, Falcon Quests, stamina and gathering all score today 🐦‍⬛\nSave your stamina for 16:00 to 20:00 server time, because it counts in Survival Battle too\nOnly antitoxin counts in the Heroes rounds today, so leave it for the last one at 20:00 🩵"}, {"id": "duel-day-2-tue", "t": "Alliance Duel day 2: Territory Development", "e": "⚔️", "cat": "events", "ev": "", "body": "Time to press all those hammers you’ve been holding 🔨\nThe double dips are 00:00 to 04:00 and 20:00 to 24:00 server time, so use your construction speedups then\nUR caravans, UR Covert Ops and survivor recruits score today too"}, {"id": "duel-day-3-wed", "t": "Alliance Duel day 3: Tech Research", "e": "⚔️", "cat": "events", "ev": "", "body": "Raven gear chests, Falcon Quests, Study Scrolls and research all score today 📚\nThere’s one double dip, 04:00 to 08:00 server time, so save your research speedups for it\nSpend Study Scrolls on Alliance Duel research first, it unlocks better reward chests for you"}, {"id": "duel-day-4-thu", "t": "Alliance Duel day 4: Enhance Heroes", "e": "⚔️", "cat": "events", "ev": "", "body": "Hero day! Shards, recruiting, Skill Badges and antitoxin all score today 🦸\nThe double dip is 08:00 to 12:00 server time, so keep your recruit tickets and antitoxin for then\nHave a look for the truce poll too, and grab a shield for Saturday 🩵"}, {"id": "duel-day-5-fri", "t": "Alliance Duel day 5: War Preparation", "e": "⚔️", "cat": "events", "ev": "", "body": "Three double dips today, all in a row 💪\nBuilding 08:00 to 12:00, training 12:00 to 16:00, then research 16:00 to 20:00 server time\nRaid day starts at reset, so if you’re not fighting, please put your shield up before then 🩵"}, {"id": "duel-day-6-sat", "t": "Alliance Duel day 6: Raid Enemy", "e": "⚔️", "cat": "events", "ev": "", "body": "It’s Raid day, so if you’re not fighting, please keep your shield up and set a timer 🛡️\nYou can still help with UR caravans, UR Covert Ops and leftover speedups\nIf you are fighting, check notices for any truce first 🩵"}, {"id": "squad-f2p", "t": "Free to play plan", "e": "⚔️", "cat": "squad", "ev": "", "body": "The easiest way to build a strong squad without spending ⚔️\nPut your UR Omni Shards into Marlena and your SSR ones into Claire\nPage 2 has the skills, gear and where all the free shards are 🩵"}, {"id": "squad-low", "t": "Low spender plan", "e": "💰", "cat": "squad", "ev": "", "body": "What to buy first if you only spend a little, and what to skip 💰\nPermanent queues and the Monthly Pass come before hero packs\nPage 2 has your skills, stars, blueprints and when to start Rangers 🩵"}, {"id": "squad-high", "t": "Big spender plan", "e": "👑", "cat": "squad", "ev": "", "body": "How to build all three squads without wasting anything 👑\nWarriors first, then Rangers, then Warlocks\nPage 2 has the Awakening order, exclusive weapons and red gear 🩵"}, {"id": "squad-warrior", "t": "Warrior squad", "e": "⚔️", "cat": "squad", "ev": "", "body": "Everything for a full UR Warrior squad ⚔️\nPage 1 has who to build and which stars matter, page 2 has skills, gear and Awakening\nMarlena goes first in every step 🩵"}, {"id": "squad-ranger", "t": "Ranger squad", "e": "🏹", "cat": "squad", "ev": "", "body": "Everything for a full UR Ranger squad 🏹\nThey’re the best answer to all the Warriors out there, and a great second squad\nPage 2 has skills, gear and Awakening 🩵"}, {"id": "squad-warlock", "t": "Warlock squad", "e": "🔮", "cat": "squad", "ev": "", "body": "Everything for a full UR Warlock squad 🔮\nThey take the longest to come together, so keep your first squad going while you save\nPage 2 has skills, gear and Awakening 🩵"}, {"id": "squad-modes", "t": "Best team for each mode", "e": "🥊", "cat": "squad", "ev": "", "body": "Not sure who to send? This one has a team for everything 🥊\nPlayers, Demon Blight, monsters, arena and Canyon Conquest are all in there\nThere are free to play options too 🩵"}, {"id": "hero-skills", "t": "Hero skills and badges", "e": "🎖️", "cat": "squad", "ev": "", "body": "Which skills to level first, and how many badges it really takes 🎖️\nPage 2 has the full cost table, and when Lv 40 is worth it\nUse them on Thursday, when they give AD points 🩵"}, {"id": "epigraphs", "t": "Raven Epigraphs", "e": "🐦‍⬛", "cat": "squad", "ev": "", "body": "Epigraphs from start to finish: unlocking, what each slot does, crafting and stars 🐦‍⬛\nFill all 4 slots for your main squad before you start on another one\nSave your Epigraph Chests for Monday, they count for Alliance Duel 🩵"}, {"id": "hero-marlena", "t": "Marlena: UR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Marlena is the best place to start if you run Warriors ⚔️\nUR Omni Shards, badges and your best sword all go here first\nThe picture has the skill order, gear levels and every star that matters"}, {"id": "hero-daskal", "t": "Daskal: UR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Daskal shields your whole squad, so your damage heroes live long enough to do their job 🛡️\nBoots and armour first, and leave the sword and gloves for last\nReplaces Lucius in the front row from server day 28"}, {"id": "hero-zoya", "t": "Zoya: UR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Zoya joins the Warriors on server day 56, and really shines on bosses ⚔️\nPut Zoya in the middle of the back row so the whirlwind helps Marlena too\nJust keep Marlena first for shards and gear 🩵"}, {"id": "hero-harper", "t": "Harper: UR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Harper doesn’t hit hard, but makes everyone else hit harder 🎺\nSwap Celia out for Harper as soon as you can\nOnly two skills really matter here, so it’s a cheap hero to build 🩵"}, {"id": "hero-arthur", "t": "Arthur: UR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Arthur is your very first tank, and stays in the Warrior squad the whole way through 🛡️\nDon’t spend much here early on, spare badges and Lv 20 armour are plenty\nShards come from Tavern recruits, so Arthur grows on the side"}, {"id": "hero-claire", "t": "Claire: SSR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Claire is the one SSR hero worth all your SSR Omni Shards ✨\nFantastic on Demon Blight, because the whole Warrior squad hits monsters harder\nCan even become a UR hero later on, and the picture shows how"}, {"id": "hero-lucius", "t": "Lucius: SSR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Lucius holds the front row next to Arthur until you get Daskal 🪓\nNo Omni Shards needed, just the shards you pick up along the way\n6★ is worth it if you get there, the ultimate starts stunning"}, {"id": "hero-bella", "t": "Bella: SSR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Bella is a handy early tank to stand next to Arthur 🛡️\nShards are in the Alliance Shop each week, so please don’t use Omni Shards here\nYou’ll swap to stronger tanks later, so keep the badges for Marlena"}, {"id": "hero-kesso", "t": "Kesso: SSR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Kesso is a good early damage hero while you wait for the bigger names 🦅\nThe eagle fights alongside for 10 seconds and comes back every 9\nKeep your SSR Omni Shards for Claire though"}, {"id": "hero-sivir", "t": "Sivir: SSR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Sivir fits nicely in a free to play boss squad with Marlena, Celia, Claire and Harper 🎯\nLevel Shield Strike first, it’s all focused on one target\nNo Omni Shards needed here"}, {"id": "hero-celia", "t": "Celia: SSR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Celia gives your squad more damage against monsters, and more loot from them too 🏹\nOnly level Ultimate Hunt, the rest can wait\nYou get shards from Celia’s Hunting Day, so join those rallies 🩵"}, {"id": "hero-durant", "t": "Durant: SR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "Durant is a simple tank for your first few weeks 🛡️\nArthur, Lucius and Daskal take over later, so don’t spend much here\n10★ is still handy for the Hall of Honor"}, {"id": "hero-william", "t": "William: SR Warrior", "e": "⚔️", "cat": "squad", "ev": "", "body": "William helps out early on, until Marlena is ready to take over ⚔️\nLater on, 10★ in the Hall of Honor helps your troops carry a little more\nSave your badges for UR heroes"}, {"id": "hero-cynthia", "t": "Cynthia: UR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Cynthia is the first Ranger to build, for shards, badges and gear 🌙\n6★ is the big one, because the ultimate starts hitting every enemy\nIf your UR Omni Shards aren’t going to Marlena, this is a lovely home for them"}, {"id": "hero-red-lady", "t": "Red Lady: UR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Red Lady goes after the enemy’s strongest heroes and can stun them for 5 seconds 🌹\n6★ is the step to aim for, because the ultimate hits one more enemy\nBuild Cynthia first, then put everything here"}, {"id": "hero-louis", "t": "Louis: UR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Louis can take a hit that should finish the fight and still be standing ⛓️\nAim for 6★, because that’s when the whole squad gets protected\nArmour and boots first, then gloves"}, {"id": "hero-shadow", "t": "Shadow: UR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Shadow makes the whole enemy team weaker instead of just soaking up hits 🌫️\nReally good against Energy squads, like Marlena and Zoya\nArmour and boots first, and pair the first Awakening levels with Cynthia"}, {"id": "hero-bell", "t": "Bell: UR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Bell heals and boosts your two strongest Rangers at the same time 🥁\nLevel Healing Sound first, and give Bell attack gear so the heals get bigger\nWait for 6★ before bringing Bell to boss fights"}, {"id": "hero-ash", "t": "Ash: SSR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Ash is the SSR Ranger worth holding on to, especially for Demon Blight 🏹\nBring Ash on Wednesdays and Saturdays, when Rangers do extra damage\nCan become a UR hero in the Frozen Era, and the picture shows how"}, {"id": "hero-griffith", "t": "Griffith: SSR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Griffith can hold the Ranger front row while you wait for Louis and Shadow 🐍\nThe protection only works against monsters, so keep that in mind for player fights\nNo Omni Shards needed here"}, {"id": "hero-bestar", "t": "Bestar: SSR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Bestar makes enemies bleed, then hits bleeding enemies even harder 🐈‍⬛\nA good back row Ranger while you wait for Cynthia and Red Lady\nNo Omni Shards needed here"}, {"id": "hero-robin", "t": "Robin: SR Ranger", "e": "🏹", "cat": "squad", "ev": "", "body": "Robin is your first Ranger, and fires 7 quick shots at one enemy 🏹\nGreat for the early days, then a nice one for the Hall of Honor\nSave your badges for UR heroes"}, {"id": "hero-ulfrid", "t": "Ulfrid: UR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Ulfrid throws damage straight back at whoever attacks 🐺\nThe first Warlock to build, armour first, then boots\nStop Wolf Bloodline at Lv 10 to 15, or there’s less damage to reflect"}, {"id": "hero-annie", "t": "Annie: UR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Annie burns the enemy’s strongest heroes, and only gets better with time 🍬\nSecond in line after Ulfrid, and your main damage once Awakened\nAim for 8★ to 9★ first, then save up for 10★"}, {"id": "hero-joker", "t": "Joker: UR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Joker goes straight for whoever has the lowest HP 🃏\nThird in line, after Ulfrid and Annie\n6★ is a big jump, Joker Ace does +150%"}, {"id": "hero-nicole", "t": "Nicole: UR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Nicole keeps your Warlocks alive and still hits every enemy 🔥\nWorks best with Annie, because burning enemies take more damage\nArrives on server day 98, so there’s plenty of time to save up"}, {"id": "hero-billy", "t": "Billy: UR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Billy protects your damage heroes and helps them shrug off stuns 🪆\nReally good against Rangers, especially Red Lady\nArmour first, and level Fate’s Thread before anything else"}, {"id": "hero-stellar", "t": "Stellar: SSR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Stellar is really good on bosses, because your top Warlocks hit monsters harder 🌠\nBring Stellar on Tuesdays and Fridays for Demon Blight\n6★ is the step to aim for, the boost never runs out"}, {"id": "hero-hastar", "t": "Hastar: SSR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Hastar can hold the Warlock front row until Ulfrid and Billy arrive 🌊\nThe quick stun every 5 seconds is really handy\nNo Omni Shards needed here"}, {"id": "hero-grenwald", "t": "Grenwald: SSR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Grenwald can fill in for damage while you wait for Annie and Joker 💀\nBest against monsters, so bring Grenwald along on Tuesdays and Fridays\nNo Omni Shards needed here"}, {"id": "hero-kafa", "t": "Kafa: SR Warlock", "e": "🔮", "cat": "squad", "ev": "", "body": "Kafa is a handy early Warlock until your bigger heroes turn up ☕\nLater on, 10★ in the Hall of Honor helps your troops carry a little more\nSave your badges for UR heroes"}, {"id": "undead-siege", "t": "Undead Siege", "e": "🧟", "cat": "events", "ev": "Undead Siege", "body": "Blights attack our bases for 20 waves, and shields don’t stop them 🧟\nPut your strongest squad on your walls and tick Join Defense before it starts\nStrong players can send Squads 2 and 3 to help smaller members 🩵"}, {"id": "undead-setup", "t": "Setting up Undead Siege", "e": "🧟", "cat": "lead", "ev": "Undead Siege", "body": "How leaders find the prison, pick the level and choose who can join 🧟\nPage 1 is all in the game, so anyone can use it\nPage 2 is how Blue’s HQ helps, with walls, reinforcements and ratings 🩵"}, {"id": "hunt-setup", "t": "Setting up Hunt Battle", "e": "🎯", "cat": "lead", "ev": "Hunt Battle", "body": "How leaders schedule Hunt Battle, and what to tell everyone 🎯\nPage 1 is all in the game, so anyone can use it\nPage 2 is how to confirm it in Blue’s HQ so the posts and reminders go out 🩵"}, {"id": "expedition", "t": "Expedition", "e": "🗺️", "cat": "events", "ev": "", "body": "New rounds start every Sunday, Tuesday and Thursday 🗺️\nPick the highest level you can finish, because stage 20 pays the most\nDo all three battlefields, since missed rounds don’t come back 🩵"}, {"id": "wandering-phantom", "t": "Wandering Phantom", "e": "👻", "cat": "events", "ev": "", "body": "Blights are all over the map on Sunday, so join every rally you can 👻\nJoining is free and you get rewards for up to 20 rallies\nClaim your Kingdom Quests before reset, everyone gets those 🩵"}, {"id": "demon-blight", "t": "Demon Blight", "e": "👹", "cat": "events", "ev": "Demon Blight", "body": "How to get your biggest hit on Demon Blight 👹\nWho to send each day, what to wear, and when UR gloves beat your purple ones\nTurn on War Frenzy first and use all 10 attacks 🩵"}, {"id": "alliance-league", "t": "Alliance League", "e": "🏆", "cat": "events", "ev": "", "body": "Every Alliance Duel week counts as a win or loss for 4 weeks 🏆\nThe top 4 in Elite move up to Epic, where the rewards are much bigger\nEarly wins break ties, so weeks 1 and 2 matter the most 🩵"}, {"id": "quiz-of-wisdom", "t": "Quiz of Wisdom", "e": "🦉", "cat": "events", "ev": "Quiz of Wisdom", "body": "15 questions every Sunday, with 30 seconds for each one 🦉\nThe answers we’ve seen in the game are all here\nFound a new one? Screenshot it with the green answer so we can add it 🩵"}, {"id": "smart-spending", "t": "Smart spending", "e": "💎", "cat": "dev", "ev": "", "body": "What’s worth buying on a small, mid or big budget 💎\nThings that last, like build queues, come before hero packs\nPage 2 is for mid and big budgets. It’s always fine to spend nothing 🩵"}, {"id": "blues-hq", "t": "Blue’s HQ: how to use the app", "e": "🩵", "cat": "process", "ev": "", "body": "Everything Blue’s HQ does on one page 🩵\nGet your login, put it on your phone and turn on pings\nTap the ? at the top for the full guide with pictures"}, {"id": "blues-hq-leaders", "t": "Blue’s HQ for leaders", "e": "⭐", "cat": "lead", "ev": "", "body": "What to do in your Leaders tab, and when ⭐\nFill in This week on Monday, then do your jobs every day\nTap the ? at the top to see every tool step by step"}, {"id": "falcon-quests", "t": "Falcon Quests", "e": "🦅", "cat": "dev", "ev": "", "body": "Falcon Quests only count for AD on Monday, Wednesday and Friday 🦅\nOn the other days, finish them and hold them, but claim a few when you’re nearly full\nYour limit depends on your tower level, and the table shows you when to start claiming 🩵"}];
const GMAX = 12;
// Blue, 23 Dec: a description beside each new guide, the same text she posts on Discord. Picking one (or a title or picture name that
// matches) fills in the title, text, category and event; a saved guide with no text of its own shows the matching one.
const gNorm = x => String(x || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const gDescFor = (t, exact) => { const k = gNorm(t); if (!k) return null; return GDESC.find(d => gNorm(d.t) === k || gNorm(d.id) === k || (!exact && (k.startsWith(gNorm(d.t) + ' ') || k.startsWith(gNorm(d.id) + ' ')))) || null; };
function gUseDesc(f, d) { if (!d) return; f.pre = d.id; if (!f.t || f.t === f.autoT || gDescFor(f.t) === d) f.t = d.t; if (!f.e) f.e = d.e; if (!f.body.trim()) f.body = d.body; if (!f.cat && (d.cat !== 'lead' || isLead())) f.cat = d.cat; if (!f.ev && d.ev) f.ev = d.ev; }
let XG = (() => { try { const v = JSON.parse(localStorage.getItem('bhq.xg') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } })();
let XGcan = [], xgAt = 0, xgBusy = false, gf = null, gfMsg = '', gfBusy = false, gfProg = '', gDel = '', gNote = '';
const allG = () => GUIDES.concat(XG).filter(g => gCatOf(g) !== 'lead' || isLead()); // leaders’ guides only for leaders
// Blue's two-page guides ("PAGE 2 OF 2", 25 Dec): d2 = page 2's hash, pictures guides/<id>-2.jpg and guides/<id>-2-t.webp, shown under page 1
const gPics = g => g.pics ? g.pics : g.img ? [{ img: g.img, th: g.th }] : g.by ? [] : [{ img: `guides/${g.id}.jpg`, th: `guides/${g.id}-t.webp`, w: 2, h: 3, d: g.d }].concat(g.d2 ? [{ img: `guides/${g.id}-2.jpg`, th: `guides/${g.id}-2-t.webp`, w: 2, h: 3, d: g.d2 }] : []);
const gDescText = g => { const d = GDESC.find(x => x.id === g.id) || gDescFor(g.t, true); return d && (d.cat !== 'lead' || isLead()) ? d.body : ''; };
const gTh = g => (gPics(g)[0] || {}).th || '';
const gText = t => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const gSrvName = x => x === 'all' ? 'Both alliances' : x === '376' ? 'DEN only' : 'PRSM only';
function xgSave() { try { localStorage.setItem('bhq.xg', JSON.stringify(XG)); } catch { /* full */ } }
function xgLoad(force) {
  if (!ONLINE || !S || xgBusy || (!force && Date.now() - xgAt < 600e3)) return;
  xgBusy = true; xgAt = Date.now();
  api('guides').then(r => { XG = r.rows || []; XGcan = r.can || []; xgSave(); }).catch(() => {}).finally(() => { xgBusy = false; if (tab === 'guides' && !gfBusy) render(); });
}
function gForm() {
  const f = gf, opts = XGcan.map(x => `<option value="${x}"${f.for === x ? ' selected' : ''}>${gSrvName(x)}</option>`).join('');
  const pics = f.pics.map((p, i) => `<div class="gpic"><img src="${esc(p.th)}" alt="Picture ${i + 1}"><span class="gn">${i + 1}</span><span class="gpa">${i ? `<button type="button" data-gpl="${i}" aria-label="Move picture ${i + 1} earlier">◀</button>` : ''}<button type="button" data-gpx="${i}" aria-label="Remove picture ${i + 1}">✕</button></span></div>`).join('');
  return `<form id="gaf" class="lform gaf" translate="no"><h3 class="gh">${f.id ? '✏️ Edit guide' : '➕ Add a guide'}</h3>`
    + (f.id ? '' : `<label>Ready-made text <small>(fills in the title, text and category)</small><select data-gpre><option value="">None, I’ll write my own</option>${GDESC.filter(d => d.cat !== 'lead' || isLead()).map(d => `<option value="${d.id}"${f.pre === d.id ? ' selected' : ''}>${esc(d.e)} ${esc(d.t)}</option>`).join('')}</select></label>`)
    + `<label>Title<input data-gf="t" maxlength="80" value="${esc(f.t)}" placeholder="e.g. Cheese Thief rally tips"></label>`
    + `<div class="glab">Pictures <small>(screenshots, in order, up to ${GMAX})</small></div><div class="gpics">${pics}${f.pics.length < GMAX ? `<label class="gpic gplus">${f.busyPic ? '<i>⏳</i><span>Getting them ready…</span>' : `<i>➕</i><span>${f.pics.length ? 'Add more' : 'Add pictures'}</span>`}<input type="file" accept="image/*" multiple data-gfile class="vh"></label>` : ''}</div>`
    + `<label>Text <small>(optional: steps, tips, links)</small><textarea data-gf="body" rows="5" maxlength="4000" placeholder="Anything that goes with the pictures">${esc(f.body)}</textarea></label>`
    + `<div class="g2"><label>Emoji<input data-gf="e" maxlength="8" value="${esc(f.e)}" placeholder="📗"></label><label>Shows on<select data-gf="ev"><option value="">No event</option>${GEV.map(n => `<option${f.ev === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>`
    + `<label>Category <small>(pick one)</small><select data-gf="cat"${f.cat ? '' : ' class="need"'}><option value="">Pick a category…</option>${GCAT.filter(c => c[0] !== 'lead' || isLead()).map(([k, e, n]) => `<option value="${k}"${f.cat === k ? ' selected' : ''}>${e} ${n}</option>`).join('')}</select></label>`
    + (S && S.role === 'king' ? `<p class="small muted" style="margin:0">Your guides show in both alliances.</p>` : `<label>Who sees it<select data-gf="for">${opts}</select></label><p class="small muted" style="margin:0">The other alliance sees it too, under Other alliance guides.</p>`)
    + `<p class="small muted" style="margin:0">Picking an event puts a 📘 Guide button on that event and on the leaders’ jobs for the day.</p>`
    + `<div class="hrow"><button class="btn"${gfBusy || f.busyPic ? ' disabled' : ''}>${gfBusy ? (gfProg || 'Saving…') : f.id ? 'Save' : 'Add guide'}</button><button type="button" class="btn alt" data-gcancel>Cancel</button></div>`
    + (gfMsg ? `<p class="small" style="margin:0;color:var(--bad,#a33)">${esc(gfMsg)}</p>` : '') + '</form>';
}
const gUrl = (c, q) => { let u = c.toDataURL('image/webp', q); if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/jpeg', q); return u; };
async function gPic(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('That file isn’t a picture.');
  let src;
  try { src = await createImageBitmap(file); } catch {
    src = await new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => no(new Error('Couldn’t open that picture.')); im.src = u; });
  }
  const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight, k = Math.min(1, 2000 / Math.max(sw, sh)), W = Math.round(sw * k), H = Math.round(sh * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(src, 0, 0, W, H);
  let img = c.toDataURL('image/jpeg', 0.85); if (img.length > 4.4e6) img = c.toDataURL('image/jpeg', 0.7); if (img.length > 4.6e6) throw new Error('That picture is too big. Try a smaller one.');
  const t = document.createElement('canvas'); t.width = 300; t.height = 450; const z = Math.max(300 / W, 450 / H);
  t.getContext('2d').drawImage(c, (300 - W * z) / 2, 0, W * z, H * z);
  return { nw: true, img, th: gUrl(t, 0.8), w: W, h: H, d: gHash(c) };
}
// 64-bit difference hash of a picture (9×8 grey, each pixel brighter than the one to its right = 1), so the same picture is spotted
// even after it was saved again at another size. build: the same sum for Blue's Clues pictures (GUIDES d).
function gHash(src) {
  const a = document.createElement('canvas'); a.width = 144; a.height = 128; const ga = a.getContext('2d'); ga.imageSmoothingQuality = 'high'; ga.drawImage(src, 0, 0, 144, 128);
  const b = document.createElement('canvas'); b.width = 9; b.height = 8; const gb = b.getContext('2d', { willReadFrequently: true }); gb.imageSmoothingQuality = 'high'; gb.drawImage(a, 0, 0, 9, 8);
  const p = gb.getImageData(0, 0, 9, 8).data, y = i => 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2]; let h = '';
  for (let r = 0; r < 8; r++) { let v = 0; for (let x = 0; x < 8; x++) v = (v << 1) | (y(r * 9 + x) > y(r * 9 + x + 1) ? 1 : 0); h += v.toString(16).padStart(2, '0'); }
  return h;
}
function gScroll() { requestAnimationFrame(() => { const f = document.getElementById('gaf'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); }
function gClose() { const ov = document.getElementById('gov'); if (ov) ov.hidden = true; document.documentElement.classList.remove('leadopen'); }
function onClickG(b) {
  const d = b.dataset;
  // Blue, 28 Dec: "have an option where people can ask for guides and another where people can submit tips and advice": both go to Blue's
  // mailbox (Me → Mailbox opens with that one picked)
  if (d.gfold) { gOpen = d.gfold === '1' ? Object.fromEntries(GSEC.map(([k]) => [k, 0])) : {}; try { localStorage.setItem('bhq.gopen', JSON.stringify(gOpen)); } catch {} render(); return true; }
  if (d.gask) { tab = 'me'; mb = { kind: d.gask === 'tip' ? 'tip' : 'greq', subject: '', body: '', lead: false }; mbMsg = ''; render(); setTimeout(() => { const n = $('#mailbox'); if (n) n.scrollIntoView({ behavior: 'smooth' }); const t = $('#mbs'); if (t) t.focus(); }, 50); return true; }
  if ('gadd' in d) { gNote = ''; gf = { t: '', e: '', ev: '', cat: '', body: '', pre: '', pics: [], for: XGcan.includes('all') ? 'all' : XGcan[0] }; gfMsg = ''; render(); gScroll(); return true; }
  if ('gcancel' in d) { gf = null; gfMsg = ''; render(); return true; }
  if (d.gpx && gf) { gf.pics.splice(+d.gpx, 1); render(); return true; }
  if (d.gpl && gf) { const i = +d.gpl; [gf.pics[i - 1], gf.pics[i]] = [gf.pics[i], gf.pics[i - 1]]; render(); return true; }
  if (d.gedit) { const g = XG.find(x => x.id === d.gedit); if (!g) return true;
    gf = { id: g.id, t: g.t, e: g.e, ev: g.ev[0] || '', cat: g.cat || '', body: g.body || '', for: g.srv, pics: gPics(g).map(p => ({ k: p.k, th: p.th, d: p.d })) }; gfMsg = ''; gDel = ''; gNote = '';
    gClose(); tab = 'guides'; render(); gScroll(); return true; }
  if (d.gdel) {
    if (gDel !== d.gdel) { gDel = d.gdel; b.textContent = 'Tap again to remove'; return true; }
    const id = d.gdel; gDel = ''; b.disabled = true; b.textContent = 'Removing…';
    api('guidedel', { id }).then(() => { XG = XG.filter(x => x.id !== id); xgSave(); gClose(); render(); })
      .catch(() => { b.disabled = false; b.textContent = 'Couldn’t remove. Tap to try again'; });
    return true;
  }
  return false;
}
function onInputG(e) { const k = e.target.dataset && e.target.dataset.gf; if (!k || !gf) return false; gf[k] = e.target.value; return true; }
document.addEventListener('change', e => {
  if (!e.target.dataset || !('gpre' in e.target.dataset) || !gf || gf.id) return;
  const d = GDESC.find(x => x.id === e.target.value);
  if (d) { if (gf.pre && gf.pre !== d.id) { const o = GDESC.find(x => x.id === gf.pre); if (o) { if (gf.body === o.body) gf.body = ''; if (gf.t === o.t) gf.t = ''; if (gf.e === o.e) gf.e = ''; if (gf.cat === o.cat) gf.cat = ''; if (gf.ev === o.ev) gf.ev = ''; } } gUseDesc(gf, d); }
  else gf.pre = '';
  render();
});
document.addEventListener('change', e => {
  if (!e.target.dataset || !('gfile' in e.target.dataset) || !gf) return;
  const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
  const f = gf; f.busyPic = true; gfMsg = ''; render();
  (async () => {
    for (const file of files) {
      if (f.pics.length >= GMAX) { gfMsg = `That’s ${GMAX} pictures. Start a new guide for more.`; break; }
      try { const p = await gPic(file), dup = gDupOf(p.d) || (f.pics.some(q => q.d && gHam(q.d, p.d) <= 10) ? 'this guide' : null);
        if (dup) { gfMsg = dup === 'this guide' ? 'You’ve added that picture already.' : `That picture is already in “${dup}”, so it wasn’t added.`; continue; }
        f.pics.push(p); if (!f.t) f.t = f.autoT = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').slice(0, 80);
        if (!f.id && !f.pre) gUseDesc(f, gDescFor(file.name.replace(/\.[a-z0-9]+$/i, '')) || gDescFor(f.t)); } catch (err) { gfMsg = err.message; }
    }
  })().finally(() => { f.busyPic = false; if (gf === f) render(); });
});
// guideadd/guideedit first, then each new picture on its own (guidepic), then the order if new ones were moved between old ones.
// A picture that's uploaded is marked as saved straight away, so pressing Save again after an error never sends it twice.
async function gSave(f) {
  const base = { t: f.t.trim(), e: f.e.trim(), ev: f.ev ? [f.ev] : [], cat: f.cat, for: f.for, body: f.body.trim() };
  let row = f.id ? (await api('guideedit', { id: f.id, ...base, order: f.pics.filter(p => !p.nw).map(p => p.k) })).row : (await api('guideadd', base)).row;
  f.id = row.id;
  const news = f.pics.filter(p => p.nw); let n = 0;
  for (const p of news) {
    gfProg = `Uploading picture ${++n} of ${news.length}…`; render();
    row = (await api('guidepic', { id: row.id, img: p.img, th: p.th, w: p.w, h: p.h, d: p.d })).row;
    const got = row.pics[row.pics.length - 1]; Object.assign(p, { nw: false, k: got.k, th: got.th, img: undefined });
  }
  const want = f.pics.map(p => p.k);
  if (news.length && want.join('|') !== row.pics.map(p => p.k).join('|')) row = (await api('guideedit', { id: row.id, ...base, order: want })).row;
  return row;
}
function onSubmitG(e) {
  if (e.target.id !== 'gaf') return false;
  e.preventDefault(); if (gfBusy || !gf) return true;
  const f = gf, wasEdit = !!f.id; gfMsg = '';
  if (!f.t.trim()) { gfMsg = 'Give the guide a title.'; render(); return true; }
  if (!f.pics.length && !f.body.trim()) { gfMsg = 'Add a picture or some text first.'; render(); return true; }
  if (!f.cat) { gfMsg = 'Pick a category first.'; render(); return true; }
  gfBusy = true; gfProg = ''; render();
  gSave(f).then(row => { XG = [row].concat(XG.filter(x => x.id !== row.id)); xgSave(); gf = null; gNote = wasEdit ? 'Saved ✓' : f.cat === 'lead' ? 'Guide added ✓ leaders can see it now' : 'Guide added ✓ everyone can see it now'; if (!wasEdit && S && S.role !== 'king') gPop = row.t; })
    .catch(err => { gfMsg = err.message; if (f.id) XG = XG.filter(x => x.id !== f.id); }).finally(() => { gfBusy = false; gfProg = ''; render(); if (!gf) xgLoad(true); });
  return true;
}

// ---------- 🔍 Search the whole app (Blue, 28 Dec: "have a lil search tab at the top of the blues hq app so ppl can search stuff up if they
// can’t find it"). The 🔍 in the header opens it: places in the app, today's checklist, guides and this week's events. Tapping a result
// goes there (and opens a guide straight away).
let qsQ = '';
function qsPlaces() {
  const L = isLead(), lead = (k, e, t, kw) => ({ e, t, w: 'Leaders', kw, go: { tab: 'lead', lsub: k } });
  return [
    { e: '📣', t: 'Notices', w: 'Notices', kw: 'announcements news king urgent', go: { tab: 'notices' } },
    { e: '✅', t: 'Today’s checklist', w: 'Today → My day', kw: 'tasks daily to do tick dailies', go: { tab: 'today', sub: 'day' } },
    { e: '⏱️', t: 'My timers', w: 'Today → Timers', kw: 'timer alarm ping reminder covert ops shield bubble', go: { tab: 'today', sub: 'timers', id: 'timers' } },
    { e: '⚔️', t: 'Alliance Duel plan', w: 'Today → AD & SB', kw: 'duel ad points theme what scores', go: { tab: 'today', sub: 'duel' } },
    { e: '⏳', t: 'Survival Battle rounds', w: 'Today → AD & SB', kw: 'sb speedup rounds double dip survival battle', go: { tab: 'today', sub: 'duel', sel: '.rds' } },
    { e: '📍', t: 'Today’s events', w: 'Events → Today', kw: 'events today sign up join', go: { tab: 'events', sub: 'today' } },
    { e: '🗓️', t: 'This week’s events', w: 'Events → Week', kw: 'calendar schedule week next week', go: { tab: 'events', sub: 'week' } },
    { e: '🏆', t: 'Event levels and ratings', w: 'Events → Levels', kw: 'levels rating rate undead siege might needed', go: { tab: 'events', sub: 'levels' } },
    { e: '📘', t: 'Guides', w: 'Guides', kw: 'guide how to help learn', go: { tab: 'guides' } },
    { e: '🐪', t: 'Caravan', w: 'Alliance → Caravan', kw: 'caravan coachman roster turn driver', go: { tab: 'alliance', sub: 'caravan' } },
    { e: '🧪', t: 'Elixir Scramble teams', w: 'Alliance → Elixir', kw: 'elixir team plan scramble game', go: { tab: 'alliance', sub: 'elixir' } },
    { e: '🏛️', t: 'Alliance tech', w: 'Alliance → Tech', kw: 'tech research donate donation', go: { tab: 'alliance', sub: 'tech' } },
    ...(ONLINE ? [{ e: '🎁', t: 'Gift codes', w: 'Alliance → Codes', kw: 'gift code codes redeem rewards free', go: { tab: 'alliance', sub: 'codes', id: 'codes' } }] : []),
    { e: '🏖️', t: 'Time off', w: L ? 'Alliance → Time off' : 'Me', kw: 'away holiday vacation time off break', go: L ? { tab: 'alliance', sub: 'away' } : { tab: 'me', id: 'away' } },
    { e: '⚔️', t: 'Battle Builder', w: 'Me', kw: 'battle builder squad heroes formation team lineup', go: { tab: 'me' } },
    ...(ONLINE ? [{ e: '📮', t: 'Mailbox', w: 'Me → Mailbox', kw: 'mail message idea feedback help safe house report send guide request tip advice rank', go: { tab: 'me', id: 'mailbox' } },
      { e: '🔔', t: 'Notifications', w: 'Me → Notifications', kw: 'notifications push pings alerts phone', go: { tab: 'me', id: 'notif' } },
      { e: '🙂', t: 'Your account', w: 'Me → Your account', kw: 'pin username password picture avatar language translate change', go: { tab: 'me', id: 'acct' } },
      { e: '⏰', t: 'Alarms on silent', w: 'Me', kw: 'alarm silent iphone shortcut', go: { tab: 'me', id: 'alarms' } }] : []),
    ...(L ? [ONLINE && lead('duty', '✅', 'Today’s jobs', 'jobs duties tasks leaders posts'), ONLINE && lead('inbox', '📮', 'Leaders’ mailbox', 'inbox help requests mail'),
      ONLINE && lead('recaps', '🗞️', 'Server recaps', 'recap news server'), ONLINE && lead('roles', '🧭', 'Roles', 'roles who does what'),
      ONLINE && lead('posts', '📣', 'Posts', 'posts discord mail notices schedule'), lead('help', '🤝', 'Needs help', 'weak squad needs help'),
      lead('roster', '📋', 'Roster', 'roster members list might'), lead('activity', '📈', 'Activity', 'activity quiet inactive tracker'), lead('kvk', '🏰', 'KvK attendance', 'kvk kingdom war attendance saturday battle royal city who came'),
      lead('stats', '📊', 'Stats', 'stats growth strongest'), lead('tech', '🏛️', 'Alliance tech (leaders)', 'tech donors')].filter(Boolean) : []),
    ...(typeof canLogins === 'function' && canLogins() ? [{ e: '🔑', t: 'Logins', w: 'Logins', kw: 'logins pins accounts', go: { tab: 'logins' } }] : [])
  ];
}
function qsIndex() {
  const out = qsPlaces().map(x => ({ ...x, g: 'In the app' }));
  try { const c = ctx(today()); for (const x of checkItems(c)) out.push({ e: x.cy ? '⏱️' : '☑️', t: x.name, w: 'Today’s checklist', kw: x.tip || '', g: 'Checklist', go: { tab: 'today', sub: 'day', sel: `[data-ck="${x.id}"]` } }); } catch {}
  try { for (const x of gAll()) out.push({ e: x.g.e || '📘', t: x.g.t, w: gSecName(gSecOf(x.g)), kw: x.g.body || gDescText(x.g) || '', g: 'Guides', go: { guide: x.g.id } }); } catch {}
  try { const cfg = SRV[SET.srv], t = today(), seen = new Set();
    for (let i = 0; i < 7; i++) { const k = add(t, i), e = events(cfg, k);
      for (const r of e.rows.concat(e.tags)) { const n = r.n.replace(/ \d$/, ''); if (seen.has(n)) continue; seen.add(n);
        out.push({ e: r.e || '📅', t: r.n, w: `${i ? DN[dow(k)] : 'Today'}${typeof r.h === 'number' ? ' ' + tx(k, r.h) : ''}`, kw: n, g: 'Events', go: { tab: 'events', sub: i ? 'week' : 'today', id: i ? 'evd-' + k : '' } }); } } } catch {}
  return out;
}
let QS = [];
function qsResults() {
  const q = gNormQ(qsQ);
  if (!q) return `<p class="small muted qsh">Type a few letters: a guide, an event, a timer, a part of the app…</p>`;
  const hits = QS.map((x, i) => ({ x, i, hay: gNormQ([x.t, x.w, x.kw].join(' ')), tt: gNormQ(x.t) })).filter(y => gHit(y.hay, q))
    .sort((a, b) => (b.tt.startsWith(q) - a.tt.startsWith(q)) || (gHit(b.tt, q) - gHit(a.tt, q)));
  if (!hits.length) return `<p class="small muted qsh">Nothing found. Try another word, or ask in 👤 Me → Mailbox.</p>`;
  return ['In the app', 'Checklist', 'Guides', 'Events'].map(gname => { const hs = hits.filter(y => y.x.g === gname).slice(0, 8); return hs.length ? `<h3 class="qsg">${gname}</h3><ul class="qsl">${hs.map(({ x, i }) => `<li><button class="qsr" data-qsgo="${i}"><span class="qse" aria-hidden="true">${x.e}</span><span class="qst"><b>${esc(x.t)}</b><small>${esc(x.w)}</small></span></button></li>`).join('')}</ul>` : ''; }).join('');
}
function qsOpen() {
  QS = qsIndex();
  let ov = document.getElementById('qso');
  if (!ov) { ov = document.createElement('div'); ov.id = 'qso'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Search Blue’s HQ'); document.body.append(ov);
    ov.addEventListener('input', e => { if (e.target.id === 'qsi') { qsQ = e.target.value; ov.querySelector('.qsres').innerHTML = qsResults(); try { i18nApply(ov.querySelector('.qsres')); } catch {} } });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') qsClose(); });
    ov.addEventListener('click', e => { const b = e.target.closest('[data-qsgo],[data-qsclose]'); if (!b) return; if ('qsclose' in b.dataset) { qsClose(); return; } const x = QS[+b.dataset.qsgo]; if (x) qsGo(x.go); }); }
  ov.innerHTML = `<div class="lobar qsbar"><input type="search" id="qsi" placeholder="🔍 Search Blue’s HQ" aria-label="Search Blue’s HQ" autocomplete="off" enterkeyhint="search" value="${esc(qsQ)}"><button class="btn alt sm" data-qsclose>Close</button></div><div class="qsres">${qsResults()}</div>`;
  ov.hidden = false; document.documentElement.classList.add('leadopen');
  try { i18nApply(ov); } catch {}
  const i = ov.querySelector('#qsi'); if (i) { i.focus(); i.select(); }
}
function qsClose() { const ov = document.getElementById('qso'); if (ov) ov.hidden = true; if (!document.querySelector('#gov:not([hidden]), #leadov:not([hidden])')) document.documentElement.classList.remove('leadopen'); }
function qsGo(o) {
  qsClose();
  if (o.guide) { guideOpen(o.guide); return; }
  tab = o.tab; if (o.sub) subSel[o.tab] = o.sub; if (o.lsub) lsub = o.lsub; msg = ''; render(); pageTo(0);
  setTimeout(() => { const n = o.sel ? document.querySelector('#main ' + o.sel) : o.id ? document.getElementById(o.id) : null; const box = n && (n.closest('.ck') || n);
    if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); box.classList.add('qsflash'); setTimeout(() => box.classList.remove('qsflash'), 1800); } }, 80);
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#qsb'); if (b) { e.preventDefault(); qsOpen(); } });
