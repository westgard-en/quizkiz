/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/teacher-live.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 교사 진행(대기실·문제·분포·해설·시상식) · PIN/순위 바 · 발표 도우미 · CSV
   · 상단 PIN 바 · 하단 1~5등 바 · 🏆 현재 순위 보기 모달 (교사·학생 공통)
   · enterTeacher → 수업 형태 선택(수업용·퀴즈런·혼자 복습) + ⚙️ 수업 설정 → 방 열기 → 대기실 → 시작 → 문제 → 분포 → 해설 → 시상식
   · 발표 도우미(플로팅 🎤 캡슐 추첨) · 결과 CSV 내보내기
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ═════════════════════════ 수업용 (교사) ═════════════════════════ */

/* ── v1.1: 상단 방 번호(PIN) 바 (교사·학생 공통) ── */
function syncRoomPinBar() {
  const el = $('#room-pin');
  if (!el) return;
  let pin = null, role = null;
  if (currentScreen === 'teacher' && T.pin && T.room) { pin = T.pin; role = 'teacher'; }
  else if (currentScreen === 'student' && S.phase === 'in' && S.pin) { pin = S.pin; role = 'student'; }
  const sig = pin ? (role + ':' + pin) : '';
  if (sig === pinBarSig) return;
  pinBarSig = sig;
  if (!pin) {
    el.hidden = true;
    el.innerHTML = '';
    el.removeAttribute('data-role');
    return;
  }
  el.hidden = false;
  el.dataset.role = role;
  if (role === 'teacher') {
    el.innerHTML = '<span class="room-pin-badge"><span class="room-pin-label">방 번호(PIN)</span><b class="room-pin-num">' + esc(pin) + '</b></span>' +
      '<span class="room-pin-btns">' +
      '<button type="button" class="btn soft sm room-pin-btn" id="room-pin-copy" title="학생 접속 링크 복사">🔗 링크 복사</button>' +
      '<button type="button" class="btn soft sm room-pin-btn" id="room-pin-rank" title="지금까지의 순위 보기">🏆 순위 보기</button>' +
      '</span>';
  } else {
    el.innerHTML = '<span class="room-pin-badge compact"><span class="room-pin-label">방 번호</span><b class="room-pin-num">' + esc(pin) + '</b></span>';
  }
}

/* ── v1.1: 하단 실시간 1~5등 랭킹 바 ── */
function top5Items(players) {
  return computeRanking(players).slice(0, 5).map(function (r, i) {
    return { rank: i + 1, id: r.id, name: r.name, score: r.score, correctCount: r.correctCount };
  });
}
function top5BarInnerHTML(items) {
  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  return '<span class="top5-label">🔥 실시간 1~5등</span><div class="top5-items">' +
    items.map(function (r) {
      return '<span class="top5-item rank-' + r.rank + '"><span class="top5-medal" aria-hidden="true">' + medals[r.rank - 1] + '</span>' +
        '<span class="top5-name">' + esc(r.name) + '</span><span class="top5-score">' + fmtNum(r.score) + '</span></span>';
    }).join('') + '</div>';
}
function top5BarHTML(room) {
  if (!settings.liveTop5) return ''; // 설정 OFF → 깔끔하게 숨김
  const items = top5Items(room && room.players);
  if (!items.length) return '';
  return '<div class="top5-bar" id="top5-bar" role="status" aria-label="실시간 1~5등 랭킹">' + top5BarInnerHTML(items) + '</div>';
}
// v1.5: 모드별 하단 바 — 수업용은 1~5등 바, 스피드 레이스는 보물섬 트랙, 팀 파워업은 팀 점수판
function stageBottomBarHTML(room) {
  const mode = normalizeTeacherMode(room && room.meta && room.meta.mode);
  if (mode === 'race') return raceTrackHTML(room);
  if (mode === 'speed') return raceTrackHTML(room); // v1.8.4: 🏴‍☠️ 스피드 레이스 (보물섬 트랙)
  if (mode === 'team') return teamScoreboardHTML(room, 'teacher');
  return top5BarHTML(room);
}
function stageBarIdFor(room) {
  const mode = normalizeTeacherMode(room && room.meta && room.meta.mode);
  return (mode === 'race' || mode === 'speed') ? 'race-track' : ((mode === 'team') ? 'team-scoreboard' : 'top5-bar');
}
function ensureTop5Bar(room) {
  const root = $('#teacher-root');
  if (!root) return;
  const stage = root.querySelector('.stage');
  if (!stage) return;
  const wantId = stageBarIdFor(room);
  const existing = stage.querySelector('#top5-bar, #race-track, #team-scoreboard');
  if (existing && existing.id !== wantId) existing.remove();
  const html = stageBottomBarHTML(room);
  if (!html) {
    const ex = stage.querySelector('#' + wantId);
    if (ex) ex.remove();
    root.classList.remove('has-race-track', 'has-team-board');
    return;
  }
  let el = stage.querySelector('#' + wantId);
  if (!el) { stage.insertAdjacentHTML('beforeend', html); el = stage.querySelector('#' + wantId); }
  if (!el) return;
  if (wantId === 'top5-bar') el.innerHTML = top5BarInnerHTML(top5Items(room && room.players));
  else if (wantId === 'race-track') el.innerHTML = raceTrackInnerHTML(room);
  else el.innerHTML = teamScoreboardInnerHTML(room, 'teacher');
  root.classList.toggle('has-race-track', wantId === 'race-track');
  root.classList.toggle('has-team-board', wantId === 'team-scoreboard');
}

