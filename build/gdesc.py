#!/usr/bin/env python3
"""Ready-made guide descriptions → src/p3.js (const GDESC).

Source: /mnt/project-files/guides/prompts/descriptions.json (one entry per guide: id, title, cat, ev, body).
The same texts are in Blue's guide prompts doc for Discord, so when she changes one, change the JSON and run this again:
    python3 build/gdesc.py [descriptions.json] [src/p3.js]
"""
import json, re, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/guides/prompts/descriptions.json'
P3 = sys.argv[2] if len(sys.argv) > 2 else 'src/p3.js'

s = open(P3, encoding='utf-8').read()
gev = json.loads('[' + re.search(r"^const GEV = \[(.*)\];$", s, re.M).group(1).replace("'", '"') + ']')
cats = re.findall(r"\['(\w+)', '[^']+', '[^']+'\]", re.search(r"^const GCAT = .*$", s, re.M).group(0))
NO_EVENT = {'kingdom-war-points'}  # points count Sunday to Friday; the KvK battle button is Saturday's

out = []
for g in json.load(open(SRC, encoding='utf-8')):
    m = re.match(r'^(\S+)\s+(.*)$', g['title'].strip())
    e, t = (m.group(1), m.group(2)) if m and not re.match(r'[\w’\'"]', m.group(1)) else ('📘', g['title'].strip())
    ev = ''
    if g['id'] not in NO_EVENT:
        for name in g.get('ev') or []:
            n = name.replace("'", '’')
            ev = next((x for x in gev if x == n or x.startswith(n + ' ') or (n == 'KvK' and x == 'KvK battle')), '')
            if ev: break
    assert g['cat'] in cats, (g['id'], g['cat'])
    out.append({'id': g['id'], 't': t.replace("'", '’'), 'e': e, 'cat': g['cat'], 'ev': ev, 'body': g['body'].replace('\\n', '\n').strip().replace("'", '’')})

line = 'const GDESC = ' + json.dumps(out, ensure_ascii=False, separators=(', ', ': ')) + ';'
if re.search(r'^const GDESC = .*;$', s, re.M):
    s = re.sub(r'^const GDESC = .*;$', lambda _: line, s, count=1, flags=re.M)
else:
    s = re.sub(r'^(const GEV = .*;)$', lambda m: m.group(1) + '\n// Ready-made text for the guides Blue is making (build/gdesc.py writes this line from guides/prompts/descriptions.json)\n' + line, s, count=1, flags=re.M)
open(P3, 'w', encoding='utf-8').write(s)
print(len(out), 'descriptions:', ', '.join(f"{x['id']} [{x['cat']}{'/' + x['ev'] if x['ev'] else ''}]" for x in out))
