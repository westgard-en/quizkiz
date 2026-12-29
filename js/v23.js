'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/v23.js  (v3.1.0) — 🏃 퀴즈런 개인 자유 속도
   · v3.1.0: 로봇 제거(퀴즈런) · 오답 시 정답을 1.5초 보여 준 뒤 자동으로 다음 문제 · 연습장 자동 초기화+닫기
   ───────────────────────────────────────────────────────────────────
   · #7 6번 = #8 1번: 전원 대기 제거 → 학생마다 자기 qIdx로 독립 진행
     - 답을 제출하면 answerFlash() 뒤 다음 문제로 (정답 1초 · 오답·시간초과는 정답을 1.5초 보여 주고 넘어가요)
     - 답안은 기존처럼 Firebase answers/{내 qIdx}/{pid}에 원본만 저장(규칙 그대로)
     - 채점은 교사 화면(processRaceFreeAnswers)이 하여 players/{pid}의
       score · correctCount · answers 를 갱신 → computeChaseV19 이동(pos)이 실시간 반영
     - 문제가 한 바퀴 돌면 기존처럼 무한 순환(quizQuestionAt의 race 모드 modulo)
   · 개인 미니게임: streak >= 2(연속 정답) 또는 sinceMini >= 3(다 틀려도 3문제째)
     - 본인 화면에서만 1.5초 예고 카드 → 8초 미니게임(똥피하기·아바타 대쉬·두더지 팡팡 3종 균등 순환)
     - 결과는 기존 mini/{c|l}{내 qIdx}/{pid} 형식으로 저장 → 교사 트랙에 동일 보너스 전진
     - 완료 후 streak = 0 · sinceMini = 0 초기화 → 곧바로 다음 문제
   · 적응형 난이도: 미니게임 시작 시 현재 실시간 순위(computeChaseV19) 상위 35%(최대 3위)
     - 1위 ×1.25 · 2위 ×1.20 · 3위 ×1.15 (상한 1.25 고정) / 그 외 ×1.0
   · 라운드 종료(chaseEndRound)·내보내기·방 닫기·닉네임 이어받기는 그대로 호환 (v3.1.0: 로봇 접촉·잡힘 없음)
   · 불러오는 순서 (index.html): … → v22.js → v23.js → scratchpad.js
   ═══════════════════════════════════════════════════════════════════ */

const RF_FLASH_MS = 1000;      // 정답 제출 → 다음 문제까지
const RF_WRONG_FLASH_MS = 1500; // v3.1.0: 오답(또는 시간초과) → 정답을 1.5초 보여 주고 자동으로 다음 문제
/* 답 피드백 → 다음 문제까지 기다리는 시간 (정답 1초 · 오답 1.5초) */
function raceFreeAnswerDelay(correct) { return correct ? RF_FLASH_MS : RF_WRONG_FLASH_MS; }
const RF_PREVIEW_MS = 1500;    // 미니게임 예고 카드
const RF_MINI_MS = 8000;       // v2.4.1: 개인 미니게임 길이(똥피하기·아바타 대쉬·두더지 모두 8초) — 예전엔 이 상수가 없어서 예고 카드 뒤에 ReferenceError 로 멈췄어요!
const RF_MINI_GRACE_MS = 4000; // v2.4.1: 미니게임 종료 시각이 지나도 안 끝나면 강제로 다음 문제로
const RF_STALL_MS = 1500;      // v2.4.1: 타이머가 사라진 채 멈춘 단계를 복구하기까지 기다리는 시간
const RF_DONE_MS = 1300;       // 미니게임 결과 → 다음 문제
const RF_MINI_STREAK = 2;      // 연속 정답 2번이면 미니게임
const RF_MINI_EVERY = 3;       // 다 틀려도 3문제째면 미니게임
const RF_DIFF_CUT_RATIO = 0.35; // 상위 35% (25~50% 사이)
const RF_DIFF_TOP_MAX = 3;      // 최대 1~3위
const RF_DIFF_CAP = 1.25;       // 도전 배율 상한 고정

/* ── 판별 ── */
function isRaceFreeRoom(room) {
  return !!(room && room.meta && room.meta.mode === 'race' && room.meta.freeSpeed === true && room.meta.state === 'question');
}
function isRaceFreeActive() {
  return !!(S.raceFree && S.room && S.room.meta && isRaceFreeRoom(S.room) && currentScreen === 'student' && S.phase === 'in');
}
function raceFreeRoundKey(room) {
  const m = (room && room.meta) || {};
  return String(m.roundStartedAt || 0) + ':' + (Number(m.round) || 1) + ':' + (Number(m.attempt) || 1);
}

