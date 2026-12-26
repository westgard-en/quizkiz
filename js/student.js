/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/student.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 학생 입장 · 아바타 빌더 · 실시간 풀이 · 답안 초안 · 피드백/최종
   · PIN+닉네임 입장 · 2D 캐릭터 아바타 고르기(12종×10색) · 입장 직전 방 확인
   · 학생 문제 화면(설명/풀이/정답 공개/피드백/최종) · 내 순위 칩 · 미니게임 셸(카운트다운)
   · 유형별 답안 초안(draft) & 제출 · 발표형(present) 제외 규칙은 solo-and-choices.js의 buildSoloQuestions
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ═════════════════════════ 학생 ═════════════════════════ */
function enterStudentJoin(prefillPin) {
  stopStudentTimer();
  audio.setBgmAllowed(false);
  showScreen('student');
  S.phase = 'join';
  syncRoomPinBar();
  const saved = readJson(sessionStorage.getItem(STUDENT_SESSION_KEY));
  const pin = (prefillPin != null ? prefillPin : ((saved && saved.pin) || ''));
  const name = (saved && saved.name) || S.lastName || '';
  renderStudentJoin(pin, name);
  if (/^\d{4,6}$/.test(pin)) tryResumeStudent(pin);
}

async function tryResumeStudent(pin) {
  await adapterReady;
  const saved = readJson(sessionStorage.getItem(STUDENT_SESSION_KEY));
  if (!saved || saved.pin !== pin || !saved.playerId) return;
  let room = null;
  try { room = await adapter.get(pin); } catch (e) {}
  if (!room || !room.players || !room.players[saved.playerId]) return;
  if (S.phase !== 'join') return;
  const pinEl = $('#stu-pin'), nameEl = $('#stu-name');
  if (pinEl) pinEl.value = pin;
  if (nameEl) nameEl.value = saved.name || '';
  joinStudent();
}

function renderStudentJoin(pinPrefill, namePrefill) {
  stopStudentTimer();
  S.phase = 'join';
  syncRoomPinBar();
  const root = $('#student-root');
  root.innerHTML =
    '<div class="student-wrap"><div class="card join-card">' +
    '<span class="stage-pill">🙋 학생 참가</span>' +
    '<h2>퀴즈에 참가해요!</h2>' +
    '<p class="muted" style="font-weight:600">앱 설치나 회원가입 없이 <b>방 번호</b>와 <b>닉네임</b>만 입력하면 돼요.</p>' +
    '<form id="stu-join-form" autocomplete="off" novalidate>' +
    '<label class="field"><span>방 번호 (PIN)</span>' +
    '<input class="input pin-input" id="stu-pin" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="4자리 번호" value="' + esc(pinPrefill || '') + '" required></label>' +
    '<label class="field"><span>닉네임 (이름 또는 번호)</span>' +
    '<input class="input" id="stu-name" maxlength="12" placeholder="예: 지우, 12번 민준" value="' + esc(namePrefill || '') + '" required></label>' +
    '<div id="stu-avatar-panel" class="avatar-panel" hidden></div>' +
    '<button class="btn primary xl block" type="submit" id="btn-join">입장하기 →</button>' +
    '</form>' +
    '<div class="join-foot"><button type="button" class="btn ghost sm" data-go="home">← 홈으로</button></div>' +
    '</div></div>';
  const form = $('#stu-join-form');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); joinStudent(); });
  // v1.8: PIN을 입력하면 방의 '아바타 직접 고르기 ON/OFF'를 미리 확인해서 아바타 선택 화면을 보여 줘요
  S.joinRoom = null; S.avatarChooseKnown = false; S.joinAvatarChoose = false;
  if (!S.avatarDraft) S.avatarDraft = loadSavedAvatar() || randomPlayerAvatar();
  const pinInput = $('#stu-pin');
  if (pinInput) pinInput.addEventListener('input', scheduleJoinRoomProbe);
  updateJoinAvatarPanel();
  if (pinPrefill && /^\d{4,6}$/.test(String(pinPrefill))) scheduleJoinRoomProbe();
  if (pinPrefill && namePrefill) { const b = $('#btn-join'); if (b) b.focus(); }
  else if (pinPrefill) { const n = $('#stu-name'); if (n) n.focus(); }
  else { const p = $('#stu-pin'); if (p) p.focus(); }
}

