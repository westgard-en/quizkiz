/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/student.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 학생 입장 · 아바타 빌더 · 실시간 풀이 · 답안 초안 · 피드백/최종
   · PIN+닉네임 입장 · 4배 오일파스텔 아바타(80/80/80, 남·여·동물 3칩 + 꾸미기) · 입장 직전 방 확인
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
  audio.setSilent(true); // v1.8.4: 학생 기기에서는 BGM·효과음 없이 깔끔하게 (교사 칠판 스피커만)
  audio.setBgmAllowed(false);
  showScreen('student');
  S.phase = 'join';
  syncEntryChrome();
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
  syncEntryChrome();
  syncRoomPinBar();
  const root = $('#student-root');
  root.innerHTML =
    '<div class="student-wrap"><div class="card join-card">' +
    // v1.9 입구 B: 학생 참가 화면 구석의 작은 「교사 로그인」 버튼 (다른 교사 메뉴는 노출하지 않음)
    '<div class="join-card-top">' +
    '<span class="stage-pill">🙋 학생 참가</span>' +
    '<button type="button" class="btn ghost tiny join-teacher-login" id="btn-entry-teacher-login" aria-label="교사 로그인">🔒 교사 로그인</button>' +
    '</div>' +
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
  // v2.4.0: 입장 화면에는 항상 「👦 남자 · 👧 여자 · 🐾 동물」 3칩(그룹 안 랜덤)을 보여 주고,
  // 교사가 '아바타 직접 고르기 ON' 일 때만 캐릭터·악세서리·코스튬 꾸미기까지 펼쳐요.
  const show = S.phase === 'join';
  panel.hidden = !show;
  panel.dataset.avatarChoose = S.joinAvatarChoose === true ? 'on' : 'off';
  if (show) renderJoinAvatarPanel();
  else panel.innerHTML = '';
}
/* ── v2.4.0: 학생 입장 화면 — 3칩 그룹 + 랜덤 + 꾸미기(캐릭터 80 · 악세서리 80 · 코스튬 80) ── */
let joinAccCat = 'all';
function joinAvatarGroupOf(mod, av) {
  if (!mod || !mod.isV2(av)) return '';
  return mod.groupOfChar(mod.v2Parts(av).char);
}
function renderJoinAvatarPanel() {
  const panel = $('#stu-avatar-panel');
  if (!panel) return;
  const mod = AV();
  if (!mod) { panel.hidden = true; return; }
  if (!S.avatarDraft) S.avatarDraft = loadSavedAvatar() || mod.randomAvatar();
  let av = mod.normalizeAvatar(S.avatarDraft);
  if (!mod.isV2(av)) av = mod.randomAvatar(); // 옛 v1 저장값은 새 80종 아바타로 새로 시작
  S.avatarDraft = av;
  const p = mod.v2Parts(av);
  const group = mod.groupOfChar(p.char);
  const decorate = S.joinAvatarChoose === true;

  let groups = '';
  for (let i = 0; i < mod.groups.length; i++) {
    const g = mod.groups[i];
    const on = group === g.id;
    groups += '<button type="button" class="av-group-chip' + (on ? ' on' : '') + '" data-av-group="' + esc(g.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(g.name) + ' 무리에서 랜덤 뽑기">' +
      '<span class="av-group-ico" aria-hidden="true">' + esc(g.icon) + '</span><span class="av-group-txt"><b>' + esc(g.name) + '</b><small>' + g.chars.length + '종</small></span></button>';
  }

  let decorateHtml = '';
  if (decorate) {
    let chars = '';
    const list = mod.charsOfGroup(group);
    for (let i = 0; i < list.length; i++) {
      const cid = list[i];
      const c = mod.manifest.char[cid];
      if (!c) continue;
      const on = cid === p.char;
      chars += '<button type="button" class="av-pick av-pick-char' + (on ? ' on' : '') + '" data-av-char="' + esc(cid) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '">' +
        '<span class="av-pick-av">' + mod.html(mod.v2Build(cid, '', ''), { size: 46 }) + '</span></button>';
    }

    let cats = '<button type="button" class="av-cat' + (joinAccCat === 'all' ? ' on' : '') + '" data-av-acccat="all">전체</button>';
    for (let i = 0; i < mod.categories.length; i++) {
      const k = mod.categories[i];
      cats += '<button type="button" class="av-cat' + (joinAccCat === k.id ? ' on' : '') + '" data-av-acccat="' + esc(k.id) + '">' + esc(k.name) + '</button>';
    }
    let accs = '<button type="button" class="av-pick av-pick-none' + (!p.acc ? ' on' : '') + '" data-av-acc="none" aria-pressed="' + (!p.acc ? 'true' : 'false') + '" title="악세서리 없음"><span class="av-pick-none-ico" aria-hidden="true">🚫</span><span class="av-pick-name">없음</span></button>';
    for (let i = 0; i < mod.allAccs.length; i++) {
      const aid = mod.allAccs[i];
      const a = mod.manifest.acc[aid];
      if (!a) continue;
      if (joinAccCat !== 'all' && a.category !== joinAccCat) continue;
      const on = p.acc === aid;
      accs += '<button type="button" class="av-pick' + (on ? ' on' : '') + '" data-av-acc="' + esc(aid) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(a.name) + '">' +
        '<img class="av-pick-img" src="' + esc(mod.assetUrl('acc', aid)) + '" alt="" loading="lazy" draggable="false"><span class="av-pick-name">' + esc(a.name) + '</span></button>';
    }

    let cos = '<button type="button" class="av-pick av-pick-none' + (!p.cos ? ' on' : '') + '" data-av-cos="none" aria-pressed="' + (!p.cos ? 'true' : 'false') + '" title="기본 옷 착용"><span class="av-pick-none-ico" aria-hidden="true">👕</span><span class="av-pick-name">없음</span></button>';
    for (let i = 0; i < mod.allCostumes.length; i++) {
      const cid2 = mod.allCostumes[i];
      const c2 = mod.manifest.costume[cid2];
      if (!c2) continue;
      const on = p.cos === cid2;
      cos += '<button type="button" class="av-pick' + (on ? ' on' : '') + '" data-av-cos="' + esc(cid2) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(c2.name) + '">' +
        '<img class="av-pick-img" src="' + esc(mod.assetUrl('costume', cid2)) + '" alt="" loading="lazy" draggable="false"><span class="av-pick-name">' + esc(c2.name) + '</span></button>';
    }

    decorateHtml = '<div class="av-decor">' +
      '<div class="av-section-label">캐릭터 ' + list.length + '종 <small>(' + ((group === 'boy' ? '남자' : group === 'girl' ? '여자' : '동물')) + ')</small></div>' +
      '<div class="av-grid av-grid-char" id="av-chars" role="group" aria-label="캐릭터 고르기">' + chars + '</div>' +
      '<div class="av-section-label">악세서리 80종</div>' +
      '<div class="av-cats" id="av-acccats" role="group" aria-label="악세서리 분류">' + cats + '</div>' +
      '<div class="av-grid av-grid-item" id="av-accs" role="group" aria-label="악세서리 고르기">' + accs + '</div>' +
      '<div class="av-section-label">코스튬 80종 <small>(기본 옷 위에 덧입혀요)</small></div>' +
      '<div class="av-grid av-grid-item" id="av-coss" role="group" aria-label="코스튬 고르기">' + cos + '</div>' +
      '</div>';
  }

  const tf = decorate
    ? '<p class="helper">캐릭터 80 × 악세서리 81 × 코스튬 81 = <b>524,880</b>가지 조합! 기본은 <b>기본 옷 착용</b>이에요. 안 고르고 그냥 입장해도 고른 그룹 안에서 랜덤으로 정해져요.</p>'
    : '<p class="helper">칩을 누르면 그 무리(남자·여자·동물) 안에서 랜덤으로 뽑아요. 그냥 입장해도 랜덤으로 정해져요.</p>';
  panel.innerHTML = '<div class="av-build-head"><b>🧸 내 아바타</b>' +
    '<button type="button" class="btn primary sm" id="av-random">🎲 다시 뽑기</button></div>' +
    '<div class="av-build-body">' +
    '<div class="av-preview" id="av-preview">' + mod.html(av, { size: 84 }) + '<span class="av-preview-name" id="av-preview-name">' + esc(mod.displayName(av)) + '</span></div>' +
    '<div class="av-parts">' +
    '<div class="av-group-chips" id="av-groups" role="group" aria-label="아바타 그룹 고르기">' + groups + '</div>' +
    tf +
    '</div>' +
    '</div>' + decorateHtml;
}
function onAvatarBuilderClick(e) {
  const root = e.target.closest('#stu-avatar-panel');
  if (!root) return false;
  const mod = AV();
  if (!mod) return true;
  const cur = mod.normalizeAvatar(S.avatarDraft || mod.randomAvatar());
  const p = mod.isV2(cur) ? mod.v2Parts(cur) : { char: mod.randomCharId(), cos: '', acc: '' };
  const group = mod.groupOfChar(p.char);
  if (e.target.closest('#av-random')) {
    S.avatarDraft = (S.joinAvatarChoose === true) ? mod.randomFullAvatar(null, group) : mod.randomAvatar(null, group);
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  const gBtn = e.target.closest('[data-av-group]');
  if (gBtn) {
    const g = gBtn.dataset.avGroup;
    S.avatarDraft = mod.v2Build(mod.randomCharId(g), p.cos, p.acc);
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  const cBtn = e.target.closest('[data-av-char]');
  if (cBtn) {
    S.avatarDraft = mod.v2Build(cBtn.dataset.avChar, p.cos, p.acc);
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  const aBtn = e.target.closest('[data-av-acc]');
  if (aBtn) {
    const v = aBtn.dataset.avAcc;
    S.avatarDraft = mod.v2Build(p.char, p.cos, v === 'none' ? '' : v);
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  const bBtn = e.target.closest('[data-av-cos]');
  if (bBtn) {
    const v = bBtn.dataset.avCos;
    S.avatarDraft = mod.v2Build(p.char, v === 'none' ? '' : v, p.acc);
    renderJoinAvatarPanel();
    audio.sfx('pop');
    return true;
  }
  const catBtn = e.target.closest('[data-av-acccat]');
  if (catBtn) {
    joinAccCat = catBtn.dataset.avAcccat || 'all';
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
  // v1.8 / v2.4.1: 아바타 — 교사가 '직접 고르기 ON'이면 학생이 입장 화면에서 꾸민 그대로 저장(cos·acc 포함)
  //   · 같은 방을 다시 들어와도 꾸민 값이 있으면 바로 반영해요(예전엔 저장된 옛 아바타만 보여서 꾸미기가 무시됬어요)
  //   · 교사가 자동 랜덤(OFF)이면 고른 그룹 안에서 기본 옷 차림으로 랜덤 배정
  const chooseOn = !!(room.meta && room.meta.avatarChoose === true);
  const avMod = AV();
  let avatar = null;
  if (chooseOn && S.avatarDraft) {
    avatar = normalizePlayerAvatar(S.avatarDraft);
  } else if (saved && saved.pin === pin && saved.playerId && players[saved.playerId] && players[saved.playerId].avatar) {
    avatar = normalizePlayerAvatar(players[saved.playerId].avatar);
  } else {
    const grp = avMod ? joinAvatarGroupOf(avMod, avMod.normalizeAvatar(S.avatarDraft || avMod.randomAvatar())) : '';
    avatar = (avMod && avMod.randomAvatar) ? avMod.randomAvatar(null, grp) : randomPlayerAvatar();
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
      const same = Object.values(players).find(function (p) { return normName(p.name) === normName(name); });
      const resume = !!same && !!room.meta && room.meta.state !== 'lobby' && window.confirm('튕겼다가 다시 들어온 ' + same.name + ' 본인이 맞나요?\n확인을 누르면 점수와 위치를 이어받아요.');
      if (same && !resume) { toast('같은 닉네임이 이미 있어요. 뒤에 번호를 붙여 주세요 (예: 지우2).'); nameEl.focus(); return; }
      if (resume) {
        pid = same.id;
        if (same.avatar && !(chooseOn && S.avatarDraft)) avatar = normalizePlayerAvatar(same.avatar);
        else if (chooseOn && S.avatarDraft && avatar && JSON.stringify(same.avatar || null) !== JSON.stringify(avatar)) {
          try { await adapter.update(pin, 'players/' + pid, { avatar: avatar }); } catch (e) { console.warn(e); }
        }
      } else {
      pid = 'p_' + uid();
      const player = { id: pid, name: name, joinedAt: Date.now(), score: 0, correctCount: 0 };
      if (avatar) player.avatar = avatar;
      if (room.meta && room.meta.state !== 'lobby' && room.meta.roundStartedAt) {
        const others = computeChaseV19(room).map(function (x) { return x.pos; });
        player.joinBase = Number(room.meta.roundBaseQ) || 0;
        player.joinPos = Math.max(chaseRobotPos(room, Date.now()) + 10, others.length ? Math.min.apply(null, others) : 0);
      }
      await adapter.set(pin, 'players/' + pid, player);
      }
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
  audio.setSilent(true);
  audio.setBgmAllowed(false);
  syncEntryChrome();
  syncRoomPinBar();
  if (S.unsub) { try { S.unsub(); } catch (e) {} }
  S.unsub = adapter.subscribe(pin, onStudentRoom);
}

function leaveStudent(removeFromLobby) {
  stopStudentTimer();
  stopStudentMiniGames();
  stopStudentPracticeTimer();
  if (typeof stopStudentRaceFree === 'function') stopStudentRaceFree();
  S.practice = null;
  if (S.unsub) { try { S.unsub(); } catch (e) {} S.unsub = null; }
  if (removeFromLobby && S.pin && S.playerId) {
    try { adapter.remove(S.pin, 'players/' + S.playerId); } catch (e) {}
  }
  if (S.pin) sessionStorage.removeItem(STUDENT_SESSION_KEY);
  S.phase = 'join';
  S.pin = null; S.playerId = null; S.room = null; S.viewKey = '';
  S.answering = false; S.timeUpShown = false; S.lastSfxKey = null; S.podiumFxDone = false;
  S.draft = null; S.draftKey = '';
  syncEntryChrome();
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
  const q = quizQuestionAt(room, room.meta.qIndex);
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
  if (room && room.meta && room.meta.kickedId && room.meta.kickedId === S.playerId) {
    toast('선생님이 내보냈어요. 다시 들어오면 0점부터 시작해요.');
    leaveStudent(false);
    renderStudentJoin(room.meta.pin || '', '');
    return;
  }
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
  // v1.8.4: 🔁 반복 모드 방(mode: 'solo') — 학생마다 자기 속도로 풀고 바로 정답·해설을 보는 전용 흐름
  if (room.meta && room.meta.state === 'practice') { handleStudentPracticeRoom(room); return; }
  // v2.3.0: 🤖 로봇 추격 모드 — 개인 자유 속도(전원 대기 없음) + 개인 미니게임 + 적응형 난이도
  if (typeof isRaceFreeRoom === 'function' && isRaceFreeRoom(room)) { handleStudentRaceFree(room); return; }
  if (S.raceFree) { if (typeof stopStudentRaceFree === 'function') stopStudentRaceFree(); S.raceFree = null; }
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
  stopStudentPracticeTimer();
  if (st !== 'practice') S.practice = null;
  const root = $('#student-root');
  if (!root) return;
  syncRoomPinBar();
  const meta = room.meta || {};
  if (st === 'practice') { handleStudentPracticeRoom(room); return; }
  const smode = normalizeTeacherMode(meta.mode);
  const q = quizQuestionAt(room, qIndex);

  if (st === 'lobby' || !q) {
    // v1.8.4: 학생 대기실에는 나가기 버튼 없음 — 학생은 입장 → 풀기 → 결과 보기만 (상단 로고도 잠금)
    root.innerHTML = studentWaitingHTML(room);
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
    // v1.8.4: 최종 결과 화면에는 홈으로 버튼 없음 — 안내 문구만 보여 줘요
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
    gameNote = '<div class="wait-game" id="stu-wait-game">🤖 로봇 추격 모드 — 문제를 풀고 미니게임으로 로봇을 따돌려요!</div>';
  } else if (mode === 'speed') {
    gameNote = '<div class="wait-game" id="stu-wait-game">🏴‍☠️ 스피드 레이스 모드 — 정답을 맞히면 보물섬 트랙을 앞으로!</div>';
  } else if (mode === 'solo') {
    gameNote = '<div class="wait-game" id="stu-wait-game">🔁 반복 모드 — 선생님이 시작하면 각자 자기 속도로 풀고 바로 정답·해설을 확인해요!</div>';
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
    studentGameBarHTML(room) + studentSpeedBarHTML(room) +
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
    studentGameBarHTML(room) + studentSpeedBarHTML(room) +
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
    studentGameBarHTML(room) + studentSpeedBarHTML(room) +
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
  // v1.9: 로봇 추격 모드 — 현재 라운드(R x/y) · 이번 라운드 몇 번째 문제(Q n) · 라운드 결과 배너
  const rm = room.meta || {};
  const round = Math.max(1, Number(rm.round) || 1);
  const roundCount = Math.max(1, Number(rm.roundCount) || 1);
  const qInRound = (typeof chaseQInRound === 'function') ? chaseQInRound(rm, qIndex) : (qIndex + 1);
  const flashAt = Number(rm.roundFlashAt) || 0;
  const flashOn = flashAt && (Date.now() - flashAt) < 2600;
  const flashRound = Number(rm.roundFlashRound) || round;
  const flashHtml = flashOn
    ? '<div class="stu-round-flash ' + (rm.roundFlashOk ? 'ok' : 'fail') + '" id="stu-round-flash" role="status">' +
      (rm.roundFlashOk ? ('🏁 R' + flashRound + ' 성공!' ) : ('🤖 로봇에게 잡혔다! 모두 R' + flashRound + ' 다시 도전!')) + '</div>'
    : '';
  return '<div class="student-stage student-race-stage">' +
    flashHtml +
    '<div class="stu-top">' +
    '<span class="stage-pill">R' + round + '/' + roundCount + ' · Q <b>' + qInRound + '</b></span>' +
    typePillHTML(q) + chip +
    '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
    '</div>' +
    studentGameBarHTML(room) + studentSpeedBarHTML(room) +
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
  if (S.spikeGame) {
    try { cancelAnimationFrame(S.spikeGame.raf); } catch (e) {}
    if (S.spikeGame.cleanup) { try { S.spikeGame.cleanup(); } catch (e) {} }
    S.spikeGame.done = true;
    S.spikeGame = null;
  }
  if (S.laserGame) {
    try { cancelAnimationFrame(S.laserGame.raf); } catch (e) {}
    if (S.laserGame.cleanup) { try { S.laserGame.cleanup(); } catch (e) {} }
    S.laserGame = null;
  }
  if (S.miniTimer) { clearInterval(S.miniTimer); S.miniTimer = null; }
}
function miniShellHTML(room, kind, inner) {
  const meta = room.meta || {};
  const remain = Math.max(0, Math.ceil(((Number(meta.miniEndsAt) || 0) - Date.now()) / 1000));
  const isLaser = kind === 'laser';
  const label = isLaser
    ? '💩 똥피하기'
    : ((typeof spikeMiniLabel === 'function' && spikeMiniLabel(meta)) || '🌵 가시를 피해서');
  return '<div class="student-stage student-mini' + (isLaser ? ' mini-laser' : ' mini-coin-screen') + '" id="student-mini" data-mini-kind="' + kind + '">' +
    '<div class="stu-top"><span class="stage-pill">' + label + '</span>' +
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
  const q = quizQuestionAt(room, qIndex) || {};
  const kind = meta.miniKind === 'laser' ? 'laser' : 'coin';
  const key = String(meta.miniKey || raceV18MiniKey(kind, qIndex));
  // v1.9: 로봇 추격 모드 — 완료한 라운드의 미니게임 결과 화면 유지
  if (S.miniDoneKey === key) {
    if (kind === 'laser') renderLaserDone(room, key, S.miniLocal && S.miniLocal.key === key ? S.miniLocal : null);
    else renderSpikeDone(room, key, S.miniLocal && S.miniLocal.key === key ? S.miniLocal : null);
    return;
  }
  if (kind === 'laser') { startPoopGame(room, meta, q, qIndex, key); return; }
  // v1.9: 「가시를 피해서」 4가지 모드 중 하나가 랜덤 등장 · 모든 학생이 바로 플레이 (별도 튜토리얼 없음)
  startSpikeGame(room, meta, q, qIndex, key);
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
  const topRow = (chip ? '<div class="stu-top">' + chip + '</div>' : '') + studentGameBarHTML(room) + studentSpeedBarHTML(room);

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
    const ct = (typeof computeChaseTotals === 'function') ? computeChaseTotals(room) : [];
    const myIdxR = ct.findIndex(function (r) { return r.id === S.playerId; });
    const meR = myIdxR >= 0 ? ct[myIdxR] : null;
    const topR = ct.slice(0, 3);
    const medalsR = ['🥇', '🥈', '🥉'];
    gameResult = '<div class="card stu-race-result" id="stu-race-result">' +
      '<div class="card-label">🤖 로봇 추격 모드 결과</div>' +
      '<ol class="stu-race-top">' + (topR.map(function (r, i) {
        return '<li class="' + (i === 0 ? 'first' : '') + '"><span aria-hidden="true">' + medalsR[i] + '</span> ' + esc(r.name) + ' <b>' + r.pos + '%</b>' + (r.finished ? ' 🏁' : '') + '</li>';
      }).join('') || '<li>참가자가 없어요</li>') + '</ol>' +
      (meR ? '<div class="stu-team-line">내 거리 <b>' + meR.pos + '%</b> · 점수 <b>' + fmtNum(meR.score || 0) + '점</b> · 정답 <b>' + meR.correct + '</b>개 · 🪙 ' + meR.coins + '개' + (meR.laserDodged ? ' · ⚡ ' + meR.laserDodged + '회피' : '') + '</div>' : '') +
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
    '<div class="final-done-note" id="stu-final-note" role="status">수업이 끝났어요! 화면을 닫거나 선생님의 안내를 기다려 주세요</div>' +
    '</div>';
}

function patchStudentDynamic(room) {
  const root = $('#student-root');
  if (!root || !room || !room.meta) return;
  const meta = room.meta;
  updateStudentGameBars(room); // v1.5: 팀 점수판 · 레이스 진행 바 실시간 갱신 (모든 단계)
  // v1.8.4: 🏴‍☠️ 스피드 레이스(보물섬) 학생 스트립 실시간 갱신
  if (normalizeTeacherMode(meta.mode) === 'speed') {
    const spEl = root.querySelector('#stu-race-strip');
    if (spEl) spEl.innerHTML = studentSpeedStripInnerHTML(room);
  }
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
  if (typeof isRaceFreeActive === 'function' && isRaceFreeActive()) { raceFreeRefreshAnswerArea(); return; }
  const room = S.room;
  if (!room || !room.meta || room.meta.state !== 'question') return;
  const qIndex = room.meta.qIndex;
  const q = quizQuestionAt(room, qIndex);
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

// v2.3.0: 지금 답해야 하는 내 문제 번호 (개인 자유 속도면 내 qIdx, 아니면 방의 qIndex)
function studentActiveQIndex() {
  if (typeof isRaceFreeActive === 'function' && isRaceFreeActive()) return S.raceFree.qIdx;
  return (S.room && S.room.meta) ? S.room.meta.qIndex : 0;
}

function handleAnswerSubmit(scope) {
  if (scope === 'student') {
    if (typeof isRaceFreeActive === 'function' && isRaceFreeActive()) { raceFreeHandleSubmit(); return; }
    const room = S.room;
    if (!room || !room.meta || room.meta.state !== 'question') return;
    const qIndex = room.meta.qIndex;
    const q = quizQuestionAt(room, qIndex);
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
  if (scope === 'practice') {
    // v1.8.4: 🔁 반복 모드 방 — 즉시 채점 피드백
    const P = S.practice;
    if (!P || P.phase !== 'question') return;
    const q = practiceCurrentQuestion();
    if (!q) return;
    if (P.questionEndsAt - Date.now() <= 0) { answerPracticeTimeout(); return; }
    const d = practiceDraftFor(q);
    const payload = buildAnswerPayload(q, d, $('#student-root'));
    if (!payload) return;
    submitPracticePayload(payload);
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
      // v2.3.0: 🤖 로봇 추격 모드 개인 자유 속도 — 선잇기 선택
      if (typeof isRaceFreeActive === 'function' && isRaceFreeActive()) {
        raceFreeMatchClick(leftEl ? Number(leftEl.dataset.leftIndex) : null, rightEl ? Number(rightEl.dataset.rightIndex) : null);
        return true;
      }
      // v1.8.4: 🔁 반복 모드 방 — 선잇기 선택
      if (isStudentPractice()) {
        const P = S.practice; const q = practiceCurrentQuestion();
        if (!P || P.phase !== 'question' || !q || q.type !== 'match') return true;
        const d = practiceDraftFor(q);
        applyMatchPick(d, q, leftEl ? Number(leftEl.dataset.leftIndex) : null, rightEl ? Number(rightEl.dataset.rightIndex) : null);
        refreshPracticeAnswerArea();
        return true;
      }
      const room = S.room;
      if (!room || !room.meta || room.meta.state !== 'question') return true;
      const qIndex = room.meta.qIndex;
      const q = quizQuestionAt(room, qIndex);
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
      // v2.3.0: 🤖 로봇 추격 모드 개인 자유 속도 — 순서형 선택
      if (typeof isRaceFreeActive === 'function' && isRaceFreeActive()) { raceFreeOrderClick(idx); return true; }
      // v1.8.4: 🔁 반복 모드 방 — 순서형 선택
      if (isStudentPractice()) {
        const P = S.practice; const q = practiceCurrentQuestion();
        if (!P || P.phase !== 'question' || !q || q.type !== 'order') return true;
        const d = practiceDraftFor(q);
        d.order = toggleSequence(d.order, idx);
        refreshPracticeAnswerArea();
        return true;
      }
      const room = S.room;
      if (!room || !room.meta || room.meta.state !== 'question') return true;
      const qIndex = room.meta.qIndex;
      const q = quizQuestionAt(room, qIndex);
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
    handleAnswerSubmit(studentRoot ? (isStudentPractice() ? 'practice' : 'student') : 'solo');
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
    const fq = quizQuestionAt(room, qIndex);
    if (fq) answerFlash(gradeAnswer(fq, data));
  } catch (e) {
    console.error(e);
    toast('답을 보내지 못했어요. 다시 눌러 주세요.');
    S.viewKey = '';
    if (S.room) renderStudentView(S.room, S.room.meta.state, S.room.meta.qIndex);
  }
  S.answering = false;
}
/* ═════════════════════════ v1.8.4: 🔁 반복 모드 방(mode: 'solo') 학생 풀이 ═════════════════════════ */
// 교사가 수업하기 → 반복 모드로 연 방에서 학생이 자기 속도로 풀고 바로 정답·해설을 봐요.
function isStudentPractice() {
  return !!(S.practice && S.room && S.room.meta && S.room.meta.state === 'practice' && currentScreen === 'student');
}
function practiceCurrentQuestion() {
  const P = S.practice;
  return (P && P.questions && P.questions[P.idx]) || null;
}
function stopStudentPracticeTimer() {
  const P = S.practice;
  if (P && P.timerId) { clearInterval(P.timerId); P.timerId = null; }
}
function initStudentPractice(room, key) {
  stopStudentPracticeTimer();
  const qs = (room.quiz && room.quiz.questions) || [];
  const me = (room.players && room.players[S.playerId]) || {};
  const graded = me.answers || {};
  const rawMap = room.answers || {};
  const records = [];
  let score = 0, correctCount = 0, combo = 0, maxCombo = 0;
  for (let i = 0; i < qs.length; i++) {
    let rec = graded[i] || null;
    if (!rec) {
      const raw = rawMap[i] && rawMap[i][S.playerId];
      if (raw && (raw.correct === undefined || raw.correct === null)) rec = practiceGradeAnswer(qs[i], raw, records.slice());
      else break;
    }
    if (!rec) break;
    records.push(rec);
    score += Number(rec.gained) || 0;
    if (rec.correct) { correctCount++; combo++; maxCombo = Math.max(maxCombo, combo); } else combo = 0;
  }
  S.practice = {
    key: key, questions: qs, idx: records.length, records: records,
    score: score, correctCount: correctCount, combo: 0, maxCombo: maxCombo,
    phase: records.length >= qs.length ? 'done' : 'question',
    draft: null, lastAnswered: records.length ? records[records.length - 1] : null,
    qStartedAt: 0, questionEndsAt: 0, timerId: null, lastTickSec: null,
  };
}
function handleStudentPracticeRoom(room) {
  const meta = room.meta || {};
  const key = String(meta.practiceStartedAt || 'p');
  if (!S.practice || S.practice.key !== key) {
    initStudentPractice(room, key);
    if (S.practice.phase === 'question') beginPracticeQuestion();
    else renderStudentPractice();
    return;
  }
  // 이미 다 푼 친구는 우리 반 순위만 조용히 최신으로 갱신해요 (문제 화면은 건드리지 않음)
  if (S.practice.phase === 'done') {
    const box = $('#practice-final-rank');
    if (box) box.innerHTML = practiceRankListHTML(room);
  }
}
function beginPracticeQuestion() {
  const P = S.practice;
  if (!P) return;
  stopStudentPracticeTimer();
  P.phase = 'question';
  P.draft = null;
  P.lastTickSec = null;
  P.qStartedAt = Date.now();
  const q = P.questions[P.idx];
  const limitMs = ((q && q.timeLimit ? q.timeLimit : 30) * 1000);
  P.questionEndsAt = P.qStartedAt + limitMs;
  renderStudentPractice();
  updateTimerUI($('#student-root'), P.questionEndsAt - Date.now(), limitMs);
  P.timerId = setInterval(practiceTick, 100);
}
function practiceTick() {
  const P = S.practice;
  if (!P || P.phase !== 'question') { stopStudentPracticeTimer(); return; }
  const q = P.questions[P.idx];
  if (!q) { stopStudentPracticeTimer(); return; }
  const limitMs = (q.timeLimit || 30) * 1000;
  const remain = P.questionEndsAt - Date.now();
  updateTimerUI($('#student-root'), remain, limitMs);
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== P.lastTickSec) { P.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0) answerPracticeTimeout();
}
function practiceDraftFor(q) {
  const P = S.practice;
  if (!P.draft) P.draft = { match: null, matchActive: null, order: [], text: '' };
  if (q && q.type === 'match') {
    const n = (q.pairs || []).length;
    if (!Array.isArray(P.draft.match) || P.draft.match.length !== n) {
      P.draft.match = new Array(n).fill(null);
      P.draft.matchActive = null;
    }
  }
  return P.draft;
}
function refreshPracticeAnswerArea() {
  const root = $('#student-root');
  const P = S.practice;
  if (!root || !P || P.phase !== 'question') return;
  const q = P.questions[P.idx];
  if (!q || q.type === 'choice' || q.type === 'ox') return;
  const area = root.querySelector('#answer-area');
  if (!area) return;
  const d = practiceDraftFor(q);
  area.innerHTML = answerAreaHTML(q, { interactive: true, mode: 'solo', match: d.match, matchActive: d.matchActive, order: d.order, text: d.text });
  drawMatchLines(root);
}
function answerPracticeChoice(choice) { submitPracticePayload({ choice: choice }); }
function submitPracticePayload(payload) {
  const P = S.practice;
  if (!P || P.phase !== 'question') return;
  const q = P.questions[P.idx];
  if (!q || !payload) return;
  if (P.questionEndsAt && Date.now() > P.questionEndsAt) { answerPracticeTimeout(); return; }
  const limitMs = (q.timeLimit || 30) * 1000;
  const elapsed = Math.max(0, Math.min(limitMs, Date.now() - P.qStartedAt));
  practiceFinishAnswer(q, payload, elapsed, false);
}
function answerPracticeTimeout() {
  const P = S.practice;
  if (!P || P.phase !== 'question') return;
  const q = P.questions[P.idx];
  if (!q) return;
  practiceFinishAnswer(q, {}, (q.timeLimit || 30) * 1000, true);
}
function practiceFinishAnswer(q, payload, elapsed, timeout) {
  const P = S.practice;
  if (!P || P.phase !== 'question') return;
  stopStudentPracticeTimer();
  const qIndex = P.idx;
  // ⚠️ 서버(Firebase) 보안 규칙: 학생은 채점 필드(correct·partial·gained·ms·pos·move·boost·matchCorrect·matchTotal)를 보낼 수 없어요.
  //    → 채점 전 답안 + elapsed(풀이 시간)만 보내고, 채점은 학생 화면(즉시 피드백)과 교사 화면(점수·순위)이 같은 함수로 해요.
  const raw = Object.assign({}, timeout ? {} : payload, { elapsed: elapsed, at: Date.now(), name: S.name });
  if (timeout) raw.timeout = true;
  const rec = practiceGradeAnswer(q, raw, P.records.slice());
  P.records.push(rec);
  P.lastAnswered = rec;
  P.score += Number(rec.gained) || 0;
  if (rec.correct) { P.correctCount += 1; P.combo = (P.combo || 0) + 1; P.maxCombo = Math.max(P.maxCombo || 0, P.combo); } else P.combo = 0;
  P.phase = 'feedback';
  audio.sfx(rec.partial ? 'pop' : (rec.correct ? 'correct' : 'wrong'));
  renderStudentPractice();
  try {
    const pr = adapter.set(S.pin, 'answers/' + qIndex + '/' + S.playerId, raw);
    if (pr && pr.catch) pr.catch(function (e) { console.warn('반복 모드 답안 전송 실패', e); });
  } catch (e) { console.warn('반복 모드 답안 전송 실패', e); }
}
function practiceNext() {
  const P = S.practice;
  if (!P || P.phase !== 'feedback') return;
  if (P.idx + 1 < P.questions.length) { P.idx += 1; beginPracticeQuestion(); }
  else { P.phase = 'done'; stopStudentPracticeTimer(); renderStudentPractice(); }
}
function practiceRankListHTML(room) {
  const ranking = computeRanking(room && room.players);
  if (!ranking.length) return '<li class="empty-state">아직 기록이 없어요.</li>';
  return ranking.slice(0, 10).map(function (r, i) {
    const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : (i + 1)));
    const me = r.id === S.playerId;
    return '<li class="practice-rank-row' + (me ? ' mine' : '') + '" data-rank-pid="' + esc(r.id) + '">' +
      '<span class="pr-rank">' + medal + '</span>' +
      '<span class="pr-name">' + esc(r.name) + (me ? ' <small>(나)</small>' : '') + '</span>' +
      '<span class="pr-score"><b>' + fmtNum(r.score) + '</b>점</span></li>';
  }).join('');
}
function renderStudentPractice() {
  const root = $('#student-root');
  const P = S.practice;
  if (!root || !P) return;
  if (P.phase === 'question') { renderStudentPracticeQuestion(root); return; }
  if (P.phase === 'feedback') { renderStudentPracticeFeedback(root); return; }
  renderStudentPracticeDone(root);
}
function renderStudentPracticeQuestion(root) {
  const P = S.practice;
  const q = P.questions[P.idx];
  const d = practiceDraftFor(q);
  root.innerHTML = '<div class="student-stage stage-practice-student" id="student-practice">' +
    '<div class="stu-top">' +
    '<span class="stage-pill">🔁 반복 모드 · 문제 <b>' + (P.idx + 1) + '</b> / ' + P.questions.length + '</span>' +
    typePillHTML(q) +
    '<span class="score-pill">⭐ <b data-practice-score>' + fmtNum(P.score) + '</b>점</span>' +
    '</div>' +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: true, mode: 'solo', match: d.match, matchActive: d.matchActive, order: d.order, text: d.text }) + '</div>' +
    '<div id="stu-status"><div class="wait-banner">' + studentAnswerHint(q) + ' · 내 속도대로 풀어요!</div></div>' +
    '</div>';
  bindBrokenImages(root);
  drawMatchLines(root);
}
function renderStudentPracticeFeedback(root) {
  const P = S.practice;
  const q = P.questions[P.idx];
  const fb = P.lastAnswered || { correct: false, timeout: true, total: 0, base: 0, bonus: 0 };
  const isLast = P.idx + 1 >= P.questions.length;
  let cls = 'wrong', emoji = '😅', title = '아쉬워요!', sub = '정답은 "' + correctAnswerLabel(q) + '"';
  let partialBadge = '';
  const partialMatch = q.type === 'match' && !fb.timeout && isPartialRecord(q, fb);
  if (fb.correct) {
    cls = 'correct'; emoji = '🎉'; title = '정답! +' + fmtNum(fb.total) + '점';
    sub = '기본 ' + fmtNum(fb.base) + '점' + (fb.bonus ? ' + 🔥 콤보 ' + fmtNum(fb.bonus) + '점' : '') + ' · 총점 ' + fmtNum(P.score) + '점';
  } else if (fb.timeout) {
    cls = 'timeout'; emoji = '⏰'; title = '시간 초과!';
    sub = '정답은 "' + correctAnswerLabel(q) + '"';
  } else if (partialMatch) {
    const st = matchPairStats(q, fb);
    const cp = (fb.matchCorrect != null) ? Number(fb.matchCorrect) : st.correct;
    const tp = (fb.matchTotal != null) ? Number(fb.matchTotal) : st.total;
    cls = 'partial'; emoji = '🔗'; title = cp + '/' + tp + '쌍 정답!';
    sub = '총점 ' + fmtNum(P.score) + '점';
    partialBadge = '<div class="fb-partial-badge" data-partial-badge>' + cp + '/' + tp + '쌍 정답 · +' + fmtNum(fb.total) + '점 (부분 점수)</div>';
  } else {
    const isChoiceType = q.type === 'choice' || q.type === 'ox';
    sub = (isChoiceType ? '정답은 "' : '내 답: "' + formatAnswerText(q, fb) + '" · 정답은 "') + correctAnswerLabel(q) + '"';
  }
  const matchReview = (q.type === 'match' && !fb.timeout) ? matchReviewHTML(q, fb) : '';
  root.innerHTML =
    '<div class="student-stage stage-practice-feedback stage-solo-feedback">' +
    '<div class="stage-bar">' +
    '<div class="stage-left"><span class="stage-pill">🔁 문제 <b>' + (P.idx + 1) + '</b> / ' + P.questions.length + '</span>' + typePillHTML(q) + '</div>' +
    '<div class="stage-left"><span class="score-pill">⭐ <b>' + fmtNum(P.score) + '</b>점</span></div>' +
    '</div>' +
    '<div class="feedback-hero ' + cls + '">' +
    '<div class="fb-emoji" aria-hidden="true">' + emoji + '</div>' +
    '<div class="fb-title">' + esc(title) + '</div>' +
    (partialBadge || (fb.correct ? '<div class="fb-points">' + esc(sub) + '</div>' : '<div class="fb-sub">' + esc(sub) + '</div>')) +
    (partialBadge ? '<div class="fb-sub">' + esc(sub) + '</div>' : '') +
    '</div>' +
    matchReview +
    explanationCardHTML(q) +
    '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-practice-next">' + (isLast ? '결과 보기 🏁' : '다음 문제 →') + '</button></div>' +
    '</div>';
  bindBrokenImages(root);
  const nb = $('#btn-practice-next');
  if (nb) nb.addEventListener('click', practiceNext);
}
function renderStudentPracticeDone(root) {
  const P = S.practice;
  const total = P.questions.length;
  const scorable = P.questions.filter(isScorable).length;
  const accuracy = scorable ? Math.round(P.correctCount / scorable * 100) : 0;
  root.innerHTML = '<div class="student-stage stage-practice-done">' +
    '<div class="final-hero">' +
    '<div class="final-emoji" aria-hidden="true">🏁</div>' +
    '<div class="final-title">모든 문제를 풀었어요!</div>' +
    '<div class="final-score-big">' + fmtNum(P.score) + '점</div>' +
    '<div class="result-stats">정답 ' + P.correctCount + '/' + scorable + ' · 정답률 ' + accuracy + '% · 최고 콤보 ' + P.maxCombo + '연속</div>' +
    '</div>' +
    '<div class="card practice-final-rank-card"><div class="card-head-row"><h3>🏆 우리 반 순위</h3><span class="pill-soft">' + total + '문제</span></div>' +
    '<ol class="practice-rank-list" id="practice-final-rank">' + practiceRankListHTML(S.room) + '</ol></div>' +
    '<div class="final-done-note" id="stu-practice-note" role="status">다시 풀면 더 높은 점수만 순위에 남아요</div>' +
    '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-practice-retry">🔁 다시 풀기</button></div>' +
    '</div>';
}


/* ── v1.8.4: 🏴‍☠️ 스피드 레이스(보물섬) 학생 스트립 — race-mode.js의 computeRaceState를 그대로 사용 ── */
function studentSpeedBarHTML(room) {
  if (!room || !room.meta || normalizeTeacherMode(room.meta.mode) !== 'speed') return '';
  if (!Object.keys(room.players || {}).length) return '';
  return '<div class="stu-game-bar"><div class="race-strip-student speed-strip-student" id="stu-race-strip">' + studentSpeedStripInnerHTML(room) + '</div></div>';
}
function studentSpeedStripInnerHTML(room) {
  const rs = computeRaceState(room);
  const myIdx = rs.ranking.findIndex(function (r) { return r.id === S.playerId; });
  const me = myIdx >= 0 ? rs.ranking[myIdx] : { pos: 0 };
  const pos = clamp(me.pos || 0, 0, RACE_FINISH);
  return '<div class="rs-head"><span class="rs-title">🏴‍☠️ 스피드 레이스</span>' +
    '<span class="rs-pos">' + pos + '% · ' + (myIdx >= 0 ? (myIdx + 1) + '위' : '-') + '</span></div>' +
    '<div class="rs-track"><div class="rs-fill" style="width:' + pos + '%"></div>' +
    '<span class="race-flag" aria-hidden="true">🏴‍☠️</span>' +
    '<span class="rs-runner" style="left:calc((100% - 34px) * ' + (pos / 100).toFixed(3) + ')">' + avatarBadgeHTML(playerAvatarOf(room, S.playerId), S.name, 30) + '</span></div>';
}
