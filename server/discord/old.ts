// Server 376: copies older messages into the language channels (Blue, 25 Dec 2026: "can u make it so every language channel
// has all the messages prev too", then "maybe only do the last 7 days"; guides in full: "recreate the guides in their language").
// Steps: 'oldread' saves the messages in lang_old, a page in Blue's own Chrome translates them (langJob), 'oldpost' posts them.
// Hand-written guide translations (lang_old_tr by = 'hand') are never overwritten by the automatic ones.
import { big, call, CHANS, FORUMS, GID, KEEP, LANGS, loadState } from './lang.ts';
// deno-lint-ignore no-explicit-any
type J = any;
const flake = (ms: number) => String((BigInt(Math.round(ms)) - 1420070400000n) << 22n);
export type Row = { mid: string; ch: string; th: string; thname: string; at: string; who: string; re: string; body: string; pics: string[]; skip: string[] };

// what a message says: text, forwarded text, poll; and its pictures
export function rowOf(m: J, ch: string, who: string, th = '', thname = ''): Row | null {
  if (![0, 19].includes(m.type) || m.webhook_id || (m.author && m.author.bot)) return null;
  const snaps = (m.message_snapshots || []).map((x: J) => x.message || {}), all = [m, ...snaps];
  const poll = m.poll ? ['📊 ' + ((m.poll.question || {}).text || ''), ...(m.poll.answers || []).map((a: J) => {
    const n = ((m.poll.results || {}).answer_counts || []).find((c: J) => c.id === a.answer_id); return `• ${(a.poll_media || {}).text || ''}${n && n.count ? ` (${n.count})` : ''}`; })].join('\n') : '';
  const body = [...all.map((x: J) => String(x.content || '').trim()), poll].filter(Boolean).join('\n');
  const pics = all.flatMap((x: J) => [...(x.attachments || []).map((a: J) => String(a.url)), ...(x.sticker_items || []).filter((k: J) => k.format_type !== 3).map((k: J) => `https://media.discordapp.net/stickers/${k.id}.${k.format_type === 4 ? 'gif' : 'png'}?size=160`)]);
  if (!body && !pics.length) return null;
  return { mid: String(m.id), ch, th, thname, at: m.timestamp, who, re: m.type === 19 && m.referenced_message && m.referenced_message.author ? String(m.referenced_message.author.id) : '', body, pics, skip: [] };
}
// cuts long text at a paragraph, else a line, else a space
export function cut(t: string, max: number): string[] {
  const out: string[] = [];
  while (t.length > max) { let n = t.lastIndexOf('\n\n', max); if (n < max / 3) n = t.lastIndexOf('\n', max); if (n < max / 3) n = t.lastIndexOf(' ', max); if (n < max / 3) n = max; out.push(t.slice(0, n).trimEnd()); t = t.slice(n).trimStart(); }
  if (t) out.push(t); return out;
}
// several messages per post, each with a small line saying who and when; pictures always close a post so they sit under their message
export function posts(rows: (Row & { tr: string })[], head: string, pic = 'pic'): { text: string; mids: string[] }[] {
  const out: { text: string; mids: string[] }[] = []; let cur = { text: head, mids: [] as string[] }, last: Row | null = null;
  const flush = () => { if (cur.text) out.push(cur); cur = { text: '', mids: [] }; last = null; };
  for (const r of rows) {
    const t = Math.floor(Date.parse(r.at) / 1000), same = last && last.who === r.who && !r.re && Date.parse(r.at) - Date.parse(last.at) < 6e5;
    const line = same && cur.text ? '' : `-# **${r.who}** · <t:${t}:f>${r.re ? ' ↪ ' + r.re : ''}\n`;
    const parts = cut(r.tr, 1850);
    if (cur.text && cur.text.length + line.length + (parts[0] || '').length + 2 > 1950) flush();
    const l2 = cur.text ? line : `-# **${r.who}** · <t:${t}:f>${r.re ? ' ↪ ' + r.re : ''}\n`;
    cur.text += (cur.text ? '\n' : '') + l2 + (parts[0] || ''); cur.mids.push(r.mid);
    for (const p of parts.slice(1)) { const keep = cur.mids; cur.mids = []; flush(); cur = { text: p, mids: keep }; }
    if (r.pics.length) {
      const links = r.pics.map((p, i) => `[${/\.(mov|mp4|webm)(\?|$)/i.test(p) ? 'video' : pic}${r.pics.length > 1 ? ' ' + (i + 1) : ''}](${p})`); let first = true; // a label with an emoji shows as raw text
      while (links.length) {
        const some: string[] = []; while (links.length && some.length < 4 && some.join(' ').length + links[0].length < 1800) some.push(links.shift()!);
        if (!some.length) { some.push(links.shift()!); }
        const add = some.join(' ');
        if (first && cur.text.length + add.length + 1 <= 1990) cur.text += '\n' + add; else { const keep = cur.mids; cur.mids = []; if (cur.text) flush(); cur = { text: add, mids: keep }; }
        first = false;
      }
      flush();
    } else last = r;
  }
  flush(); return out;
}
const PIC: Record<string, string> = { ru: 'картинка', de: 'Bild', fr: 'image', es: 'imagen', ja: '画像', uk: 'картинка', pt: 'imagem', it: 'immagine', pl: 'obrazek', tr: 'resim', nl: 'afbeelding', sv: 'bild', el: 'εικόνα', vi: 'hình', zh: '图片', ko: '사진' };
export const HEAD: Record<string, [string, string]> = {
  ru: ['📜 **Сообщения за последние 7 дней**\n-# Переведено автоматически, возможны ошибки', '📜 **Гайды и сообщения из английского канала**\n-# Обычные сообщения переведены автоматически, возможны ошибки'],
  de: ['📜 **Die Nachrichten der letzten 7 Tage**\n-# Automatisch übersetzt, Fehler sind möglich', '📜 **Guides und Nachrichten aus dem englischen Kanal**\n-# Normale Nachrichten sind automatisch übersetzt, Fehler sind möglich'],
  fr: ['📜 **Les messages des 7 derniers jours**\n-# Traduits automatiquement, il peut y avoir des erreurs', '📜 **Les guides et messages du salon anglais**\n-# Les messages normaux sont traduits automatiquement, il peut y avoir des erreurs'],
  es: ['📜 **Los mensajes de los últimos 7 días**\n-# Traducidos automáticamente, puede haber errores', '📜 **Guías y mensajes del canal en inglés**\n-# Los mensajes normales están traducidos automáticamente, puede haber errores'],
  ja: ['📜 **過去7日間のメッセージ**\n-# 自動翻訳のため、間違いがあるかもしれません', '📜 **英語チャンネルのガイドとメッセージ**\n-# 普通のメッセージは自動翻訳のため、間違いがあるかもしれません'],
  uk: ['📜 **Повідомлення за останні 7 днів**\n-# Перекладено автоматично, можливі помилки', '📜 **Гайди та повідомлення з англійського каналу**\n-# Звичайні повідомлення перекладено автоматично, можливі помилки'],
  pt: ['📜 **As mensagens dos últimos 7 dias**\n-# Traduzidas automaticamente, pode haver erros', '📜 **Guias e mensagens do canal em inglês**\n-# As mensagens normais foram traduzidas automaticamente, pode haver erros'],
  it: ['📜 **I messaggi degli ultimi 7 giorni**\n-# Tradotti automaticamente, possono esserci errori', '📜 **Guide e messaggi del canale inglese**\n-# Tradotti automaticamente, possono esserci errori'],
  pl: ['📜 **Wiadomości z ostatnich 7 dni**\n-# Przetłumaczone automatycznie, mogą być błędy', '📜 **Poradniki i wiadomości z angielskiego kanału**\n-# Przetłumaczone automatycznie, mogą być błędy'],
  tr: ['📜 **Son 7 günün mesajları**\n-# Otomatik çevrildi, hatalar olabilir', '📜 **İngilizce kanaldaki rehberler ve mesajlar**\n-# Otomatik çevrildi, hatalar olabilir'],
  nl: ['📜 **De berichten van de laatste 7 dagen**\n-# Automatisch vertaald, er kunnen fouten in zitten', '📜 **Gidsen en berichten uit het Engelse kanaal**\n-# Automatisch vertaald, er kunnen fouten in zitten'],
  sv: ['📜 **Meddelanden från de senaste 7 dagarna**\n-# Automatiskt översatt, det kan finnas fel', '📜 **Guider och meddelanden från den engelska kanalen**\n-# Automatiskt översatt, det kan finnas fel'],
  el: ['📜 **Τα μηνύματα των τελευταίων 7 ημερών**\n-# Αυτόματη μετάφραση, μπορεί να υπάρχουν λάθη', '📜 **Οδηγοί και μηνύματα από το αγγλικό κανάλι**\n-# Αυτόματη μετάφραση, μπορεί να υπάρχουν λάθη'],
  vi: ['📜 **Tin nhắn trong 7 ngày qua**\n-# Dịch tự động, có thể có lỗi', '📜 **Hướng dẫn và tin nhắn từ kênh tiếng Anh**\n-# Dịch tự động, có thể có lỗi'],
  zh: ['📜 **最近7天的消息**\n-# 自动翻译，可能有错误', '📜 **英文频道的攻略和消息**\n-# 自动翻译，可能有错误'],
  ko: ['📜 **지난 7일간의 메시지**\n-# 자동 번역이라 틀린 부분이 있을 수 있어요', '📜 **영어 채널의 가이드와 메시지**\n-# 자동 번역이라 틀린 부분이 있을 수 있어요'],
};
// channels with guides, rules and how-tos: their old posts are copied in full
const INFO = [...KEEP, '1575245630065090570', '1577160477845233846', '1553468158667661323', '1579964037247148244', '1580576734594469941'];
const all = async (q: (a: number, z: number) => J): Promise<J[]> => { const out: J[] = []; for (let n = 0; ; n += 1000) { const { data, error } = await q(n, n + 999); if (error) throw new Error(error.message); out.push(...data); if (data.length < 1000) return out; } };