/* ── v1.8: 학생 입장 화면 — 조합형 인형 아바타 고르기 ── */
function loadSavedAvatar() {
  const raw = readJson(localStorage.getItem(AVATAR_STORE_KEY));
  if (!raw) return null;
  const mod = AV();
  return mod ? mod.normalizeAvatar(raw) : null;
}
function saveAvatarLocal(av) {
  try { localStorage.setItem(AVATAR_STORE_KEY, JSON.stringify(av)); } catch (e) {}
}
let joinPinTimer = null;
function scheduleJoinRoomProbe() {
  const pinEl = $('#stu-pin');
  if (!pinEl) return;
  const pin = String(pinEl.value || '').replace(/\D/g, '');
  clearTimeout(joinPinTimer);
  if (!/^\d{4,6}$/.test(pin)) {
    S.joinRoom = null; S.avatarChooseKnown = false; S.joinAvatarChoose = false;
    updateJoinAvatarPanel();
    return;
  }
  joinPinTimer = setTimeout(function () {
    Promise.resolve(adapterReady).then(function () { return adapter.get(pin); }).then(function (room) {
      if (S.phase !== 'join') return;
      const cur = String((($('#stu-pin') || {}).value) || '').replace(/\D/g, '');
      if (cur !== pin) return;
      S.joinRoom = room || null;
      S.avatarChooseKnown = !!(room && room.meta);
      S.joinAvatarChoose = !!(room && room.meta && room.meta.avatarChoose === true);
      updateJoinAvatarPanel();
    }).catch(function () {});
  }, 220);
}
function updateJoinAvatarPanel() {
  const panel = $('#stu-avatar-panel');
  if (!panel) return;
  const show = S.phase === 'join' && S.avatarChooseKnown && S.joinAvatarChoose === true;
  panel.hidden = !show;
  panel.dataset.avatarChoose = show ? 'on' : 'off';
  if (show) renderJoinAvatarPanel();
  else panel.innerHTML = '';
}
/* ── v1.8.1: 학생 입장 화면 — 귀여운 2D 캐릭터 12종 × 배경 링 10색 고르기 ── */
function renderJoinAvatarPanel() {
  const panel = $('#stu-avatar-panel');
  if (!panel) return;
  const mod = AV();
  if (!mod) { panel.hidden = true; return; }
  if (!S.avatarDraft) S.avatarDraft = loadSavedAvatar() || mod.randomAvatar();
  const av = mod.normalizeAvatar(S.avatarDraft);
  S.avatarDraft = av;
  let chars = '';
  for (let i = 0; i < mod.CHARS.length; i++) {
    const c = mod.CHARS[i];
    const tmp = Object.assign({}, av); tmp.f = i;
    const on = Number(av.f) === i;
    chars += '<button type="button" class="av-opt av-char' + (on ? ' on' : '') + '" data-av-part="f" data-av-idx="' + i + '" data-char-id="' + c.id + '" aria-label="' + esc(c.name) + ' 캐릭터" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(c.name) + '">' +
      '<span class="av-opt-av">' + mod.svg(tmp) + '</span>' +
      '<span class="av-opt-name">' + esc(c.name) + '</span></button>';
  }
  let colors = '';
  for (let i = 0; i < mod.COLORS.length; i++) {
    const col = mod.COLORS[i];
    const on = Number(av.c) === i;
    colors += '<button type="button" class="av-color' + (on ? ' on' : '') + '" data-av-part="c" data-av-idx="' + i + '" data-color-id="' + col.id + '" aria-label="배경 링 ' + esc(col.name) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(col.name) + '" style="background:' + col.bg + ';box-shadow:inset 0 0 0 4px ' + col.ring + '"></button>';
  }
  const chName = mod.CHARS[av.f] ? mod.CHARS[av.f].name : '';
  const colName = mod.COLORS[av.c] ? mod.COLORS[av.c].name : '';
  panel.innerHTML = '<div class="av-build-head"><b>🧸 내 캐릭터 아바타 고르기</b>' +
    '<button type="button" class="btn primary sm" id="av-random">🎲 랜덤</button></div>' +
    '<div class="av-build-body">' +
    '<div class="av-preview" id="av-preview">' + mod.html(av, { size: 92 }) + '<span class="av-preview-name" id="av-preview-name">' + esc(chName) + ' · ' + esc(colName) + '</span></div>' +
    '<div class="av-parts">' +
    '<div class="av-section-label">캐릭터 12종</div>' +
    '<div class="av-chars" id="av-chars" role="group" aria-label="캐릭터 고르기">' + chars + '</div>' +
    '<div class="av-section-label">배경 링 10색</div>' +
    '<div class="av-colors" id="av-colors" role="group" aria-label="배경 링 색 고르기">' + colors + '</div>' +
    '<p class="helper">캐릭터 12 × 배경 링 10색 = 120가지! 그냥 입장해도 랜덤으로 정해져요.</p>' +
    '</div>' +
    '</div>';
}
function onAvatarBuilderClick(e) {
  const root = e.target.closest('#stu-avatar-panel');
  if (!root) return false;
  const mod = AV();
  if (!mod) return true;
  if (e.target.closest('#av-random')) {
    S.avatarDraft = mod.randomAvatar();
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  const opt = e.target.closest('[data-av-part]');
  if (opt) {
    const part = opt.dataset.avPart;
    const idx = Number(opt.dataset.avIdx);
    const av = mod.normalizeAvatar(S.avatarDraft || mod.randomAvatar());
    if (part === 'f' || part === 'c') av[part] = idx;
    S.avatarDraft = av;
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  return true;
}

async function joinStudent() {
  await adapterReady;
  const pinEl = $('#stu-pin'), nameEl = $('#stu-name');
  if (!pinEl || !nameEl) return;
  const pin = String(pinEl.value || '').replace(/\D/g, '');
  const name = String(nameEl.value || '').trim().replace(/\s+/g, ' ').slice(0, 12);
  if (!/^\d{4,6}$/.test(pin)) { toast('방 번호(PIN) 4~6자리를 입력해 주세요.'); pinEl.focus(); return; }
  if (!name) { toast('닉네임을 입력해 주세요.'); nameEl.focus(); return; }
  S.lastName = name;

  let room = null;
  try { room = await adapter.get(pin); } catch (e) { toast('연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.'); return; }
  if (!room || !room.meta) { toast('방 번호를 찾을 수 없어요. PIN을 다시 확인해 주세요.'); pinEl.focus(); return; }
  // v1.1: 중간 참여 — 진행 중인 어느 단계(lobby/intro/question/distribution/explanation/podium)든 들어올 수 있어요
  // (방이 닫히면 room 자체가 사라져서 위에서 걸러짐)

  let pid = null;
  const saved = readJson(sessionStorage.getItem(STUDENT_SESSION_KEY));
  const players = room.players || {};
  // v1.8: 아바타 — 교사가 '직접 고르기 ON'이면 학생이 고른 아바타, OFF면 자동 랜덤 배정
  const chooseOn = !!(room.meta && room.meta.avatarChoose === true);
  let avatar = null;
  if (saved && saved.pin === pin && saved.playerId && players[saved.playerId] && players[saved.playerId].avatar) {
    avatar = normalizePlayerAvatar(players[saved.playerId].avatar);
  } else if (chooseOn && S.avatarDraft) {
    avatar = normalizePlayerAvatar(S.avatarDraft);
  } else {
    avatar = randomPlayerAvatar();
  }
  try {
    if (saved && saved.pin === pin && saved.playerId && players[saved.playerId]) {
      pid = saved.playerId;
      const oldName = players[pid].name;
      const oldAvatar = players[pid].avatar;
      const patch = {};
      if (oldName !== name) {
        const clash = Object.values(players).some(function (p) { return p.id !== pid && normName(p.name) === normName(name); });
        if (clash) { toast('같은 닉네임이 이미 있어요. 조금 다르게 지어 주세요.'); nameEl.focus(); return; }
        patch.name = name;
      }
      if (avatar && JSON.stringify(oldAvatar || null) !== JSON.stringify(avatar)) patch.avatar = avatar;
      if (Object.keys(patch).length) await adapter.update(pin, 'players/' + pid, patch);
    } else {
      const clash = Object.values(players).some(function (p) { return normName(p.name) === normName(name); });
      if (clash) { toast('같은 닉네임이 이미 있어요. 뒤에 번호를 붙여 주세요 (예: 지우2).'); nameEl.focus(); return; }
      pid = 'p_' + uid();
      const player = { id: pid, name: name, joinedAt: Date.now(), score: 0, correctCount: 0 };
      if (avatar) player.avatar = avatar;
      await adapter.set(pin, 'players/' + pid, player);
    }
  } catch (e) {
    console.error(e);
    toast('입장하지 못했어요. 다시 시도해 주세요.');
    return;
  }

  S.pin = pin; S.playerId = pid;
  S.name = (players[pid] && players[pid].name) || name;
  S.avatar = avatar;
  if (avatar) { S.avatarDraft = avatar; saveAvatarLocal(avatar); }
  S.room = room; S.viewKey = ''; S.phase = 'in';
  S.answering = false; S.timeUpShown = false; S.lastSfxKey = null;
  S.podiumFxDone = false; S.roomClosedShown = false; S.sawPodium = false;
  S.draft = null; S.draftKey = '';
  sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify({ pin: pin, playerId: pid, name: S.name }));
  audio.setBgmAllowed(false);
  syncRoomPinBar();
  if (S.unsub) { try { S.unsub(); } catch (e) {} }
  S.unsub = adapter.subscribe(pin, onStudentRoom);
}

function leaveStudent(removeFromLobby) {
  stopStudentTimer();
  stopStudentMiniGames();
  if (S.unsub) { try { S.unsub(); } catch (e) {} S.unsub = null; }
  if (removeFromLobby && S.pin && S.playerId) {
    try { adapter.remove(S.pin, 'players/' + S.playerId); } catch (e) {}
  }
  if (S.pin) sessionStorage.removeItem(STUDENT_SESSION_KEY);
  S.phase = 'join';
  S.pin = null; S.playerId = null; S.room = null; S.viewKey = '';
  S.answering = false; S.timeUpShown = false; S.lastSfxKey = null; S.podiumFxDone = false;
  S.draft = null; S.draftKey = '';
  syncRoomPinBar();
}

function stopStudentTimer() {
  if (S.timerId) { clearInterval(S.timerId); S.timerId = null; }
}
function ensureStudentTimer() {
  stopStudentTimer();
  S.timerId = setInterval(studentTick, 100);
}
// v1.8: 문제 타이머 표시 (레이스 출발 3·2·1 대기 중에는 제한 시간을 꽉 채워 보여 줘요)
function updateStudentTimerVisual(room, q, now) {
  const meta = (room && room.meta) || {};
  const limitMs = (q.timeLimit || 30) * 1000;
  const startAt = Number(meta.questionStartedAt) || 0;
  const launchRemain = startAt - now;
  const remain = (Number(meta.questionEndsAt) || 0) - now;
  const shown = launchRemain > 0 ? limitMs : remain;
  updateTimerUI($('#student-root'), shown, limitMs);
  const ov = $('#stu-launch');
  if (ov) {
    if (launchRemain > 0) {
      ov.hidden = false;
      const numEl = ov.querySelector('[data-stu-launch-num]');
      if (numEl) numEl.textContent = String(clamp(Math.ceil(launchRemain / 1000), 1, 3));
      ov.classList.toggle('go', launchRemain < 600);
    } else ov.hidden = true;
  }
  return { remain: remain, launchRemain: launchRemain };
}
function studentTick() {
  const room = S.room;
  if (!room || !room.meta || room.meta.state !== 'question') { stopStudentTimer(); return; }
  const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
  if (!q) { stopStudentTimer(); return; }
  const now = Date.now();
  const tv = updateStudentTimerVisual(room, q, now);
  if (tv.launchRemain > 0) return; // 출발 카운트다운 중에는 시간 종료 처리 안 함
  const remain = tv.remain;
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== S.lastTickSec) { S.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0 && !S.timeUpShown) {
    S.timeUpShown = true;
    const root = $('#student-root');
    if (root) {
      $$('.answer-tile[data-choice]', root).forEach(function (b) { b.disabled = true; });
      const st = $('#stu-status');
      const ans = room.answers && room.answers[room.meta.qIndex] && room.answers[room.meta.qIndex][S.playerId];
      if (st && !ans) st.innerHTML = '<div class="wait-banner danger">⏰ 시간 종료! 선생님이 정답을 공개할 때까지 기다려 주세요.</div>';
    }
  }
}

