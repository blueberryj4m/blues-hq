# Makes site/lead-<srv>.html, the leaders' Caravan / Elixir / Optimizer tools, from a leadership page's HTML.
# python3 -I leadpage.py <leadership page index.html> <srv> <out.html>
# The page's own record (players, caravan, Elixir, optimizer) is taken OUT: it lives in Supabase (docs: srv, k 'lead')
# and the loader below fetches it through Blue's HQ (the page only works inside Blue's HQ, for that alliance's leaders).
# Saving goes back through Blue's HQ's api ('put' with the doc's rev, so two leaders can't overwrite each other).
import json, re, sys

src, srv, out = sys.argv[1:4]
s = open(src, encoding='utf-8').read()
st = re.search(r'<script type="application/json" id="state">.*?</script>', s, re.S)
app = re.search(r'<script id="app">', s)
if not st or not app or app.start() < st.end():
    sys.exit('STOP: page shape not recognised (state or app script missing)')
if f'"srv": "{srv}"' not in s:
    sys.exit(f'STOP: that page is not for server {srv}')
LOADER = r'''<script id="bhq-loader">
(async () => {
  const SRV = '%s', P = window.parent !== window ? window.parent : null, box = document.getElementById('state');
  const say = t => { const d = document.createElement('div'); d.style.cssText = 'padding:28px 20px;font:16px/1.45 system-ui,sans-serif;color:#3a2a1c'; d.textContent = t; document.body.prepend(d); };
  let P2; try { P2 = P && P.bhqLead; } catch { P2 = null; }
  if (!P2) { say('Open this from Blue’s HQ: Leaders tab.'); return; }
  let d;
  try { d = await P2.doc(SRV); } catch (e) { say(e && e.message || 'Couldn’t load the leaders’ record. Try again in a minute.'); return; }
  if (!d || !d.v) { say('There’s no leaders’ record for this alliance yet.'); return; }
  let rev = d.rev;
  box.textContent = JSON.stringify(d.v).replace(/</g, '\\u003c');
  const canEdit = P2.canEdit(SRV);
  window.claude = { use: async name => {
    if (name === 'artifact') return canEdit ? { publish: async html => {
      const i = html.indexOf('<script type="application/json" id="state">'), j = html.indexOf('</' + 'script>', i);
      const v = JSON.parse(html.slice(i + 43, j));
      try { const r = await P2.put(SRV, v, rev); rev = r.rev; try { for (const k of Object.keys(sessionStorage)) if (k.endsWith('-hub-view')) sessionStorage.removeItem(k); } catch {} }
      catch (e) {
        if (e && e.conflict) { setTimeout(() => location.reload(), 1800); throw { code: 'conflict' }; }
        throw { code: 'network', message: e && e.message };
      }
    } } : null;
    if (name === 'downloads') return { save: async ({ filename, data }) => {
      const u = URL.createObjectURL(data), a = document.createElement('a');
      a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    } };
    return null;
  } };
  addEventListener('hashchange', () => { const b = document.querySelector('[data-hub="' + location.hash.slice(1) + '"]'); if (b) b.click(); });
  const run = document.createElement('script'); run.textContent = document.getElementById('app').textContent; document.body.append(run);
})();
</script>''' % srv
s = s[:st.start()] + '<script type="application/json" id="state">null</script>' + s[st.end():]
s = s.replace('<script id="app">', '<script type="text/plain" id="app">', 1)
i = s.rindex('</body>')
s = s[:i] + LOADER + '\n' + s[i:]
s = s.replace('<title>', '<title>Blue’s HQ · ', 1) if '<title>' in s else s
# the optimizer's example text uses real player names: keep them off the public site
s = s.replace('Move Smokey00 to 18:00 sub&#10;Jae23 can’t make 23:00 anymore&#10;Put KUNIOCHI in Team B&#10;Swap Jae23 and SirShortbus', 'Move PlayerOne to 18:00 sub&#10;PlayerTwo can’t make 23:00 anymore&#10;Put PlayerThree in Team B&#10;Swap PlayerTwo and PlayerFour')
s = s.replace('Lucrativeskii', 'PlayerOne')  # in example text and screenshot-reading prompts
open(out, 'w', encoding='utf-8').write(s)
print('OK', out, len(s))
