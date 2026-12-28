// Writes the how-to pages' words where they're needed, from pages.mjs (run it after shoot.mjs):
//   node howto/text.mjs            site/howto/pages.json for the ? button (with each picture's size)
//                                  and howto/discord/*.json, the messages server/howtopost puts in Discord
// The leaders' pages (lead-pages.mjs) go to site/howto/lead.json and howto/discord/lead-*.json the same way.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pages, GROUPS, smallCaps, TITLE } from './pages.mjs';
import { leadPages, LEAD_GROUPS, LEAD_TITLE } from './lead-pages.mjs';
const SETS = { howto: { pages, groups: GROUPS, title: TITLE, dir: '', json: 'pages.json' }, lead: { pages: leadPages, groups: LEAD_GROUPS, title: LEAD_TITLE, dir: 'lead', json: 'lead.json' } };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = path.join(ROOT, 'site', 'howto'), SRV = { DEN: '376', PRSM: '402' };
// the 🔑 Get my login posts in each alliance's Notices
const LOGIN = { DEN: '<#1585672335921385525>', PRSM: '<#1585672382943596565>' };
const pic = (al, id, set) => path.join(SITE, SETS[set].dir, SRV[al], id + '.webp');
const size = f => { const b = fs.readFileSync(f), k = b.toString('latin1', 12, 16); // width and height from the webp header
  return k === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : [(b.readUIntLE(24, 3)) + 1, (b.readUIntLE(27, 3)) + 1]; };

export function discord(al, set = 'howto') {
  const T = SETS[set], L = T.pages(al), NUM = n => n + '\u{fe0f}\u{20e3}';
  const msgs = L.map(p => { const f = p.pic ? pic(al, p.id, set) : null;
    const text = [`## ${p.e} ${smallCaps(p.h)}`, p.where && `-# ${p.where}`, (p.pts || []).map((x, i) => `${NUM(i + 1)} ${x}`).join('\n'), (p.more || []).map(x => '- ' + x).join('\n')].filter(Boolean).join('\n').replace('{login}', LOGIN[al]);
    if (text.length > 1900) throw new Error(`${p.id} is ${text.length} characters, Discord takes 2,000`);
    return { id: p.id, text, pic: f && path.relative(ROOT, f), alt: f ? `Blue’s HQ: ${p.h}` : undefined, sum: createHash('sha256').update(text).update(f ? fs.readFileSync(f) : '').digest('hex').slice(0, 12) }; });
  // {{id|name}} turns into a link to that page's message once it's up
  const contents = `## 🧭 ${smallCaps('Contents')}\n` + Object.entries(T.groups).map(([g, n]) => `**${smallCaps(n)}**\n` + L.filter(p => p.group === g).map(p => `- ${p.e} {{${p.id}|${p.h}}}`).join('\n')).join('\n');
  return { title: T.title, first: '↓', tags: ['app', 'guides', 'guide', 'info'], contents, msgs };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [set, T] of Object.entries(SETS)) {
  const h = createHash('sha256'), out = {};
  for (const al of Object.keys(SRV)) out[al] = T.pages(al).map(({ id, group, e, h: head, where, pts, more, pic: has }) => {
      const r = { id, group, e, h: head, where, pts: (pts || []).map(x => x.replace('the {login} post', 'the login post in your alliance’s Discord (Notices)')), more };
      if (has) { const f = pic(al, id, set); h.update(fs.readFileSync(f)); [r.w, r.hh] = size(f); }
      return r; });
  const f = path.join(SITE, T.json); fs.writeFileSync(f, JSON.stringify({ v: h.digest('hex').slice(0, 8), groups: T.groups, pages: out }));
  console.log(path.relative(ROOT, f), fs.statSync(f).size, 'bytes');
  fs.mkdirSync(path.join(ROOT, 'howto', 'discord'), { recursive: true });
  for (const al of Object.keys(SRV)) fs.writeFileSync(path.join(ROOT, 'howto', 'discord', `${set}-${SRV[al]}.json`), JSON.stringify(discord(al, set), null, 1) + '\n');
}
