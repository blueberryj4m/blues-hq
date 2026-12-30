# Daily rebuild of the members app's data.js, once the inputs are gathered (see README "Daily update").
# python3 -I daily.py <inDir> <sha256 of lists.json, or - when the tracker couldn't be reached>
# inDir holds: roster376.json, roster402.json (HQ db roster/<srv>, db_get lines are fine), den.html, prsm.html (old leadership pages: optional now),
# hq.html (Blue's HQ page), posts376.json, posts402.json (HQ db posts/<srv>, optional), lists.json (today's member lists, optional).
# Writes dist/data.js, private/logins.json (old one kept as private/logins-prev.json) and private/hist.json. Never deletes a login.
import hashlib, json, os, shutil, subprocess, sys

ROOT = '/mnt/project-files/alliance-app'
if sys.argv[1:2] == ['--synced']:
    # run after members-pending.sql went into Supabase without an error
    shutil.copy(os.path.join(ROOT, 'private/members-next.json'), os.path.join(ROOT, 'private/members-synced.json'))
    open(os.path.join(ROOT, 'private/members-pending.sql'), 'w').close()
    sys.exit('SYNCED')
ind, hl = sys.argv[1:3]
lp = os.path.join(ind, 'lists.json')
if hl != '-':
    got = hashlib.sha256(open(lp, 'rb').read()).hexdigest()
    if got != hl.lower():
        sys.exit(f'STOP: lists.json does not match the browser copy (sha256 {got[:12]} vs {hl[:12]}). Nothing changed.')
    L = json.load(open(lp))
    for s in ('376', '402'):
        rows = (L.get(s) or {}).get('rows') or []
        if len(rows) < 40 or any(len(r) not in (7, 9) for r in rows):
            sys.exit(f'STOP: lists.json {s} has {len(rows)} rows or rows of the wrong shape (tracker hiccup?). Nothing changed.')
elif os.path.exists(lp):
    os.remove(lp)
for f in ('roster376.json', 'roster402.json'):  # leaders' Caravan/Elixir record lives in Supabase now: members get it live from the server
    if not os.path.exists(os.path.join(ind, f)):
        sys.exit(f'STOP: {f} missing from {ind}. Nothing changed.')
shutil.copy(os.path.join(ROOT, 'private/logins.json'), os.path.join(ind, 'logins.json'))
for f in ('roles.json', 'notes.json'):
    if os.path.exists(os.path.join(ROOT, 'config', f)):
        shutil.copy(os.path.join(ROOT, 'config', f), os.path.join(ind, f))
if os.path.exists(os.path.join(ROOT, 'private/members-synced.json')):
    shutil.copy(os.path.join(ROOT, 'private/members-synced.json'), os.path.join(ind, 'members-synced.json'))
if os.path.exists(os.path.join(ROOT, 'private/hist.json')):
    shutil.copy(os.path.join(ROOT, 'private/hist.json'), os.path.join(ind, 'hist.json'))
ex, kept = os.path.join(ind, 'extras.json'), os.path.join(ROOT, 'private/extras.json')  # caravans, might history, past KvKs (step 2e)
if not os.path.exists(ex) and os.path.exists(kept):
    shutil.copy(kept, ex)
    print('EXTRAS from the last run (step 2e was skipped)')
out = os.path.join(ind, 'out')
r = subprocess.run(['node', os.path.join(ROOT, 'build/build.mjs'), ind, out], capture_output=True, text=True)
if r.returncode:
    sys.exit('STOP: build failed: ' + (r.stderr or r.stdout)[-1500:])
print(r.stdout.strip())
rep = json.load(open(os.path.join(out, 'report.json')))
old = json.load(open(os.path.join(ROOT, 'private/logins.json')))
new = json.load(open(os.path.join(out, 'logins.json')))
lost = [u for u in old['users'] if u not in new['users'] or new['users'][u]['pin'] != old['users'][u]['pin']]
if lost:
    sys.exit('STOP: the new login list would drop or change PINs for ' + ', '.join(lost[:10]) + '. Nothing changed.')
shutil.copy(os.path.join(ROOT, 'private/logins.json'), os.path.join(ROOT, 'private/logins-prev.json'))
shutil.copy(os.path.join(out, 'logins.json'), os.path.join(ROOT, 'private/logins.json'))
shutil.copy(os.path.join(out, 'hist.json'), os.path.join(ROOT, 'private/hist.json'))
shutil.copy(os.path.join(out, 'data.js'), os.path.join(ROOT, 'dist/data.js'))
if os.path.exists(ex):
    shutil.copy(ex, kept)
print('DATA_SHA256', hashlib.sha256(open(os.path.join(ROOT, 'dist/data.js'), 'rb').read()).hexdigest())
# Blue's HQ on GitHub: sealed site data + version file, and the members rows Supabase needs
if os.path.exists(os.path.join(out, 'site/data.js')):
    os.makedirs(os.path.join(ROOT, 'site-dist'), exist_ok=True)
    for f in ('data.js', 'ver.json'):
        shutil.copy(os.path.join(out, 'site', f), os.path.join(ROOT, 'site-dist', f))
    shutil.copy(os.path.join(out, 'members.sql'), os.path.join(ROOT, 'private/members-pending.sql'))
    shutil.copy(os.path.join(out, 'members-synced.json'), os.path.join(ROOT, 'private/members-next.json'))
    print('SITE_SHA256', hashlib.sha256(open(os.path.join(ROOT, 'site-dist/data.js'), 'rb').read()).hexdigest())
    print('PUSHES', rep.get('pushes', 0), 'MEMBER_ROWS', rep.get('memberRows', 0))
print('NEW', ', '.join(rep['made']) or '-')
print('LEFT', ', '.join(rep['left']) or '-')
print('BACK', ', '.join(rep['back']) or '-')
print('RENAMED', '; '.join(f'{u}: {a} -> {b}' for u, a, b in rep['renamed']) or '-')
