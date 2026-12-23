// Wrap any hand-written in-game mail (king mails, one-off mails) the same way Blue's HQ wraps its own mails, so the game never
// splits a word across two lines (Blue, 23 Dec: "king mail is being separated"; the game wraps by width, mid-word).
// Usage: node build/wrapmail.mjs < body.txt   (prints the wrapped body, then its character count on stderr)
// It uses the app's own helpers from src/p10.js: » CAPS headings, ・ bullets ("- x" becomes "・ x"), no emoji (♥ ▶ ⚠ stay),
// no invisible spacers, no full stop at the end of a line, and lines broken at a space under the narrowest mail width seen.
import fs from 'fs';
import vm from 'vm';

const src = fs.readFileSync(new URL('../src/p10.js', import.meta.url), 'utf8');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('helper not found: ' + from); return src.slice(a, b); };
const code = cut('const PLAN_SPACERS', '// in-game server links') + cut('const PLAN_MCW', '// split mail lines');
const ctx = { String }; vm.createContext(ctx);
vm.runInContext(code + '\n;globalThis.__wrap = t => t.split("\\n").map(l => planWrap(planMail(l))).join("\\n");', ctx);

const text = fs.readFileSync(0, 'utf8').replace(/\r/g, '').replace(/\n+$/, '');
const out = ctx.__wrap(text);
process.stdout.write(out + '\n');
process.stderr.write(`${[...out].length} characters${[...out].length > 1000 ? ' (over the 1,000 mail limit: split it into parts)' : ''}\n`);
