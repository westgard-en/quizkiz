/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/solo-and-choices.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 문제 렌더 조각 · 혼자 반복 모드 · 우리 반 TOP 10
   · 타이머 · choicesHTML(선택형/OX 보기) · answerAreaHTML(빈칸/선잇기/순서/서술) · questionCardHTML · explanationCardHTML · computeRanking
   · 반복 모드(설정 → 문제 → 피드백 → 결과) · 점수/콤보 · 혼자 반복용 문제 빌드(buildSoloQuestions)
   · 반복 모드 🏆 우리 반 TOP 10 랭킹 카드/구독/제출
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ───────────────────────── 공용 렌더 조각 ───────────────────────── */
function timerHTML() {
  return '<div class="timer-wrap" data-timer>' +
    '<div class="timer-track"><div class="timer-fill" data-timer-fill></div></div>' +
    '<div class="timer-num" data-timer-num>–</div></div>';
}
function updateTimerUI(root, remainMs, limitMs) {
  if (!root) return;
  const fill = root.querySelector('[data-timer-fill]');
  const num = root.querySelector('[data-timer-num]');
  const wrap = root.querySelector('[data-timer]');
  if (!fill || !num) return;
  const ratio = limitMs > 0 ? clamp(remainMs / limitMs, 0, 1) : 0;
  fill.style.transform = 'scaleX(' + ratio + ')';
  num.textContent = String(Math.max(0, Math.ceil(remainMs / 1000)));
  if (wrap) {
    wrap.classList.toggle('warn', ratio <= 0.4 && ratio > 0.2);
    wrap.classList.toggle('danger', ratio <= 0.2);
  }
}

function choicesHTML(q, opts) {
  const o = opts || {};
  const interactive = !!o.interactive;
  const answered = !!o.answered;
  const selected = (o.selected == null) ? null : Number(o.selected);
  const showCorrect = !!o.showCorrect;
  const disabled = !!o.disabled;
  const locked = !!o.locked; // v1.1: 설명 시간 등에서 잠긴 상태
  const isOx = q.type === 'ox';
  const styles = isOx ? OX_STYLES : CHOICE_STYLES;
  const n = isOx ? 2 : ((q.options && q.options.length >= 5) ? 5 : 4);
  const tag = interactive ? 'button' : 'div';
  let html = '';
  for (let i = 0; i < n; i++) {
    const st = styles[i];
    const text = isOx ? (i === 0 ? 'O' : 'X') : ((q.options && q.options[i]) || '');
    const cls = ['answer-tile', st.cls];
    if (isOx) cls.push('ox-tile');
    if (selected === i) cls.push('selected');
    if (showCorrect && q.correctIndex === i) cls.push('correct');
    if (showCorrect && selected === i && q.correctIndex !== i) cls.push('wrong');
    if (locked) cls.push('locked');
    if (!interactive) cls.push('static');
    let attrs = '';
    if (interactive) attrs = ' type="button" data-choice="' + i + '"' + ((answered || disabled || locked) ? ' disabled' : '');
    // v1.8: OX형은 중복 괄호 표기를 없애고 큰 O / X 한 글자만 크게 보여 줘요
    html += '<' + tag + ' class="' + cls.join(' ') + '"' + attrs + (isOx ? ' aria-label="' + (i === 0 ? 'O 맞다' : 'X 아니다') + '"' : '') + '>' +
      (isOx
        ? '<span class="ox-mark" aria-hidden="true">' + st.shape + '</span>'
        : '<span class="shape" aria-hidden="true">' + st.shape + '</span><span class="opt-text">' + esc(text) + '</span>') +
      '</' + tag + '>';
  }
  return '<div class="answers ' + (isOx ? 'ox-grid' : ('choice-grid' + (n === 5 ? ' five' : ''))) + '">' + html + '</div>';
}

/* ── v1.2: 유형별 답안 영역 ── */
function presentBannerHTML(q, opts) {
  const o = opts || {};
  const txt = o.mode === 'student'
    ? '💬 친구들과 이야기를 나눠 보세요!'
    : (o.mode === 'solo' ? '💬 생각을 정리해 보세요. 정답이나 점수가 없는 문제예요.' : '💬 발표 · 토의 시간 — 정답이나 점수가 없는 문제예요.');
  return '<div class="present-area"><div class="present-banner">' + txt + '</div></div>';
}

function matchBoardHTML(q, opts) {
  const o = opts || {};
  const pairs = q.pairs || [];
  const n = pairs.length;
  const rightOrder = deriveShuffledIndices(n, (q.id || 'q') + '|match');
  const interactive = !!o.interactive;
  const locked = !!o.locked;
  const answered = !!o.answered;
  const disabled = !interactive || locked || answered;
  const draft = Array.isArray(o.match) ? o.match : [];
  const active = (o.matchActive == null) ? null : Number(o.matchActive);
  const tag = (interactive && !locked) ? 'button' : 'div';
  const attrsBase = tag === 'button' ? ' type="button"' : '';
  let leftHtml = '', rightHtml = '';

  pairs.forEach(function (p, i) {
    const assigned = (draft[i] != null) ? Number(draft[i]) : null;
    const color = MATCH_COLORS[i % MATCH_COLORS.length];
    const cls = ['match-item', 'left-item'];
    if (assigned != null) cls.push('connected');
    if (active === i && assigned == null) cls.push('active');
    if (disabled) cls.push('locked');
    leftHtml += '<' + tag + ' class="' + cls.join(' ') + '"' + attrsBase + ' data-left-index="' + i + '"' +
      (assigned != null ? ' data-connect="' + assigned + '" style="--mc:' + color + '"' : '') +
      (disabled ? ' disabled' : '') + '>' +
      '<span class="match-text">' + esc(p.left) + '</span>' +
      (assigned != null ? '<span class="match-badge" style="background:' + color + '">' + (i + 1) + '</span>' : '') +
      '</' + tag + '>';
  });

  rightOrder.forEach(function (j) {
    const owner = draft.indexOf(j);
    const color = owner >= 0 ? MATCH_COLORS[owner % MATCH_COLORS.length] : '';
    const cls = ['match-item', 'right-item'];
    if (owner >= 0) cls.push('connected');
    if (disabled) cls.push('locked');
    rightHtml += '<' + tag + ' class="' + cls.join(' ') + '"' + attrsBase + ' data-right-index="' + j + '"' +
      (owner >= 0 ? ' data-owner="' + owner + '" style="--mc:' + color + '"' : '') +
      (disabled ? ' disabled' : '') + '>' +
      '<span class="match-text">' + esc(pairs[j].right) + '</span>' +
      (owner >= 0 ? '<span class="match-badge" style="background:' + color + '">' + (owner + 1) + '</span>' : '') +
      '</' + tag + '>';
  });

  const allConnected = n > 0 && pairs.every(function (p, i) { return draft[i] != null; });
  return '<div class="match-area">' +
    '<div class="match-board" data-match-board>' +
    '<svg class="match-lines" aria-hidden="true"></svg>' +
    '<div class="match-col match-col-left"><div class="match-col-title">왼쪽</div>' + leftHtml + '</div>' +
    '<div class="match-col match-col-right"><div class="match-col-title">오른쪽</div>' + rightHtml + '</div>' +
    '</div>' +
    '<p class="answer-hint">왼쪽 → 오른쪽 순서로 눌러 짝을 지어 보세요. 연결된 항목을 누르면 다시 지을 수 있어요.</p>' +
    ((interactive && !locked && !answered)
      ? '<button type="button" class="btn primary block answer-submit" id="btn-answer-submit" data-submit-answer' + (allConnected ? '' : ' disabled') + '>제출하기</button>'
      : '') +
    '</div>';
}