/* ── v1.1: 학생 내 순위 칩 (reveal 화면 및 실시간 랭킹 ON 시) ── */
function studentRankInfo(room) {
  const ranking = computeRanking(room && room.players);
  const idx = ranking.findIndex(function (r) { return r.id === S.playerId; });
  if (idx < 0) return null;
  const me = (room.players && room.players[S.playerId]) || {};
  return { rank: idx + 1, total: ranking.length, score: Number(me.score) || 0 };
}
function studentRankChipHTML(room, live) {
  const info = studentRankInfo(room);
  if (!info) return '';
  return '<span class="my-rank-chip" id="stu-my-rank"' + (live ? ' data-live="1"' : '') + '>내 순위 <b>' + info.rank + '위</b> · ' + fmtNum(info.score) + '점</span>';
}
function updateStudentRankChip(room) {
  const root = $('#student-root');
  if (!root) return;
  let chip = root.querySelector('#stu-my-rank');
  if (!settings.liveTop5) {
    if (chip && chip.dataset.live === '1') chip.remove();
    return;
  }
  const info = studentRankInfo(room);
  if (!info) { if (chip) chip.remove(); return; }
  const html = '내 순위 <b>' + info.rank + '위</b> · ' + fmtNum(info.score) + '점';
  if (!chip) {
    const top = root.querySelector('.stu-top');
    if (!top) return;
    chip = document.createElement('span');
    chip.className = 'my-rank-chip';
    chip.id = 'stu-my-rank';
    chip.dataset.live = '1';
    const scorePill = top.querySelector('.score-pill');
    if (scorePill) top.insertBefore(chip, scorePill); else top.appendChild(chip);
  }
  chip.innerHTML = html;
}

function onStudentRoom(room) {
  if (S.phase !== 'in') return;
  if (!room) {
    if (!S.roomClosedShown) {
      S.roomClosedShown = true;
      toast('선생님이 방을 닫았어요.');
      leaveStudent(false);
      renderStudentJoin('', S.lastName || '');
    }
    return;
  }
  S.room = room;
  syncRoomPinBar();
  const meta = room.meta || {};
  const st = meta.state;
  const qIndex = meta.qIndex || 0;
  const answers = (room.answers && room.answers[qIndex]) || {};
  const mine = answers[S.playerId] || null;
  const ansState = !mine ? 'n' : (mine.correct === true ? 'c' : (mine.correct === false ? 'w' : 'p'));
  const smode = normalizeTeacherMode(meta.mode);
  const miniKeyNow = meta.miniKey || '';
  const key = st + ':' + qIndex + ':' + (mine ? '1' : '0') + ':' + ansState + ':' + (settings.liveTop5 ? '1' : '0') + ':' + smode
    + (smode === 'team' ? (':' + (Number(meta.teamSeed) || 0)) : '')
    + (smode === 'race' ? (':' + miniKeyNow + ':' + (meta.miniKind || '') + ':' + (Number(meta.miniSeed) || 0) + ':' + (S.miniDoneKey === miniKeyNow && miniKeyNow ? '1' : '0')) : '');
  if (key !== S.viewKey) {
    S.viewKey = key;
    renderStudentView(room, st, qIndex);
  } else {
    patchStudentDynamic(room);
  }
}

