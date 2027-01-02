// Server 376's home page (start-here), representatives page and KvK sign-up. Blue, 29 Dec 2026: "some home page with the select a language and your
// alliance and role and what not and it does all the renaming and all the roles". An R5 + 4 R4s per alliance speak for it; only the R5 swaps them.
// People: interactions whose custom_id starts with "hq_". Upkeep: ops starting with "hq". Does nothing until app_kv 'hq376' has on: true.
// A choice on the home page never opens anything by itself: members are let in by their alliance's leaders or a mod, R4s by their R5, R5s by a mod.
import { big, call, effective, GID, langOp, LANGS, loadState, P as BIT, THREAD_ONLY } from './lang.ts';
import { whereTo } from './quick.ts';
// deno-lint-ignore no-explicit-any
type J = any;
export type Person = { gid: string; discord_id: string; tag: string; rank: string; name: string; ok: boolean; lead: boolean; ptag: string | null; prank: string | null; card: string | null };
export type Ally = { gid: string; tag: string; rank: number; boss: string | null; kvk: boolean; blocked: boolean };
export type Lock = { on?: boolean; role?: string; since?: number; who?: Record<string, { had: string[]; at: string; dm?: string }> };
export type Hq = { lock?: Lock; on?: boolean; roles?: Record<string, string>; page?: string; msgs?: string[]; req?: string; log?: string };
export const MAX = 4;
const MOD = (1n << 3n) | (1n << 28n); // Administrator or Manage Roles

// next · pick alliance · not listed · rank · member · name box title · in-game name · saved, waiting · all set · can't rename · alliance tag
const T: Record<string, string[]> = {
  en: ['Name and alliance', 'Pick your alliance', 'It’s not on the list', 'What are you in {t}?', 'Member', 'Your name', 'Your in-game name', '✅ Saved! A leader from {t} or a mod still has to let you in', '✅ All set, {n}', 'I’m not allowed to rename you, please change your name to {n}', 'Alliance tag'],
  ru: ['Имя и альянс', 'Выбери свой альянс', 'Его нет в списке', 'Кто ты в {t}?', 'Участник', 'Твоё имя', 'Имя в игре', '✅ Сохранено! Лидер {t} или модератор ещё должен дать тебе доступ', '✅ Всё готово, {n}', 'Мне нельзя менять твоё имя, поставь, пожалуйста, {n}', 'Тег альянса'],
  de: ['Name und Allianz', 'Wähle deine Allianz', 'Sie steht nicht in der Liste', 'Was bist du in {t}?', 'Mitglied', 'Dein Name', 'Dein Name im Spiel', '✅ Gespeichert! Ein Anführer von {t} oder ein Mod muss dich noch freischalten', '✅ Alles fertig, {n}', 'Ich darf dich nicht umbenennen, bitte ändere deinen Namen in {n}', 'Allianz-Kürzel'],
  fr: ['Nom et alliance', 'Choisis ton alliance', 'Elle n’est pas dans la liste', 'Quel est ton rang dans {t} ?', 'Membre', 'Ton nom', 'Ton nom en jeu', '✅ Enregistré ! Un chef de {t} ou un modérateur doit encore te donner accès', '✅ C’est prêt, {n}', 'Je ne peux pas te renommer, mets {n} comme nom s’il te plaît', 'Tag de l’alliance'],
  es: ['Nombre y alianza', 'Elige tu alianza', 'No está en la lista', '¿Qué eres en {t}?', 'Miembro', 'Tu nombre', 'Tu nombre en el juego', '✅ ¡Guardado! Un líder de {t} o un moderador todavía tiene que darte acceso', '✅ Todo listo, {n}', 'No puedo cambiarte el nombre, por favor ponte {n}', 'Etiqueta de la alianza'],
  ja: ['名前と同盟', '同盟を選んでください', 'リストにない', '{t}での役職は？', 'メンバー', '名前', 'ゲーム内の名前', '✅ 保存しました！{t}のリーダーかモデレーターの承認をお待ちください', '✅ 設定完了です、{n}', '名前を変更できませんでした。{n} に変更してください', '同盟タグ'],
  uk: ['Ім’я та альянс', 'Обери свій альянс', 'Його немає у списку', 'Хто ти в {t}?', 'Учасник', 'Твоє ім’я', 'Ім’я у грі', '✅ Збережено! Лідер {t} або модератор ще має дати тобі доступ', '✅ Усе готово, {n}', 'Мені не можна змінювати твоє ім’я, постав, будь ласка, {n}', 'Тег альянсу'],
  pt: ['Nome e aliança', 'Escolhe a tua aliança', 'Não está na lista', 'O que és em {t}?', 'Membro', 'O teu nome', 'O teu nome no jogo', '✅ Guardado! Um líder de {t} ou um moderador ainda tem de te dar acesso', '✅ Tudo pronto, {n}', 'Não posso mudar o teu nome, muda-o para {n}, por favor', 'Tag da aliança'],
  it: ['Nome e alleanza', 'Scegli la tua alleanza', 'Non è nella lista', 'Cosa sei in {t}?', 'Membro', 'Il tuo nome', 'Il tuo nome nel gioco', '✅ Salvato! Un leader di {t} o un moderatore deve ancora darti accesso', '✅ Tutto pronto, {n}', 'Non posso cambiarti il nome, per favore metti {n}', 'Tag dell’alleanza'],
  pl: ['Nazwa i sojusz', 'Wybierz swój sojusz', 'Nie ma go na liście', 'Kim jesteś w {t}?', 'Członek', 'Twoja nazwa', 'Twoja nazwa w grze', '✅ Zapisano! Lider {t} lub moderator musi jeszcze dać ci dostęp', '✅ Wszystko gotowe, {n}', 'Nie mogę zmienić ci nazwy, ustaw proszę {n}', 'Tag sojuszu'],
  tr: ['İsim ve ittifak', 'İttifakını seç', 'Listede yok', '{t} içinde rütben ne?', 'Üye', 'İsmin', 'Oyundaki ismin', '✅ Kaydedildi! {t} liderlerinden birinin ya da bir moderatörün sana erişim vermesi gerekiyor', '✅ Her şey hazır, {n}', 'İsmini değiştiremiyorum, lütfen {n} yap', 'İttifak etiketi'],
  nl: ['Naam en alliantie', 'Kies je alliantie', 'Hij staat niet in de lijst', 'Wat ben je in {t}?', 'Lid', 'Je naam', 'Je naam in het spel', '✅ Opgeslagen! Een leider van {t} of een mod moet je nog toegang geven', '✅ Alles klaar, {n}', 'Ik mag je naam niet wijzigen, verander hem zelf in {n}', 'Alliantietag'],
  sv: ['Namn och allians', 'Välj din allians', 'Den finns inte i listan', 'Vad är du i {t}?', 'Medlem', 'Ditt namn', 'Ditt namn i spelet', '✅ Sparat! En ledare i {t} eller en moderator måste släppa in dig', '✅ Allt klart, {n}', 'Jag får inte byta ditt namn, ändra det till {n}', 'Alliansens tagg'],
  el: ['Όνομα και συμμαχία', 'Διάλεξε τη συμμαχία σου', 'Δεν είναι στη λίστα', 'Τι είσαι στη {t};', 'Μέλος', 'Το όνομά σου', 'Το όνομά σου στο παιχνίδι', '✅ Αποθηκεύτηκε! Ένας αρχηγός της {t} ή ένας συντονιστής πρέπει ακόμα να σου δώσει πρόσβαση', '✅ Όλα έτοιμα, {n}', 'Δεν μπορώ να αλλάξω το όνομά σου, βάλε {n}', 'Tag συμμαχίας'],
  vi: ['Tên và liên minh', 'Chọn liên minh của bạn', 'Không có trong danh sách', 'Bạn là gì trong {t}?', 'Thành viên', 'Tên của bạn', 'Tên trong game', '✅ Đã lưu! Một lãnh đạo của {t} hoặc quản trị viên cần cho bạn vào', '✅ Xong rồi, {n}', 'Mình không đổi tên bạn được, hãy đổi thành {n}', 'Thẻ liên minh'],
  zh: ['名字和联盟', '选择你的联盟', '不在列表中', '你在{t}是什么职位？', '成员', '你的名字', '游戏内名字', '✅ 已保存！还需要{t}的领袖或管理员批准', '✅ 全部完成，{n}', '我无法修改你的名字，请自己改成 {n}', '联盟标签'],
  ko: ['이름과 연맹', '연맹을 선택하세요', '목록에 없어요', '{t}에서 직책이 뭐예요?', '멤버', '이름', '게임 속 이름', '✅ 저장했어요! {t} 리더나 관리자가 승인해야 해요', '✅ 준비 완료, {n}', '이름을 바꿀 수 없어요. {n}(으)로 바꿔 주세요', '연맹 태그'],
};
// the button above the alliance menus that opens a box to type in (Blue, 30 Dec: "a drop down list? that i can type in at the top?")
const FIND: Record<string, string> = { en: 'Type the alliance', ru: 'Ввести альянс', de: 'Allianz eintippen', fr: 'Taper l’alliance', es: 'Escribir la alianza', ja: '同盟を入力', uk: 'Ввести альянс', pt: 'Escrever a aliança', it: 'Scrivi l’alleanza', pl: 'Wpisz sojusz', tr: 'İttifakı yaz', nl: 'Alliantie typen', sv: 'Skriv alliansen', el: 'Γράψε τη συμμαχία', vi: 'Nhập liên minh', zh: '输入联盟', ko: '동맹 입력' };
export const findLabel = (l: string) => FIND[l] || FIND.en;
export const say = (l: string, n: number, v: Record<string, string> = {}) => (T[l] || T.en)[n].replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');
export const nextLabel = (l: string) => say(l, 0);