// v1.4: 선잇기형 짝별 피드백 (학생 피드백 · 교사 결과 화면 공용)
function matchReviewHTML(q, ans) {
  const rows = matchPairReview(q, ans);
  const okCount = rows.filter(function (r) { return r.ok; }).length;
  return '<div class="match-review card" data-match-review>' +
    '<div class="match-review-head"><span class="card-label">🔗 짝별 결과</span>' +
    '<span class="match-review-score">' + okCount + ' / ' + rows.length + '쌍 정답</span></div>' +
    '<ul class="match-review-list">' + rows.map(function (r) {
      return '<li class="match-review-row ' + (r.ok ? 'ok' : 'bad') + '" data-pair-index="' + r.index + '">' +
        '<span class="mr-mark" aria-hidden="true">' + (r.ok ? '✓' : '✗') + '</span>' +
        '<span class="mr-left">' + esc(r.left) + '</span>' +
        '<span class="mr-arrow" aria-hidden="true">→</span>' +
        '<span class="mr-right">' + (r.chosen ? esc(r.chosen) : '연결 안 함') + '</span>' +
        (!r.ok ? '<span class="mr-correct">정답: ' + esc(r.right) + '</span>' : '') +
        '</li>';
    }).join('') + '</ul></div>';
}
function matchDistReviewHTML(q, entries) {
  const pairs = (q && Array.isArray(q.pairs)) ? q.pairs : [];
  const n = entries.length;
  const pairRows = pairs.map(function (p, i) {
    let cnt = 0;
    entries.forEach(function (e) {
      const m = (e.a && Array.isArray(e.a.match)) ? e.a.match : [];
      if (m[i] != null && Number(m[i]) === i) cnt++;
    });
    return { left: p.left, right: p.right, cnt: cnt };
  });
  const personRows = entries.slice().sort(function (a, b) {
    const ac = Number(a.a && a.a.matchCorrect != null ? a.a.matchCorrect : matchPairStats(q, a.a).correct);
    const bc = Number(b.a && b.a.matchCorrect != null ? b.a.matchCorrect : matchPairStats(q, b.a).correct);
    const ap = Number(a.a && a.a.gained) || 0;
    const bp = Number(b.a && b.a.gained) || 0;
    return bc - ac || bp - ap || String(a.name).localeCompare(String(b.name), 'ko');
  }).map(function (e) {
    const st = matchPairStats(q, e.a);
    const cp = (e.a && e.a.matchCorrect != null) ? Number(e.a.matchCorrect) : st.correct;
    const tp = (e.a && e.a.matchTotal != null) ? Number(e.a.matchTotal) : st.total;
    const partial = cp > 0 && cp < tp;
    const mark = cp === tp ? '✓' : (cp > 0 ? '△' : '✗');
    const cls = cp === tp ? 'ok' : (cp > 0 ? 'part' : 'bad');
    const pairsHtml = matchPairReview(q, e.a).map(function (r) {
      return '<span class="md-pair ' + (r.ok ? 'ok' : 'bad') + '" title="' + esc(r.left + ' → ' + (r.chosen || '연결 안 함')) + '">' + (r.ok ? '✓' : '✗') + '</span>';
    }).join('');
    const pts = Number(e.a && e.a.gained) || 0;
    const scoreText = cp === tp ? ('+' + fmtNum(pts) + '점') : (partial ? ('+' + fmtNum(pts) + '점 (부분 점수)') : '0점');
    return '<li class="md-person ' + cls + '" data-md-pid="' + esc(e.pid) + '">' +
      '<span class="md-mark" aria-hidden="true">' + mark + '</span>' +
      '<span class="md-name">' + esc(e.name) + '</span>' +
      '<span class="md-score">' + cp + '/' + tp + '쌍</span>' +
      '<span class="md-pairs">' + pairsHtml + '</span>' +
      '<span class="md-pts">' + esc(scoreText) + '</span></li>';
  }).join('');
  return '<div class="dist-match card" data-match-dist>' +
    '<div class="card-head-row"><span class="card-label">🔗 짝별 정답률</span><span class="pill-soft">' + n + '명 응답</span></div>' +
    '<ul class="dist-match-pairs">' + pairRows.map(function (r, i) {
      const pct = n ? Math.round(r.cnt / n * 100) : 0;
      return '<li class="dm-pair-row"><span class="dm-pair-label">' + (i + 1) + '. ' + esc(r.left) + ' – ' + esc(r.right) + '</span>' +
        '<span class="dm-pair-count">' + r.cnt + '/' + n + '명 <small>' + pct + '%</small></span></li>';
    }).join('') + '</ul>' +
    (personRows ? '<div class="card-head-row md-people-head"><span class="card-label">👥 친구별 결과</span></div><ul class="dist-match-people">' + personRows + '</ul>' : '') +
    '</div>';
}

function orderBoardHTML(q, opts) {
  const o = opts || {};
  const items = q.items || [];
  const n = items.length;
  const display = deriveShuffledIndices(n, (q.id || 'q') + '|order');
  const interactive = !!o.interactive;
  const locked = !!o.locked;
  const answered = !!o.answered;
  const disabled = !interactive || locked || answered;
  const draft = Array.isArray(o.order) ? o.order : [];
  const tag = (interactive && !locked) ? 'button' : 'div';
  const attrsBase = tag === 'button' ? ' type="button"' : '';
  let html = '';
  display.forEach(function (idx) {
    const pos = draft.indexOf(idx);
    const cls = ['order-item'];
    if (pos >= 0) cls.push('numbered');
    if (disabled) cls.push('locked');
    html += '<' + tag + ' class="' + cls.join(' ') + '"' + attrsBase + ' data-item-index="' + idx + '"' + (disabled ? ' disabled' : '') + '>' +
      '<span class="order-num" aria-hidden="true">' + (pos >= 0 ? (pos + 1) : '') + '</span>' +
      '<span class="order-text">' + esc(items[idx]) + '</span>' +
      '</' + tag + '>';
  });
  const allPicked = n > 0 && draft.length === n;
  return '<div class="order-area">' +
    '<div class="order-board" data-order-board>' + html + '</div>' +
    '<p class="answer-hint">순서대로 눌러 1, 2, 3… 번호를 붙이고 [제출하기]를 눌러 주세요. 번호가 붙은 항목을 다시 누르면 취소되고 남은 번호가 다시 매겨져요.</p>' +
    ((interactive && !locked && !answered)
      ? '<button type="button" class="btn primary block answer-submit" id="btn-answer-submit" data-submit-answer' + (allPicked ? '' : ' disabled') + '>제출하기</button>'
      : '') +
    '</div>';
}

function textAnswerHTML(q, opts) {
  const o = opts || {};
  const interactive = !!o.interactive;
  const locked = !!o.locked;
  const answered = !!o.answered;
  const disabled = !interactive || locked || answered;
  const value = (answered && o.answerText != null) ? String(o.answerText) : String(o.text == null ? '' : o.text);
  const showHint = (o.mode === 'student' || o.mode === 'solo');
  return '<div class="text-answer-area">' +
    '<input type="text" id="answer-text-input" class="input answer-text-input" maxlength="80" autocomplete="off" spellcheck="false" placeholder="여기에 답을 입력해요" value="' + esc(value) + '"' + (disabled ? ' disabled' : '') + '>' +
    ((interactive && !locked && !answered)
      ? '<button type="button" class="btn primary block answer-submit" id="btn-answer-submit" data-submit-answer' + (value.trim() ? '' : ' disabled') + '>제출하기</button>'
      : '') +
    (showHint ? '<p class="answer-hint">' + (q.type === 'blank' ? '□ 안에 들어갈 말을 써 보세요. 정답이 여러 가지면 어느 하나만 써도 맞아요!' : '정답이 여러 가지면 그중 하나만 써도 맞아요!') + '</p>' : '') +
    '</div>';
}

function answerAreaHTML(q, opts) {
  if (!q) return '';
  if (q.type === 'choice' || q.type === 'ox') return choicesHTML(q, opts);
  if (q.type === 'present') return presentBannerHTML(q, opts);
  if (q.type === 'match') return matchBoardHTML(q, opts);
  if (q.type === 'order') return orderBoardHTML(q, opts);
  if (q.type === 'short' || q.type === 'blank') return textAnswerHTML(q, opts);
  return '';
}

function drawMatchLines(scope) {
  $$('.match-board', scope || document).forEach(function (board) {
    const svg = board.querySelector('.match-lines');
    if (!svg) return;
    const br = board.getBoundingClientRect();
    if (!br.width || !br.height) return;
    svg.setAttribute('viewBox', '0 0 ' + br.width + ' ' + br.height);
    let html = '';
    $$('.match-item.left-item[data-connect]', board).forEach(function (l) {
      const j = l.dataset.connect;
      const r = board.querySelector('.match-item.right-item[data-right-index="' + j + '"]');
      if (!r) return;
      const lr = l.getBoundingClientRect();
      const rr = r.getBoundingClientRect();
      const x1 = lr.right - br.left, y1 = lr.top + lr.height / 2 - br.top;
      const x2 = rr.left - br.left, y2 = rr.top + rr.height / 2 - br.top;
      const mx = (x1 + x2) / 2;
      const color = MATCH_COLORS[(Number(l.dataset.leftIndex) || 0) % MATCH_COLORS.length];
      html += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + mx.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="' + color + '" stroke-width="4" stroke-linecap="round"/>';
    });
    svg.innerHTML = html;
  });
}

function questionCardHTML(q, compact) {
  const media = mediaHTML(q.image, q.youtubeUrl, q.youtubeStart, q.youtubeEnd);
  return '<div class="q-card' + (compact ? ' compact' : '') + '" data-qtype="' + esc(q.type) + '">' +
    '<h2 class="q-prompt">' + (q.type === 'blank' ? blankPromptHTML(q) : esc(q.prompt)) + '</h2>' +
    (media ? '<div class="q-media">' + media + '</div>' : '') +
    '</div>';
}

function answerStyleFor(q) {
  if (q.type === 'ox') return OX_STYLES[q.correctIndex] || OX_STYLES[0];
  if (q.type === 'choice') return CHOICE_STYLES[q.correctIndex] || CHOICE_STYLES[0];
  return { shape: '✓', cls: 'c-answer' };
}

function explanationCardHTML(q) {
  const media = mediaHTML(q.explanationImage, q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd);
  const text = q.explanation ? esc(q.explanation) : '<span class="muted">해설이 없어요.</span>';
  let answerLine = '';
  if (q.type === 'present') {
    answerLine = '<div class="exp-answer-line"><span class="card-label">발표 · 토의</span>' +
      '<span class="answer-chip c-answer">💬 정답 없음</span></div>';
  } else {
    const st = answerStyleFor(q);
    answerLine = '<div class="exp-answer-line"><span class="card-label">정답</span>' +
      '<span class="answer-chip ' + st.cls + '"><span class="chip-num" aria-hidden="true">' + st.shape + '</span>' + esc(correctAnswerLabel(q)) + '</span></div>';
  }
  const promptBlock = q.type === 'blank'
    ? '<p style="font-size:15px;font-weight:700;color:var(--ink-2);line-height:1.55;white-space:pre-wrap">' + esc(transformBlankPrompt(q.prompt)) + '</p>' +
      '<p class="blank-filled">✅ ' + esc(filledBlankText(q)) + '</p>'
    : '<p style="font-size:15px;font-weight:700;color:var(--ink-2);line-height:1.55;white-space:pre-wrap">' + esc(q.prompt) + '</p>';
  return '<div class="card exp-card">' +
    answerLine +
    promptBlock +
    '<h3 class="exp-title">💡 해설</h3>' +
    '<p class="exp-text">' + text + '</p>' +
    (media ? '<div class="exp-media">' + media + '</div>' : '') +
    '</div>';
}