function renderStudentView(room, st, qIndex) {
  stopStudentTimer();
  stopStudentMiniGames();
  const root = $('#student-root');
  if (!root) return;
  syncRoomPinBar();
  const meta = room.meta || {};
  const smode = normalizeTeacherMode(meta.mode);
  const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];

  if (st === 'lobby' || !q) {
    root.innerHTML = studentWaitingHTML(room);
    const leaveBtn = $('#stu-leave');
    if (leaveBtn) leaveBtn.addEventListener('click', async function () {
      const ok = await confirmDialog({ title: '방에서 나갈까요?', message: '대기실에서 나가면 선생님 목록에서 사라져요.', okText: '나가기', cancelText: '남기' });
      if (!ok) return;
      leaveStudent(true);
      renderStudentJoin('', S.lastName || '');
    });
    return;
  }

  // v1.8: 🤖 로봇탈출 레이스 미니게임(① 코인 러너 8초 / ② 3레인 레이저 피하기)
  if (st === 'minigame' || (smode === 'race' && st === 'distribution')) {
    renderStudentMinigame(room);
    return;
  }

  // v1.1: 설명 시간(intro) — 문제는 보이지만 답안 버튼은 잠김
  if (st === 'intro') {
    root.innerHTML = studentIntroHTML(room, q, qIndex);
    bindBrokenImages(root);
    S.timeUpShown = false;
    return;
  }

  if (st === 'question') {
    const answers = (room.answers && room.answers[qIndex]) || {};
    const mine = answers[S.playerId] || null;
    if (q.type === 'present') {
      root.innerHTML = studentPresentHTML(room, q, qIndex);
      bindBrokenImages(root);
      S.timeUpShown = false;
      audio.sfx('pop');
      return;
    }
    const draft = getStudentDraft(qIndex, q);
    S.timeUpShown = false;
    S.lastTickSec = null;
    if (smode === 'race') {
      // v1.8: 레이스 학생 화면 — 레이스 스트립 + 출발 3·2·1 오버레이
      root.innerHTML = studentRaceQuestionHTML(room, q, qIndex, mine, draft);
      bindBrokenImages(root);
      drawMatchLines(root);
      const now = Date.now();
      const startAt = Number(meta.questionStartedAt) || 0;
      const ov = $('#stu-launch');
      if (ov) ov.hidden = !(startAt > now);
      updateStudentTimerVisual(room, q, now);
      ensureStudentTimer();
      audio.sfx('pop');
      return;
    }
    root.innerHTML = studentQuestionHTML(room, q, qIndex, mine, draft);
    bindBrokenImages(root);
    drawMatchLines(root);
    const remain = meta.questionEndsAt - Date.now();
    updateTimerUI(root, remain, q.timeLimit * 1000);
    if (remain <= 0) { S.timeUpShown = true; }
    ensureStudentTimer();
    audio.sfx('pop');
    return;
  }

  if (st === 'distribution') {
    root.innerHTML = studentFeedbackHTML(room, q, qIndex, false);
    maybeStudentResultSfx(room, qIndex);
    return;
  }

  if (st === 'explanation') {
    root.innerHTML = studentFeedbackHTML(room, q, qIndex, true);
    bindBrokenImages(root);
    maybeStudentResultSfx(room, qIndex);
    return;
  }

  if (st === 'podium') {
    root.innerHTML = studentFinalHTML(room);
    if (!S.podiumFxDone) {
      S.podiumFxDone = true;
      audio.sfx('podium');
      const ranking = computeRanking(room.players);
      const myIdx = ranking.findIndex(function (r) { return r.id === S.playerId; });
      if (myIdx >= 0 && myIdx < 3) launchConfetti();
    }
    const doneBtn = $('#stu-done');
    if (doneBtn) doneBtn.addEventListener('click', function () {
      leaveStudent(false);
      goHome();
    });
    return;
  }

  root.innerHTML = studentWaitingHTML(room);
}

function maybeStudentResultSfx(room, qIndex) {
  if (S.lastSfxKey === qIndex) return;
  const answers = (room.answers && room.answers[qIndex]) || {};
  const mine = answers[S.playerId];
  if (!mine || mine.correct === undefined || mine.correct === null) return; // 채점 전 (또는 발표형)
  S.lastSfxKey = qIndex;
  audio.sfx(mine.correct ? 'correct' : 'wrong');
}

function studentWaitingHTML(room) {
  const count = Object.keys(room.players || {}).length;
  const quizTitle = (room.quiz && room.quiz.title) || room.meta.quizTitle || '퀴즈';
  const mode = normalizeTeacherMode(room.meta.mode);
  let gameNote = '';
  if (mode === 'team') {
    const st = computeTeamState(room);
    const tid = st.assignment.playerTeam[S.playerId];
    const t = st.teams.find(function (x) { return x.id === tid; });
    gameNote = '<div class="wait-game" id="stu-wait-game">⚡ 팀 파워업 모드' + (t ? (' · 내 팀 ' + teamBadgeHTML(t) + ' ' + esc(t.name)) : '') + '</div>';
  } else if (mode === 'race') {
    gameNote = '<div class="wait-game" id="stu-wait-game">🤖 로봇탈출 레이스 모드 — 정답을 맞히면 코인 러너로 부스터를 모아요!</div>';
  }
  return '<div class="student-wrap"><div class="card waiting-card">' +
    '<div class="wait-emoji" aria-hidden="true">🎉</div>' +
    '<h2>입장 완료!</h2>' +
    '<div class="wait-name">' + esc(S.name) + '</div>' +
    '<p class="muted" style="font-weight:700">' + esc(quizTitle) + ' · 방 번호 <b>' + esc(room.meta.pin || S.pin) + '</b></p>' +
    gameNote +
    '<div class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></div>' +
    '<p class="wait-msg">선생님이 시작하면 문제가 나타나요.<br>잠깐만 기다려 주세요!</p>' +
    '<div class="wait-count">🙋 함께 기다리는 친구 <b data-stu-players>' + count + '</b>명</div>' +
    '<button type="button" class="btn ghost sm" id="stu-leave">나가기</button>' +
    '</div></div>';
}

// v1.1: 학생 화면의 설명 시간(intro) — 문제/이미지는 보이지만 답안 버튼은 잠김
function studentIntroHTML(room, q, qIndex) {
  const me = (room.players && room.players[S.playerId]) || {};
  const isPresent = q.type === 'present';
  const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
  return '<div class="student-stage">' +
    '<div class="stu-top">' +
    '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
    typePillHTML(q) +
    chip +
    '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
    '</div>' +
    studentGameBarHTML(room) +
    '<div class="intro-banner">' + (isPresent ? '💬 발표 · 토의 문제 · 👀 선생님 설명을 들어 보세요!' : '⏸ 설명 시간 · 👀 선생님 설명을 들어 보세요!') + '</div>' +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: true, disabled: true, locked: true, mode: 'student' }) + '</div>' +
    '<div id="stu-status"><div class="wait-banner locked">' + (isPresent
      ? '🔒 선생님이 [계속 → 발표·토의 시작]을 누르면 친구들과 이야기를 나눌 수 있어요!'
      : '🔒 선생님이 [계속 → 풀이 시작]을 누르면 답할 수 있어요!') + '</div></div>' +
    '</div>';
}

function studentAnswerHint(q) {
  if (q.type === 'match') return '👆 왼쪽 → 오른쪽 순서로 눌러 짝을 지어 주세요!';
  if (q.type === 'order') return '👆 순서대로 눌러 1, 2, 3… 번호를 붙여 주세요!';
  if (q.type === 'short') return '👆 정답을 입력하고 [제출하기]를 눌러 주세요!';
  if (q.type === 'blank') return '👆 □ 안에 들어갈 말을 입력하고 [제출하기]를 눌러 주세요!';
  return '👆 정답이라고 생각하는 보기를 눌러 주세요!';
}

