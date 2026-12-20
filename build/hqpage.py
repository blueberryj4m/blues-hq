# Makes site/hq.html from Blue's own Claude HQ page, so it runs inside Blue's HQ.
# python3 -I hqpage.py <hq index.html> <out.html>
# Leaders open it as 'Posts' (hq.html#posts-<srv>): only the Posts tab, for that alliance.
# Its saves (window.claude db) go through Blue's HQ to the server (op 'hq', table hq_docs), with the server's rules:
# leaders get posts/<srv>, checks/<srv>-<date>, minmight/<srv> and can read server/data. Blue's account ids are taken out.
import re, sys

src, out = sys.argv[1:3]
s = open(src, encoding='utf-8').read()

def rep(a, b, n=1):
    global s
    if s.count(a) != n:
        sys.exit(f'STOP: page shape not recognised ({a[:60]!r} found {s.count(a)} times)')
    s = s.replace(a, b)

# her account ids: given by Blue's HQ at run time (only to her), never in the public file
ids = re.findall(r"uid: '(\d+)' \}", s)
if len(ids) != 2:
    sys.exit('STOP: expected two account ids in SRV')
s = re.sub(r"'(376|402)': \{(.*?), uid: '\d+' \}", lambda m: f"'{m[1]}': {{{m[2]}, uid: ((window.__BHQ_UIDS || {{}})['{m[1]}'] || '') }}", s, flags=re.S)
if re.search(r"\b(" + '|'.join(ids) + r")\b", s):
    sys.exit('STOP: an account id is still in the page')

# start on the tab Blue's HQ asked for, and in posts mode never leave it
rep("let DB = null, ready = false, dbState = 'loading', tab = 'today',", "let DB = null, ready = false, dbState = 'loading', tab = window.__BHQ_TAB || 'today',")
rep("function render() {\n  header();", "function render() {\n  if (window.__BHQ_TAB === 'posts' && tab !== 'posts') tab = 'posts';\n  header();")
rep("return '<div class=\"banner\">Can’t reach your Claude account here, so ticks and timers won’t be saved. Open this page in Claude while signed in.</div>';",
    "return '<div class=\"banner\">Can’t reach Blue’s HQ right now, so ticks and posts won’t be saved. Check your connection and open this again.</div>';")
rep("if (dbState === 'slow') return '<div class=\"banner\">Your Claude account is taking a while to answer. Ticks won’t save until it does.</div>';",
    "if (dbState === 'slow') return '<div class=\"banner\">Blue’s HQ is taking a while to answer. Ticks won’t save until it does.</div>';")

SHIM = r'''<style>html.bhq-posts #tabs,html.bhq-posts .top>.row:first-child{display:none}html.bhq-posts .top .row+.row{margin-top:0!important}.post .seg{display:flex;flex-wrap:wrap;max-width:100%}.post .seg button{flex:1 1 auto;padding-left:8px;padding-right:8px}</style>
<script id="bhq-shim">
(() => {
  const m = location.hash.match(/^#(posts|desk)-(\d{3})$/), P = window.parent !== window ? window.parent : null;
  let H; try { H = P && P.bhqLead; } catch { H = null; }
  const who = H && H.who && H.who();
  if (!m || !who) { document.addEventListener('DOMContentLoaded', () => { document.body.innerHTML = '<p style="padding:28px 20px;font:16px/1.45 system-ui,sans-serif;color:#3a2a1c">Open this from Blue’s HQ: Leaders tab.</p>'; }); window.claude = { use: async () => null }; return; }
  const mode = m[1], srv = m[2];
  window.__BHQ_TAB = mode === 'posts' ? 'posts' : 'today';
  if (mode === 'posts') document.documentElement.classList.add('bhq-posts');
  const SKEY = 'bhq.hqset.' + who.u;
  const local = path => path === 'hq/settings';
  const getSet = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch {} return Object.assign({}, o, { srv }); };
  const doc = path => ({
    get: async () => {
      if (local(path)) return { exists: true, data: () => getSet() };
      try { const r = await H.hq('get', path); return { exists: !!r.exists, data: () => r.v }; }
      catch (e) { if (e && /leaders only|only blue/i.test(e.message || '')) return { exists: false, data: () => null }; throw e; }
    },
    set: async o => { if (local(path)) { try { localStorage.setItem(SKEY, JSON.stringify(o)); } catch {} return; } await H.hq('set', path, o); },
    delete: async () => { if (!local(path)) await H.hq('del', path); },
  });
  const DB = { doc, collection: name => ({ get: async () => { try { const r = await H.hq('list', name); return { docs: (r.items || []).map(([id, v]) => ({ id, data: () => v })) }; } catch { return { docs: [] }; } } }) };
  window.claude = { use: async name => {
    if (name === 'db') return DB;
    if (name === 'downloads') return { save: async ({ filename, data }) => { const u = URL.createObjectURL(data), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); } };
    return null;
  } };
})();
</script>
'''
rep("<script>\n'use strict';", SHIM + "<script>\n'use strict';")
s = s.replace('<title>', '<title>Blue’s HQ · ', 1) if '<title>' in s else s
open(out, 'w', encoding='utf-8').write(s)
print('OK', out, len(s))