/* ── v1.1: 🏆 현재 순위 보기 모달 (수업을 멈추지 않고 표시) ── */
function rankingModalHTML(room) {
  const _dmode = normalizeTeacherMode(room && room.meta && room.meta.mode);
  const ranking = (_dmode === 'defense' && typeof defenseRankRows === 'function')
    ? defenseRankRows(room).map(function (r) { return { id: r.id, name: r.name, score: r.score, correctCount: r.correct }; })
    : computeRanking(room && room.players);
  const meta = (room && room.meta) || {};
  const unitR = _dmode === 'acorn' ? ' 도토리' : '점';
  let body;
  if (!ranking.length) {
    body = '<div class="empty-state">아직 입장한 친구가 없어요.<br>친구들이 들어오면 여기에 바로 순위가 나타나요.</div>';
  } else {
    body = '<div class="table-scroll"><table class="results-table ranking-table"><thead><tr><th>순위</th><th>닉네임</th><th>총점</th><th>정답</th></tr></thead><tbody>' +
      ranking.map(function (r, i) {
        return '<tr>' +
          '<td><span class="rank-num rank-' + (i + 1) + '">' + (i + 1) + '</span></td>' +
          '<td class="td-name">' + avatarNameHTML(playerAvatarOf(room, r.id), r.name, 26) + esc(r.name) + '</td>' +
          '<td><b>' + fmtNum(r.score) + '</b>' + unitR + '</td>' +
          '<td>' + r.correctCount + '개</td>' +
          '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  const stageText = meta.state === 'lobby' ? '대기실' : ('문제 ' + ((meta.qIndex || 0) + 1) + ' / ' + (meta.total || 0));
  return '<div class="modal-overlay ranking-overlay" data-ranking-overlay>' +
    '<div class="modal-card ranking-modal" id="ranking-modal" role="dialog" aria-modal="true" aria-labelledby="ranking-modal-title">' +
    '<div class="ranking-head">' +
    '<h3 id="ranking-modal-title">🏆 현재 순위</h3>' +
    '<span class="pill-soft">' + esc(stageText) + '</span>' +
    '<button type="button" class="btn ghost sm" id="ranking-close" aria-label="순위 창 닫기">닫기 ✕</button>' +
    '</div>' +
    '<p class="ranking-sub">실시간 점수예요 · 수업은 그대로 진행 중이에요.</p>' +
    body +
    '<div class="modal-actions"><button type="button" class="btn primary sm" id="ranking-close-btn">확인</button></div>' +
    '</div></div>';
}
function renderRankingModal(room) {
  const root = $('#modal-root');
  if (!root || !T.rankingOpen) return;
  root.innerHTML = rankingModalHTML(room);
}
function openRankingModal() {
  if (!T.room) return;
  T.rankingOpen = true;
  renderRankingModal(T.room);
}
function closeRankingModal() {
  T.rankingOpen = false;
  const root = $('#modal-root');
  if (root && root.querySelector('#ranking-modal')) root.innerHTML = '';
}

async function enterTeacher() {
  await adapterReady;
  T.rankingOpen = false;
  showScreen('teacher');
  audio.setSilent(false);
  audio.setBgmAllowed(true);
  stopTeacherTimer();
  PH.allowRepeat = true;
  PH.picked = new Set();
  PH.drawing = false;
  const root = $('#teacher-root');
  root.innerHTML = '<div class="loading-card">방을 준비하고 있어요…</div>';
  T.gateOpen = false;

  // v1.6: Firebase 실시간 모드에서는 선생님 Google 계정으로만 방을 열 수 있어요
  // v1.8: 클라이언트는 이메일을 몰라요. Google 로그인만 확인하고, 방 개설 권한은 서버 규칙이 판정해요
  //      → 로그인이 없으면 로그인 안내, 로그인은 됐는데 규칙이 거절하면 서버 오류(PERMISSION_DENIED)로 "선생님 계정" 안내
  let authUser = null;
  if (adapterMode === 'firebase' && adapter.teacherAuth) {
    authUser = adapter.teacherAuth.currentUser();
    try { authUser = await adapter.teacherAuth.waitForUser(); } catch (e) {}
    if (!isTeacherUser(authUser)) {
      T.gateOpen = true;
      T.gateDenied = false;
      renderTeacherGate(authUser);
      return;
    }
  }

  // 새로고침으로 돌아온 경우 진행 중인 방 이어하기
  const saved = readJson(sessionStorage.getItem(TEACHER_SESSION_KEY));
  if (saved && saved.pin && saved.hostId) {
    let room = null;
    try { room = await adapter.get(saved.pin); } catch (e) {}
    if (room && room.meta && room.meta.hostId === saved.hostId && room.meta.state !== 'podium') {
      T.pin = saved.pin; T.hostId = saved.hostId; T.viewKey = ''; T.processed = {}; T.inFlight = new Set();
      T.room = room;
      if (typeof qkSaveActiveTeacherRoom === 'function') qkSaveActiveTeacherRoom(saved.pin, saved.hostId, room.meta.quizTitle || '');
      subscribeTeacher();
      return;
    }
  }

  // v1.8.4: 교사도 갈 수 있는 홈 버튼이 있는 모드 선택 화면을 먼저 보여 줘요 (방은 [방 열기] 때 만들어요)
  T.authUser = authUser;
  if (!state.quiz.questions.length) {
    toast('퀴즈에 문제가 없어요. 편집기에서 문제를 추가해 주세요.');
    goHome();
    return;
  }
  T.pickedMode = normalizeTeacherMode(T.pickedMode || 'class');
  if (!['class', 'game', 'solo'].includes(T.pickerCategory)) T.pickerCategory = T.pickedMode === 'solo' ? 'solo' : (T.pickedMode === 'class' ? 'class' : 'game');
  renderTeacherModePicker();
}

/* ── v1.8.4: 수업하기 ① 모드 선택 + 기본 설정 화면 → [방 열기] ── */
/* v1.9: 교사 홈 「수업하기」 → 일반 수업용(class) · 게임 모드(game) · 반복 모드(solo) 3갈래 */
/* v3.1.0: 퀴즈 선택 → 수업 형태 선택(수업용 / 퀴즈런 / 혼자 복습) → 방 열기 */
const TEACHER_PICKER_MODES = [
  { id: 'class', ico: '🏫', name: '수업용', sub: '설명 → 카운트다운 풀이 → 정답 분포 → 해설 → 시상식', cat: 'class', note: '🏫 수업용 — 설명 시간 → 카운트다운 풀이 → 정답 분포 → 해설 → 시상식. 발표형 문제도 그대로 진행해요.' },
  { id: 'race', ico: '🏃', name: '퀴즈런', sub: '문제를 풀고 미니게임을 즐기며 끝까지 달려요!', cat: 'game', note: '문제를 풀고 미니게임을 즐기며 끝까지 달려요!' },
  { id: 'acorn', ico: '🌰', name: '숲속 도토리 대작전', sub: '정답 → 도토리 주머니 3개 · 뺏고 지키는 공방전!', cat: 'game', note: '🌰 숲속 도토리 대작전 — 제한시간 동안 퀴즈를 연속으로 풀고, 정답마다 도토리 주머니 3개 중 하나를 골라요. 🌰 바구니는 뺏길 수 있고 🔒 비밀 굴은 영구히 안전! 최종 점수 = 바구니 + 비밀 굴' },
  { id: 'defense', ico: '🏰', name: '별빛 판타지 디펜스', sub: '정답 → 🪙 코인 → 타워 설치 · 웨이브 방어!', cat: 'game', note: '🏰 별빛 판타지 디펜스 — 정답을 맞혀 🪙 코인을 모으고, 15×9 초원·숲·성곽 길 3종 중 랜덤 맵의 빈 칸 97칸에 타워를 실시간으로 설치해요(인원수에 따라 1인 최대 3~12개 · Lv.1~3 강화 · 웨이브 중에도 설치·강화 OK). 웨이브가 시작되면 모두 함께 전투! 성 HP가 0이 되면 패배 · 점수 = 내 타워가 입힌 피해 + 막타 보너스' },
  { id: 'solo', ico: '🔁', name: '혼자 복습', sub: 'QR·링크로 학생 입장 · 각자 속도로 반복 학습', cat: 'solo', note: '🔁 혼자 복습 — 학생마다 자기 속도로 풀고 바로 정답·해설을 확인해요. 교사 화면에서 진행 상황·점수·순위(TOP 10)를 실시간으로 봐요. (발표형 자동 제외)' },
  // 예전 모드(보존 · 형태 선택 화면에는 노출하지 않아요)
  { id: 'speed', ico: '🏴‍☠️', name: '스피드 레이스', sub: '보물섬 트랙 · 정답 → 전진', cat: 'legacy', note: '' },
  { id: 'team', ico: '⚡', name: '팀 파워업', sub: '2~4팀 협동 · 2배·방어막·역전', cat: 'legacy', note: '' },
];
function pickerModesForCategory(cat) {
  const c = (cat === 'game' || cat === 'solo') ? cat : 'class';
  return TEACHER_PICKER_MODES.filter(function (m) { return m.cat === c; });
}
/* v3.1.0: 방 열기 화면의 수업 형태 3종 (수업용 / 퀴즈런 / 혼자 복습) */
function pickerStartModes() {
  return TEACHER_PICKER_MODES.filter(function (m) { return m.cat !== 'legacy'; });
}

function teacherPickerModeNote(mode) {
  const info = quizModeInfo(state.quiz.questions, mode);
  const found = TEACHER_PICKER_MODES.find(function (m) { return m.id === mode; }) || TEACHER_PICKER_MODES[0];
  // v3.1.0: 퀴즈런은 한 줄 안내만 (무한 랜덤 출제라 문제 수가 고정이 아니에요)
  if (mode === 'race' || mode === 'acorn' || mode === 'defense') return found.note;
  return found.note + (mode === 'class' ? '' : (info.presentCount > 0 ? (' 💬 발표형 ' + info.presentCount + '문제 자동 제외 → ' + info.actual + '문제 진행') : (' 💬 ' + info.actual + '문제 진행')));
}

/* ── v1.9: 게임 모드 제한시간 (필수) — 프리셋 3·5·7·10분 + 3~10분 직접 지정 ── */
function rcTimeCardHTML() {
  const mins = (typeof clampGameMinutes === 'function') ? clampGameMinutes(T.gameMinutes || loadGameMinutes()) : 5;
  const presets = [3, 5, 7, 10].map(function (m) {
    const on = m === mins;
    return '<button type="button" class="rc-time-preset' + (on ? ' active' : '') + '" data-rc-min="' + m + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + m + '분</button>';
  }).join('');
  return '<div class="card picker-time-card" id="rc-time-card">' +
    '<div class="card-head"><h3>② 게임 제한시간</h3><span class="hint">3~10분 · 제한시간이 끝나면 시상식</span></div>' +
    '<div class="rc-time-presets" role="group" aria-label="게임 제한시간 빠른 선택">' + presets + '</div>' +
    '<div class="rc-time-custom">' +
    '<input type="range" id="rc-time-range" min="3" max="10" step="1" value="' + mins + '" aria-label="게임 제한시간 분 슬라이더">' +
    '<label class="rc-time-num-wrap">직접 지정 <input type="number" id="rc-time-num" class="input rc-time-num" min="3" max="10" step="1" inputmode="numeric" value="' + mins + '" aria-label="게임 제한시간 직접 입력 (3~10분)">분</label>' +
    '</div>' +
    '<div class="rc-time-summary" id="rc-time-summary">' + esc(chaseTimeSummary(mins)) + '</div>' +
    '<p class="helper">문제를 풀면 앞으로 달리고, 가끔 <b>미니게임</b>(' + esc((typeof qkQuizrunGames === 'function' ? qkQuizrunGames() : []).map(function (g) { return g.name; }).join(' · ') || '폭신곰 연어 캐치! · 가시를 피해서') + ')이 나와요. 제한시간 동안 문제와 미니게임이 끊김 없이 이어지고, 제한시간이 끝나면 시상식으로 이어져요!</p>' +
    '</div>';
}
function bindRcTimeControls() {
  const card = $('#rc-time-card');
  if (!card) return;
  const apply = function (v, fromEl) {
    const mins = clampGameMinutes(v);
    T.gameMinutes = mins;
    saveGameMinutes(mins);
    const range = $('#rc-time-range'), num = $('#rc-time-num');
    if (range && range.value !== String(mins)) range.value = String(mins);
    if (num && fromEl !== num) num.value = String(mins);
    const sum = $('#rc-time-summary'); if (sum) sum.textContent = chaseTimeSummary(mins);
    $$('[data-rc-min]', card).forEach(function (b) {
      const on = Number(b.dataset.rcMin) === mins;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  T.gameMinutes = clampGameMinutes(T.gameMinutes || loadGameMinutes());
  apply(T.gameMinutes);
  $$('[data-rc-min]', card).forEach(function (b) { b.addEventListener('click', function () { apply(Number(b.dataset.rcMin)); audio.sfx('pop'); }); });
  const range = $('#rc-time-range');
  if (range) range.addEventListener('input', function () { apply(range.value, range); });
  const num = $('#rc-time-num');
  if (num) {
    num.addEventListener('input', function () { const v = Number(num.value); if (v >= CHASE_MIN_MINUTES && v <= CHASE_MAX_MINUTES) apply(v, num); });
    num.addEventListener('change', function () { apply(num.value, num); });
    num.addEventListener('blur', function () { apply(num.value, num); });
  }
}

function renderTeacherModePicker() {
  const root = $('#teacher-root');
  if (!root) return;
  const quiz = state.quiz;
  const modes = pickerStartModes();
  let mode = normalizeTeacherMode(T.pickedMode);
  if (!modes.some(function (m) { return m.id === mode; })) mode = 'class';
  T.pickedMode = mode;
  const qCount = quiz.questions.length;
  const info = quizModeInfo(quiz.questions, mode);
  const modeCards = modes.map(function (m) {
    const on = mode === m.id;
    return '<button type="button" class="picker-mode-card' + (on ? ' active' : '') + '" data-picker-mode="' + m.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<span class="pm-ico" aria-hidden="true">' + m.ico + '</span>' +
      '<span class="pm-body"><b>' + m.name + '</b><small>' + m.sub + '</small></span>' +
      '</button>';
  }).join('');
  const presentLine = (mode === 'class')
    ? (qCount + '문제 (발표형 포함)')
    : ((mode === 'race' || mode === 'acorn' || mode === 'defense')
      ? (info.actual + '문제 무한 랜덤 출제' + (info.presentCount > 0 ? (' · 발표형 ' + info.presentCount + '문제 자동 제외') : ''))
      : (info.presentCount > 0 ? (qCount + '문제 중 발표형 ' + info.presentCount + '문제 자동 제외 → ' + info.actual + '문제 진행') : (info.actual + '문제 진행')));
  const settingsOpen = loadClassSettingsOpen();
  root.innerHTML =
    '<div class="teacher-picker" id="teacher-picker">' +
    '<div class="picker-head">' +
    '<span class="stage-pill">🎯 수업 형태 선택 → 방 열기</span>' +
    '<h2>🏫 ' + esc(quiz.title || '제목 없음') + '</h2>' +
    '<p class="muted">' + esc(presentLine) + ' · 수업 형태를 고르고 <b>방 열기</b>를 누르면 PIN과 QR이 나와요</p>' +
    '</div>' +
    '<div class="card picker-card">' +
    '<div class="card-head"><h3>① 수업 형태</h3><span class="hint">수업용 · 퀴즈런 · 숲속 도토리 · 별빛 판타지 · 혼자 복습</span></div>' +
    '<div class="picker-mode-grid picker-mode-grid-5" role="group" aria-label="수업 형태 선택">' + modeCards + '</div>' +
    '<div class="picker-mode-note" id="picker-mode-note">' + esc(teacherPickerModeNote(mode)) + '</div>' +
    '</div>' +
    (mode === 'race' ? rcTimeCardHTML() : '') +
    (mode === 'acorn' ? acornTimeCardHTML() : '') +
    (mode === 'defense' ? defenseTimeCardHTML() + (typeof defenseDifficultyCardHTML === 'function' ? defenseDifficultyCardHTML() : '') : '') +
    '<details class="card class-settings" id="class-settings"' + (settingsOpen ? ' open' : '') + '>' +
    '<summary><span class="cs-title">⚙️ 수업 설정</span><span class="hint">문제 순서 섞기 · 답안지 섞기 · 하단 1~5등 랭킹 · 아바타 직접 선택' + (mode === 'race' ? ' · 포함할 미니게임' : ((mode === 'acorn' || mode === 'defense') ? ' · 게임 제한시간은 위에서' : '')) + ' · 자동 저장</span></summary>' +
    '<div id="picker-settings" class="settings-card-body"></div>' +
    '</details>' +
    '<div class="picker-actions">' +
    '<button type="button" class="btn ghost" data-go="home">← 교사 홈</button>' +
    '<button type="button" class="btn primary xl" id="btn-open-room">방 열기 →</button>' +
    '</div>' +
    '</div>';
  mountSettings($('#picker-settings'), { classOnly: true, quizrun: mode === 'race' });
  const cs = $('#class-settings');
  if (cs) cs.addEventListener('toggle', function () { saveClassSettingsOpen(cs.open); });
  if (mode === 'race') bindRcTimeControls();
  if (mode === 'acorn') bindAcornTimeControls();
  if (mode === 'defense' && typeof bindDefenseTimeControls === 'function') bindDefenseTimeControls();
  if (mode === 'defense' && typeof bindDefenseDifficultyControls === 'function') bindDefenseDifficultyControls();
  $$('[data-picker-mode]', root).forEach(function (b) {
    b.addEventListener('click', function () {
      T.pickedMode = normalizeTeacherMode(b.dataset.pickerMode);
      audio.sfx('pop');
      renderTeacherModePicker();
    });
  });
  const openBtn = $('#btn-open-room');
  if (openBtn) openBtn.addEventListener('click', openTeacherRoom);
}
/* v3.1.0: 방 열기 화면의 ⚙️ 수업 설정 접힘/펼침을 localStorage에 기억해요 */
const CLASS_SETTINGS_OPEN_KEY = 'quizkiz.classSettingsOpen.v1';
function loadClassSettingsOpen() {
  try { return localStorage.getItem(CLASS_SETTINGS_OPEN_KEY) !== '0'; } catch (e) { return true; }
}
function saveClassSettingsOpen(open) {
  try { localStorage.setItem(CLASS_SETTINGS_OPEN_KEY, open ? '1' : '0'); } catch (e) {}
}

async function openTeacherRoom() {
  if (T.busy) return;
  if (!state.quiz.questions.length) {
    toast('퀴즈에 문제가 없어요. 편집기에서 문제를 추가해 주세요.');
    return;
  }
  T.busy = true;
  const mode = normalizeTeacherMode(T.pickedMode);
  try {
    const pin = await generatePin();
    const hostId = 'h_' + uid();
    const room = {
      meta: {
        pin: pin, hostId: hostId, quizTitle: (typeof rosterApplyText === 'function' ? rosterApplyText(state.quiz.title || '퀴즈') : (state.quiz.title || '퀴즈')),
        state: 'lobby', qIndex: 0, total: state.quiz.questions.length,
        mode: mode, teamSeed: 0,
        // v1.8.4: 교사가 고른 섞기 설정을 방 meta에 저장 → 접속한 모든 학생에게 똑같이 적용
        shuffleQuestions: !!settings.shuffleQuestions, shuffleOptions: !!settings.shuffleOptions,
        // v2.6.3: 기본 설정의 '아바타 직접 선택하기'(localStorage, 기본값 ON)를 방 meta 로 전달 — 학생이 대기실에서 동물 80종 중 골라요
        avatarChoose: settings.avatarChoose !== false,
        questionStartedAt: 0, questionEndsAt: 0,
        createdAt: Date.now(), updatedAt: Date.now(),
        miniKind: null, miniKey: null, miniQ: null, miniSeed: 0, miniMode: 0,
        // v1.9: 퀴즈런 — 게임 제한시간(분) · 라운드 수 · 무한 출제 / v3.3.0: 도토리 · v3.9.0: 디펜스(3/5/7/10분)도 제한시간 사용
        gameMinutes: (mode === 'defense') ? defenseDurationOf(T.gameMinutes || DF_DEFAULT_MIN) : ((mode === 'race' || mode === 'acorn') ? clampGameMinutes(T.gameMinutes || loadGameMinutes()) : 0),
        roundCount: mode === 'race' ? 1 : 0, // v3.6.0: 퀴즈런은 라운드 없이 단일 레이스
        infinite: mode === 'race', round: 1, attempt: 1, roundBaseQ: 0, endReason: null, acornStartedAt: 0, acornEndedAt: 0,
        defenseStartedAt: 0, defenseEndedAt: 0, defensePhaseIdx: -1, defensePhaseAt: 0, defenseWaveIdx: -1, defenseScale: 0,
        defenseDifficulty: (mode === 'defense') ? defenseDifficultyOf(T.dfDifficulty || DF_DEFAULT_DIFFICULTY) : '',
        defenseMap: (mode === 'defense') ? Math.floor(Math.random() * DF_MAPS.length) : 0,
        defenseCastleHp: (mode === 'defense') ? DF_CASTLE_HP : 0,
        roundStartedAt: 0, roundEndsAt: 0, gameStartedAt: 0, gameEndsAt: 0,
        roundFlashAt: 0, roundFlashOk: false, roundFlashRound: 0,
      },
      quiz: { title: (typeof rosterApplyText === 'function' ? rosterApplyText(state.quiz.title || '퀴즈') : (state.quiz.title || '퀴즈')), questions: [] },
      players: {},
      answers: {},
    };
    try {
      await adapter.create(pin, room);
    } catch (e) {
      // v1.8: 서버 보안 규칙이 방 개설을 거절한 경우 → 선생님 계정 안내 (이메일은 노출하지 않아요)
      if (adapterMode === 'firebase' && isPermissionDeniedError(e)) {
        T.gateOpen = true;
        T.gateDenied = true;
        renderTeacherGate(T.authUser || null);
        return;
      }
      console.error(e);
      toast('방을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
      goHome();
      return;
    }
    T.pin = pin; T.hostId = hostId; T.viewKey = ''; T.processed = {}; T.inFlight = new Set();
    T.room = room;
    sessionStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify({ pin: pin, hostId: hostId }));
    // v3.10.4: 진행 중인 방 임시 저장(4시간) → 홈 상단 「이어서 하기」 복구 버튼
    if (typeof qkSaveActiveTeacherRoom === 'function') qkSaveActiveTeacherRoom(pin, hostId, (room.meta && room.meta.quizTitle) || '');
    subscribeTeacher();
  } finally {
    T.busy = false;
  }
}

async function generatePin() {
  for (let i = 0; i < 12; i++) {
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    let existing = null;
    try { existing = await adapter.get(pin); } catch (e) {}
    if (!existing) return pin;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function subscribeTeacher() {
  if (T.unsub) { try { T.unsub(); } catch (e) {} }
  T.viewKey = '';
  T.unsub = adapter.subscribe(T.pin, function (room) {
    if (!room) return;
    T.room = room;
    // v1.8: 레이스 미니게임(코인) 중에도 채점을 이어 가요
    if (room.meta && (room.meta.state === 'question' || (room.meta.state === 'minigame' && room.meta.miniKind === 'coin'))) processNewAnswers(room);
    // v1.8.4: 🔁 반복 모드 방 — 학생들이 제출한 답안을 교사 화면이 대신 채점해 점수·순위를 실시간 반영
    if (room.meta && room.meta.state === 'practice' && normalizeTeacherMode(room.meta.mode) === 'solo') processPracticeAnswers(room);
    // v3.1.0: 사이드바 메뉴(홈·내 퀴즈·퀴즈 도서관)를 보는 동안에도 방은 살아 있어요 — 교사 화면일 때만 그려요
    // v3.10.4: 시상식(수업 종료)에 도달하면 진행 중 방 저장 삭제
    if (room.meta && room.meta.state === 'podium' && typeof qkClearActiveTeacherRoom === 'function') qkClearActiveTeacherRoom();
    if (currentScreen === 'teacher') renderTeacher(room);
  });
}

async function closeTeacherRoom() {
  stopTeacherTimer();
  if (T.rankingOpen) closeRankingModal();
  if (T.unsub) { try { T.unsub(); } catch (e) {} T.unsub = null; }
  const pin = T.pin;
  T.pin = null; T.hostId = null; T.room = null; T.viewKey = '';
  T.processed = {}; T.inFlight = new Set(); T.autoRevealKey = null; T.lastTickSec = null;
  sessionStorage.removeItem(TEACHER_SESSION_KEY);
  if (typeof qkClearActiveTeacherRoom === 'function') qkClearActiveTeacherRoom();
  if (pin) { try { await adapter.deleteRoom(pin); } catch (e) {} }
  audio.setBgmAllowed(true);
  dismissPresentOverlay();
  PH.picked = new Set();
  syncPresentHelper();
  syncRoomPinBar();
}

function stopTeacherTimer() {
  if (T.timerId) { clearInterval(T.timerId); T.timerId = null; }
}
function ensureTeacherTimer() {
  stopTeacherTimer();
  T.timerId = setInterval(teacherTick, 100);
}

function teacherTick() {
  const room = T.room;
  if (!room || !room.meta) { stopTeacherTimer(); return; }
  // v1.8: 레이스 전용 틱 (미니게임 카운트다운 · 라운드 시간)
  const tmode = normalizeTeacherMode(room.meta.mode);
  if (tmode === 'race') {
    if (room.meta.state === 'question') { raceTeacherQuestionTick(room); return; }
    if (room.meta.state === 'minigame' || room.meta.state === 'distribution') { raceTeacherMiniTick(room); return; }
    stopTeacherTimer();
    return;
  }
  if (tmode === 'acorn') {
    if (room.meta.state === 'question') { acornTeacherTick(room); return; }
    stopTeacherTimer();
    return;
  }
  if (tmode === 'defense') {
    if (room.meta.state === 'question') { defenseTeacherTick(room); return; }
    stopTeacherTimer();
    return;
  }
  if (room.meta.state !== 'question') { stopTeacherTimer(); return; }
  const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
  if (!q || q.type === 'present') { stopTeacherTimer(); return; }
  const limitMs = q.timeLimit * 1000;
  const remain = room.meta.questionEndsAt - Date.now();
  updateTimerUI($('#teacher-root'), remain, limitMs);
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0) { revealCurrent(); return; }

  const total = Object.keys(room.players || {}).length;
  const answered = Object.keys((room.answers && room.answers[room.meta.qIndex]) || {}).length;
  if (total > 0 && answered >= total && T.autoRevealKey !== room.meta.qIndex) {
    T.autoRevealKey = room.meta.qIndex;
    const qIdx = room.meta.qIndex;
    setTimeout(function () {
      const r = T.room;
      if (!r || !r.meta || r.meta.state !== 'question' || r.meta.qIndex !== qIdx || r.meta.questionEndsAt <= Date.now()) return;
      // 그 사이 중간 참여한 친구가 있으면 모두 답했는지 다시 확인해요
      const t2 = Object.keys(r.players || {}).length;
      const a2 = Object.keys((r.answers && r.answers[qIdx]) || {}).length;
      if (t2 > 0 && a2 >= t2) revealCurrent();
      else T.autoRevealKey = null;
    }, 900);
  }
}

function renderTeacher(room) {
  const root = $('#teacher-root');
  if (!root || !room || !room.meta) return;
  const meta = room.meta;
  syncRoomPinBar();
  syncPresentHelper();
  if (T.rankingOpen) renderRankingModal(room); // 순위 창이 열려 있으면 실시간 갱신
  // v1.5: 모드·팀 seed가 바뀌면 화면을 다시 그려요 (대기실에서 모드/팀 다시 섞기)
  const rmodeKey = normalizeTeacherMode(meta.mode);
  // v1.9: 퀴즈런 현황판은 전자칠판 전체 화면으로 (본문 여백 최소화) / v3.3.0: 도토리 보드도 전체 화면
  document.body.classList.toggle('rc-board-on', !!(rmodeKey === 'race' && (meta.state === 'question' || meta.state === 'minigame' || meta.state === 'distribution')));
  document.body.classList.toggle('ac-board-on', !!(rmodeKey === 'acorn' && meta.state === 'question'));
  document.body.classList.toggle('df-board-on', !!(rmodeKey === 'defense' && meta.state === 'question'));
  const key = meta.state + ':' + meta.qIndex + ':' + rmodeKey
    + (meta.state === 'lobby' ? (':' + (Number(meta.teamSeed) || 0) + ':' + (meta.avatarChoose ? '1' : '0')) : '')
    + (rmodeKey === 'race' ? (':r:' + (meta.miniKind || '') + ':' + (meta.miniKey || '') + ':' + (Number(meta.miniSeed) || 0) + ':' + (Number(meta.miniQ) || 0)) : '');
  if (key === T.viewKey) {
    patchTeacherDynamic(room);
    return;
  }
  T.viewKey = key;
  root.classList.remove('has-race-track', 'has-team-board', 'has-race-v18', 'has-acorn-board');
  stopTeacherTimer();
  T.lastTickSec = null;
  T.autoRevealKey = null;

  // v3.3.0: 🌰 숲속 도토리 대작전 — 2단 라이브 보드
  if (rmodeKey === 'acorn' && meta.state === 'question') {
    renderTeacherAcorn(room);
    return;
  }
  // v3.9.0: 🏰 별빛 판타지 디펜스 — 15×9 초원 Canvas 라이브 보드 (v3.10.4 판타지 리뉴얼)
  if (rmodeKey === 'defense' && meta.state === 'question') {
    renderTeacherDefense(room);
    return;
  }
  // v1.8: 퀴즈런 — 교사 화면은 항상 달리기 트랙 보드(문제 풀이 / 미니게임 공용)
  if (rmodeKey === 'race' && (meta.state === 'question' || meta.state === 'minigame' || meta.state === 'distribution')) {
    renderTeacherRace(room);
    return;
  }
  // v1.8.4: 🔁 반복 모드 방 — 학생 개별 속도 풀이 현황·순위 대시보드
  if (rmodeKey === 'solo' && meta.state === 'practice') {
    renderTeacherPractice(room);
    return;
  }

  if (meta.state === 'lobby') { renderTeacherLobby(room); }
  else if (meta.state === 'intro') {
    // v1.1: 문제 공개 · 교사 설명 시간 (타이머 정지, 학생 버튼 잠금)
    root.innerHTML = teacherIntroHTML(room);
    bindBrokenImages(root);
    drawMatchLines(root);
    const beginBtn = $('#btn-begin-question');
    if (beginBtn) beginBtn.addEventListener('click', beginSolving);
    patchTeacherDynamic(room);
  }
  else if (meta.state === 'question') {
    root.innerHTML = teacherQuestionHTML(room);
    bindBrokenImages(root);
    drawMatchLines(root);
    const q = room.quiz.questions[meta.qIndex];
    if (q && q.type === 'present') {
      const expBtn = $('#btn-present-explanation');
      if (expBtn) expBtn.addEventListener('click', showExplanation);
      const nextBtn = $('#btn-present-next');
      if (nextBtn) nextBtn.addEventListener('click', nextFromQuestion);
      patchTeacherDynamic(room);
    } else {
      const endBtn = $('#btn-end-early');
      if (endBtn) endBtn.addEventListener('click', revealCurrent);
      patchTeacherDynamic(room);
      updateTimerUI(root, Math.max(0, meta.questionEndsAt - Date.now()), q.timeLimit * 1000);
      ensureTeacherTimer();
    }
  } else if (meta.state === 'distribution') {
    root.innerHTML = teacherDistHTML(room);
    const btn = $('#btn-show-explanation');
    if (btn) btn.addEventListener('click', showExplanation);
    ensureTop5Bar(room);
  } else if (meta.state === 'explanation') {
    root.innerHTML = teacherExpHTML(room);
    bindBrokenImages(root);
    const btn = $('#btn-next-question');
    if (btn) btn.addEventListener('click', nextFromExplanation);
    ensureTop5Bar(room);
  } else if (meta.state === 'podium') {
    root.innerHTML = teacherPodiumHTML(room);
    bindTeacherPodium(room);
    launchConfetti();
    audio.sfx('podium');
  }
}

function patchTeacherDynamic(room) {
  const root = $('#teacher-root');
  if (!root || !room || !room.meta) return;
  const meta = room.meta;
  const pmode = normalizeTeacherMode(meta.mode);
  if (pmode === 'solo' && meta.state === 'practice') {
    updateTeacherPractice(room);
    return;
  }
  if (pmode === 'race' && (meta.state === 'question' || meta.state === 'minigame' || meta.state === 'distribution')) {
    patchTeacherRace(room);
    return;
  }
  if (pmode === 'acorn' && meta.state === 'question') {
    patchAcornTeacher(room);
    return;
  }
  if (pmode === 'defense' && meta.state === 'question') {
    patchDefenseTeacher(room);
    return;
  }
  if (meta.state === 'question') {
    const total = Object.keys(room.players || {}).length;
    const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
    $$('[data-answered]', root).forEach(function (el) { el.textContent = String(answered); });
    $$('[data-total]', root).forEach(function (el) { el.textContent = String(total); });
    ensureTop5Bar(room);
  } else if (meta.state === 'lobby') {
    renderLobbyPlayers(room);
    const slot = $('#lobby-team-preview-slot', root);
    if (slot) slot.innerHTML = (normalizeTeacherMode(meta.mode) === 'team') ? lobbyTeamPreviewHTML(room) : '';
  } else if (meta.state === 'intro' || meta.state === 'distribution' || meta.state === 'explanation') {
    const total = Object.keys(room.players || {}).length;
    $$('[data-total]', root).forEach(function (el) { el.textContent = String(total); });
    ensureTop5Bar(room);
  }
}

function renderLobbyPlayers(room) {
  const box = $('#lobby-players');
  if (!box) return;
  const players = Object.values(room.players || {}).sort(function (a, b) { return (a.joinedAt || 0) - (b.joinedAt || 0); });
  const countEl = $('#lobby-count');
  if (countEl) countEl.textContent = String(players.length);
  if (!players.length) {
    box.innerHTML = '<div class="empty-state">아직 입장한 친구가 없어요.<br>링크를 복사해 보내거나, 교실 태블릿에서 PIN을 입력하게 해 주세요.</div>';
    return;
  }
  box.innerHTML = players.map(function (p) {
    // v1.8.4: 대기실 오른쪽 열 — v3.3.0: 6글자 닉네임도 잘리지 않는 슬림 칩(아바타 32px)
    return '<span class="player-chip player-chip-big">' + avatarNameHTML(p.avatar, p.name, 32, 'av-face') + '<span class="player-name-big">' + esc(p.name) + '</span></span>';
  }).join('');
}

/* ── v1.5: 교사 대기실 게임 모드 선택 · 팀 미리보기 ── */
function lobbyModeCardHTML(room, info) {
  const mode = normalizeTeacherMode(room.meta.mode);
  function btn(m, ico, title, sub) {
    const on = mode === m;
    return '<button type="button" class="game-mode-btn' + (on ? ' active' : '') + '" data-teacher-mode="' + m + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<span class="gm-ico" aria-hidden="true">' + ico + '</span><b>' + title + '</b><small>' + sub + '</small></button>';
  }
  let note = '';
  if (mode === 'class') {
    note = '<p class="gm-note">🏫 일반 수업용 — 설명 시간 → 카운트다운 풀이 → 정답 분포 → 해설 → 시상식. 발표형 문제도 그대로 진행해요.</p>';
  } else if (mode === 'race') {
    // v3.0.0: 긴 설명 블록 → 한 줄 응원 문구로 교체 (제한시간·라운드 수는 위쪽 pill에 있어요)
    note = '<p class="gm-note">문제를 풀고 미니게임을 즐기며 끝까지 달려요!</p>';
  } else if (mode === 'solo') {
    note = '<p class="gm-note">🔁 반복 모드 — 학생마다 자기 속도로 풀고 바로 정답·해설을 확인해요. 교사 화면에서 진행 상황·점수·순위(TOP 10)를 실시간으로 봐요. (발표형 자동 제외)</p>';
  } else if (mode === 'acorn') {
    note = '<p class="gm-note">🌰 숲속 도토리 대작전 — 정답마다 도토리 주머니 3개! 🌰 바구니는 뺏길 수 있고 🔒 비밀 굴은 영구히 안전해요. (발표형 자동 제외)</p>';
  } else if (mode === 'defense') {
    note = '<p class="gm-note">🏰 별빛 판타지 디펜스 — 정답 → 🪙 코인 → 타워 설치 → 웨이브 방어! 점수 = 타워가 입힌 피해 + 막타 보너스 (발표형 자동 제외)</p>';
  } else {
    note = '<p class="gm-note">이전 버전 게임 모드예요.</p>';
  }
  if (mode !== 'class' && mode !== 'race' && mode !== 'acorn' && mode !== 'defense') {
    if (info.presentCount > 0) {
      note += '<p class="gm-note present-note" id="lobby-present-note">💬 발표형 ' + info.presentCount + '문제는 게임 모드에서 자동 제외됩니다 (실제 ' + info.actual + '문제 진행)</p>';
    } else {
      note += '<p class="gm-note" id="lobby-present-note-none">💬 실제 ' + info.actual + '문제로 진행해요.</p>';
    }
  }
  return '<div class="game-mode-card" id="teacher-mode-card">' +
    '<div class="game-mode-head"><h3>🎮 수업 모드</h3><span class="hint">대기실에서도 바꿀 수 있어요</span></div>' +
    '<div class="game-mode-options" role="group" aria-label="게임 모드 선택">' +
    btn('class', '🏫', '일반 수업용', '기본 · 설명 → 풀이 → 해설') +
    btn('race', '🏃', '퀴즈런', '문제를 풀고 미니게임을 즐기며 달리기') +
    btn('acorn', '🌰', '숲속 도토리', '정답 → 주머니 3개 · 뺏고 지키는 공방전') +
    btn('defense', '🏰', '별빛 판타지', '정답 → 코인 → 타워 설치 · 웨이브 방어') +
    btn('solo', '🔁', '반복 모드', '학생 개별 속도 · 즉시 정답·해설') +
    '</div>' +
    '<div id="lobby-mode-note">' + note + '</div>' +
    '<div id="lobby-team-preview-slot">' + (mode === 'team' ? lobbyTeamPreviewHTML(room) : '') + '</div>' +
    '</div>';
}
/* v3.1.0: 🤖 로봇 얼굴 바꾸기 UI는 완전히 삭제했어요. */
function lobbyTeamPreviewHTML(room) {
  const st = computeTeamState(room);
  const cards = st.teams.map(function (t) {
    const members = t.members.length
      ? t.members.map(function (p) { return '<span class="team-member">' + avatarNameHTML(p.avatar, p.name, 24) + esc(p.name) + '</span>'; }).join('')
      : '<span class="muted">친구가 입장하면 자동으로 나눠요</span>';
    return '<div class="team-preview-card ' + t.cls + '" data-team-preview="' + t.id + '" data-team-size="' + t.memberIds.length + '">' +
      '<div class="team-preview-name">' + teamBadgeHTML(t) + '<b>' + esc(t.name) + '</b><span class="team-count">' + t.memberIds.length + '명</span></div>' +
      '<div class="team-members">' + members + '</div></div>';
  }).join('');
  return '<div class="team-preview" id="lobby-team-preview">' +
    '<div class="team-preview-head"><b>⚡ 팀 나누기 (자동 · ' + st.teamCount + '팀)</b>' +
    '<button type="button" class="btn soft sm" id="btn-team-reshuffle">🔀 팀 다시 섞기</button></div>' +
    '<div class="team-preview-grid">' + cards + '</div></div>';
}
async function setTeacherMode(mode) {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'lobby') return;
  const m = normalizeTeacherMode(mode);
  if (normalizeTeacherMode(room.meta.mode) === m) return;
  audio.sfx('pop');
  try { await adapter.update(T.pin, 'meta', { mode: m, updatedAt: Date.now() }); }
  catch (e) { console.error(e); toast('모드를 바꾸지 못했어요. 다시 눌러 주세요.'); }
}
async function reshuffleTeams() {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'lobby') return;
  if (normalizeTeacherMode(room.meta.mode) !== 'team') return;
  const seed = nextTeamSeed(room.players || {}, room.meta.teamSeed);
  audio.sfx('pop');
  try { await adapter.update(T.pin, 'meta', { teamSeed: seed, updatedAt: Date.now() }); }
  catch (e) { console.error(e); toast('팀을 다시 섞지 못했어요.'); }
}

function renderTeacherLobby(room) {
  const root = $('#teacher-root');
  const pin = room.meta.pin || T.pin;
  const joinUrl = buildJoinUrl(pin);
  const qrSrc = 'https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=12&data=' + encodeURIComponent(joinUrl);
  const isFile = location.protocol === 'file:';
  const mode = normalizeTeacherMode(room.meta.mode);
  const modeInfo = quizModeInfo(state.quiz.questions, mode);
  let pillText = teacherModeLabel(mode) + ' · 교사 화면';
  // v1.9: 퀴즈런 — 대기실에서도 제한시간·라운드 수를 바로 보여요
  if (mode === 'race') {
    const gmin = clampGameMinutes((room.meta && room.meta.gameMinutes) || T.gameMinutes || loadGameMinutes());
    pillText = '🏃 퀴즈런 · ⏱ ' + gmin + '분 단일 레이스 · 교사 화면';
  } else if (mode === 'acorn') {
    const gminA = clampGameMinutes((room.meta && room.meta.gameMinutes) || T.gameMinutes || loadGameMinutes());
    pillText = '🌰 숲속 도토리 대작전 · ⏱ ' + gminA + '분 · 교사 화면';
  } else if (mode === 'defense') {
    const gminD = defenseDurationOf((room.meta && room.meta.gameMinutes) || T.gameMinutes || DF_DEFAULT_MIN);
    pillText = '🏰 별빛 판타지 디펜스 · ⏱ ' + gminD + '분 · ' + defenseWaveCount(gminD) + '웨이브 · 교사 화면';
  }
  // v3.0.0: 퀴즈런은 무한 랜덤 출제라 "N문제 진행" 고정 문구를 쓰지 않아요
  const countText = (mode === 'class') ? (modeInfo.total + '문제')
    : (mode === 'race' ? (modeInfo.actual + '문제 무한 랜덤 출제') : ((mode === 'acorn' || mode === 'defense') ? (modeInfo.actual + '문제 무한 랜덤 출제') : (modeInfo.total + '문제 중 ' + modeInfo.actual + '문제 진행')));
  // v1.8.4: 대기실 가로 2단 — 왼쪽: 접속 현황·PIN·주소 복사·QR / 오른쪽: 200% 큰 닉네임 친구 목록
  root.innerHTML =
    '<div class="teacher-lobby lobby-v184">' +
    '<div class="lobby-head">' +
    '<span class="stage-pill">' + pillText + '</span>' +
    '<h2>아이들이 입장할 방을 열었어요!</h2>' +
    '<p class="muted">방 번호(PIN)나 링크·QR로 접속해 <b>닉네임만</b> 입력하면 돼요. (' + esc(room.meta.quizTitle || state.quiz.title) + ' · ' + countText + ')</p>' +
    '</div>' +
    '<div class="lobby-2col" id="lobby-2col">' +
    '<div class="card pin-card lobby-left">' +
    '<div class="lobby-conn" id="lobby-conn"><span class="lobby-conn-label">접속 현황</span><b id="lobby-count">0</b><span class="lobby-conn-unit">명</span></div>' +
    '<div class="card-label">방 번호 (PIN)</div>' +
    '<div class="pin-digits" id="lobby-pin">' + esc(pin) + '</div>' +
    '<div class="join-url-row">' +
    '<input class="join-url-input" id="lobby-url" readonly value="' + esc(joinUrl) + '" aria-label="학생 접속 링크">' +
    '<button type="button" class="btn primary sm" id="lobby-copy">주소 복사</button>' +
    '</div>' +
    '<div class="qr-wrap">' +
    '<img class="qr-img" id="lobby-qr" src="' + esc(qrSrc) + '" alt="학생 접속 QR 코드" loading="lazy">' +
    '<div class="qr-fallback" id="lobby-qr-fallback" hidden>📷 QR 코드를 불러오지 못했어요.<br>위 링크를 복사해 보내 주세요.</div>' +
    '</div>' +
    (isFile ? '<p class="helper">💡 지금은 파일로 열어서 링크·QR이 다른 기기에서 열리지 않아요. GitHub Pages에 배포하면 학생 폰에서 바로 접속할 수 있어요!</p>' : '') +
    '<div class="lobby-test-row">' +
    '<button type="button" class="btn soft sm" id="lobby-open-student">↗ 학생 화면 새 창으로 열기 (테스트)</button>' +
    '</div>' +
    '</div>' +
    '<div class="card players-card lobby-right">' +
    '<div class="card-head-row"><h3>🙋 입장한 친구</h3><span class="pill-soft lobby-big-tag">6글자 이름도 또박또박 · 슬림 칩</span></div>' +
    '<div class="player-chips lobby-players-big" id="lobby-players"></div>' +
    '<div class="lobby-note">📌 앱 설치·회원가입 없이 PIN만 누르면 참여 완료!<br>친구가 입장하면 여기에 바로 나타나요.</div>' +
    '</div>' +
    '</div>' +
    '<div class="lobby-actions lobby-actions-v184">' +
    '<button type="button" class="btn ghost" id="lobby-close">← 방 닫고 홈으로</button>' +
    '<button type="button" class="btn primary xl lobby-start-big" id="lobby-start"' + (modeInfo.actual > 0 ? '' : ' disabled') + '>수업 시작!</button>' +
    '</div>' +
    '<details class="lobby-more" id="lobby-more">' +
    '<summary>⚙️ 추가 설정 — 게임 모드 바꾸기</summary>' +
    '<div class="lobby-more-body">' +
    lobbyModeCardHTML(room, modeInfo) +
    '</div>' +
    '</details>' +
    (adapterMode === 'firebase' ? '<p class="helper teacher-account-note" id="teacher-account-note">🔒 선생님 Google 계정 로그인으로 연 방이에요 · <button type="button" class="link-btn" id="btn-teacher-signout">교사 로그아웃</button></p>' : '') +
    '</div>';

  renderLobbyPlayers(room);

  const qrImg = $('#lobby-qr');
  const qrFb = $('#lobby-qr-fallback');
  if (qrImg) {
    const fail = function () { qrImg.classList.add('failed'); if (qrFb) qrFb.hidden = false; };
    qrImg.addEventListener('error', fail);
    qrImg.addEventListener('load', function () { if (qrImg.naturalWidth === 0) fail(); });
    if (qrImg.complete && qrImg.naturalWidth === 0) fail();
    // 인터넷이 느리거나 막힌 곳에서는 5초 뒤 QR 대신 링크 복사 안내를 보여 줘요
    clearTimeout(T.qrTimer);
    T.qrTimer = setTimeout(function () {
      if (qrImg.isConnected && (!qrImg.complete || qrImg.naturalWidth === 0)) fail();
    }, 5000);
  }
  const copyBtn = $('#lobby-copy');
  if (copyBtn) copyBtn.addEventListener('click', function () { copyText(joinUrl, '학생 접속 링크를 복사했어요!'); });
  const openBtn = $('#lobby-open-student');
  if (openBtn) openBtn.addEventListener('click', function () { window.open(joinUrl, '_blank'); });
  const startBtn = $('#lobby-start');
  if (startBtn) startBtn.addEventListener('click', startClass);
  const closeBtn = $('#lobby-close');
  if (closeBtn) closeBtn.addEventListener('click', async function () {
    const ok = await confirmDialog({ title: '방을 닫을까요?', message: '방을 닫으면 입장해 있던 학생 화면도 닫혀요.', okText: '방 닫기', cancelText: '취소' });
    if (!ok) return;
    await closeTeacherRoom();
    goHome();
  });
}

async function startClass() {
  const room = T.room;
  if (!room || room.meta.state !== 'lobby') return;
  const mode = normalizeTeacherMode(room.meta.mode);
  // v1.8.4: 교사가 방을 열 때 고른 섞기 설정(meta)을 모든 학생에게 똑같이 적용
  const shufQ = (room.meta && typeof room.meta.shuffleQuestions === 'boolean') ? room.meta.shuffleQuestions : !!settings.shuffleQuestions;
  const shufO = (room.meta && typeof room.meta.shuffleOptions === 'boolean') ? room.meta.shuffleOptions : !!settings.shuffleOptions;
  // v1.5: 게임 모드(스피드 레이스 · 팀 파워업 · 반복 모드)에서는 발표형(present)을 자동으로 빼고 시작해요
  // v2.4.1: {학생N} → 우리 반 이름(명단이 비면 가상 이름)을 제목·설명에도 자동 치환
  const quizView = (typeof rosterApplyQuiz === 'function') ? rosterApplyQuiz(state.quiz) : state.quiz;
  let active = buildModeQuestions(quizView.questions, mode, {
    shuffleQuestions: shufQ,
    shuffleOptions: shufO,
  });
  // v1.9: 퀴즈런은 무한 랜덤 출제 — 첫 바퀴도 랜덤 셔플, 바퀴를 다 풀면 다시 셔플
  if (mode === 'race' && active.length > 1) active = shuffleArray(active.slice());
  if (!active.length) {
    toast(mode === 'class' ? '문제가 없어요. 편집기에서 문제를 추가해 주세요.' : '발표형 문제만 있어서 이 모드에서 풀 문제가 없어요. 일반 수업 모드로 진행해 주세요.');
    return;
  }
  const now = Date.now();
  const first = active[0];
  T.processed = {}; T.inFlight = new Set(); T.viewKey = ''; T.lastTickSec = null; T.autoRevealKey = null;
  // v3.3.0: 🌰 숲속 도토리 대작전 — 무한 랜덤 출제 · 제한시간 종료까지 연속 풀이
  if (mode === 'acorn') {
    await startAcornClass(room, quizView, active, shufQ, shufO);
    return;
  }
  // v3.9.0: 🏰 별빛 판타지 디펜스 — 무한 랜덤 출제 + 준비/웨이브 타임라인
  if (mode === 'defense') {
    await startDefenseClass(room, quizView, active, shufQ, shufO);
    return;
  }
  // v1.8.4: 🔁 반복 모드 방 — 학생마다 자기 속도로 풀고 바로 정답·해설을 보는 practice 상태로 시작
  if (mode === 'solo') {
    try {
      await adapter.update(T.pin, '', {
        quiz: { title: quizView.title || '퀴즈', questions: active },
        answers: {}, mini: null,
        'meta/state': 'practice',
        'meta/qIndex': 0,
        'meta/total': active.length,
        'meta/quizTitle': quizView.title || '퀴즈',
        'meta/mode': 'solo',
        'meta/shuffleQuestions': shufQ, 'meta/shuffleOptions': shufO,
        'meta/practiceStartedAt': now,
        'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null,
        'meta/miniSeed': 0, 'meta/miniMode': 0, 'meta/miniStartedAt': 0, 'meta/miniEndsAt': 0,
        'meta/questionStartedAt': 0, 'meta/questionEndsAt': 0,
        'meta/updatedAt': now,
      });
    } catch (e) {
      console.error(e);
      toast('수업을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
      return;
    }
    if (!Object.keys(room.players || {}).length) toast('입장한 친구가 없어요. 혼자서 테스트로 진행할게요.');
    audio.newRound(); audio.sfx('pop');
    return;
  }
  // v1.9: 🏃 퀴즈런 — 설명·출발 대기 없이 바로 1번 문제 시작, 라운드·제한시간은 자동으로 진행돼요
  const isRace = mode === 'race';
  const firstStartAt = isRace ? now : 0;
  const raceMinutes = isRace ? clampGameMinutes((room.meta && room.meta.gameMinutes) || T.gameMinutes || loadGameMinutes()) : 0;
  const raceRoundCount = isRace ? 1 : 0; // v3.6.0: 라운드 없이 제한시간 동안 단일 레이스
  const raceTotalMs = raceMinutes * 60000;
  const raceRoundDur = 0;
  const startPatch = {
    quiz: { title: quizView.title || '퀴즈', questions: active },
    answers: {},
    mini: null,
    // v1.1: 수업용은 먼저 intro(설명 시간)로 열고, 교사가 [계속]을 누르면 question(카운트다운) 시작
    'meta/state': isRace ? 'question' : 'intro',
    'meta/qIndex': 0,
    'meta/total': active.length,
    'meta/quizTitle': quizView.title || '퀴즈',
    'meta/mode': mode,
    'meta/shuffleQuestions': shufQ, 'meta/shuffleOptions': shufO,
    'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null,
    'meta/miniSeed': 0, 'meta/miniMode': 0, 'meta/miniStartedAt': 0, 'meta/miniEndsAt': 0,
    'meta/questionStartedAt': firstStartAt,
    'meta/questionEndsAt': isRace ? (firstStartAt + (first.timeLimit || 30) * 1000) : 0,
    'meta/updatedAt': now,
  };
  if (isRace) {
    Object.assign(startPatch, {
      'meta/infinite': true,
      // v2.3.0: 🏃 퀴즈런 — 전원 대기 없이 개인 자유 속도 + 개인 미니게임 + 적응형 난이도
      'meta/freeSpeed': true,
      'meta/gameMinutes': raceMinutes, 'meta/roundCount': raceRoundCount,
      'meta/round': 1, 'meta/attempt': 1, 'meta/roundBaseQ': 0,
      'meta/endReason': null,
      'meta/gameStartedAt': now, 'meta/gameEndsAt': now + raceTotalMs,
      'meta/roundStartedAt': now, 'meta/roundEndsAt': 0,
      'meta/roundFlashAt': 0, 'meta/roundFlashOk': false, 'meta/roundFlashRound': 0,
    });
  }
  try {
    await adapter.update(T.pin, '', startPatch);
  } catch (e) {
    console.error(e);
    toast('수업을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!Object.keys(room.players || {}).length) toast('입장한 친구가 없어요. 혼자서 테스트로 진행할게요.');
  audio.newRound(); // v1.7: 수업(라운드) 시작마다 배경음악 새 랜덤 곡
  if (isRace) { audio.sfx('alarm'); } else { audio.sfx('pop'); }
}

async function goToQuestion(index) {
  const room = T.room;
  if (!room) return;
  const q = room.quiz.questions[index];
  if (!q) return;
  const now = Date.now();
  T.lastTickSec = null; T.autoRevealKey = null;
  try {
    // 다음 문제도 항상 intro(설명 시간)부터 시작해요
    await adapter.update(T.pin, 'meta', {
      state: 'intro', qIndex: index,
      questionStartedAt: 0, questionEndsAt: 0, updatedAt: now,
    });
  } catch (e) { console.error(e); toast('다음 문제로 넘기지 못했어요.'); }
}

// v1.1: 교사가 [계속 → 풀이 시작]을 누르면(또는 Space/Enter) 카운트다운 시작 + 학생 답안 열림
async function beginSolving() {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'intro') return;
  if (T.busy) return;
  const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
  if (!q) return;
  T.busy = true;
  const now = Date.now();
  T.lastTickSec = null; T.autoRevealKey = null;
  try {
    await adapter.update(T.pin, 'meta', {
      state: 'question',
      questionStartedAt: now,
      questionEndsAt: now + q.timeLimit * 1000,
      updatedAt: now,
    });
  } catch (e) {
    console.error(e);
    toast('풀이를 시작하지 못했어요. 다시 눌러 주세요.');
  }
  T.busy = false;
}

async function revealCurrent() {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'question') return;
  const q = quizQuestionAt(room, room.meta.qIndex);
  if (q && q.type === 'present') return; // 발표형은 정답 공개 없음
  if (T.busy) return;
  const mode = normalizeTeacherMode(room.meta.mode);
  T.busy = true;
  try {
    if (mode === 'race') {
      // v1.9: 라운드마다 미니게임 랜덤 — 「가시를 피해서」 4모드 중 하나 또는 4칸 레이저 피하기
      const now = Date.now();
      const qIndex = Number(room.meta.qIndex) || 0;
      const miniSeed = Math.floor(Math.random() * 1e9);
      const pick = raceV19MiniPick(miniSeed);
      await adapter.update(T.pin, 'meta', {
        state: 'minigame', miniKind: pick.kind, miniKey: raceV18MiniKey(pick.kind, qIndex), miniQ: qIndex,
        miniSeed: miniSeed, miniMode: pick.mode, revealedAt: now,
        miniStartedAt: now + 400, miniEndsAt: now + 400 + pick.duration, updatedAt: now,
      });
    } else {
      await adapter.update(T.pin, 'meta', { state: 'distribution', revealedAt: Date.now(), updatedAt: Date.now() });
    }
  } catch (e) { console.error(e); }
  T.busy = false;
}

async function showExplanation() {
  const room = T.room;
  if (!room || !room.meta) return;
  const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
  const fromPresent = room.meta.state === 'question' && q && q.type === 'present';
  if (room.meta.state !== 'distribution' && !fromPresent) return;
  try { await adapter.update(T.pin, 'meta', { state: 'explanation', updatedAt: Date.now() }); } catch (e) { console.error(e); }
}

async function nextFromQuestion() {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'question') return;
  const idx = room.meta.qIndex;
  if (idx + 1 < room.meta.total) await goToQuestion(idx + 1);
  else {
    try { await adapter.update(T.pin, 'meta', { state: 'podium', updatedAt: Date.now() }); } catch (e) { console.error(e); }
  }
}

async function nextFromExplanation() {
  const room = T.room;
  if (!room || room.meta.state !== 'explanation') return;
  const idx = room.meta.qIndex;
  if (idx + 1 < room.meta.total) await goToQuestion(idx + 1);
  else {
    try { await adapter.update(T.pin, 'meta', { state: 'podium', updatedAt: Date.now() }); } catch (e) { console.error(e); }
  }
}

async function restartRoom() {
  const room = T.room;
  if (!room) return;
  const patch = {
    answers: {},
    mini: null,
    acornFeed: null,
    defenseTowers: null,
    defenseBombs: null,
    defenseFinal: null,
    'meta/state': 'lobby', 'meta/qIndex': 0,
    'meta/freeSpeed': false,
    'meta/attempt': 1, 'meta/round': 1, 'meta/roundBaseQ': 0, 'meta/endReason': null,
    'meta/acornStartedAt': 0, 'meta/acornEndedAt': 0, 'meta/gameEndsAt': 0, 'meta/gameStartedAt': 0,
    'meta/defenseStartedAt': 0, 'meta/defenseEndedAt': 0, 'meta/defensePhaseIdx': -1, 'meta/defensePhaseAt': 0, 'meta/defenseWaveIdx': -1, 'meta/defenseScale': 0,
    'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null,
    'meta/questionStartedAt': 0, 'meta/questionEndsAt': 0, 'meta/updatedAt': Date.now(),
  };
  Object.keys(room.players || {}).forEach(function (pid) {
    patch['players/' + pid + '/score'] = 0;
    patch['players/' + pid + '/bestScore'] = null;
    patch['players/' + pid + '/correctCount'] = 0;
    patch['players/' + pid + '/answers'] = null;
    patch['players/' + pid + '/acorn'] = null;
    patch['players/' + pid + '/defense'] = null;
  });
  T.acornEnding = false; T.acornLastSec = 0;
  T.dfEnding = false; T.defense = null;
  T.viewKey = ''; T.processed = {}; T.inFlight = new Set();
  PH.picked = new Set();
  try { await adapter.update(T.pin, '', patch); } catch (e) { console.error(e); toast('다시 시작하지 못했어요.'); }
}

function processNewAnswers(room) {
  const meta = room.meta || {};
  if (normalizeTeacherMode(meta.mode) === 'acorn') return; // v3.3.0: 도토리 모드는 학생이 직접 정산(점수·기록은 acorn 전용)
  if (normalizeTeacherMode(meta.mode) === 'defense') return; // v3.9.0: 디펜스 모드도 학생이 직접 정산(결정적 시뮬 점수)
  if (meta.state !== 'question' && !(meta.state === 'minigame' && meta.miniKind === 'coin')) return;
  // v2.3.0: 🏃 퀴즈런 개인 자유 속도 — 학생마다 다른 문제 번호를 모두 채점
  if (meta.freeSpeed === true && normalizeTeacherMode(meta.mode) === 'race' && typeof processRaceFreeAnswers === 'function') { processRaceFreeAnswers(room); return; }
  const qIndex = meta.qIndex;
  const baseQ = quizQuestionAt(room, qIndex);
  if (!baseQ) return;
  if (baseQ.type === 'present') return; // 발표형은 채점·점수 없음
  if (!T.processed[qIndex]) T.processed[qIndex] = {};
  const processed = T.processed[qIndex];
  const answers = (room.answers && room.answers[qIndex]) || {};

  Object.keys(answers).forEach(function (pid) {
    const ans = answers[pid];
    if (!ans || processed[pid]) return;
    if (ans.correct !== undefined && ans.correct !== null) { processed[pid] = true; return; }
    const player = room.players && room.players[pid];
    if (!player) { processed[pid] = true; return; }
    const flightKey = qIndex + ':' + pid;
    if (T.inFlight.has(flightKey)) return;

    /* v3.7.0: 퀴즈런은 학생마다 셔플된 문제 순서 — 이 학생이 실제로 본 문제로 채점 */
    const q = quizQuestionAt(room, qIndex, pid) || baseQ;
    const limitMs = Math.max(1, q.timeLimit * 1000);
    const detail = gradeDetail(q, ans);
    const correct = detail.correct;
    const at = Number(ans.at) || Date.now();
    const ms = Math.max(0, Math.min(limitMs, at - (Number(meta.questionStartedAt) || at)));
    const speedBase = Math.max(10, Math.round((q.points * (0.5 + 0.5 * (1 - ms / limitMs))) / 10) * 10);
    const gained = detail.correct ? speedBase : (detail.partial ? matchPartialPoints(speedBase, detail) : 0);
    const newScore = (Number(player.score) || 0) + gained;
    const newCorrect = (Number(player.correctCount) || 0) + (correct ? 1 : 0);

    const rec = { correct: correct, partial: detail.partial, gained: gained, ms: ms };
    if (q.type === 'choice' || q.type === 'ox') rec.choice = Number(ans.choice);
    else if (q.type === 'match') { rec.match = ans.match; rec.matchCorrect = detail.correctPairs; rec.matchTotal = detail.totalPairs; }
    else if (q.type === 'short' || q.type === 'blank') rec.text = ans.text;
    else if (q.type === 'order') rec.order = ans.order;

    // v1.5: 게임 모드 기록 — 같은 답안 객체(answers/qIndex/pid)와 개인 기록(rec)에 함께 넣어요 (추가 write 없음)
    const gmode = normalizeTeacherMode(meta.mode);
    let raceInfo = null;
    if (gmode === 'team') {
      const teamMap = computeTeamAssignment(room.players, meta.teamSeed).playerTeam;
      rec.teamId = ans.teamId || teamMap[pid] || '';
    }
    // v1.8: 레이스 이동(pos)은 저장된 답안·미니게임 기록으로 computeRaceV18이 계산해요 → 여기서는 기록만 남겨요
    if (gmode === 'race') raceInfo = null;
    // v1.8.4: 🏴‍☠️ 스피드 레이스(보물섬) — 정답 → 이동 칸(pos)을 계산해 답안 기록에 함께 저장
    let speedMove = null;
    if (gmode === 'speed') {
      const prevPos = (racePositionsBefore(room, qIndex)[pid] || 0);
      const autoBoost = !!raceAutoBoostSet(room, qIndex)[pid];
      speedMove = computeRaceMove({ prevPos: prevPos, gained: gained, points: q.points, autoBoost: autoBoost });
      rec.pos = speedMove.pos; rec.move = speedMove.move; rec.boost = speedMove.boost;
    }

    const patch = {};
    patch['answers/' + qIndex + '/' + pid + '/correct'] = correct;
    patch['answers/' + qIndex + '/' + pid + '/partial'] = detail.partial;
    patch['answers/' + qIndex + '/' + pid + '/gained'] = gained;
    patch['answers/' + qIndex + '/' + pid + '/ms'] = ms;
    if (gmode === 'team' && rec.teamId) patch['answers/' + qIndex + '/' + pid + '/teamId'] = rec.teamId;
    if (gmode === 'speed' && speedMove) {
      patch['answers/' + qIndex + '/' + pid + '/pos'] = speedMove.pos;
      patch['answers/' + qIndex + '/' + pid + '/move'] = speedMove.move;
      if (speedMove.boost) patch['answers/' + qIndex + '/' + pid + '/boost'] = speedMove.boost;
    }
    // v1.8: 레이스 이동(pos)은 computeRaceV18이 계산 → 여기선 추가 write 없음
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
      console.warn('점수 반영 실패', err);
    }).finally(function () {
      T.inFlight.delete(flightKey);
    });
  });
}

/* ── v1.8.4: 🔁 반복 모드 방(mode: 'solo') — 교사 화면이 대신 채점 · 실시간 대시보드 ── */
function practicePlayerRows(room) {
  const qs = (room && room.quiz && room.quiz.questions) || [];
  const total = qs.length;
  const rows = Object.values((room && room.players) || {}).map(function (p) {
    const ans = (p && p.answers) || {};
    let solved = 0;
    Object.keys(ans).forEach(function (k) { if (ans[k]) solved++; });
    return {
      id: p.id || '', name: p.name || '이름 없음', avatar: p.avatar || null,
      score: Number(p.score) || 0, correctCount: Number(p.correctCount) || 0,
      solved: Math.min(total, solved), total: total,
      done: total > 0 && solved >= total,
    };
  });
  rows.sort(function (a, b) {
    return (b.score - a.score) || (b.solved - a.solved) || (b.correctCount - a.correctCount) || String(a.name).localeCompare(String(b.name), 'ko');
  });
  return rows;
}
function practiceDashHTML(room) {
  const rows = practicePlayerRows(room);
  const total = ((room && room.quiz && room.quiz.questions) || []).length;
  const n = rows.length;
  const doneCount = rows.filter(function (r) { return r.done; }).length;
  const solvedSum = rows.reduce(function (s, r) { return s + r.solved; }, 0);
  const stats = '<div class="practice-stats">' +
    '<div class="stat"><span>🙋 참여 친구</span><b>' + n + '명</b></div>' +
    '<div class="stat"><span>✅ 완료 친구</span><b>' + doneCount + '명</b></div>' +
    '<div class="stat"><span>📝 총 풀이</span><b>' + solvedSum + '문제</b></div>' +
    '</div>';
  const rowsHtml = rows.length ? rows.slice(0, 10).map(function (r, i) {
    const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : (i + 1)));
    const pct = total ? Math.round(r.solved / total * 100) : 0;
    return '<li class="practice-row rank-' + (i + 1) + '" data-practice-pid="' + esc(r.id) + '">' +
      '<span class="pr-rank">' + medal + '</span>' +
      '<span class="pr-name">' + esc(r.name) + (r.done ? ' <small class="pr-done">🏁 완료</small>' : '') + '</span>' +
      '<span class="pr-progress"><span class="pr-bar"><span class="pr-bar-fill" style="width:' + pct + '%"></span></span> <b>' + r.solved + '/' + total + '</b></span>' +
      '<span class="pr-score"><b>' + fmtNum(r.score) + '</b>점</span>' +
      '<span class="pr-correct">정답 ' + r.correctCount + '</span>' +
      '</li>';
  }).join('') : '<li class="empty-state">아직 입장한 친구가 없어요. 친구들이 반복 모드 방에 들어오면 여기에 바로 나타나요.</li>';
  return stats +
    '<div class="card practice-dash-card" id="practice-dash-card">' +
    '<div class="card-head-row"><h3>🏆 실시간 현황 · TOP 10</h3><span class="pill-soft">' + total + '문제 · 높은 점수 순</span></div>' +
    '<ol class="practice-list" id="practice-list">' + rowsHtml + '</ol>' +
    '</div>';
}
function renderTeacherPractice(room) {
  const root = $('#teacher-root');
  if (!root) return;
  const qs = (room.quiz && room.quiz.questions) || [];
  root.innerHTML =
    '<div class="stage stage-practice" id="teacher-practice">' +
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">🔁 반복 모드 · 학생 개별 속도 풀이</span>' +
    '<span class="type-pill">문제 ' + qs.length + '문제</span></div>' +
    '<span class="answered-pill">🙋 입장한 친구 <b data-total>0</b>명</span>' +
    '</div>' +
    '<h2 class="stage-title">🔁 우리 반 반복 학습 현황</h2>' +
    '<p class="practice-sub">학생마다 자기 속도로 풀어요. 정답을 맞힐 때마다 점수와 진행률이 바로 올라오고, 다 풀면 [반복 학습 마치기]로 시상식에 갈 수 있어요.</p>' +
    '<div id="teacher-practice-dash">' + practiceDashHTML(room) + '</div>' +
    '<div class="stage-actions center">' +
    '<button type="button" class="btn primary xl" id="btn-practice-finish">🏆 반복 학습 마치기 → 결과 보기</button>' +
    '</div>' +
    '</div>';
  const finishBtn = $('#btn-practice-finish');
  if (finishBtn) finishBtn.addEventListener('click', async function () {
    try { await adapter.update(T.pin, 'meta', { state: 'podium', updatedAt: Date.now() }); } catch (e) { console.error(e); }
  });
  updateTeacherPractice(room);
}
function updateTeacherPractice(room) {
  const dash = $('#teacher-practice-dash');
  if (dash) dash.innerHTML = practiceDashHTML(room);
  const n = Object.keys((room && room.players) || {}).length;
  $$('#teacher-root [data-total]').forEach(function (el) { el.textContent = String(n); });
}
// 반복 모드 방에서 학생이 제출한 답안(채점 전)을 교사 화면이 대신 채점해 점수·순위에 바로 반영
function processPracticeAnswers(room) {
  const meta = room.meta || {};
  if (meta.state !== 'practice' || normalizeTeacherMode(meta.mode) !== 'solo') return;
  const qs = (room.quiz && room.quiz.questions) || [];
  Object.keys(room.answers || {}).forEach(function (qiKey) {
    const qIndex = Number(qiKey);
    const q = qs[qIndex];
    if (!q) return;
    const answers = room.answers[qiKey] || {};
    Object.keys(answers).forEach(function (pid) {
      const ans = answers[pid];
      if (!ans) return;
      if (ans.correct !== undefined && ans.correct !== null) return;
      const player = room.players && room.players[pid];
      if (!player) return;
      const pa = player.answers || {};
      if (pa[qIndex]) return;
      const flightKey = 'pr:' + qIndex + ':' + pid;
      if (T.inFlight.has(flightKey)) return;
      const prevRecs = [];
      Object.keys(pa).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) { if (k < qIndex) prevRecs.push(pa[k]); });
      const rec = practiceGradeAnswer(q, ans, prevRecs);
      const newScore = (Number(player.score) || 0) + (Number(rec.gained) || 0);
      const newCorrect = (Number(player.correctCount) || 0) + (rec.correct ? 1 : 0);
      const patch = {};
      patch['answers/' + qIndex + '/' + pid + '/correct'] = rec.correct;
      patch['answers/' + qIndex + '/' + pid + '/partial'] = rec.partial;
      patch['answers/' + qIndex + '/' + pid + '/gained'] = rec.gained;
      patch['answers/' + qIndex + '/' + pid + '/ms'] = rec.ms;
      if (q.type === 'match') {
        patch['answers/' + qIndex + '/' + pid + '/matchCorrect'] = rec.matchCorrect;
        patch['answers/' + qIndex + '/' + pid + '/matchTotal'] = rec.matchTotal;
      }
      patch['players/' + pid + '/score'] = newScore;
      patch['players/' + pid + '/correctCount'] = newCorrect;
      patch['players/' + pid + '/answers/' + qIndex] = rec;
      T.inFlight.add(flightKey);
      adapter.update(T.pin, '', patch).catch(function (err) {
        console.warn('반복 모드 점수 반영 실패', err);
      }).finally(function () {
        T.inFlight.delete(flightKey);
      });
    });
  });
}