function studentAnswerOpts(q, mine, draft) {
  if (mine) {
    return {
      interactive: true, answered: true, mode: 'student',
      selected: mine.choice != null ? Number(mine.choice) : null,
      match: mine.match, order: mine.order, text: mine.text, answerText: mine.text,
    };
  }
  return {
    interactive: true, mode: 'student', selected: null,
    match: draft ? draft.match : null, matchActive: draft ? draft.matchActive : null,
    order: draft ? draft.order : [], text: draft ? draft.text : '',
  };
}

function studentPresentHTML(room, q, qIndex) {
  const me = (room.players && room.players[S.playerId]) || {};
  const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
  return '<div class="student-stage">' +
    '<div class="stu-top">' +
    '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
    typePillHTML(q) +
    chip +
    '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
    '</div>' +
    studentGameBarHTML(room) +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + presentBannerHTML(q, { mode: 'student' }) + '</div>' +
    '<div id="stu-status"><div class="wait-banner talk">💬 정답이나 점수가 없는 문제예요. 선생님이 다음으로 넘기면 이어져요.</div></div>' +
    '</div>';
}

function studentQuestionHTML(room, q, qIndex, mine, draft) {
  const answered = !!mine;
  const me = (room.players && room.players[S.playerId]) || {};
  const total = Object.keys(room.players || {}).length;
  const answeredCount = Object.keys((room.answers && room.answers[qIndex]) || {}).length;
  const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
  const status = answered
    ? '<div class="wait-banner ok">✅ 제출 완료! 친구들을 기다리는 중… <b data-answered-count>' + answeredCount + '</b> / <span data-player-count>' + total + '</span>명</div>'
    : '<div class="wait-banner">' + studentAnswerHint(q) + ' <small>(답한 친구 <b data-answered-count>' + answeredCount + '</b>명)</small></div>';
  return '<div class="student-stage">' +
    '<div class="stu-top">' +
    '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
    typePillHTML(q) +
    chip +
    '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
    '</div>' +
    studentGameBarHTML(room) +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, studentAnswerOpts(q, mine, draft)) + '</div>' +
    '<div id="stu-status">' + status + '</div>' +
    '</div>';
}

/* ── v1.8: 🤖 로봇탈출 레이스 — 학생 문제 화면 (출발 3·2·1 오버레이 포함) ── */
function studentRaceQuestionHTML(room, q, qIndex, mine, draft) {
  const answered = !!mine;
  const me = (room.players && room.players[S.playerId]) || {};
  const total = Object.keys(room.players || {}).length;
  const answeredCount = Object.keys((room.answers && room.answers[qIndex]) || {}).length;
  const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
  const status = answered
    ? '<div class="wait-banner ok">✅ 제출 완료! 정답 보너스 게임을 준비하는 중… <b data-answered-count>' + answeredCount + '</b> / <span data-player-count>' + total + '</span>명</div>'
    : '<div class="wait-banner">' + studentAnswerHint(q) + ' <small>(답한 친구 <b data-answered-count>' + answeredCount + '</b>명)</small></div>';
  const startAt = Number(room.meta.questionStartedAt) || 0;
  const launchPending = startAt - Date.now() > 0;
  return '<div class="student-stage student-race-stage">' +
    '<div class="stu-top">' +
    '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
    typePillHTML(q) + chip +
    '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
    '</div>' +
    studentGameBarHTML(room) +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, studentAnswerOpts(q, mine, draft)) + '</div>' +
    '<div id="stu-status">' + status + '</div>' +
    '<div class="stu-launch" id="stu-launch"' + (launchPending ? '' : ' hidden') + '>' +
    '<div class="stu-launch-alarm">🚨 경보! 🚨</div>' +
    '<div class="stu-launch-title">로봇이 깨어났다! 탈출!</div>' +
    '<div class="stu-launch-num" data-stu-launch-num>3</div>' +
    '<div class="stu-launch-sub">3·2·1 뒤에 바로 답할 수 있어요!</div>' +
    '</div>' +
    '</div>';
}

/* ── v1.8: 학생 미니게임 (① 코인 러너 8초 · ② 3레인 레이저 피하기) ── */
function stopStudentMiniGames() {
  if (S.coinGame) {
    try { cancelAnimationFrame(S.coinGame.raf); } catch (e) {}
    if (S.coinGame.cleanup) { try { S.coinGame.cleanup(); } catch (e) {} }
    S.coinGame.done = true;
    S.coinGame = null;
  }
  if (S.laserGame) { try { cancelAnimationFrame(S.laserGame.raf); } catch (e) {} S.laserGame = null; }
  if (S.miniTimer) { clearInterval(S.miniTimer); S.miniTimer = null; }
}
function miniShellHTML(room, kind, inner) {
  const meta = room.meta || {};
  const remain = Math.max(0, Math.ceil(((Number(meta.miniEndsAt) || 0) - Date.now()) / 1000));
  return '<div class="student-stage student-mini' + (kind === 'laser' ? ' mini-laser' : ' mini-coin-screen') + '" id="student-mini" data-mini-kind="' + kind + '">' +
    '<div class="stu-top"><span class="stage-pill">' + (kind === 'laser' ? '⚡ 3레인 레이저 피하기' : '🪙 코인 러너') + '</span>' +
    '<span class="mini-remain-pill">⏱ <b data-mini-remain>' + remain + '</b>초</span></div>' +
    studentGameBarHTML(room) + inner + '</div>';
}
function startMiniCountdown(room, key) {
  if (S.miniTimer) { clearInterval(S.miniTimer); S.miniTimer = null; }
  const tick = function () {
    const recent = S.room && S.room.meta;
    if (!recent || (recent.state !== 'minigame' && recent.state !== 'distribution') || recent.miniKey !== key) {
      clearInterval(S.miniTimer); S.miniTimer = null; return;
    }
    const remain = Math.max(0, (Number(recent.miniEndsAt) || 0) - Date.now());
    $$('[data-mini-remain]').forEach(function (el) { el.textContent = String(Math.ceil(remain / 1000)); });
    if (remain <= 0) { const note = $('#mini-wait-note'); if (note) note.hidden = false; }
  };
  tick();
  S.miniTimer = setInterval(tick, 200);
}
function renderStudentMinigame(room) {
  const root = $('#student-root');
  if (!root) return;
  stopStudentTimer();
  stopStudentMiniGames();
  const meta = room.meta || {};
  const qIndex = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
  const q = (room.quiz && room.quiz.questions && room.quiz.questions[qIndex]) || {};
  const kind = meta.miniKind === 'laser' ? 'laser' : 'coin';
  const key = String(meta.miniKey || raceV18MiniKey(kind, qIndex));
  const remainMs = Math.max(0, (Number(meta.miniEndsAt) || 0) - Date.now());
  const answers = (room.answers && room.answers[qIndex]) || {};
  const mine = answers[S.playerId] || null;
  if (kind === 'coin') {
    if (mine && (mine.correct === undefined || mine.correct === null)) {
      root.innerHTML = miniShellHTML(room, 'coin', '<div class="mini-wait"><div class="mini-wait-emoji">⏳</div><h2>채점 중…</h2><p>잠깐만 기다려 주세요!</p></div>');
      startMiniCountdown(room, key);
      return;
    }
    if (mine && mine.correct === true) {
      if (S.miniDoneKey === key) { renderCoinRunnerDone(room, key, S.miniLocal && S.miniLocal.key === key ? S.miniLocal : null); return; }
      startCoinRunner(room, meta, q, qIndex, key);
      return;
    }
    renderStudentMiniExplain(room, meta, q, qIndex, key, remainMs);
    return;
  }
  if (S.miniDoneKey === key) { renderLaserDone(room, key, S.miniLocal && S.miniLocal.key === key ? S.miniLocal : null); return; }
  startLaserGame(room, meta, q, qIndex, key);
}
// 오답자: 같은 8초 동안 핵심 해설 카드
function renderStudentMiniExplain(room, meta, q, qIndex, key, remainMs) {
  const root = $('#student-root');
  if (!root) return;
  const sec = Math.max(0, Math.ceil(remainMs / 1000));
  root.innerHTML = miniShellHTML(room, 'coin',
    '<div class="mini-explain" id="mini-explain">' +
    '<div class="mini-explain-head"><span class="mini-badge bad">😅 오답 · 핵심 해설 카드</span>' +
    '<span class="mini-count">다음 문제까지 <b data-mini-remain>' + sec + '</b>초</span></div>' +
    explanationCardHTML(q) +
    '<p class="mini-wait-note" id="mini-wait-note" hidden>✅ 해설 확인 완료! 다음 문제 준비 중…</p>' +
    '</div>');
  bindBrokenImages(root);
  startMiniCountdown(room, key);
}

