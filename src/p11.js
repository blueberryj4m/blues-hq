// ---------- How to use Blue's HQ (the ? button) ----------
// Blue, 28 Dec: "basically a complete wiki on how to use the blue’s HQ app. with photos and everything". The same pages are in the
// alliances' Discords. Words and pictures come from howto/pages.mjs: howto/shoot.mjs makes site/howto/<server>/*.webp and
// howto/text.mjs makes site/howto/pages.json. The file is only fetched when someone taps ?. Leaders also get the leaders' pages
// (howto/lead-pages.mjs, lead.json), the same ones as in the R4 guides on Discord.
let HOWTO = null;
const HT_SUB = { 'today|day': 'my-day', 'today|timers': 'timers', 'today|duel': 'duel', 'events|today': 'are-you-in', 'events|week': 'event-list', 'events|levels': 'levels', 'alliance|caravan': 'caravan', 'alliance|elixir': 'elixir', 'alliance|tech': 'tech', 'alliance|codes': 'codes', notices: 'notices', guides: 'guides', me: 'me', logins: 'l-logins',
  'lead|duty': 'l-jobs', 'lead|posts': 'l-posts', 'lead|inbox': 'l-mail', 'lead|recaps': 'l-recaps', 'lead|caravan': 'l-coachman', 'lead|elixir': 'l-signups', 'lead|help': 'l-help', 'lead|activity': 'l-activity', 'lead|kvk': 'l-kvk', 'lead|roster': 'l-roster', 'lead|stats': 'l-roster', 'lead|roles': 'l-roles', 'lead|tech': 'l-tech' };
const htHere = () => HT_SUB[tab] || HT_SUB[tab + '|' + (tab === 'lead' ? lsub : SUBS[tab] ? subOf(tab) : '')] || '';
const htText = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
const htOf = d => (d && d.pages[SRV[SET.srv].al]) || [], htLead = () => isLead() && HOWTO ? htOf(HOWTO.lead) : [];
const htPages = () => [...htOf(HOWTO), ...htLead()];
function htPage(p) {
  return `<article class="htp"><h2>${esc(p.e)} ${esc(p.h)}</h2>${p.where ? `<p class="htw">${esc(p.where)}</p>` : ''}
${p.w ? `<img src="howto/${htLead().includes(p) ? 'lead/' : ''}${esc(SET.srv)}/${esc(p.id)}.webp?v=${esc((htLead().includes(p) ? HOWTO.lead : HOWTO).v)}" width="${p.w}" height="${p.hh}" alt="Picture of ${esc(p.h)} with numbered arrows">` : ''}
${(p.pts || []).length ? `<ol>${p.pts.map(x => `<li><span>${htText(x)}</span></li>`).join('')}</ol>` : ''}${(p.more || []).length ? `<ul>${p.more.map(x => `<li>${htText(x)}</li>`).join('')}</ul>` : ''}</article>`;
}
function htView(id) {
  const ov = document.getElementById('hto'), P = htPages(), i = P.findIndex(p => p.id === id), here = P.find(p => p.id === htHere());
  const go = (p, l) => p ? `<button class="btn alt sm" data-ht="${esc(p.id)}">${l}</button>` : '<span></span>', row = p => `<button class="htr" data-ht="${esc(p.id)}"><span>${esc(p.e)}</span><b>${esc(p.h)}</b><i>›</i></button>`;
  ov.innerHTML = `<div class="lobar"><button class="btn alt sm" ${i < 0 ? 'data-htclose' : 'data-ht=""'}>← ${i < 0 ? 'Back' : 'All pages'}</button><b>How to use Blue’s HQ</b>${i < 0 ? '' : '<button class="btn alt sm" data-htclose aria-label="Close">✕</button>'}</div><div class="htb">${i >= 0
    ? htPage(P[i]) + `<div class="htn">${go(P[i - 1], '← Before')}${go(P[i + 1], 'Next →')}</div>`
    : !HOWTO ? '<p class="htw">Loading…</p>' : !P.length ? '<p class="htw">Couldn’t load the pages. Check your connection and try again.</p>'
      : `${here ? `<h3>This page</h3>${row(here)}` : ''}${[['', HOWTO.groups, htOf(HOWTO)], ...(htLead().length ? [['⭐ Leaders: ', HOWTO.lead.groups, htLead()]] : [])].map(([t, G, L]) => Object.entries(G).map(([g, n]) => `<h3>${t}${esc(n)}</h3>${L.filter(p => p.group === g).map(row).join('')}`).join('')).join('')}`}
${i < 0 ? '<button class="btn sm httour" data-httour>🎓 Take the tour</button>' : ''}</div>`;
  ov.querySelector('.htb').scrollTop = 0;
}
async function htOpen(id = '') {
  let ov = document.getElementById('hto');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'hto'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'How to use Blue’s HQ'); document.body.append(ov);
    ov.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if ('htclose' in b.dataset) htClose(); else if ('httour' in b.dataset) { htClose(); tut = 0; tutSet = 'm'; render(); } else if ('ht' in b.dataset) htView(b.dataset.ht); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) htClose(); });
  }
  ov.hidden = false; document.documentElement.classList.add('leadopen'); htView(id);
  if (!HOWTO || HOWTO.bad) { try { const r = await fetch('howto/pages.json'); if (!r.ok) throw 0; HOWTO = await r.json(); } catch { HOWTO = { bad: 1, pages: {}, groups: {} }; } if (!ov.hidden) htView(id); }
  if (isLead() && !HOWTO.bad && !HOWTO.lead) { try { const r = await fetch('howto/lead.json'); if (r.ok) { HOWTO.lead = await r.json(); if (!ov.hidden && !id) htView(id); } } catch {} }
}
const htClose = () => { document.getElementById('hto').hidden = true; document.documentElement.classList.remove('leadopen'); };