/* ── 이어받기(같은 닉네임 재입장) 복원: 서버에 남은 기록으로 내 qIdx·연속 정답·미니게임 카운트를 되살려요 ── */
function raceFreeDerive(room) {
  const meta = room.meta || {};
  const base = Number(meta.roundBaseQ) || 0;
  const pid = S.playerId;
  const passed = (room.players && room.players[pid]) || {};
  const graded = passed.answers || {};
  const rawRoot = room.answers || {};
  const mini = room.mini || {};
  let maxKey = base - 1, lastMiniQ = base - 1;
  const noteKey = function (n) { if (isFinite(n) && n >= base && n > maxKey) maxKey = n; };
  Object.keys(rawRoot).forEach(function (k) {
    const n = Number(k);
    if (!isFinite(n) || n < base) return;
    if (rawRoot[k] && rawRoot[k][pid]) noteKey(n);
  });
  Object.keys(graded).forEach(function (k) { if (graded[k]) noteKey(Number(k)); });
  Object.keys(mini).forEach(function (mk) {
    const m = /^[a-z](\d+)$/.exec(mk);
    if (!m) return;
    const n = Number(m[1]);
    if (n < base || !(mini[mk] && mini[mk][pid])) return;
    noteKey(n);
    if (n > lastMiniQ) lastMiniQ = n;
  });
  const keys = Object.keys(graded).map(Number)
    .filter(function (n) { return n >= base && n > lastMiniQ && graded[n]; })
    .sort(function (a, b) { return a - b; });
  let streak = 0, sinceMini = 0;
  keys.forEach(function (n) {
    sinceMini += 1;
    if (graded[n].correct === true) streak += 1; else streak = 0;
  });
  return { qIdx: Math.max(base, maxKey + 1), streak: streak, sinceMini: sinceMini };
}

/* ── 학생: 방 상태가 바뀔 때마다 ── */
function handleStudentRaceFree(room) {
  let rf = S.raceFree;
  const rk = raceFreeRoundKey(room);
  if (!rf || rf.roundKey !== rk) {
    const prevBag = (rf && Array.isArray(rf.miniBag)) ? rf.miniBag : null;
    const prevShown = (rf && Number(rf.shownScore)) || 0;
    stopStudentRaceFree();
    rf = S.raceFree = {
      roundKey: rk, qIdx: 0, streak: 0, sinceMini: 0, phase: 'question',
      qShownAt: 0, qEndsAt: 0, q: null, timerId: null, pendingTimer: null,
      miniKey: '', miniKind: '', miniEndsAt: 0, miniAfterQ: 0, miniBag: prevBag || [],
      shownScore: prevShown, lastTickSec: null, answer: null,
    };
    const d = raceFreeDerive(room);
    rf.qIdx = d.qIdx; rf.streak = d.streak; rf.sinceMini = d.sinceMini;
    const me = (room.players && room.players[S.playerId]) || {};
    rf.shownScore = Math.max(prevShown, Number(me.score) || 0);
    raceFreeStartQuestion(room);
    return;
  }
  // 같은 라운드 진행 중 — 문제 화면은 건드리지 않고 점수·순위·트랙만 조용히 최신으로
  raceFreePatchDynamic(room);
  if (Date.now() >= Number(room.meta.gameEndsAt || 0)) {
    if (rf.timerId) { clearInterval(rf.timerId); rf.timerId = null; }
    if (rf.phase === 'question') rf.phase = 'idle';
  }
}

function raceFreePatchDynamic(room) {
  const rf = S.raceFree;
  const root = $('#student-root');
  if (!rf || !root) return;
  const me = (room.players && room.players[S.playerId]) || {};
  const server = Number(me.score) || 0;
  if (server > rf.shownScore) rf.shownScore = server;
  if (rf.phase === 'question' || rf.phase === 'flash') {
    root.querySelectorAll('[data-my-score]').forEach(function (el) { el.textContent = fmtNum(rf.shownScore); });
    updateStudentRankChip(room);
    const strip = root.querySelector('#stu-race-strip');
    if (strip) strip.innerHTML = studentRaceStripInnerHTML(room);
  }
}

function raceFreeMetaHTML(streak, sinceMini) {
  const toMini = Math.max(0, RF_MINI_EVERY - sinceMini);
  return '<span class="rf-chip' + (streak >= RF_MINI_STREAK - 1 ? ' hot' : '') + '">🔥 연속 정답 <b>' + streak + '</b>/' + RF_MINI_STREAK + '</span>' +
    '<span class="rf-chip">🎮 미니게임까지 <b>' + toMini + '</b>문제</span>';
}

