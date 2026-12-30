// ---------- Alliance HQ (members app): login, roles, views ----------
// Data comes from data.js (window.APPDATA), rebuilt by Claude after each daily reset. Every login's data is locked
// with that login's PIN (PBKDF2 + AES-GCM); alliance-wide and leader data are locked with keys that only those logins carry.
const APP = window.APPDATA || null;
const APP_URL = /(^|\.)github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/[^/]*$/, '') : 'https://claude.ai/artifact/SnKNYWQ1YnD3GYyMVjC7WH';
const LS = 'allianceapp.v1';
const store = { get() { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch {} } };
let DEV = store.get(); // this device only: {local, srv, keep: {u, k}}
const SET = { local: !!DEV.local, srv: DEV.srv || '402', res: {}, clk: DEV.clk === '12' || DEV.clk === '24' ? DEV.clk : '' };
const saveDev = () => { DEV.local = SET.local; DEV.srv = SET.srv; DEV.clk = SET.clk; store.set(DEV); };
// 12h / 24h clock for your own time (Blue, 23 Dec: "add 24 hr time as an option next to sever time/ local"). Until someone picks,
// it follows the phone's own setting. Server time is always 24-hour, like the game.
const PHONE24 = (() => { try { return ['h23', 'h24'].includes(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle); } catch { return false; } })();
function clk24() { return SET.clk ? SET.clk === '24' : PHONE24; }
let S = null; // session: {u, n, role, srvs, me, AL, LD, KG}
let tab = 'notices', lsub = ONLINE ? 'duty' : 'help', lq = '', lsort = ['might', -1], lopen = '', kq = '', ksrv = 'all', wsel = 0, msg = '', hall = false, busy = false, lerr = '', copied = '';

// usernames: same rules as the builder (look-alike letters read as Latin, real Cyrillic names by sound)
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e', ґ: 'g' };
const CAPS = { А: 'a', В: 'b', Е: 'e', К: 'k', М: 'm', Н: 'h', О: 'o', Р: 'p', С: 'c', Т: 't', У: 'y', Х: 'x', І: 'i' };
const LOOK = { р: 'p', с: 'c', у: 'y', х: 'x', е: 'e', о: 'o', а: 'a', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', һ: 'h', ӏ: 'l', ԛ: 'q', ԝ: 'w', ѵ: 'v', ӧ: 'o', ё: 'e' };
function uname(s) {
  const str = String(s || '').normalize('NFKC');
  const sound = /[бгджзийлптфцчшщъыьэюяБГДЖЗИЙЛПФЦЧШЩЪЫЬЭЮЯ]/.test(str);
  let out = '';
  for (const ch of str) {
    const lo = ch.toLowerCase();
    if (!sound && CAPS[ch]) out += CAPS[ch];
    else if (!sound && LOOK[ch]) out += LOOK[ch];
    else if (TR[lo] !== undefined) out += TR[lo];
    else out += ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  return out.replace(/[^a-z0-9]/g, '');
}

// ---------- unlocking ----------
const te = new TextEncoder(), tdc = new TextDecoder();
const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64 = u8 => { let s = ''; u8.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)));
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
async function pinBits(u, pin) {
  const salt = (await sha('lasylum-app|salt|' + u)).slice(0, 16);
  const base = await crypto.subtle.importKey('raw', te.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: APP.iter, hash: 'SHA-256' }, base, 256));
}
async function openBox(raw, sealed) {
  const [iv, ct] = sealed.split('.').map(ub64);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(tdc.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)));
}
async function unlock(u, raw) {
  const id = hex(await sha('lasylum-app|id|' + u)).slice(0, 24), sealed = APP && APP.u[id];
  if (!sealed) return null;
  let b; try { b = await openBox(raw, sealed); } catch { return null; }
  const s = { u: b.u, n: b.n, role: b.role, srvs: b.srvs, me: b.me || {}, AL: {}, LD: {}, KG: null };
  for (const [sv, k] of Object.entries(b.ak || {})) if (APP.al[sv]) s.AL[sv] = await openBox(ub64(k), APP.al[sv]);
  for (const [sv, k] of Object.entries(b.lk || {})) if (APP.ld[sv]) s.LD[sv] = await openBox(ub64(k), APP.ld[sv]);
  if (b.kk && APP.kg) s.KG = await openBox(ub64(b.kk), APP.kg);
  return s;
}
function startSession(s) { if (!DEV.tut) { tut = 0; tutSet = 'm'; }
  S = s; if (!S.srvs.includes(SET.srv)) SET.srv = S.srvs[0]; saveDev();
  if (!['notices', 'today', 'me', 'events', 'guides', 'alliance'].includes(tab) && !(tab === 'lead' && isLead()) && !(tab === 'logins' && canLogins())) tab = 'notices';
}
const isLead = () => S && (S.role === 'leader' || S.role === 'king');
async function doLogin(u, pin, keep) {
  if (ONLINE) return doLogin2(u, pin, keep);
  busy = true; lerr = ''; render();
  try {
    const name = uname(u), raw = await pinBits(name, String(pin).replace(/\D/g, ''));
    const s = await unlock(name, raw);
    if (!s) { lerr = 'That username and PIN don’t match. Check them against the message you got, or ask a leader.'; return; }
    DEV.keep = keep ? { u: name, k: b64(raw) } : null; startSession(s); tab = 'notices';
  } catch (e) { lerr = 'Couldn’t open your login on this browser. Try again, or open the link in another browser.'; }
  finally { busy = false; render(); pageTo(0); }
}
function logout() { if (ONLINE) return logout2(); S = null; DEV.keep = null; saveDev(); tab = 'notices'; render(); }

