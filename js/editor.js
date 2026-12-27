/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/editor.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 퀴즈 편집기 · 퀴즈 불러오기/저장
   · 문제 목록/추가/삭제 · 유형별 편집 폼(선택형·OX·선잇기·서술·빈칸·발표·순서) · 이미지/YouTube 미리보기
   · 자동 저장 · JSON 내보내기/가져오기 · 샘플 퀴즈 복원 · loadDefaultQuiz
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ═════════════════════════ 문제 편집기 ═════════════════════════ */
function enterEditor() {
  showScreen('editor');
  audio.setBgmAllowed(true);
  if (!E.selectedId || !state.quiz.questions.some(function (q) { return q.id === E.selectedId; })) {
    E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
  }
  renderEditorAll();
}

function getSelectedQuestion() {
  return state.quiz.questions.find(function (q) { return q.id === E.selectedId; }) || null;
}
function selectedIndex() {
  return state.quiz.questions.findIndex(function (q) { return q.id === E.selectedId; });
}

function setSaveChip(text, saved) {
  const chip = $('#editor-save-chip');
  if (!chip) return;
  chip.textContent = text;
  chip.classList.toggle('saved', !!saved);
}

function saveQuizNow() {
  writeActiveQuizKey();
  persistActiveQuiz();
}
function scheduleSaveQuiz() {
  setSaveChip('저장 중…', false);
  clearTimeout(E.saveTimer);
  E.saveTimer = setTimeout(function () { saveQuizNow(); setSaveChip('저장됨 ✓', true); renderEditorSwitcher(); }, 350);
}
function flushEditorSave() {
  clearTimeout(E.saveTimer);
  saveQuizNow();
  setSaveChip('저장됨 ✓', true);
}

function renderEditorAll() {
  const t = $('#editor-quiz-title'), d = $('#editor-quiz-desc');
  if (t) t.value = state.quiz.title || '';
  if (d) d.value = state.quiz.description || '';
  const tg = $('#editor-quiz-tags');
  if (tg && document.activeElement !== tg) tg.value = parseTags(state.quiz.tags).join(', ');
  const gSel = $('#editor-quiz-grade');
  if (gSel) gSel.value = GRADES.indexOf(state.quiz.grade || '') >= 0 ? state.quiz.grade : '';
  const dSel = $('#editor-quiz-difficulty');
  if (dSel) dSel.value = DIFFICULTIES.indexOf(state.quiz.difficulty || '') >= 0 ? state.quiz.difficulty : '';
  renderEditorSwitcher();
  renderEditorList();
  renderEditorForm();
  setSaveChip('저장됨 ✓', true);
}

function renderEditorList() {
  const list = $('#editor-list');
  if (!list) return;
  const qs = state.quiz.questions;
  const cnt = $('#editor-count');
  if (cnt) cnt.textContent = qs.length + '개';
  if (!qs.length) {
    list.innerHTML = '<div class="empty-state">문제가 없어요.<br>아래 버튼으로 문제를 추가해 보세요.</div>';
    return;
  }
  list.innerHTML = qs.map(function (q, i) {
    const active = q.id === E.selectedId;
    const badges = [];
    if (safeImageUrl(q.image) || safeImageUrl(q.explanationImage)) badges.push('<span class="item-media" title="이미지 있음">🖼️</span>');
    if (parseYoutube(q.youtubeUrl) || parseYoutube(q.explanationYoutubeUrl)) badges.push('<span class="item-media" title="유튜브 있음">▶️</span>');
    return '<button type="button" class="editor-item' + (active ? ' active' : '') + '" data-eid="' + esc(q.id) + '">' +
      '<span class="item-num">' + (i + 1) + '</span>' +
      '<span class="item-main">' +
      '<span class="item-top"><span class="type-pill sm' + (q.type === 'ox' ? ' ox' : (q.type !== 'choice' ? ' ' + q.type : '')) + '">' + esc(TYPE_SHORT[q.type] || '선택형') + '</span>' + badges.join('') + '</span>' +
      '<span class="item-label">' + esc(q.prompt || '(질문을 입력해 주세요)') + '</span>' +
      '</span>' +
      '</button>';
  }).join('');
}

function imgPreviewHTML(url) {
  const u = safeImageUrl(url);
  if (!u) return '<div class="preview-empty">이미지를 넣으면 여기에 미리보기가 나타나요</div>';
  return '<img class="preview-img" src="' + esc(u) + '" alt="이미지 미리보기" loading="lazy">' +
    '<span class="preview-broken">이미지를 불러오지 못했어요.<br>주소를 확인해 주세요.</span>';
}
function updatePreview(selector, url) {
  const box = $(selector);
  if (!box) return;
  box.classList.remove('broken');
  box.innerHTML = imgPreviewHTML(url);
  bindBrokenImages(box);
}
function ytStatusText(url) {
  const s = String(url || '').trim();
  if (!s) return '유튜브 주소를 붙여넣으면 문제 화면에 영상이 들어가요. (일반·shorts·youtu.be 모두 가능, ?t=초 자동 인식)';
  const y = parseYoutube(s);
  if (!y) return '❌ 유튜브 주소를 인식하지 못했어요. 예: https://www.youtube.com/watch?v=xxxxxxxxxxx';
  return '✅ 영상 인식됨 · ID ' + y.id + (y.start ? ' · ' + fmtTime(y.start) + '부터 재생' : '') + (y.end ? ' ~ ' + fmtTime(y.end) : '');
}
function ytStatusClass(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  return parseYoutube(s) ? 'ok' : 'bad';
}

