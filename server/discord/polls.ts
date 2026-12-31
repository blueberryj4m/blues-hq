// Server 376: everyone can follow what is being voted on, without a vote of their own (Blue, 31 Dec: "can everyone have read only access to the polls channels", and yes to a live results chat).
// Discord lets everyone who can open a poll vote in it. So the real polls stay with the leaders, and poll-results gets one post per poll of main-polls in every language, kept up to date every minute (cron res376-tick).
// Question and answers in the other languages come from BabelBot's copy of the typed-out poll (typePoll in lang.ts), or from op restr. Until then they are in English. Never pings.
// deno-lint-ignore-file no-explicit-any
import { call, loadState } from './lang.ts';
type J = any;
type Tr = { q: string; a: string[] };
type One = { ch: string; q: string; a: [number, string][]; ends: number; done?: boolean; posts: Record<string, string>; hash: Record<string, string>; tr: Record<string, Tr> };
type St = { busy?: number; list: Record<string, One> };

// ends · closed · votes so far · votes in the end · nobody yet
const W: Record<string, string> = {
  en: 'Ends {t}|Closed {t}|Votes so far: {n}|Votes: {n}|No votes yet',
  ru: 'Закончится {t}|Завершено {t}|Голосов пока: {n}|Голосов: {n}|Пока нет голосов',
  de: 'Endet {t}|Beendet {t}|Stimmen bisher: {n}|Stimmen: {n}|Noch keine Stimmen',
  fr: 'Se termine {t}|Terminé {t}|Votes pour l’instant : {n}|Votes : {n}|Aucun vote pour l’instant',
  es: 'Termina {t}|Terminada {t}|Votos hasta ahora: {n}|Votos: {n}|Todavía no hay votos',
  ja: '終了：{t}|終了しました：{t}|現在の票数：{n}|票数：{n}|まだ投票はありません',
  uk: 'Закінчиться {t}|Завершено {t}|Голосів поки: {n}|Голосів: {n}|Поки немає голосів',
  pt: 'Termina {t}|Terminada {t}|Votos até agora: {n}|Votos: {n}|Ainda não há votos',
  it: 'Termina {t}|Terminata {t}|Voti finora: {n}|Voti: {n}|Ancora nessun voto',
  pl: 'Koniec {t}|Zakończone {t}|Głosów do tej pory: {n}|Głosów: {n}|Jeszcze nie ma głosów',
  tr: 'Bitiş: {t}|Bitti: {t}|Şimdiye kadar oy: {n}|Oy: {n}|Henüz oy yok',
  nl: 'Eindigt {t}|Gesloten {t}|Stemmen tot nu toe: {n}|Stemmen: {n}|Nog geen stemmen',
  sv: 'Slutar {t}|Avslutad {t}|Röster hittills: {n}|Röster: {n}|Inga röster än',
  el: 'Λήγει {t}|Έληξε {t}|Ψήφοι μέχρι τώρα: {n}|Ψήφοι: {n}|Καμία ψήφος ακόμα',
  vi: 'Kết thúc {t}|Đã đóng {t}|Số phiếu hiện tại: {n}|Số phiếu: {n}|Chưa có phiếu nào',
  zh: '结束时间：{t}|已结束：{t}|目前票数：{n}|票数：{n}|还没有人投票',
  ko: '종료: {t}|종료됨: {t}|현재 투표 수: {n}|투표 수: {n}|아직 투표가 없어요',
};
const w = (l: string, k: number, v = '') => (W[l] || W.en).split('|')[k].replace(/\{\w\}/, v);
const plain = (s: unknown) => String(s || '').replace(/[*_`~|]/g, '').replace(/\s+/g, ' ').trim();
const answer = (a: J) => { const q = a.poll_media || {}; return plain(`${q.emoji && !q.emoji.id && q.emoji.name ? q.emoji.name + ' ' : ''}${q.text || ''}`); };

export function card(p: One, l: string, n: number[], done: boolean): string {
  const t = p.tr[l], sum = n.reduce((x, y) => x + y, 0), bar = (c: number) => { const f = sum ? Math.round(c / sum * 10) : 0; return '▰'.repeat(f) + '▱'.repeat(10 - f); };
  return [`📊 **${t ? t.q : p.q}**`, ...p.a.map(([, a], i) => `${bar(n[i])} **${sum ? Math.round(n[i] / sum * 100) : 0}%** ${t ? t.a[i] : a} (${n[i]})`),
    `-# ${done ? '✅' : '🗳️'} ${sum ? w(l, done ? 3 : 2, String(sum)) : w(l, 4)} · ${w(l, done ? 1 : 0, `<t:${Math.floor(p.ends / 1000)}:${done ? 'f' : 'R'}>`)}`].join('\n').slice(0, 2000);
}
// BabelBot's copy of the typed-out poll: the first line is the question, then one line per answer
export function readCopy(text: string, answers: number): Tr | null {
  const x = text.split('\n').map(q => q.trim()).filter(Boolean), at = x.findIndex(q => q.includes('📊')); if (at < 0) return null;
  const a = x.slice(at + 1).filter(q => /^[•·\-*]/.test(q)).map(q => plain(q.replace(/^[•·\-*]\s*/, ''))), q = plain(x[at].replace('📊', '')); return q && a.length === answers && a.every(Boolean) ? { q, a } : null;
}

export async function resOp(b: J, tok: string, db: J): Promise<J> {
  const s = await loadState(db), en = (s.ids || {}).res, kv = await db.from('app_kv').select('v').eq('k', 'polls376').maybeSingle(); if (kv.error) throw new Error(kv.error.message);
  const st: St = (kv.data && kv.data.v) || { list: {} }, save = async () => { const { error } = await db.from('app_kv').upsert({ k: 'polls376', v: st, updated_at: new Date().toISOString() }); if (error) throw new Error('not saved: ' + error.message); };
  if (b.a === 'resstate') return st;
  if (b.a === 'restr') { const out: string[] = []; // our own words for a poll: b.tr = { poll id: { de: { q, a: [] } } }
    for (const [id, x] of Object.entries(b.tr || {}) as [string, Record<string, Tr>][]) for (const [l, t] of Object.entries(x)) { const p = st.list[id]; if (!p || !W[l] || !t.q || t.a.length !== p.a.length) { out.push(`${id} ${l}`); continue; } p.tr[l] = { q: plain(t.q), a: t.a.map(plain) }; }
    await save(); return { wrong: out }; }
  if (b.a !== 'restick') return { err: 'which op?' };
  if (!en || s.layout !== 2) return { off: true };
  const t0 = Date.now(); if (st.busy && t0 - st.busy < 80e3) return { busy: true };
  const langs = ['en', ...(s.langs || [])], room = (l: string, ch: string) => l === 'en' ? ch : ((s.chans || {})[l] || {})[ch], seen: Record<string, J> = {}, out = { fresh: 0, posted: 0, changed: 0, gone: 0, fail: [] as string[], left: false };
  // only main-polls (Blue, 31 Dec: "i want the poll results to be only for the main poll"). Posts about polls from another chat are taken away again
  const from = [(s.ids || {}).vote2].filter(Boolean) as string[], off = Object.entries(st.list).filter(([, p]) => !from.includes(p.ch)); let away = 0;
  if (off.length && b.go !== false) { for (const l of langs) { const to = room(l, en), mine = off.map(([, p]) => p.posts[l]).filter(Boolean); if (!to || !mine.length) continue;
      const r = await call(tok, mine.length > 1 ? 'POST' : 'DELETE', `/channels/${to}/messages/${mine.length > 1 ? 'bulk-delete' : mine[0]}`, mine.length > 1 ? { messages: mine } : undefined); if (!r.ok && r.status !== 404) { out.fail.push(`${l} away: ${r.status}`); continue; } for (const [, p] of off) if (p.posts[l]) { delete p.posts[l]; away++; } }
    for (const [id, p] of off) if (!Object.keys(p.posts).length) delete st.list[id]; await save(); if (away) return { away, fail: out.fail }; }
  for (const ch of from) { const r = await call(tok, 'GET', `/channels/${ch}/messages?limit=50`); if (!r.ok) { out.fail.push(`${ch}: ${r.status}`); continue; }
    for (const m of (r.j as J[]).filter(q => q.poll).reverse()) { seen[m.id] = m; const ends = Date.parse(m.poll.expiry || '') || 0; if (st.list[m.id] || !ends || ends < t0) continue; // only what is open now, or was when we first saw it
      out.fresh++; if (b.go !== false) st.list[m.id] = { ch, q: plain((m.poll.question || {}).text), a: (m.poll.answers as J[]).map(a => [a.answer_id, answer(a)]), ends, posts: {}, hash: {}, tr: {} }; } }
  const open = Object.entries(st.list).filter(([, p]) => !p.done && from.includes(p.ch)).sort(([x], [y]) => BigInt(x) < BigInt(y) ? -1 : 1);
  if (b.go === false) return { fresh: out.fresh, open: open.length }; if (!open.length) return out;
  st.busy = t0; await save();
  try { for (const [id, p] of open) {
    let m = seen[id]; if (!m) { const r = await call(tok, 'GET', `/channels/${p.ch}/messages/${id}`); if (r.ok) m = r.j; else { if (r.status === 404) { // the poll was deleted: our posts about it go too
      for (const l of Object.keys(p.posts)) await call(tok, 'DELETE', `/channels/${room(l, en)}/messages/${p.posts[l]}`); p.posts = {}; p.done = true; out.gone++; await save(); } else out.fail.push(`${id}: ${r.status}`); continue; } }
    const res = m.poll.results || {}, n = p.a.map(([k]) => Number(((res.answer_counts || []) as J[]).find(c => c.id === k)?.count || 0)), done = !!res.is_finalized || Date.now() > p.ends + 36e5;
    // our own languages: BabelBot needs a few seconds, so look for a while and no longer
    const age = t0 - Number((BigInt(id) >> 22n) + 1420070400000n);
    if (age < 15 * 60e3) for (const l of langs) if (l !== 'en' && !p.tr[l] && room(l, p.ch)) { const r = await call(tok, 'GET', `/channels/${room(l, p.ch)}/messages?after=${id}&limit=30`); if (!r.ok) continue;
      for (const x of (r.j as J[]).filter(q => q.webhook_id && String(q.content).includes('📊')).reverse()) { const t = readCopy(String(x.content), p.a.length); if (t) { p.tr[l] = t; break; } } }
    let all = true; for (const l of langs) { const to = room(l, en); if (!to) continue; const text = card(p, l, n, done); if (p.hash[l] === text) continue; if (Date.now() - t0 > 60e3) { all = false; out.left = true; break; }
      const r = await call(tok, p.posts[l] ? 'PATCH' : 'POST', `/channels/${to}/messages${p.posts[l] ? '/' + p.posts[l] : ''}`, { content: text, allowed_mentions: { parse: [] }, ...(p.posts[l] ? {} : { flags: 4096 }) });
      if (!r.ok) { if (r.status === 404 && p.posts[l]) delete p.posts[l]; all = false; out.fail.push(`${l}: ${r.status}`); continue; }
      if (p.posts[l]) out.changed++; else { p.posts[l] = String(r.j.id); out.posted++; } p.hash[l] = text; await save(); }
    if (done && all) p.done = true; if (out.left) break; }
  } finally { delete st.busy; await save(); }
  return out;
}