function expAnswerCardHTML(q, styles) {
  if (q.type === 'present') {
    return '<div class="exp-answer-card present-card">' +
      '<div class="card-label">발표 · 토의</div>' +
      '<div class="answer-reveal"><span class="shape" aria-hidden="true">💬</span><span class="opt-text">정답이 없는 발표형 문제예요</span></div>' +
      '<div class="exp-prompt-small"><b>문제</b>' + esc(q.prompt) + '</div></div>';
  }
  const st = answerStyleFor(q);
  return '<div class="exp-answer-card ' + st.cls + '">' +
    '<div class="card-label">정답</div>' +
    '<div class="answer-reveal"><span class="shape" aria-hidden="true">' + st.shape + '</span><span class="opt-text">' + esc(correctAnswerLabel(q)) + '</span></div>' +
    (q.type === 'blank'
      ? '<div class="exp-prompt-small"><b>문제</b>' + esc(transformBlankPrompt(q.prompt)) + '</div>' +
        '<div class="blank-filled exp-blank-filled">✅ ' + esc(filledBlankText(q)) + '</div>'
      : '<div class="exp-prompt-small"><b>문제</b>' + esc(q.prompt) + '</div>') +
    '</div>';
}

function computeRanking(players) {
  const arr = Object.values(players || {}).map(function (p) {
    // v3.3.0: 🌰 도토리 모드 — acorn{basket,safe}가 있으면 최종 점수 = 바구니 + 비밀 굴
    const hasAcorn = !!(p.acorn && typeof p.acorn === 'object');
    const acornSum = hasAcorn ? ((Number(p.acorn.basket) || 0) + (Number(p.acorn.safe) || 0)) : 0;
    return {
      id: p.id || '',
      name: p.name || '이름 없음',
      score: hasAcorn ? Math.max(acornSum, Number(p.score) || 0) : Math.max(Number(p.score) || 0, Number(p.bestScore) || 0),
      correctCount: hasAcorn ? (Number(p.acorn.correct) || 0) : (Number(p.correctCount) || 0),
      joinedAt: Number(p.joinedAt) || 0,
    };
  });
  arr.sort(function (a, b) {
    return (b.score - a.score) || (b.correctCount - a.correctCount) || (a.joinedAt - b.joinedAt) || a.name.localeCompare(b.name, 'ko');
  });
  return arr;
}

/* ═════════════════════════ v1.5: 게임 모드 공통 도우미 ═════════════════════════ */
// 교사 시작 화면 모드: 'class'(수업용 · 기본) | 'race'(스피드 레이스) | 'team'(팀 파워업)
function normalizeTeacherMode(mode) {
  return (mode === 'race' || mode === 'acorn' || mode === 'defense' || mode === 'speed' || mode === 'team' || mode === 'solo') ? mode : 'class';
}
function teacherModeLabel(mode) {
  const m = normalizeTeacherMode(mode);
  if (m === 'race') return '🤖 로봇탈출 레이스';
  if (m === 'acorn') return '🌰 숲속 도토리 대작전';
  if (m === 'defense') return '🍰 별빛 디저트 디펜스';
  if (m === 'speed') return '🏴‍☠️ 스피드 레이스';
  if (m === 'team') return '⚡ 팀 파워업';
  if (m === 'solo') return '🔁 반복 모드';
  return '🏫 일반 수업';
}
// v1.5: 게임 모드에서도 발표형(present)은 자동 제외 — 혼자 반복(buildSoloQuestions)과 같은 필터를 재사용해요.
function buildGameQuestions(questions, opts) {
  return buildSoloQuestions(questions, opts);
}
function buildModeQuestions(questions, mode, opts) {
  if (normalizeTeacherMode(mode) === 'class') return buildActiveQuestions(questions, opts || {});
  return buildGameQuestions(questions, opts || {});
}
// 퀴즈의 발표형 개수와 실제 진행 문항 수 (대기실 안내 배지용)
function quizModeInfo(questions, mode) {
  const list = Array.isArray(questions) ? questions : [];
  const total = list.length;
  const presentCount = list.filter(function (q) { return q && q.type === 'present'; }).length;
  const m = normalizeTeacherMode(mode);
  const actual = (m === 'class') ? total : (total - presentCount);
  return { mode: m, total: total, presentCount: presentCount, actual: actual, excluded: (m === 'class') ? 0 : presentCount };
}


/* ═════════════════════════ 반복 모드 ═════════════════════════ */
function savedNickname() {
  try { return String(localStorage.getItem(NICKNAME_KEY) || '').trim(); } catch (e) { return ''; }
}
function enterSolo(opts) {
  const o = opts || {};
  // v1.8.4: ?solo= 링크·QR로 들어온 학생 전용 모드 (교사가 홈에서 직접 누르면 false = 교사 미리보기)
  SO.studentShareMode = !!o.studentShareMode;
  SO.shareOpts = {
    shuffleQuestions: SO.studentShareMode ? !!o.shuffleQuestions : false,
    shuffleOptions: SO.studentShareMode ? !!o.shuffleOptions : false,
  };
  showScreen('solo');
  // v1.8.4: ?solo= 학생 공유 모드는 BGM·효과음·상단 BGM/볼륨 컨트롤 없이 깔끔하게 (교사 미리보기는 그대로)
  audio.setSilent(SO.studentShareMode);
  audio.setBgmAllowed(!SO.studentShareMode);
  stopSoloTimer();
  SO.phase = 'config';
  SO.nickname = SO.nickname || savedNickname() || '';
  SO.leader.submitted = false;
  renderSoloConfig();
}

function stopSoloTimer() {
  if (SO.timerId) { clearInterval(SO.timerId); SO.timerId = null; }
}

// v1.4: 혼자 반복에서는 발표형(present)을 자동으로 빼요. (수업용 모드에서는 그대로 동작)
function buildSoloQuestions(questions, opts) {
  const list = (questions || []).filter(function (q) { return q && q.type !== 'present'; });
  return buildActiveQuestions(list, opts || {});
}

// v1.8.4: 반복 모드 시작 화면의 닉네임 입력 · 시작 버튼 (교사 미리보기 · 학생 공유 공통)
function bindSoloConfigInputs(noSolo) {
  const nickInput = $('#solo-nickname');
  if (nickInput) nickInput.addEventListener('input', function () {
    SO.nickname = String(nickInput.value || '').trim().slice(0, 12);
    try { if (SO.nickname) localStorage.setItem(NICKNAME_KEY, SO.nickname); } catch (e) {}
  });
  const startBtn = $('#btn-solo-start');
  if (startBtn) startBtn.addEventListener('click', function () {
    if (!state.quiz.questions.length) { toast('퀴즈에 문제가 없어요. 편집기에서 문제를 추가해 주세요.'); return; }
    if (noSolo) { toast('발표형 문제만 있어서 혼자 반복에서 풀 문제가 없어요. 수업용 모드에서 써 주세요.'); return; }
    startSolo();
  });
}

// v2.4.1: 제목에 {학생N} 이 있으면 우리 반 이름(명단이 비면 가상 이름)으로 자동 치환
function soloQuizTitle(fallback) {
  const t = state.quiz.title || fallback || '';
  return (typeof rosterApplyText === 'function') ? rosterApplyText(t) : t;
}
// v1.8.4: ?solo= 링크·QR로 들어온 학생 전용 시작 화면 — 퀴즈 제목 · 문제 수 · 최고 점수 · 닉네임 · 시작하기만!
function renderSoloShareIntro(best, soloCount, presentCount, noSolo) {
  const countLabel = (presentCount > 0 ? '발표형 제외 ' : '') + soloCount + '문제';
  const bestHtml = (best && best.score > 0)
    ? '<div class="solo-share-best" id="solo-share-best">🏆 내 최고 점수 <b>' + fmtNum(best.score) + '점</b></div>'
    : '';
  return '<div class="solo-wrap"><div class="card solo-config solo-share-config" data-solo-share="1">' +
    '<span class="stage-pill">🔁 반복 학습</span>' +
    '<h2 class="solo-share-title" id="solo-share-title">' + esc(soloQuizTitle('제목 없음')) + '</h2>' +
    '<p class="solo-share-count" id="solo-share-count" data-solo-count>' + esc(countLabel) + '</p>' +
    bestHtml +
    (noSolo ? '<p class="solo-note warn" id="solo-empty-note">💬 이 퀴즈는 발표형 문제만 있어서 풀 문제가 없어요. 선생님께 알려 주세요.</p>' : '') +
    '<label class="field solo-nick-field"><span>닉네임 <small>(우리 반 TOP 10에 올릴 이름 · 비워도 돼요)</small></span>' +
    '<input class="input" id="solo-nickname" type="text" maxlength="12" autocomplete="off" placeholder="예: 지우" value="' + esc(SO.nickname || '') + '"></label>' +
    '<div class="solo-actions solo-share-actions"><button type="button" class="btn primary xl block" id="btn-solo-start"' + (noSolo ? ' disabled' : '') + '>시작하기 →</button></div>' +
    '</div></div>';
}

