#!/usr/bin/env python3
"""quizzes/ 를 훑어 catalog.json(분류·개수)과 indexes/<분류>.json(목록)을 만들어요. 퀴즈 파일은 고치지 않아요.
분류: textbook/{과목}/{출판사}/{학년-학기}/u{단원}-{쪽}.json · theme/{주제}/*.json · 예전 평면 파일은 이름 앞부분"""
import glob, json, os, re, shutil

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'quizzes'))
LABELS = {'math': '수학', 'social': '사회', 'science': '과학', 'korean': '국어', 'english': '영어', 'safety': '안전교육'}
PUBLISHERS = ['미래엔', '아이스크림', '천재', '비상', '동아', '지학사', 'YBM', '금성', '교학사']

def entry(path):
    with open(path, encoding='utf-8') as h:
        d = json.load(h)
    p = path.split('/')
    name = os.path.basename(path)[:-5]
    e = {'id': name, 'file': path}
    for k in ('title', 'description', 'grade', 'subject', 'publisher', 'semester', 'unit', 'theme', 'difficulty', 'tags', 'archived'):
        if d.get(k):
            e[k] = d[k]
    e['count'] = len(d.get('questions') or [])
    if p[0] == 'textbook' and len(p) == 5:
        kind, cat = 'textbook', p[1]
        e.setdefault('publisher', p[2])
        e.setdefault('semester', p[3])
        m = re.match(r'u(\d+)', name)
        if m:
            e.setdefault('unit', int(m.group(1)))
    elif p[0] == 'theme' and len(p) >= 3:
        kind, cat = 'theme', p[1]
    else:
        cat = name.split('-')[0]
        kind = 'textbook' if cat in ('math', 'social', 'science', 'korean', 'english') else 'theme'
        cat = cat if cat in LABELS else 'etc'
        m = re.match(r'[a-z]+-(\d)-([12])-', name)
        if kind == 'textbook' and m:
            e.setdefault('semester', f'{m[1]}-{m[2]}')
            found = next((x for x in PUBLISHERS if x in d.get('description', '')), None)
            if found:
                e.setdefault('publisher', found)
    return kind, cat, e

old = set()
if os.path.isfile('catalog.json'):
    with open('catalog.json', encoding='utf-8') as h:
        old = {c['id'] for c in json.load(h)['categories']}
groups = {}
for f in sorted(glob.glob('**/*.json', recursive=True)):
    if f in ('index.json', 'catalog.json') or f.startswith('indexes/'):
        continue
    kind, cat, e = entry(f)
    groups.setdefault(f'{kind}-{cat}', (kind, cat, []))[2].append(e)

def dump(path, data):
    with open(path, 'w', encoding='utf-8') as h:
        json.dump(data, h, ensure_ascii=False, separators=(',', ':'))

shutil.rmtree('indexes', ignore_errors=True)
os.makedirs('indexes')
cats = []
for key, (kind, cat, items) in sorted(groups.items()):
    dump(f'indexes/{key}.json', {'quizzes': items})
    label = LABELS.get(cat) or items[0].get('subject') or cat
    cats.append({'id': key, 'kind': kind, 'label': label, 'count': len(items)})
    if old and key not in old:
        print(f'::warning::새 분류입니다, 맞나요? {key}')
dump('catalog.json', {'categories': cats})
print(', '.join(f"{c['label']} {c['count']}" for c in cats))