function typePillHTML(q, extraClass) {
  const cls = 'type-pill' + (q.type === 'ox' ? ' ox' : (q.type !== 'choice' ? ' ' + q.type : '')) + (extraClass ? ' ' + extraClass : '');
  return '<span class="' + cls + '">' + esc(TYPE_LABELS[q.type] || '선택형') + '</span>';
}

// v1.1: intro(문제 공개 · 교사 설명 시간) — 타이머 숨김/정지, [계속 → 풀이 시작] 버튼
function teacherIntroHTML(room) {
  const meta = room.meta;
  const q = room.quiz.questions[meta.qIndex];
  const isPresent = q.type === 'present';
  return '<div class="stage stage-intro">' +
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
    typePillHTML(q) +
    '<span class="intro-pill">' + (isPresent ? '💬 발표 · 토의 문제' : '⏸ 설명 시간') + '</span></div>' +
    '<span class="answered-pill">🙋 입장한 친구 <b data-total>0</b>명</span>' +
    '</div>' +
    questionCardHTML(q, false) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: false, locked: true, mode: 'teacher' }) + '</div>' +
    '<div class="stage-actions center"><button type="button" class="btn primary xl pulse-cta" id="btn-begin-question">' + (isPresent ? '계속 → 발표·토의 시작' : '계속 → 풀이 시작') + '</button></div>' +
    '<p class="intro-hint">' + (isPresent
      ? '💡 문제를 소개한 뒤 [계속]을 누르면 친구들과 이야기를 나누는 발표·토의 시간이 열려요. (Space / Enter 로도 시작)'
      : '💡 문제를 설명한 뒤 [계속]을 누르면 카운트다운과 함께 학생 답안이 열려요. (Space / Enter 로도 시작)') + '</p>' +
    stageBottomBarHTML(room) +
    '</div>';
}