function studentFeedbackHTML(room, q, qIndex, withExplanation) {
  const answers = (room.answers && room.answers[qIndex]) || {};
  const mine = answers[S.playerId] || null;
  const me = (room.players && room.players[S.playerId]) || {};
  const qs = (room.quiz && room.quiz.questions) || [];
  const scorable = qs.filter(isScorable).length || room.meta.total || 0;

  const chip = studentRankChipHTML(room, false);
  const topRow = (chip ? '<div class="stu-top">' + chip + '</div>' : '') + studentGameBarHTML(room);

  if (q.type === 'present') {
    const hero = '<div class="feedback-hero talk">' +
      '<div class="fb-emoji" aria-hidden="true">💬</div>' +
      '<div class="fb-title">발표 · 토의 시간</div>' +
      '<div class="fb-sub">정답이나 점수가 없는 문제예요</div>' +
      '</div>';
    if (!withExplanation) {
      return '<div class="student-stage">' + topRow + hero + '<div class="wait-banner">선생님이 해설을 보여 줄 준비를 하고 있어요…</div></div>';
    }
    return '<div class="student-stage">' + topRow + hero + explanationCardHTML(q) +
      '<div class="wait-banner">다음 화면은 선생님이 넘겨 주면 바뀌어요.</div></div>';
  }

  let cls = 'none', emoji = '🤔', title = '답하지 않았어요', sub = '';
  let partialBadge = '';
  const partialMatch = q.type === 'match' && !!mine && isPartialRecord(q, mine);
  if (mine && mine.correct === true) {
    cls = 'correct'; emoji = '🎉'; title = '정답이에요!';
    const matchFull = q.type === 'match' ? ((mine.matchTotal != null ? Number(mine.matchTotal) : (q.pairs || []).length) + '/' + (mine.matchTotal != null ? Number(mine.matchTotal) : (q.pairs || []).length) + '쌍 정답 · ') : '';
    sub = matchFull + '+' + fmtNum(mine.gained || 0) + '점 · 총점 ' + fmtNum(me.score || 0) + '점 (' + (me.correctCount || 0) + '/' + scorable + ' 정답)';
  } else if (partialMatch) {
    const st = matchPairStats(q, mine);
    const cp = (mine.matchCorrect != null) ? Number(mine.matchCorrect) : st.correct;
    const tp = (mine.matchTotal != null) ? Number(mine.matchTotal) : st.total;
    cls = 'partial'; emoji = '🔗'; title = cp + '/' + tp + '쌍 정답!';
    sub = '총점 ' + fmtNum(me.score || 0) + '점 (' + (me.correctCount || 0) + '/' + scorable + ' 정답)';
    partialBadge = '<div class="fb-partial-badge" data-partial-badge>' + cp + '/' + tp + '쌍 정답 · +' + fmtNum(mine.gained || 0) + '점 (부분 점수)</div>';
  } else if (mine && mine.correct === false) {
    cls = 'wrong'; emoji = '😅'; title = '아쉬워요!';
    const isChoiceType = q.type === 'choice' || q.type === 'ox';
    sub = (isChoiceType ? '' : '내 답: "' + formatAnswerText(q, mine) + '" · ') + '정답은 "' + correctAnswerLabel(q) + '" · 총점 ' + fmtNum(me.score || 0) + '점';
  } else if (mine) {
    cls = 'wait'; emoji = '⏳'; title = '채점 중…'; sub = '잠깐만 기다려 주세요';
  } else {
    cls = 'timeout'; emoji = '⏰'; title = '답하지 않았어요';
    sub = '정답은 "' + correctAnswerLabel(q) + '"';
  }

  const hero = '<div class="feedback-hero ' + cls + '">' +
    '<div class="fb-emoji" aria-hidden="true">' + emoji + '</div>' +
    '<div class="fb-title">' + esc(title) + '</div>' +
    (partialBadge || ('<div class="fb-sub">' + esc(sub) + '</div>')) +
    (partialBadge ? '<div class="fb-sub">' + esc(sub) + '</div>' : '') +
    '</div>';

  // v1.4: 선잇기형은 짝별 ✓/✗ 결과를 함께 보여 줘요
  const matchReview = (q.type === 'match' && mine && mine.correct !== undefined && mine.correct !== null) ? matchReviewHTML(q, mine) : '';

  if (!withExplanation) {
    return '<div class="student-stage">' + topRow + hero + matchReview + '<div class="wait-banner">선생님이 해설을 보여 줄 준비를 하고 있어요…</div></div>';
  }
  return '<div class="student-stage">' + topRow + hero + matchReview + explanationCardHTML(q) +
    '<div class="wait-banner">다음 화면은 선생님이 넘겨 주면 바뀌어요.</div></div>';
}