export async function oldOp(b: J, tok: string, db: J): Promise<J> {
  const t0 = Date.now(), a = String(b.a), s = await loadState(db), left = () => 100e3 - (Date.now() - t0);
  if (a === 'oldflag') { // the bot's switches in the developer portal: message text ("Message Content"), or with b.members the member list ("Server Members")
    const me = await call(tok, 'GET', '/applications/@me'); if (!me.ok) throw new Error('app: ' + me.status);
    const f = Number(me.j.flags || 0), bit = b.members ? 1 << 15 : 1 << 19, want = b.on === false ? f & ~bit : f | bit; if (f === want) return { flags: f, same: true };
    const r = await call(tok, 'PATCH', '/applications/@me', { flags: want }); return { was: f, now: r.j && r.j.flags, ok: r.ok, err: r.ok ? undefined : r.j };
  }
  if (a === 'oldlook') { // reads only: which originals can the bot open, and what reached the copies since b.since?
    const ch = await call(tok, 'GET', `/guilds/${GID}/channels`), th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), out: string[] = [], from = flake(Date.parse(b.since)), l = String(b.lang || 'ru');
    for (const [id] of [...CHANS, ...FORUMS]) {
      const c = (ch.j as J[]).find(x => x.id === id), k = (ch.j as J[]).find(x => x.id === ((s.chans || {})[l] || {})[id]);
      if (!c) { out.push(id + ' closed to the bot'); continue; }
      const get = async (x: string) => { const r = await call(tok, 'GET', `/channels/${x}/messages?after=${from}&limit=100`); return r.ok ? (r.j as J[]).map(m => `${String(m.timestamp).slice(5, 16)}${m.webhook_id ? 'w' : m.author.bot ? 'b' : ''}${m.content || (m.attachments || []).length ? '' : '∅'}`).reverse().join(' ') : 'err ' + r.status; };
      const ts = (x: string) => (th.j.threads as J[]).filter(t => t.parent_id === x).map(t => `«${t.name}» ${t.message_count}`).join('; ');
      out.push(c.type === 15 ? `${c.name}: forum ${ts(id)} || copy threads ${k ? ts(k.id) : '-'}` : `${c.name}: ${await get(id)} || ${k ? await get(k.id) : 'no copy'}`);
    }
    return { out };
  }
  if (a === 'oldthreads') { // reads only: every open thread, who made it, and (b.ch) the last messages of those channels: "id author|webhook time first words"
    const th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), out: J = {}; if (!th.ok) throw new Error('threads: ' + th.status);
    for (const id of (b.ch || []) as string[]) { const r = await call(tok, 'GET', `/channels/${id}/messages?limit=${Number(b.n) || 30}`); out[id] = r.ok ? (r.j as J[]).map(m => [m.id, m.webhook_id ? 'w:' + m.author.username : m.author.username, String(m.timestamp).slice(5, 19), m.type, b.full ? [m.content, ...(m.message_snapshots || []).map((q: J) => q.message.content)].join('\n').slice(0, 4000) : String(m.content || '').slice(0, 60), (m.attachments || []).length + (m.embeds || []).length]) : r.status; }
    return { th: b.ch ? undefined : (th.j.threads as J[]).map(t => [t.id, t.parent_id, t.owner_id, t.message_count, t.name.slice(0, 40)]), out };
  }
  if (a === 'oldfind') { // reads only: Discord's own search through the whole server for b.q (and / or has: image, ch, by = a person's id, from, to): [time, who, channel, message id, text, picture links]
    const more = `${b.q ? '&content=' + encodeURIComponent(String(b.q)) : ''}${b.has ? '&has=' + b.has : ''}${b.ch ? '&channel_id=' + b.ch : ''}${b.by ? '&author_id=' + String(b.by).replace(/\D/g, '') : ''}${b.from ? '&min_id=' + flake(Date.parse(b.from)) : ''}${b.to ? '&max_id=' + flake(Date.parse(b.to)) : ''}`, out: J[] = []; let total = 0; for (let n = 0; n < Math.min(100, Number(b.n) || 25); n += 25) { let r = await call(tok, 'GET', `/guilds/${GID}/messages/search?limit=25&offset=${n}${more}`);
      for (let k = 0; k < 5 && r.status === 202; k++) { await new Promise(f => setTimeout(f, 2500)); r = await call(tok, 'GET', `/guilds/${GID}/messages/search?limit=25&offset=${n}${more}`); } if (!r.ok || !r.j.messages) return { err: r.status, j: r.j, out };
      total = r.j.total_results; for (const m of (r.j.messages as J[][]).flat()) out.push([String(m.timestamp).slice(5, 16), m.author.username, m.channel_id, m.id, String(m.content || '').slice(0, Number(b.cut) || 300), (m.attachments || []).map((q: J) => q.url)]); if (n + 25 >= total) break; }
    return { total, out }; }
  if (a === 'oldtalk') { // reads only: every thread of channel b.ch, open or closed, with what was said in it (b.th = only these): [time, who, text, files]
    const act = await call(tok, 'GET', `/guilds/${GID}/threads/active`), arc = await call(tok, 'GET', `/channels/${b.ch}/threads/archived/public?limit=100`); if (!act.ok || !arc.ok) throw new Error(`threads: ${act.status}/${arc.status}`); const out: J[] = [];
    for (const t of [...(act.j.threads as J[]).filter(t => t.parent_id === b.ch), ...(arc.j.threads as J[])]) { if (b.th && !b.th.includes(t.id)) continue; const ms: J[] = [];
      for (let x = '0'; !b.list;) { const r = await call(tok, 'GET', `/channels/${t.id}/messages?after=${x}&limit=100`); if (!r.ok) { ms.push(r.status); break; } const l = (r.j as J[]).sort((p, q) => big(p.id) < big(q.id) ? -1 : 1); for (const m of l) if (m.content || (m.attachments || []).length) ms.push([String(m.timestamp).slice(5, 16), m.author.username, String(m.content || '').slice(0, Number(b.cut) || 500), b.pics ? (m.attachments || []).map((q: J) => q.url) : (m.attachments || []).length]); if (l.length < 100) break; x = l[l.length - 1].id; }
      out.push({ id: t.id, name: t.name, n: t.message_count, ms }); }
    return { out };
  }
  if (a === 'oldread') { // b.days for the chats, everything for the guide channels, up to b.until
    const from = flake(Date.now() - Number(b.days || 7) * 864e5), until = big(flake(Date.parse(b.until || new Date().toISOString()))), rows: Row[] = [], names: Record<string, string> = {}, out: string[] = [];
    const nm = async (u: J) => { const id = String(u.id || u); if (names[id]) return names[id]; const m = await call(tok, 'GET', `/guilds/${GID}/members/${id}`); return names[id] = ((m.ok && (m.j.nick || m.j.user.global_name || m.j.user.username)) || u.global_name || u.username || '?').replace(/[*_`~|]/g, ''); };
    const read = async (at: string, ch: string, after: string, th = '', thname = '') => { let n = 0;
      for (let x = after; ;) { const r = await call(tok, 'GET', `/channels/${at}/messages?after=${x}&limit=100`); if (!r.ok) throw new Error(`${at}: ${r.status}`);
        const ms = (r.j as J[]).sort((p, q) => big(p.id) < big(q.id) ? -1 : 1);
        for (const m of ms) { if (big(m.id) > until) continue; const w = rowOf(m, ch, '', th, thname); if (!w) continue; w.who = await nm(m.author); if (w.re) w.re = await nm(m.referenced_message.author); rows.push(w); n++; }
        if (ms.length < 100) break; x = ms[ms.length - 1].id; }
      return n; };
    for (const [id, x] of CHANS) if (!b.ch || b.ch.includes(id)) out.push(`${x.de} ${await read(id, id, KEEP.includes(id) ? '0' : from)}`);
    const act = await call(tok, 'GET', `/guilds/${GID}/threads/active`);
    for (const [id, x] of FORUMS) if (!b.ch || b.ch.includes(id)) {
      const arc = await call(tok, 'GET', `/channels/${id}/threads/archived/public?limit=100`); if (!arc.ok) throw new Error(`forum ${arc.status}`);
      for (const t of [...(act.j.threads as J[]).filter(t => t.parent_id === id), ...(arc.j.threads as J[])]) if (big(t.last_message_id) > big(from)) out.push(`${x.de} «${t.name}» ${await read(t.id, id, from, t.id, t.name)}`);
    }
    for (let n = 0; n < rows.length; n += 200) { const { error } = await db.from('lang_old').upsert(rows.slice(n, n + 200).map(({ skip: _, ...r }) => r)); if (error) throw new Error(error.message); }
    return { rows: rows.length, chars: rows.reduce((n, r) => n + r.body.length, 0), pics: rows.reduce((n, r) => n + r.pics.length, 0), out };
  }
  if (a === 'oldpost') { // posts b.lang's copies in order, silently; safe to run again, it goes on where it stopped
    const l = String(b.lang), cm = (s.chans || {})[l]; if (!HEAD[l] || !cm) throw new Error('lang?');
    const src = await all((x, y) => { let q = db.from('lang_old').select('*').order('mid').range(x, y); if (b.ch) q = q.in('ch', b.ch); return q; }) as Row[];
    const tr = Object.fromEntries((await all((x, y) => db.from('lang_old_tr').select('mid, body, sent, pick').eq('lang', l).order('mid').range(x, y))).map(t => [t.mid, t]));
    const mark = async (mids: string[], sent: string) => { for (const mid of mids) { const { error } = await db.from('lang_old_tr').upsert({ mid, lang: l, body: (tr[mid] || {}).body || '', sent, ...(tr[mid] ? {} : { by: 'none' }) }); if (error) throw new Error(error.message); } };
    const out: string[] = [], gd = ((await db.from('app_kv').select('v').eq('k', 'gd376').maybeSingle()).data || {}).v || {}; let n = 0;
    for (const id of [...CHANS, ...FORUMS].map(c => c[0])) {
      const mine = src.filter(r => r.ch === id && !(r.skip || []).includes(l)); if (!mine.length) continue;
      const miss = mine.filter(r => r.body && !(tr[r.mid] && (tr[r.mid].body || tr[r.mid].sent))); if (miss.length) { out.push(`${id}: ${miss.length} not translated yet`); continue; }
      for (const th of [...new Set(mine.map(r => r.th))]) {
        const set = mine.filter(r => r.th === th), todo = set.filter(r => !(tr[r.mid] && tr[r.mid].sent)); if (!todo.length) continue;
        let to = cm[id];
        if (th) { // a forum post: one thread per post in the copy
          const act = await call(tok, 'GET', `/guilds/${GID}/threads/active`), tt = (gd.titles || {})[th], name = (tt && tt[l] ? `${tt.icon} ${tt[l]}` : '📜 ' + set[0].thname).slice(0, 100), have = (act.j.threads as J[]).find(t => t.parent_id === to && t.name === name);
          if (have) to = have.id; else { const r = await call(tok, 'POST', `/channels/${to}/threads`, { name, type: 11, auto_archive_duration: 10080 }); if (!r.ok) throw new Error(`thread: ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`); to = r.j.id; }
        }
        for (const p of posts(todo.map(r => { const t = tr[r.mid] || {}; return { ...r, tr: t.body || '', pics: t.pick ? t.pick.map((x: number) => r.pics[x - 1]).filter(Boolean) : r.pics }; }).filter(r => r.tr || r.pics.length), todo.length === set.length ? HEAD[l][INFO.includes(id) ? 1 : 0] : '', PIC[l])) {
          if (left() < 6000) return { done: false, n, out };
          const r = await call(tok, 'POST', `/channels/${to}/messages`, { content: p.text, flags: 4096, allowed_mentions: { parse: [] } });
          if (!r.ok) throw new Error(`${l} ${id}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`);
          await mark(p.mids, String(r.j.id)); n++;
        }
        out.push(`${id} ok`);
      }
    }
    return { done: true, n, out };
  }
  if (a === 'oldundo') { // takes b.lang's copied posts back out of the copies of b.ch (only the bot's own posts), so they can be posted again
    const l = String(b.lang), cm = (s.chans || {})[l]; if (!cm || !Array.isArray(b.ch) || !b.ch.length) throw new Error('lang and ch?');
    const me = await call(tok, 'GET', '/users/@me'); if (!me.ok) throw new Error('me: ' + me.status); let n = 0;
    for (const id of b.ch as string[]) { if (!cm[id] || !CHANS.some(c => c[0] === id)) throw new Error('not a copied chat: ' + id);
      for (let x = '0'; ;) { const r = await call(tok, 'GET', `/channels/${cm[id]}/messages?after=${x}&limit=100`); if (!r.ok) throw new Error(`${id}: ${r.status}`);
        const ms = (r.j as J[]).sort((p, q) => big(p.id) < big(q.id) ? -1 : 1);
        for (const m of ms) if (m.author.id === me.j.id && !m.webhook_id) { if (left() < 6000) return { done: false, n }; const d = await call(tok, 'DELETE', `/channels/${cm[id]}/messages/${m.id}`); if (!d.ok && d.status !== 404) throw new Error(`delete: ${d.status}`); n++; }
        if (ms.length < 100) break; x = ms[ms.length - 1].id; }
      const mids = (await all((x, y) => db.from('lang_old').select('mid').eq('ch', id).order('mid').range(x, y))).map(r => r.mid);
      for (let i = 0; i < mids.length; i += 200) { const { error } = await db.from('lang_old_tr').update({ sent: null }).eq('lang', l).in('mid', mids.slice(i, i + 200)); if (error) throw new Error(error.message); }
    }
    return { done: true, n };
  }
  if (a === 'olddupes') { // a run that was cut off may have posted something twice: finds the bot's own identical posts in b.lang's copies; b.fix deletes the later ones
    const l = String(b.lang), cm = (s.chans || {})[l]; if (!cm) throw new Error('lang?');
    const me = await call(tok, 'GET', '/users/@me'), act = await call(tok, 'GET', `/guilds/${GID}/threads/active`); if (!me.ok || !act.ok) throw new Error('me: ' + me.status);
    const out: J[] = []; let posts = 0, gone = 0;
    for (const id of [...CHANS, ...FORUMS].map(c => c[0])) for (const at of [cm[id], ...(act.j.threads as J[]).filter(t => t.parent_id === cm[id]).map(t => t.id)]) {
      const seen = new Set<string>(); if (!at) continue;
      for (let x = '0'; ;) { const r = await call(tok, 'GET', `/channels/${at}/messages?after=${x}&limit=100`); if (!r.ok) throw new Error(`${at}: ${r.status}`);
        const ms = (r.j as J[]).sort((p, q) => big(p.id) < big(q.id) ? -1 : 1);
        for (const m of ms) if (m.author.id === me.j.id && m.content && Number(m.flags) & 4096) { posts++; if (!seen.has(m.content)) { seen.add(m.content); continue; } out.push([at, m.id]); if (b.fix) { const d = await call(tok, 'DELETE', `/channels/${at}/messages/${m.id}`); if (d.ok) gone++; } }
        if (ms.length < 100) break; x = ms[ms.length - 1].id; }
    }
    return { posts, dupes: out, gone };
  }
  if (a === 'oldextra') { // BabelBot also copied the posts our bot forwarded in English, so b.lang shows them twice. Finds its threads and posts that hold nothing but copies of our own bot's posts.
    // b.close = close those threads (they can be opened again), b.del = delete the repeated posts in the normal channels. b.skip = channels (English ids) to leave alone
    const l = String(b.lang), cm = (s.chans || {})[l], BB = '1345392991413735434'; if (!cm) throw new Error('lang?');
    const me = await call(tok, 'GET', '/users/@me'), act = await call(tok, 'GET', `/guilds/${GID}/threads/active`); if (!me.ok || !act.ok) throw new Error('me: ' + me.status);
    const bot = String(me.j.global_name || me.j.username), copy = (m: J) => !!m.webhook_id && / • .*\(English\)$/.test(m.author.username) && [bot, 'Language Picker', '376 Helper'].some(n => m.author.username.startsWith(n + ' • '));
    const mine = Object.values(cm) as string[], out: J = { closed: 0, gone: 0, kept: [], posts: [], fail: '' }, off = ((b.skip || []) as string[]).map(x => cm[x]), th = (act.j.threads as J[]).filter(t => mine.includes(t.parent_id) && t.owner_id === BB && !off.includes(t.parent_id)); let ready = 0, more = false;
    for (const t of th) { if (left() < 6000) { more = true; break; }
      const r = await call(tok, 'GET', `/channels/${t.id}/messages?limit=100`); if (!r.ok) { out.fail ||= `${t.id}: ${r.status}`; continue; }
      const other = (r.j as J[]).filter(m => !copy(m) && !(m.author.id === BB && m.type !== 0 && m.type !== 19));
      if (other.length || r.j.length >= 100) { out.kept.push([t.id, t.name, r.j.length, other.slice(0, 2).map(m => [m.author.username, m.type, String(m.content).slice(0, 40)])]); continue; }
      ready++; if (b.close) { const c = await call(tok, 'PATCH', `/channels/${t.id}`, { archived: true }, 'Double of a translated guide'); if (c.ok) out.closed++; else out.fail ||= `${t.id}: ${c.status} ${JSON.stringify(c.j).slice(0, 150)}`; } }
    for (const [o, id] of Object.entries(cm) as [string, string][]) { if (left() < 6000) { more = true; break; }
      const r = await call(tok, 'GET', `/channels/${id}/messages?limit=100`); if (!r.ok) { out.fail ||= `${id}: ${r.status}`; continue; }
      for (const m of r.j as J[]) if (copy(m)) { out.posts.push([o, m.id, String(m.content || '').slice(0, 50)]); if (b.del) { const d = await call(tok, 'DELETE', `/channels/${id}/messages/${m.id}`, undefined, 'Double of a translated post'); if (d.ok) out.gone++; else out.fail ||= `${m.id}: ${d.status}`; } } }
    return { threads: th.length, ready, ...out, more };
  }
  if (a === 'olderr') { // BabelBot's "Translation failed" notes under our own bot's posts in the English channels (they say nothing about the guide itself). Dry run without b.go; repeat while "more"
    const t0 = Date.now(), th = await call(tok, 'GET', `/guilds/${GID}/threads/active`), me = await call(tok, 'GET', '/users/@me'); if (!th.ok || !me.ok) throw new Error('threads: ' + th.status);
    const parents = (b.ch as string[]) || Object.values(s.ids || {}), forums = new Set([(s.ids || {}).guide, (s.ids || {}).rep, (s.ids || {}).kvk, (s.ids || {}).note, (s.ids || {}).ply]), out: J[] = []; let found = 0, gone = 0, fail = '', more = false;
    for (const x of [...(th.j.threads as J[]).filter(t => parents.includes(t.parent_id)).map(t => ({ id: String(t.id), n: t.name })), ...parents.filter(p => !forums.has(p)).map(p => ({ id: p, n: 'channel' }))]) {
      if (Date.now() - t0 > 80e3) { more = true; break; }
      const bad: string[] = [], other: string[] = []; for (let before = '', k = 0; k < 5; k++) { const r = await call(tok, 'GET', `/channels/${x.id}/messages?limit=100${before ? '&before=' + before : ''}`); if (!r.ok) { fail ||= `${x.n}: ${r.status}`; break; }
        for (const m of r.j as J[]) if (String(m.author && m.author.id) === '1345392991413735434' && !m.content && (m.embeds || []).some((e: J) => /failed|error/i.test(String(e.title || '')))) (m.referenced_message && String(m.referenced_message.author.id) === String(me.j.id) ? bad : other).push(String(m.id));
        if (r.j.length < 100) break; before = r.j[r.j.length - 1].id; }
      found += bad.length; if (bad.length || other.length) out.push([x.n.slice(0, 40), bad.length, other.length]);
      if (b.go) for (const id of bad) { if (Date.now() - t0 > 88e3) { more = true; break; } const r = await call(tok, 'DELETE', `/channels/${x.id}/messages/${id}`); if (r.ok || r.status === 404) gone++; else fail ||= `${x.n}: ${r.status}`; }
    }
    return { found, gone, more, fail, out };
  }
  if (a === 'oldclear') { // once everything is posted: the saved text goes, only the ids stay
    const { error: e1 } = await db.from('lang_old').update({ body: '', pics: [] }).neq('mid', ''); const { error: e2 } = await db.from('lang_old_tr').update({ body: '' }).eq('by', 'auto'); const { error: e3 } = await db.from('app_kv').update({ v: {} }).eq('k', 'lang_job');
    return { ok: !e1 && !e2 && !e3 };
  }
  throw new Error('unknown op');
}

// ---------- the translating page (Blue's HQ origin, short-lived key in app_kv 'lang_job') ----------
export async function langJob(b: J, db: J): Promise<J> {
  const { data } = await db.from('app_kv').select('v').eq('k', 'lang_job').maybeSingle(), v = (data && data.v) || {};
  if (typeof v.tok !== 'string' || v.tok.length < 32 || b.lj !== v.tok || !(Date.parse(v.until) > Date.now())) return { err: 'no' };
  const langs = Object.keys(LANGS).filter(l => l !== 'en');
  if (b.op === 'get') {
    const { data: rows, error } = await db.from('lang_old').select('mid, body, skip').gt('mid', String(b.after || '')).neq('body', '').order('mid').limit(60); if (error) throw new Error(error.message);
    const { data: tr } = await db.from('lang_old_tr').select('mid, lang, body, sent').in('mid', rows.map((r: J) => r.mid)).limit(1000), want = langs.filter(l => !Array.isArray(b.langs) || b.langs.includes(l));
    return { last: rows.length ? rows[rows.length - 1].mid : '', rows: rows.map((r: J) => ({ mid: r.mid, body: r.body, need: want.filter(l => !(r.skip || []).includes(l) && !(tr || []).some((t: J) => t.mid === r.mid && t.lang === l && (t.body || t.sent))) })).filter((r: J) => r.need.length) };
  }
  if (b.op === 'put') {
    const rows = (b.rows as J[] || []).slice(0, 500).filter(r => /^\d{15,25}$/.test(r.mid) && langs.includes(r.lang) && typeof r.body === 'string' && r.body.length <= 8000).map(r => ({ mid: r.mid, lang: r.lang, body: r.body, by: 'auto' }));
    // an existing text is never replaced; a row whose text was cleared earlier is filled again
    const { data: old, error: e0 } = await db.from('lang_old_tr').select('mid, lang, body, sent').in('mid', [...new Set(rows.map(r => r.mid))]).in('lang', [...new Set(rows.map(r => r.lang))]).limit(1000); if (e0) throw new Error(e0.message);
    const have = new Set((old || []).filter((t: J) => t.body || t.sent).map((t: J) => t.mid + t.lang)), fresh = rows.filter(r => !have.has(r.mid + r.lang));
    if (fresh.length) { const { error } = await db.from('lang_old_tr').upsert(fresh, { onConflict: 'mid,lang' }); if (error) throw new Error(error.message); }
    return { saved: fresh.length };
  }
  if (b.op === 'pics') { const { data: rows } = await db.from('lang_old').select('mid, who, pics').eq('ch', String(b.ch)).neq('pics', '{}').order('mid'); return { rows }; }
  return { err: 'op' };
}