function teacherQuestionHTML(room) {
  const meta = room.meta;
  const q = room.quiz.questions[meta.qIndex];
  if (q.type === 'present') {
    const isLast = meta.qIndex + 1 >= meta.total;
    return '<div class="stage stage-question stage-present">' +
      '<div class="stage-bar">' +
      '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
      typePillHTML(q) +
      '<span class="present-time-pill">💬 발표 · 토의 시간</span></div>' +
      '<span class="answered-pill">🙋 입장한 친구 <b data-total>0</b>명</span>' +
      '</div>' +
      questionCardHTML(q, false) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: false, mode: 'teacher' }) + '</div>' +
      '<div class="stage-actions center">' +
      '<button type="button" class="btn soft" id="btn-present-explanation">해설 보기</button>' +
      '<button type="button" class="btn primary" id="btn-present-next">' + (isLast ? '최종 결과 보기 →' : '다음 문제 →') + '</button>' +
      '</div>' +
      stageBottomBarHTML(room) +
      '</div>';
  }
  return '<div class="stage stage-question">' +
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
    typePillHTML(q) + '</div>' +
    '<span class="answered-pill">🙋 답한 친구 <b data-answered>0</b> / <span data-total>0</span>명</span>' +
    '</div>' +
    timerHTML() +
    questionCardHTML(q, false) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: false, mode: 'teacher' }) + '</div>' +
    '<div class="stage-actions center"><button type="button" class="btn soft" id="btn-end-early">⏭ 바로 결과 보기</button></div>' +
    stageBottomBarHTML(room) +
    '</div>';
}