function acceptedChipsHTML(list) {
  const arr = list || [];
  if (!arr.length) return '<span class="muted">아직 정답이 없어요</span>';
  return arr.map(function (a) { return '<span class="accepted-chip" data-accepted="' + esc(a) + '">' + esc(a) + '</span>'; }).join('');
}
function parseAcceptedInput(v) {
  const out = [];
  const seen = {};
  String(v || '').split(/[\n,，]+/).forEach(function (x) {
    const s = x.trim();
    if (!s) return;
    const k = normAnswerText(s);
    if (seen[k]) return;
    seen[k] = 1;
    out.push(s);
  });
  return out;
}

function editorTypeSwitchHTML(q) {
  return '<div class="type-switch" role="group" aria-label="문제 유형">' +
    TYPE_ORDER.map(function (t) {
      return '<button type="button" data-set-type="' + t + '" class="' + (q.type === t ? 'active' : '') + '">' + esc(TYPE_SHORT[t]) + '</button>';
    }).join('') + '</div>';
}

function renderEditorForm() {
  const form = $('#editor-form');
  if (!form) return;
  const q = getSelectedQuestion();
  if (!q) {
    form.innerHTML = '<div class="card empty-state">왼쪽에서 문제를 고르거나, 새 문제를 추가해 보세요.</div>';
    return;
  }
  const idx = selectedIndex();
  const ytCls = ytStatusClass(q.youtubeUrl);
  const eYtCls = ytStatusClass(q.explanationYoutubeUrl);

  const optCount = (q.options && q.options.length === 5) ? 5 : 4;
  const choiceBlock =
    '<div class="field"><span>보기 ' + optCount + '개 <small>· 정답 왼쪽의 [정답] 동그라미를 눌러 주세요</small></span>' +
    '<div class="opt-edit-grid">' +
    [0, 1, 2, 3, 4].slice(0, optCount).map(function (i) {
      const st = CHOICE_STYLES[i];
      return '<div class="opt-edit ' + st.cls + (q.correctIndex === i ? ' is-correct' : '') + '">' +
        '<span class="opt-symbol" aria-hidden="true">' + st.shape + '</span>' +
        '<input class="input opt-input" data-opt-index="' + i + '" type="text" maxlength="80" placeholder="보기 ' + (i + 1) + '" value="' + esc(q.options[i] || '') + '">' +
        '<label class="correct-pick" title="정답으로 지정"><input type="radio" name="ed-correct" data-correct-index="' + i + '"' + (q.correctIndex === i ? ' checked' : '') + '><span>정답</span></label>' +
        '</div>';
    }).join('') +
    '</div>' +
    '<label class="five-toggle"><input type="checkbox" id="ed-five-toggle"' + (optCount === 5 ? ' checked' : '') + '>' +
    '<span>5지(선택)</span><small>5번째 보기(보라색 · 숫자 5)를 추가해요</small></label>' +
    '</div>';

  const oxBlock =
    '<div class="field"><span>정답</span>' +
    '<div class="ox-pick">' +
    '<button type="button" class="ox-btn o' + (q.answer ? ' active' : '') + '" data-ox-answer="true"><span>O</span>맞다</button>' +
    '<button type="button" class="ox-btn x' + (!q.answer ? ' active' : '') + '" data-ox-answer="false"><span>X</span>아니다</button>' +
    '</div></div>';

  let matchBlock = '';
  if (q.type === 'match') {
    const pairs = (Array.isArray(q.pairs) && q.pairs.length) ? q.pairs : [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }];
    matchBlock =
      '<div class="field"><span>짝지을 항목 (3~5쌍) <small>· 왼쪽과 오른쪽을 짝지어 주세요</small></span>' +
      '<div class="count-pick">' + [3, 4, 5].map(function (k) {
        return '<button type="button" class="count-btn' + (pairs.length === k ? ' active' : '') + '" data-match-count="' + k + '">' + k + '개</button>';
      }).join('') + '</div>' +
      '<div class="match-edit-grid">' + pairs.map(function (p, i) {
        return '<div class="match-edit-row">' +
          '<span class="opt-symbol c-blue">' + (i + 1) + '</span>' +
          '<input class="input" data-match-left="' + i + '" type="text" maxlength="60" placeholder="왼쪽 ' + (i + 1) + '" value="' + esc(p.left || '') + '">' +
          '<span class="pair-tilde" aria-hidden="true">↔</span>' +
          '<input class="input" data-match-right="' + i + '" type="text" maxlength="60" placeholder="오른쪽 ' + (i + 1) + '" value="' + esc(p.right || '') + '">' +
          '</div>';
      }).join('') + '</div>' +
      '<p class="helper">학생 화면에서는 오른쪽 항목이 섞여서 나와요. 보내진 선을 모두 바르게 이으면 정답!</p>' +
      '</div>';
  }

  let acceptedBlock = '';
  if (q.type === 'short' || q.type === 'blank') {
    const accPlaceholder = q.type === 'blank' ? '예: 세시, 세시풍속, 세시 풍속' : '예: 삼일운동, 31운동, 31 운동';
    const accHelper = q.type === 'blank'
      ? '여러 정답 입력 가능 (예: 세시, 세시풍속, 세시 풍속) — <b>첫 번째 정답의 글자 수(공백 제외)에 맞춰 문제의 * 개수</b>를 정해요. (예: 세시 → **풍속 → □□풍속) 앞뒤·중간 공백과 영어 대소문자는 자동으로 무시해요.'
      : '여러 정답 입력 가능 (예: 삼일운동, 31운동, 31 운동) — 앞뒤·중간 공백과 영어 대소문자는 자동으로 무시해요.';
    acceptedBlock =
      '<div class="field"><span>정답으로 인정할 답 <small>· 쉼표(,)나 줄바꿈으로 여러 개 입력</small></span>' +
      '<textarea id="ed-accepted" class="input textarea accepted-input" rows="3" spellcheck="false" placeholder="' + accPlaceholder + '">' + esc((q.acceptedAnswers || []).join(', ')) + '</textarea>' +
      '<div class="accepted-chips" id="ed-accepted-chips">' + acceptedChipsHTML(q.acceptedAnswers) + '</div>' +
      '<p class="helper">' + accHelper + '</p>' +
      '</div>';
  }

  const blankPreview = q.type === 'blank'
    ? '<div class="blank-preview-box"><span class="card-label">학생 화면에 보이는 문제</span>' +
      '<div id="ed-blank-preview" class="blank-preview">' + esc(transformBlankPrompt(q.prompt)) + '</div>' +
      '<p class="helper">질문에 <b>*</b>를 쓰면 같은 수의 <b>□</b> 빈칸으로 바뀌어요. (예: <b>**풍속</b> → <b>□□풍속</b>) <b>* 개수는 첫 번째 정답의 글자 수(공백 제외)와 똑같이</b> 맞춰 주세요. 초성(ㅅㄱㅅㄱ)은 그대로 보여요.</p>' +
      '<div id="ed-blank-status" class="blank-count-status">' + blankCountStatusHTML(q) + '</div></div>'
    : '';

  let orderBlock = '';
  if (q.type === 'order') {
    const items = (Array.isArray(q.items) && q.items.length) ? q.items : ['', '', ''];
    const ao = Array.isArray(q.answerOrder) ? q.answerOrder : [];
    orderBlock =
      '<div class="field"><span>순서대로 나열할 항목 (3~6개) <small>· 오른쪽 체크 버튼을 정답 순서대로 눌러 1, 2, 3… 번호를 붙여 주세요</small></span>' +
      '<div class="count-pick">' + [3, 4, 5, 6].map(function (k) {
        return '<button type="button" class="count-btn' + (items.length === k ? ' active' : '') + '" data-order-count="' + k + '">' + k + '개</button>';
      }).join('') +
      '<button type="button" class="btn ghost sm order-reset" data-ed-action="order-reset">순서 초기화</button></div>' +
      '<div class="order-edit-grid">' + items.map(function (it, i) {
        const pos = ao.indexOf(i);
        return '<div class="order-edit-row' + (pos >= 0 ? ' numbered' : '') + '">' +
          '<input class="input" data-order-input="' + i + '" type="text" maxlength="60" placeholder="항목 ' + (i + 1) + '" value="' + esc(it || '') + '">' +
          '<button type="button" class="order-check' + (pos >= 0 ? ' numbered' : '') + '" data-order-check="' + i + '" aria-label="' + (i + 1) + '번 항목을 정답 순서에 넣기">' + (pos >= 0 ? String(pos + 1) : '✓') + '</button>' +
          '</div>';
      }).join('') + '</div>' +
      '<p class="helper">체크 버튼을 누른 순서대로 1, 2, 3… 번호가 붙어요. 번호가 붙은 버튼을 다시 누르면 취소되고 남은 번호가 자동으로 다시 매겨져요. (정답 순서 ' + ao.length + '/' + items.length + '개 지정됨)</p>' +
      '</div>';
  }

  const presentBlock = q.type === 'present'
    ? '<div class="present-editor-note"><b>💬 발표형 문제</b><p>정답·점수·정오답 집계가 없는 문제예요. 수업 시간에는 친구들과 이야기를 나누고, 선생님이 [해설 보기] / [다음 문제]로 진행해요. 점수와 정답률에서 제외돼요.</p></div>'
    : '';

  let answerEditor = choiceBlock;
  if (q.type === 'ox') answerEditor = oxBlock;
  else if (q.type === 'match') answerEditor = matchBlock;
  else if (q.type === 'short' || q.type === 'blank') answerEditor = acceptedBlock;
  else if (q.type === 'order') answerEditor = orderBlock;
  else if (q.type === 'present') answerEditor = presentBlock;

  const timePointsRow = q.type === 'present' ? '' :
    '<div class="form-row two">' +
    '<label class="field"><span>제한 시간 (초) <small>기본 30 · 긴 문제 60</small></span><input id="ed-time" class="input" type="number" min="5" max="120" step="1" value="' + q.timeLimit + '"></label>' +
    '<label class="field"><span>배점 (점)</span><input id="ed-points" class="input" type="number" min="100" max="10000" step="100" value="' + q.points + '"></label>' +
    '</div>';

  form.innerHTML =
    '<div class="form-card">' +
    '<div class="form-head"><span class="form-num">문제 ' + (idx + 1) + '</span>' +
    editorTypeSwitchHTML(q) +
    '</div>' +
    '<label class="field"><span>질문</span>' +
    '<textarea id="ed-prompt" class="input textarea" rows="3" maxlength="300" placeholder="' + (q.type === 'blank' ? "예: 해마다 반복하는 풍습을 '**풍속'이라고 합니다. (첫 번째 정답: 세시)" : '학생들에게 보여 줄 질문을 적어 주세요') + '">' + esc(q.prompt) + '</textarea></label>' +
    blankPreview +
    answerEditor +
    timePointsRow +
    '</div>' +

    '<div class="form-card">' +
    '<h3>🖼️ 문제 화면 미디어 <small>선택 · 비워 두어도 돼요</small></h3>' +
    '<label class="field"><span>문제 이미지 URL</span>' +
    '<input id="ed-image" class="input" type="text" placeholder="https://... 또는 images/파일명.jpg" value="' + esc(q.image || '') + '"></label>' +
    '<p class="helper">외부 이미지 주소나 저장소의 <code>images/</code> 폴더에 넣은 파일 경로를 적어 주세요. (예: <code>images/photo.jpg</code>)</p>' +
    '<div class="img-preview" id="ed-image-preview">' + imgPreviewHTML(q.image) + '</div>' +
    '<label class="field"><span>문제 유튜브 URL</span>' +
    '<input id="ed-yt" class="input" type="text" placeholder="https://www.youtube.com/watch?v=... / youtu.be/... / shorts/..." value="' + esc(q.youtubeUrl || '') + '"></label>' +
    '<div class="yt-status ' + ytCls + '" id="ed-yt-status">' + esc(ytStatusText(q.youtubeUrl)) + '</div>' +
    '<div class="form-row two">' +
    '<label class="field"><span>영상 시작 (초)</span><input id="ed-yt-start" class="input" type="number" min="0" step="1" value="' + (q.youtubeStart || 0) + '"></label>' +
    '<label class="field"><span>영상 종료 (초) <small>0이면 끝까지</small></span><input id="ed-yt-end" class="input" type="number" min="0" step="1" value="' + (q.youtubeEnd || 0) + '"></label>' +
    '</div>' +
    '<div class="yt-preview" id="ed-yt-preview">' + mediaHTML('', q.youtubeUrl, q.youtubeStart, q.youtubeEnd) + '</div>' +
    '</div>' +

    '<div class="form-card">' +
    '<h3>💡 해설 화면</h3>' +
    '<label class="field"><span>해설 텍스트</span>' +
    '<textarea id="ed-explain" class="input textarea" rows="4" maxlength="800" placeholder="정답인 이유를 쉽게 설명해 주세요">' + esc(q.explanation || '') + '</textarea></label>' +
    '<label class="field"><span>해설 이미지 URL</span>' +
    '<input id="ed-explain-image" class="input" type="text" placeholder="https://... 또는 images/파일명.jpg" value="' + esc(q.explanationImage || '') + '"></label>' +
    '<div class="img-preview" id="ed-explain-image-preview">' + imgPreviewHTML(q.explanationImage) + '</div>' +
    '<label class="field"><span>해설 유튜브 URL</span>' +
    '<input id="ed-explain-yt" class="input" type="text" placeholder="유튜브 주소를 붙여넣으면 자동으로 인식해요" value="' + esc(q.explanationYoutubeUrl || '') + '"></label>' +
    '<div class="yt-status ' + eYtCls + '" id="ed-explain-yt-status">' + esc(ytStatusText(q.explanationYoutubeUrl)) + '</div>' +
    '<div class="form-row two">' +
    '<label class="field"><span>영상 시작 (초)</span><input id="ed-explain-yt-start" class="input" type="number" min="0" step="1" value="' + (q.explanationYoutubeStart || 0) + '"></label>' +
    '<label class="field"><span>영상 종료 (초) <small>0이면 끝까지</small></span><input id="ed-explain-yt-end" class="input" type="number" min="0" step="1" value="' + (q.explanationYoutubeEnd || 0) + '"></label>' +
    '</div>' +
    '<div class="yt-preview" id="ed-explain-yt-preview">' + mediaHTML('', q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd) + '</div>' +
    '</div>' +

    '<div class="form-actions">' +
    '<button type="button" class="btn soft sm" data-ed-action="up">↑ 위로</button>' +
    '<button type="button" class="btn soft sm" data-ed-action="down">↓ 아래로</button>' +
    '<button type="button" class="btn soft sm" data-ed-action="dup">⧉ 복제</button>' +
    '<span class="spacer"></span>' +
    '<button type="button" class="btn danger-soft sm" data-ed-action="del">🗑 삭제</button>' +
    '</div>';

  bindBrokenImages(form);
}