function raceFreeQuestionHTML(room, q, qIdx) {
  const rf = S.raceFree;
  const me = (room.players && room.players[S.playerId]) || {};
  const meta = room.meta || {};
  const round = Math.max(1, Number(meta.round) || 1);
  const roundCount = Math.max(1, Number(meta.roundCount) || 1);
  const qInRound = (typeof chaseQInRound === 'function') ? chaseQInRound(meta, qIdx) : 1;
  const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
  const flashAt = Number(meta.roundFlashAt) || 0;
  const flashOn = flashAt && (Date.now() - flashAt) < 2600;
  const flashRound = Number(meta.roundFlashRound) || round;
  const flashHtml = flashOn
    ? '<div class="stu-round-flash ' + (meta.roundFlashOk ? 'ok' : 'fail') + '" id="stu-round-flash" role="status">' +
      ('🏁 R' + flashRound + ' 완료!') + '</div>'
    : '';
  const d = getStudentDraft(qIdx, q);
  const streak = rf ? rf.streak : 0;
  const sinceMini = rf ? rf.sinceMini : 0;
  const scoreShown = rf ? Math.max(rf.shownScore, Number(me.score) || 0) : (Number(me.score) || 0);
  return '<div class="student-stage student-race-stage race-free-stage" id="race-free-stage">' +
    flashHtml +
    '<div class="stu-top">' +
    '<span class="stage-pill">R' + round + '/' + roundCount + ' · Q <b>' + qInRound + '</b></span>' +
    typePillHTML(q) + chip +
    '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(scoreShown) + '</b>점</span>' +
    '</div>' +
    studentGameBarHTML(room) +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, studentAnswerOpts(q, null, d)) + '</div>' +
    '<div id="stu-status">' +
    '<div class="wait-banner">' + studentAnswerHint(q) + ' · 내 속도대로 풀어요!</div>' +
    '<div class="rf-meta" id="rf-meta">' + raceFreeMetaHTML(streak, sinceMini) + '</div>' +
    '</div>' +
    '</div>';
}

function raceFreeStartQuestion(room) {
  const rf = S.raceFree;
  if (!rf) return;
  if (rf.timerId) { clearInterval(rf.timerId); rf.timerId = null; }
  if (rf.pendingTimer) { clearTimeout(rf.pendingTimer); rf.pendingTimer = null; }
  rf.stallAt = 0;
  stopStudentTimer();
  const meta = (room && room.meta) || {};
  if (Number(meta.gameEndsAt) && Date.now() >= Number(meta.gameEndsAt)) { rf.phase = 'idle'; return; }
  const q = quizQuestionAt(room, rf.qIdx);
  if (!q) { rf.phase = 'idle'; return; }
  rf.phase = 'question';
  rf.q = q;
  rf.qShownAt = Date.now();
  rf.qEndsAt = rf.qShownAt + (q.timeLimit || 30) * 1000;
  rf.lastTickSec = null;
  // v3.1.0: 다음 문제로 넘어가면 연습장을 자동으로 비우고 닫아요 (바깥 클릭으로는 지우지 않아요)
  if (typeof scratchReset === 'function') scratchReset(true);
  const root = $('#student-root');
  if (!root) return;
  try {
    root.innerHTML = raceFreeQuestionHTML(room, q, rf.qIdx);
    bindBrokenImages(root);
    drawMatchLines(root);
    updateTimerUI(root, rf.qEndsAt - Date.now(), (q.timeLimit || 30) * 1000);
    rf.renderFails = 0;
  } catch (e) {
    // v2.4.1: 문제 화면을 못 그려도 멈추지 않게 — 잠시 뒤 다음 문제로 (5번 넘게 실패하면 잠시 멈춤)
    console.warn('자유 속도 문제 화면 오류', e);
    rf.renderFails = (Number(rf.renderFails) || 0) + 1;
    if (rf.renderFails > 5) { rf.phase = 'idle'; return; }
    rf.pendingTimer = setTimeout(function () {
      rf.pendingTimer = null;
      if (S.raceFree !== rf || !isRaceFreeActive()) return;
      rf.qIdx += 1;
      raceFreeStartQuestion(S.room);
    }, 600);
    return;
  }
  rf.timerId = setInterval(raceFreeTick, 100);
  audio.sfx('pop');
}

function raceFreeTick() {
  try { raceFreeTickInner(); S.raceFree && (S.raceFree.tickErrs = 0); } catch (e) {
    console.warn('자유 속도 틱 오류 — 복구합니다', e);
    const rf = S.raceFree;
    if (!rf) return;
    rf.tickErrs = (Number(rf.tickErrs) || 0) + 1;
    if (rf.phase === 'mini' || rf.tickErrs >= 3) raceFreeForceNext(rf, '틱 오류');
  }
}
function raceFreeTickInner() {
  const rf = S.raceFree;
  if (!rf || !isRaceFreeActive()) {
    if (rf && rf.timerId) { clearInterval(rf.timerId); rf.timerId = null; }
    return;
  }
  const now = Date.now();
  if (rf.phase === 'question') {
    const q = rf.q;
    if (!q) return;
    const limitMs = (q.timeLimit || 30) * 1000;
    const remain = rf.qEndsAt - now;
    updateTimerUI($('#student-root'), remain, limitMs);
    const sec = Math.ceil(Math.max(0, remain) / 1000);
    if (sec <= 5 && sec > 0 && sec !== rf.lastTickSec) { rf.lastTickSec = sec; audio.sfx('tick'); }
    if (remain <= 0) raceFreeTimeout();
    return;
  }
  if (rf.phase === 'mini') {
    const remain = Math.max(0, (Number(rf.miniEndsAt) || 0) - now);
    $$('[data-mini-remain]').forEach(function (el) { el.textContent = String(Math.ceil(remain / 1000)); });
    const active = (typeof qkRoomGameActive === 'function') ? qkRoomGameActive() : !!(S.spikeGame || S.laserGame);
    if (S.miniDoneKey === rf.miniKey && !active) raceFreeMiniFinished();
  }
}