function teacherDistHTML(room) {
  const meta = room.meta;
  const q = room.quiz.questions[meta.qIndex];
  const answers = (room.answers && room.answers[meta.qIndex]) || {};
  const list = Object.values(answers);
  const answeredCount = list.length;
  const isChoice = q.type === 'choice' || q.type === 'ox';
  const isCorrectAns = function (a) {
    if (a.correct === true) return true;
    if (a.correct === false) return false;
    if (isChoice) return Number(a.choice) === q.correctIndex;
    return false;
  };
  const correctCount = list.filter(isCorrectAns).length;
  const partialCount = q.type === 'match' ? list.filter(function (a) { return isPartialRecord(q, a); }).length : 0;
  const rate = answeredCount ? Math.round(correctCount / answeredCount * 100) : 0;
  let msSum = 0, msCnt = 0;
  list.forEach(function (a) {
    if (typeof a.ms === 'number') { msSum += a.ms; msCnt++; }
    else if (typeof a.at === 'number') { msSum += Math.max(0, Math.min(q.timeLimit * 1000, a.at - meta.questionStartedAt)); msCnt++; }
  });
  const avgSec = msCnt ? (msSum / msCnt / 1000).toFixed(1) : '-';
  const statsHtml = '<div class="dist-stats' + (q.type === 'match' ? ' four' : '') + '">' +
    '<div class="stat"><span>정답률</span><b>' + rate + '%</b></div>' +
    '<div class="stat"><span>정답</span><b>' + correctCount + '명</b></div>' +
    (q.type === 'match' ? '<div class="stat part"><span>부분 점수</span><b>' + partialCount + '명</b></div>' : '') +
    '<div class="stat"><span>평균 응답</span><b>' + avgSec + '초</b></div>' +
    '</div>';

  let chartHtml = '';
  if (isChoice) {
    const n = q.type === 'ox' ? 2 : ((q.options && q.options.length >= 5) ? 5 : 4);
    const counts = new Array(n).fill(0);
    list.forEach(function (a) { const c = Number(a.choice); if (c >= 0 && c < n) counts[c]++; });
    const maxCount = Math.max(1, Math.max.apply(null, counts));
    const styles = q.type === 'ox' ? OX_STYLES : CHOICE_STYLES;
    const rows = [];
    for (let i = 0; i < n; i++) {
      const st = styles[i];
      const label = q.type === 'ox' ? (i === 0 ? 'O' : 'X') : (q.options[i] || '');
      const pct = answeredCount ? Math.round(counts[i] / answeredCount * 100) : 0;
      const width = counts[i] > 0 ? Math.max(5, Math.round(counts[i] / maxCount * 100)) : 0;
      rows.push(
        '<div class="dist-row' + (i === q.correctIndex ? ' correct' : '') + '">' +
        '<div class="dist-label"><span class="opt-badge ' + st.cls + '">' + st.shape + '</span>' +
        '<span class="dist-opt">' + esc(label) + '</span>' +
        (i === q.correctIndex ? '<span class="ok-badge">✓ 정답</span>' : '') + '</div>' +
        '<div class="dist-bar-wrap"><div class="dist-bar ' + st.cls + '" style="--w:' + width + '%"></div></div>' +
        '<div class="dist-count"><b>' + counts[i] + '</b>명 <small>' + pct + '%</small></div>' +
        '</div>'
      );
    }
    chartHtml = '<div class="dist-chart">' + rows.join('') + '</div>';
  } else {
    chartHtml = '<div class="dist-summary card">' +
      '<div class="card-label">정답</div>' +
      '<div class="dist-correct-text">' + esc(correctAnswerLabel(q)) + '</div>' +
      (q.type === 'blank' ? '<p class="blank-filled">✅ ' + esc(filledBlankText(q)) + '</p>' : '') +
      '</div>';
  }
  let matchHtml = '';
  if (q.type === 'match') {
    const entries = Object.keys(answers).map(function (pid) {
      return { pid: pid, a: answers[pid] || {}, name: ((room.players && room.players[pid]) || {}).name || '친구' };
    });
    matchHtml = matchDistReviewHTML(q, entries);
  }

  return '<div class="stage stage-dist">' +
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
    '<span class="type-pill">' + (isChoice ? '정답 분포' : '정답 결과') + '</span></div>' +
    '<span class="answered-pill">🙋 응답 <b>' + answeredCount + '</b> / ' + Object.keys(room.players || {}).length + '명</span>' +
    '</div>' +
    '<h2 class="stage-title">' + (isChoice ? '📊 정답 분포' : '📊 정답 결과') + '</h2>' +
    statsHtml +
    chartHtml +
    matchHtml +
    teamQuestionGainHTML(room) +
    '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-show-explanation">해설 보기 →</button></div>' +
    stageBottomBarHTML(room) +
    '</div>';
}

