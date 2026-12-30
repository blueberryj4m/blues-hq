// ---------- the demo (demo/make.mjs puts this inside the app's own script, so it can move the app around) ----------
const DEMO = window.BHQDEMO;
let dStep = -1, dBusy = false;
const dEl = id => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; document.body.append(e); } return e; };
let dToastT = 0;
function dToast(t) { const e = dEl('dtoast'); e.innerHTML = `<span role="status">${esc(t)}</span>`; clearTimeout(dToastT); dToastT = setTimeout(() => { e.innerHTML = ''; }, 3200); }
const DTOUR = [
  { as: 'member', tab: 'notices', at: 'Elixir teams are up', h: 'One page to check each day', p: 'Posts from the leaders, then what’s just for this player: coachman day, Elixir spot and what to upgrade next.' },
  { as: 'member', tab: 'today', sub: 'day', at: 'Today’s checklist', h: 'A checklist that knows what day it is', p: 'It changes with the AD day and the events that are on. Tap ⓘ on a line for a tip.' },
  { as: 'member', tab: 'today', sub: 'duel', at: 'Speedups today', raw: 1, h: 'Which speedups to use, and when', p: 'A yes or no for each one, matched to the AD day and the Survival Battle rounds.' },
  { as: 'member', tab: 'events', sub: 'today', h: 'See who’s coming before it starts', p: 'Members tap what they’ll join and the leaders see the numbers straight away.' },
  { as: 'member', tab: 'guides', at: '#gcat-events', h: () => `${gAll().length} picture guides`, p: 'Heroes, squads, gear, spending and every event we run, all searchable. A few open in full here, the rest are previews.' },
  { as: 'member', tab: 'me', h: 'Everyone’s own account', p: 'Might, squads and what to level next, updated every day. It’s in 6 languages too.' },
  { as: 'leader', tab: 'lead', lsub: 'duty', at: 'Today’s jobs', h: 'Every leader job, and who’s on it', p: 'Nothing gets missed or done twice. Open a job and the mail, notice or Discord post is already written.' },
  { as: 'leader', tab: 'lead', lsub: 'elixir', es: 'opt', at: '#ltool', tap: 'Generate', then: 'All three pairs', h: 'Elixir teams built from the sign-ups', p: 'It picks the best two times, splits Team A and Team B and gives everyone a position.' },
  { as: 'leader', tab: 'lead', lsub: 'caravan', at: '#ltool', h: 'Fair turns for coachman', p: 'Whoever’s had the fewest turns goes first. If today’s pick is offline, it lists who to give it to.' },
  { as: 'leader', tab: 'lead', lsub: 'help', at: '#main .card:nth-of-type(4)', h: 'Who needs a hand', p: 'It spots anyone falling behind, with their next steps and a DM ready to copy.' },
  { as: 'leader', tab: 'lead', lsub: 'activity', at: 'Activity', h: 'Who’s active and who’s gone quiet', p: 'The tiles next to it have KvK attendance, might growth and alliance tech.' },
  { as: 'leader', tab: 'lead', lsub: 'duty', h: 'That’s the tour', p: 'In the real app everyone has their own login. It goes on your Home Screen and pings your phone for events, AD rounds and your caravan day.', end: 1 }
];
async function demoAs(who) {
  const u = DEMO.who[who]; if (S && S.u === u) return;
  if (S) { TOK = ''; S = null; FS = {}; LIVE = {}; try { localStorage.removeItem('bhq.live'); } catch {} }
  await doLogin2(u, DEMO.pin(u), true);
}
function dBar() {
  const me = S ? (isLead() ? 'leader' : 'member') : '';
  document.getElementById('dbar').innerHTML = `<span class="dl">Demo</span><span class="dseg" role="group" aria-label="Look around as">${[['member', 'Member'], ['leader', 'Leader']].map(([k, l]) => `<button type="button" data-das="${k}" class="${me === k ? 'on' : ''}" aria-pressed="${me === k}">${l}</button>`).join('')}</span><button type="button" class="dgo" data-dgo="0">Tour</button>`;
}
function dScroll({ at, raw }) {
  if (!at) return pageTo(0);
  const e = /^[#.]/.test(at) ? document.querySelector(at) : [...document.querySelectorAll('#main h2, #main h3')].find(x => x.textContent.includes(at)), c = e && ((!raw && e.closest('.card')) || e);
  if (!c) return pageTo(0);
  const hd = document.getElementById('hdr'); pageTo(Math.max(0, pageY() + c.getBoundingClientRect().top - (getComputedStyle(hd).position === 'sticky' ? hd.offsetHeight : 0) - 10));
}
async function dGo(i) {
  if (dBusy) return; dBusy = true;
  try {
    const s = DTOUR[i]; dStep = i; dEl('dwel').remove(); await demoAs(s.as);
    tab = s.tab; if (s.sub) subSel[s.tab] = s.sub; if (s.lsub) lsub = s.lsub; if (s.es) ltEsub = s.es; msg = ''; lopen = '';
    document.documentElement.classList.add('dtouring'); render(); dCard(); dBar(); dScroll(s);
    if (s.at === '#ltool') { for (let n = 0; n < 40 && !(document.querySelector('#ltool .ltsrv') && document.querySelector('#ltool').offsetHeight > 200); n++) await new Promise(r => setTimeout(r, 100)); if (dStep === i) dScroll(s);
      const b = s.tap && [...document.querySelectorAll('#ltool button')].find(x => x.offsetHeight && x.textContent.includes(s.tap)); if (b) b.click(); if (s.then) { await new Promise(r => setTimeout(r, b ? 500 : 0)); if (dStep === i) dScroll({ at: s.then, raw: 1 }); } }
  } finally { dBusy = false; }
}
function dCard() {
  const s = DTOUR[dStep], e = dEl('dtour'); if (!s) { e.remove(); document.documentElement.classList.remove('dtouring'); return; }
  e.innerHTML = `<div role="region" aria-label="Tour"><h2>${esc(typeof s.h === 'function' ? s.h() : s.h)}</h2><p>${esc(s.p)}</p><div class="dfoot"><span>${dStep + 1} of ${DTOUR.length}</span><span>${dStep && !s.end ? '<button type="button" data-dgo="-1">Back</button>' : ''}${s.end ? '' : '<button type="button" data-dx>Close</button>'}${s.end ? '<button type="button" data-das="member">As a member</button><button type="button" class="on" data-dx>Look around</button>' : `<button type="button" class="on" data-dgo="1">Next</button>`}</span></div></div>`;
}
const dEnd = () => { dStep = -1; dCard(); };
function dWelcome() {
  dEnd(); dEl('dwel').innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="dwelh"><img src="art/blue.webp" alt=""><h1 id="dwelh">Blue’s HQ</h1><p>The app our alliance runs on. This is a demo you can tap around in, as a member or as a leader.</p><button type="button" class="on" data-dgo="0">Show me around</button><button type="button" data-das="member">Look around as a member</button><button type="button" data-das="leader">Look around as a leader</button><p class="dn">Every player and number in here is made up, and nothing you tap gets saved.</p></div>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('[data-das],[data-dgo],[data-dx]'); if (!t) return; e.preventDefault(); e.stopImmediatePropagation();
  if ('dx' in t.dataset) return dEnd();
  if (t.dataset.dgo) return dGo(+t.dataset.dgo === 0 ? 0 : dStep + +t.dataset.dgo);
  if (dBusy) return; dBusy = true;
  try { dEnd(); const w = document.getElementById('dwel'), who = t.dataset.das; await demoAs(who); if (w) w.remove(); tab = who === 'leader' ? 'lead' : 'notices'; lsub = 'duty'; msg = ''; render(); dBar(); pageTo(0); } finally { dBusy = false; }
}, true);
// things that only a real phone, login or Discord can do say so instead of doing nothing
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="shortcuts:"]'); if (a) { e.preventDefault(); e.stopImmediatePropagation(); dToast('In the real app this sets an alarm on your phone.'); return; }
  const l = e.target.closest && e.target.closest('[data-logout]'); if (l) { e.preventDefault(); e.stopImmediatePropagation(); dWelcome(); }
}, true);
saveIcs = () => dToast('In the real app this adds it to your phone’s calendar.');
pushSub = async (topics, quiet) => { DEV.push = { on: 1, topics, quiet: quiet && quiet.f !== quiet.t ? { f: quiet.f, t: quiet.t } : null }; saveDev(); };
ocrWorker = () => Promise.reject(new Error('Reading screenshots is switched off in the demo.'));
// guides outside the sample open as their small preview
const DFULL = new Set(DEMO.full), dOpen0 = guideOpen;
guideOpen = id => { dOpen0(id); const g = allG().find(x => x.id === id), b = document.querySelector('#gov .gimg'); if (g && b && !g.by && !DFULL.has(id)) b.insertAdjacentHTML('afterbegin', '<p class="dprev">This one’s a small preview. The full guide opens in the real app.</p>'); };
DEMO.say = t => setTimeout(() => dToast(t), 60);
function demoStart() { if (S) { dBar(); render(); } else dWelcome(); }