function studentFinalHTML(room) {
  const ranking = computeRanking(room.players);
  const myIdx = ranking.findIndex(function (r) { return r.id === S.playerId; });
  const me = (room.players && room.players[S.playerId]) || {};
  const qs = (room.quiz && room.quiz.questions) || [];
  const total = qs.length || room.meta.total || 0;
  const scorable = qs.filter(isScorable).length || total;
  const medals = ['🥇', '🥈', '🥉'];
  const emoji = myIdx === 0 ? '🥇' : myIdx === 1 ? '🥈' : myIdx === 2 ? '🥉' : '🏅';
  const top3 = ranking.slice(0, 3).map(function (r, i) {
    return '<li class="' + (i === 0 ? 'first' : '') + '"><span aria-hidden="true">' + medals[i] + '</span>' +
      '<span class="t3-name">' + esc(r.name) + '</span><span class="t3-score">' + fmtNum(r.score) + '점</span></li>';
  }).join('');
  // v1.5: 게임 모드 개인 최종 화면 (팀 결과 · 레이스 결과)
  const fmode = normalizeTeacherMode(room.meta.mode);
  let gameResult = '';
  if (fmode === 'team') {
    const st = computeTeamState(room);
    const tid = st.assignment.playerTeam[S.playerId];
    const myTeam = st.teams.find(function (t) { return t.id === tid; });
    const tRank = st.ranking.findIndex(function (t) { return t.id === tid; }) + 1;
    gameResult = '<div class="card stu-team-result" id="stu-team-result">' +
      '<div class="card-label">⚡ 팀 파워업 결과</div>' +
      (myTeam ? '<div class="stu-team-line">' + teamBadgeHTML(myTeam) + ' <b>' + esc(myTeam.name) + '</b> · ' + (tRank > 0 ? tRank + '위' : '-') + ' · ' + fmtNum(myTeam.score) + '점</div>' : '') +
      '<div class="stu-team-line">🏆 우승 팀: <b>' + (st.ranking[0] ? esc(st.ranking[0].name) : '-') + '</b>' + (st.mvp ? ' · 👑 MVP: <b>' + esc(st.mvp.name) + '</b> (' + fmtNum(st.mvp.score) + '점)' : '') + '</div>' +
      '</div>';
  } else if (fmode === 'race') {
    const rv = computeRaceV18(room);
    const myIdxR = rv.ranking.findIndex(function (r) { return r.id === S.playerId; });
    const meR = myIdxR >= 0 ? rv.ranking[myIdxR] : null;
    const topR = rv.ranking.slice(0, 3);
    const medalsR = ['🥇', '🥈', '🥉'];
    gameResult = '<div class="card stu-race-result" id="stu-race-result">' +
      '<div class="card-label">🤖 로봇탈출 레이스 결과</div>' +
      '<ol class="stu-race-top">' + (topR.map(function (r, i) {
        return '<li class="' + (i === 0 ? 'first' : '') + '"><span aria-hidden="true">' + medalsR[i] + '</span> ' + esc(r.name) + ' <b>' + r.pos + '%</b>' + (r.finished ? ' 🏁' : '') + '</li>';
      }).join('') || '<li>참가자가 없어요</li>') + '</ol>' +
      (meR ? '<div class="stu-team-line">내 순위 <b>' + (myIdxR + 1) + '위</b> · 위치 <b>' + meR.pos + '%</b>' + (meR.finished ? ' · 🏁 탈출!' : '') + ' · 🪙 ' + meR.coins + '개' + (meR.laserDodged ? ' · ⚡ ' + meR.laserDodged + '회피' : '') + '</div>' : '') +
      '</div>';
  }
  return '<div class="student-stage">' +
    '<div class="final-hero">' +
    '<div class="final-emoji" aria-hidden="true">' + emoji + '</div>' +
    '<div class="final-title">수고했어요, ' + esc(S.name) + '님!</div>' +
    '<div class="final-rank">' + (myIdx >= 0 ? (myIdx + 1) + '위' : '순위 없음') + ' <span>/ ' + ranking.length + '명</span></div>' +
    '<div class="final-score">' + fmtNum(me.score || 0) + '점 · ' + (me.correctCount || 0) + '/' + scorable + ' 정답</div>' +
    '</div>' +
    gameResult +
    '<div class="card top3-card"><h3>🏆 오늘의 1·2·3등</h3><ol class="top3-list">' + (top3 || '<li>참가자가 없어요</li>') + '</ol></div>' +
    '<div class="stage-actions center"><button type="button" class="btn primary" id="stu-done">확인! 홈으로</button></div>' +
    '</div>';
}

function patchStudentDynamic(room) {
  const root = $('#student-root');
  if (!root || !room || !room.meta) return;
  const meta = room.meta;
  updateStudentGameBars(room); // v1.5: 팀 점수판 · 레이스 진행 바 실시간 갱신 (모든 단계)
  if (meta.state === 'lobby') {
    const el = root.querySelector('[data-stu-players]');
    if (el) el.textContent = String(Object.keys(room.players || {}).length);
    return;
  }
  // v1.8: 미니게임 중에는 레이스 스트립만 조용히 갱신 (캔버스/레이저 화면은 유지)
  if (meta.state === 'minigame' || (meta.state === 'distribution' && normalizeTeacherMode(meta.mode) === 'race')) {
    updateStudentGameBars(room);
    return;
  }
  if (meta.state === 'question' || meta.state === 'intro') {
    const total = Object.keys(room.players || {}).length;
    root.querySelectorAll('[data-total-stu]').forEach(function (el) { el.textContent = String(total); });
    if (meta.state === 'question') {
      const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
      root.querySelectorAll('[data-answered-count]').forEach(function (el) { el.textContent = String(answered); });
      root.querySelectorAll('[data-player-count]').forEach(function (el) { el.textContent = String(total); });
      const me = (room.players && room.players[S.playerId]) || {};
      root.querySelectorAll('[data-my-score]').forEach(function (el) { el.textContent = fmtNum(me.score || 0); });
      updateStudentRankChip(room);
    }
  }
}

/* ── v1.2: 유형별 답안 초안(draft) · 상호작용 ── */
function freshDraft() { return { match: null, matchActive: null, order: [], text: '' }; }

function getStudentDraft(qIndex, q) {
  if (!S.draft || S.draftKey !== String(qIndex)) {
    S.draft = freshDraft();
    S.draftKey = String(qIndex);
  }
  if (q && q.type === 'match') {
    const n = (q.pairs || []).length;
    if (!Array.isArray(S.draft.match) || S.draft.match.length !== n) {
      const arr = new Array(n).fill(null);
      S.draft.match = arr;
      S.draft.matchActive = null;
    }
  }
  return S.draft;
}

function refreshStudentAnswerArea() {
  const root = $('#student-root');
  if (!root) return;
  const room = S.room;
  if (!room || !room.meta || room.meta.state !== 'question') return;
  const qIndex = room.meta.qIndex;
  const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];
  if (!q || q.type === 'present' || q.type === 'choice' || q.type === 'ox') return;
  const area = root.querySelector('#answer-area');
  if (!area) return;
  const answers = (room.answers && room.answers[qIndex]) || {};
  const mine = answers[S.playerId] || null;
  const draft = getStudentDraft(qIndex, q);
  area.innerHTML = answerAreaHTML(q, studentAnswerOpts(q, mine, draft));
  drawMatchLines(root);
}

function applyMatchPick(d, q, leftIdx, rightIdx) {
  const n = (q.pairs || []).length;
  if (!Array.isArray(d.match) || d.match.length !== n) d.match = new Array(n).fill(null);
  if (leftIdx != null) {
    if (d.match[leftIdx] != null) { d.match[leftIdx] = null; d.matchActive = null; }
    else d.matchActive = (d.matchActive === leftIdx) ? null : leftIdx;
    return;
  }
  if (rightIdx != null) {
    const owner = d.match.indexOf(rightIdx);
    if (owner >= 0) { d.match[owner] = null; d.matchActive = null; return; }
    if (d.matchActive == null) { toast('먼저 왼쪽 항목을 눌러 주세요.'); return; }
    d.match[d.matchActive] = rightIdx;
    d.matchActive = null;
  }
}