function renderSoloConfig() {
  const root = $('#solo-root');
  const best = getBest();
  const qCount = state.quiz.questions.length;
  const soloCount = state.quiz.questions.filter(function (q) { return q && q.type !== 'present'; }).length;
  const presentCount = qCount - soloCount;
  const noSolo = soloCount === 0;
  // v1.8.4: 학생 공유(?solo=) 모드는 학생 전용 깔끔한 시작 화면만 — 관리자성 토글·QR·홈 전부 숨김
  if (SO.studentShareMode) {
    root.innerHTML = renderSoloShareIntro(best, soloCount, presentCount, noSolo);
    bindSoloConfigInputs(noSolo);
    return;
  }
  root.innerHTML =
    '<div class="solo-wrap"><div class="card solo-config" data-solo-share="0">' +
    // v1.8.3: 반복 모드 시작 화면 상단 — 교사가 칠판에 띄워 바로 찍게 하는 📲 QR 버튼
    '<div class="solo-config-head">' +
    '<span class="stage-pill">🔁 반복 모드 · 교사 미리보기</span>' +
    soloQrButtonHTML() +
    '</div>' +
    '<h2>혼자 반복 미리보기 · 학생 공유 QR</h2>' +
    '<p class="muted" style="font-weight:600">학생에게 <b>📲 QR</b>을 보여 주면 학생 전용 반복 학습 화면이 열려요. 아래 설정은 이 교사 미리보기에 적용되고, 학생에게 보낼 섞기 옵션은 <b>📲 QR</b>에서 골라요.</p>' +
    '<div class="solo-stats">' +
    '<div class="solo-stat"><span>퀴즈</span><b title="' + esc(soloQuizTitle('')) + '">' + esc(soloQuizTitle('제목 없음')) + '</b></div>' +
    '<div class="solo-stat"><span>문제 수</span><b data-solo-count>' + soloCount + '문제</b></div>' +
    '<div class="solo-stat best"><span>🏆 최고 점수</span><b>' + (best && best.score > 0 ? fmtNum(best.score) + '점' : '기록 없음') + '</b></div>' +
    '</div>' +
    (presentCount > 0 && !noSolo ? '<p class="solo-note" id="solo-present-note">💬 발표형 ' + presentCount + '문제는 혼자 반복에서 빠져요. (전체 ' + qCount + '문제 중 ' + soloCount + '문제로 진행)</p>' : '') +
    (noSolo ? '<p class="solo-note warn" id="solo-empty-note">💬 이 퀴즈는 발표형 문제만 있어서 혼자 반복에서 풀 문제가 없어요. 수업용 모드에서 쓰거나 편집기에서 문제를 추가해 주세요.</p>' : '') +
    '<label class="field solo-nick-field"><span>🏆 우리 반 TOP 10에 올릴 닉네임 <small>(비워 두고 완료 후 입력해도 돼요)</small></span>' +
    '<input class="input" id="solo-nickname" type="text" maxlength="12" autocomplete="off" placeholder="예: 지우" value="' + esc(SO.nickname || '') + '"></label>' +
    '<div class="settings-inline" id="solo-settings"></div>' +
    '<div class="solo-actions"><button type="button" class="btn ghost" data-go="home">← 홈</button>' +
    '<button type="button" class="btn primary xl" id="btn-solo-start"' + (noSolo ? ' disabled' : '') + '>도전 시작! 🚀</button></div>' +
    '</div></div>';
  mountSettings($('#solo-settings'), { solo: true });
  bindSoloConfigInputs(noSolo);
}

function startSolo() {
  const soloList = (state.quiz.questions || []).filter(function (q) { return q && q.type !== 'present'; });
  if (!soloList.length) { toast('발표형 문제만 있어서 혼자 반복에서 풀 문제가 없어요.'); renderSoloConfig(); return; }
  // v1.8.4: 학생 공유 모드에서는 교사가 QR에 넣은 섞기 옵션(?solo=...&sq=1&sc=1)을 자동 적용 (학생이 바꿀 수 없음)
  const shufQ = SO.studentShareMode ? !!(SO.shareOpts && SO.shareOpts.shuffleQuestions) : !!settings.shuffleQuestions;
  const shufO = SO.studentShareMode ? !!(SO.shareOpts && SO.shareOpts.shuffleOptions) : !!settings.shuffleOptions;
  SO.questions = buildSoloQuestions(state.quiz.questions, {
    shuffleQuestions: shufQ,
    shuffleOptions: shufO,
  });
  if (!SO.questions.length) { toast('문제가 없어요.'); return; }
  SO.idx = 0; SO.score = 0; SO.combo = 0; SO.maxCombo = 0; SO.correctCount = 0;
  SO.answers = []; SO.prevBest = getBest(); SO.newBest = false; SO.lastAnswered = null;
  SO.draft = null;
  SO.leader.submitted = false; SO.leader.note = ''; SO.leader.quizKey = ''; SO.leaderAccuracy = 0;
  audio.newRound(); // v1.7: 반복 모드 도전 시작마다 배경음악 새 랜덤 곡
  beginSoloQuestion();
}

function beginSoloQuestion() {
  SO.phase = 'question';
  SO.draft = null;
  SO.questionStartedAt = Date.now();
  const q = SO.questions[SO.idx];
  SO.questionEndsAt = SO.questionStartedAt + (q.type === 'present' ? 0 : q.timeLimit * 1000);
  SO.lastTickSec = null;
  renderSolo();
  if (q.type === 'present') { stopSoloTimer(); return; }
  updateTimerUI($('#solo-root'), SO.questionEndsAt - Date.now(), q.timeLimit * 1000);
  stopSoloTimer();
  SO.timerId = setInterval(soloTick, 100);
}

function soloTick() {
  if (SO.phase !== 'question') { stopSoloTimer(); return; }
  const q = SO.questions[SO.idx];
  if (!q || q.type === 'present') { stopSoloTimer(); return; }
  const remain = SO.questionEndsAt - Date.now();
  updateTimerUI($('#solo-root'), remain, q.timeLimit * 1000);
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== SO.lastTickSec) { SO.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0) answerSolo(null);
}

function soloSpeedBase(q, ms) {
  const limitMs = q.timeLimit * 1000;
  const ratio = 1 - Math.min(1, ms / limitMs);
  return Math.max(10, Math.round((q.points * (0.5 + 0.5 * ratio)) / 10) * 10);
}
function soloScore(q, ms, combo) {
  const base = soloSpeedBase(q, ms);
  const bonus = combo >= 2 ? Math.min(combo, 6) * 50 : 0;
  return { base: base, bonus: bonus, total: base + bonus };
}

// v1.8.4: 반복 모드 방(mode: 'solo') — 학생 답안 채점(학생 화면 즉시 피드백 · 교사 대시보드 공용)
// raw: { choice | text | match | order, elapsed, timeout } · prevRecs: 앞 문제들의 채점 기록(콤보 계산용)
function practiceGradeAnswer(q, raw, prevRecs) {
  const limitMs = Math.max(1, (Number(q.timeLimit) || 30) * 1000);
  const r = raw || {};
  const timeout = !!r.timeout;
  const elapsedRaw = Number(r.elapsed);
  const ms = Math.max(0, Math.min(limitMs, Number.isFinite(elapsedRaw) ? elapsedRaw : 0));
  const detail = timeout ? { correct: false, partial: false, correctPairs: 0, totalPairs: (q.type === 'match' ? (q.pairs || []).length : 0) } : gradeDetail(q, r);
  let combo = 0;
  (prevRecs || []).forEach(function (rec) {
    if (rec && rec.correct === true) combo += 1;
    else combo = 0;
  });
  let base = 0, bonus = 0, gained = 0;
  if (timeout) {
    combo = 0;
  } else if (detail.correct) {
    combo += 1;
    const sc = soloScore(q, ms, combo);
    base = sc.base; bonus = sc.bonus; gained = sc.total;
  } else if (detail.partial) {
    combo = 0;
    base = matchPartialPoints(soloSpeedBase(q, ms), detail);
    gained = base;
  } else {
    combo = 0;
  }
  const rec = {
    correct: timeout ? false : !!detail.correct,
    partial: timeout ? false : !!detail.partial,
    timeout: !!timeout,
    gained: gained, base: base, bonus: bonus, total: gained, ms: ms, combo: combo,
  };
  if (q.type === 'choice' || q.type === 'ox') rec.choice = (r.choice == null ? null : Number(r.choice));
  else if (q.type === 'match') {
    rec.match = Array.isArray(r.match) ? r.match.slice() : null;
    rec.matchCorrect = timeout ? 0 : (Number(detail.correctPairs) || 0);
    rec.matchTotal = timeout ? (q.pairs || []).length : (detail.totalPairs != null ? Number(detail.totalPairs) : (q.pairs || []).length);
  } else if (q.type === 'short' || q.type === 'blank') rec.text = String(r.text == null ? '' : r.text);
  else if (q.type === 'order') rec.order = Array.isArray(r.order) ? r.order.slice() : [];
  return rec;
}

function soloDraftFor(q) {
  if (!SO.draft || SO.draft.idx !== SO.idx) {
    SO.draft = { idx: SO.idx, match: null, matchActive: null, order: [], text: '' };
  }
  if (q && q.type === 'match') {
    const n = (q.pairs || []).length;
    if (!Array.isArray(SO.draft.match) || SO.draft.match.length !== n) {
      SO.draft.match = new Array(n).fill(null);
      SO.draft.matchActive = null;
    }
  }
  return SO.draft;
}

function refreshSoloAnswerArea() {
  const root = $('#solo-root');
  if (!root || SO.phase !== 'question') return;
  const q = SO.questions[SO.idx];
  if (!q || q.type === 'present' || q.type === 'choice' || q.type === 'ox') return;
  const area = root.querySelector('#answer-area');
  if (!area) return;
  const d = soloDraftFor(q);
  area.innerHTML = answerAreaHTML(q, { interactive: true, mode: 'solo', match: d.match, matchActive: d.matchActive, order: d.order, text: d.text });
  drawMatchLines(root);
}