function raceFreeHandleSubmit() {
  const rf = S.raceFree;
  if (!isRaceFreeActive() || !rf || rf.phase !== 'question' || !rf.q) return;
  if (Date.now() >= rf.qEndsAt) { raceFreeTimeout(); return; }
  const q = rf.q;
  const d = getStudentDraft(rf.qIdx, q);
  const payload = buildAnswerPayload(q, d, $('#student-root'));
  if (!payload) return;
  const limitMs = (q.timeLimit || 30) * 1000;
  const elapsed = Math.max(0, Math.min(limitMs, Date.now() - rf.qShownAt));
  raceFreeFinishAnswer(payload, false, elapsed);
}
function raceFreeSubmitPayload(payload) {
  const rf = S.raceFree;
  if (!isRaceFreeActive() || !rf || rf.phase !== 'question' || !rf.q || !payload) return;
  if (Date.now() >= rf.qEndsAt) { raceFreeTimeout(); return; }
  const limitMs = (rf.q.timeLimit || 30) * 1000;
  const elapsed = Math.max(0, Math.min(limitMs, Date.now() - rf.qShownAt));
  raceFreeFinishAnswer(payload, false, elapsed);
}
function raceFreeMatchClick(leftIdx, rightIdx) {
  const rf = S.raceFree;
  if (!isRaceFreeActive() || !rf || rf.phase !== 'question' || !rf.q || rf.q.type !== 'match') return;
  if (Date.now() >= rf.qEndsAt) { raceFreeTimeout(); return; }
  const d = getStudentDraft(rf.qIdx, rf.q);
  applyMatchPick(d, rf.q, leftIdx, rightIdx);
  raceFreeRefreshAnswerArea();
}
function raceFreeOrderClick(idx) {
  const rf = S.raceFree;
  if (!isRaceFreeActive() || !rf || rf.phase !== 'question' || !rf.q || rf.q.type !== 'order') return;
  if (Date.now() >= rf.qEndsAt) { raceFreeTimeout(); return; }
  const d = getStudentDraft(rf.qIdx, rf.q);
  d.order = toggleSequence(d.order, idx);
  raceFreeRefreshAnswerArea();
}
function raceFreeRefreshAnswerArea() {
  const rf = S.raceFree;
  const root = $('#student-root');
  if (!rf || !root || !rf.q) return;
  const area = root.querySelector('#answer-area');
  if (!area) return;
  const d = getStudentDraft(rf.qIdx, rf.q);
  area.innerHTML = answerAreaHTML(rf.q, studentAnswerOpts(rf.q, null, d));
  drawMatchLines(root);
}
function raceFreeTimeout() {
  const rf = S.raceFree;
  if (!rf || rf.phase !== 'question' || !rf.q) return;
  const limitMs = (rf.q.timeLimit || 30) * 1000;
  raceFreeFinishAnswer({}, true, limitMs);
}

function raceFreeFinishAnswer(payload, isTimeout, elapsed) {
  const rf = S.raceFree;
  if (!rf || rf.phase !== 'question') return;
  const room = S.room;
  if (!room || !rf.q) return;
  const q = rf.q;
  if (rf.timerId) { clearInterval(rf.timerId); rf.timerId = null; }
  rf.phase = 'flash';
  const root = $('#student-root');
  const limitMs = Math.max(1, (q.timeLimit || 30) * 1000);
  const ms = clamp(Math.round(Number(elapsed) || 0), 0, limitMs);
  const ans = isTimeout ? {} : payload;
  const detail = gradeDetail(q, ans);
  const correct = detail.correct;
  const speedBase = Math.max(10, Math.round((q.points * (0.5 + 0.5 * (1 - ms / limitMs))) / 10) * 10);
  const gained = correct ? speedBase : (detail.partial ? matchPartialPoints(speedBase, detail) : 0);
  // 개인 연속 정답 · 미니게임 카운터 (개인 자유 속도)
  rf.streak = correct ? ((Number(rf.streak) || 0) + 1) : 0;
  rf.sinceMini = (Number(rf.sinceMini) || 0) + 1;
  const serverNow = Number((room.players && room.players[S.playerId] && room.players[S.playerId].score) || 0);
  rf.shownScore = Math.max(Number(rf.shownScore) || 0, serverNow) + gained;
  rf.answer = { correct: correct, gained: gained, ms: ms, timeout: isTimeout };
  if (root) {
    root.querySelectorAll('.answer-tile[data-choice], #answer-area button, #answer-area input').forEach(function (el) { el.disabled = true; });
    root.querySelectorAll('[data-my-score]').forEach(function (el) { el.textContent = fmtNum(rf.shownScore); });
    const metaBox = root.querySelector('#rf-meta');
    if (metaBox) metaBox.innerHTML = raceFreeMetaHTML(rf.streak, rf.sinceMini);
  }
  audio.sfx('pop');
  // v3.1.0: 오답·시간초과는 정답을 함께 1.5초 보여 준 뒤 자동으로 다음 문제로 넘어가요
  if (correct === true) answerFlash(true);
  else answerFlash(false, '정답: ' + correctAnswerLabel(q));
  // 답안 원본 + 풀이 시간만 전송 (규칙: 학생은 채점 필드를 보낼 수 없음 → 교사가 채점)
  const raw = Object.assign({}, ans, { elapsed: ms, at: Date.now(), name: S.name });
  if (isTimeout) raw.timeout = true;
  try {
    const pr = adapter.set(S.pin, 'answers/' + rf.qIdx + '/' + S.playerId, raw);
    if (pr && pr.catch) pr.catch(function (e) { console.warn('자유 속도 답안 전송 실패', e); });
  } catch (e) { console.warn('자유 속도 답안 전송 실패', e); }
  // 0.8~1.1초 뒤 곧바로 다음 문제 (또는 내 미니게임)
  rf.pendingTimer = setTimeout(function () {
    rf.pendingTimer = null;
    if (S.raceFree !== rf || !isRaceFreeActive()) return;
    try {
      const needMini = rf.streak >= RF_MINI_STREAK || rf.sinceMini >= RF_MINI_EVERY;
      if (needMini) raceFreeStartMini(room, rf.qIdx);
      else { rf.qIdx += 1; raceFreeStartQuestion(S.room); }
    } catch (e) { raceFreeAbortMini(rf, e); }
  }, raceFreeAnswerDelay(correct));
}