function updateEditorActiveLabel() {
  const q = getSelectedQuestion();
  const el = document.querySelector('.editor-item.active .item-label');
  if (el && q) el.textContent = q.prompt || '(질문을 입력해 주세요)';
}
function updateYtPreview(selector, url, start, end) {
  const box = $(selector);
  if (!box) return;
  box.innerHTML = mediaHTML('', url, start, end);
}

function onEditorFormInput(e) {
  const q = getSelectedQuestion();
  if (!q) return;
  const el = e.target;
  if (!el) return;

  if (el.id === 'ed-prompt') {
    q.prompt = el.value;
    if (q.type === 'blank') {
      const pv = $('#ed-blank-preview');
      if (pv) pv.textContent = transformBlankPrompt(q.prompt);
      const st = $('#ed-blank-status');
      if (st) st.innerHTML = blankCountStatusHTML(q);
    }
    updateEditorActiveLabel();
    scheduleSaveQuiz();
    return;
  }
  if (el.dataset && el.dataset.optIndex !== undefined) {
    q.options[Number(el.dataset.optIndex)] = el.value; scheduleSaveQuiz(); return;
  }
  if (el.dataset && el.dataset.matchLeft !== undefined) {
    const i = Number(el.dataset.matchLeft);
    if (!Array.isArray(q.pairs)) q.pairs = [];
    if (!q.pairs[i]) q.pairs[i] = { left: '', right: '' };
    q.pairs[i].left = el.value; scheduleSaveQuiz(); return;
  }
  if (el.dataset && el.dataset.matchRight !== undefined) {
    const i = Number(el.dataset.matchRight);
    if (!Array.isArray(q.pairs)) q.pairs = [];
    if (!q.pairs[i]) q.pairs[i] = { left: '', right: '' };
    q.pairs[i].right = el.value; scheduleSaveQuiz(); return;
  }
  if (el.dataset && el.dataset.orderInput !== undefined) {
    const i = Number(el.dataset.orderInput);
    if (!Array.isArray(q.items)) q.items = [];
    q.items[i] = el.value; scheduleSaveQuiz(); return;
  }
  if (el.id === 'ed-accepted') {
    q.acceptedAnswers = parseAcceptedInput(el.value);
    const chips = $('#ed-accepted-chips');
    if (chips) chips.innerHTML = acceptedChipsHTML(q.acceptedAnswers);
    if (q.type === 'blank') {
      const st = $('#ed-blank-status');
      if (st) st.innerHTML = blankCountStatusHTML(q);
    }
    scheduleSaveQuiz();
    return;
  }
  if (el.id === 'ed-time') { q.timeLimit = clamp(Math.round(Number(el.value) || 20), 5, 120); scheduleSaveQuiz(); return; }
  if (el.id === 'ed-points') { q.points = clamp(Math.round(Number(el.value) || 1000), 100, 10000); scheduleSaveQuiz(); return; }
  if (el.id === 'ed-explain') { q.explanation = el.value; scheduleSaveQuiz(); return; }
  if (el.id === 'ed-image') { q.image = el.value.trim(); updatePreview('#ed-image-preview', q.image); renderEditorList(); scheduleSaveQuiz(); return; }
  if (el.id === 'ed-explain-image') { q.explanationImage = el.value.trim(); updatePreview('#ed-explain-image-preview', q.explanationImage); renderEditorList(); scheduleSaveQuiz(); return; }

  if (el.id === 'ed-yt' || el.id === 'ed-explain-yt') {
    const isExp = el.id === 'ed-explain-yt';
    const parsed = parseYoutube(el.value);
    if (isExp) q.explanationYoutubeUrl = el.value.trim(); else q.youtubeUrl = el.value.trim();
    const statusEl = $(isExp ? '#ed-explain-yt-status' : '#ed-yt-status');
    if (statusEl) {
      statusEl.className = 'yt-status ' + ytStatusClass(el.value);
      statusEl.textContent = ytStatusText(el.value);
    }
    if (parsed) {
      if (parsed.start > 0) {
        const sEl = $(isExp ? '#ed-explain-yt-start' : '#ed-yt-start');
        if (isExp) q.explanationYoutubeStart = parsed.start; else q.youtubeStart = parsed.start;
        if (sEl) sEl.value = String(parsed.start);
      }
      if (parsed.end > 0) {
        const eEl = $(isExp ? '#ed-explain-yt-end' : '#ed-yt-end');
        if (isExp) q.explanationYoutubeEnd = parsed.end; else q.youtubeEnd = parsed.end;
        if (eEl) eEl.value = String(parsed.end);
      }
    }
    updateYtPreview(isExp ? '#ed-explain-yt-preview' : '#ed-yt-preview', isExp ? q.explanationYoutubeUrl : q.youtubeUrl, isExp ? q.explanationYoutubeStart : q.youtubeStart, isExp ? q.explanationYoutubeEnd : q.youtubeEnd);
    renderEditorList();
    scheduleSaveQuiz();
    return;
  }
  if (el.id === 'ed-yt-start') { q.youtubeStart = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-yt-preview', q.youtubeUrl, q.youtubeStart, q.youtubeEnd); scheduleSaveQuiz(); return; }
  if (el.id === 'ed-yt-end') { q.youtubeEnd = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-yt-preview', q.youtubeUrl, q.youtubeStart, q.youtubeEnd); scheduleSaveQuiz(); return; }
  if (el.id === 'ed-explain-yt-start') { q.explanationYoutubeStart = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-explain-yt-preview', q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd); scheduleSaveQuiz(); return; }
  if (el.id === 'ed-explain-yt-end') { q.explanationYoutubeEnd = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-explain-yt-preview', q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd); scheduleSaveQuiz(); return; }
}

function onEditorFormChange(e) {
  const q = getSelectedQuestion();
  if (!q) return;
  const el = e.target;
  if (!el) return;

  if (el.dataset && el.dataset.correctIndex !== undefined) {
    q.correctIndex = Number(el.dataset.correctIndex);
    $$('.opt-edit', $('#editor-form')).forEach(function (row, i) { row.classList.toggle('is-correct', i === q.correctIndex); });
    scheduleSaveQuiz();
    return;
  }
  if (el.id === 'ed-five-toggle') {
    if (el.checked) {
      if (!Array.isArray(q.options)) q.options = ['', '', '', ''];
      while (q.options.length < 4) q.options.push('');
      if (q.options.length < 5) q.options.push('');
      else q.options = q.options.slice(0, 5);
    } else {
      if (!Array.isArray(q.options)) q.options = ['', '', '', ''];
      q.options = q.options.slice(0, 4);
      while (q.options.length < 4) q.options.push('');
      if (q.correctIndex === 4) q.correctIndex = 0;
    }
    scheduleSaveQuiz();
    renderEditorForm();
    renderEditorList();
    return;
  }
  // 숫자 입력은 포커스를 벗어날 때 보기 좋게 정리
  if (el.id === 'ed-time') { el.value = String(q.timeLimit); return; }
  if (el.id === 'ed-points') { el.value = String(q.points); return; }
  if (el.id === 'ed-yt-start') { el.value = String(q.youtubeStart); return; }
  if (el.id === 'ed-yt-end') { el.value = String(q.youtubeEnd); return; }
  if (el.id === 'ed-explain-yt-start') { el.value = String(q.explanationYoutubeStart); return; }
  if (el.id === 'ed-explain-yt-end') { el.value = String(q.explanationYoutubeEnd); return; }
}

async function onEditorFormClick(e) {
  const q = getSelectedQuestion();
  if (!q) return;
  const el = e.target.closest('button');
  if (!el) return;

  if (el.dataset.setType) {
    const type = el.dataset.setType;
    if (q.type === type) return;
    const oldType = q.type;
    q.type = type;
    if (type === 'choice') {
      if (!Array.isArray(q.options) || q.options.length < 4) {
        const old = Array.isArray(q.options) ? q.options : [];
        q.options = [old[0] || '', old[1] || '', old[2] || '', old[3] || ''];
      }
      if (q.correctIndex >= q.options.length) q.correctIndex = 0;
    } else if (type === 'ox') {
      q.options = ['O', 'X'];
      q.correctIndex = q.answer ? 0 : 1;
    } else if (type === 'match') {
      if (!Array.isArray(q.pairs) || !q.pairs.length) {
        const seed = (Array.isArray(q.options) ? q.options : []).filter(function (s) { return String(s || '').trim(); });
        const pairs = [];
        for (let i = 0; i < 3; i++) pairs.push({ left: seed[i] || '', right: '' });
        q.pairs = pairs;
      }
    } else if (type === 'short' || type === 'blank') {
      if (!Array.isArray(q.acceptedAnswers)) q.acceptedAnswers = [];
    } else if (type === 'order') {
      if (!Array.isArray(q.items) || q.items.length < 3) {
        const seed = (Array.isArray(q.options) ? q.options : []).filter(function (s) { return String(s || '').trim(); });
        q.items = [seed[0] || '', seed[1] || '', seed[2] || ''];
      }
      if (!Array.isArray(q.answerOrder)) q.answerOrder = [];
      q.answerOrder = q.answerOrder.filter(function (i) { return Number.isInteger(i) && i >= 0 && i < q.items.length; });
    } else if (type === 'present') {
      q.points = 0;
    }
    if (oldType === 'present' && type !== 'present' && !q.points) q.points = 1000;
    if (oldType === 'present' && type !== 'present' && q.timeLimit < 5) q.timeLimit = 30;
    scheduleSaveQuiz();
    renderEditorList();
    renderEditorForm();
    return;
  }
  if (el.dataset.matchCount) {
    const k = clamp(Number(el.dataset.matchCount) || 3, 3, 5);
    if (!Array.isArray(q.pairs)) q.pairs = [];
    const pairs = [];
    for (let i = 0; i < k; i++) pairs.push(q.pairs[i] ? { left: q.pairs[i].left || '', right: q.pairs[i].right || '' } : { left: '', right: '' });
    q.pairs = pairs;
    scheduleSaveQuiz();
    renderEditorForm();
    return;
  }
  if (el.dataset.orderCount) {
    const k = clamp(Number(el.dataset.orderCount) || 3, 3, 6);
    if (!Array.isArray(q.items)) q.items = [];
    const items = [];
    for (let i = 0; i < k; i++) items.push(q.items[i] != null ? q.items[i] : '');
    q.items = items;
    q.answerOrder = (Array.isArray(q.answerOrder) ? q.answerOrder : []).filter(function (i) { return i < k; });
    scheduleSaveQuiz();
    renderEditorForm();
    return;
  }
  if (el.dataset.orderCheck !== undefined) {
    const i = Number(el.dataset.orderCheck);
    if (!Array.isArray(q.answerOrder)) q.answerOrder = [];
    q.answerOrder = toggleSequence(q.answerOrder, i);
    scheduleSaveQuiz();
    renderEditorForm();
    return;
  }
  if (el.dataset.oxAnswer !== undefined) {
    q.answer = el.dataset.oxAnswer === 'true';
    scheduleSaveQuiz();
    renderEditorForm();
    return;
  }
  const action = el.dataset.edAction;
  if (!action) return;
  if (action === 'order-reset') {
    q.answerOrder = [];
    scheduleSaveQuiz();
    renderEditorForm();
    return;
  }
  const idx = selectedIndex();
  const qs = state.quiz.questions;

  if (action === 'up' && idx > 0) {
    const t = qs[idx - 1]; qs[idx - 1] = qs[idx]; qs[idx] = t;
    scheduleSaveQuiz(); renderEditorList(); renderEditorForm();
  } else if (action === 'down' && idx >= 0 && idx < qs.length - 1) {
    const t = qs[idx + 1]; qs[idx + 1] = qs[idx]; qs[idx] = t;
    scheduleSaveQuiz(); renderEditorList(); renderEditorForm();
  } else if (action === 'dup' && idx >= 0) {
    const copy = clone(q);
    copy.id = 'q_' + uid();
    copy.prompt = q.prompt;
    qs.splice(idx + 1, 0, copy);
    E.selectedId = copy.id;
    scheduleSaveQuiz(); renderEditorList(); renderEditorForm();
    toast('문제를 복제했어요.');
  } else if (action === 'del' && idx >= 0) {
    const ok = await confirmDialog({
      title: '문제를 삭제할까요?',
      message: '‘' + (q.prompt ? q.prompt.slice(0, 30) : '이 문제') + '’ 문제가 삭제돼요.',
      okText: '삭제', cancelText: '취소',
    });
    if (!ok) return;
    qs.splice(idx, 1);
    const nextQ = qs[Math.min(idx, qs.length - 1)];
    E.selectedId = nextQ ? nextQ.id : null;
    saveQuizNow(); setSaveChip('저장됨 ✓', true);
    renderEditorList(); renderEditorForm();
  }
}

function addQuestion(type) {
  const t = TYPE_ORDER.indexOf(type) >= 0 ? type : 'choice';
  const q = normalizeQuestion({
    type: t,
    prompt: '',
    options: t === 'ox' ? ['O', 'X'] : ['', '', '', ''],
    correctIndex: 0,
    answer: true,
    timeLimit: 30,
    points: t === 'present' ? 0 : 1000,
  }, state.quiz.questions.length);
  if (t === 'match' && (!q.pairs || !q.pairs.length)) q.pairs = [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }];
  if (t === 'order') { q.items = ['', '', '']; q.answerOrder = []; }
  if (t === 'short' || t === 'blank') q.acceptedAnswers = [];
  if (t === 'present') { q.points = 0; q.timeLimit = 0; }
  q.id = 'q_' + uid();
  state.quiz.questions.push(q);
  E.selectedId = q.id;
  saveQuizNow(); setSaveChip('저장됨 ✓', true);
  renderEditorList();
  renderEditorForm();
  const promptEl = $('#ed-prompt');
  if (promptEl) { promptEl.focus(); promptEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}

async function handleImportFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const quiz = parseAndValidateQuizText(text);
    // v1.1: 파일로 가져올 때도 새 퀴즈로 보관함에 저장 / 추가 / 덮어쓰기 중 선택
    openImportChoiceModal(quiz);
  } catch (err) {
    console.error(err);
    toast('가져오지 못했어요: ' + (err && err.message ? err.message : 'JSON 형식을 확인해 주세요.'), 4800);
  } finally {
    e.target.value = '';
  }
}

// 내보내기는 AI_PROMPT.md의 '범용 스키마'(mc/ox · question · answerIndex · imageUrl …)로 저장해
// 어느 AI·도구와도 주고받기 쉬워요. (가져오기는 두 표기 모두 자동 인식)
function toUniversalQuiz(quiz) {
  const q = normalizeQuiz(quiz);
  const out = {
    title: q.title,
    description: q.description,
  };
  if (q.grade) out.grade = q.grade;
  if (q.difficulty) out.difficulty = q.difficulty;
  if (q.tags.length) out.tags = q.tags;
  out.questions = q.questions.map(function (x) {
    const item = {
      type: x.type === 'choice' ? 'mc' : x.type,
      question: x.prompt,
      timeLimit: x.timeLimit,
      points: x.points,
      imageUrl: x.image,
      youtubeUrl: x.youtubeUrl,
      youtubeStart: x.youtubeStart,
      explanation: x.explanation,
      explanationImageUrl: x.explanationImage,
      explanationYoutubeUrl: x.explanationYoutubeUrl,
      explanationYoutubeStart: x.explanationYoutubeStart,
    };
    if (x.type === 'choice') { item.options = x.options; item.answerIndex = x.correctIndex; }
    else if (x.type === 'ox') { item.options = ['O', 'X']; item.answerIndex = x.answer ? 0 : 1; }
    else if (x.type === 'match') { item.pairs = (x.pairs || []).map(function (p) { return { left: p.left, right: p.right }; }); }
    else if (x.type === 'short' || x.type === 'blank') { item.acceptedAnswers = x.acceptedAnswers || []; }
    else if (x.type === 'order') { item.items = x.items || []; item.answerOrder = x.answerOrder || []; }
    // present: 정답 없음
    if (x.youtubeEnd > 0) item.youtubeEnd = x.youtubeEnd;
    if (x.explanationYoutubeEnd > 0) item.explanationYoutubeEnd = x.explanationYoutubeEnd;
    return item;
  });
  return out;
}

function exportQuizJSON() {
  const quiz = toUniversalQuiz(state.quiz);
  const filename = safeFilename(quiz.title || 'quiz') + '.json';
  downloadFile(filename, JSON.stringify(quiz, null, 2), 'application/json;charset=utf-8');
  toast('JSON 파일로 내보냈어요!');
}

async function restoreSampleQuiz() {
  const ok = await confirmDialog({
    title: '샘플 퀴즈로 되돌릴까요?',
    message: '지금 편집한 내용은 사라지고 기본 샘플 퀴즈(4문제)로 바뀌어요.',
    okText: '샘플로 되돌리기', cancelText: '취소',
  });
  if (!ok) return;
  const sample = await loadDefaultQuiz();
  state.quiz = sample;
  E.selectedId = sample.questions[0] ? sample.questions[0].id : null;
  saveQuizNow(); setSaveChip('저장됨 ✓', true);
  renderEditorAll();
  renderLibraryPanel();
  toast('샘플 퀴즈로 되돌렸어요.');
}

/* ───────────────────────── 퀴즈 불러오기/저장 ───────────────────────── */
async function loadDefaultQuiz() {
  try {
    const res = await fetch('sample-quiz.json', { cache: 'no-store' });
    if (res.ok) {
      const raw = await res.json();
      const quiz = normalizeQuiz(raw);
      if (quiz.questions.length) return quiz;
    }
  } catch (e) { /* file:// 등에서는 fetch 실패 → 내장 사본 사용 */ }
  return normalizeQuiz(SAMPLE_QUIZ_FALLBACK);
}