// ---------- KvK on/off for this week comes from the alliance data (Blue sets it in her HQ's AD opponent notice) ----------
const oppOf = (srv, k) => { const a = S && S.AL[srv], o = a && a.opp; return o && o.day && wk(o.day) === wk(k) ? o : null; };
// no KvK: from the old HQ opponent post or the leaders' 🗓️ This week; those weeks have Origin of the Curse instead (Blue, 22 Dec)
function noKvk(c) { const o = oppOf(c.srv, c.k); if (o && o.noKvk) return true; try { return !!planWeek(c.srv, c.k).nokvk; } catch (e) { return false; } }
const fm = n => n == null ? '–' : Math.abs(n) >= 1e9 ? (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B' : Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.abs(n) >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
const nf = n => n == null ? '–' : Number(n).toLocaleString('en-AU');
const fd = k => `${DN[dow(k)]} ${kd(k).getUTCDate()} ${MN[kd(k).getUTCMonth()]}`;
const kt = (b, s) => `<div class="kt"><b>${b}</b><span>${s}</span></div>`;
const stars = (n, f) => `${n}★${f ? `<sup>+${f}</sup>` : ''}`;
const myAcc = () => S && S.me[SET.srv];
const myAl = () => S && S.AL[SET.srv];

// ---------- header ----------
function header() {
  const cfg = SRV[SET.srv];
  document.documentElement.style.setProperty('--srv', cfg.color); document.documentElement.style.setProperty('--srvt', cfg.tint);
  if (!S) { $('#hdr').innerHTML = `<div class="row"><div class="brand"><div><h1>${BRAND}</h1><span>DEN · PRSM</span></div></div></div>`; $('#nav').innerHTML = ''; return; }
  const m = myAcc(), tabs = NAV.concat(isLead() ? [['lead', '⭐', 'Leaders']] : [], canLogins() ? [['logins', '🔑', 'Logins']] : []);
  $('#hdr').innerHTML = `<div class="row"><div class="brand"><div><h1>${BRAND}</h1><span>${esc(cfg.al)} · server ${SET.srv}</span></div></div>
<div class="hbtns"><button class="hb" id="qsb" aria-label="Search Blue’s HQ">🔍</button>${S.srvs.length > 1 ? `<div class="srvsw" role="group" aria-label="Alliance">${S.srvs.map(s => `<button class="${s === SET.srv ? 'on' : ''}" aria-pressed="${s === SET.srv}" data-srv="${s}">${SRV[s].al}</button>`).join('')}</div>` : ''}${bootyBtn()}<button class="hb" id="help" aria-label="How to use Blue’s HQ">?</button></div></div>
<div class="who">${avatarOf() ? `<img class="wav" src="${avatarOf()}" alt="" width="40" height="40">` : ''}<div><b>${esc(m ? m.name : S.n)}</b><span>${esc(titleTxt(m))}</span></div><div class="wm">${m ? `<b>${fm(m.might)}</b><span>might</span>` : ''}</div><button class="tz" id="tz" aria-label="${SET.local ? `Showing ${esc(tzName)}. Switch to server time` : `Showing server time. Switch to ${esc(tzName)}`}">${SET.local ? `🕒 ${esc(tzName)}` : '🕒 Server'}</button><button class="tz clk" id="clk" aria-label="${clk24() ? 'Your own time shows as 24-hour. Switch to 12-hour' : 'Your own time shows as 12-hour. Switch to 24-hour'}">${clk24() ? '24h' : '12h'}</button></div>`;
  $('#nav').className = 'bnav' + (tabs.length > 7 ? ' n8' : ''); $('#nav').innerHTML = tabs.map(([k, e, l]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}" aria-current="${k === tab ? 'page' : 'false'}"><span aria-hidden="true">${e}</span>${l}</button>`).join('');
}
function stamp() {
  if (!APP) return '';
  const b = new Date(APP.built - 2 * 3600e3), k = dk(b), sv = myAl();
  return `<p class="foot">Updated ${fd(k)} ${hm(b.getUTCHours() + b.getUTCMinutes() / 60)} server${sv && sv.at ? ` · tracker data from ${fd(dk(new Date(sv.at * 1000 - 72e5)))}` : ''}. It updates itself after each daily reset.</p>`;
}

// ---------- login ----------
function loginView() {
  if (!APP) return `<section class="card login"><h2>${BRAND}</h2><p class="muted">The app’s data didn’t load. Close it and open the link again in a minute.</p></section>`;
  return `<section class="card login"><h2 class="theme" style="margin:0 0 4px">Log in</h2><p class="muted small" style="margin:0 0 12px">Use the username and PIN from your in-game message. What you see depends on who you are: your account, your caravan days, your Elixir spot and today’s plan.</p>
<form id="lf" class="lform" autocomplete="on"><label>Username<input id="lu" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required value="${esc(DEV.lastU || '')}"></label>
<label>PIN<input id="lp" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="12" required></label>
<label class="kp"><input type="checkbox" id="lk" ${DEV.keep === null ? '' : 'checked'}> Keep me logged in on this device</label>
${lerr ? `<p class="err" role="alert">${esc(lerr)}</p>` : ''}<button class="btn" type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Opening…' : 'Log in'}</button></form>
<p class="note">${ONLINE ? 'You only need to log in once on each phone. Lost your PIN? Ask Blue or the Recruiter for a new one.' : 'Your PIN unlocks only your own info. Lost it? Ask a leader for a new message.'}</p>${langPicker('lgin')}</section>`;
}

// ---------- Today ----------
function statusCard(c) {
  const s = sNow(), h = s.getUTCHours() + s.getUTCMinutes() / 60, i = Math.floor(h / 4), r = SB[c.d][i], nx = i < 5 ? SB[c.d][i + 1] : SB[dow(add(c.k, 1))][0];
  const left = at(c.k, 24) - now();
  return `<section class="card"><div class="stat">
<div><b>${hm(h)}</b><span>server time</span></div>
<div><b>${esc(myTime(new Date(now())))}</b><span>${esc(tzName)}</span></div>
<div><b>${SBN[r][0]} ${SBN[r][1].split(' ').pop()}</b><span>SB now · ${SBN[nx][1].split(' ').pop()} next at ${i < 5 ? tx(c.k, (i + 1) * 4) : tx(add(c.k, 1), 0)}</span></div>
<div><b>${inTxt(left)}</b><span>until reset</span></div></div></section>`;
}
function myEli(m, fromK) { return (m && m.eli || []).filter(g => g.date >= fromK).sort((a, b) => a.date < b.date ? -1 : 1)[0] || null; }
const spotTxt = g => g.spots.length ? g.spots.map(([sec, e, n]) => `${e} ${esc(n)}${sec === 2 ? ' <span class="muted small">after 10 mins</span>' : ''}`).join(' · then ') : (g.sub ? 'Sub: ready to jump in' : 'On your buildings: secure as many as you can');
function youCard(c) {
  const m = myAcc(), cfg = c.cfg, out = [];
  if (!m) return '';
  const car = m.car || { days: [] };
  if (car.days.includes(c.k)) out.push(`<li><span class="yi">🐪</span><span><b>You’re coachman today.</b> Be online when it’s picked: ${pickTxt(cfg, c.k)}${SET.local ? '' : ' server'}. Not on? You lose the spot unless you tell a leader first.</span></li>`);
  else if (car.days.includes(add(c.k, 1))) out.push(`<li><span class="yi">🐪</span><span><b>You’re coachman tomorrow</b> (${pickTxt(cfg, add(c.k, 1))}${SET.local ? '' : ' server'}).</span></li>`);
  else { const nx = car.days.find(k => k > c.k); if (nx) out.push(`<li><span class="yi">🐪</span><span>Your next coachman day: <b>${fd(nx)}</b>.</span></li>`); }
  const g = myEli(m, wk(c.k));
  if (g && g.date >= c.k) out.push(`<li><span class="yi">🧪</span><span><b>Elixir Scramble ${g.date === c.k ? 'today' : fd(g.date)}</b>, Team ${esc(g.team)}${g.time ? ` at ${tx(g.date, +g.time.slice(0, 2) + (+g.time.slice(3) / 60))}` : ''}${g.sub ? ' (sub)' : ''}: ${spotTxt(g)}</span></li>`);
  if (m.tips && m.tips.length) out.push(...m.tips.slice(0, 2).map((t, i) => `<li><span class="yi">💡</span><span>${esc(t)}${i === 1 || m.tips.length === 1 ? ` <button class="btn alt sm" data-tab="me">${m.tips.length > 2 ? `All ${m.tips.length} tips` : 'Your squad'}</button>` : ''}</span></li>`));
  return `<section class="card you"><h2>Hi ${esc(m.name)} <small>${esc(m.rank)} · ${esc(SRV[c.srv].al)}</small></h2>${out.length ? `<ul class="yl">${out.join('')}</ul>` : '<p class="muted small" style="margin:0">Nothing just for you today. The AD list below is the plan.</p>'}</section>`;
}
function duelCard(c) {
  const a = c.ad, wt = c.ev.wt;
  const speed = SPEED.map(([n, ic, days, main, rr]) => {
    const st = c.d === main ? 'yes' : days.includes(c.d) ? 'may' : 'no';
    const nextMain = DF[main], win = rr && st !== 'no' ? rounds(c.k, rr) : [];
    // Blue, 21 Dec: "u don’t need to say save ur building speedups, more so don’t press the hammer above your construction upgrades yet"
    const bld = n === 'Construction';
    const why = st === 'yes' ? `Best day for them${win.length ? `. Use them in ${SBN[rr][1]} (${win.map(h => tx(c.k, h)).join(' or ')}) so they count twice` : ''}.`
      : st === 'may' ? (bld ? 'They score today too, but only use them if the alliance needs the points.' : `They score today too, but only use them if the alliance needs the points. Otherwise save them for ${nextMain}.`)
        : bld ? 'Not today. Don’t press the hammer above your construction upgrades yet either.' : `Don’t use them. Save them for ${nextMain}.`;
    return `<div class="sp"><span class="ic" aria-hidden="true">${ic}</span><div><b>${n} speedups</b><div class="why">${why}</div></div><span class="badge ${st}">${st === 'yes' ? 'YES' : st === 'may' ? 'If needed' : 'NO'}</span></div>`;
  }).join('');
  const dd = a.match.map(m => rounds(c.k, m).map(h => `<span class="chip">✨ ${SBN[m][1]} ${tx(c.k, h)}–${tx(c.k, h + 4)}</span>`).join('')).join('');
  const saveG = {}; SAVE.filter(([, ds]) => !ds.includes(c.d)).forEach(([n, ds]) => { const nd = ds.slice().sort((x, y) => ((x - c.d + 7) % 7) - ((y - c.d + 7) % 7))[0]; (saveG[nd] = saveG[nd] || []).push(n); });
  const saveHtml = Object.keys(saveG).map(Number).sort((x, y) => ((x - c.d + 7) % 7) - ((y - c.d + 7) % 7)).map(d => `<p class="small" style="margin:6px 0 0"><b>${DF[d]} (${AD[d].theme})</b>: ${saveG[d].join(', ')}</p>`).join('');
  const o = oppOf(c.srv, c.k), opp = o ? o.s : '';
  const dn = a.doNow.concat(c.d === 1 && typeof EPI_SRV !== 'undefined' && EPI_SRV.includes(c.srv) ? [EPI_TXT] : []); // DEN has epigraphs (Blue, 22 Dec)
  // the alliance's own guides for AD (leaders set them in 📘 Guide links): Alliance Duel on duel days, raid day guide on Saturday (Blue, 22 Dec)
  const dgl = (typeof gLinks === 'function' && gLinks(c.srv).v) || {}, dgk = [...(c.d >= 1 ? ['ad'] : []), ...(c.d === 6 ? ['raid'] : [])].filter(x => /^https:\/\//.test(dgl[x] || ''));
  // Blue's own guide picture for this AD day (ids duel-day-<1..6>-<mon..sat> in the Guides tab, 25 Dec)
  const bgd = c.d >= 1 && typeof allG === 'function' ? allG().find(g => String(g.id).startsWith('duel-day-' + c.d + '-')) : null;
  const dgHtml = dgk.length || bgd ? `<div class="chips" style="margin-top:8px">${bgd ? `<button class="chip gbtn gch" data-guide="${esc(bgd.id)}">📘 Today’s AD guide</button>` : ''}${dgk.map(x => `<a class="chip gbtn" href="${esc(dgl[x])}" target="_blank" rel="noopener">📘 ${x === 'raid' ? 'Raid day guide' : 'Alliance Duel guide'}</a>`).join('')}</div>` : '';
  return `<section class="card hero">
<div class="eyebrow">${DF[c.d]} (server) · ${a.n} · ${WEEKN[wt]}</div>
<div class="theme">${a.theme}</div><div class="muted">${a.sub}</div><div class="muted small">Alliance Duel is called Alliance League on some older servers. Same event.</div>
<div class="chips"><span class="chip srvc">${SRV[c.srv].al} · server ${c.srv}</span>${opp ? `<span class="chip">⚔️ vs S${esc(opp)}</span>` : ''}<span class="chip">SB rotation day ${SBDAY[c.d]}</span>${dd}</div>${dgHtml}
<h2 style="margin-top:12px">Speedups today</h2><div class="speed">${speed}</div>
${dn.length ? `<h2 style="margin-top:12px">${c.d ? 'AD list' : 'Prep list'}</h2><ul class="plain">${dn.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
${a.points.length ? `<details><summary>What scores today</summary><table><tr><th>Action</th><th style="text-align:right">Base points</th></tr>${a.points.map(p => `<tr><td>${p[0]}</td><td class="n">${p[1].toLocaleString('en-AU')}</td></tr>`).join('')}</table><p class="note">Base points, before your own AD research.</p></details>` : ''}
<details><summary>Save for later (don’t use today)</summary>${saveHtml}</details>
</section>`;
}
function sbCard(c) {
  const s = sNow(), cur = Math.floor((s.getUTCHours()) / 4);
  return `<section class="card"><h2>Survival Battle today <small>rotation day ${SBDAY[c.d]}</small></h2><div class="sb">${SB[c.d].map((r, i) => `<div class="${c.ad.match.includes(r) ? 'dd' : ''}${i === cur ? ' now' : ''}${i < cur ? ' past' : ''}"><b>${tx(c.k, i * 4)}</b>${SBN[r][0]}<br>${SBN[r][1]}${i === cur ? '<br><small>NOW</small>' : ''}</div>`).join('')}</div>
<p class="note">${c.ad.match.length ? '✨ Gold = double dip: it scores in AD and SB at the same time.' : 'No double dip today, so score SB with things you’re not saving.'}</p></section>`;
}
function upCard(c) {
  const out = [];
  for (let i = 0; i < 2; i++) { const k = add(c.k, i); for (const r of events(c.cfg, k).rows) { const ms = at(k, r.h) - now(); if (ms > 0) out.push({ k, r, ms }); } const ph = pickH(c.cfg), ms = at(k, ph) - now(); if (ms > 0) out.push({ k, r: { h: ph, e: '🐪', n: 'Caravan coachman picked' }, ms }); }
  out.sort((a, b) => a.ms - b.ms);
  const ev = c.ev.tags.map(t => `<span class="chip">${t.e} ${esc(t.n)}${t.note ? ` · ${esc(t.note)}` : ''}</span>${gChip(t.n)}`).join('');
  return `<section class="card"><h2>Up next</h2>${ev ? `<div class="chips" style="margin:0 0 8px">${ev}</div>` : ''}<ul class="ev">${out.slice(0, 4).map(x => `<li>${tp(x.k, x.r.h, x.k !== c.k)}<span><b>${x.r.e} ${esc(x.r.n)}</b>${x.r.note ? ` <span class="muted small">${esc(x.r.note)}</span>` : ''} ${gChip(x.r.n)}</span><span class="cd">in ${inTxt(x.ms)}${alarmBtn(now() + x.ms, x.r.e + ' ' + x.r.n)}</span></li>`).join('') || '<li class="muted">Nothing timed coming up.</li>'}</ul>
<p class="note">${c.d ? '👹 Demon Blight: 10 attacks today' : sunBl(c.srv, c.k) ? `👻 ${sunBl(c.srv, c.k)} today` : '👹 No Demon Blight on Sundays'} · full week in Events</p></section>`;
}

// ---------- Me ----------
// Top 10 guard picks for everyone (Blue, 22 Dec): the strongest main squads, live from the leaders' caravan list (server leadInfo)
function guardPicks(a, meN) {
  const G = a.guards || []; if (!G.length) return '';
  return `<details class="gpk" data-keep="guards"><summary class="btn alt sm">🛡️ Top 10 guard picks</summary><ol class="gpl">${G.map(([n, sq]) => `<li><b${n === meN ? ' class="mine"' : ''}>${esc(n)}</b> <span class="muted">${fm(sq)}</span></li>`).join('')}</ol><p class="note">Ranked by main-squad might. Leaders pick each day’s guard from these.</p></details>`;
}
// Blue's own saves (376 · DEN and PRSM) are in her private copy, which saves to her Claude account. The public site has none of them
// (Blue, 24 Dec: "where’s my 402 battle builder" + "when i click the link in the app it takes me to smthn else"). Only she can open it.
// #s376 / #s402 opens the save for the alliance she's on (Battle Builder v36; Blue: "on my 376 page the battle builder opens to the wrong one too").
const BB_MINE = 'https://claude.ai/artifact/VhXsDe31xpBEdaTTp1Cy27';
function bbCard() {
  const mine = !!(S && S.u === 'blue');
  return `<section class="card bbc"><a class="bbgo" href="${mine ? BB_MINE + '#s' + SET.srv : BB_URL}" target="_blank" rel="noopener"><span class="bbi" aria-hidden="true">⚔️</span><span><b>Battle Builder</b><small>${mine ? `Opens your ${SET.srv === '402' ? 'PRSM' : 'DEN'} save` : 'Plan your squads and battles. Your heroes fill in on this phone.'}</small></span><span class="bba" aria-hidden="true">›</span></a>${mine ? `<p class="small muted" style="margin:0;padding:8px 16px 10px">Members use <a href="${BB_URL}" target="_blank" rel="noopener">the public Battle Builder</a></p>` : ''}</section>`;
}
function meView() {
  const m = myAcc(), cfg = SRV[SET.srv];
  if (!m) return `<section class="card"><h2>Me</h2><p class="muted">No tracker data for your ${esc(cfg.al)} account yet.</p></section>` + (ONLINE && S ? mailboxCard() + notifCard() + alarmCard() + accountCard() + '<section class="card"><button class="btn alt sm" data-logout>Log out</button></section>' : '');
  // the player picks which squad is their main (a player, 21 Dec: "My main squad is actually my squad 2"); tips follow it
  const mains = m.mains || {}, mn = mainPick(SET.srv), selN = mains[mn] ? mn : (m.mainN || 1), sq = mains[selN] || m.main, myT = (mains[selN] && mains[selN].tips) || m.tips;
  const nSq = Object.keys(mains).map(Number).sort((a, b) => a - b);
  const pickSq = nSq.length > 1 ? `<div class="seg wrap msq" role="group" aria-label="Which squad is your main?"><span class="small muted">Your main:</span>${nSq.map(n => `<button class="${n === selN ? 'on' : ''}" aria-pressed="${n === selN}" data-mainsq="${n}">Squad ${n}</button>`).join('')}</div>` : '';
  const acc = `<section class="card"><h2>${esc(m.name)} <small>${esc(m.rank)} · ${esc(cfg.al)}</small></h2><div class="kgrid">${kt(fm(m.might), 'might')}${kt(m.d7 == null ? '–' : (m.d7 >= 0 ? '+' : '') + fm(m.d7), 'last 7 days')}${kt(m.sanc ?? '–', 'Sanctuary')}${kt('#' + m.rankNo, `of ${m.count} by might`)}${kt(m.act ?? '–', 'activity this week')}${kt(fm(m.kills), 'kills')}${m.don && m.don[1] != null ? kt(nf(m.don[1]), 'tech donated, last day') : ''}</div>${srvRanks(m)}</section>`;
  const squad = sq ? `<section class="card"><h2>Main squad${nSq.length > 1 ? ` (Squad ${selN})` : ''} <small>${fm(sq.pow)} · troops ${nf(sq.sold)}/${nf(sq.load)}</small></h2>${pickSq}${seenLine(sq.seen)}${sq.heroes.length ? '' : '<p class="small muted" style="margin:0 0 6px">This squad’s heroes show up after the next full refresh. Its power and troops are already in.</p>'}<div class="heroes">${sq.heroes.map(h => `<div class="hr"><b>${esc(h[0])}</b><span>lv ${h[1]} · ${stars(h[2], h[3])}</span>${h[4] ? `<span class="hon">🏛️ Honor ${h[4]}</span>` : ''}</div>`).join('')}</div>
<p class="small muted" style="margin:8px 0 0">${sq.troops.map(t => `T${t[0]} × ${nf(t[1])}`).join(' · ')}</p>${otherSq(m, selN)}<p class="note">Hero level cap ${5 * (m.sanc || 0)} (5 × Sanctuary). ${sq.seen ? 'The tracker only updates a squad when it sees it, so yours can be ahead of this.' : 'From the tracker’s last look at your account.'}</p><p class="small" style="margin:8px 0 0"><a class="btn sm" href="${BB_URL}" target="_blank" rel="noopener">⚔️ Open my Battle Builder</a></p><p class="small muted" style="margin:6px 0 0">Open it on this phone and your heroes’ levels, stars and Hall of Honor fill in by themselves, with your soldiers and squads. Skills, gear, Raven and epigraphs: add those yourself.</p></section>` : '';
  const tips = `<section class="card"><h2>💡 Tips for you</h2>${myT && myT.length ? `<ul class="plain">${myT.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">Nothing to flag. Your main squad looks good.</p>'}</section>`;
  const car = m.car || { days: [], turns: 0, ns: 0 }, t = today(), up = car.days.filter(k => k >= t), past = car.days.filter(k => k < t);
  const caravan = `<section class="card"><h2>🐪 Caravan <small>coachman picked ${pickTxt(cfg, t)}${SET.local ? '' : ' server'}</small></h2>${!m.inCar ? '<p class="muted small" style="margin:0">You’re not on the caravan list yet. It picks up new members at the next player-list update.</p>' : `<div class="kgrid">${kt(up.length ? fd(up[0]) : 'not yet', up.length ? 'your next day' : 'next day')}${kt(car.turns, 'turns so far')}${kt(car.ns, 'no-shows')}</div>${past.length ? `<p class="small muted" style="margin:8px 0 0">Drove: ${past.slice(-6).map(fd).join(', ')}</p>` : ''}${up.length ? '<button class="btn alt sm" data-icscar style="margin-top:8px">📅 Add my caravan days to my calendar</button>' : ''}<p class="note">Coachmen rotate fairly: fewest turns first. Can’t make your day? Tell a leader before it’s picked.</p>`}</section>`;
  const eg = (m.eli || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const eli = `<section class="card"><h2>🧪 Elixir Scramble</h2>${eg.length ? eg.map(g => `<div class="eg"><b>${fd(g.date)} · Team ${esc(g.team)}${g.time ? ` · ${tx(g.date, +g.time.slice(0, 2) + (+g.time.slice(3) / 60))}` : ''}</b>${g.sub ? ' <span class="chip">sub</span>' : ''}<div class="small">${spotTxt(g)}</div>${g.res ? `<div class="small muted">${g.pts != null ? `You scored ${nf(g.pts)} points` : g.sub ? 'Didn’t need to play' : 'No points recorded'}</div>` : ''}</div>`).join('') : '<p class="muted small" style="margin:0">No games for you in the last two weeks. Sign-ups open Monday: sign up in game and vote in the poll.</p>'}</section>`;
  return acc + squad + gainCard(m) + mightCard(m) + tips + caravan + eli + (ONLINE ? mailboxCard() + notifCard() + alarmCard() + accountCard() : '') + `<section class="card"><p class="small muted" style="margin:0">Logged in as <b>${esc(ONLINE ? (DEV.lastU && uname(DEV.lastU)) || S.u : S.u)}</b>.</p><button class="btn alt sm" data-logout style="margin-top:8px">Log out</button></section>`;
}

// ---------- Events ----------
function eventsView() {
  const cfg = SRV[SET.srv], t = today(), w0 = add(wk(t), 7 * wsel), hx = h => SET.local ? myTime(at(t, h)) : hm(h);
  const head = `<section class="card"><h2>${esc(cfg.al)} events <small>server ${SET.srv} · ${SET.local ? esc(tzName) : 'server time'}</small></h2><div class="seg" role="group"><button class="${wsel ? '' : 'on'}" data-w="0">This week</button><button class="${wsel ? 'on' : ''}" data-w="1">Next week</button></div>
<p class="muted small" style="margin:8px 0 0">${WEEKN[weekType(cfg, w0)]} · ${kd(w0).getUTCDate()} ${MN[kd(w0).getUTCMonth()]} – ${kd(add(w0, 6)).getUTCDate()} ${MN[kd(add(w0, 6)).getUTCMonth()]} · ✨ = AD double-dip round</p>
<div class="chips"><span class="chip">🌅 Daily reset ${hx(0)}</span><span class="chip">👹 Demon Blight · 10 attacks, not Sundays</span><span class="chip">🐪 Coachman picked ${cfg.pickEnd ? `${hx(pickH(cfg))}–${hx(pickH(cfg) + 0.25)}` : hx(pickH(cfg))}</span></div></section>`;
  return head + `<div class="wk">${[0, 1, 2, 3, 4, 5, 6].map(i => evDay(cfg, add(w0, i), t)).join('')}</div>`;
}
// one day of the calendar (Events → Week, and Events → Today shows today's)
function evDay(cfg, k, t) {
  const m = myAcc(), mine = new Set((m && m.car && m.car.days) || []), e = events(cfg, k), d = dow(k), eg = myEli(m, k);
  { const tags = e.tags.map(g => `<span class="chip">${g.e} ${esc(g.n)}${g.note ? ` · ${esc(g.note)}` : ''}</span>${gChip(g.n)}`).join('') + (mine.has(k) ? '<span class="chip srvc">🐪 You’re coachman</span>' : '') + (eg && eg.date === k ? `<span class="chip srvc">🧪 You: Team ${esc(eg.team)}</span>` : '');
    return `<div class="day${k === t ? ' today' : ''}${k < t ? ' past' : ''}" id="evd-${k}"><h3>${DF[d]} <span>${kd(k).getUTCDate()} ${MN[kd(k).getUTCMonth()]} · ${AD[d].theme}${k === t ? ' · today' : ''}</span>${schBtn(k)}</h3>${tags ? `<div class="chips" style="margin:4px 0 6px">${tags}</div>` : ''}<ul class="ev">${[...e.rows, { h: pickH(cfg), e: '🐪', n: 'Caravan coachman picked', note: cfg.pickEnd ? `until ${tx(k, pickH(cfg) + 0.25)}` : '' }].sort((a, b) => a.h - b.h).map(r => `<li>${tp(k, r.h)}<span>${r.e} ${esc(r.n)}${r.note ? ` <span class="muted small">${esc(r.note)}</span>` : ''} ${gChip(r.n)}</span><span>${S && at(k, r.h) - 5 * 6e4 > now() ? `<button class="ib${EVT_OPEN === k + '|' + r.h ? ' on' : ''}" data-evt="${k}|${r.h}" aria-expanded="${EVT_OPEN === k + '|' + r.h}" aria-label="Set a timer for ${esc(r.n)}">⏱️</button>` : ''}${at(k, r.h) > now() ? `<button class="ib" data-ics="${k}|${r.h}|${esc(r.e + ' ' + r.n)}" aria-label="Add ${esc(r.n)} to my calendar">📅</button>` : ''}</span></li>${EVT_OPEN === k + '|' + r.h && S ? evtRow(k, r) : ''}`).join('')}</ul>
<p class="sbl">⚔️ SB: ${SB[d].map(r => `${SBN[r][0]} ${r}${AD[d].match.includes(r) ? '✨' : ''}`).join(' · ')}</p>${schEd(k)}</div>`; }
}
function evTodayCard(c) {
  return `<section class="card"><h2>📍 Today’s events <small>${SET.local ? esc(tzName) : 'server time'}</small></h2><div class="wk one">${evDay(c.cfg, c.k, c.k)}</div><button class="chip gbtn" data-sub="events|week">🗓️ The whole week</button></section>`;
}
// ---------- sub-tabs (Blue, 23 Dec: "if you need to create more tabs to make things easier to find, do it. rn i have to scroll way too much to see what im looking for")
const SUBS = {
  // Blue, 24 Dec: "add the duel and survival battle tab to “today” instead of events"
  // Blue, 24 Dec: "also add a timers tab in the today tab": ⏱️ Timers holds My timers and the repeating timers; My day keeps one line to it
  today: () => [['day', '✅', 'My day'], ['timers', '⏱️', 'Timers'], ['duel', '⚔️', 'AD & SB']],
  events: () => [['today', '📍', 'Today'], ['week', '🗓️', 'Week'], ['levels', '🏆', 'Levels']],
  alliance: () => [['caravan', '🐪', 'Caravan'], ['elixir', '🧪', 'Elixir'], ['tech', '🏛️', 'Tech'], ...(ONLINE ? [['codes', '🎁', 'Codes']] : []), ...(isLead() ? [['away', '🏖️', 'Time off'], ['roles', '🧭', 'Roles']] : [])],
};
const subSel = {}; // per tab, until the app is closed: it opens on the first one again
function subOf(t) { const l = SUBS[t](); return l.some(x => x[0] === subSel[t]) ? subSel[t] : l[0][0]; }
function subNav(t) { const on = subOf(t), l = SUBS[t](), cols = l.length <= 4 ? l.length : 3; return `<nav class="subnav" role="tablist" aria-label="${{ events: 'Events', alliance: 'Alliance', today: 'Today' }[t] || ''} sections" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${l.map(([k, e, n]) => `<button role="tab" aria-selected="${k === on}" class="ltile${k === on ? ' on' : ''}" data-sub="${t}|${k}"><span class="lte" aria-hidden="true">${e}</span><span class="ltl">${n}</span></button>`).join('')}</nav>`; } // same tiles as the Leaders menu, stays at the top while you scroll
// Today keeps one line pointing at Events (Blue, 23 Dec: "put all the event stuff in “today” into events. in the relevant section")
function evPeek(c) {
  const rows = c.ev.rows.filter(r => at(c.k, r.h + 1) > now()).sort((a, b) => a.h - b.h).slice(0, 3);
  return `<button class="card gcn evp" data-sub="events|today"><b>📅 Today’s events</b><span class="small muted"> · ${c.d ? `⚔️ <span>${esc(c.ad.theme)}</span>` : '<span>No AD today</span>'}${rows.map(r => ` · ${r.e} <span>${esc(r.n)}</span> ${tx(c.k, r.h)}`).join('')}</span><span class="small muted"> · Events tab →</span></button>`;
}

// ---------- Alliance ----------
const ELIB = [['obs', 'Observatory', '🔭', 1], ['al1', 'Alchemy 1', '⚗️', 1], ['al2', 'Alchemy 2', '⚗️', 1], ['mig', 'Migration Portal', '🌀', 1], ['ht1', 'Healing Tents 1 & 2', '⛺', 1], ['ht2', 'Healing Tents 3 & 4', '⛺', 1], ['hit', 'Enemy Hitters', '💥', 1], ['cas', 'Elixir Castle', '🏰', 2], ['alt', 'Cursed Altar', '💀', 2], ['rel', 'War Relic', '⚔️', 2]];
function allianceView(part) {
  const a = myAl(), cfg = SRV[SET.srv], t = today(), me = myAcc();
  if (!a) return `<section class="card"><h2>${esc(cfg.al)}</h2><p class="muted">No alliance data yet.</p></section>`;
  const meN = me ? me.name : '';
  const w0 = wk(t), rows = [0, 1].map(o => (a.car || []).filter(r => wk(r[0]) === add(w0, 7 * o)));
  const carRow = r => `<tr class="${r[0] === t ? 'tod' : ''}${r[0] < t ? ' past' : ''}"><td>${fd(r[0])}${r[0] === t ? ' <b class="tag us">today</b>' : ''}</td><td>${r[1] ? `<b${r[1] === meN ? ' class="mine"' : ''}>${esc(r[1])}</b>` : '<span class="muted">not picked</span>'}${r[3].length ? `<div class="small muted">👻 ${r[3].map(esc).join(', ')} didn’t show</div>` : ''}</td><td class="small">${r[2] ? esc(r[2]) : '<span class="muted">–</span>'}</td></tr>`;
  const car = `<section class="card"><h2>🐪 Caravan <small>coachman picked ${pickTxt(cfg, t)}${SET.local ? '' : ' server'}</small></h2>${rows[0].length ? `<table class="ct"><tr><th>Day</th><th>Coachman</th><th>Guard</th></tr>${rows[0].map(carRow).join('')}</table>` : '<p class="muted small" style="margin:0">This week isn’t planned yet.</p>'}${rows[1].length ? `<h3 class="sh">Next week</h3><table class="ct">${rows[1].map(carRow).join('')}</table>` : ''}${guardPicks(a, meN)}</section>`;
  const dates = [...new Set((a.eli || []).map(g => g.date))].sort(), last = dates[dates.length - 1];
  const games = (a.eli || []).filter(g => g.date === last), empty = g => !g.su.length && !Object.values(g.pos).some(x => x.some(Boolean));
  const eli = `<details class="card elif" data-keep="eli"><summary><h2>🧪 Elixir Scramble <small>${last ? (last >= w0 ? 'this week' : 'last game') + ' · ' + fd(last) : 'no games yet'}</small></h2><span class="small muted">Tap to see the teams and spots</span></summary>${games.map(g => empty(g) ? `<div class="team"><h3>Team ${esc(g.team)} <span class="muted small">no sign-ups</span></h3></div>` : `<div class="team"><h3>Team ${esc(g.team)}${g.time ? ` · ${tx(g.date, +g.time.slice(0, 2) + (+g.time.slice(3) / 60))}` : ''} <span class="muted small">${g.su.length} signed up</span></h3>
<div class="lbl">⏱️ First 10 mins</div>${ELIB.filter(b => b[3] === 1).map(b => `<div class="spot"><span>${b[2]} ${b[1]}</span><span>${(g.pos[b[0]] || []).filter(Boolean).map(n => `<b${n === meN ? ' class="mine"' : ''}>${esc(n)}</b>`).join(', ') || '<span class="muted">–</span>'}</span></div>`).join('')}
<div class="lbl">🏰 After 10 mins</div>${ELIB.filter(b => b[3] === 2).map(b => `<div class="spot"><span>${b[2]} ${b[1]}</span><span>${(g.pos[b[0]] || []).filter(Boolean).map(n => `<b${n === meN ? ' class="mine"' : ''}>${esc(n)}</b>`).join(', ') || '<span class="muted">–</span>'}</span></div>`).join('')}
${g.su.some(x => x[1]) ? `<p class="small muted" style="margin:6px 0 0">Subs: ${g.su.filter(x => x[1]).map(x => esc(x[0])).join(', ')}</p>` : ''}
${g.res && g.pts.length ? `<p class="small" style="margin:6px 0 0">🏅 Top points: ${g.pts.slice(0, 3).map(x => `${esc(x[0])} ${fm(x[1])}`).join(' · ')}</p>` : ''}</div>`).join('') || '<p class="muted small" style="margin:0">No teams yet. Teams are set Wednesday 17:00.</p>'}<p class="note">Everyone not on a spot: stay on your buildings and secure as many as you can.</p></details>`; // Blue, 22 Dec: shut until tapped
  const head = `<section class="card"><h2>${esc(a.name)} <small>${esc(cfg.al)} · server ${SET.srv}</small></h2><div class="kgrid">${kt(a.count, 'members')}${kt(fm(a.power), 'alliance might')}${kt(oppOf(SET.srv, t) && oppOf(SET.srv, t).s ? 'S' + esc(oppOf(SET.srv, t).s) : '–', 'AD opponent')}${kt(noKvk({ srv: SET.srv, k: t }) ? 'no' : '–', 'KvK this week')}</div><p class="note">Full caravan history and the Elixir record book: <a href="${cfg.page}" target="_blank" rel="noopener">${esc(cfg.al)} Leadership page</a>.</p></section>`;
  return part === 'elixir' ? eli : head + techCard() + car + pastCaravans(a, meN); // Alliance → Caravan (with the 👍 tech line) / Elixir
}

// ---------- Leaders ----------
// roster rows: [uid, name, rank, might, sanc, act, kills, d7, mainPow, score, flags[], dm, heroes[[name, lv, stars]], troops[[tier, n]], squads[[n, pow]]]
// Who needs help (Blue, 22 Dec: "it says 93 people lol. can you review the requirements to make sure we’re following up with people
// who actually need help"). Listed only when the main squad is low for their might (20%+ under the alliance's middle player), or
// when two of these are true at once: 3+ main-squad heroes 10+ levels under the cap, troops under 90% full, mixed troop tiers.
// Smaller tips (a hero a star or two behind, tech, activity) still show on each member's own Me tab.
function needsHelp(r) {
  const F = r[10] || [];
  if (F.some(f => /^Main squad .* low for /.test(f))) return true;
  const cap3 = F.some(f => { const m = /^(\d+) main-squad hero/.exec(f); return !!m && +m[1] >= 3; });
  return [cap3, F.some(f => / troops when last seen$/.test(f)), F.some(f => /^Mixed troops/.test(f))].filter(Boolean).length >= 2;
}
function leadView() {
  const L = S.LD[SET.srv], cfg = SRV[SET.srv];
  if (!L && ONLINE && (lsub === 'inbox' || lsub === 'roles' || lsub === 'duty' || lsub === 'recaps')) return (lsub === 'inbox' ? inboxView() : lsub === 'duty' ? dutyView() : lsub === 'recaps' ? recapsView() : rolesView());
  if (!L) return `<section class="card"><h2>Leaders</h2><p class="muted">No leader data for ${esc(cfg.al)}.</p></section>`;
  const R = L.roster, flagged = R.filter(needsHelp);
  const nIb = ONLINE ? ((F() && F().inbox) || []).filter(x => x.full && x.status === 'new').length : 0, nSg = ONLINE ? ((F() && F().sugg) || []).length : 0;
  // [key, emoji, label, badge]: a neat grid of same-size tiles (Blue, 22 Dec: "i want the den leaders section to look nicer and neat")
  const subs = (ONLINE ? [['duty', '✅', 'Today'], ['inbox', '📮', 'Mailbox', nIb ? `${nIb} new` : ''], ['recaps', '🗞️', 'Recaps'], ['roles', '🧭', 'Roles', nSg && S.role === 'king' ? String(nSg) : ''], ['caravan', '🐪', 'Caravan'], ['elixir', '🧪', 'Elixir'], ['posts', '📣', 'Posts']] : []).concat([['help', '🤝', 'Needs help', String(flagged.length)], ['roster', '📋', 'Roster', String(R.length)]], ONLINE ? [] : [['car', '🐪', 'Caravan']], [['activity', '📈', 'Activity'], ['kvk', '🏰', 'KvK'], ['stats', '📊', 'Stats'], ['tech', '🏛️', 'Tech']]);
  let body = '';
  if (ONLINE && lsub === 'duty') body = dutyView();
  else if (ONLINE && lsub === 'inbox') body = inboxView();
  else if (ONLINE && lsub === 'roles') body = rolesView();
  else if (ONLINE && lsub === 'recaps') body = recapsView();
  else if (ONLINE && lsub === 'posts') body = postsView();
  else if (lsub === 'help') body = `<section class="card"><p class="small muted" style="margin:0">Worst first. Someone is listed when their main squad is low for their might (20% or more under the alliance’s middle player), or when two of these are true at once: 3 or more main-squad heroes far under the level cap, troops under 90% full, mixed troop tiers. Smaller tips stay on each member’s own Me tab. Each person gets real steps: heroes to level, who to star up, troops to fill, and a short DM to send in game.</p></section>` + flagged.sort((a, b) => b[9] - a[9] || b[3] - a[3]).slice(0, hall ? 999 : 25).map(r => `<section class="card mem"><h2>${esc(r[1])} <small>${esc(r[2])} · ${fm(r[3])} · Sanctuary ${r[4] ?? '–'}</small></h2><div class="chips">${r[10].map(f => `<span class="chip warn">${esc(f)}</span>`).join('')}</div>${r[12].length ? `<p class="small muted" style="margin:8px 0 0">Main squad ${fm(r[8])}: ${r[12].map(h => `${esc(h[0])} ${h[1]}·${h[2]}★`).join(', ')}</p>` : ''}${r[11] ? dmParts(r[11]).map((t, i, A) => `<p class="dmt">${esc(t)}</p><div class="pbar"><span class="small muted">In-game DM${A.length > 1 ? ` · part ${i + 1} of ${A.length}` : ''}</span><button class="btn sm" data-copy="dm:${esc(r[0])}|${i}">${copied === `dm:${r[0]}|${i}` ? 'Copied ✓' : 'Copy'}</button></div>`).join('') : ''}</section>`).join('') + (flagged.length > 25 && !hall ? `<button class="btn alt" data-hall style="width:100%">Show all ${flagged.length}</button>` : '');
  else if (ONLINE && (lsub === 'caravan' || lsub === 'elixir')) body = '<div id="ltslot"></div>'; // p7: the live tools are moved in here
  else if (lsub === 'stats') body = statsView();
  else if (lsub === 'activity') body = activityView();
  else if (lsub === 'kvk') body = kvkView();
  else if (lsub === 'tech') body = techView();
  else if (lsub === 'roster') { const q = uname(lq), cols = [['name', 'Member', 1], ['rank', 'Rank', 2], ['might', 'Might', 3], ['sanc', 'Sanct.', 4], ['main', 'Main squad', 8], ['d7', '7 days', 7], ['act', 'Activity', 5]], ix = Object.fromEntries(cols.map(c => [c[0], c[2]]));
    const rows = R.filter(r => !q || uname(r[1]).includes(q)).sort((a, b) => { const i = ix[lsort[0]], va = a[i], vb = b[i]; return (typeof va === 'string' ? va.localeCompare(vb) : (va ?? -1e18) - (vb ?? -1e18)) * lsort[1]; });
    body = hiveCard(L) + `<section class="card"><input type="search" class="srch" id="lq" data-lq placeholder="Search members" value="${esc(lq)}"><div class="scroll" style="margin-top:8px"><table class="rt"><tr>${cols.map(([k, l]) => `<th><button class="th" data-sort="${k}">${l}${lsort[0] === k ? (lsort[1] > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr>${rows.map(r => `<tr class="mrow" data-mopen="${esc(r[0])}"><td><b>${esc(r[1])}</b></td><td>${esc(String(r[2]).replace(/ · .*/, ''))}</td><td class="n">${fm(r[3])}</td><td class="n">${r[4] ?? '–'}</td><td class="n">${fm(r[8])}</td><td class="n ${r[7] < 0 ? 'neg' : ''}">${r[7] == null ? '–' : (r[7] > 0 ? '+' : '') + fm(r[7])}</td><td class="n">${r[5] ?? '–'}</td></tr>${lopen === String(r[0]) ? `<tr><td colspan="7"><div class="det">${r[12].length ? `<div class="sqd"><b>Main squad</b> · ${fm(r[8])}<div class="small">${r[12].map(h => `${esc(h[0])} <span class="muted">lv ${h[1]} · ${h[2]}★</span>`).join(' · ')}</div><div class="small muted">${r[13].map(t => `T${t[0]} × ${nf(t[1])}`).join(' · ')}</div></div>` : ''}${growTxt(L, r[0])}${rankTxt(L, r[0])}<div class="small muted">${r[14].map(q => `Squad ${q[0]} ${fm(q[1])}`).join(' · ')} · kills ${fm(r[6])}${r[2].includes('·') ? ` · ${esc(r[2])}` : ''}</div>${r[10].length ? `<div class="chips">${r[10].map(f => `<span class="chip warn">${esc(f)}</span>`).join('')}</div>` : ''}</div></td></tr>` : ''}`).join('')}</table></div><p class="note">Tap a member for their squads. Activity = this week’s alliance activity on the tracker.</p></section>`; }
  else if (lsub === 'car') body = `<section class="card"><h2>👻 No-shows</h2>${L.noShows.length ? `<table><tr><th>Player</th><th class="n">Times</th><th class="n">Last</th></tr>${L.noShows.map(x => `<tr><td>${esc(x[0])}</td><td class="n">${x[1]}</td><td class="n">${fd(x[2])}</td></tr>`).join('')}</table>` : '<p class="muted small" style="margin:0">No no-shows recorded.</p>'}</section>
<section class="card"><h2>Next in line <small>fewest turns first</small></h2><p class="small" style="margin:0">${L.turns.slice(0, 20).map(x => `${esc(x[0])} <span class="muted">(${x[1]})</span>`).join(', ')}</p><p class="note">${ONLINE ? 'Plan, re-pick and mark no-shows in 🐪 Caravan above. Members see changes straight away.' : `Plan, re-pick and mark no-shows on the <a href="${cfg.page}" target="_blank" rel="noopener">${esc(cfg.al)} Leadership page</a>. Changes show here after the next daily update.`}</p></section>`;
  const tile = ([k, e, l, n]) => `<button class="ltile${k === lsub ? ' on' : ''}" data-lsub="${k}"><span class="lte" aria-hidden="true">${e}</span><span class="ltl">${l}</span>${n ? `<span class="ltn">${n}</span>` : ''}</button>`; // 📣 Posts is the schedule's posts now (p10.js postsView), not the old HQ library
  return `<section class="card"><h2>${esc(cfg.al)} leaders <small>${R.length} members</small></h2><div class="lgrid">${subs.map(tile).join('')}<button class="ltile" data-ltut><span class="lte" aria-hidden="true">🎓</span><span class="ltl">Tour</span></button></div>${ONLINE && lsub === 'elixir' ? ltEsubBar() : ''}</section>${body}`;
}

// ---------- Logins (Blue only) ----------
// rows: [username, pin, name, srvs ("376", "402" or "376+402"), role, made, rank]
const dmLogin = r => `i made an app for the alliance called blue's hq and ur one of the first to try it!!\n\n${APP_URL}\n\nusername: **${r[0]}**\npin: **${r[1]}** (u can change it under “Me” whenever).\n\nhave a poke around and tell me what u think, what's confusing, what's useless, what u'd actually use. be honest lol 🫶`;
function loginsView() {
  if (ONLINE && !LG) { loadLG(); return '<section class="card"><p class="muted">Loading logins…</p></section>'; }
  const rows = ONLINE ? lgRows() : S.KG.logins, q = uname(kq), t = today();
  const list = rows.filter(r => (ksrv === 'all' || r[3].split('+').includes(ksrv)) && (!q || uname(r[2]).includes(q) || r[0].includes(q)));
  const fresh = r => ONLINE ? r[5] >= add(t, -3) : S.KG.since && r[5] > S.KG.since && r[5] >= add(t, -3);
  // Blue, 23 Dec: "i don’t want the login requests for the other server to be accessible by each other": a Recruiter only ever gets their own
  // alliance's logins and Discord requests (server: canLogins per alliance), so only Blue gets the alliance chips
  const recAl = S.role === 'king' ? '' : Object.keys(S.jobs || {}).filter(x => (S.jobs[x] || []).includes('recruiter')).map(x => SRV[x] ? SRV[x].al : x).join(' + ');
  return `<section class="card"><h2>🔑 Logins <small>${rows.length} people · ${S.role === 'king' ? 'only you' : `${esc(recAl || 'your alliance')} only · only you and Blue`} see this</small></h2>
<p class="small muted" style="margin:0 0 8px">Copy gives the in-game DM with the link, username and PIN. PINs stay the same every day.${ONLINE ? ' “own PIN” means they changed it themselves. Tap New PIN if they forget it.' : ''} New members get a login at the next daily update (marked new). People who leave lose access but keep their PIN if they come back.</p>
<div class="chips">${(S.role === 'king' || !ONLINE ? [['all', 'All'], ['376', 'DEN'], ['402', 'PRSM']] : []).map(([k, l]) => `<button class="chip gbtn${ksrv === k ? ' on' : ''}" data-ksrv="${k}">${l}</button>`).join('')}<button class="chip gbtn" data-kcopyall>${copied === 'all' ? 'Copied ✓' : 'Copy list'}</button></div>
<input type="search" class="srch" id="kq" data-kq placeholder="Search names" value="${esc(kq)}" style="margin-top:8px"></section>
<section class="card"><div class="lgl">${list.map(r => `<div class="lg"><div><b>${esc(r[2])}</b>${fresh(r) ? ' <span class="tag us">new</span>' : ''}<div class="small muted">${r[3].split('+').map(s => SRV[s].al).join(' + ')} · ${esc(r[6] || '')}${r[4] !== 'member' ? ` · ${r[4] === 'king' ? 'you' : 'leader'}` : ''}</div></div><div class="cred"><code>${esc(r[0])}</code>${r[7] ? '<code class="own">own PIN</code>' : `<code>${esc(r[1])}</code>`}</div><div class="lgb">${r[7] ? '' : `<button class="btn sm" data-copy="lg:${esc(r[0])}" aria-label="Copy login DM for ${esc(r[2])}">${copied === 'lg:' + r[0] ? '✓' : 'Copy'}</button>`}${ONLINE && r[4] !== 'king' ? `<button class="lk" data-reset="${esc(r[8])}">${rpArm === r[8] ? 'Tap again to reset' : 'New PIN'}</button>` : ''}</div></div>`).join('') || '<p class="muted small">No one matches.</p>'}</div></section>`;
}

// ---------- render + events ----------
// The page scrolls inside #scr in the Home Screen app (APP_SHELL in p9.js) and the window everywhere else.
function pageY() { const e = document.getElementById('scr'); return e ? e.scrollTop : scrollY; }
function pageTo(y) { const e = document.getElementById('scr'); if (e) e.scrollTop = y; else scrollTo(0, y); }
// A leader, 22 Dec: "This text doesnt fit in game message ... needs to be divided in two messages that can be copied separately".
// The in-game chat box holds about 146 characters (Blue pasted a test, 22 Dec), so long DMs split at sentence ends into parts of DM_CAP or less, each with its own Copy.
const DM_CAP = 140;
function dmParts(t) {
  const S0 = String(t || '').split(/(?<=[.?!:])\s+/), S1 = [];
  for (let i = 0; i < S0.length; i++) { let x = S0[i]; if (S1.length && /^\d+\.$/.test(S1[S1.length - 1])) x = S1.pop() + ' ' + x; S1.push(x); } // keep "1." with its step
  const out = []; let cur = '';
  const put = x => { if (!cur) cur = x; else if ((cur + ' ' + x).length <= DM_CAP) cur += ' ' + x; else { out.push(cur); cur = x; } };
  for (let x of S1) { while (x.length > DM_CAP) { let c = x.lastIndexOf(', ', DM_CAP - 1); if (c < DM_CAP / 2) c = x.lastIndexOf(' ', DM_CAP - 1); if (c < 1) c = DM_CAP - 1; put(x.slice(0, c + 1).trim()); if (cur) { out.push(cur); cur = ''; } x = x.slice(c + 1).trim(); } if (x) put(x); }
  if (cur) out.push(cur);
  return out.length ? out : [String(t || '')];
}
function ctx(k) { const cfg = SRV[SET.srv], d = dow(k); return { k, d, cfg, srv: SET.srv, ad: AD[d], ev: events(cfg, k), cheese: cheeseDay(cfg, k) }; }
function render() {
  try { bbSync(); } catch {}
  try {
    header();
    let html = msg ? `<div class="banner">${esc(msg)}</div>` : '';
    if (!S) html += loginView();
    else {
      const c = ctx(today());
      if (tab === 'notices') html += noticesView(c);
      else if (tab === 'today') html += subNav('today') + (subOf('today') === 'duel' ? duelCard(c) + roundsCard(c) + sbCard(c) + ministerCard(c) + prepCard(c) : subOf('today') === 'timers' ? timersCard() : statusCard(c) + checklistCard(c) + tmPeek() + codesNudge() + evPeek(c)); // Blue, 24 Dec: "add the duel and survival battle tab to “today” instead of events": ✅ My day (as before) and ⚔️ AD & SB (the duel card, speedup rounds, SB, minister, prep). // events, duel and SB live on the Events tab (Blue, 23 Dec: "put all the event stuff in “today” into events"); before that: SB rounds near the top (21 Dec), checklist up (21 Dec), ⏱️ My timers up (23 Dec) // SB rounds right under the day header (Blue, 21 Dec: "put this near the top bc it's super important for timing things"), then the checklist (Blue: "the checklist is pretty far down"), then ⏱️ My timers (Blue, 23 Dec: "add timers a little higher up so i dont have to struggle to find them")
      else if (tab === 'me') html += bbCard() + meView() + (isLead() ? '' : awayCard()); // Blue, 22 Dec: "where is the battle builder???": its own card at the top of Me. Members add their own 🏖️ time off here (only leaders see everyone's, on Alliance)
      else if (tab === 'events') { const sb = subOf('events'); html += subNav('events') + (sb === 'today' ? signupCard(c, false) + evCard('today') + evTodayCard(c) : sb === 'week' ? eventsView() + schedPicCard() : evCard('week')) + (sb !== 'levels' && typeof undeadPop === 'function' ? undeadPop() || panPop() : ''); } // Today: sign-ups, tonight's events, today's list; AD & SB: the duel card, speedup rounds, SB, minister, prep; Week: calendar + schedule picture; Levels: event levels and ratings // 🙋 Are you in? lives on Events only (Blue, 23 Dec: "i think the events are you in? should be in events tab"; 21 Dec: not on several pages)
      else if (tab === 'guides') html += guidesView();
      else if (tab === 'alliance') { const sb = subOf('alliance'); html += subNav('alliance') + (sb === 'elixir' ? allianceView('elixir') : sb === 'tech' ? techView() : sb === 'codes' ? codesCard() : sb === 'away' ? awayCard() : sb === 'roles' ? (ONLINE ? rolesCard2() : rolesCard()) : allianceView('caravan') + (SET.srv === '376' ? `<section class="card"><h2>🏛️ Vanna’s Vault</h2><p class="small" style="margin:0 0 8px">Vanna’s guides and tools for DEN.</p><a class="btn alt sm" href="${VANNA}" target="_blank" rel="noopener">Open Vanna’s Vault</a></section>` : '')); }
      else if (tab === 'lead' && isLead()) html += (ONLINE ? weekBanner() : '') + leadView() + (ONLINE ? myRoleCard2() + kingCard() + discordCard() + botCard() : myRoleCard()); // Blue, 22 Dec: the king and Discord cards go at the bottom
      else if (tab === 'logins' && canLogins()) html += loginsView();
      html += tipCard() + stamp();
    }
    const y = pageY(), f = document.activeElement && document.activeElement.id, sel = f && document.activeElement.selectionStart, keep = [...document.querySelectorAll('#main details[data-keep][open]')].map(d => d.dataset.keep);
    $('#main').innerHTML = html; keep.forEach(k => { const d = document.querySelector(`#main details[data-keep="${k}"]`); if (d) d.open = true; }); if (ONLINE) ltPlace(); $('#ov').innerHTML = S ? tutView() + bootyView() : ''; pageTo(y);
    if (f && $('#' + f)) { const n = $('#' + f); n.focus(); try { if (sel != null) n.setSelectionRange(sel, sel); } catch {} }
    try { i18nApply(); } catch {}
  } catch (e) { $('#main').innerHTML = `<section class="card"><h2>Something went wrong</h2><p class="muted">Close the app and open it again. (${esc(e.message)})</p></section>`; }
}
function copyText(t, key) {
  const ok = () => { copied = key; render(); setTimeout(() => { if (copied === key) { copied = ''; render(); } }, 2500); };
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(ok).catch(() => { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch { msg = 'Couldn’t copy here. Press and hold the text to copy it.'; render(); } ta.remove(); });
}
document.addEventListener('submit', e => { if (ltIn(e)) return; if (ONLINE && (onSubmit2(e) || onSubmitG(e))) return; if (e.target.id === 'lf') { e.preventDefault(); const u = $('#lu').value, p = $('#lp').value; DEV.lastU = u; if (u && p && !busy) doLogin(u, p, $('#lk').checked); } });
document.addEventListener('input', e => {
  if (ltIn(e)) return;
  if (ONLINE && (onInput2(e) || onInput3(e) || onInputG(e))) return;
  if ('lq' in e.target.dataset) { lq = e.target.value; render(); }
  else if ('mq' in e.target.dataset) { DEV.minQ = e.target.value; saveDev(); render(); }
  else if ('kq' in e.target.dataset) { kq = e.target.value; render(); }
});
document.addEventListener('change', e => { if (ltIn(e)) return; if (ONLINE && e.target.type === 'checkbox' && onInput2(e)) return; if ('tipson' in e.target.dataset) { DEV.tipsOn = e.target.checked; saveDev(); render(); } });
document.addEventListener('click', e => {
  if (ltIn(e)) return;
  const sm = e.target.closest('summary[data-pcopen]'); if (sm) pc.open = !sm.parentElement.open;
  const b = e.target.closest('button');
  if (b && timerClick(b)) return;
  if (b && ONLINE && (onClick2(b) || onClick3(b) || onClickG(b) || techClick(b) || onClickAc(b) || onClickKv(b) || onClickS(b) || onClickA(b) || onClickR(b) || onClickGC(b))) return;
  if (!b) { const tr = e.target.closest('tr[data-mopen]'); if (tr) { lopen = lopen === tr.dataset.mopen ? '' : tr.dataset.mopen; render(); } return; }
  if (b.dataset.srv) { SET.srv = b.dataset.srv; saveDev(); lopen = ''; if (ONLINE) { rlEdit = null; LG = LG; } render(); if (ONLINE) refresh2(true); }
  else if (b.dataset.ckopen) { const [id, to] = b.dataset.ckopen.split('|'); if (to !== 'lead' || isLead()) { setTick(today(), id, true); if (to === 'events') subSel.events = 'today'; tab = to; msg = ''; render(); pageTo(0); if (ONLINE) refresh2(); } }
  else if (b.dataset.sub) { const [t2, k2] = b.dataset.sub.split('|'); subSel[t2] = k2; const go = tab !== t2; tab = t2; msg = ''; render(); pageTo(0); if (go && ONLINE) refresh2(); }
  else if (b.dataset.tab) { tab = b.dataset.tab; msg = ''; if (tab === 'lead' && isLead() && !DEV.tutl && tut < 0) { tut = 0; tutSet = 'l'; } render(); pageTo(0); if (ONLINE) refresh2(); }
  else if (b.id === 'tz') { SET.local = !SET.local; saveDev(); render(); }
  else if (b.id === 'clk') { SET.clk = clk24() ? '12' : '24'; saveDev(); render(); }
  else if (b.id === 'help') htOpen();
  else if (b.id === 'inst') { const ev = instEv; instEv = null; if (ev) { ev.prompt(); ev.userChoice.finally(render); } }
  else if (b.id === 'instx') { DEV.inst = 1; saveDev(); render(); }
  else if (b.dataset.tutset) { tutSet = b.dataset.tutset; render(); }
  else if (b.dataset.tut) { const v = b.dataset.tut; tut = v === 'next' ? tut + 1 : v === 'back' ? tut - 1 : -1; if (tut < 0) { if (tutSet === 'l') DEV.tutl = 1; else DEV.tut = 1; saveDev(); } render(); }
  else if (b.dataset.ck) { const k = today(), cy = cyOf(b.dataset.ck); if (cy) { if (cyOn(cy)) cyUndo(cy[0]); else cyCollect(cy[0]); } else { setTick(k, b.dataset.ck, !tick(k, b.dataset.ck)); render(); } }
  else if (b.dataset.tip) { openTip = openTip === b.dataset.tip ? '' : b.dataset.tip; render(); }
  else if (b.dataset.ics) { const [k, h, n] = b.dataset.ics.split('|'); saveIcs([{ s: at(k, +h), n: `${n} (${SRV[SET.srv].al})` }], 'blues-hq-event'); }
  else if ('icscar' in b.dataset) saveIcs(myCaravanEvs(), 'blues-hq-caravan');
  else if (b.dataset.w) { wsel = +b.dataset.w; render(); }
  else if (b.dataset.lsub) { lsub = b.dataset.lsub; render(); }
  else if ('ltut' in b.dataset) { tut = 0; tutSet = 'l'; render(); }
  else if (b.dataset.sort) { lsort = lsort[0] === b.dataset.sort ? [lsort[0], -lsort[1]] : [b.dataset.sort, b.dataset.sort === 'name' || b.dataset.sort === 'rank' ? 1 : -1]; render(); }
  else if ('hall' in b.dataset) { hall = true; render(); }
  else if (b.dataset.ksrv) { ksrv = b.dataset.ksrv; render(); }
  else if ('logout' in b.dataset) logout();
  else if ('kcopyall' in b.dataset) { const rows = (ONLINE ? lgRows() : S.KG.logins).filter(r => (ksrv === 'all' || r[3].split('+').includes(ksrv)) && !r[7]); copyText(rows.map(r => `${r[2]} (${r[3].split('+').map(s => SRV[s].al).join('+')}): ${r[0]} / ${r[1]}`).join('\n'), 'all'); }
  else if (b.dataset.copy) {
    const [kind, id] = b.dataset.copy.split(/:(.*)/s);
    if (kind === 'dm') { const [u, i] = id.split('|'), r = S.LD[SET.srv].roster.find(x => String(x[0]) === u); if (r) copyText(dmParts(r[11])[+i || 0] || r[11], b.dataset.copy); }
    else if (kind === 'lg') { const r = (ONLINE ? lgRows() : S.KG.logins).find(x => x[0] === id); if (r) copyText(dmLogin(r), b.dataset.copy); }
  }
});
let lastDay = today();
setInterval(() => { if (S && !(ONLINE && ltWanted()) && !document.activeElement?.matches('input, textarea, select')) render(); if (ONLINE && S && document.visibilityState === 'visible' && Date.now() - fAt > 5 * 60e3) refresh2(); if (today() !== lastDay) { lastDay = today(); } }, 30000);
document.addEventListener('visibilitychange', () => { if (ONLINE && S && document.visibilityState === 'visible') refresh2(); });
(async () => {
  render();
  if (ONLINE) { await start2(); return; }
  if (APP && DEV.keep && DEV.keep.u && DEV.keep.k) {
    try { const s = await unlock(DEV.keep.u, ub64(DEV.keep.k)); if (s) startSession(s); else { DEV.keep = null; saveDev(); } } catch { DEV.keep = null; saveDev(); }
    render();
  }
})();