/* v2.4.1: 어떤 예외가 나도 멈추지 않게 — 미니게임을 건너뛰고 카운터를 비운 뒤 다음 문제로 */
function raceFreeAbortMini(rf, err) {
  if (!rf) rf = S.raceFree;
  if (err) console.warn('개인 미니게임을 건너뛰고 다음 문제로 이어가요', err);
  if (rf) {
    if (rf.timerId) { try { clearInterval(rf.timerId); } catch (e) {} rf.timerId = null; }
    if (rf.pendingTimer) { try { clearTimeout(rf.pendingTimer); } catch (e) {} rf.pendingTimer = null; }
  }
  try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {}
  const pv = document.getElementById('rf-preview');
  if (pv && pv.parentNode) pv.remove();
  window.__qkNoMiniBanner = false;
  if (!rf) return;
  rf.streak = 0; rf.sinceMini = 0;
  rf.stallAt = 0;
  rf.phase = 'miniDone';
  rf.qIdx += 1;
  if (rf.pendingTimer) { try { clearTimeout(rf.pendingTimer); } catch (e) {} }
  rf.pendingTimer = setTimeout(function () {
    rf.pendingTimer = null;
    if (S.raceFree !== rf || !isRaceFreeActive()) return;
    raceFreeStartQuestion(S.room);
  }, 150);
}
/* v2.4.1: 멈춘 단계를 강제로 넘겨 다음 문제로 되살려요 */
function raceFreeForceNext(rf, why) {
  if (!rf) return;
  console.warn('자유 속도 진행 멈춤을 복구해요:', why || '');
  if (rf.timerId) { try { clearInterval(rf.timerId); } catch (e) {} rf.timerId = null; }
  if (rf.pendingTimer) { try { clearTimeout(rf.pendingTimer); } catch (e) {} rf.pendingTimer = null; }
  if (rf.phase === 'mini' || rf.phase === 'preview') { try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {} }
  const pv = document.getElementById('rf-preview');
  if (pv && pv.parentNode) pv.remove();
  window.__qkNoMiniBanner = false;
  rf.streak = 0; rf.sinceMini = 0;
  rf.stallAt = 0;
  rf.qIdx += 1;
  rf.phase = 'question';
  if (S.raceFree === rf && isRaceFreeActive()) raceFreeStartQuestion(S.room);
}
/* v2.4.1: 0.5초마다 감시 — 타이머가 사라진 단계·끝나지 않는 미니게임을 다음 문제로 넘겨요 */
function raceFreeWatchdog() {
  const rf = S.raceFree;
  if (!rf || !isRaceFreeActive()) return;
  const now = Date.now();
  if (rf.phase === 'question') {
    rf.stallAt = 0;
    if (!rf.timerId) { try { rf.timerId = setInterval(raceFreeTick, 100); } catch (e) {} }
    return;
  }
  if (rf.phase === 'flash' || rf.phase === 'preview' || rf.phase === 'miniDone') {
    if (rf.pendingTimer) { rf.stallAt = 0; return; }
    if (!rf.stallAt) { rf.stallAt = now; return; }
    if (now - rf.stallAt >= RF_STALL_MS) raceFreeForceNext(rf, rf.phase + ' 단계 타이머 없음');
    return;
  }
  if (rf.phase === 'mini') {
    rf.stallAt = 0;
    if (!rf.timerId) { try { rf.timerId = setInterval(raceFreeTick, 100); } catch (e) {} }
    const active = (typeof qkRoomGameActive === 'function') ? qkRoomGameActive() : !!(S.spikeGame || S.laserGame);
    if (S.miniDoneKey === rf.miniKey && !active) { raceFreeMiniFinished(); return; }
    const end = Number(rf.miniEndsAt) || 0;
    if (end && now > end + RF_MINI_GRACE_MS) raceFreeForceNext(rf, '미니게임이 끝나지 않음');
  }
}
if (typeof setInterval === 'function') setInterval(raceFreeWatchdog, 500);