function submitSoloPayload(payload) {
  if (SO.phase !== 'question') return;
  const q = SO.questions[SO.idx];
  if (!q || q.type === 'present' || !payload) return;
  const now = Date.now();
  const ms = Math.max(0, Math.min(q.timeLimit * 1000, now - SO.questionStartedAt));
  const detail = gradeDetail(q, payload);
  const correct = detail.correct;
  let gained = { base: 0, bonus: 0, total: 0 };
  if (detail.correct) {
    SO.combo += 1;
    SO.maxCombo = Math.max(SO.maxCombo, SO.combo);
    gained = soloScore(q, ms, SO.combo);
    SO.score += gained.total;
    SO.correctCount += 1;
  } else if (detail.partial) {
    // v1.4: 선잇기 일부 정답은 비례 부분 점수만 (콤보 초기화 · 콤보 보너스 없음 · 정답 수 미포함)
    SO.combo = 0;
    const partialBase = matchPartialPoints(soloSpeedBase(q, ms), detail);
    gained = { base: partialBase, bonus: 0, total: partialBase };
    SO.score += partialBase;
  } else {
    SO.combo = 0;
  }
  const rec = Object.assign({}, payload, { correct: correct, partial: detail.partial, ms: ms, base: gained.base, bonus: gained.bonus, total: gained.total });
  if (q.type === 'match') { rec.matchCorrect = detail.correctPairs; rec.matchTotal = detail.totalPairs; }
  SO.answers.push(rec);
  SO.lastAnswered = Object.assign({}, rec, { timeout: false });
  SO.phase = 'feedback';
  stopSoloTimer();
  audio.sfx(detail.partial ? 'pop' : (correct ? 'correct' : 'wrong'));
  renderSolo();
}

function answerSolo(choice) {
  if (SO.phase !== 'question') return;
  const q = SO.questions[SO.idx];
  if (!q || q.type === 'present') return;
  if (choice === null) {
    const ms = Math.max(0, Math.min(q.timeLimit * 1000, Date.now() - SO.questionStartedAt));
    SO.combo = 0;
    const rec = { choice: null, correct: false, partial: false, ms: ms, base: 0, bonus: 0, total: 0 };
    if (q.type === 'match') { rec.matchCorrect = 0; rec.matchTotal = (q.pairs || []).length; }
    SO.answers.push(rec);
    SO.lastAnswered = Object.assign({}, rec, { timeout: true });
    SO.phase = 'feedback';
    stopSoloTimer();
    audio.sfx('timeup');
    renderSolo();
    return;
  }
  submitSoloPayload({ choice: choice });
}

function soloRevealPresent() {
  if (SO.phase !== 'question') return;
  const q = SO.questions[SO.idx];
  if (!q || q.type !== 'present') return;
  const rec = { present: true, correct: null, timeout: false, base: 0, bonus: 0, total: 0, ms: 0 };
  SO.answers.push(rec);
  SO.lastAnswered = rec;
  SO.phase = 'feedback';
  stopSoloTimer();
  audio.sfx('pop');
  renderSolo();
}

function soloNext() {
  if (SO.phase !== 'feedback') return;
  if (SO.idx + 1 < SO.questions.length) {
    SO.idx += 1;
    beginSoloQuestion();
  } else finishSolo();
}

// v1.8.4: 학생 공유 모드의 「처음부터 다시 풀기」 — 확인 후 1번 문제부터 새로 시작
async function restartSoloFromStart() {
  if (currentScreen !== 'solo' || !SO.questions.length) return;
  const ok = await confirmDialog({
    title: '처음부터 다시 풀까요?',
    message: '지금까지 푼 내용이 사라지고 첫 문제부터 다시 시작해요.',
    okText: '처음부터 다시 풀기', cancelText: '계속 풀기',
  });
  if (!ok) return;
  startSolo();
}

// v1.8.4: 학생 공유 모드에는 홈·그만 풀기 대신 「처음부터 다시 풀기」만 (교사 미리보기는 기존 그대로)
function soloRestartButtonHTML(sm) {
  return SO.studentShareMode
    ? '<button type="button" class="btn ghost sm solo-restart-btn" id="btn-solo-restart" data-solo-restart="1">처음부터 다시 풀기</button>'
    : '<button type="button" class="btn ghost sm" data-go="home">그만 풀기</button>';
}

function finishSolo() {
  stopSoloTimer();
  SO.phase = 'result';
  const prevScore = (SO.prevBest && SO.prevBest.score) || 0;
  const scorable = SO.questions.filter(isScorable).length;
  SO.leaderAccuracy = scorable ? Math.round(SO.correctCount / scorable * 100) : 0;
  SO.leader.rows = SO.leader.rows || [];
  SO.leader.error = '';
  SO.leader.quizKey = leaderboardQuizKey();
  if (SO.score > prevScore) {
    SO.newBest = true;
    saveBest({
      score: SO.score,
      accuracy: scorable ? Math.round(SO.correctCount / scorable * 100) : 0,
      maxCombo: SO.maxCombo,
      at: Date.now(),
    });
  }
  renderSolo();
  if (SO.newBest) { launchConfetti(); audio.sfx('podium'); }
  // v1.8: 닉네임이 있으면 우리 반 TOP 10 랭킹에 자동으로 올려요 (없으면 결과 화면에서 입력)
  if (SO.score > 0 && String(SO.nickname || '').trim()) submitSoloScore();
}

function renderSolo() {
  const root = $('#solo-root');
  if (!root) return;
  if (SO.phase === 'question') { renderSoloQuestion(root); return; }
  if (SO.phase === 'feedback') { renderSoloFeedback(root); return; }
  if (SO.phase === 'result') { renderSoloResult(root); return; }
  renderSoloConfig();
}

function renderSoloQuestion(root) {
  const q = SO.questions[SO.idx];
  const isPresent = q.type === 'present';
  const topBarBar =
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">문제 <b>' + (SO.idx + 1) + '</b> / ' + SO.questions.length + '</span>' +
    typePillHTML(q) + '</div>' +
    '<div class="stage-left">' +
    (SO.combo >= 2 ? '<span class="combo-pill active">🔥 ' + SO.combo + '연속</span>' : '') +
    '<span class="score-pill">⭐ <b>' + fmtNum(SO.score) + '</b>점</span>' +
    soloQrButtonHTML() +
    '</div></div>';

  if (isPresent) {
    root.innerHTML =
      '<div class="stage stage-solo stage-solo-present">' +
      topBarBar +
      questionCardHTML(q, false) +
      '<div id="answer-area" data-answer-area>' + presentBannerHTML(q, { mode: 'solo' }) + '</div>' +
      '<div class="stage-actions center">' +
      soloRestartButtonHTML() +
      '<button type="button" class="btn primary xl" id="btn-solo-reveal">정답/해설 보기</button>' +
      '</div>' +
      '</div>';
    bindBrokenImages(root);
    return;
  }

  const d = soloDraftFor(q);
  root.innerHTML =
    '<div class="stage stage-solo">' +
    topBarBar +
    timerHTML() +
    questionCardHTML(q, false) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: true, mode: 'solo', match: d.match, matchActive: d.matchActive, order: d.order, text: d.text }) + '</div>' +
    '<div class="stage-actions center">' + soloRestartButtonHTML() + '</div>' +
    '</div>';
  bindBrokenImages(root);
  drawMatchLines(root);
}

function renderSoloFeedback(root) {
  const q = SO.questions[SO.idx];
  const fb = SO.lastAnswered || { correct: false, timeout: true, total: 0, base: 0, bonus: 0 };
  const isLast = SO.idx + 1 >= SO.questions.length;
  const bar =
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">문제 <b>' + (SO.idx + 1) + '</b> / ' + SO.questions.length + '</span>' +
    typePillHTML(q) + '</div>' +
    '<div class="stage-left">' +
    '<span class="score-pill">⭐ <b>' + fmtNum(SO.score) + '</b>점</span>' +
    soloQrButtonHTML() +
    '</div>' +
    '</div>';

  if (q.type === 'present') {
    root.innerHTML =
      '<div class="stage stage-solo-feedback">' +
      bar +
      '<div class="feedback-hero talk">' +
      '<div class="fb-emoji" aria-hidden="true">💬</div>' +
      '<div class="fb-title">발표 · 토의</div>' +
      '<div class="fb-sub">정답이나 점수가 없는 문제예요</div>' +
      '</div>' +
      explanationCardHTML(q) +
      '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-solo-next">' + (isLast ? '결과 보기 🏁' : '다음 문제 →') + '</button></div>' +
      '</div>';
    bindBrokenImages(root);
    const nb = $('#btn-solo-next');
    if (nb) nb.addEventListener('click', soloNext);
    return;
  }

  let cls = 'wrong', emoji = '😅', title = '아쉬워요!', sub = '정답은 "' + correctAnswerLabel(q) + '"';
  let partialBadge = '';
  const partialMatch = q.type === 'match' && !fb.timeout && isPartialRecord(q, fb);
  if (fb.correct) {
    cls = 'correct'; emoji = '🎉'; title = '정답! +' + fmtNum(fb.total) + '점';
    sub = '기본 ' + fmtNum(fb.base) + '점' + (fb.bonus ? ' + 🔥 콤보 ' + fmtNum(fb.bonus) + '점' : '') + ' · 총점 ' + fmtNum(SO.score) + '점';
  } else if (fb.timeout) {
    cls = 'timeout'; emoji = '⏰'; title = '시간 초과!';
    sub = '정답은 "' + correctAnswerLabel(q) + '"';
  } else if (partialMatch) {
    const st = matchPairStats(q, fb);
    const cp = (fb.matchCorrect != null) ? Number(fb.matchCorrect) : st.correct;
    const tp = (fb.matchTotal != null) ? Number(fb.matchTotal) : st.total;
    cls = 'partial'; emoji = '🔗'; title = cp + '/' + tp + '쌍 정답!';
    sub = '총점 ' + fmtNum(SO.score) + '점';
    partialBadge = '<div class="fb-partial-badge" data-partial-badge>' + cp + '/' + tp + '쌍 정답 · +' + fmtNum(fb.total) + '점 (부분 점수)</div>';
  } else {
    const isChoiceType = q.type === 'choice' || q.type === 'ox';
    sub = (isChoiceType ? '정답은 "' : '내 답: "' + formatAnswerText(q, fb) + '" · 정답은 "') + correctAnswerLabel(q) + '"';
  }
  const matchReview = (q.type === 'match' && !fb.timeout) ? matchReviewHTML(q, fb) : '';

  root.innerHTML =
    '<div class="stage stage-solo-feedback">' +
    bar +
    '<div class="feedback-hero ' + cls + '">' +
    '<div class="fb-emoji" aria-hidden="true">' + emoji + '</div>' +
    '<div class="fb-title">' + esc(title) + '</div>' +
    (partialBadge || (fb.correct ? '<div class="fb-points">' + esc(sub) + '</div>' : '<div class="fb-sub">' + esc(sub) + '</div>')) +
    (partialBadge ? '<div class="fb-sub">' + esc(sub) + '</div>' : '') +
    '</div>' +
    matchReview +
    explanationCardHTML(q) +
    '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-solo-next">' + (isLast ? '결과 보기 🏁' : '다음 문제 →') + '</button></div>' +
    '</div>';

  bindBrokenImages(root);
  const nextBtn = $('#btn-solo-next');
  if (nextBtn) nextBtn.addEventListener('click', soloNext);
}

