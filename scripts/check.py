#!/usr/bin/env python3
"""배포 전 점검: JS 구문 + 퀴즈 JSON. 사용: python3 scripts/check.py (실패하면 종료 코드 1)"""
import glob, json, os, shutil, subprocess, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
TYPES = {'mc', 'choice', 'ox', 'short', 'blank', 'order', 'match', 'present'}
LEVELS = {'쉬움', '기초', '기본', '보통', '응용', '심화'}
errors = []

try:
    import quickjs
except ImportError:
    quickjs = None
    if not shutil.which('node'):
        sys.exit('quickjs(pip install quickjs) 또는 node 가 필요해요')

js_files = sorted(glob.glob('*.js') + glob.glob('js/**/*.js', recursive=True) + glob.glob('minigames/*.js'))
for f in js_files:
    if quickjs:
        try:  # 함수로 감싸 실행 없이 구문만 확인
            quickjs.Context().eval('(function(){\n' + open(f, encoding='utf-8').read() + '\n})')
        except quickjs.JSException as e:
            errors.append(f'{f}: {e}')
    else:
        r = subprocess.run(['node', '--check', f], capture_output=True, text=True)
        if r.returncode:
            errors.append(f'{f}: {r.stderr.strip()}')

def load(f):
    try:
        with open(f, encoding='utf-8') as h:
            return json.load(h)
    except (OSError, ValueError) as e:
        errors.append(f'{f}: {e}')

quiz_files = sorted(f for f in glob.glob('quizzes/**/*.json', recursive=True)
                    if f != 'quizzes/index.json' and f != 'quizzes/catalog.json' and not f.startswith('quizzes/indexes/'))
for f in quiz_files:
    d = load(f)
    if d is None:
        continue
    if not isinstance(d, dict) or not str(d.get('title', '')).strip() or not d.get('questions'):
        errors.append(f'{f}: title 과 questions 가 필요해요')
        continue
    if d.get('difficulty') and d['difficulty'] not in LEVELS:
        errors.append(f"{f}: 알 수 없는 difficulty {d['difficulty']}")
    for n, q in enumerate(d['questions'], 1):
        if q.get('type') not in TYPES:
            errors.append(f"{f} #{n}: 알 수 없는 type {q.get('type')}")
        if not str(q.get('question') or q.get('prompt') or '').strip():
            errors.append(f'{f} #{n}: 문제 문장이 비었어요')

index = load('quizzes/index.json') or {}
for e in (index.get('quizzes', []) if isinstance(index, dict) else index):
    if not os.path.isfile(os.path.join('quizzes', str(e.get('file', '')))):
        errors.append(f"index.json: 파일 없음 {e.get('file')}")

print('\n'.join(errors))
print(f'JS {len(js_files)}개 · 퀴즈 {len(quiz_files)}개 · 오류 {len(errors)}건 ({"QuickJS" if quickjs else "node"})')
sys.exit(1 if errors else 0)