function teacherExpHTML(room) {
  const meta = room.meta;
  const q = room.quiz.questions[meta.qIndex];
  const media = mediaHTML(q.explanationImage, q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd);
  const text = q.explanation ? esc(q.explanation) : '<span class="muted">해설이 없어요.</span>';
  const isLast = meta.qIndex + 1 >= meta.total;
  return '<div class="stage stage-exp">' +
    '<div class="stage-bar"><div class="stage-left">' +
    '<span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
    typePillHTML(q, 'sm') +
    '<span class="type-pill">' + (q.type === 'present' ? '발표 · 토의' : '해설') + '</span></div></div>' +
    '<div class="exp-grid">' +
    expAnswerCardHTML(q) +
    '<div class="exp-body card">' +
    '<h2 class="exp-title">💡 해설</h2>' +
    '<p class="exp-text">' + text + '</p>' +
    (media ? '<div class="exp-media">' + media + '</div>' : '') +
    '</div>' +
    '</div>' +
    '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-next-question">' + (isLast ? '🏆 최종 결과 보기' : '다음 문제 →') + '</button></div>' +
    stageBottomBarHTML(room) +
    '</div>';
}

/* ── v1.8: 게임 모드 시상식 블록 ── */
/* v3.0.0: 🏃 퀴즈런 4개 부문 시상식 — 큰 카드 4장(1인 1관왕 · 중복 수상 불가)
   순서: 🏃 마라톤 왕 → 🎯 정확도 왕 → 🎮 미니게임 고수 → 🔥 끈기 왕 (앞 부문 수상자는 다음 후보에서 제외) */
