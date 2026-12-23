# Remakes each alliance's two-week event schedule picture for Blue's HQ (Events tab, last card "🗓️ Event schedule").
# Blue, 23 Dec 2026: "can u put these schedules (and change them with updates) on the event page pls at the end? so we can save them"
# Usage: python3 -I build/schedpics.py <site dir> [make.mjs]
# Writes <site dir>/art/schedule-376.jpg and schedule-402.jpg (1080 px, shown in the app) and schedule-<srv>-full.jpg (2160 px, to save).
# The pictures come from her HQ calendar (alliance-app/site/hq.html, events()) through schedule-pics/source/make.mjs, starting this
# week's Monday (server time), so the dates roll on by themselves. The daily refresh runs it before pushing the site (README step 6b).
import pathlib, subprocess, sys, tempfile, datetime, hashlib, json, re
from PIL import Image

app = pathlib.Path(__file__).resolve().parent.parent                       # alliance-app
site = pathlib.Path(sys.argv[1]).resolve()
make = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else app.parent / 'schedule-pics' / 'source' / 'make.mjs'
now = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=2)   # server time is UTC-2
monday = (now.date() - datetime.timedelta(days=now.weekday())).isoformat()
with tempfile.TemporaryDirectory() as tmp:
    r = subprocess.run(['node', str(make), str(app / 'site' / 'hq.html'), str(app / 'site' / 'lead.js'), tmp, monday], capture_output=True, text=True)
    if r.returncode:
        sys.exit('STOP schedule pictures: ' + (r.stderr or r.stdout)[-600:])
    (site / 'art').mkdir(parents=True, exist_ok=True)
    for al, srv in (('DEN', '376'), ('PRSM', '402')):
        im = Image.open(pathlib.Path(tmp) / f'{al}-event-schedule.png').convert('RGB')
        im.save(site / 'art' / f'schedule-{srv}-full.jpg', quality=86, progressive=True)
        im.resize((1080, round(im.size[1] * 1080 / im.size[0])), Image.LANCZOS).save(site / 'art' / f'schedule-{srv}.jpg', quality=84, progressive=True)
        print(f'SCHEDPIC {srv} {al} from {monday} {im.size[0]}x{im.size[1]}')
    # art/schedule.json: a fingerprint of what each picture says (make.mjs prints each alliance's schedule as text). The server's hourly
    # check posts a new picture in the alliance's Discord schedule thread only when this changes (Blue, 23 Dec), not for every rebuild.
    blocks, cur = {}, None
    for line in r.stdout.splitlines():
        m = re.match(r'^(DEN|PRSM) ', line)
        if m: cur = m.group(1); blocks[cur] = []
        if cur and 'event-schedule.png' not in line: blocks[cur].append(line)  # not the temp file's path
    look = hashlib.sha256(make.read_bytes()).hexdigest()  # a change to the picture's layout or fixed lines counts too
    sig = {srv: {'sig': hashlib.sha256(('\n'.join(blocks.get(al, [])) + look).encode()).hexdigest(), 'from': monday} for al, srv in (('DEN', '376'), ('PRSM', '402'))}
    if any(not blocks.get(al) for al in ('DEN', 'PRSM')): sys.exit('STOP schedule pictures: make.mjs printed no schedule text')
    (site / 'art' / 'schedule.json').write_text(json.dumps(sig))
    print('SCHEDSIG', json.dumps(sig))
