'use strict';
/* v2.0.2 (#5) → v2.4.1: {학생N} → 우리 반 이름. 명단은 이 브라우저 localStorage 에만 저장해요
   ─ v2.4.1 수정 ─
   · 명단을 저장해도 수업에 반영되지 않던 문제: 이제 buildActiveQuestions(수업·로봇 추격 자유 속도·팀·혼자 반복·?solo=)와
     선생님 시작 화면(제목)에서 rosterApply* 가 자동으로 불려요.
   · 명단이 비었거나 {학생N} 수보다 짧으면 → 가상 이름 20종에서 중복 없이 무작위로 채워서 자동 치환해요
     ({학생1} 같은 중괄호가 문제에 그대로 보이는 일이 없어요).
   · v3.1.0 셔플 백: 명단이 {학생N} 자리 수보다 많아도(예: 25명 · {학생1}~{학생4}) 문제마다 주머니(bag)에서
     중복 없이 랜덤으로 꺼내 배정하고, 한 바퀴 다 쓰면 다시 섞어요 → 모든 학생이 골고루 나와요.
   · {학생1}(은/는) · (이/가) · (을/를) · (와/과) · (아/야) · (이) 받침 조사는 이름에 맞게 자동 보정. */
const ROSTER_KEY = 'quizkiz.roster.v1';
const ROSTER_RE = /\{학생(\d+)\}/;
const ROSTER_NUM_RE = /\{학생(\d+)\}/g;
const ROSTER_FAKE_NAMES = ['지민', '서준', '하윤', '도윤', '수아', '시우', '서연', '주원', '예은', '건우',
  '지우', '민준', '서윤', '하준', '지호', '윤서', '채원', '도현', '은우', '소율'];

function rosterCleanNames(names) {
  return (Array.isArray(names) ? names : []).map(function (s) { return String(s == null ? '' : s).trim().slice(0, 12); }).filter(Boolean);
}
function rosterLoad() {
  try { return rosterCleanNames(JSON.parse(localStorage.getItem(ROSTER_KEY)) || []); } catch (e) { return []; }
}
/* 퀴즈 안에서 가장 큰 {학생N} 번호 (없으면 0) */
function rosterMaxIndex(part) {
  let s = '';
  try { s = JSON.stringify(part || {}); } catch (e) { return 0; }
  let max = 0, m;
  const re = new RegExp(ROSTER_NUM_RE.source, 'g');
  while ((m = re.exec(s))) { const n = Number(m[1]); if (isFinite(n) && n > max) max = n; }
  return max;
}
/* 1번부터 maxN번까지 이름 목록 만들기 — 명단에 없는 번호는 가상 이름으로 중복 없이 채워요 */
function rosterResolveNames(names, maxN, rand) {
  const clean = rosterCleanNames(names);
  const n = Math.max(0, Math.floor(Number(maxN) || 0));
  const out = [];
  const used = {};
  for (let i = 0; i < n; i++) {
    const nm = clean[i] || '';
    out.push(nm);
    if (nm) used[nm] = true;
  }
  const rnd = typeof rand === 'function' ? rand : Math.random;
  const pool = ROSTER_FAKE_NAMES.filter(function (x) { return !used[x]; });
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  let pi = 0;
  for (let i = 0; i < n; i++) {
    if (out[i]) continue;
    out[i] = pi < pool.length ? pool[pi++] : ('친구' + (i + 1));
  }
  return out;
}
function rosterText(text, map) {
  return String(text == null ? '' : text).replace(/\{학생(\d+)\}(?:\((은\/는|이\/가|을\/를|와\/과|아\/야)\)|\(이\))?/g, function (m, num, pair) {
    const key = String(Number(num));
    const name = (map && map[key] != null && map[key] !== '') ? map[key] : ('친구' + key);
    const code = name.charCodeAt(name.length - 1) - 0xac00;
    const end = code >= 0 && code <= 11171 && code % 28 > 0;
    if (pair) {
      const p = pair.split('/');
      return name + p[(pair === '와/과') === end ? 1 : 0];
    }
    return name + (m.indexOf('(이)') >= 0 && end ? '이' : '');
  });
}
/* ── v3.1.0: 셔플 백(Shuffle Bag) — {학생N} 이름 배정 ──
   명단 전체를 무작위로 섞은 주머니(bag)에서 문제마다 필요한 만큼 이름을 꺼내요.
   · 한 문제 안에서는 같은 이름이 두 번 나오지 않아요(중복 없음).
   · 주머니가 비면(= 전원이 한 번씩 나온 뒤) 명단을 다시 섞어 새로 채워요 → 모든 학생이 골고루 나와요.
   · 명단이 비었거나 문제의 자리 수보다 적으면 기존처럼 가상 이름 20종에서 중복 없이 채워요. */