/* ── 개인 미니게임 ── */
function raceFreePickMini(rf) {
  // v3.2.0: minigames/registry.js 의 「포함할 미니게임」(quizkiz.quizrun.games.v1) 중에서만 보따리로 → 균등 순환 + 랜덤
  // 선택이 바뀌면 보따리에서 빠진 게임은 버리고, 새로 켜진 게임이 빠졌으면 다시 섞어요.
  const enabled = (typeof qkQuizrunGames === 'function') ? qkQuizrunGames() : QK_GAMES;
  const valid = enabled.map(function (g) { return g.id; });
  if (!valid.length) valid.push(QK_GAMES[0].id);
  let bag = Array.isArray(rf.miniBag) ? rf.miniBag.filter(function (id) { return valid.indexOf(id) >= 0; }) : [];
  const missing = valid.some(function (id) { return bag.indexOf(id) < 0; });
  if (!bag.length || (missing && rf.lastMiniBagSig !== valid.join(','))) {
    bag = valid.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
  }
  rf.lastMiniBagSig = valid.join(',');
  const kind = bag.shift();
  rf.miniBag = bag;
  const seed = Math.floor(Math.random() * 1e9);
  const qIdx = rf.qIdx;
  const game = qkGame(kind);
  const durMs = (typeof qkQuizrunMs === 'function') ? qkQuizrunMs(game) : RF_MINI_MS;
  return { kind: game.id, miniKind: game.miniKind, miniMode: game.mode, key: game.keyPrefix + qIdx, seed: seed, emoji: game.emoji, title: '다음 게임: ' + game.name + (/!$/.test(game.name) ? '' : '!'), sub: game.sub, durationMs: durMs };
}

