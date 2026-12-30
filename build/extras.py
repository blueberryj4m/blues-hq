# Puts the text from extras.js into the day folder for the daily build.
# python3 -I extras.py <dir> <sha256 from extras.js> [codes.json]
# <dir>/ex.json is the decoded window.__ex. Writes <dir>/extras.json, and prints the gift codes that aren't in Blue's HQ yet.
# codes.json: what docs (srv 'all', k 'codes') v holds now, from SQL. Without it, all the tracker's codes are printed.
# Caravans that aren't on the tracker any more (it keeps 30 days) stay out: Blue's HQ shows the same 30 days.
import hashlib, json, os, re, sys

d, want = sys.argv[1:3]
raw = open(os.path.join(d, 'ex.json'), 'rb').read()
got = hashlib.sha256(raw).hexdigest()
if got != want.lower():
    sys.exit(f'STOP: ex.json does not match the browser copy (sha256 {got[:12]} vs {want[:12]}). Nothing changed.')
x = json.loads(raw)
num = lambda v: isinstance(v, int) and not isinstance(v, bool)
for srv in ('376', '402'):
    v = x['srv'].get(srv) or sys.exit(f'STOP: nothing for {srv}. Nothing changed.')
    for t in v['trips']:
        if not (len(t) == 6 and num(t[0]) and t[0] > 1.7e9 and all(len(p) == 2 for w in t[4] for p in w)):
            sys.exit(f'STOP: {srv}: a caravan has the wrong shape. Nothing changed.')
    if any(len(r) != 5 or not re.fullmatch(r'\d{4}-\d\d-\d\d', r[0]) or not num(r[1]) or r[1] < 1e6 for r in v['hist']):
        sys.exit(f'STOP: {srv}: the might history has the wrong shape. Nothing changed.')
    if any(len(r) != 4 or not re.fullmatch(r'\d{4}-\d\d-\d\d', r[0]) for r in v['kvk']):
        sys.exit(f'STOP: {srv}: the KvK list has the wrong shape. Nothing changed.')
    n = sum(1 for t in v['trips'] for r in t[5] if r[3])
    print(f"{srv}: {len(v['trips'])} caravans ({n} plundered), {len(v['hist'])} days of might, {len(v['kvk'])} KvKs")
codes = [c for c in x.get('codes') or [] if re.fullmatch(r'[A-Za-z0-9]{3,40}', c)]
have = {}
if len(sys.argv) > 3:
    have = {r['c'].lower(): r for r in (json.load(open(sys.argv[3], encoding='utf-8')).get('rows') or [])}
new = [c for c in codes if c.lower() not in have]
if not codes:
    print('Gift codes: none found on the page (did it change?). Leave the list as it is.')
else:
    print('Gift codes to add:', json.dumps(new) if new else 'none')
    off = [r['c'] for k, r in have.items() if not r.get('gone') and k not in {c.lower() for c in codes}]
    if off:
        print('In the app but not on the tracker\'s working list (check before marking gone):', ', '.join(off))
with open(os.path.join(d, 'extras.json'), 'w', encoding='utf-8') as f:
    json.dump({'at': x['at'], **x['srv']}, f, ensure_ascii=False, separators=(',', ':'))
print('OK')