function chaseAwardsBlockHTML(room) {
  const awards = (typeof computeChaseAwards === 'function') ? computeChaseAwards(room) : [];
  const cards = awards.map(function (a) {
    if (!a.winner) {
      return '<div class="chase-award-card empty" data-award="' + a.key + '">' +
        '<span class="ca-emoji" aria-hidden="true">' + a.emoji + '</span>' +
        '<div class="ca-title">' + a.title + '<small>' + a.sub + '</small></div>' +
        '<div class="ca-name">해당 없음</div>' +
        '<div class="ca-record">—</div>' +
        '</div>';
    }
    return '<div class="chase-award-card" data-award="' + a.key + '" data-award-winner="' + esc(a.winner.id) + '">' +
      '<div class="ca-ribbon" aria-hidden="true">👑</div>' +
      '<span class="ca-emoji" aria-hidden="true">' + a.emoji + '</span>' +
      '<div class="ca-title">' + a.title + '<small>' + a.sub + '</small></div>' +
      '<div class="ca-avatar">' + avatarBadgeHTML(a.winner.avatar, a.winner.name, 76) + '</div>' +
      '<div class="ca-name">' + esc(a.winner.name) + '</div>' +
      '<div class="ca-record">' + esc(a.record) + '</div>' +
      '</div>';
  }).join('');
  return '<div class="card chase-awards" id="chase-awards">' +
    '<div class="card-head-row"><span class="card-label">🏆 4개 부문 시상식</span><span class="pill-soft">1인 1관왕 · 중복 수상 없음</span></div>' +
    '<div class="chase-awards-grid">' + (cards || '<div class="muted">참가자가 없어요</div>') + '</div>' +
    '</div>';
}
// 🏃 퀴즈런: `총 이동 거리 1·2·3위`와 `정답률·점수 MVP`를 분리 표시 (꾸준히 맞힌 친구도 칭찬)
function raceResultBlockHTML(room) {
  // v1.9: 퀴즈런 결과 — 게임 전체(computeChaseTotals) 기준으로 거리·점수·정답 MVP 분리
  const ct = computeChaseTotals(room);
  const top3 = ct.slice(0, 3);
  const players = Object.values(room.players || {});
  const scoreSorted = players.slice().sort(function (a, b) {
    return ((Number(b.score) || 0) - (Number(a.score) || 0)) || String(a.name || '').localeCompare(String(b.name || ''), 'ko');
  });
  const scoreMvp = (scoreSorted.length && Number(scoreSorted[0].score) > 0) ? scoreSorted[0] : null;
  const rateSorted = players.slice().sort(function (a, b) {
    return ((Number(b.correctCount) || 0) - (Number(a.correctCount) || 0)) || ((Number(b.score) || 0) - (Number(a.score) || 0)) || String(a.name || '').localeCompare(String(b.name || ''), 'ko');
  });
  const rateMvp = (rateSorted.length && Number(rateSorted[0].correctCount) > 0) ? rateSorted[0] : null;
  const medals = ['🥇', '🥈', '🥉'];
  const items = top3.map(function (r, i) {
    return '<li class="race-result-item' + (i === 0 ? ' first' : '') + '" data-race-result-rank="' + (i + 1) + '">' +
      '<span class="rr-medal" aria-hidden="true">' + medals[i] + '</span>' +
      avatarNameHTML(r.avatar, r.name, 30) +
      '<span class="race-name">' + esc(r.name) + '</span>' +
      '<b class="race-pct">' + esc((typeof chasePosLabel === 'function') ? chasePosLabel(r) : (r.pos + '%')) + '</b>' +
      (r.finished ? '<span class="race-badge finish">🏁 탈출!</span>' : '') +
      '</li>';
  }).join('');
  const title = top3[0]
    ? ('🏁 ' + esc(top3[0].name) + ' — ' + (top3[0].finished ? '가장 멀리 탈출!' : '가장 멀리 간 친구!'))
    : '참가자가 없어요';
  const meta = room.meta || {};
  const endNote = '';
  return '<div class="race-v18-wrap">' + chaseAwardsBlockHTML(room) +
    '<div class="race-v18-results" id="race-result">' +
    '<div class="card race-result rv18-race" id="race-result-rank">' +
    '<div class="card-head-row"><span class="card-label">🏁 총 이동 거리 1·2·3위</span><span class="pill-soft">🏃 퀴즈런 · ' + (Number(meta.gameMinutes) || 0) + '분 · 단일 레이스' + endNote + '</span></div>' +
    '<h3 class="race-result-title">' + title + '</h3>' +
    '<ul class="race-result-list rv18-race-list">' + (items || '<li class="muted">참가자가 없어요</li>') + '</ul>' +
    '</div>' +
    '<div class="card race-result rv18-mvp" id="race-mvp">' +
    '<div class="card-head-row"><span class="card-label">🏆 정답·점수 MVP</span><span class="pill-soft">꾸준히 맞힌 친구</span></div>' +
    '<ul class="rv18-mvp-list">' +
    '<li data-mvp="score">👑 <b>점수 MVP</b> ' + (scoreMvp ? (avatarNameHTML(scoreMvp.avatar, scoreMvp.name, 28) + ' <b class="mvp-name">' + esc(scoreMvp.name) + '</b> — ' + fmtNum(scoreMvp.score) + '점') : '아직 없음') + '</li>' +
    '<li data-mvp="rate">🎯 <b>정답왕</b> ' + (rateMvp ? (avatarNameHTML(rateMvp.avatar, rateMvp.name, 28) + ' <b class="mvp-name">' + esc(rateMvp.name) + '</b> — 정답 ' + (Number(rateMvp.correctCount) || 0) + '개') : '아직 없음') + '</li>' +
    '</ul>' +
    '</div>' +
    '</div></div>';
}
function teamPodiumBlockHTML(room) {
  const st = computeTeamState(room);
  const medals = ['🥇', '🥈', '🥉', '4️⃣'];
  const items = st.ranking.map(function (t, i) {
    const members = t.members.map(function (p) { return esc(p.name); }).join(', ');
    return '<li class="team-podium-item ' + t.cls + '" data-team-podium-rank="' + (i + 1) + '" data-team-id="' + t.id + '">' +
      '<span aria-hidden="true">' + (medals[i] || '') + '</span>' + teamBadgeHTML(t) +
      '<b class="team-podium-name">' + esc(t.name) + '</b>' +
      '<span class="team-podium-score">' + fmtNum(t.score) + '점</span>' +
      '<span class="team-podium-members">' + (members || '친구 없음') + '</span>' +
      '</li>';
  }).join('');
  const mvp = st.mvp;
  return '<div class="card team-podium" id="team-podium">' +
    '<div class="card-head-row"><span class="card-label">⚡ 팀 우승 시상식</span><span class="pill-soft">팀 파워업 · ' + st.teamCount + '팀</span></div>' +
    '<h3 class="race-result-title">🏆 우승 팀: ' + (st.ranking[0] ? esc(st.ranking[0].name) : '-') + '</h3>' +
    '<ul class="team-podium-list">' + items + '</ul>' +
    '<div class="team-mvp" id="team-mvp">👑 개인 MVP: <b>' + (mvp ? (esc(mvp.name) + '</b> — ' + fmtNum(mvp.score) + '점') : '아직 없음</b>') + '</div>' +
    '</div>';
}

