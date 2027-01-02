# UnU HQ's daily data update, once the inputs are gathered (see unu/README.md "Daily update").
# python3 -I daily.py <inDir> <sha256 of lists.json from pull.js>
# inDir holds: lists.json (UnU's tracker list), members.json (export.sql), look.json and opp.json (optional), hq.html (optional, event times).
# Writes ROOT/site-dist/{data.js, ver.json, xguides.json} for the site's unu/ folder and ROOT/private/members-pending.sql for Supabase.
# Never deletes a login and never changes a PIN or a role: the R5 owns logins. A line starting STOP means nothing changed.
import hashlib, json, os, shutil, subprocess, sys

ROOT = os.environ.get('UNU_ROOT', '/mnt/project-files/alliance-app/unu')
if sys.argv[1:2] == ['--synced']:
    # run after members-pending.sql went into Supabase without an error
    open(os.path.join(ROOT, 'private/members-pending.sql'), 'w').close()
    sys.exit('SYNCED')
ind, hl = sys.argv[1:3]
lp = os.path.join(ind, 'lists.json')
if not os.path.exists(lp):
    sys.exit('STOP: lists.json missing (tracker not reached?). Nothing changed.')
got = hashlib.sha256(open(lp, 'rb').read()).hexdigest()
if got != hl.lower():
    sys.exit(f'STOP: lists.json does not match the browser copy (sha256 {got[:12]} vs {hl[:12]}). Nothing changed.')
rows = (json.load(open(lp)).get('376') or {}).get('rows') or []
if len(rows) < 10 or any(len(r) not in (7, 9) for r in rows):
    sys.exit(f'STOP: lists.json has {len(rows)} rows or rows of the wrong shape (tracker hiccup?). Nothing changed.')
mem = json.load(open(os.path.join(ind, 'members.json')))
if not isinstance(mem, list):
    sys.exit('STOP: members.json is not a list. Nothing changed.')
if not os.path.exists(os.path.join(ind, 'hq.html')) and os.path.exists(os.path.join(ROOT, 'build/hq.html')):
    shutil.copy(os.path.join(ROOT, 'build/hq.html'), os.path.join(ind, 'hq.html'))  # event times for the push plan (the shared calendar code)
hist = os.path.join(ROOT, 'private/hist.json')
if os.path.exists(hist):
    shutil.copy(hist, os.path.join(ind, 'hist.json'))
out = os.path.join(ind, 'out')
env = dict(os.environ, UNU_MASTER=os.path.join(ROOT, 'private/master.key'))
r = subprocess.run(['node', os.path.join(ROOT, 'build/build.mjs'), ind, out], capture_output=True, text=True, env=env)
if r.returncode:
    sys.exit('STOP: build failed: ' + (r.stderr or r.stdout)[-1500:])
print(r.stdout.strip())
rep = json.load(open(os.path.join(out, 'report.json')))
active = sum(1 for m in mem if m.get('active') and (m.get('uids') or {}).get('376'))
if active >= 10 and len(rep['left']) > active * 0.3:
    sys.exit(f"STOP: {len(rep['left'])} of {active} players would be switched off at once (tracker hiccup?). Nothing changed.")
sql = open(os.path.join(out, 'members.sql')).read()
if any(w in sql.lower() for w in ('delete ', 'drop ', 'truncate ', 'pin_hash')):
    sys.exit('STOP: members.sql has something it should never have. Nothing changed.')
os.makedirs(os.path.join(ROOT, 'site-dist'), exist_ok=True)
os.makedirs(os.path.join(ROOT, 'private'), exist_ok=True)
for f in ('data.js', 'ver.json'):
    shutil.copy(os.path.join(out, 'site', f), os.path.join(ROOT, 'site-dist', f))
xg = '/mnt/project-files/guides/external-guides.json'  # shared with Blue's HQ: the External guides tab
if os.path.exists(xg):
    json.load(open(xg))  # must parse
    shutil.copy(xg, os.path.join(ROOT, 'site-dist', 'xguides.json'))
shutil.copy(os.path.join(out, 'members.sql'), os.path.join(ROOT, 'private/members-pending.sql'))
shutil.copy(os.path.join(out, 'hist.json'), hist)
# Caravan player list for the leaders' record: one SQL line to run with execute_sql (light: no squad pulls, so sq is null).
# Server time is UTC-2 (01:45 UTC = 23:45 server), so the server date is today's UTC date minus 2 hours.
import datetime
sday = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=2)).strftime('%Y-%m-%d')
car = json.dumps([[r[0], r[1], r[2], r[3], r[5], None] for r in rows], ensure_ascii=False)
assert '$R$' not in car
open(os.path.join(ind, 'car-merge.sql'), 'w', encoding='utf-8').write(f"select private.unu_lead_merge($R${car}$R$::jsonb, '{sday}');\n")
print('CARAVAN_SQL', os.path.join(ind, 'car-merge.sql'), len(rows), 'rows, server date', sday)
print('SITE_SHA256', hashlib.sha256(open(os.path.join(ROOT, 'site-dist/data.js'), 'rb').read()).hexdigest())
print('PUSHES', rep.get('pushes', 0), 'MEMBER_CHANGES', rep.get('memberChanges', 0))
print('NEW', ', '.join(rep['made']) or '-')
print('LEFT', ', '.join(rep['left']) or '-')
print('BACK', ', '.join(rep['back']) or '-')
print('LINKED', ', '.join(rep['linked']) or '-')
print('RENAMED', '; '.join(f'{u}: {a} -> {b}' for u, a, b in rep['renamed']) or '-')
