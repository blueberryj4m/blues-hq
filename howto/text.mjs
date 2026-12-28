// Writes the how-to pages' words where they're needed, from pages.mjs (run it after shoot.mjs):
//   node howto/text.mjs            site/howto/pages.json for the ? button (with each picture's size)
//   node howto/text.mjs discord    prints the Discord messages for both alliances as JSON
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pages, GROUPS, smallCaps, TITLE } from './pages.mjs';
const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site', 'howto'), SRV = { DEN: '376', PRSM: '402' };
// the 🔑 Get my login posts in each alliance's Notices
const LOGIN = { DEN: '<#1585672335921385525>', PRSM: '<#1585672382943596565>' };
const pic = (al, id) => path.join(SITE, SRV[al], id + '.webp');
const size = f => { const b = fs.readFileSync(f), k = b.toString('latin1', 12, 16); // width and height from the webp header
  return k === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : [(b.readUIntLE(24, 3)) + 1, (b.readUIntLE(27, 3)) + 1]; };

export function discord(al) {
  const L = pages(al), NUM = n => n + '\u{fe0f}\u{20e3}';
  const msgs = L.map(p => ({ id: p.id, pic: p.pic ? pic(al, p.id) : null,
    text: [`## ${p.e} ${smallCaps(p.h)}`, p.where && `-# ${p.where}`, (p.pts || []).map((x, i) => `${NUM(i + 1)} ${x}`).join('\n'), (p.more || []).map(x => '- ' + x).join('\n')].filter(Boolean).join('\n').replace('{login}', LOGIN[al]) }));
  for (const m of msgs) if (m.text.length > 1900) throw new Error(`${m.id} is ${m.text.length} characters, Discord takes 2,000`);
  // the contents message goes first; its links are filled in once the other messages exist
  const contents = links => `## 🧭 ${smallCaps('Contents')}\n` + Object.entries(GROUPS).map(([g, n]) => `**${smallCaps(n)}**\n` + L.filter(p => p.group === g).map(p => links ? `- ${p.e} [${p.h}](${links[p.id]})` : `- ${p.e} ${p.h}`).join('\n')).join('\n');
  return { title: TITLE, first: '↓', contents, msgs };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'discord') console.log(JSON.stringify(Object.fromEntries(Object.keys(SRV).map(al => { const d = discord(al); return [al, { ...d, contents: d.contents() }]; })), null, 1));
  else {
    const h = createHash('sha256'), out = {};
    for (const al of Object.keys(SRV)) out[al] = pages(al).map(({ id, group, e, h: head, where, pts, more, pic: has }) => {
      const r = { id, group, e, h: head, where, pts: (pts || []).map(x => x.replace('the {login} post', 'the login post in your alliance’s Discord (Notices)')), more };
      if (has) { const f = pic(al, id); h.update(fs.readFileSync(f)); [r.w, r.hh] = size(f); }
      return r; });
    fs.writeFileSync(path.join(SITE, 'pages.json'), JSON.stringify({ v: h.digest('hex').slice(0, 8), groups: GROUPS, pages: out }));
    console.log('site/howto/pages.json', fs.statSync(path.join(SITE, 'pages.json')).size, 'bytes');
  }
}