function buildAnswerPayload(q, d, root) {
  if (q.type === 'match') {
    if (!Array.isArray(d.match) || !d.match.length || d.match.some(function (v) { return v == null; })) return null;
    return { match: d.match.slice() };
  }
  if (q.type === 'order') {
    if (!Array.isArray(d.order) || !q.items || !q.items.length || d.order.length !== q.items.length) return null;
    return { order: d.order.slice() };
  }
  if (q.type === 'short' || q.type === 'blank') {
    const inp = root ? root.querySelector('#answer-text-input') : null;
    const text = String(inp ? inp.value : (d.text || '')).trim();
    if (!text) { toast('답을 입력해 주세요.'); return null; }
    d.text = text;
    return { text: text };
  }
  return null;
}

function handleAnswerSubmit(scope) {
  if (scope === 'student') {
    const room = S.room;
    if (!room || !room.meta || room.meta.state !== 'question') return;
    const qIndex = room.meta.qIndex;
    const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];
    if (!q) return;
    const answers = (room.answers && room.answers[qIndex]) || {};
    if (answers[S.playerId]) return;
    if (Date.now() < (Number(room.meta.questionStartedAt) || 0)) { toast('곧 시작! 3·2·1 뒤에 답할 수 있어요.'); return; }
    if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return; }
    if (S.answering) return;
    const d = getStudentDraft(qIndex, q);
    const payload = buildAnswerPayload(q, d, $('#student-root'));
    if (!payload) return;
    submitStudentAnswer(payload);
    return;
  }
  if (scope === 'solo') {
    if (SO.phase !== 'question') return;
    const q = SO.questions[SO.idx];
    if (!q) return;
    if (SO.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return; }
    const d = soloDraftFor(q);
    const payload = buildAnswerPayload(q, d, $('#solo-root'));
    if (!payload) return;
    submitSoloPayload(payload);
  }
}

function handleAnswerAreaClick(e) {
  const studentRoot = e.target.closest('#student-root');
  const soloRoot = e.target.closest('#solo-root');
  if (!studentRoot && !soloRoot) return false;
  const leftEl = e.target.closest('.match-item.left-item');
  const rightEl = e.target.closest('.match-item.right-item');
  const orderEl = e.target.closest('.order-item');
  const submitEl = e.target.closest('[data-submit-answer]');

  if (leftEl || rightEl) {
    const item = leftEl || rightEl;
    if (item.disabled || item.getAttribute('disabled') !== null) return true;
    if (studentRoot) {
      const room = S.room;
      if (!room || !room.meta || room.meta.state !== 'question') return true;
      const qIndex = room.meta.qIndex;
      const q = room.quiz.questions[qIndex];
      if (!q || q.type !== 'match') return true;
      const answers = (room.answers && room.answers[qIndex]) || {};
      if (answers[S.playerId]) return true;
      if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
      const d = getStudentDraft(qIndex, q);
      applyMatchPick(d, q, leftEl ? Number(leftEl.dataset.leftIndex) : null, rightEl ? Number(rightEl.dataset.rightIndex) : null);
      refreshStudentAnswerArea();
    } else {
      if (SO.phase !== 'question') return true;
      const q = SO.questions[SO.idx];
      if (!q || q.type !== 'match') return true;
      if (SO.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
      const d = soloDraftFor(q);
      applyMatchPick(d, q, leftEl ? Number(leftEl.dataset.leftIndex) : null, rightEl ? Number(rightEl.dataset.rightIndex) : null);
      refreshSoloAnswerArea();
    }
    return true;
  }

  if (orderEl) {
    if (orderEl.disabled || orderEl.getAttribute('disabled') !== null) return true;
    const idx = Number(orderEl.dataset.itemIndex);
    if (studentRoot) {
      const room = S.room;
      if (!room || !room.meta || room.meta.state !== 'question') return true;
      const qIndex = room.meta.qIndex;
      const q = room.quiz.questions[qIndex];
      if (!q || q.type !== 'order') return true;
      const answers = (room.answers && room.answers[qIndex]) || {};
      if (answers[S.playerId]) return true;
      if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
      const d = getStudentDraft(qIndex, q);
      d.order = toggleSequence(d.order, idx);
      refreshStudentAnswerArea();
    } else {
      if (SO.phase !== 'question') return true;
      const q = SO.questions[SO.idx];
      if (!q || q.type !== 'order') return true;
      if (SO.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
      const d = soloDraftFor(q);
      d.order = toggleSequence(d.order, idx);
      refreshSoloAnswerArea();
    }
    return true;
  }

  if (submitEl) {
    if (submitEl.disabled) return true;
    handleAnswerSubmit(studentRoot ? 'student' : 'solo');
    return true;
  }
  return false;
}

async function submitStudentAnswer(payload) {
  const room = S.room;
  if (!room || !room.meta || room.meta.state !== 'question') return;
  const qIndex = room.meta.qIndex;
  const answers = (room.answers && room.answers[qIndex]) || {};
  if (answers[S.playerId]) return;
  if (Date.now() < (Number(room.meta.questionStartedAt) || 0)) { toast('곧 시작! 3·2·1 뒤에 답할 수 있어요.'); return; }
  if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return; }
  if (S.answering) return;
  S.answering = true;

  const root = $('#student-root');
  if (root) {
    if (payload && payload.choice != null) {
      $$('.answer-tile[data-choice]', root).forEach(function (b) {
        b.disabled = true;
        b.classList.toggle('selected', Number(b.dataset.choice) === Number(payload.choice));
      });
    } else {
      $$('#answer-area button, #answer-area input', root).forEach(function (el) { el.disabled = true; });
    }
    const st = $('#stu-status');
    if (st) st.innerHTML = '<div class="wait-banner ok">✅ 제출 완료! 친구들을 기다리는 중…</div>';
  }
  try {
    const data = Object.assign({}, payload, { at: Date.now(), name: S.name });
    // v1.5: 팀 파워업 — 내 팀 ID(teamId)를 같은 답안 객체에 함께 저장 (학생당 문제당 1 write)
    if (normalizeTeacherMode(room.meta.mode) === 'team') {
      const teamMap = computeTeamAssignment(room.players || {}, room.meta.teamSeed).playerTeam;
      if (teamMap[S.playerId]) data.teamId = teamMap[S.playerId];
    }
    await adapter.set(S.pin, 'answers/' + qIndex + '/' + S.playerId, data);
    audio.sfx('pop');
  } catch (e) {
    console.error(e);
    toast('답을 보내지 못했어요. 다시 눌러 주세요.');
    S.viewKey = '';
    if (S.room) renderStudentView(S.room, S.room.meta.state, S.room.meta.qIndex);
  }
  S.answering = false;
}