// ---------- names ----------
// one spelling per alliance: people type tags with Cyrillic look-alikes, spaces and any capitals
const LOOK: Record<string, string> = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', О: 'O', Р: 'P', Т: 'T', Х: 'X' };
export const tagKey = (s: unknown) => String(s ?? '').toUpperCase().replace(/[АВСЕНКМОРТХ]/g, c => LOOK[c]).replace(/[^\p{L}\p{N}]/gu, '');
export const oneLine = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
export function parseNick(nick: string): { tag: string; rank: string; name: string } | null {
  const m = nick.match(/[[({]\s*([^\s\])}\-|]{2,8})\s*[-|]?\s*(R\s?[1-5])?[^\])}]*[\])}]/iu); if (!m) return null;
  const r = (m[2] || '').replace(/\s/g, '').toUpperCase();
  return { tag: m[1], rank: r === 'R5' || r === 'R4' ? r : 'M', name: oneLine(nick.replace(m[0], ''), 32) };
}
export function nickFor(tag: string, rank: string, name: string): string {
  const head = rank === 'M' ? `[${tag}] ` : `[${tag} - ${rank}] `; let out = head;
  for (const c of name) { if ((out + c).length > 32) break; out += c; } // Discord's limit; never cuts an emoji in half
  return out.trim();
}
export const md = (s: string) => s.replace(/([\\*_~`|>])/g, '\\$1').replace(/@/g, '@\u200b');

// ---------- who gets which role (letters as in layout2.ts) ----------
export function want(p: Person, a?: Ally): string {
  if (!p.ok) return '';
  if (!a || !p.tag || a.blocked) return 'P';
  const boss = a.boss === p.discord_id, lead = boss || p.lead;
  return 'P' + (p.rank !== 'M' ? 'R' : '') + (boss ? 'F' : '') + (lead ? 'L' : '') + (a.kvk ? 'K' + (lead ? 'M' : '') : '');
}
const OWN = ['F', 'L', 'K', 'M']; // only ours are ever taken away; Player and R5/R4 are only added here

// ---------- database ----------
const must = <X>(r: { data: X; error: J }, what: string): X => { if (r.error) throw new Error(what + ': ' + r.error.message); return r.data; };
export const loadHq = async (db: J): Promise<Hq> => { const d = must<J>(await db.from('app_kv').select('v').eq('k', 'hq376').maybeSingle(), 'hq'); return (d && d.v) || {}; };
const saveHq = async (db: J, h: Hq) => must(await db.from('app_kv').upsert({ k: 'hq376', v: h, updated_at: new Date().toISOString() }), 'hq not saved');
export const person = async (db: J, id: string): Promise<Person | null> => must<J>(await db.from('hq_people').select('*').eq('gid', GID).eq('discord_id', id).maybeSingle(), 'person');
export const people = async (db: J): Promise<Person[]> => must<J>(await db.from('hq_people').select('*').eq('gid', GID).limit(5000), 'people') || [];
export const allies = async (db: J): Promise<Ally[]> => (must<J>(await db.from('hq_ally').select('*').eq('gid', GID).limit(500), 'alliances') || []).sort((x: Ally, y: Ally) => x.rank - y.rank || (x.tag < y.tag ? -1 : 1));
// A to Z for the lists people pick from (Blue, 29 Dec), capitals and look-alike letters don't matter, tags that start with a number come last
export const byTag = (al: Ally[]) => { const k = (a: Ally) => { const t = tagKey(a.tag); return (/^\p{L}/u.test(t) ? '0' : '1') + t; }; return [...al].sort((x, y) => { const p = k(x), q = k(y); return p < q ? -1 : p > q ? 1 : x.rank - y.rank; }); };
// Discord's menus hold 25 lines and have no search. So: the best ranked 100 in up to 4 menus that keep a letter together, and a search box for all of them
export function allyMenus(list: Ally[], id: (n: number) => string): J[] {
  const al = byTag([...list].filter(a => a.rank < 900).sort((x, y) => x.rank - y.rank).slice(0, 100)), first = (a: Ally) => { const c = [...tagKey(a.tag)][0] || '#'; return /\p{L}/u.test(c) ? c : '0–9'; };
  let parts: Ally[][] = []; for (const a of al) { const p = parts[parts.length - 1], g = al.filter(q => first(q) === first(a)).length; if (p && (first(p[p.length - 1]) === first(a) ? p.length < 25 : p.length + g <= 25)) p.push(a); else parts.push([a]); }
  if (parts.length > 4) { parts = []; for (let n = 0; n < al.length; n += 25) parts.push(al.slice(n, n + 25)); }
  return parts.map((p, n) => { const x = first(p[0]), y = first(p[p.length - 1]); return { type: 1, components: [{ type: 3, custom_id: id(n), placeholder: `${x === y ? x : `${x} … ${y}`}   (${p[0].tag} … ${p[p.length - 1].tag})`, options: p.map(a => ({ label: a.tag, value: a.tag, description: '#' + a.rank })) }] }; });
}
// what somebody typed → the alliances they may mean, best first: the same, starts with it, has it inside, one letter off
export function findAlly(list: Ally[], typed: string): Ally[] {
  const q = tagKey(typed); if (!q) return [];
  const near = (a: string, b: string) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1); };
  const mark = (a: Ally) => { const t = tagKey(a.tag); return t === q ? 0 : t.startsWith(q) ? 1 : t.includes(q) ? 2 : q.length > 2 && near(t, q) ? 3 : 9; };
  return list.map(a => [mark(a), a] as [number, Ally]).filter(x => x[0] < 9).sort((x, y) => x[0] - y[0] || x[1].rank - y[1].rank).slice(0, 10).map(x => x[1]);
}
export const findBox = (l: string, custom_id: string) => ({ type: 9, data: { custom_id, title: findLabel(l).slice(0, 45), components: [{ type: 18, label: say(l, 10).slice(0, 45), component: { type: 4, custom_id: 'q', style: 1, required: true, min_length: 1, max_length: 20 } }] } });
export const typedIn = (i: J): string => { let t = ''; const walk = (x: J) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.custom_id === 'q') t = String(x.value || ''); walk(x.components); walk(x.component); } }; walk(i.data && i.data.components); return oneLine(t, 20); };
// up to 10 finds as buttons, then "search again" and "it's not on the list"
export const findRows = (l: string, hits: Ally[], pick: (tag: string) => string, again: string, none: string): J[] => { const b = hits.map(a => ({ type: 2, style: 1, custom_id: pick(a.tag), label: a.rank < 900 ? `${a.tag} · #${a.rank}` : a.tag })), rows: J[] = []; for (let n = 0; n < b.length; n += 5) rows.push({ type: 1, components: b.slice(n, n + 5) }); return [...rows, findRow(l, again, none)]; };
export const findRow = (l: string, find: string, none: string) => ({ type: 1, components: [{ type: 2, style: 3, custom_id: find, label: findLabel(l), emoji: { name: '🔎' } }, { type: 2, style: 2, custom_id: none, label: say(l, 2) }] });
const setP = async (db: J, id: string, x: Partial<Person>) => must(await db.from('hq_people').update({ ...x, at: new Date().toISOString() }).eq('gid', GID).eq('discord_id', id), 'person not saved');
const setA = async (db: J, tag: string, x: Partial<Ally>) => must(await db.from('hq_ally').update(x).eq('gid', GID).eq('tag', tag), 'alliance not saved');
export const leadsOf = (ps: Person[], a: Ally) => ps.filter(p => p.ok && p.tag === a.tag && p.lead && p.discord_id !== a.boss);

// ---------- Discord side ----------
const none = { parse: [] };
export const note = async (tok: string, h: Hq, text: string) => { if (h.log) await call(tok, 'POST', `/channels/${h.log}/messages`, { content: text, allowed_mentions: none }); };
const rename = async (tok: string, id: string, nick: string) => (await call(tok, 'PATCH', `/guilds/${GID}/members/${id}`, { nick }, 'start-here')).ok;
// brings roles in line with the lists; ids = just these people. Then their language copies follow
export async function hqSync(tok: string, db: J, ids?: string[], dry = false): Promise<J> {
  const h = await loadHq(db), s = await loadState(db), ps = await people(db), al = Object.fromEntries((await allies(db)).map(a => [a.tag, a])), ro = { P: '1553485742695776256', R: '1553483948309614773', ...(h.roles || {}), ...(h.lock && h.lock.role ? { U: h.lock.role } : {}) } as Record<string, string>;
  if (OWN.some(g => !ro[g])) throw new Error('the new roles aren’t made yet');
  const have: Record<string, string[]> = {};
  if (ids) for (const id of ids) { const m = await call(tok, 'GET', `/guilds/${GID}/members/${id}`); if (m.ok) have[id] = (m.j.roles || []).map(String); else if (m.status !== 404) throw new Error('member: ' + m.status); }
  else for (let after = '0'; ;) { const r = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000&after=${after}`); if (!r.ok) throw new Error('members: ' + r.status); for (const m of r.j as J[]) have[m.user.id] = (m.roles || []).map(String); if (r.j.length < 1000) break; after = r.j[r.j.length - 1].user.id; }
  const out: J[] = []; let writes = 0, more = false;
  for (const p of ps) {
    if (ids && !ids.includes(p.discord_id)) continue;
    if (writes > 40) { more = true; break; } // the next run goes on from here; the language copies follow with the 10-minute sync
    const a = al[p.tag];
    if (!have[p.discord_id]) { // left the server: their place is free again
      if ((p.lead || (a && a.boss === p.discord_id)) && !dry) { await setP(db, p.discord_id, { lead: false }); if (a && a.boss === p.discord_id) await setA(db, a.tag, { boss: null }); await note(tok, h, `👋 ${md(p.name)} left the server, so ${md(p.tag)} has a free leader place`); }
      continue;
    }
    const w = want(p, a), add = [...w].filter(g => !have[p.discord_id].includes(ro[g])), del = (p.ok && ro.U ? [...OWN, 'U'] : OWN).filter(g => !w.includes(g) && have[p.discord_id].includes(ro[g]));
    if (!add.length && !del.length) continue;
    let fail = 0; if (!dry) {
      for (const g of add) if (!(await call(tok, 'PUT', `/guilds/${GID}/members/${p.discord_id}/roles/${ro[g]}`, undefined, 'start-here')).ok) fail++;
      for (const g of del) if (!(await call(tok, 'DELETE', `/guilds/${GID}/members/${p.discord_id}/roles/${ro[g]}`, undefined, 'start-here')).ok) fail++;
      writes += add.length + del.length; if (s.on && ids) await langOp({ a: 'sync', uid: p.discord_id }, tok, db);
    }
    out.push({ id: p.discord_id, name: p.name, add: add.join(''), del: del.join(''), fail });
  }
  // a mod gave someone Player by hand: that counts as a yes too
  if (ro.U && !ids && !more) for (const id in have) if (have[id].includes(ro.U) && have[id].includes(ro.P) && !out.some(x => x.id === id)) { const okd = dry || (await call(tok, 'DELETE', `/guilds/${GID}/members/${id}/roles/${ro.U}`, undefined, 'start-here')).ok; out.push({ id, add: '', del: 'U', fail: okd ? 0 : 1 }); }
  return { changed: out, more };
}

// ---------- nobody knows who they are yet ----------
// Blue, 29 Dec: "for anyone unidentified, send them a discord message asking them to confirm and don't let them view any channels". One role closes every channel but
// start-here. It goes once a leader or a mod says yes in access-requests (hqSync), or a mod gives them Player. New people get it from 'greet' while lock.on is set
const HI = '👋 Hi, this is 376 Helper, the bot of the Server 376 Discord for Last Asylum\n\nWe don’t know which alliance you’re in yet, so the channels are hidden for you until you’ve confirmed who you are\n\n1. Open start-here with the button below\n2. Tap **Name and alliance**\n3. Pick your alliance and role, then type your in-game name\n\nOnce a leader from your alliance or a mod says yes, your channels open. If you get stuck, message one of the mods there';
const setLock = async (db: J, f: (k: Lock) => void): Promise<Lock> => { const h = await loadHq(db), k: Lock = h.lock || {}; f(k); await saveHq(db, { ...h, lock: k }); return k; };
async function lockOp(b: J, tok: string, db: J): Promise<J> {
  const go = !!b.go, s = await loadState(db), PL = '1553485742695776256', R = '1553483948309614773', ids: string[] = (b.ids || []).map(String).filter((x: string) => /^\d{5,25}$/.test(x)), t0 = Date.now(); let k: Lock = (await loadHq(db)).lock || {};
  if (b.dm) { // once per person, noted before it's sent. Slowly: Discord doesn't like bots that open many chats at once
    const out: J[] = []; for (const [id, w] of Object.entries(k.who || {})) { if (w.dm || (ids.length && !ids.includes(id))) continue; if (!go) { out.push([id, 'would send']); continue; } if (Date.now() - t0 > 80e3) { out.push([id, 'next run']); continue; }
      await setLock(db, x => { x.who![id].dm = '?'; }); const d = await call(tok, 'POST', '/users/@me/channels', { recipient_id: id });
      const r = d.ok ? await call(tok, 'POST', `/channels/${d.j.id}/messages`, { content: HI, components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Open start-here', url: `https://discord.com/channels/${GID}/${s.home}` }] }] }) : d, res = r.ok ? 'sent' : `no (${(r.j && r.j.code) || r.status})`;
      await setLock(db, x => { x.who![id].dm = res; }); out.push([id, res]); await new Promise(z => setTimeout(z, b.wait ?? 2500)); }
    return { out }; }
  if (b.undo) { const out: J[] = []; for (const id of ids) { const w = (k.who || {})[id]; if (!w) { out.push([id, 'not locked']); continue; } if (go) { for (const r of w.had) await call(tok, 'PUT', `/guilds/${GID}/members/${id}/roles/${r}`, undefined, 'start-here'); await call(tok, 'DELETE', `/guilds/${GID}/members/${id}/roles/${k.role}`, undefined, 'start-here'); if (s.on) await langOp({ a: 'sync', uid: id }, tok, db); } out.push([id, w.had]); } return { undone: out }; }
  const ch = await call(tok, 'GET', `/guilds/${GID}/channels`), ro = await call(tok, 'GET', `/guilds/${GID}/roles`); if (!ch.ok || !ro.ok) throw new Error(`lock: ${ch.status}/${ro.status}`);
  if (!k.role && go) { const r = await call(tok, 'POST', `/guilds/${GID}/roles`, { name: 'Unconfirmed', permissions: '0', hoist: false, mentionable: false }, 'start-here'); if (!r.ok) throw new Error('role: ' + r.status); k = await setLock(db, x => { x.role = String(r.j.id); }); }
  const perms: Record<string, bigint> = Object.fromEntries((ro.j as J[]).map(r => [r.id, big(r.permissions)])), ADM = 1n << 3n, U = k.role || 'new', shut: string[] = [], fail: string[] = [];
  // everything someone without Player can open, also with one of the two old roles that carry "can view" themselves
  for (const c of ch.j as J[]) { if (c.type === 4 || c.id === s.home) continue; const ow = c.permission_overwrites || [], had = ow.find((o: J) => o.id === U);
    if (had ? big(had.deny) & BIT.VIEW : !(effective(['1582413512066736279', '1582858169519181885'], ow, perms) & BIT.VIEW)) continue;
    const no = { id: U, type: 0, allow: '0', deny: String(BIT.VIEW) }; if (go) { const r = await call(tok, 'PUT', `/channels/${c.id}/permissions/${U}`, no, 'start-here'); if (!r.ok) { fail.push(`${c.name}: ${r.status}`); continue; } } shut.push(c.name); c.permission_overwrites = [...ow.filter((o: J) => o.id !== U), no]; }
  const who: J[] = []; for (const id of ids) { const m = await call(tok, 'GET', `/guilds/${GID}/members/${id}`); if (!m.ok) { who.push([id, 'not here']); continue; }
    const have = (m.j.roles || []).map(String), p = await person(db, id); if (m.j.user.bot || have.some((r: string) => (perms[r] || 0n) & ADM) || (p && p.ok)) { who.push([id, 'left alone']); continue; }
    const had = have.filter((r: string) => r === PL || r === R), rest = have.filter((r: string) => !had.includes(r)); let bad = 0;
    if (go) { await setLock(db, x => { (x.who ||= {})[id] ||= { had, at: new Date().toISOString() }; }); if (!(await call(tok, 'PUT', `/guilds/${GID}/members/${id}/roles/${U}`, undefined, 'start-here')).ok) bad++;
      for (const r of had) if (!(await call(tok, 'DELETE', `/guilds/${GID}/members/${id}/roles/${r}`, undefined, 'start-here')).ok) bad++; if (s.on) await langOp({ a: 'sync', uid: id }, tok, db); }
    // what they can still open now
    const sees = (ch.j as J[]).filter(c => { if (c.type === 4) return false; const e = effective([...rest, U], c.permission_overwrites || [], perms), o = (c.permission_overwrites || []).find((y: J) => y.type === 1 && y.id === id); return !!((o ? (e & ~big(o.deny)) | big(o.allow) : e) & BIT.VIEW); }).map(c => c.name);
    who.push([id, m.j.nick || m.j.user.global_name || m.j.user.username, had.length, bad, sees]); }
  return { role: k.role, shut, fail, who };
}
// the public list: a card with a small box per alliance that has someone here, A to Z, then how an R5 picks their R4s (Blue: "set out a little nicer so its easier to read", "where do ppl allocate their nominated r4s")
export function pageCards(ps: Person[], al: Ally[], lead = ''): J[] {
  const here = byTag(al.filter(a => !a.blocked && ps.some(p => p.ok && p.tag === a.tag))), bossOf = (a: Ally) => ps.find(p => p.discord_id === a.boss);
  const box = (a: Ally) => { const b = bossOf(a), off = b && b.rank !== 'R5' ? ps.find(p => p.ok && p.tag === a.tag && p.rank === 'R5') : undefined, r4 = leadsOf(ps, a).filter(p => p !== off).map(p => md(p.name)); // off: their R5 is here but away, so an R4 stands in (mvDX, 30 Dec)
    return { inline: true, name: `${a.tag}${a.rank < 900 ? ' · #' + a.rank : ''}${a.kvk ? ' ⚔️' : ''}`,
    value: [...(b ? [`${b.rank === 'R5' ? '👑' : '⭐'} **${md(b.name)}**`] : []), ...(off ? [`👑 ${md(off.name)} (away)`] : []), r4.length ? '🛡️ ' + r4.join(', ') : b ? 'No R4s picked yet' : 'No R4s here yet'].join('\n').slice(0, 1024) }; };
  const part = (title: string, description: string, color: number, xs: Ally[]) => { const out: J[] = []; for (let n = 0; n < xs.length; n += 24) { const fields: J[] = xs.slice(n, n + 24).map(box); while (fields.length % 3) fields.push({ inline: true, name: '\u200b', value: '\u200b' }); // full rows of three keep the columns straight
    out.push({ ...(n ? {} : { title, description }), color, fields }); } return out; };
  const cards = [...part('🛡️ Who speaks for each alliance', '👑 R5\n⭐ R4 in charge, because their R5 is away or isn’t on here\n🛡️ Their R4s, up to 4\n⚔️ In for KvK\n\nA to Z, with the server rank next to the name', 0xC8A27A, here.filter(bossOf)),
    ...part('❔ Nobody in charge yet', 'Ask a mod to put one of you in charge, then you can pick your R4s', 0xE0A030, here.filter(a => !bossOf(a)))];
  // Blue, 30 Dec: "i want a spot on reps where it shows what alliances don’t have representation"
  const gone = byTag(al.filter(a => !a.blocked && a.rank < 900 && !ps.some(p => p.ok && p.tag === a.tag))), lines: string[] = []; let at = '';
  for (const a of gone) { const c = [...tagKey(a.tag)][0] || '#', k = /\p{L}/u.test(c) ? c : '0'; const t = `**${md(a.tag)}** #${a.rank}`; if (k === at) lines[lines.length - 1] += ' · ' + t; else lines.push(t); at = k; }
  if (gone.length) cards.push({ title: `🚫 Not represented yet (${gone.length})`, description: `These alliances have nobody on this Discord. Know someone there? Invite them\n\n${lines.join('\n')}`.slice(0, 4000), color: 0xB4483C, fields: [] });
  const size = (e: J) => (e.title || '').length + (e.description || '').length + e.fields.reduce((n: number, f: J) => n + f.name.length + f.value.length, 0), out: J[] = [];
  for (const e of cards) { const m = out[out.length - 1]; if (m && m.embeds.length < 10 && m.embeds.reduce((n: number, x: J) => n + size(x), 0) + size(e) < 5800) m.embeds.push(e); else out.push({ content: '', embeds: [e], components: [] }); }
  out.push({ embeds: [], components: pageButtons, content: `## 👇 R5s, pick your R4s here\nTap **Pick my R4s** and choose up to 4 people from your alliance. They get ${lead ? `<#${lead}>` : 'leaders-chat'} straight away, and you can swap them any time\n\n- They need to pick your alliance in start-here first\n- No R5 on here? The R4 in charge picks\n- Going to KvK? Tap **We’re in for KvK** and the plan opens for your whole alliance` });
  return out;
}
const pageButtons = [{ type: 1, components: [{ type: 2, style: 3, custom_id: 'hq_mg', label: 'Pick my R4s', emoji: { name: '🛡️' } }, { type: 2, style: 1, custom_id: 'hq_kvk', label: 'We’re in for KvK', emoji: { name: '⚔️' } }] }];
export async function hqPage(tok: string, db: J): Promise<J> {
  const h = await loadHq(db); if (!h.page) return { off: true };
  const text = pageCards(await people(db), await allies(db), ((await loadState(db)).ids || {}).lead), msgs = [...(h.msgs || [])], res: J[] = [];
  for (const [n, t] of text.entries()) {
    const body = { ...t, allowed_mentions: none };
    let r = msgs[n] ? await call(tok, 'PATCH', `/channels/${h.page}/messages/${msgs[n]}`, body) : null;
    if (!r || r.status === 404) { r = await call(tok, 'POST', `/channels/${h.page}/messages`, body); if (r.ok) msgs[n] = String(r.j.id); }
    res.push(r.ok ? r.status : [r.status, JSON.stringify(r.j).slice(0, 300)]);
  }
  for (const id of msgs.splice(text.length)) await call(tok, 'DELETE', `/channels/${h.page}/messages/${id}`); // only the page's own extra posts
  const now = await loadHq(db); now.msgs = msgs; await saveHq(db, now); return { posts: msgs.length, res };
}

// ---------- requests ----------
const RANK: Record<string, string> = { M: 'member', R4: 'R4', R5: 'R5' };
async function ask(tok: string, db: J, h: Hq, p: Person, a: Ally, by: string): Promise<string | null> {
  if (!h.req) return null;
  const ping = p.prank !== 'R5' && a.boss && a.boss !== p.discord_id ? a.boss : '', who = p.prank === 'M' ? `a leader from ${md(a.tag)} or a mod` : p.prank === 'R4' ? (a.boss ? `the R5 of ${md(a.tag)} or a mod` : 'a mod') : 'a mod';
  const r = await call(tok, 'POST', `/channels/${h.req}/messages`, { content: `🙋 <@${p.discord_id}> (${md(by)}) says they’re **${md(p.name)}**, ${RANK[p.prank!]} in **${md(a.tag)}**\nWaiting for ${who}${ping ? ` <@${ping}>` : ''}`,
    components: [{ type: 1, components: [{ type: 2, style: 3, custom_id: `hq_ok:${p.discord_id}`, label: 'Yes, let them in', emoji: { name: '✅' } }, { type: 2, style: 4, custom_id: `hq_no:${p.discord_id}`, label: 'No' },
      ...(p.prank === 'R4' && !a.boss ? [{ type: 2, style: 2, custom_id: `hq_ch:${p.discord_id}`, label: 'Yes, and put them in charge' }] : [])] }], allowed_mentions: { parse: [], users: ping ? [ping] : [] } });
  return r.ok ? String(r.j.id) : null;
}
const inNow = (p: Person) => `✅ **${md(p.name)}** is in as ${RANK[p.rank]} in **${md(p.tag)}**`;
// may 'who' say yes to this request?
export function mayAnswer(mod: boolean, who: Person | null, p: Person, a: Ally): boolean {
  if (mod) return true;
  if (!who || !who.ok || who.discord_id === p.discord_id || who.tag !== a.tag || a.blocked) return false;
  return p.prank === 'M' ? a.boss === who.discord_id || who.lead : p.prank === 'R4' ? a.boss === who.discord_id : false;
}

// ---------- someone taps something ----------
export async function hqInteraction(i: J, tok: string, db: J, later: (p: Promise<unknown>) => void): Promise<J> {
  const uid = String((i.member && i.member.user && i.member.user.id) || ''), [id, x = '', y = ''] = String((i.data && i.data.custom_id) || '').split(':'), v: string[] = ((i.data && i.data.values) || []).map(String);
  const reply = (content: string, components: J[] = []) => ({ type: 4, data: { content, flags: 64, components, allowed_mentions: none } }), swap = (content: string, components: J[] = []) => ({ type: 7, data: { content, components, allowed_mentions: none } });
  const h = await loadHq(db);
  if (String(i.guild_id) !== GID || !/^\d{5,25}$/.test(uid) || !h.on) return reply('⏳ This isn’t open yet, try again soon');
  const mod = !!(big(i.member.permissions) & MOD), pick = must<J>(await db.from('lang_pick').select('lang').eq('gid', GID).eq('discord_id', uid).maybeSingle(), 'lang'), l = (pick && LANGS[pick.lang] && pick.lang) || 'en';
  const finish = (fn: () => Promise<{ text: string; rows?: J[] }>, update = false) => { later((async () => { let r: { text: string; rows?: J[] };
    try { r = await fn(); } catch (e) { console.error(e); r = { text: 'Something went wrong, please try again in a minute' }; }
    await call(tok, 'PATCH', whereTo(i, update), { content: r.text, components: r.rows || [], allowed_mentions: none }); })()); return update ? { type: 6 } : { type: 5, data: { flags: 64 } }; };

  // ----- start-here: alliance, rank, name -----
  if (id === 'hq_me') return reply('🛡️ **' + say(l, 1) + '**', [findRow(l, 'hq_q', 'hq_al:none'), ...allyMenus(await allies(db), n => `hq_al:${n}`)]);
  if (id === 'hq_q') return findBox(l, 'hq_qm');
  if (id === 'hq_qm') { const q = typedIn(i), hits = findAlly(await allies(db), q); return swap(hits.length ? `🛡️ **${say(l, 1)}**` : `🔎 ${md(q)}: ${say(l, 2)}`, findRows(l, hits, t => `hq_al:=${t}`, 'hq_q', 'hq_al:none')); }
  if (id === 'hq_al') {
    const t = x === 'none' ? '?' : x.startsWith('=') ? x.slice(1) : v[0] || ''; if (t !== '?' && !(await allies(db)).some(a => a.tag === t)) return swap('That alliance isn’t on the list any more');
    return swap('🛡️ **' + say(l, 3, { t: t === '?' ? '…' : md(t) }) + '**', [{ type: 1, components: ['M', 'R4', 'R5'].map(r => ({ type: 2, style: r === 'M' ? 1 : 2, custom_id: `hq_rk:${t}:${r}`, label: r === 'M' ? say(l, 4) : r })) }]);
  }
  if (id === 'hq_rk') {
    const now = String(i.member.nick || (i.member.user && (i.member.user.global_name || i.member.user.username)) || ''), old = (parseNick(now) || { name: now }).name;
    const box = (custom_id: string, label: string, max: number, value = '') => ({ type: 1, components: [{ type: 4, custom_id, label: label.slice(0, 45), style: 1, min_length: 2, max_length: max, required: true, ...(value.length >= 2 ? { value: value.slice(0, max) } : {}) }] });
    return { type: 9, data: { custom_id: `hq_nm:${x}:${y}`, title: say(l, 5).slice(0, 45), components: [...(x === '?' ? [box('tag', say(l, 10), 6)] : []), box('name', say(l, 6), 24, old)] } };
  }
  if (id === 'hq_nm') {
    const field = (k: string) => { for (const r of (i.data.components || []) as J[]) for (const c of r.components || []) if (c.custom_id === k) return String(c.value || ''); return ''; };
    const name = oneLine(field('name'), 24), rank = RANK[y] ? y : 'M'; if (name.length < 2) return reply(say(l, 6));
    return finish(async () => {
      let al = await allies(db); const typed = x === '?' ? tagKey(field('tag')).slice(0, 6) : x; let a = al.find(q => tagKey(q.tag) === tagKey(typed));
      if (!a) { if (typed.length < 2) return { text: say(l, 10) }; a = { gid: GID, tag: typed, rank: 999, boss: null, kvk: false, blocked: false }; must(await db.from('hq_ally').upsert(a), 'alliance'); al = [...al, a]; }
      const have: string[] = (i.member.roles || []).map(String), was = await person(db, uid), inn = have.includes('1553485742695776256') || !!(was && was.ok);
      const boss = !!was && al.some(q => q.tag === was.tag && q.boss === uid), rankNow = was && was.ok && was.tag === a.tag ? was.rank : '';
      // same place as before, or stepping down inside the alliance: nothing to ask
      const free = !!rankNow && (rankNow === rank || rank === 'M' || (rankNow === 'R5' && rank === 'R4')), leaves = !!was && !!was.tag && was.tag !== a.tag, down = free && rank !== rankNow;
      const p: Person = { gid: GID, discord_id: uid, name, ok: inn, tag: free ? a.tag : leaves ? '' : was ? was.tag : '', rank: free ? rank : leaves || !was ? 'M' : was.rank, lead: !!was && was.lead && !leaves && !(down && rank === 'M'), ptag: free ? null : a.tag, prank: free ? null : rank, card: null };
      if (was && was.card && h.req) await call(tok, 'DELETE', `/channels/${h.req}/messages/${was.card}`); // one open request per person
      must(await db.from('hq_people').upsert({ ...p, at: new Date().toISOString() }), 'person');
      if (boss && (leaves || down)) { await setA(db, was!.tag, { boss: null }); await note(tok, h, `ℹ️ ${md(name)} isn’t the leader of ${md(was!.tag)} any more. Someone new has to take over`); }
      if ((leaves || down) && rank === 'M' || leaves) await call(tok, 'DELETE', `/guilds/${GID}/members/${uid}/roles/1553483948309614773`, undefined, 'start-here');
      if (was && (leaves || down)) await hqSync(tok, db, [uid]);
      if (!free) { const card = await ask(tok, db, h, p, a, String(i.member.user.username)); if (!card) throw new Error('request not posted'); await setP(db, uid, { card }); }
      const nick = nickFor(a.tag, free ? rank : 'M', name), okd = await rename(tok, uid, nick); // the rank goes into the name once it's confirmed
      if (free || leaves) await hqPage(tok, db);
      return { text: (free ? say(l, 8, { n: md(nick) }) : say(l, 7, { t: md(a.tag) })) + (okd ? '' : '\n' + say(l, 9, { n: md(nick) })) };
    });
  }

  // ----- yes or no to a request -----
  if (id === 'hq_ok' || id === 'hq_no' || id === 'hq_ch') {
    const p = await person(db, x), me = await person(db, uid); if (!p || !p.ptag) return swap(p && p.ok ? inNow(p) : 'This one is already answered');
    const a = (await allies(db)).find(q => q.tag === p.ptag); if (!a) return reply('That alliance is gone from the list');
    if (id === 'hq_ch' ? !mod : !mayAnswer(mod, me, p, a)) return reply(p.prank === 'M' ? `Only a leader from ${md(a.tag)} or a mod can answer this one` : p.prank === 'R4' && a.boss && id === 'hq_ok' ? `Only the R5 of ${md(a.tag)} or a mod can answer this one` : 'Only a mod can answer this one');
    const by = md(String(i.member.nick || i.member.user.username));
    return finish(async () => {
      if (id === 'hq_no') { await setP(db, x, { ptag: null, prank: null, card: null }); await note(tok, h, `❌ ${by} said no to ${md(p.name)} as ${RANK[p.prank!]} in ${md(a.tag)}`); return { text: `❌ ${md(p.name)} wasn’t let in as ${RANK[p.prank!]} in ${md(a.tag)} (${by})` }; }
      const ps = await people(db), top = id === 'hq_ch' || p.prank === 'R5', full = leadsOf(ps, a).length >= MAX, ids = [x]; let extra = '';
      if (top) { const old = ps.find(q => q.discord_id === a.boss); if (old && old.discord_id !== x) { ids.push(old.discord_id); await setP(db, old.discord_id, { rank: 'R4', lead: !full }); await rename(tok, old.discord_id, nickFor(a.tag, 'R4', old.name)); } await setA(db, a.tag, { boss: x }); }
      const lead = p.prank === 'R4' && !top && !full; if (p.prank === 'R4' && !top && full) extra = `\n${md(a.tag)} already has 4 R4s in leaders-chat. The R5 can swap someone with 🛡️ Manage my alliance`;
      await setP(db, x, { ok: true, tag: a.tag, rank: p.prank!, lead, ptag: null, prank: null, card: null });
      const s = await hqSync(tok, db, ids), okd = await rename(tok, x, nickFor(a.tag, p.prank!, p.name)); await hqPage(tok, db);
      await note(tok, h, `✅ ${by} let in ${md(p.name)} as ${RANK[p.prank!]} in ${md(a.tag)}${id === 'hq_ch' ? ', in charge' : ''}`);
      return { text: `✅ ${md(p.name)} is ${RANK[p.prank!]} in ${md(a.tag)}${id === 'hq_ch' ? ' and in charge' : ''} (${by})${extra}${s.changed.some((c: J) => c.fail) ? '\nA role didn’t go through, I’ll try again in a few minutes' : ''}${okd ? '' : '\nI’m not allowed to rename them'}` };
    }, true);
  }

  // ----- representatives page -----
  const boss = async (tag: string) => { const a = (await allies(db)).find(q => q.tag === tag); return a && (mod || a.boss === uid) ? a : null; };
  const view = (a: Ally, ps: Person[], head = '') => { const b = ps.find(p => p.discord_id === a.boss), r = leadsOf(ps, a), user = (custom_id: string, placeholder: string) => ({ type: 1, components: [{ type: 5, custom_id: `${custom_id}:${a.tag}`, placeholder, min_values: 1, max_values: 1 }] });
    return { text: `${head ? head + '\n\n' : ''}🛡️ **${md(a.tag)}**${a.kvk ? ' ⚔️' : ''}\n${b ? (b.rank === 'R5' ? '👑 R5 ' : '⭐ R4 in charge: ') + md(b.name) : 'No R5 here yet'}\n\n**R4s (${r.length} of ${MAX})**\n${r.map(p => '• ' + md(p.name)).join('\n') || 'None picked yet'}\n\n-# Pick someone below, you can type their name to find them`,
      rows: [user('hq_add', r.length >= MAX ? '🔁 Swap in an R4' : '➕ Add an R4'), ...(r.length ? [{ type: 1, components: [{ type: 3, custom_id: `hq_rm:${a.tag}`, placeholder: '➖ Take someone out', options: r.map(p => ({ label: p.name, value: p.discord_id })) }] }] : []), user('hq_give', '👑 Hand over your place as leader'),
        { type: 1, components: [{ type: 2, style: a.kvk ? 4 : 1, custom_id: `hq_kt:${a.tag}`, label: a.kvk ? 'Leave KvK' : 'We’re in for KvK', emoji: { name: '⚔️' } }] }] }; };
  if (id === 'hq_mg' || id === 'hq_kvk') {
    const a = (await allies(db)).find(q => q.boss === uid && !q.blocked);
    if (!a && mod) return reply('Mods can manage any alliance. Which one?', [{ type: 1, components: [{ type: 2, style: 3, custom_id: 'hq_sq', label: findLabel('en'), emoji: { name: '🔎' } }] }, ...allyMenus(await allies(db), n => `hq_see:${n}`)]);
    if (!a) return reply('Only the R5 can do this, or the R4 in charge if there’s no R5 here');
    const w = view(a, await people(db)); return reply(w.text, w.rows);
  }
  if (id === 'hq_sq') return findBox('en', 'hq_sm');
  if (id === 'hq_sm') { if (!mod) return reply('Only a mod can do this'); const q = typedIn(i), hits = findAlly(await allies(db), q); return swap(hits.length ? 'Which one?' : `🔎 Nothing found for ${md(q)}`, findRows('en', hits, t => `hq_see:=${t}`, 'hq_sq', '').map(w => ({ ...w, components: w.components.filter((c: J) => c.custom_id) }))); }
  if (id === 'hq_see') { const a = await boss(x.startsWith('=') ? x.slice(1) : v[0] || ''); if (!a) return swap('Only a mod can do this'); const w = view(a, await people(db)); return swap(w.text, w.rows); }
  if (['hq_add', 'hq_rep', 'hq_rm', 'hq_give', 'hq_kt'].includes(id)) {
    const a = await boss(x); if (!a) return swap('Only the R5 can do this, or the R4 in charge if there’s no R5 here'); if (a.blocked) return swap(`${md(a.tag)} is on the blacklist, so this is off`);
    const by = md(String(i.member.nick || i.member.user.username)), ps = await people(db), at = (q: string) => ps.find(p => p.discord_id === q), cur = leadsOf(ps, a);
    const back = (head: string, ids: string[], log: string) => finish(async () => { await hqSync(tok, db, ids); await hqPage(tok, db); await note(tok, h, log); const w = view((await boss(x)) || a, await people(db), head); return (await boss(x)) ? w : { text: head }; }, true);
    if (id === 'hq_kt') { await setA(db, a.tag, { kvk: !a.kvk }); return back(a.kvk ? `${md(a.tag)} is out of KvK, so kvk-plan and kvk-discussions close for you` : `⚔️ ${md(a.tag)} is in for KvK! kvk-plan opens for your alliance over the next few minutes`, [...cur.map(p => p.discord_id), ...(a.boss ? [a.boss] : [])], `⚔️ ${by}: ${md(a.tag)} is ${a.kvk ? 'out of' : 'in for'} KvK`); }
    const who = at(id === 'hq_rep' ? y : v[0] || ''), there = who && who.ok && who.tag === a.tag;
    if (!there) { const w = view(a, ps, `They’re not in ${md(a.tag)} on this server yet. They need to pick ${md(a.tag)} in start-here first`); return swap(w.text, w.rows); }
    if (id === 'hq_rm') { await setP(db, who.discord_id, { lead: false }); return back(`${md(who.name)} is out of leaders-chat`, [who.discord_id], `➖ ${by} took ${md(who.name)} out for ${md(a.tag)}`); }
    if (who.discord_id === a.boss) { const w = view(a, ps, `${md(who.name)} already leads ${md(a.tag)}`); return swap(w.text, w.rows); }
    if (id === 'hq_give') { const old = at(a.boss || ''), full = cur.filter(p => p.discord_id !== who.discord_id).length >= MAX, top = old && old.rank === 'R5' ? 'R5' : who.rank === 'M' ? 'R4' : who.rank;
      await setP(db, who.discord_id, { rank: top, lead: false }); if (old) { await setP(db, old.discord_id, { rank: 'R4', lead: !full }); } await setA(db, a.tag, { boss: who.discord_id });
      later((async () => { await rename(tok, who.discord_id, nickFor(a.tag, top, who.name)); if (old) await rename(tok, old.discord_id, nickFor(a.tag, 'R4', old.name)); })());
      return back(`${md(who.name)} leads ${md(a.tag)} now`, [who.discord_id, ...(old ? [old.discord_id] : [])], `👑 ${by} handed ${md(a.tag)} to ${md(who.name)}`); }
    if (id === 'hq_add') {
      if (who.lead) { const w = view(a, ps, `${md(who.name)} is already in`); return swap(w.text, w.rows); }
      if (cur.length >= MAX) return swap(`${md(a.tag)} already has 4 R4s. Who does ${md(who.name)} replace?`, [{ type: 1, components: [{ type: 3, custom_id: `hq_rep:${a.tag}:${who.discord_id}`, options: cur.map(p => ({ label: p.name, value: p.discord_id })) }] }]);
      await setP(db, who.discord_id, { lead: true, rank: 'R4' }); later(rename(tok, who.discord_id, nickFor(a.tag, 'R4', who.name)));
      return back(`${md(who.name)} is in`, [who.discord_id], `➕ ${by} added ${md(who.name)} for ${md(a.tag)}`);
    }
    const out = cur.find(p => p.discord_id === v[0]); if (cur.length >= MAX && !out) { const w = view(a, ps, 'That place has changed, try again'); return swap(w.text, w.rows); }
    if (out) await setP(db, out.discord_id, { lead: false }); await setP(db, who.discord_id, { lead: true, rank: 'R4' }); later(rename(tok, who.discord_id, nickFor(a.tag, 'R4', who.name)));
    return back(`${md(who.name)} is in${out ? ` for ${md(out.name)}` : ''}`, [who.discord_id, ...(out ? [out.discord_id] : [])], `🔁 ${by} swapped ${out ? md(out.name) + ' for ' : 'in '}${md(who.name)} in ${md(a.tag)}`);
  }
  return reply('Sorry, I don’t know that one');
}

// ---------- upkeep (called with the secret only) ----------
export async function hqOp(b: J, tok: string, db: J): Promise<J> {
  const h = await loadHq(db);
  if (b.a === 'hqstate') return { hq: h, allies: await allies(db), people: (await people(db)).length };
  if (b.a === 'hqset') { const n = { ...h, ...b.set }; await saveHq(db, n); return { hq: n }; }
  if (b.a === 'hqsync') return h.on || b.dry ? await hqSync(tok, db, b.ids, !!b.dry) : { off: true };
  if (b.a === 'hqpage') return await hqPage(tok, db);
  if (b.a === 'hqlock') return await lockOp(b, tok, db); // {ids} closes everything but start-here for them · {dm} asks them to confirm · {undo, ids} · a dry run without go
  if (b.a === 'hqcards') { // requests that were answered but still show their buttons (Blue, 30 Dec: the button goes away once someone accepts): the card says how it ended instead. b.of = { card: person } writes a card again after something changed
    const r = await call(tok, 'GET', `/channels/${h.req}/messages?limit=100`); if (!r.ok) throw new Error('requests: ' + r.status); const ps = await people(db), out: J[] = [];
    for (const m of r.j as J[]) { const c = (m.components || []).flatMap((q: J) => q.components || []).find((q: J) => String(q.custom_id).startsWith('hq_ok:')), of = (b.of || {})[m.id] || (c && c.custom_id.slice(6)); if (!of) continue; const p = ps.find(q => q.discord_id === of); if (p && p.ptag && p.card === m.id) continue;
      const text = p && p.ok ? inNow(p) : 'This one is already answered', q = b.go ? await call(tok, 'PATCH', `/channels/${h.req}/messages/${m.id}`, { content: text, components: [], allowed_mentions: none }) : null; out.push([m.id, text, q && q.status]); }
    return { out }; }
  if (b.a === 'hqput') { // puts people in by hand after Blue's yes, the same way a mod's yes does. b.list = [[discord_id, tag, 'M' | 'R4' | 'R5', name]]. An R5 takes over their alliance. A dry run without go
    const out: J[] = [], ids: string[] = [], names: [string, string][] = [];
    for (const [id, tag, rank, name] of b.list as string[][]) { const al = await allies(db), a = al.find(q => q.tag === tag), m = await call(tok, 'GET', `/guilds/${GID}/members/${id}`), ps = await people(db), was = ps.find(p => p.discord_id === id);
      if (!a || a.blocked || !m.ok || !RANK[rank]) { out.push([id, name, 'left alone']); continue; }
      const old = rank === 'R5' && a.boss !== id ? ps.find(p => p.discord_id === a.boss) : undefined, nick = nickFor(tag, rank, name); out.push([m.j.nick || m.j.user.global_name || m.j.user.username, nick, old ? `takes over from ${old.name}` : '']); if (!b.go) continue;
      if (was && was.card && h.req) await call(tok, 'DELETE', `/channels/${h.req}/messages/${was.card}`);
      if (old) { await setP(db, old.discord_id, { rank: 'R4', lead: leadsOf(ps, a).filter(p => p.discord_id !== id).length < MAX }); ids.push(old.discord_id); names.push([old.discord_id, nickFor(tag, 'R4', old.name)]); }
      for (const q of al) if (q.boss === id && (q.tag !== tag || rank === 'M')) await setA(db, q.tag, { boss: null });
      if (rank === 'R5') await setA(db, tag, { boss: id });
      must(await db.from('hq_people').upsert({ gid: GID, discord_id: id, tag, rank, name, ok: true, lead: rank === 'R4' && !!was && was.ok && was.tag === tag && was.lead, ptag: null, prank: null, card: null, at: new Date().toISOString() }), 'person'); ids.push(id); names.push([id, nick]); }
    if (!b.go) return { would: out };
    const sync = await hqSync(tok, db, ids), bad: string[] = []; for (const [id, n] of new Map(names)) if (!(await rename(tok, id, n))) bad.push(n); await hqPage(tok, db); return { done: out, sync, notRenamed: bad };
  }
  if (b.a === 'hqunr') { // takes the old R5/R4 role off one person who is down as a member. The sync never does that by itself, because mods give that role by hand too
    const p = (await people(db)).find(q => q.discord_id === String(b.id)), ro = '1553483948309614773'; if (!p || !p.ok || p.rank !== 'M') return { left: 'not down as a member' };
    const m = await call(tok, 'GET', `/guilds/${GID}/members/${p.discord_id}`); if (!m.ok) return { err: m.status }; if (!(m.j.roles || []).map(String).includes(ro)) return { left: 'doesn’t have it' }; if (!b.go) return { would: p.name };
    const r = await call(tok, 'DELETE', `/guilds/${GID}/members/${p.discord_id}/roles/${ro}`, undefined, 'start-here'); if (r.ok) await langOp({ a: 'sync', uid: p.discord_id }, tok, db); return { ok: r.ok, status: r.status }; }
  if (b.a === 'hqaudit') { // reads only: who changed the rights of a channel, from Discord's own audit log (13 = rule added, 14 = changed, 15 = taken away, 11 = the channel itself). b.who = a person instead: their name and roles
    const out: J[] = []; let who: Record<string, string> = {};
    if (b.gone) { const r = await call(tok, 'GET', `/guilds/${GID}/audit-logs?limit=100&action_type=72`); if (!r.ok) throw new Error('audit log: ' + r.status); who = Object.fromEntries((r.j.users as J[]).map(u => [u.id, u.username + (u.bot ? ' (bot)' : '')])); // b.gone: who deleted messages of others, there or (without b.ch) anywhere
      return { gone: (r.j.audit_log_entries as J[]).filter(e => !b.ch || (e.options || {}).channel_id === b.ch).map(e => [new Date(Number((big(e.id) >> 22n) + 1420070400000n)).toISOString(), who[e.user_id] || e.user_id, 'of ' + (who[e.target_id] || e.target_id), e.options && e.options.count, e.options && e.options.channel_id]) }; }
    for (const t of b.who ? [24, 25] : [13, 14, 15, 11]) { const r = await call(tok, 'GET', `/guilds/${GID}/audit-logs?limit=100&action_type=${t}`); if (!r.ok) throw new Error('audit log: ' + r.status);
      who = { ...who, ...Object.fromEntries((r.j.users as J[]).map(u => [u.id, u.username])) };
      for (const e of r.j.audit_log_entries as J[]) if (e.target_id === String(b.who || b.ch)) out.push([Number((big(e.id) >> 22n) + 1420070400000n), t, who[e.user_id] || e.user_id, e.options ? e.options.role_name || e.options.id : '', (e.changes || []).map((c: J) => { const t = (v: J) => Array.isArray(v) ? v.map(q => q.name).join(', ') : v ?? ''; return `${c.key}: ${t(c.old_value)} → ${t(c.new_value)}`; })]); }
    return { audit: out.sort((x, y) => x[0] - y[0]).map(x => [new Date(x[0]).toISOString(), ...x.slice(1)]) }; }
  if (b.a === 'hqclose') { // takes rules off one channel: b.ids = the roles or people whose own line there goes. What it was is in the answer. A dry run without go
    const c = await call(tok, 'GET', `/channels/${b.ch}`); if (!c.ok || String(c.j.guild_id) !== GID) return { err: c.status }; const out: J[] = [];
    for (const id of b.ids as string[]) { const o = (c.j.permission_overwrites as J[]).find(q => q.id === id); if (!o) { out.push([id, 'no rule there']); continue; } if (id === GID) { out.push([id, 'left alone']); continue; }
      out.push([o, b.go ? (await call(tok, 'DELETE', `/channels/${b.ch}/permissions/${id}`, undefined, String(b.why || 'start-here'))).status : 'would go']); }
    return { out }; }
  if (b.a === 'hqpolls') { // reads only: who voted in the last polls of a channel, and which of them aren't their alliance's one voice (R5, or the R4 in charge)
    const r = await call(tok, 'GET', `/channels/${b.ch}/messages?limit=${Number(b.n) || 20}`); if (!r.ok) return { err: r.status }; const ps = await people(db), al = await allies(db), out: J[] = [];
    for (const m of (r.j as J[]).filter(q => q.poll)) { const votes: J[] = []; for (const an of m.poll.answers as J[]) { const v = await call(tok, 'GET', `/channels/${b.ch}/polls/${m.id}/answers/${an.answer_id}?limit=100`); if (!v.ok) { votes.push([an.answer_id, v.status]); continue; }
        for (const u of v.j.users as J[]) { const p = ps.find(q => q.discord_id === u.id); votes.push([an.answer_id, u.username, p ? p.name : '', p ? p.tag : '', al.some(a => a.boss === u.id) ? 'voice' : 'extra']); } }
      out.push({ id: m.id, by: m.author.username, at: m.timestamp, q: m.poll.question.text, answers: m.poll.answers.map((q: J) => [q.answer_id, q.poll_media.text]), ends: m.poll.expiry, done: !!(m.poll.results || {}).is_finalized, votes }); }
    return { polls: out }; }
  if (b.a === 'hqleads') { // reads only: can every leader on our list open every leader chat in their own language (votes in English too), and does nobody else see one? (Blue, 30 Dec: "make sure everyone who needs access, has it", "all the relevant access chats")
    const s = await loadState(db), ps = (await people(db)).filter(p => p.ok), al = Object.fromEntries((await allies(db)).map(a => [a.tag, a])), pk = must<J[]>(await db.from('lang_pick').select('discord_id, lang').eq('gid', GID).limit(5000), 'languages') || [];
    const [r, ro, ch] = [await call(tok, 'GET', `/guilds/${GID}/members?limit=1000`), await call(tok, 'GET', `/guilds/${GID}/roles`), await call(tok, 'GET', `/guilds/${GID}/channels`)]; if (!r.ok || !ro.ok || !ch.ok) throw new Error(`leads: ${r.status}/${ro.status}/${ch.status}`);
    const perms: Record<string, bigint> = Object.fromEntries((ro.j as J[]).map(q => [q.id, big(q.permissions)])), ids = s.ids || {}, chans = ch.j as J[];
    // which group opens which chat, and what else someone needs there: old messages, and writing where they may write
    const RULE: [string, string, string, string][] = [['r5-chat', ids.r5, 'F', 'F'], ['votes', ids.vote, 'F', 'F'], ...(ids.vote2 ? [['main-polls', ids.vote2, 'F', 'F'] as [string, string, string, string]] : []), ['leaders-chat', ids.lead, 'L', 'L'], ['leaders-notices', ids.note, 'L', 'F'], ...(ids.prop ? [['proposals', ids.prop, 'R', 'F'] as [string, string, string, string]] : []), ...(ids.res ? [['poll-results', ids.res, 'R', ''] as [string, string, string, string]] : []), ['kvk-discussions', ids.kvk, 'M', ''], ...(ids.apex && (s.opens || {})[ids.apex] ? [['apex-mediation', ids.apex, 'F', 'F'] as [string, string, string, string]] : []), ['access-requests', String(h.req || ''), 'L', ''], ['weekly-wrap-up', '1587392134942564404', 'L', '']];
    const miss: string[] = [], extra: string[] = [], out: string[] = [], n = { F: 0, L: 0, admins: 0, away: [] as string[] };
    const may = (m: J, id: string): bigint => { const c = chans.find(x => x.id === id); if (!c) return 0n; const e = effective((m.roles || []).map(String), c.permission_overwrites || [], perms), o = (c.permission_overwrites || []).find((y: J) => y.type === 1 && y.id === m.user.id); return e !== ~0n && o ? (e & ~big(o.deny)) | big(o.allow) : e; };
    for (const p of ps) if (want(p, al[p.tag]).match(/[FLM]/) && !(r.j as J[]).some(m => m.user.id === p.discord_id)) n.away.push(p.name);
    for (const m of r.j as J[]) { if (m.user.bot) continue; const p = ps.find(q => q.discord_id === m.user.id), a = p && al[p.tag], w = p ? want(p, a) : '', who = p ? `${p.tag} ${p.rank} ${p.name}` : String(m.nick || m.user.global_name || m.user.username), lang = (pk.find(q => q.discord_id === m.user.id) || {}).lang || 'en';
      if ((m.roles as string[]).some(q => (perms[q] || 0n) & 8n)) { n.admins++; continue; }
      if (w.includes('F')) n.F++; if (w.includes('L')) n.L++;
      for (const [name, id, see, talk] of RULE) for (const [l, x] of [['en', id], ...(lang !== 'en' && ((s.chans || {})[lang] || {})[id] ? [[lang, s.chans![lang][id]]] : [])] as [string, string][]) { const v = may(m, x), sees = !!(v & BIT.VIEW);
        if (l === 'en' && ![ids.vote, ids.vote2].includes(id) && lang !== 'en' && ((s.chans || {})[lang] || {})[id]) { if (sees) extra.push(`${who}: sees en ${name} as well`); continue; } // only their own language's one (Blue, 30 Dec: "hide the english ones, as long as they can see their versions"). Votes stays in English too, the polls are there
        if (w.includes(see)) { if (!sees) miss.push(`${who}: no ${l} ${name}`); else if (!(v & BIT.HIST)) miss.push(`${who}: no old messages in ${l} ${name}`); else if (talk && w.includes(talk) && !(v & (l !== 'en' && THREAD_ONLY.some(k => ids[k] === id) ? 1n << 38n : BIT.SEND))) miss.push(`${who}: can’t write in ${l} ${name}`); }
        else if (sees) extra.push(`${who}: sees ${l} ${name}`); }
      if (/[FLM]/.test(w)) out.push(`${who} | ${lang} | ${w.includes('F') ? 'votes' : ''}`); }
    return { n, miss, extra, out, noVoice: Object.values(al).filter(a => !a.boss && !a.blocked && ps.some(p => p.tag === a.tag && p.lead)).map(a => a.tag) }; }
  if (b.a === 'hqnames') { // reads only: every person on the server as [id, nick, shown name, username, tag, rank, name on our list, let in, admin], and whether the name shows what our list says
    const ps = await people(db), r = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000`), ro = await call(tok, 'GET', `/guilds/${GID}/roles`); if (!r.ok || !ro.ok) throw new Error(`members: ${r.status}/${ro.status}`);
    const adm = new Set((ro.j as J[]).filter(q => big(q.permissions) & 8n).map(q => q.id)), list = (r.j as J[]).filter(m => !m.user.bot).map(m => { const p = ps.find(q => q.discord_id === m.user.id), nick = m.nick || m.user.global_name || m.user.username, read = parseNick(nick);
      return { id: m.user.id, nick, shown: m.user.global_name || '', user: m.user.username, tag: p ? p.tag : null, rank: p ? p.rank : null, name: p ? p.name : null, ok: !!(p && p.ok), admin: (m.roles as string[]).some(q => adm.has(q)), roles: (m.roles as string[]).filter(q => ['1553485742695776256', '1553483948309614773', h.lock && h.lock.role].includes(q)).length, fits: !!(p && read && tagKey(read.tag) === tagKey(p.tag) && read.rank === p.rank) }; });
    return { total: list.length, odd: list.filter(x => !x.fits || !x.ok || !x.tag) }; }
  if (b.a === 'hqnick') { // everyone who is let in gets the same name format (Blue, 30 Dec: "Change everyone's nicknames to match the format"): [DEN - R4] Name, or [DEN] Name for members, from our list. b.skip = ids left alone, b.fix = { id: name } where our list has the name wrong. The old names are kept in app_kv 'hq376_nicks'. A dry run without go
    const ps = await people(db), r = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000`); if (!r.ok) throw new Error('members: ' + r.status); const out: J[] = [], t0 = Date.now(); let more = false;
    const d = must<J>(await db.from('app_kv').select('v').eq('k', 'hq376_nicks').maybeSingle(), 'nicks'), old: Record<string, string> = (d && d.v) || {}, todo: [string, string, string][] = [];
    for (const p of ps) { const m = (r.j as J[]).find(q => q.user.id === p.discord_id); if (!m || !p.ok || !p.tag || (b.skip || []).includes(p.discord_id)) continue; const name = (b.fix || {})[p.discord_id] || p.name;
      const nick = nickFor(p.tag, p.rank, name), was = m.nick || m.user.global_name || m.user.username; if (was === nick) continue; todo.push([p.discord_id, was, nick]); if (b.go && name !== p.name) await setP(db, p.discord_id, { name }); }
    if (!b.go) return { would: todo };
    must(await db.from('app_kv').upsert({ k: 'hq376_nicks', v: { ...Object.fromEntries(todo.map(x => [x[0], x[1]])), ...old }, updated_at: new Date().toISOString() }), 'nicks not saved');
    for (const [id, was, nick] of todo) { if (Date.now() - t0 > 80e3) { more = true; break; } out.push([was, nick, await rename(tok, id, nick)]); }
    return { done: out.filter(x => x[2]).length, failed: out.filter(x => !x[2]), more }; }
  if (b.a === 'hqwait') { // reads only: everyone who isn't let in yet, and which player on the tracker they look like (Blue, 29 Dec: "go through who still needs access and see if it matches up with any players and accept if all good"). hqput lets them in
    const ps = await people(db), al = await allies(db), r = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000`); if (!r.ok) throw new Error('members: ' + r.status); const out: J[] = [];
    for (const m of r.j as J[]) { const p = ps.find(q => q.discord_id === m.user.id); if (m.user.bot || (p && p.ok && !p.ptag)) continue; const roles = (m.roles || []).map(String), nick = String(m.nick || m.user.global_name || m.user.username), read = parseNick(nick);
      const said = p && p.ptag ? { tag: p.ptag, rank: p.prank, name: p.name } : null, tries = [...new Set([said ? said.name : '', read ? read.name : '', nick, m.user.global_name || '', m.user.username].map(tagKey).filter(k => k.length >= 3))];
      const hits = tries.length ? must<J[]>(await db.from('rep_city').select('uid, name, tag, k, seen').eq('gid', GID).in('k', tries).limit(20), 'players') : [], first = tries.find(k => hits.some(h => h.k === k)), who = hits.filter(h => h.k === first), tag = said ? said.tag : read && read.tag;
      const taken = first ? ps.filter(q => q.ok && q.discord_id !== m.user.id && tagKey(q.name) === first).map(q => `${q.name} [${q.tag}]`) : [], same = who.filter(h => tag && tagKey(h.tag) === tagKey(tag)), one = same.length === 1 ? same[0] : !tag && who.length === 1 ? who[0] : null, a = one && al.find(q => tagKey(q.tag) === tagKey(one.tag));
      out.push({ id: m.user.id, nick, user: m.user.username, since: String(m.joined_at).slice(0, 10), player: roles.includes('1553485742695776256'), said, read, hits: who.map(h => [h.name, h.tag, String(h.seen).slice(0, 10)]), taken, match: !!(one && a && !a.blocked && !taken.length) }); }
    return { waiting: out }; }
  if (b.a === 'hqlockon') return { lock: await setLock(db, k => { k.on = !b.off; k.since = b.off ? k.since : Date.now(); }) }; // from now on new people start with only start-here
  if (b.a === 'hqface') { // the bot's own picture on Server 376 only (its account picture, used everywhere else, stays). off = back to the account picture. main = the account's own picture instead (private messages, DEN, PRSM): the mascot without 376
    let avatar: string | null = null;
    if (!b.off) { const f = await fetch(new URL(b.main ? './img/helper.png' : './img/376-helper.png', import.meta.url)); if (!f.ok) throw new Error('picture: ' + f.status); const x = new Uint8Array(await f.arrayBuffer()); let t = ''; for (let n = 0; n < x.length; n += 8192) t += String.fromCharCode(...x.subarray(n, n + 8192)); avatar = 'data:image/png;base64,' + btoa(t); }
    if (!b.go) return { would: avatar ? avatar.length : 'off', here: (await call(tok, 'GET', `/guilds/${GID}/members/${(await call(tok, 'GET', '/users/@me')).j.id}`)).j?.avatar };
    if (b.main) { const q = await call(tok, 'PATCH', '/users/@me', { avatar }); return { status: q.status, account: q.ok ? q.j.avatar : q.j, name: q.ok ? q.j.username : null }; }
    const q = await call(tok, 'PATCH', `/guilds/${GID}/members/@me`, { avatar }); return { status: q.status, avatar: q.ok ? q.j.avatar : q.j, account: q.ok ? q.j.user && q.j.user.avatar : null }; }
  if (b.a === 'hqnote') { // a line for the mods in mods-log, pings nobody. b.id changes one of our own posts there instead
    const m = { content: String(b.text || '').slice(0, 2000), allowed_mentions: none, flags: 4 }, r = b.id ? await call(tok, 'PATCH', `/channels/${h.log}/messages/${b.id}`, m) : await call(tok, 'POST', `/channels/${h.log}/messages`, m); return { ok: r.ok, id: r.j && r.j.id, err: r.ok ? undefined : r.j }; }
  if (b.a === 'hqsay') { // one message from the bot that Blue asked for: { ch, text, reply?: a message it answers, id?: one of our own to change, go }. Only the person it answers is pinged
    const to = b.reply ? await call(tok, 'GET', `/channels/${b.ch}/messages/${b.reply}`) : null; if (to && !to.ok) return { err: to.status }; if (!b.go) return { to: to && [to.j.author.username, String(to.j.content).slice(0, 80)], text: String(b.text) };
    const m = { content: String(b.text).slice(0, 2000), flags: 4, allowed_mentions: { parse: [], replied_user: !!b.reply && !b.id }, ...(b.reply && !b.id ? { message_reference: { message_id: String(b.reply) } } : {}) }, r = await call(tok, b.id ? 'PATCH' : 'POST', `/channels/${b.ch}/messages${b.id ? '/' + b.id : ''}`, m); return { ok: r.ok, id: r.j && r.j.id, err: r.ok ? undefined : r.j }; }
  if (b.a === 'hqtitle') { // a new title for one thread: { ch, name, go }. A dry run without go
    const c = await call(tok, 'GET', `/channels/${b.ch}`); if (!c.ok || String(c.j.guild_id) !== GID || ![10, 11, 12].includes(c.j.type)) return { err: c.status, type: c.j && c.j.type }; const name = String(b.name).slice(0, 100); if (!b.go || c.j.name === name) return { was: c.j.name, name };
    const r = await call(tok, 'PATCH', `/channels/${b.ch}`, { name }, 'Title'); return { ok: r.ok, was: c.j.name, name: r.j && r.j.name, err: r.ok ? undefined : r.j }; }
  if (b.a === 'hqgone') { // takes bot posts out of one chat after Blue's yes: { ch, ids, go }. Never a person's own message. A dry run without go; the texts are in the answer
    const out: J[] = []; for (const id of (b.ids as string[]).slice(0, 20)) { const m = await call(tok, 'GET', `/channels/${b.ch}/messages/${id}`); if (!m.ok) { out.push([id, m.status]); continue; } if (!m.j.author.bot) { out.push([id, 'a person wrote this, left alone']); continue; }
      out.push([id, m.j.author.username, m.j.content, b.go ? (await call(tok, 'DELETE', `/channels/${b.ch}/messages/${id}`, undefined, String(b.why || 'Out of date'))).status : 'would go']); }
    return { out }; }
  if (b.a === 'hqdm') { // a personal message to the people Blue named: { key, list: [{ id, text, btn?: [[label, url]] }], go }. Once per person and key, noted before it's sent, slowly. { edit: true } changes what was sent. A dry run without go
    const k = 'dm376:' + String(b.key), d = must<J>(await db.from('app_kv').select('v').eq('k', k).maybeSingle(), 'dm'), v: Record<string, J> = (d && d.v) || {}, t0 = Date.now(), out: J[] = [];
    const save = async () => must(await db.from('app_kv').upsert({ k, v, updated_at: new Date().toISOString() }), 'dm not saved');
    for (const x of b.list as J[]) { const id = String(x.id), w = v[id], text = String(x.text); if (!/^\d{5,25}$/.test(id) || !text || text.length > 2000) { out.push([id, 'bad text or id', text.length]); continue; }
      if (b.edit ? !(w && w.mid) : w) { out.push([id, b.edit ? 'never got one' : 'already: ' + w.res]); continue; }
      const m = await call(tok, 'GET', `/guilds/${GID}/members/${id}`); if (!m.ok || m.j.user.bot) { out.push([id, 'not here', m.status]); continue; } const name = m.j.nick || m.j.user.global_name || m.j.user.username;
      if (!b.go) { out.push([id, name, text.length, 'would send']); continue; } if (Date.now() - t0 > 80e3) { out.push([id, 'next run']); continue; }
      const body = { content: text, flags: 4, allowed_mentions: none, components: x.btn ? [{ type: 1, components: (x.btn as string[][]).map(([label, url]) => ({ type: 2, style: 5, label, url })) }] : [] };
      if (b.edit) { const r = await call(tok, 'PATCH', `/channels/${w.ch}/messages/${w.mid}`, body); out.push([id, name, r.ok ? 'changed' : r.status]); await new Promise(z => setTimeout(z, 800)); continue; }
      v[id] = { res: '?', at: new Date().toISOString() }; await save(); const c = await call(tok, 'POST', '/users/@me/channels', { recipient_id: id }), r = c.ok ? await call(tok, 'POST', `/channels/${c.j.id}/messages`, body) : c;
      v[id] = { ...v[id], name, res: r.ok ? 'sent' : `no (${(r.j && r.j.code) || r.status})`, ...(r.ok ? { ch: c.j.id, mid: r.j.id } : {}) }; await save(); out.push([id, name, v[id].res]); await new Promise(z => setTimeout(z, 2500)); }
    return { out }; }
  if (b.a === 'hqseed') { // the people already here, read from their names. b.allies = [[tag, rank, blocked?]], b.boss = { tag: discord_id }, b.said = { discord_id: messages }, b.fix = { discord_id: [tag, rank, name] } for names that can't be read. Says what it would do unless b.save
    const list: Ally[] = (b.allies as J[]).map(([tag, rank, blocked]) => ({ gid: GID, tag, rank, boss: (b.boss || {})[tag] || null, kvk: false, blocked: !!blocked })), P = '1553485742695776256', R = '1553483948309614773';
    const r = await call(tok, 'GET', `/guilds/${GID}/members?limit=1000`); if (!r.ok) throw new Error('members: ' + r.status);
    const ps: Person[] = [], skip: string[] = [], odd: string[] = [];
    for (const m of r.j as J[]) { if (m.user.bot) continue; const nick = m.nick || m.user.global_name || m.user.username, f = (b.fix || {})[m.user.id], x = f ? { tag: f[0], rank: f[1], name: f[2] } : parseNick(nick), a = x && list.find(q => tagKey(q.tag) === tagKey(x.tag)), roles = (m.roles || []).map(String);
      if (!roles.includes(P) && !roles.includes(R)) continue; // not let in yet: they start on the home page
      if (!a) { skip.push(nick); continue; }
      const top = roles.includes(R), rank = !top ? 'M' : a.boss === m.user.id && x!.rank === 'R5' ? 'R5' : 'R4'; if (x!.rank !== 'M' && !top) odd.push(nick + ' (no leader role)');
      ps.push({ gid: GID, discord_id: m.user.id, tag: a.tag, rank, name: x!.name || m.user.global_name || m.user.username, ok: true, lead: false, ptag: null, prank: null, card: null }); }
    if (b.pick4) for (const a of list) ps.filter(p => p.tag === a.tag && p.rank !== 'M' && p.discord_id !== a.boss).sort((x, y) => ((b.said || {})[y.discord_id] || 0) - ((b.said || {})[x.discord_id] || 0)).slice(0, MAX).forEach(p => { p.lead = true; });
    if (b.save) { must(await db.from('hq_ally').upsert(list), 'alliances'); must(await db.from('hq_people').upsert(ps.map(p => ({ ...p, at: new Date().toISOString() }))), 'people'); }
    return { saved: !!b.save, people: ps.length, leaders: ps.filter(p => p.rank !== 'M').length, noAlliance: skip, odd, noBoss: list.filter(a => !a.boss && ps.some(p => p.tag === a.tag)).map(a => a.tag) };
  }
  throw new Error('unknown op');
}