function teacherPodiumHTML(room) {
  if (normalizeTeacherMode(room && room.meta && room.meta.mode) === 'defense' && typeof defenseTeacherPodiumHTML === 'function') return defenseTeacherPodiumHTML(room);
  const ranking = computeRanking(room.players);
  const unitP = normalizeTeacherMode(room && room.meta && room.meta.mode) === 'acorn' ? ' 도토리' : '점';
  const qs = room.quiz.questions || [];
  const total = qs.length || room.meta.total;
  const scorableTotal = qs.filter(isScorable).length;

  function slot(idx, rank, medal) {
    const p = ranking[idx];
    return '<div class="podium-slot p' + rank + (p ? '' : ' empty') + '">' +
      '<div class="podium-person">' +
      '<span class="podium-medal" aria-hidden="true">' + medal + '</span>' +
      '<div class="podium-name">' + (p ? esc(p.name) : '—') + '</div>' +
      '<div class="podium-score">' + (p ? fmtNum(p.score) + unitP : '참가자 없음') + '</div>' +
      '<div class="podium-sub">' + (p ? p.correctCount + '/' + scorableTotal + ' 정답' : '') + '</div>' +
      '</div>' +
      '<div class="podium-block"><span class="podium-place">' + rank + '</span></div>' +
      '</div>';
  }

  let table = '<div class="empty-state">참가한 친구가 없어요.</div>';
  if (ranking.length) {
    table = '<div class="table-scroll"><table class="results-table">' +
      '<thead><tr><th>순위</th><th>닉네임</th><th>점수</th><th>정답</th><th>정답률</th><th>문항별</th></tr></thead><tbody>' +
      ranking.map(function (r, i) {
        const pl = (room.players && room.players[r.id]) || {};
        const marks = qs.map(function (q, qi) {
          if (q.type === 'present') return '<span class="mark talk" title="' + (qi + 1) + '번 문제 (발표형)">💬</span>';
          const a = pl.answers && pl.answers[qi];
          const part = isPartialRecord(q, a);
          const cls = !a ? 'none' : (a.correct ? 'ok' : (part ? 'part' : 'bad'));
          const txt = !a ? '–' : (a.correct ? 'O' : (part ? '△' : 'X'));
          const title = (qi + 1) + '번 문제' + (part ? (' (' + (a.matchCorrect || 0) + '/' + (a.matchTotal || (q.pairs || []).length) + '쌍 부분 점수)') : '');
          return '<span class="mark ' + cls + '" title="' + esc(title) + '">' + txt + '</span>';
        }).join('');
        const rate = scorableTotal ? Math.round(r.correctCount / scorableTotal * 100) : 0;
        return '<tr>' +
          '<td><span class="rank-num rank-' + (i + 1) + '">' + (i + 1) + '</span></td>' +
          '<td class="td-name">' + avatarNameHTML(playerAvatarOf(room, r.id), r.name, 26) + esc(r.name) + '</td>' +
          '<td><b>' + fmtNum(r.score) + '</b>' + unitP + '</td>' +
          '<td>' + r.correctCount + ' / ' + scorableTotal + '</td>' +
          '<td>' + rate + '%</td>' +
          '<td class="td-marks">' + marks + '</td>' +
          '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  const mode = normalizeTeacherMode(room.meta.mode);
  const modeTag = mode === 'race' ? ' · 🏃 퀴즈런' : (mode === 'acorn' ? ' · 🌰 숲속 도토리 대작전' : (mode === 'team' ? ' · 팀 파워업' : (mode === 'speed' ? ' · 🏴‍☠️ 스피드 레이스' : (mode === 'solo' ? ' · 🔁 반복 모드' : ''))));
  const extraTop = (mode === 'race') ? raceResultBlockHTML(room) : (mode === 'acorn' ? acornResultBlockHTML(room) : (mode === 'team' ? teamPodiumBlockHTML(room) : ''));
  return '<div class="stage stage-podium">' +
    '<div class="podium-head"><span class="stage-pill">🏆 최종 결과' + modeTag + '</span>' +
    '<h2>시상식!</h2>' +
    '<p class="muted">' + esc(room.quiz.title || room.meta.quizTitle || '퀴즈') + ' · ' + total + '문제' + (scorableTotal !== total ? ' (점수 문항 ' + scorableTotal + '개)' : '') + '</p></div>' +
    extraTop +
    '<div class="podium">' + slot(1, 2, '🥈') + slot(0, 1, '🥇') + slot(2, 3, '🥉') + '</div>' +
    '<div class="results-card">' +
    '<div class="card-head-row"><h3>📋 전체 순위</h3><span class="pill-soft">' + ranking.length + '명</span></div>' +
    table +
    '</div>' +
    '<div class="stage-actions wrap">' +
    '<button type="button" class="btn soft" id="btn-csv">📥 CSV 저장</button>' +
    '<button type="button" class="btn soft" id="btn-restart-room">🔁 같은 퀴즈로 다시 하기</button>' +
    '<button type="button" class="btn primary" id="btn-close-room">수업 종료 · 홈으로</button>' +
    '</div>' +
    '</div>';
}

function bindTeacherPodium(room) {
  const csvBtn = $('#btn-csv');
  if (csvBtn) csvBtn.addEventListener('click', function () { downloadResultsCSV(room); });
  const restartBtn = $('#btn-restart-room');
  if (restartBtn) restartBtn.addEventListener('click', async function () {
    const ok = await confirmDialog({
      title: '같은 퀴즈로 다시 하기',
      message: '모든 점수를 0으로 되돌리고 대기실로 돌아가요. 같은 친구들이 그대로 다시 참여할 수 있어요.',
      okText: '다시 시작', cancelText: '취소',
    });
    if (ok) await restartRoom();
  });
  const closeBtn = $('#btn-close-room');
  if (closeBtn) closeBtn.addEventListener('click', async function () {
    await closeTeacherRoom();
    goHome();
  });
}

/* ───────────────────────── CSV 내보내기 ───────────────────────── */
function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function buildResultsCSV(room) {
  const ranking = computeRanking(room.players);
  const qs = (room.quiz && room.quiz.questions) || [];
  const scorable = qs.filter(isScorable).length;
  const header = ['순위', '닉네임', '총점', '정답 수', '정답률(%)'].concat(qs.map(function (q, i) { return (i + 1) + '번 문제'; }));
  const rows = ranking.map(function (r, idx) {
    const p = (room.players && room.players[r.id]) || {};
    const row = [idx + 1, r.name, r.score, r.correctCount, scorable ? Math.round(r.correctCount / scorable * 100) : 0];
    qs.forEach(function (q, i) {
      if (q.type === 'present') { row.push('발표(점수 없음)'); return; }
      const a = p.answers && p.answers[i];
      if (!a) row.push('미응답');
      else if (a.correct) row.push('O (정답)');
      else if (isPartialRecord(q, a)) {
        const st = matchPairStats(q, a);
        const cp = (a.matchCorrect != null) ? Number(a.matchCorrect) : st.correct;
        const tp = (a.matchTotal != null) ? Number(a.matchTotal) : st.total;
        row.push('△ (부분 ' + cp + '/' + tp + '쌍 · +' + fmtNum(a.gained || 0) + '점, 답: ' + formatAnswerText(q, a) + ')');
      } else {
        const isChoice = q.type === 'choice' || q.type === 'ox';
        row.push((isChoice ? 'X (선택: ' : 'X (답: ') + formatAnswerText(q, a) + ')');
      }
    });
    return row;
  });
  return [header].concat(rows).map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
}
function downloadResultsCSV(room) {
  const csv = '\uFEFF' + buildResultsCSV(room);
  const d = new Date();
  const pad = function (n) { return String(n).padStart(2, '0'); };
  const stamp = '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes());
  downloadFile('quizkiz-results-' + stamp + '.csv', csv, 'text/csv;charset=utf-8');
  toast('결과 CSV를 저장했어요! 엑셀에서 바로 열려요.');
}

/* ───────────────────────── 전역 이벤트 ───────────────────────── */
/* ───────────────────────── v1.2: 발표 도우미 (플로팅 버튼 · 캡슐 추첨) ───────────────────────── */
function ensurePresentHelper() {
  if ($('#present-helper')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'present-helper';
  btn.className = 'present-helper';
  btn.hidden = true;
  btn.setAttribute('aria-label', '발표 도우미 — 짧게 누르면 발표자를 뽑고, 길게 누르면 중복 허용을 바꿔요');
  btn.innerHTML = '<span class="ph-ico" aria-hidden="true">🎤</span><span class="ph-line ph-line1">발표</span><span class="ph-line ph-line2">중복○</span>';
  document.body.appendChild(btn);

  const clearPress = function () { if (PH.pressTimer) { clearTimeout(PH.pressTimer); PH.pressTimer = null; } };
  // v1.8: 탭 씹힘 버그 수정 — 추첨은 일반 click 이벤트로 100% 동작하고,
  //      길게 누르기(꾹 650ms)만 중복○/× 전환에 써요. (preventDefault / pointerup·pointerleave 간섭 제거)
  btn.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    PH.longFired = false;
    clearPress();
    PH.pressTimer = setTimeout(function () {
      PH.pressTimer = null;
      PH.longFired = true;
      toggleAllowRepeat();
    }, 650);
  });
  btn.addEventListener('pointerup', function () { clearPress(); });
  btn.addEventListener('pointercancel', function () { clearPress(); PH.longFired = false; });
  btn.addEventListener('pointerleave', function () { clearPress(); });
  btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  btn.addEventListener('click', function () {
    if (PH.longFired) { PH.longFired = false; return; } // 꾹 누르기로 전환한 직후의 click은 무시
    openPresentDraw();
  });
  btn.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); openPresentDraw(); }
  });
  updatePresentHelperUI();
}

function updatePresentHelperUI() {
  const btn = $('#present-helper');
  if (!btn) return;
  btn.dataset.allowRepeat = PH.allowRepeat ? 'true' : 'false';
  btn.classList.toggle('no-repeat', !PH.allowRepeat);
  const l2 = btn.querySelector('.ph-line2');
  if (l2) l2.textContent = PH.allowRepeat ? '중복○' : '중복×';
  btn.setAttribute('aria-pressed', PH.allowRepeat ? 'false' : 'true');
  btn.setAttribute('aria-label', PH.allowRepeat
    ? '발표 도우미: 중복 허용 중 — 짧게 누르면 발표자 추첨, 길게 누르면 중복 없음으로 바꿔요'
    : '발표 도우미: 중복 없음 — 짧게 누르면 발표자 추첨, 길게 누르면 중복 허용으로 바꿔요');
}

function syncPresentHelper() {
  const btn = $('#present-helper');
  if (!btn) return;
  const show = currentScreen === 'teacher' && !!T.pin && !!T.room;
  btn.hidden = !show;
  btn.classList.toggle('visible', show);
  updatePresentHelperUI();
}

function toggleAllowRepeat() {
  PH.allowRepeat = !PH.allowRepeat;
  if (PH.allowRepeat) PH.picked = new Set();
  updatePresentHelperUI();
  audio.sfx('pop');
  toast(PH.allowRepeat ? '발표 도우미: 중복 허용 (같은 친구가 다시 뽑힐 수 있어요)' : '발표 도우미: 중복 없음 (한 번 발표한 친구는 다시 안 나와요)');
}

function presentOverlayHTML(winner) {
  const caps = ['#ef4444', '#3b82f6', '#f59e0b', '#22c55e', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];
  let capSpans = '';
  caps.forEach(function (c, i) {
    capSpans += '<span class="cm-cap" style="--cap:' + c + ';--i:' + i + '"></span>';
  });
  return '<div class="po-dim" aria-hidden="true"></div>' +
    '<div class="po-stage">' +
    '<div class="capsule-machine" aria-hidden="true">' +
    '<div class="cm-sign">🎤 발표자 추첨</div>' +
    '<div class="cm-dome">' + capSpans + '</div>' +
    '<div class="cm-body"><div class="cm-knob"></div><div class="cm-chute"></div></div>' +
    '<div class="cm-base"></div>' +
    '<div class="capsule-wrap"><span class="cap-half left"></span><span class="cap-half right"></span><span class="cap-star">⭐</span></div>' +
    '</div>' +
    '<div class="present-spotlight">' +
    '<div class="spot-label">🎤 발표자</div>' +
    '<div class="spot-name">' + esc(winner.name) + '</div>' +
    '<div class="spot-hint">화면을 누르면 닫혀요</div>' +
    '</div>' +
    '<div class="po-skip">화면을 누르면 건너뛰어요</div>' +
    '</div>';
}

function showPresentOverlay(winner) {
  dismissPresentOverlay();
  PH.winner = winner;
  const ov = document.createElement('div');
  ov.className = 'present-overlay';
  ov.id = 'present-overlay';
  ov.dataset.phase = 'rolling';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', '발표자 추첨');
  ov.innerHTML = presentOverlayHTML(winner);
  ov.addEventListener('click', function () { dismissPresentOverlay(); });
  document.body.appendChild(ov);
  PH.drawing = true;
  audio.sfx('drawRoll');
  clearTimeout(PH.revealTimer);
  PH.revealTimer = setTimeout(function () {
    const o = $('#present-overlay');
    if (!o || o.dataset.phase !== 'rolling') return;
    o.dataset.phase = 'reveal';
    audio.sfx('chime');
  }, 2400);
}

function dismissPresentOverlay() {
  clearTimeout(PH.revealTimer);
  PH.revealTimer = null;
  const ov = $('#present-overlay');
  if (ov) ov.remove();
  PH.drawing = false;
}

function openPresentDraw() {
  if (PH.drawing) return;
  const room = T.room;
  if (currentScreen !== 'teacher' || !room || !room.meta) return;
  const players = Object.values(room.players || {});
  if (!players.length) { toast('아직 입장한 학생이 없어요!'); return; }
  let pool = players;
  if (!PH.allowRepeat) {
    const remaining = players.filter(function (p) { return !PH.picked.has(p.id); });
    if (!remaining.length) {
      PH.picked = new Set();
      pool = players;
      toast('모두 발표했어요! 추첨함을 다시 채웠습니다.');
    } else {
      pool = remaining;
    }
  }
  const winner = pool[Math.floor(Math.random() * pool.length)];
  if (!PH.allowRepeat) PH.picked.add(winner.id);
  showPresentOverlay(winner);
}