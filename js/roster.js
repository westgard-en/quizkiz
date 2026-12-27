'use strict';
/* v2.0.2 (#5): {학생N} → 우리 반 이름. 명단은 이 브라우저 localStorage 에만 저장해요 */
const ROSTER_KEY = 'quizkiz.roster.v1';
const ROSTER_RE = /\{학생(\d+)\}/;
function rosterShuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function rosterLoad() {
  try { return JSON.parse(localStorage.getItem(ROSTER_KEY)) || []; } catch (e) { return []; }
}
function rosterText(text, map) {
  return text.replace(/\{학생(\d+)\}(?:\((은\/는|이\/가|을\/를|와\/과|아\/야)\)|\(이\)(?=[가는를랑]))?/g, function (m, n, pair) {
    const name = map[n], code = name.charCodeAt(name.length - 1) - 0xac00;
    const end = code >= 0 && code <= 11171 && code % 28 > 0;
    if (pair) {
      const p = pair.split('/');
      return name + p[(pair === '와/과') === end ? 1 : 0];
    }
    return name + (m.indexOf('(이)') >= 0 && end ? '이' : '');
  });
}
// 문항마다 다시 섞되, 지금까지 적게 나온 이름부터 골라 한 학생에게 몰리지 않게 해요
function rosterFill(quiz, names) {
  const used = names.map(function () { return 0; });
  const fill = function (part) {
    const nums = Array.from(new Set((JSON.stringify(part).match(/\{학생\d+\}/g) || []).map(function (s) { return s.replace(/\D/g, ''); })));
    const order = rosterShuffle(names.map(function (_, i) { return i; })).sort(function (a, b) { return used[a] - used[b]; });
    const picks = rosterShuffle(nums.map(function (_, i) { return order[i % order.length]; })), map = {};
    nums.forEach(function (n, i) { map[n] = names[picks[i]]; used[picks[i]]++; });
    const walk = function (v) {
      if (typeof v === 'string') return rosterText(v, map);
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(function (k) { o[k] = walk(v[k]); }); return o; }
      return v;
    };
    return walk(part);
  };
  const head = fill({ title: quiz.title || '', description: quiz.description || '' });
  return Object.assign({}, quiz, head, { questions: (quiz.questions || []).map(fill) });
}
function rosterButtonHTML(quiz, ref) {
  return ROSTER_RE.test(JSON.stringify(quiz || {})) ? '<button type="button" class="btn soft sm" data-roster="' + esc(ref) + '">👥 우리 반 이름 넣기</button>' : '';
}
function openRoster(ref) {
  const i = String(ref || '').indexOf(':'), id = String(ref || '').slice(i + 1);
  let quiz = null;
  if (ref) quiz = ref.slice(0, i) === 'repo' ? (repoQuizzes.find(function (r) { return r.key === id; }) || {}).quiz : library.quizzes.find(function (q) { return q.id === id; });
  const box = document.createElement('div');
  box.className = 'roster-back';
  box.innerHTML = '<div class="roster-box" role="dialog" aria-label="우리 반 이름"><b>👥 우리 반 이름</b>' +
    '<p>한 줄에 한 명씩, <b>성은 빼고 이름만</b> 적는 것을 권장해요. 명단은 이 기기에만 저장돼요.</p>' +
    '<textarea class="input" rows="8">' + esc(rosterLoad().join('\n')) + '</textarea>' +
    '<p class="roster-preview"></p>' +
    '<p>⚠️ 이름을 넣은 사본으로 실시간 수업을 열면 문제 속 이름이 수업 서버(Firebase)로 전송돼요.</p>' +
    '<button type="button" class="btn ghost sm" data-r="keep">명단 저장</button> <button type="button" class="btn ghost sm" data-r="clear">명단 비우기</button> ' +
    (quiz ? '<button type="button" class="btn ghost sm" data-r="mix">다시 섞기</button> <button type="button" class="btn soft sm" data-r="make">보관함에 사본 저장</button> ' : '') +
    '<button type="button" class="btn ghost sm" data-r="close">닫기</button></div>';
  document.body.appendChild(box);
  const area = box.querySelector('textarea'), preview = box.querySelector('.roster-preview');
  let result = null;
  const names = function () { return area.value.split('\n').map(function (s) { return s.trim().slice(0, 12); }).filter(Boolean); };
  const keep = function () { try { localStorage.setItem(ROSTER_KEY, JSON.stringify(names())); } catch (e) { toast('명단을 저장하지 못했어요.'); } };
  const mix = function () {
    if (!quiz) return;
    if (!names().length) { result = null; preview.textContent = '먼저 우리 반 이름을 등록해 주세요.'; return; }
    result = rosterFill(quiz, names());
    const at = (quiz.questions || []).findIndex(function (q) { return ROSTER_RE.test(JSON.stringify(q)); });
    preview.textContent = '미리보기: ' + (at < 0 ? result.title : result.questions[at].prompt);
  };
  area.oninput = mix;
  mix();
  box.onclick = function (e) {
    const act = e.target.dataset.r;
    if (act === 'close' || e.target === box) box.remove();
    else if (act === 'keep') { keep(); toast('명단을 이 기기에 저장했어요.'); }
    else if (act === 'clear') { area.value = ''; keep(); mix(); }
    else if (act === 'mix') mix();
    else if (act === 'make') {
      if (!result) { mix(); area.focus(); return; }
      keep();
      library.quizzes.push(makeQuizItem(Object.assign({}, result, { title: result.title + ' (우리 반)' })));
      saveLibrary(); renderLibraryPanel(); box.remove();
      toast('보관함에 우리 반 사본을 저장했어요.');
    }
  };
}
document.addEventListener('click', function (e) {
  const b = e.target.closest('[data-roster]');
  if (b) openRoster(b.dataset.roster);
});
