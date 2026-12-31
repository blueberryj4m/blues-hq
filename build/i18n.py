# Makes site/i18n/<lang>.js (the ru/es/ja/fr/pt/zh words for Blue's HQ) from src/i18n.tsv.
# src/i18n.tsv: one line per English key: key<TAB>ru<TAB>es<TAB>ja<TAB>fr<TAB>pt<TAB>zh. Keys use {n} for numbers, {d} for days, {m} for months
# and {s} for a name; translations put them back as {n0} {n1} …, {d0} …, {m0} … (any order) and {s}. See src/p6.js.
# Leave a cell empty to keep that line in English. Run: python3 build/i18n.py
import json, os, re, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = open(os.path.join(root, 'src', 'i18n.tsv'), encoding='utf-8').read().rstrip('\n').split('\n')
head = rows[0].split('\t'); langs = head[1:]
D = {L: {} for L in langs}
for r in rows[1:]:
    c = r.split('\t'); k = c[0]
    cnt = {x: k.count('{%s}' % x) for x in 'ndm'}
    for L, v in zip(langs, c[1:]):
        if not v: continue
        for x, i in re.findall(r'\{([ndm])(\d)\}', v):
            if int(i) >= cnt[x]: sys.exit(f'{L}: {{{x}{i}}} is more than the key has: {k}')
        if re.search(r'\{[ndm]\}', v): sys.exit(f'{L}: write {{n0}}, not {{n}}, or the app shows it as is: {k}')
        if ('{s}' in v) != ('{s}' in k): sys.exit(f'{L}: {{s}} must match the key: {k}')
        D[L][k] = v
# one small file per language (site/i18n/<lang>.js), so a phone only downloads its own words
os.makedirs(os.path.join(root, 'site', 'i18n'), exist_ok=True)
for L in langs:
    js = '// Made by build/i18n.py from src/i18n.tsv. Do not edit here.\n(window.I18N = window.I18N || {})[' + json.dumps(L) + '] = ' + json.dumps(D[L], ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(root, 'site', 'i18n', L + '.js'), 'w', encoding='utf-8').write(js)
    print('site/i18n/' + L + '.js', len(D[L]), 'lines', len(js.encode()), 'bytes')