/* 적응형 난이도 — 현재 실시간 순위(computeChaseV19, 로봇과의 거리) 상위 35%(최대 3위)에게만 1.15~1.25배 */
function raceFreeDiffMult(room) {
  const rows = computeChaseV19(room);
  const n = rows.length;
  if (n < 2) return 1.0;
  const myIdx = rows.findIndex(function (r) { return r.id === S.playerId; });
  if (myIdx < 0) return 1.0;
  const topN = clamp(Math.ceil(n * RF_DIFF_CUT_RATIO), 1, RF_DIFF_TOP_MAX);
  if (myIdx >= topN) return 1.0;
  const mult = myIdx === 0 ? 1.25 : (myIdx === 1 ? 1.20 : 1.15);
  return Math.min(RF_DIFF_CAP, mult);
}
function raceFreeShowPreview(pick, mult) {
  const old = document.getElementById('rf-preview');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'rf-preview-card';
  el.id = 'rf-preview';
  el.setAttribute('role', 'status');
  el.innerHTML = '<div class="rf-pv-emoji" aria-hidden="true">' + pick.emoji + '</div>' +
    '<div class="rf-pv-title">' + esc(pick.title) + '</div>' +
    '<div class="rf-pv-sub">' + esc(pick.sub) + '</div>' +
    (mult > 1 ? '<div class="rf-pv-boost">🔥 상위 랭킹 도전 배율 ×' + mult.toFixed(2) + '</div>' : '') +
    '<div class="rf-pv-soon">곧 시작! ' + Math.max(1, Math.round((Number(pick.durationMs) || RF_MINI_MS) / 1000)) + '초 미니게임</div>';
  document.body.appendChild(el);
  setTimeout(function () { if (el.parentNode) el.remove(); }, RF_PREVIEW_MS + 150);
}
function raceFreeStartMini(room, afterQIdx) {
  const rf = S.raceFree;
  if (!rf || !isRaceFreeActive()) return;
  if (rf.timerId) { clearInterval(rf.timerId); rf.timerId = null; }
  if (rf.pendingTimer) { clearTimeout(rf.pendingTimer); rf.pendingTimer = null; }
  const meta = room.meta || {};
  if (Number(meta.gameEndsAt) && Date.now() >= Number(meta.gameEndsAt)) { rf.phase = 'idle'; return; }
  const pick = raceFreePickMini(rf);
  const mult = raceFreeDiffMult(S.room || room);
  // v3.1.0: 미니게임이 시작될 때 연습장을 자동으로 비우고 닫아요
  if (typeof scratchReset === 'function') scratchReset(true);
  rf.phase = 'preview';
  rf.miniKey = pick.key;
  rf.miniKind = pick.miniKind;
  rf.miniEndsAt = 0;
  rf.miniAfterQ = afterQIdx;
  raceFreeShowPreview(pick, mult);
  rf.pendingTimer = setTimeout(function () {
    rf.pendingTimer = null;
    if (S.raceFree !== rf || !isRaceFreeActive()) return;
    try {
      const cur = S.room || room;
      if (Number(cur.meta && cur.meta.gameEndsAt) && Date.now() >= Number(cur.meta.gameEndsAt)) { rf.phase = 'idle'; return; }
      if (!isRaceFreeRoom(cur)) return;
      const now = Date.now();
      const durMs = Number(pick.durationMs) || RF_MINI_MS;
      const pmeta = {
        state: 'minigame', miniKind: pick.miniKind, miniMode: pick.miniMode, miniKey: pick.key,
        miniQ: afterQIdx, miniSeed: pick.seed, miniStartedAt: now, miniEndsAt: now + durMs,
        diff: mult, freePersonal: true,
      };
      rf.phase = 'mini';
      rf.miniEndsAt = pmeta.miniEndsAt;
      S.miniDoneKey = null; S.miniLocal = null;
      const fakeRoom = { meta: pmeta, players: cur.players, quiz: cur.quiz, mini: cur.mini };
      const q = quizQuestionAt(cur, afterQIdx) || {};
      window.__qkNoMiniBanner = true;
      try {
        // v3.2.0: registry.js 단일 소스 — 똥피하기 · 가시를 피해서 · 한 줄 팡! · 스톱워치 타이밍! 모두 여기로 실행
        if (typeof qkStartRoomGame === 'function') qkStartRoomGame(pick.kind, fakeRoom, pmeta, q, afterQIdx, pick.key, { durationMs: durMs });
        else qkGameByKind(pick.miniKind).start(fakeRoom, pmeta, q, afterQIdx, pick.key);
      } finally { window.__qkNoMiniBanner = false; }
      if (!(typeof qkRoomGameActive === 'function' ? qkRoomGameActive() : (S.laserGame || S.spikeGame))) throw new Error('미니게임 화면이 만들어지지 않았어요');
      rf.timerId = setInterval(raceFreeTick, 100);
    } catch (e) { raceFreeAbortMini(rf, e); }
  }, RF_PREVIEW_MS);
}
function raceFreeMiniFinished() {
  const rf = S.raceFree;
  if (!rf || rf.phase !== 'mini') return;
  rf.phase = 'miniDone';
  // 완료 → streak · sinceMini 초기화 (다음 문제부터 다시 쌓아요)
  rf.streak = 0; rf.sinceMini = 0;
  const root = $('#student-root');
  if (root) {
    const pill = root.querySelector('.mini-remain-pill');
    if (pill) pill.innerHTML = '🎮 미니게임 완료!';
    const note = root.querySelector('#mini-wait-note');
    if (note) note.textContent = '곧 다음 문제로 이어져요!';
  }
  if (rf.timerId) { clearInterval(rf.timerId); rf.timerId = null; }
  rf.pendingTimer = setTimeout(function () {
    rf.pendingTimer = null;
    if (S.raceFree !== rf || !isRaceFreeActive()) return;
    rf.qIdx += 1;
    try { raceFreeStartQuestion(S.room); }
    catch (e) {
      console.warn('자유 속도 다음 문제 시작 오류', e);
      rf.pendingTimer = setTimeout(function () {
        rf.pendingTimer = null;
        if (S.raceFree === rf && isRaceFreeActive()) raceFreeStartQuestion(S.room);
      }, 400);
    }
  }, RF_DONE_MS);
}

function stopStudentRaceFree() {
  const rf = S.raceFree;
  if (rf) {
    if (rf.timerId) { try { clearInterval(rf.timerId); } catch (e) {} rf.timerId = null; }
    if (rf.pendingTimer) { try { clearTimeout(rf.pendingTimer); } catch (e) {} rf.pendingTimer = null; }
    if (rf.phase === 'mini' || rf.phase === 'miniDone' || rf.phase === 'preview') {
      try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {}
    }
  }
  const pv = document.getElementById('rf-preview');
  if (pv) pv.remove();
  S.raceFree = null;
}

/* ── 교사: 100ms 틱 · 자유 속도 채점 · 라운드 기준 문제 번호 ── */
function raceFreeTeacherTick(room) {
  const now = Date.now();
  if (chaseTimeUpOrRoundEnd(room, now)) return;
  updateChaseClockUI(room, now);
}