function renderSoloResult(root) {
  const total = SO.questions.length;
  const scorable = SO.questions.filter(isScorable).length;
  const accuracy = scorable ? Math.round(SO.correctCount / scorable * 100) : 0;
  const prevScore = (SO.prevBest && SO.prevBest.score) || 0;
  const items = SO.questions.map(function (q, i) {
    const a = SO.answers[i];
    let cls = 'none', mark = '–', pts = '0점', ansText = '답하지 않음';
    if (q.type === 'present') {
      cls = 'talk'; mark = '💬'; pts = '—';
      ansText = '발표 · 토의 (점수 없음)';
    } else if (a) {
      if (a.correct) { cls = 'ok'; mark = 'O'; pts = '+' + fmtNum(a.total) + '점'; }
      else if (isPartialRecord(q, a)) {
        const st = matchPairStats(q, a);
        const cp = (a.matchCorrect != null) ? Number(a.matchCorrect) : st.correct;
        const tp = (a.matchTotal != null) ? Number(a.matchTotal) : st.total;
        cls = 'part'; mark = '△'; pts = '+' + fmtNum(a.total) + '점';
        ansText = a.timeout ? '시간 초과' : (cp + '/' + tp + '쌍 정답 · 내 답: ' + formatAnswerText(q, a));
      }
      else { cls = 'bad'; mark = 'X'; pts = '0점'; }
      if (ansText === '답하지 않음') ansText = a.timeout ? '시간 초과' : '내 답: ' + formatAnswerText(q, a);
    }
    return '<div class="review-item ' + cls + '">' +
      '<span class="rv-mark" aria-hidden="true">' + mark + '</span>' +
      '<span class="rv-body"><span class="rv-q">' + (i + 1) + '. ' + esc(q.type === 'blank' ? transformBlankPrompt(q.prompt) : q.prompt) + '</span>' +
      '<span class="rv-a">' + esc(ansText) + (q.type === 'present' ? '' : ' · 정답: ' + esc(correctAnswerLabel(q))) + '</span></span>' +
      '<span class="rv-pts">' + pts + '</span>' +
      '</div>';
  }).join('');

  root.innerHTML =
    '<div class="stage stage-solo-result">' +
    '<div class="final-hero">' +
    '<div class="final-emoji" aria-hidden="true">🏁</div>' +
    '<div class="final-title">한 판 완료!</div>' +
    '<div class="final-score-big">' + fmtNum(SO.score) + '점</div>' +
    (SO.newBest ? '<div class="new-best">🎉 신기록! ' + (prevScore > 0 ? '(이전 ' + fmtNum(prevScore) + '점)' : '첫 기록이에요') + '</div>' : '<div class="result-stats">최고 점수 ' + fmtNum(prevScore) + '점 · 다시 도전해 봐요!</div>') +
    '<div class="result-stats">정답 ' + SO.correctCount + '/' + scorable + ' · 정답률 ' + accuracy + '% · 최고 콤보 ' + SO.maxCombo + '연속</div>' +
    '</div>' +
    '<div id="solo-leader-slot">' + soloLeaderboardCardHTML() + '</div>' +
    '<div class="review-list">' + items + '</div>' +
    '<div class="stage-actions center">' +
    (SO.studentShareMode
      ? '<button type="button" class="btn primary xl" id="btn-solo-again">처음부터 다시 풀기</button>'
      : '<button type="button" class="btn primary xl" id="btn-solo-again">🔁 다시 풀기</button>' +
        '<button type="button" class="btn ghost" data-go="home">홈으로</button>') +
    '</div>' +
    '</div>';

  const againBtn = $('#btn-solo-again');
  if (againBtn) againBtn.addEventListener('click', startSolo);
  ensureSoloLeaderSub();
  bindSoloLeaderboard();
}

/* ── v1.8: 반복 모드 🏆 우리 반 TOP 10 랭킹 ── */
function soloLeaderboardCardHTML() {
  const L = SO.leader;
  const rows = L.rows || [];
  const myName = normName(SO.nickname || '');
  const rowsHtml = rows.length ? rows.map(function (r, i) {
    const mine = myName && normName(r.name) === myName;
    const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : (i + 1)));
    return '<li class="solo-leader-row' + (mine ? ' mine' : '') + ' rank-' + (i + 1) + '" data-leader-rank="' + (i + 1) + '">' +
      '<span class="slr-medal" aria-hidden="true">' + medal + '</span>' +
      '<span class="slr-name">' + esc(r.name) + (mine ? ' <small>(나)</small>' : '') + '</span>' +
      '<span class="slr-score"><b>' + fmtNum(r.score) + '</b>점</span>' +
      '<span class="slr-meta">정답률 ' + (Number(r.accuracy) || 0) + '%</span>' +
      '</li>';
  }).join('') : '<li class="solo-leader-empty">아직 기록이 없어요. 첫 번째 기록의 주인공이 되어 보세요!</li>';
  const showForm = SO.score > 0 && !L.submitted;
  return '<div class="card solo-leader" id="solo-leaderboard" data-local="' + (L.local ? '1' : '0') + '">' +
    '<div class="card-head-row"><h3>🏆 우리 반 TOP 10</h3>' +
    '<span class="pill-soft solo-leader-mode" id="solo-leader-mode">' + (L.local ? '💾 이 기기 저장' : '🟢 실시간 랭킹') + '</span></div>' +
    '<p class="solo-leader-sub">' + esc(soloQuizTitle('퀴즈')) + ' · 높은 점수 순 10명</p>' +
    (L.note ? '<p class="solo-leader-note">' + esc(L.note) + '</p>' : '') +
    (L.submitted ? '<p class="solo-leader-done" id="solo-leader-done">✅ ' + esc(SO.nickname || '') + '님의 ' + fmtNum(SO.score) + '점을 랭킹에 올렸어요!</p>' : '') +
    (showForm
      ? '<div class="solo-leader-form"><input id="solo-leader-name" class="input" type="text" maxlength="12" autocomplete="off" placeholder="랭킹에 올릴 닉네임" aria-label="랭킹 닉네임" value="' + esc(SO.nickname || '') + '">' +
        '<button type="button" class="btn primary sm" id="solo-leader-submit">🏆 기록 올리기</button></div>'
      : '') +
    '<ol class="solo-leader-list">' + rowsHtml + '</ol>' +
    '</div>';
}
function refreshSoloLeaderboard() {
  const el = document.querySelector('#solo-root #solo-leaderboard');
  if (!el) return;
  el.outerHTML = soloLeaderboardCardHTML();
  bindSoloLeaderboard();
}
function bindSoloLeaderboard() {
  const input = document.querySelector('#solo-root #solo-leader-name');
  const btn = document.querySelector('#solo-root #solo-leader-submit');
  if (input) input.addEventListener('input', function () {
    SO.nickname = String(input.value || '').trim().slice(0, 12);
    try { if (SO.nickname) localStorage.setItem(NICKNAME_KEY, SO.nickname); } catch (e) {}
  });
  if (btn) btn.addEventListener('click', function () {
    const nm = String((input && input.value) || SO.nickname || '').trim().slice(0, 12);
    if (!nm) { toast('랭킹에 표시할 닉네임을 입력해 주세요.'); if (input) input.focus(); return; }
    SO.nickname = nm;
    try { localStorage.setItem(NICKNAME_KEY, nm); } catch (e) {}
    submitSoloScore();
  });
}
function ensureSoloLeaderSub() {
  const quizKey = SO.leader.quizKey || leaderboardQuizKey();
  if (SO.leader.quizKey === quizKey && SO.leader.unsub) return;
  if (SO.leader.unsub) { try { SO.leader.unsub(); } catch (e) {} }
  SO.leader.quizKey = quizKey;
  SO.leader.loading = true;
  SO.leader.unsub = leaderboardSubscribe(quizKey, function (res) {
    SO.leader.rows = res.rows || [];
    SO.leader.local = !!res.local;
    SO.leader.note = res.note || '';
    SO.leader.loading = false;
    refreshSoloLeaderboard();
  });
}
function submitSoloScore() {
  const name = String(SO.nickname || '').trim().slice(0, 12);
  if (!name) { toast('랭킹에 표시할 닉네임을 입력해 주세요.'); return; }
  if (SO.score <= 0) { toast('점수를 획득하면 랭킹에 올릴 수 있어요!'); return; }
  const quizKey = SO.leader.quizKey || leaderboardQuizKey();
  // 이미 더 높은 내 기록이 랭킹에 있으면 덮어쓰지 않아요 (서버 규칙은 유효한 문자열이면 덮어쓰기 허용)
  const existing = (SO.leader.rows || []).find(function (r) { return normName(r.name) === normName(name); });
  if (existing && Number(existing.score) >= Number(SO.score)) {
    SO.leader.submitted = true;
    SO.leader.note = '이미 더 높은 내 기록(' + fmtNum(existing.score) + '점)이 랭킹에 있어요.';
    refreshSoloLeaderboard();
    return;
  }
  SO.leader.submitted = true;
  SO.leader.note = '';
  SO.leader.rows = leaderboardRowsFromMap(leaderboardLocalMerge(quizKey, name, sanitizeLeaderEntry({
    name: name, score: SO.score, accuracy: SO.leaderAccuracy || 0, combo: SO.maxCombo || 0, at: Date.now(),
  })));
  refreshSoloLeaderboard();
  leaderboardSubmit(quizKey, {
    name: name, score: SO.score, accuracy: SO.leaderAccuracy || 0, combo: SO.maxCombo || 0, at: Date.now(),
  }).then(function (res) {
    if (res && res.fallback) {
      SO.leader.note = '실시간 랭킹 연결이 안 돼 이 기기에만 저장했어요.';
      SO.leader.local = true;
      refreshSoloLeaderboard();
    }
  });
}