function rosterShuffleWith(arr, rnd) {
  const a = arr.slice();
  const r = typeof rnd === 'function' ? rnd : Math.random;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
/* 한 단위(문제 하나·제목 한 줄) 안에 쓰인 {학생N} 번호들을 오름차순·중복 제거로 모아요 */
function rosterNumsIn(unit) {
  let s = '';
  try { s = JSON.stringify(unit == null ? '' : unit); } catch (e) { return []; }
  const out = [];
  const re = new RegExp(ROSTER_NUM_RE.source, 'g');
  let m;
  while ((m = re.exec(s))) { const n = Number(m[1]); if (isFinite(n) && n >= 1 && out.indexOf(n) < 0) out.push(n); }
  return out.sort(function (a, b) { return a - b; });
}
/* 주머니에서 nums 에 배정할 이름을 뽑아 map({ '1': '이름', ... })을 돌려줘요. bag 은 호출 사이에 이어지는 배열(주머니) */
function rosterDrawMap(cleanNames, nums, bag, rnd) {
  const distinct = [];
  cleanNames.forEach(function (n) { if (n && distinct.indexOf(n) < 0) distinct.push(n); });
  const used = {}, picked = [];
  const wantReal = Math.min(nums.length, distinct.length);
  let guard = 0;
  while (picked.length < wantReal && guard < 5000) {
    guard++;
    if (!bag.length) {
      const fresh = rosterShuffleWith(distinct, rnd);
      for (let i = 0; i < fresh.length; i++) bag.push(fresh[i]);
    }
    const nm = bag.shift();
    if (!nm || used[nm]) continue;   // 한 문제 안 중복은 건너뛰고 주머니에서 다음 이름을 꺼내요
    used[nm] = true; picked.push(nm);
  }
  if (picked.length < nums.length) {
    // 명단이 부족할 때: 기존 가상 이름 20종 폴백 (중복 없이)
    const pool = ROSTER_FAKE_NAMES.filter(function (x) { return !used[x]; });
    const shuffled = rosterShuffleWith(pool, rnd);
    let pi = 0;
    while (picked.length < nums.length) {
      picked.push(pi < shuffled.length ? shuffled[pi++] : ('친구' + (picked.length + 1)));
    }
  }
  const map = {};
  nums.forEach(function (n, i) { map[String(n)] = picked[i]; });
  return map;
}
/* 퀴즈(문제·제목·해설 등 모든 문자열)에 이름을 매핑 — v3.1.0: 문제마다 셔플 백에서 새로 꺼내요 */
function rosterFill(quiz, names, opts) {
  const o = opts || {};
  const part = quiz || {};
  const maxN = rosterMaxIndex(part);
  if (!maxN) return part;
  const clean = rosterCleanNames(names != null ? names : rosterLoad());
  const rnd = (typeof o.rand === 'function') ? o.rand : Math.random;
  const bag = Array.isArray(o.bag) ? o.bag : [];
  const walkWithMap = function (v, map) {
    if (typeof v === 'string') return rosterText(v, map);
    if (Array.isArray(v)) return v.map(function (x) { return walkWithMap(x, map); });
    if (v && typeof v === 'object') { const out = {}; Object.keys(v).forEach(function (k) { out[k] = walkWithMap(v[k], map); }); return out; }
    return v;
  };
  const fillUnit = function (unit) {
    const nums = rosterNumsIn(unit);
    if (!nums.length) return unit;
    return walkWithMap(unit, rosterDrawMap(clean, nums, bag, rnd));
  };
  // 퀴즈 한 벌이면 문제 하나하나가 독립된 단위 (제목·설명은 한 단위)
  if (part && typeof part === 'object' && Array.isArray(part.questions)) {
    const out = {};
    Object.keys(part).forEach(function (k) {
      out[k] = (k === 'questions') ? part.questions.map(fillUnit) : fillUnit(part[k]);
    });
    return out;
  }
  if (Array.isArray(part)) return part.map(fillUnit);
  return fillUnit(part);
}
/* 퀴즈 한 벌(제목·설명·문제)에 자동 적용 — {학생N} 이 없으면 원본 그대로 */
function rosterApplyQuiz(quiz) { return ROSTER_RE.test(JSON.stringify(quiz || {})) ? rosterFill(quiz, rosterLoad()) : quiz; }
/* 문제 배열에 자동 적용 (buildActiveQuestions 에서 호출) */
function rosterApplyQuestions(list) { return (Array.isArray(list) && ROSTER_RE.test(JSON.stringify(list))) ? rosterFill(list, rosterLoad()) : list; }
/* 제목·설명 같은 한 줄 문자열에 자동 적용 */
function rosterApplyText(text) { return (typeof text === 'string' && ROSTER_RE.test(text)) ? rosterFill({ t: text }, rosterLoad()).t : text; }
function rosterButtonHTML(quiz, ref) {
  return ROSTER_RE.test(JSON.stringify(quiz || {})) ? '<button type="button" class="btn soft sm" data-roster="' + esc(ref) + '">👥 우리 반 이름 넣기</button>' : '';
}
/* 저장된 인원수 + 매핑 미리보기 문구 — 예: 저장 4명 · 1번 지민 → {학생1} · 2번 서준 → {학생2} */
function rosterMappingText(names, maxN, rand) {
  const clean = rosterCleanNames(names);
  const mx = Math.floor(Number(maxN) || 0);
  if (!clean.length && !mx) return '저장된 이름 0명 · 비워 두어도 수업에선 가상 이름 20종으로 자동으로 채워요';
  const n = Math.max(clean.length, mx, 1);
  const list = rosterResolveNames(clean, Math.min(n, 20), rand);
  const shown = list.slice(0, 8).map(function (nm, i) { return (i + 1) + '번 ' + nm + ' → {학생' + (i + 1) + '}'; });
  let txt = '저장된 이름 ' + clean.length + '명 · ' + shown.join(' · ');
  if (n > 8) txt += ' …외 ' + (n - 8) + '명';
  if (clean.length < n) txt += ' (빈 번호 ' + (n - clean.length) + '개는 가상 이름으로 자동)';
  return txt;
}
function openRoster(ref) {
  const i = String(ref || '').indexOf(':'), id = String(ref || '').slice(i + 1);
  let quiz = null;
  if (ref) quiz = ref.slice(0, i) === 'repo' ? (repoQuizzes.find(function (r) { return r.key === id; }) || {}).quiz : library.quizzes.find(function (q) { return q.id === id; });
  const box = document.createElement('div');
  box.className = 'roster-back';
  box.innerHTML = '<div class="roster-box" role="dialog" aria-label="우리 반 이름"><b>👥 우리 반 이름</b>' +
    '<p>한 줄에 한 명씩, <b>성은 빼고 이름만</b> 적는 것을 권장해요. 1번째 줄이 <b>{학생1}</b>, 2번째 줄이 <b>{학생2}</b> 예요. 명단은 이 기기에만 저장돼요.</p>' +
    '<textarea class="input" rows="8" aria-label="우리 반 이름 목록">' + esc(rosterLoad().join('\n')) + '</textarea>' +
    '<p class="roster-count" id="roster-count" aria-live="polite"></p>' +
    '<p class="roster-preview"></p>' +
    '<p>💡 명단을 비워 두거나 이름이 모자라면 자연스러운 가상 이름으로 채워요. 이름을 넣은 사본으로 실시간 수업을 열면 문제 속 이름이 수업 서버(Firebase)로 전송돼요.</p>' +
    '<button type="button" class="btn ghost sm" data-r="keep">명단 저장</button> <button type="button" class="btn ghost sm" data-r="clear">명단 비우기</button> ' +
    (quiz ? '<button type="button" class="btn ghost sm" data-r="mix">다시 섞기</button> <button type="button" class="btn soft sm" data-r="make">보관함에 사본 저장</button> ' : '') +
    '<button type="button" class="btn ghost sm" data-r="close">닫기</button></div>';
  document.body.appendChild(box);
  const area = box.querySelector('textarea'), preview = box.querySelector('.roster-preview'), countEl = box.querySelector('#roster-count');
  let result = null;
  const names = function () { return rosterCleanNames(String(area.value || '').split(/\r?\n/)); };
  const keep = function () { try { localStorage.setItem(ROSTER_KEY, JSON.stringify(names())); } catch (e) { toast('명단을 저장하지 못했어요.'); } };
  const refreshInfo = function () {
    if (!countEl) return;
    const list = names();
    const mx = quiz ? Math.max(rosterMaxIndex(quiz), list.length) : 0;
    countEl.innerHTML = '✅ ' + esc(rosterMappingText(list, mx));
  };
  const mix = function () {
    refreshInfo();
    if (!quiz) return;
    const list = names();
    result = rosterFill(quiz, list);
    const at = (quiz.questions || []).findIndex(function (q) { return ROSTER_RE.test(JSON.stringify(q)); });
    preview.textContent = '미리보기: ' + (at < 0 ? (result.title || '') : (result.questions[at].prompt || ''));
  };
  area.oninput = mix;
  mix();
  box.onclick = function (e) {
    const act = e.target.dataset.r;
    if (act === 'close' || e.target === box) box.remove();
    else if (act === 'keep') { keep(); mix(); toast('명단 ' + names().length + '명을 이 기기에 저장했어요. 수업을 시작하면 바로 반영돼요.'); }
    else if (act === 'clear') { area.value = ''; keep(); result = null; if (preview) preview.textContent = ''; mix(); toast('명단을 비웠어요. 수업에선 가상 이름으로 자동 채워요.'); }
    else if (act === 'mix') mix();
    else if (act === 'make') {
      if (!result) mix();
      keep();
      library.quizzes.push(makeQuizItem(Object.assign({}, result, { title: (result.title || quiz.title || '퀴즈') + ' (우리 반)' })));
      saveLibrary(); renderLibraryPanel(); box.remove();
      toast('보관함에 우리 반 사본을 저장했어요.');
    }
  };
}
document.addEventListener('click', function (e) {
  const b = e.target.closest('[data-roster]');
  if (b) openRoster(b.dataset.roster);
});