// 학생마다 제각각인 qIdx의 답안을 모두 채점해 players/{pid}의 score · correctCount · answers 갱신
// → computeChaseV19가 답안·미니게임 기록으로 pos를 계산해 전자칠판 아바타가 곧바로 앞으로 달려요
function processRaceFreeAnswers(room) {
  const meta = room.meta || {};
  const qs = (room.quiz && room.quiz.questions) || [];
  if (!qs.length) return;
  const answersRoot = room.answers || {};
  const pendingScore = {}, pendingCorrect = {};
  Object.keys(answersRoot).forEach(function (qiKey) {
    const qIndex = Number(qiKey);
    if (!isFinite(qIndex)) return;
    const q = quizQuestionAt(room, qIndex);
    if (!q || q.type === 'present') return;
    const limitMs = Math.max(1, (q.timeLimit || 30) * 1000);
    if (!T.processed[qIndex]) T.processed[qIndex] = {};
    const processed = T.processed[qIndex];
    const answers = answersRoot[qiKey] || {};
    Object.keys(answers).forEach(function (pid) {
      const ans = answers[pid];
      if (!ans || processed[pid]) return;
      if (ans.correct !== undefined && ans.correct !== null) { processed[pid] = true; return; }
      const player = room.players && room.players[pid];
      if (!player) { processed[pid] = true; return; }
      const flightKey = 'rf:' + qIndex + ':' + pid;
      if (T.inFlight.has(flightKey)) return;
      const detail = gradeDetail(q, ans);
      const correct = detail.correct;
      let ms = Number(ans.elapsed);
      if (!isFinite(ms) || ms < 0) ms = Date.now() - (Number(meta.roundStartedAt) || Date.now());
      ms = Math.max(0, Math.min(limitMs, ms));
      const speedBase = Math.max(10, Math.round((q.points * (0.5 + 0.5 * (1 - ms / limitMs))) / 10) * 10);
      const gained = correct ? speedBase : (detail.partial ? matchPartialPoints(speedBase, detail) : 0);
      const baseScore = Object.prototype.hasOwnProperty.call(pendingScore, pid) ? pendingScore[pid] : (Number(player.score) || 0);
      const baseCorrect = Object.prototype.hasOwnProperty.call(pendingCorrect, pid) ? pendingCorrect[pid] : (Number(player.correctCount) || 0);
      const newScore = baseScore + gained;
      const newCorrect = baseCorrect + (correct ? 1 : 0);
      pendingScore[pid] = newScore; pendingCorrect[pid] = newCorrect;
      const rec = { correct: correct, partial: detail.partial, gained: gained, ms: ms };
      if (q.type === 'choice' || q.type === 'ox') { const c = Number(ans.choice); if (isFinite(c)) rec.choice = c; }
      else if (q.type === 'match') {
        if (Array.isArray(ans.match)) rec.match = ans.match;
        rec.matchCorrect = detail.correctPairs; rec.matchTotal = detail.totalPairs;
      }
      else if (q.type === 'short' || q.type === 'blank') { if (ans.text != null) rec.text = ans.text; }
      else if (q.type === 'order') { if (Array.isArray(ans.order)) rec.order = ans.order; }
      const patch = {};
      patch['answers/' + qIndex + '/' + pid + '/correct'] = correct;
      patch['answers/' + qIndex + '/' + pid + '/partial'] = detail.partial;
      patch['answers/' + qIndex + '/' + pid + '/gained'] = gained;
      patch['answers/' + qIndex + '/' + pid + '/ms'] = ms;
      if (q.type === 'match') {
        patch['answers/' + qIndex + '/' + pid + '/matchCorrect'] = detail.correctPairs;
        patch['answers/' + qIndex + '/' + pid + '/matchTotal'] = detail.totalPairs;
      }
      patch['players/' + pid + '/score'] = newScore;
      patch['players/' + pid + '/correctCount'] = newCorrect;
      patch['players/' + pid + '/answers/' + qIndex] = rec;
      T.inFlight.add(flightKey);
      adapter.update(T.pin, '', patch).then(function () {
        processed[pid] = true;
      }).catch(function (err) {
        console.warn('자유 속도 점수 반영 실패', err);
      }).finally(function () {
        T.inFlight.delete(flightKey);
      });
    });
  });
}

// 라운드 경계에서 다음 라운드 시작 문제 번호 — 이번 라운드에서 가장 멀리 간 답안·미니게임 + 여유 1칸
function raceFreeNextBaseQ(room, meta) {
  const base = Number(meta && meta.roundBaseQ) || 0;
  let maxN = base;
  Object.keys((room && room.answers) || {}).forEach(function (k) {
    const n = Number(k);
    if (isFinite(n) && n >= base && n + 1 > maxN) maxN = n + 1;
  });
  Object.keys((room && room.mini) || {}).forEach(function (mk) {
    const m = /^[a-z](\d+)$/.exec(mk);
    if (!m) return;
    const n = Number(m[1]);
    if (isFinite(n) && n >= base && n + 1 > maxN) maxN = n + 1;
  });
  return Math.max(base + 1, maxN + 1);
}

/* v3.1.0: app.js 가 먼저 window.Quizkiz 를 만들 때는 아직 정의 전이라 null 이던 값들을 나중에 채워요 (검증 테스트용) */
if (window.Quizkiz) {
  window.Quizkiz.RF_FLASH_MS = RF_FLASH_MS;
  window.Quizkiz.RF_WRONG_FLASH_MS = RF_WRONG_FLASH_MS;
  window.Quizkiz.raceFreeAnswerDelay = raceFreeAnswerDelay;
}