/* ═════════════════════════ v1.8.3: 반복 모드 전용 QR 코드 · ?solo= 바로 입장 ═════════════════════════ */
// 저장소 퀴즈(quizzes/index.json)는 파일명(확장자 제외)을 기본 id로 써요. 예: social-5-2-p134-139.json → social-5-2-p134-139
// ?solo= 값은 파일명(+경로) · 확장자 뺀 이름 · 퀴즈 JSON의 id 중 아무거나와 정확히 매칭돼요.
function repoQuizFileBase(file) {
  const clean = String(file || '').trim().split('#')[0].split('?')[0];
  const parts = clean.split('/');
  return parts[parts.length - 1] || '';
}
function repoQuizId(r) {
  if (!r) return '';
  const base = repoQuizFileBase(r.file);
  return base.replace(/\.json$/i, '') || String(r.id || '').trim() || String(r.key || '');
}
function repoQuizMatchesId(r, rawId) {
  let want = String(rawId == null ? '' : rawId).trim();
  if (!want) return false;
  try { want = decodeURIComponent(want).trim(); } catch (e) { /* 그대로 사용 */ }
  if (!want) return false;
  const base = repoQuizFileBase(r && r.file);
  const candidates = [repoQuizId(r), base, String((r && r.file) || ''), String((r && r.id) || ''), String((r && r.key) || '')];
  const low = want.toLowerCase();
  for (let i = 0; i < candidates.length; i++) {
    const c = String(candidates[i] || '').trim();
    if (c && (c === want || c.toLowerCase() === low)) return true;
  }
  return false;
}
function findRepoQuizById(rawId) {
  const id = String(rawId == null ? '' : rawId).trim();
  if (!id) return null;
  for (let i = 0; i < repoQuizzes.length; i++) {
    if (repoQuizMatchesId(repoQuizzes[i], id)) return repoQuizzes[i];
  }
  return null;
}
// 같은 퀴즈인지: 제목 · 문제 수 · 첫/마지막 문제 지문이 모두 같아야 같은 퀴즈로 봐요 (편집본과 공식본을 구분)
function sameQuizContents(a, b) {
  if (!a || !b) return false;
  const qa = Array.isArray(a.questions) ? a.questions : [];
  const qb = Array.isArray(b.questions) ? b.questions : [];
  if (qa.length !== qb.length) return false;
  if (String(a.title || '').trim() !== String(b.title || '').trim()) return false;
  if (!qa.length) return true;
  return String(qa[0].prompt || '') === String(qb[0].prompt || '') &&
    String(qa[qa.length - 1].prompt || '') === String(qb[qb.length - 1].prompt || '');
}
// 지금 반복 모드에 올라온 퀴즈가 저장소 공식 퀴즈와 같으면 그 저장소 항목을 돌려줘요 (없으면 null = 내 보관함 전용 퀴즈)
function findRepoQuizForQuiz(quiz) {
  if (!quiz) return null;
  if (SO.repoId) {
    const byId = findRepoQuizById(SO.repoId);
    if (byId && byId.quiz && sameQuizContents(byId.quiz, quiz)) return byId;
  }
  for (let i = 0; i < repoQuizzes.length; i++) {
    const r = repoQuizzes[i];
    if (r && r.quiz && sameQuizContents(r.quiz, quiz)) return r;
  }
  return null;
}
// 바로 열기 링크: 현재 사이트 주소 + ?solo=<저장소 퀴즈 id> (index.html 로 열었으면 폴더 주소로 정리)
function buildSoloDirectUrl(repoId) {
  const id = String(repoId || '').trim();
  try {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.pathname = url.pathname.replace(/\/index\.html?$/i, '/');
    url.searchParams.set('solo', id);
    return url.toString();
  } catch (e) {
    const base = String(location.origin + location.pathname).replace(/\/index\.html?$/i, '/');
    return base + '?solo=' + encodeURIComponent(id);
  }
}
// 현재 주소에 ?solo= 파라미터가 있으면 그 값(비어 있으면 ''), 없으면 null
function soloParamFromUrl() {
  try {
    const params = new URLSearchParams(location.search);
    if (!params.has('solo')) return null;
    return String(params.get('solo') || '').trim();
  } catch (e) { return null; }
}
// 저장소 퀴즈를 보관함(없으면 자동 저장)에 올리고 현재 퀴즈로 만들어요 — 이미 같은 퀴즈가 있으면 중복 저장하지 않아요
function applyRepoQuizForSolo(repo) {
  if (!repo || !repo.quiz) return false;
  try {
    const quiz = repo.quiz;
    let item = null;
    for (let i = 0; i < library.quizzes.length; i++) {
      if (sameQuizContents(library.quizzes[i], quiz)) { item = library.quizzes[i]; break; }
    }
    if (!item) {
      item = makeQuizItem({
        title: quiz.title, description: quiz.description || '',
        grade: quiz.grade || '', difficulty: quiz.difficulty || '', subject: quiz.subject || '',
        questions: clone(quiz.questions || []),
      });
      item.questions.forEach(function (q) { q.id = 'q_' + uid(); });
      library.quizzes.push(item);
      saveLibrary();
    }
    library.activeId = item.id;
    state.quiz = quizFromItem(item);
    writeActiveQuizKey();
    saveLibrary();
    return true;
  } catch (e) {
    console.warn('저장소 퀴즈를 반복 모드로 열지 못했어요', e);
    return false;
  }
}
// ?solo=<id> 부트 처리 — 있으면 바로 반복 모드 화면으로! (없는 id면 안내 토스트 후 false → 홈으로)
function openSoloFromUrl(rawId) {
  const id = String(rawId == null ? '' : rawId).trim();
  if (!id) {
    toast('반복 모드 퀴즈 주소가 비어 있어요. 홈에서 퀴즈를 골라 주세요.', 4200);
    return false;
  }
  const r = findRepoQuizById(id);
  if (!r || !r.quiz) {
    const shown = id.length > 40 ? (id.slice(0, 40) + '…') : id;
    toast('‘' + shown + '’ 반복 모드 퀴즈를 찾지 못했어요. 홈에서 퀴즈를 골라 주세요.', 4200);
    return false;
  }
  if (!applyRepoQuizForSolo(r)) {
    toast('‘' + (r.title || '퀴즈') + '’을(를) 반복 모드로 열지 못했어요.', 3600);
    return false;
  }
  SO.repoId = repoQuizId(r);
  // v1.8.4: ?solo= 로 들어온 학생은 학생 전용 모드 + 교사가 QR에 넣은 섞기 옵션(sq/sc) 자동 적용
  const share = soloShareParamsFromUrl();
  enterSolo({ studentShareMode: true, shuffleQuestions: share.sq, shuffleOptions: share.sc });
  return true;
}
// v1.8.4: ?solo=...&sq=1&sc=1 — 교사가 QR 모달에서 고른 섞기 옵션을 주소에서 읽어요
function soloShareParamsFromUrl() {
  try {
    const params = new URLSearchParams(location.search);
    return { sq: params.get('sq') === '1', sc: params.get('sc') === '1' };
  } catch (e) { return { sq: false, sc: false }; }
}
// 반복 모드 화면 상단(시작 · 진행 · 피드백 헤더)의 📲 QR 버튼 — v1.8.4: 학생 공유 모드에서는 숨김
function soloQrButtonHTML() {
  if (SO.studentShareMode) return '';
  return '<button type="button" class="btn soft sm solo-qr-btn" id="btn-solo-qr" data-solo-qr="1" title="이 퀴즈 반복 모드 QR 코드 · 바로 입장 링크" aria-label="반복 모드 QR 코드">📲 QR</button>';
}
// v1.8.4: 교사 QR 모달의 학생 기본 옵션(문제 순서 섞기 sq · 답안지 섞기 sc)
function soloQrOptsState() {
  if (!SO.qrOpts || typeof SO.qrOpts !== 'object') SO.qrOpts = { sq: false, sc: false };
  return SO.qrOpts;
}
function soloQrUrlWithOpts(repoId, opts) {
  const o = opts || {};
  let url = buildSoloDirectUrl(repoId);
  if (o.sq) url += '&sq=1';
  if (o.sc) url += '&sc=1';
  return url;
}
function soloQrImageSrc(url) {
  return 'https://api.qrserver.com/v1/create-qr-code/?size=560x560&margin=12&data=' + encodeURIComponent(url);
}
function currentSoloQrUrlFromModal() {
  const modal = document.querySelector('#solo-qr-modal');
  const repoId = modal ? (modal.dataset.soloId || '') : '';
  return repoId ? soloQrUrlWithOpts(repoId, soloQrOptsState()) : '';
}
// 지금 반복 모드에 열린 퀴즈의 QR 모달 열기 — 저장소 공식 퀴즈가 아니면 친절 안내만 보여 줘요
function openSoloQrForCurrent() {
  const repo = findRepoQuizForQuiz(state.quiz);
  if (repo) openSoloQrModal(repo);
  else openSoloQrNoticeModal();
}
function soloQrModalKey(e) {
  if (e.key === 'Escape') { e.preventDefault(); closeSoloQrModal(); }
}
function closeSoloQrModal() {
  const root = $('#modal-root');
  if (root && root.querySelector('.qr-modal-overlay')) root.innerHTML = '';
  document.removeEventListener('keydown', soloQrModalKey);
  if (SO.qrTimer) { clearTimeout(SO.qrTimer); SO.qrTimer = null; }
}
function openSoloQrModal(repo) {
  if (!repo || !repo.quiz) { openSoloQrNoticeModal(); return; }
  const root = $('#modal-root');
  if (!root) return;
  closeSoloQrModal();
  const repoId = repoQuizId(repo);
  const qrOpts = soloQrOptsState();
  const url = soloQrUrlWithOpts(repoId, qrOpts);
  const title = String(repo.title || repo.quiz.title || '제목 없음');
  // v1.8.3: js/teacher-live.js 대기실 QR과 같은 패턴(api.qrserver.com · 280×280 · margin 12)
  const qrSrc = soloQrImageSrc(url);
  SO.qrDataSrc = qrSrc;
  const isFile = location.protocol === 'file:';
  root.innerHTML =
    '<div class="modal-overlay qr-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="solo-qr-title">' +
    '<div class="modal-card qr-modal" id="solo-qr-modal" data-solo-id="' + esc(repoId) + '" data-solo-url="' + esc(url) + '">' +
    '<div class="qr-modal-head"><h3 id="solo-qr-title">📲 반복 모드 QR 코드</h3>' +
    '<button type="button" class="qr-x" data-qr-close aria-label="닫기">✕</button></div>' +
    '<p class="qr-quiz-title" id="solo-qr-quiz-title">' + esc(title) + '</p>' +
    '<div class="qr-wrap qr-solo-wrap">' +
    '<img class="qr-img qr-solo-img" id="solo-qr-img" src="' + esc(qrSrc) + '" alt="' + esc(title) + ' 반복 모드 QR 코드" width="280" height="280">' +
    '<div class="qr-fallback" id="solo-qr-fallback" hidden>📷 QR 코드를 불러오지 못했어요.<br>아래 [링크 복사]로 링크를 보내 주세요.</div>' +
    '</div>' +
    '<p class="qr-help">카메라로 찍으면 바로 반복 모드가 열려요 <b>(발표형 자동 제외)</b></p>' +
    // v1.8.4: 학생에게 줄 기본 옵션 2개 — 체크하면 QR 링크에 &sq=1 / &sc=1 이 붙어요
    '<div class="solo-qr-opts" role="group" aria-label="학생 QR 기본 옵션">' +
    '<span class="solo-qr-opts-title">학생에게 줄 옵션 <small>(체크하면 QR 링크에 자동 적용 · 학생은 바꿀 수 없어요)</small></span>' +
    '<label class="solo-qr-opt"><input type="checkbox" id="solo-qr-opt-sq" data-solo-qr-opt="sq"' + (qrOpts.sq ? ' checked' : '') + '><span>문제 순서 섞기</span></label>' +
    '<label class="solo-qr-opt"><input type="checkbox" id="solo-qr-opt-sc" data-solo-qr-opt="sc"' + (qrOpts.sc ? ' checked' : '') + '><span>답안지 섞기</span></label>' +
    '</div>' +
    '<div class="qr-url-row">' +
    '<input class="join-url-input" id="solo-qr-url" readonly value="' + esc(url) + '" aria-label="반복 모드 바로 열기 링크">' +
    '<button type="button" class="btn primary sm" id="solo-qr-copy">📋 링크 복사</button>' +
    '</div>' +
    (isFile ? '<p class="qr-helper">💡 지금은 파일로 열어서 QR이 다른 기기에서 열리지 않아요. GitHub Pages에 배포한 주소에서 열어 주세요.</p>' : '') +
    '<div class="qr-modal-actions">' +
    '<button type="button" class="btn soft sm" id="solo-qr-save">💾 QR 이미지 저장</button>' +
    '<button type="button" class="btn ghost sm" data-qr-close>닫기</button>' +
    '</div>' +
    '</div></div>';
  const overlay = root.querySelector('.qr-modal-overlay');
  if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSoloQrModal(); });
  $$('[data-qr-close]', root).forEach(function (b) { b.addEventListener('click', closeSoloQrModal); });
  document.addEventListener('keydown', soloQrModalKey);
  // v1.8.4: 섞기 옵션 체크박스 — 바꾸면 링크 · QR 이미지가 바로 바뀌어요
  $$('[data-solo-qr-opt]', root).forEach(function (cb) {
    cb.addEventListener('change', function () {
      const st = soloQrOptsState();
      st[cb.dataset.soloQrOpt] = !!cb.checked;
      updateSoloQrModalUrl();
    });
  });
  const copyBtn = $('#solo-qr-copy', root);
  if (copyBtn) copyBtn.addEventListener('click', function () { copyText(currentSoloQrUrlFromModal() || url, '반복 모드 링크를 복사했어요!'); });
  const saveBtn = $('#solo-qr-save', root);
  if (saveBtn) saveBtn.addEventListener('click', function () { saveSoloQrImage(SO.qrDataSrc || qrSrc, 'quizkiz-solo-' + (repoId || 'quiz') + '-qr.png'); });
  wireSoloQrImage(root);
}
// v1.8.4: QR 모달 옵션 변경 → data-solo-url · 입력칸 · QR 이미지 주소를 한 번에 갱신
function updateSoloQrModalUrl() {
  const root = $('#modal-root');
  const modal = root && root.querySelector('#solo-qr-modal');
  if (!modal) return;
  const url = currentSoloQrUrlFromModal();
  modal.dataset.soloUrl = url;
  const input = $('#solo-qr-url', root);
  if (input) input.value = url;
  const qrSrc = soloQrImageSrc(url);
  SO.qrDataSrc = qrSrc;
  const qrFb = $('#solo-qr-fallback', root);
  if (qrFb) qrFb.hidden = true;
  const qrImg = $('#solo-qr-img', root);
  if (qrImg) {
    if (SO.qrTimer) { clearTimeout(SO.qrTimer); SO.qrTimer = null; }
    qrImg.classList.remove('failed');
    qrImg.src = qrSrc;
    wireSoloQrImage(root);
  }
}
// QR 이미지 로드 실패 · 5초 타임아웃 → 링크 복사 안내로 바꿔요
function wireSoloQrImage(root) {
  const qrImg = $('#solo-qr-img', root);
  const qrFb = $('#solo-qr-fallback', root);
  if (!qrImg) return;
  const fail = function () { qrImg.classList.add('failed'); if (qrFb) qrFb.hidden = false; };
  qrImg.addEventListener('error', fail);
  qrImg.addEventListener('load', function () { if (qrImg.naturalWidth === 0) fail(); });
  if (qrImg.complete && qrImg.naturalWidth === 0) fail();
  // 인터넷이 느리거나 막힌 곳에서는 5초 뒤 QR 대신 링크 복사 안내를 보여 줘요
  if (SO.qrTimer) clearTimeout(SO.qrTimer);
  SO.qrTimer = setTimeout(function () {
    if (qrImg.isConnected && (!qrImg.complete || qrImg.naturalWidth === 0)) fail();
  }, 5000);
}
// 저장소에 없는 내 보관함 퀴즈용 안내 (깨지는 빈 링크 QR을 만들지 않아요)
function openSoloQrNoticeModal() {
  const root = $('#modal-root');
  if (!root) return;
  closeSoloQrModal();
  root.innerHTML =
    '<div class="modal-overlay qr-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="solo-qr-title">' +
    '<div class="modal-card qr-modal" id="solo-qr-notice">' +
    '<div class="qr-modal-head"><h3 id="solo-qr-title">📲 반복 모드 QR 코드</h3>' +
    '<button type="button" class="qr-x" data-qr-close aria-label="닫기">✕</button></div>' +
    '<p class="qr-notice">저장소에 올라간 <b>공식 퀴즈</b>만 다른 기기 QR로 바로 열려요.<br>내 보관함 퀴즈는 <b>JSON 내보내기</b>나 <b>실시간 방 PIN</b>을 이용해 주세요.</p>' +
    '<div class="modal-actions"><button type="button" class="btn ghost sm" data-qr-close>닫기</button></div>' +
    '</div></div>';
  const overlay = root.querySelector('.qr-modal-overlay');
  if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSoloQrModal(); });
  $$('[data-qr-close]', root).forEach(function (b) { b.addEventListener('click', closeSoloQrModal); });
  document.addEventListener('keydown', soloQrModalKey);
  const closeBtn = root.querySelector('.modal-actions [data-qr-close]');
  if (closeBtn) { try { closeBtn.focus(); } catch (e) {} }
}
// QR 이미지 저장 — 가능하면 blob 으로 받아 a[download], CORS 로 막히면 새 탭으로 열어 안내해요
function saveSoloQrImage(qrSrc, filename) {
  function fallback() {
    try {
      const w = window.open(qrSrc, '_blank', 'noopener');
      if (w) toast('새 탭에서 QR 이미지를 길게 눌러 저장해 주세요.', 3600);
      else toast('QR 이미지를 새 탭으로 열지 못했어요. QR을 길게 눌러 저장해 주세요.', 3600);
    } catch (e) { toast('QR 이미지를 저장하지 못했어요. QR을 길게 눌러 저장해 주세요.', 3600); }
  }
  if (typeof fetch !== 'function') { fallback(); return; }
  fetch(qrSrc, { mode: 'cors' }).then(function (res) {
    if (!res.ok) throw new Error('QR 이미지를 받지 못했어요');
    return res.blob();
  }).then(function (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'quizkiz-solo-qr.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast('QR 이미지를 저장했어요! 📲', 2600);
  }).catch(fallback);
}