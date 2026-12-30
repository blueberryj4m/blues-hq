# Puts the squads from squads.js into the two rosters the daily build reads.
# python3 -I squads.py <inDir> <sha256 from window.__sqInfo>
# inDir holds sq.json (the decoded window.__sq) and roster376.json / roster402.json (HQ db roster/<srv>, fresh db_get lines).
# Writes the new roster<srv>.json there (the old ones stay as roster<srv>.old.json) and <inDir>/hq-roster/<srv>.json for db_write_files.
# A player the tracker didn't answer for, or who comes back with no heroes at all, keeps the squads we already had.
import hashlib, json, os, sys

ind, want = sys.argv[1:3]
raw = open(os.path.join(ind, 'sq.json'), 'rb').read()
got = hashlib.sha256(raw).hexdigest()
if got != want.lower():
    sys.exit(f'STOP: sq.json does not match the browser copy (sha256 {got[:12]} vs {want[:12]}). Nothing changed.')
new = json.loads(raw)


def roster(srv):
    d = json.loads(open(os.path.join(ind, f'roster{srv}.json'), encoding='utf-8').read().strip().splitlines()[-1])
    return d.get('data', d) if isinstance(d, dict) else sys.exit(f'STOP: roster{srv}.json has the wrong shape. Nothing changed.')


def heroes(sq):
    return {h[0]: h for q in sq or [] if len(q) > 4 for h in q[4]}


done = {}
for srv in ('376', '402'):
    n, o = new.get(srv) or {}, roster(srv)
    rows = n.get('members') or []
    if len(rows) < 40 or any(not isinstance(r, list) or len(r) != 12 for r in rows):
        sys.exit(f'STOP: {srv} has {len(rows)} rows or rows of the wrong shape (tracker hiccup?). Nothing changed.')
    old = {str(m[0]): m for m in o['members']}
    kept = up = first = 0
    for r in rows:
        was = old.get(str(r[0]))
        if not heroes(r[11]):
            r[11] = was[11] if was else (r[11] or [])
            kept += bool(was and heroes(was[11]))
        elif not was or not heroes(was[11]):
            first += 1
        elif r[11] != was[11]:
            up += 1
    if kept > len(rows) / 2:
        sys.exit(f'STOP: {srv}: the tracker gave no heroes for {kept} of {len(rows)} players we have squads for. Nothing changed.')
    n['heroes'] = {**o.get('heroes', {}), **n['heroes']}
    done[srv] = n
    print(f'{srv}: {len(rows)} members, {up} squads changed, {first} shown for the first time, {kept} kept from before')
os.makedirs(os.path.join(ind, 'hq-roster'), exist_ok=True)
for srv, n in done.items():
    p = os.path.join(ind, f'roster{srv}.json')
    os.replace(p, os.path.join(ind, f'roster{srv}.old.json'))
    for f in (p, os.path.join(ind, 'hq-roster', srv + '.json')):
        with open(f, 'w', encoding='utf-8') as fh:
            json.dump(n, fh, ensure_ascii=False, separators=(',', ':'))
print('OK')
