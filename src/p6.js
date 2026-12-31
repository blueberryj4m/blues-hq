// ---------- Languages: English, Русский, Español, Français, Português, 日本語, 中文 ----------
// The app is written in English. After each render, the words on screen are swapped for the member's language from I18N
// (site files i18n/<lang>.js, made by build/i18n.py from src/i18n.tsv; loaded only when the language isn't English). Numbers, days and months are matched as placeholders: {n}, {d}, {m} in the
// keys; translations put them back as {n0} {n1} …, {d0} …, {m0} … in any order. Names, posts and squad tips stay as written.
// Game names (Alliance Duel, Survival Battle, Raven …) stay in English on purpose: members know them from the game.
const LANGS = [['en', 'English'], ['ru', 'Русский'], ['es', 'Español'], ['fr', 'Français'], ['pt', 'Português'], ['ja', '日本語'], ['zh', '中文']];
const I18N_DAYS = { Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6, Mon: 7, Tue: 8, Wed: 9, Thu: 10, Fri: 11, Sat: 12, Sun: 13 };
const I18N_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const I18N_WORDS = {
  ru: { d: ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'], m: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'] },
  es: { d: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], m: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] },
  fr: { d: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], m: ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'] },
  // Brazilian Portuguese (21 Dec, Blue asked for Portuguese)
  pt: { d: ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], m: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] },
  // Simplified Chinese (31 Dec, Blue: "yes add chinese", asked for by a 402 member)
  zh: { d: ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日', '周一', '周二', '周三', '周四', '周五', '周六', '周日'], m: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'] },
  ja: { d: ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日', '月', '火', '水', '木', '金', '土', '日'], m: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'] }
};
const I18N_RX = new RegExp(`\\b(${Object.keys(I18N_DAYS).join('|')}|${I18N_MONTHS.join('|')})\\b|\\d[\\d,.:]*`, 'g');
function i18nKey(s) {
  const n = [], d = [], m = [];
  const key = s.replace(/\s+/g, ' ').trim().replace(I18N_RX, (x, w) => { if (!w) { n.push(x); return '{n}'; } if (w in I18N_DAYS) { d.push(I18N_DAYS[w]); return '{d}'; } m.push(I18N_MONTHS.indexOf(w)); return '{m}'; });
  return { key, n, d, m };
}
// lines built around a name or another line: translate the frame, keep the name
const I18N_FRAMES = [[/^Not done: (.+)$/, 'Not done: {s}', 1], [/^Add (.+) to my calendar$/, 'Add {s} to my calendar', 1], [/^Hi (.+)$/, 'Hi {s}', 0], [/^Logged in as (.+)$/, 'Logged in as {s}', 0],
  [/^📰 server news · (.+)$/, '📰 server news · {s}', 0], [/^📣 (.+) · leader$/, '📣 {s} · leader', 0], [/^Subs: (.+)$/, 'Subs: {s}', 0], [/^🏅 Top points: (.+)$/, '🏅 Top points: {s}', 0]];
const lang = () => { const d = typeof DEV !== 'undefined' && DEV && DEV.lang; if (d) return d; const n = (navigator.language || '').slice(0, 2).toLowerCase(); return ['ru', 'es', 'fr', 'pt', 'ja', 'zh'].includes(n) ? n : 'en'; };
function tr(s, L) {
  const D = (window.I18N || {})[L]; if (!D || !s) return null;
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], { key, n, d, m } = i18nKey(s);
  let v = D[key];
  if (v == null) {
    for (const [rx, frame, inner] of I18N_FRAMES) { const x = key.match(rx); if (x && D[frame] != null) { const sub = inner ? tr(s.trim().match(rx)[1], L) || s.trim().match(rx)[1] : s.trim().match(rx)[1]; return lead + D[frame].replace('{s}', sub) + tail; } }
    return null;
  }
  const W = I18N_WORDS[L] || { d: [], m: [] };
  v = v.replace(/\{n(\d)\}/g, (_, i) => n[+i] ?? '').replace(/\{d(\d)\}/g, (_, i) => W.d[d[+i]] ?? '').replace(/\{m(\d)\}/g, (_, i) => W.m[m[+i]] ?? '');
  if (/^[A-Z]/.test(s.trim()) && L !== 'ja' && L !== 'zh') v = v.charAt(0).toUpperCase() + v.slice(1);
  return lead + v + tail;
}
const I18N_ATTRS = ['placeholder', 'aria-label', 'title'];
let I18N_LOADING = false;
function i18nLoad() {
  if (I18N_LOADING) return; I18N_LOADING = true;
  const sc = document.createElement('script'); sc.src = 'i18n/' + lang() + '.js';
  sc.onload = () => { try { i18nApply(); } catch {} };
  sc.onerror = () => { I18N_LOADING = false; };
  document.head.appendChild(sc);
}
function i18nApply(root) {
  const L = lang(); document.documentElement.lang = L;
  if (L === 'en') return;
  if (!window.I18N) { i18nLoad(); return; }
  if (!window.I18N[L]) return;
  const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, { acceptNode: t => t.parentElement && t.parentElement.closest('script,style,textarea,[translate="no"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; let t; while ((t = w.nextNode())) if (/[A-Za-z]{2}/.test(t.nodeValue)) nodes.push(t);
  for (const x of nodes) { const v = tr(x.nodeValue, L); if (v != null) x.nodeValue = v; }
  (root || document.body).querySelectorAll('[placeholder],[aria-label],[title]').forEach(e => { if (e.closest('[translate="no"]')) return; for (const a of I18N_ATTRS) { const o = e.getAttribute(a); if (o && /[A-Za-z]{2}/.test(o)) { const v = tr(o, L); if (v != null) e.setAttribute(a, v); } } });
}
function langPicker(cls) {
  const L = lang();
  return `<div class="langs ${cls || ''}" translate="no" role="group" aria-label="Language">🌐 ${LANGS.map(([k, n]) => `<button class="chip${L === k ? ' on' : ''}" data-lang="${k}" lang="${k}">${n}</button>`).join('')}</div>`;
}
function setLang(L) {
  DEV.lang = L; saveDev();
  if (typeof ONLINE !== 'undefined' && ONLINE && typeof TOK !== 'undefined' && TOK) api('prefs', { prefs: { lang: L } }).catch(() => {});
  location.reload();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-lang]'); if (b) { e.preventDefault(); setLang(b.dataset.lang); } });
