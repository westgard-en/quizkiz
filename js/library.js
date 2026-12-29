/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/library.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 홈 · ⚙️ 수업 설정 카드 · 내 퀴즈(구 보관함) (v3.1.0: 퀴즈 도서관은 js/modules/library-catalog.js · 홈 대시보드는 js/modules/home-dashboard.js)
   · 저장소 아코디언 도우미(repoAccordionToggle · isRepoExpanded) · 홈(renderHome · 최고 기록)
   · 설정(settingsCardHTML · 마운트 · 배경음악 알약) · 내 퀴즈(멀티 퀴즈 저장/전환/복제/삭제/백업)
   · 저장소 퀴즈 정리 UX(학년·과목 칩 · 검색 · 정렬 · ★즐겨찾기 · 🗂 아카이브 · 카드/아코디언 렌더)
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

// v1.7: 저장소 퀴즈 아코디언 — 펼친 key 목록을 받아 그 key만 토글한 새 목록을 돌려줘요 (여러 줄 동시 펼침 OK)
function repoAccordionToggle(expandedKeys, key) {
  const arr = Array.isArray(expandedKeys) ? expandedKeys.slice() : Array.from(expandedKeys || []);
  const k = String(key);
  const i = arr.indexOf(k);
  if (i >= 0) arr.splice(i, 1); else arr.push(k);
  return arr;
}
function isRepoExpanded(expandedKeys, key) {
  if (!expandedKeys) return false;
  const k = String(key);
  if (typeof expandedKeys.has === 'function') return expandedKeys.has(k);
  return Array.prototype.indexOf.call(expandedKeys, k) >= 0;
}

/* ───────────────────────── 설정 ───────────────────────── */
function loadSettings() {
  const raw = readJson(localStorage.getItem(SETTINGS_KEY));
  const s = Object.assign({}, DEFAULT_SETTINGS, (raw && typeof raw === 'object') ? raw : {});
  s.shuffleQuestions = !!s.shuffleQuestions;
  s.shuffleOptions = !!s.shuffleOptions;
  s.bgmLevel = clamp(Math.round(Number(s.bgmLevel) || 0), 0, 4);
  s.bgmLastLevel = clamp(Math.round(Number(s.bgmLastLevel) || 2), 1, 4); // v1.7: ON/OFF 토글 복원용
  s.liveTop5 = s.liveTop5 !== false; // v1.1 기본값 ON
  s.avatarChoose = s.avatarChoose !== false; // v2.6.3 기본값 ON — 학생이 대기실에서 아바타를 직접 골라요
  return s;
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}
function setSetting(key, value) {
  settings[key] = value;
  if (key === 'bgmLevel' && Number(value) > 0) settings.bgmLastLevel = clamp(Math.round(Number(value)) || 2, 1, 4);
  saveSettings();
  syncSettingsUI();
  if (key === 'bgmLevel') audio.setLevel(value);
  if (key === 'liveTop5') {
    // 수업/학생 화면이 열려 있으면 하단 바와 내 순위 칩을 바로 반영해요
    if (currentScreen === 'teacher' && T.room) { T.viewKey = ''; renderTeacher(T.room); }
    if (currentScreen === 'student' && S.room && S.phase === 'in') { S.viewKey = ''; renderStudentView(S.room, S.room.meta.state, S.room.meta.qIndex || 0); }
  }
}

function volumeButtonsHTML() {
  const icons = ['🔇', '🔈', '🔉', '🔊', '🔊'];
  let html = '';
  for (let i = 0; i <= 4; i++) {
    const label = i === 0 ? '배경음악 끄기' : '배경음악 볼륨 ' + i;
    html += '<button type="button" class="vol-btn" data-bgm-level="' + i + '" title="' + label + '" aria-label="' + label + '">' +
      '<span class="vol-ico" aria-hidden="true">' + icons[i] + '</span>' +
      '<span class="vol-num">' + (i === 0 ? '끔' : String(i)) + '</span></button>';
  }
  return html;
}
function renderVolumeControls() {
  $$('[data-volume-control]').forEach(function (el) { el.innerHTML = volumeButtonsHTML(); });
}
function syncSettingsUI() {
  $$('[data-toggle]').forEach(function (el) { el.checked = !!settings[el.dataset.toggle]; });
  $$('[data-bgm-level]').forEach(function (el) {
    const active = Number(el.dataset.bgmLevel) === Number(settings.bgmLevel);
    el.classList.toggle('active', active);
    el.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  syncBgmPill();
}
// v1.7: 상단 BGM 조종 알약 — ON/OFF 토글 · 현재 곡 라벨 · ⏭ 다음 곡
function syncBgmPill() {
  const pill = $('#bgm-pill');
  if (!pill) return;
  const on = audio.isEnabled();
  pill.classList.toggle('off', !on);
  pill.dataset.bgmOn = on ? '1' : '0';
  const tg = $('#bgm-toggle');
  if (tg) {
    tg.setAttribute('aria-pressed', on ? 'true' : 'false');
    tg.textContent = on ? 'ON' : 'OFF';
    tg.title = on ? '배경음악 끄기' : '배경음악 켜기';
    tg.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기');
  }
  const lab = $('#bgm-track-label');
  if (lab) lab.textContent = audio.label();
  syncPickerBgmRow();
}
// v1.8.4: 수업하기 모드 선택 화면의 배경음악 ON/OFF · 곡 표시 갱신
function syncPickerBgmRow() {
  const btn = document.querySelector('#picker-bgm-toggle');
  if (btn) btn.textContent = audio.isEnabled() ? '🔊 ON' : '🔇 OFF';
  const tr = document.querySelector('#picker-bgm-track');
  if (tr) tr.textContent = audio.label();
}
function toggleBgm() {
  audio.unlock();
  if (audio.isEnabled()) {
    setSetting('bgmLevel', 0);
    toast('🔇 배경음악을 껐어요.');
  } else {
    const lv = clamp(Math.round(Number(settings.bgmLastLevel) || 2), 1, 4);
    setSetting('bgmLevel', lv);
    toast('🎵 배경음악을 켰어요 — ' + audio.label());
  }
  syncBgmPill();
}
function settingsCardHTML(opts) {
  const o = opts || {};
  // v1.8.4: 반복 모드 교사 미리보기에서는 「하단 실시간 1~5등 랭킹」이 실시간 수업 전용 설정임을 표시해요
  const liveTag = o.solo ? ' <span class="setting-tag">실시간 수업 전용</span>' : '';
  const liveDesc = o.solo
    ? '실시간 수업 중 교사 화면 맨 아래에 실시간 1~5등을 띄워요 · 혼자 반복에는 쓰이지 않아요'
    : '수업 중 교사 화면 맨 아래에 실시간 1~5등을 띄워요 (기본 켜짐)';
  // v3.1.0: classOnly(방 열기 화면의 ⚙️ 수업 설정)에서는 바깥 <summary> 제목을 쓰므로 안쪽 제목은 숨겨요
  return (o.classOnly ? '' : '<div class="card-head"><h3>⚙️ 기본 설정</h3><span class="hint">문제를 풀기 전에 적용되고 자동 저장돼요</span></div>') +
    '<div class="setting-row">' +
    '<div class="setting-text"><b>문제 순서 섞기</b><span>문제가 나오는 순서를 무작위로 바꿔요</span></div>' +
    '<label class="switch"><input type="checkbox" data-toggle="shuffleQuestions" aria-label="문제 순서 섞기"><span class="switch-slider"></span></label>' +
    '</div>' +
    '<div class="setting-row">' +
    '<div class="setting-text"><b>답안지 섞기</b><span>선택형(4/5지)·선잇기·순서형 보기의 순서를 무작위로 바꿔요</span></div>' +
    '<label class="switch"><input type="checkbox" data-toggle="shuffleOptions" aria-label="답안지 섞기"><span class="switch-slider"></span></label>' +
    '</div>' +
    '<div class="setting-row">' +
    '<div class="setting-text"><b>하단 실시간 1~5등 랭킹 표시' + liveTag + '</b><span>' + liveDesc + '</span></div>' +
    '<label class="switch"><input type="checkbox" data-toggle="liveTop5" aria-label="하단 실시간 1~5등 랭킹 표시"><span class="switch-slider"></span></label>' +
    '</div>' +
    // v1.8.4: 수업하기 모드 선택 화면 — 배경음악 ON/OFF · 곡(⏭ 다음 곡) · 볼륨
    // v3.1.0: 방 열기 화면의 ⚙️ 수업 설정(classOnly)에는 4개 항목만! (배경음악은 상단 🔊 버튼에서 바로 조절)
    (o.classOnly ? '' : (o.picker
      ? '<div class="setting-row" id="picker-bgm-row">' +
        '<div class="setting-text"><b>배경음악</b><span>교사 칠판 스피커에서만 재생돼요 · 학생 기기에서는 소리가 나지 않아요</span></div>' +
        '<div class="bgm-setup-row">' +
        '<button type="button" class="btn soft sm" id="picker-bgm-toggle" aria-label="배경음악 ON/OFF">' + (audio.isEnabled() ? '🔊 ON' : '🔇 OFF') + '</button>' +
        '<button type="button" class="btn ghost sm" id="picker-bgm-next" aria-label="다음 곡">⏭ 다음 곡</button>' +
        '<span class="bgm-setup-track" id="picker-bgm-track">' + esc(audio.label()) + '</span>' +
        '</div>' +
        '</div>'
      : '')) +
    (o.classOnly ? '' :
    '<div class="setting-row">' +
    '<div class="setting-text"><b>배경음악 볼륨</b><span>0(끔)은 배경음악·효과음이 모두 꺼져요 · 1~4는 소리 크기 (상단 🎵에서 랜덤 10곡 · ⏭ 다음 곡)</span></div>' +
    '<div class="volume-control" data-volume-control role="group" aria-label="배경음악 볼륨"></div>' +
    '</div>') +
    // v2.6.3: 기본 설정 맨 아래 — 학생 대기실에서 아바타 직접 고르기 ON/OFF (localStorage 저장 → 방 열 때 meta.avatarChoose 로 전달)
    (!o.solo
      ? '<div class="setting-row" id="avatar-choose-row">' +
        '<div class="setting-text"><b>아바타 직접 선택하기</b><span>학생이 대기실에서 동물 아바타 35종 중 직접 골라요 · 끄면 랜덤 배정</span></div>' +
        '<label class="switch"><input type="checkbox" data-toggle="avatarChoose" aria-label="아바타 직접 선택하기"><span class="switch-slider"></span></label>' +
        '</div>'
      : '') +
    // v3.2.0: 퀴즈런을 고르면 ⚙️ 수업 설정에 「포함할 미니게임」 체크박스 — registry.js QK_GAMES 에서 자동 생성
    (o.quizrun ? quizrunGamesSettingHTML() : '');
}
/* v3.2.0: 퀴즈런에 포함할 미니게임 체크박스 — minigames/registry.js QK_GAMES 가 단일 소스(한 줄 추가 = 자동 반영) */
function quizrunGamesSettingHTML() {
  if (typeof QK_GAMES === 'undefined' || !QK_GAMES.length) return '';
  const enabled = (typeof qkQuizrunEnabledIds === 'function') ? qkQuizrunEnabledIds() : QK_GAMES.map(function (g) { return g.id; });
  return '<div class="setting-row setting-quizrun-games" id="quizrun-games-row">' +
    '<div class="setting-text"><b>포함할 미니게임</b><span>퀴즈런에서 이 게임들이 무작위로 나와요 · 최소 1개 이상 (localStorage 저장)</span></div>' +
    '<div class="qr-games" role="group" aria-label="포함할 미니게임">' +
    QK_GAMES.map(function (g) {
      const on = enabled.indexOf(g.id) >= 0;
      return '<label class="qr-game-chip' + (on ? ' on' : '') + '" title="' + esc(g.boostDesc || '') + '">' +
        '<input type="checkbox" data-quizrun-game="' + esc(g.id) + '" aria-label="' + esc(g.name) + ' 포함"' + (on ? ' checked' : '') + '>' +
        '<span class="qrg-ico" aria-hidden="true">' + g.emoji + '</span><span class="qrg-name">' + esc(g.name) + '</span>' +
        '<small class="qrg-boost">+0~+6%</small></label>';
    }).join('') +
    '</div></div>';
}
function mountSettings(container, opts) {
  if (!container) return;
  container.innerHTML = settingsCardHTML(opts);
  renderVolumeControls();
  syncSettingsUI();
  if (opts && opts.quizrun) {
    container.onchange = function (e) {
      const cb = e.target && e.target.closest ? e.target.closest('[data-quizrun-game]') : null;
      if (!cb) return;
      const on = !!cb.checked;
      const ok = (typeof qkQuizrunSetEnabled === 'function') ? qkQuizrunSetEnabled(cb.dataset.quizrunGame, on) : true;
      if (!ok) {
        cb.checked = !on;
        const chip = cb.closest('.qr-game-chip'); if (chip) chip.classList.toggle('on', cb.checked);
        toast('미니게임은 최소 1개 이상 포함해야 해요.');
        return;
      }
      const chip = cb.closest('.qr-game-chip'); if (chip) chip.classList.toggle('on', on);
      audio.sfx('pop');
    };
  } else container.onchange = null;
}

/* ───────────────────────── 내 퀴즈 (구 보관함 · 멀티 퀴즈 · v1.1) ───────────────────────── */
function makeQuizItem(quiz, opts) {
  const o = opts || {};
  const now = Date.now();
  const nq = normalizeQuiz(quiz);
  const questions = nq.questions.map(function (q) { q.id = q.id || ('q_' + uid()); return q; });
  return {
    id: String(o.id || ('quiz_' + uid())),
    title: nq.title || '제목 없음',
    description: nq.description || '',
    grade: nq.grade || '',
    difficulty: nq.difficulty || '',
    subject: nq.subject || '',
    tags: nq.tags,
    questions: questions,
    createdAt: Number(o.createdAt) || now,
    updatedAt: Number(o.updatedAt) || now,
  };
}
function quizFromItem(item) {
  return {
    version: 1, title: (item && item.title) || '제목 없음', description: (item && item.description) || '',
    grade: (item && item.grade) || '', difficulty: (item && item.difficulty) || '',
    subject: (item && item.subject) || '',
    tags: parseTags(item && item.tags),
    questions: clone((item && item.questions) || []),
  };
}

// localStorage에 저장된 보관함(또는 백업) 데이터를 안전하게 정리
function buildLibraryFromRaw(raw) {
  const lib = { activeId: null, quizzes: [] };
  if (!raw || typeof raw !== 'object') return lib;
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw.quizzes) ? raw.quizzes : []);
  list.forEach(function (item) {
    if (!item || typeof item !== 'object') return;
    try {
      const nq = normalizeQuiz(item);
      lib.quizzes.push({
        id: String(item.id || ('quiz_' + uid())),
        title: nq.title || '제목 없음',
        description: nq.description || '',
        grade: nq.grade || '',
        difficulty: nq.difficulty || '',
        subject: nq.subject || '',
        tags: nq.tags,
        questions: nq.questions,
        createdAt: Number(item.createdAt) || Date.now(),
        updatedAt: Number(item.updatedAt) || Date.now(),
      });
    } catch (e) { /* 잘못된 항목은 건너뜀 */ }
  });
  if (!Array.isArray(raw) && raw.activeId && lib.quizzes.some(function (q) { return q.id === raw.activeId; })) lib.activeId = raw.activeId;
  if (!lib.activeId && lib.quizzes.length) lib.activeId = lib.quizzes[0].id;
  return lib;
}

// 백업 파일(또는 단일 퀴즈 JSON) 해석 → { kind: 'backup' | 'single' | null, quizzes, activeId }
function parseLibraryBackup(text) {
  const s = String(text || '').trim();
  if (!s) return { kind: null, quizzes: [], activeId: null };
  let raw = null;
  try { raw = JSON.parse(extractJsonText(s) || s); } catch (e) { return { kind: null, quizzes: [], activeId: null }; }
  if (raw && typeof raw === 'object' && raw.type === 'library-backup' && Array.isArray(raw.quizzes)) {
    const lib = buildLibraryFromRaw(raw);
    return { kind: 'backup', quizzes: lib.quizzes, activeId: lib.activeId };
  }
  if (Array.isArray(raw)) {
    const lib = buildLibraryFromRaw({ quizzes: raw });
    return lib.quizzes.length ? { kind: 'backup', quizzes: lib.quizzes, activeId: lib.activeId } : { kind: null, quizzes: [], activeId: null };
  }
  if (raw && typeof raw === 'object' && Array.isArray(raw.quizzes) && !Array.isArray(raw.questions)) {
    const lib = buildLibraryFromRaw(raw);
    if (lib.quizzes.length) return { kind: 'backup', quizzes: lib.quizzes, activeId: lib.activeId };
  }
  try {
    const quiz = parseAndValidateQuizText(s);
    return { kind: 'single', quizzes: [makeQuizItem(quiz)], activeId: null };
  } catch (e) { return { kind: null, quizzes: [], activeId: null }; }
}

// 조금 전이면 "방금", 오늘이면 시:분, 올해면 M월 D일 HH:MM
function fmtUpdated(ts) {
  const t = Number(ts) || 0;
  if (!t) return '';
  const d = new Date(t);
  const now = new Date();
  const pad = function (n) { return String(n).padStart(2, '0'); };
  const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  if (d.toDateString() === now.toDateString()) return '오늘 ' + hm;
  const sameYear = d.getFullYear() === now.getFullYear();
  return (sameYear ? '' : d.getFullYear() + '. ') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
}

/* ───────────────────────── v1.5: 보관함 · 저장소 퀴즈 정리 UX ───────────────────────── */
// 제목/파일명에서 쪽수 범위를 읽어요. 예: "(140~143쪽)" → {start:140,end:143}, "social-5-2-p140-143.json" → 140~143
function parsePageRange(title, file) {
  const t = String(title || '');
  const f = String(file || '');
  let m = t.match(/(\d+)\s*[~～\-–—]\s*(\d+)\s*쪽/);
  if (m) { const a = Number(m[1]), b = Number(m[2]); return { start: Math.min(a, b), end: Math.max(a, b) }; }
  m = t.match(/(\d+)\s*쪽/);
  if (m) { const a = Number(m[1]); return { start: a, end: a }; }
  m = f.match(/(?:^|[^a-z0-9])p(\d+)(?:\s*[-~]\s*(\d+))?/i);
  if (m) { const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; return { start: Math.min(a, b), end: Math.max(a, b) }; }
  return null;
}
// 학년: grade 필드 우선, 없으면 제목에서 "초3" 같은 표기를 찾아요
function detectGrade(item) {
  if (!item) return '';
  const g = normalizeMetaValue(item.grade, GRADES);
  if (g) return g;
  const m = String(item.title || '').match(/(초|중|고)\s*(?:등)?\s*(?:학[교년])?\s*([1-6])/);
  if (m && GRADES.indexOf(m[1] + m[2]) >= 0) return m[1] + m[2];
  return '';
}
// 과목: subject 필드 우선, 없으면 제목·설명 키워드로 자동 분류 (없으면 기타)
function detectSubject(item) {
  if (!item) return '기타';
  const raw = String(item.subject || (item.quiz && item.quiz.subject) || '').trim();
  if (raw) {
    for (let i = 0; i < SUBJECT_KEYWORDS.length; i++) { if (raw.indexOf(SUBJECT_KEYWORDS[i]) >= 0) return SUBJECT_KEYWORDS[i]; }
    return raw.slice(0, 12);
  }
  const hay = String(item.title || '') + ' ' + String(item.description || '');
  for (let i = 0; i < SUBJECT_KEYWORDS.length; i++) { if (hay.indexOf(SUBJECT_KEYWORDS[i]) >= 0) return SUBJECT_KEYWORDS[i]; }
  return '기타';
}
function quizEntrySearchText(e) {
  let pages = '';
  if (e && e.pageStart != null) {
    const end = (e.pageEnd != null) ? e.pageEnd : e.pageStart;
    const cap = Math.min(end, e.pageStart + 60);
    for (let p = e.pageStart; p <= cap; p++) pages += ' ' + p;
    if (end > cap) pages += ' ' + end;
  }
  return [e && e.title, e && e.description, e && e.grade, e && e.subject, e && e.file, ((e && e.tags) || []).map(function (t) { return '#' + t; }).join(' '), pages]
    .filter(Boolean).join(' ').toLowerCase();
}
// 로드된 퀴즈(보관함 + 저장소)에서 자동으로 뽑은 필터 칩 목록
function libraryFilterOptions(entries) {
  const grades = [], subjects = [];
  (entries || []).forEach(function (e) {
    if (e.grade && grades.indexOf(e.grade) < 0) grades.push(e.grade);
    if (e.subject && subjects.indexOf(e.subject) < 0) subjects.push(e.subject);
  });
  grades.sort(function (a, b) {
    const ia = GRADES.indexOf(a), ib = GRADES.indexOf(b);
    return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || a.localeCompare(b, 'ko');
  });
  subjects.sort(function (a, b) {
    const ia = SUBJECT_ORDER.indexOf(a), ib = SUBJECT_ORDER.indexOf(b);
    return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || a.localeCompare(b, 'ko');
  });
  return { grades: grades, subjects: subjects };
}
// v1.5: 필터 + 검색 + 정렬 + 즐겨찾기 상단 고정 + 아카이브 분리 (순수 함수)
function filterQuizEntries(entries, ui) {
  const u = ui || {};
  const grade = u.grade || '전체';
  const subject = u.subject || '전체';
  const showArchived = !!u.showArchived;
  const tokens = String(u.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = (entries || []).filter(function (e) {
    if (!e) return false;
    if (!!e.archived !== showArchived) return false;
    if (grade !== '전체' && e.grade !== grade) return false;
    if (subject !== '전체' && e.subject !== subject) return false;
    if (u.tag && u.tag !== '전체' && (e.tags || []).indexOf(u.tag) < 0) return false;
    if (tokens.length) {
      const hay = quizEntrySearchText(e);
      for (let i = 0; i < tokens.length; i++) { if (hay.indexOf(tokens[i]) < 0) return false; }
    }
    return true;
  });
  const sort = u.sort || 'recent';
  list.sort(function (a, b) {
    const favDiff = (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0);
    if (favDiff) return favDiff; // ★ 즐겨찾기는 항상 맨 위
    if (sort === 'pages') {
      const ap = (a.pageStart == null) ? Infinity : a.pageStart;
      const bp = (b.pageStart == null) ? Infinity : b.pageStart;
      if (ap !== bp) return ap - bp;
      return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
    }
    if (sort === 'name') return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
    // 기본: 최신순 (보관함 updatedAt desc, 그 다음 저장소 순서)
    const au = Number(a.updatedAt) || 0, bu = Number(b.updatedAt) || 0;
    if (bu !== au) return bu - au;
    const ao = (a.kind === 'lib') ? 0 : (1 + (a.order != null ? a.order : 0));
    const bo = (b.kind === 'lib') ? 0 : (1 + (b.order != null ? b.order : 0));
    if (ao !== bo) return ao - bo;
    return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
  });
  return list;
}
function readIdSet(key) {
  const raw = readJson(localStorage.getItem(key));
  return new Set(Array.isArray(raw) ? raw.map(String) : []);
}
function writeIdSet(key, set) {
  try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) {}
}
function loadLibraryUIState() {
  libFavSet.clear(); libArchSet.clear();
  readIdSet(LIBRARY_FAV_KEY).forEach(function (id) { libFavSet.add(id); });
  readIdSet(LIBRARY_ARCH_KEY).forEach(function (id) { libArchSet.add(id); });
}
function isFavoriteId(id) { return libFavSet.has(String(id)); }
function isArchivedId(id) { return libArchSet.has(String(id)); }
function toggleFavoriteId(id) {
  const k = String(id);
  const next = !libFavSet.has(k);
  if (next) libFavSet.add(k); else libFavSet.delete(k);
  writeIdSet(LIBRARY_FAV_KEY, libFavSet);
  return next;
}
function toggleArchiveId(id) {
  const k = String(id);
  const next = !libArchSet.has(k);
  if (next) libArchSet.add(k); else libArchSet.delete(k);
  writeIdSet(LIBRARY_ARCH_KEY, libArchSet);
  return next;
}
function removeLibraryIdMarks(id) {
  const k = String(id);
  if (libFavSet.delete(k)) writeIdSet(LIBRARY_FAV_KEY, libFavSet);
  if (libArchSet.delete(k)) writeIdSet(LIBRARY_ARCH_KEY, libArchSet);
}
// 보관함 퀴즈 → 정리용 항목
function quizEntryFromLibraryItem(item) {
  const range = parsePageRange(item.title, item.file);
  return {
    kind: 'lib', ref: item.id, favId: String(item.id), file: item.file || '',
    title: item.title || '제목 없음', description: item.description || '',
    grade: detectGrade(item), subject: detectSubject(item),
    pageStart: range ? range.start : null, pageEnd: range ? range.end : null,
    updatedAt: Number(item.updatedAt) || 0,
    tags: parseTags(item.tags),
    questions: (item.questions || []).length,
    favorite: libFavSet.has(String(item.id)), archived: libArchSet.has(String(item.id)),
  };
}
// 저장소 퀴즈 → 정리용 항목 (즐겨찾기·아카이브 ID는 파일명 기반으로 안정적으로)
function quizEntryFromRepoItem(r, idx) {
  const quiz = (r && r.quiz) || {};
  const favId = 'repo:' + (r.file || r.key);
  const title = r.title || quiz.title || '제목 없음';
  const desc = r.description || quiz.description || '';
  const range = parsePageRange(title, r.file);
  return {
    kind: 'repo', ref: r.key, favId: favId, file: r.file || '',
    title: title, description: desc,
    grade: detectGrade({ grade: quiz.grade, title: title }),
    subject: detectSubject({ subject: quiz.subject, title: title, description: desc }),
    pageStart: range ? range.start : null, pageEnd: range ? range.end : null,
    updatedAt: Number(quiz.updatedAt) || Number(r.updatedAt) || 0,
    order: idx,
    tags: parseTags(quiz.tags || r.tags),
    questions: (r.questions != null) ? r.questions : ((quiz.questions || []).length),
    favorite: libFavSet.has(favId), archived: libArchSet.has(favId),
  };
}
function buildLibraryEntries() {
  const out = [];
  library.quizzes.forEach(function (item) { out.push(quizEntryFromLibraryItem(item)); });
  repoQuizzes.forEach(function (r, i) { out.push(quizEntryFromRepoItem(r, i)); });
  return out;
}
function libChipButtonHTML(attr, value, current) {
  const active = value === current;
  return '<button type="button" class="lib-chip' + (active ? ' active' : '') + '" ' + attr + '="' + esc(value) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(value) + '</button>';
}
function tagChipsHTML(tags) {
  return (tags || []).map(function (t) { return '<span class="lib-tag">#' + esc(t) + '</span>'; }).join('');
}
let libExpandedKeys = [];
let libMergeIds = [];
function mergeLibraryQuizzes() {
  const pair = libMergeIds.map(function (id) { return library.quizzes.find(function (q) { return q.id === id; }); }).filter(Boolean);
  if (pair.length !== 2) return;
  const a = pair[0], b = pair[1];
  const title = window.prompt('합친 퀴즈의 새 제목을 입력해 주세요. (원본 2개는 그대로 남아요)', (a.title + ' + ' + b.title).slice(0, 60));
  if (title === null) return;
  if (!title.trim()) { toast('제목을 입력해 주세요.'); return; }
  const same = function (k) { return a[k] === b[k] ? a[k] : ''; };
  const questions = clone((a.questions || []).concat(b.questions || []));
  questions.forEach(function (q) { q.id = 'q_' + uid(); });
  library.quizzes.push(makeQuizItem({
    title: title.trim().slice(0, 60), grade: same('grade'), subject: same('subject'), difficulty: same('difficulty'),
    tags: (a.tags || []).concat(b.tags || []), questions: questions,
  }));
  libMergeIds = [];
  saveLibrary();
  renderLibraryPanel();
  toast('두 퀴즈를 합쳐 새 세트로 저장했어요.');
}
function libCardHTML(item, entry) {
  if (!item || !entry) return '';
  const active = item.id === library.activeId;
  const id = esc(item.id);
  const open = isRepoExpanded(libExpandedKeys, item.id);
  const pageTxt = (entry.pageStart != null)
    ? ((entry.pageEnd != null && entry.pageEnd !== entry.pageStart) ? (entry.pageStart + '~' + entry.pageEnd) : String(entry.pageStart)) + '쪽'
    : '';
  return '<div class="lib-item' + (active ? ' active' : '') + (entry.favorite ? ' fav' : '') + '" data-lib-id="' + id + '" data-lib-active="' + (active ? '1' : '0') + '">' +
    '<div class="lib-title-row">' +
    '<button type="button" class="lib-fav-btn' + (entry.favorite ? ' on' : '') + '" data-lib-action="fav" data-lib-id="' + id + '" aria-pressed="' + (entry.favorite ? 'true' : 'false') + '" aria-label="' + esc(item.title || '제목 없음') + ' 즐겨찾기 ' + (entry.favorite ? '해제' : '추가') + '" title="' + (entry.favorite ? '즐겨찾기 해제' : '즐겨찾기') + '">' + (entry.favorite ? '★' : '☆') + '</button>' +
    '<input type="checkbox" class="lib-merge-check" data-lib-merge="' + id + '"' + (libMergeIds.indexOf(item.id) >= 0 ? ' checked' : '') + ' aria-label="' + esc(item.title || '제목 없음') + ' 합치기 선택" title="합치기 선택">' +
    '<button type="button" class="lib-toggle" data-lib-toggle="' + id + '" aria-expanded="' + open + '"><span class="lib-title">' + esc(item.title || '제목 없음') + '</span> <span class="lib-summary">' + esc([item.grade, item.subject, (item.questions || []).length + '문항'].filter(Boolean).join(' · ')) + '</span> <span aria-hidden="true">' + (open ? '▴' : '▾') + '</span></button>' +
    (active ? '<span class="lib-active-badge">사용 중 ✓</span>' : '') +
    '</div>' +
    '<div class="lib-detail"' + (open ? '' : ' hidden') + '>' +
    '<div class="lib-meta">' +
    tagChipsHTML(entry.tags) +
    (entry.grade ? '<span class="lib-tag grade">' + esc(entry.grade) + '</span>' : '') +
    (entry.subject ? '<span class="lib-tag subj">' + esc(entry.subject) + '</span>' : '') +
    (pageTxt ? '<span class="lib-tag pages">' + esc(pageTxt) + '</span>' : '') +
    '<span>' + (item.questions || []).length + '문제 · ' + esc(fmtUpdated(item.updatedAt)) + ' 수정</span>' +
    '</div>' +
    (item.description ? '<div class="lib-desc">' + esc(item.description) + '</div>' : '') +
    '<div class="lib-actions">' +
    '<button type="button" class="btn primary sm" data-lib-action="class" data-lib-id="' + id + '">▶ 이 퀴즈로 시작</button>' +
    '<button type="button" class="btn soft sm" data-lib-action="solo" data-lib-id="' + id + '">🔁 혼자 복습</button>' +
    '<button type="button" class="btn ghost sm" data-lib-action="edit" data-lib-id="' + id + '">✏️ 편집</button>' +
    '<button type="button" class="btn ghost sm" data-lib-action="dup" data-lib-id="' + id + '">⧉ 복제</button>' +
    '<button type="button" class="btn ghost sm" data-lib-action="archive" data-lib-id="' + id + '">' + (entry.archived ? '↩ 아카이브에서 꺼내기' : '🗂 아카이브(숨김)') + '</button>' +
    '<button type="button" class="btn danger-soft sm" data-lib-action="del" data-lib-id="' + id + '">🗑 삭제</button>' +
    rosterButtonHTML(item, 'lib:' + item.id) +
    '</div>' +
    '</div>' +
    '</div>';
}
function repoItemHTML(r, entry, expanded) {
  if (!r || !entry) return '';
  const key = esc(r.key);
  const open = !!expanded;
  const detailId = 'repo-detail-' + String(r.key).replace(/[^a-zA-Z0-9_-]/g, '');
  const pageTxt = (entry.pageStart != null)
    ? ((entry.pageEnd != null && entry.pageEnd !== entry.pageStart) ? (entry.pageStart + '~' + entry.pageEnd) : String(entry.pageStart)) + '쪽'
    : '';
  const desc = r.description || entry.description || '';
  const quiz = r.quiz || {};
  const diff = quiz.difficulty || '';
  const metaBits = ['<span>' + Number(r.questions || 0) + '문제</span>'];
  if (pageTxt) metaBits.push('<span class="lib-tag pages">' + esc(pageTxt) + '</span>');
  if (diff) metaBits.push('<span class="lib-tag diff">난이도 ' + esc(diff) + '</span>');
  metaBits.push('<code>' + esc(r.file || '') + '</code>');
  // v1.7: 기본은 제목만 보이고(접힘) 클릭하면 상세 설명·문제 수·쪽수·난이도·버튼이 펼쳐지는 아코디언
  return '<div class="repo-item' + (entry.favorite ? ' fav' : '') + (open ? ' expanded' : ' collapsed') + '" data-repo-key="' + key + '" data-repo-file="' + esc(r.file || '') + '" data-repo-expanded="' + (open ? '1' : '0') + '">' +
    '<div class="repo-row">' +
    '<button type="button" class="lib-fav-btn' + (entry.favorite ? ' on' : '') + '" data-repo-action="fav" data-repo-key="' + key + '" aria-pressed="' + (entry.favorite ? 'true' : 'false') + '" aria-label="' + esc(r.title) + ' 즐겨찾기 ' + (entry.favorite ? '해제' : '추가') + '" title="' + (entry.favorite ? '즐겨찾기 해제' : '즐겨찾기') + '">' + (entry.favorite ? '★' : '☆') + '</button>' +
    '<button type="button" class="repo-toggle" data-repo-toggle="' + key + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="' + detailId + '">' +
    '<span class="repo-body"><b class="repo-title">' + esc(r.title) + '</b>' +
    ((entry.grade || entry.subject)
      ? '<span class="repo-chips">' +
        (entry.grade ? '<span class="lib-tag grade">' + esc(entry.grade) + '</span>' : '') +
        (entry.subject ? '<span class="lib-tag subj">' + esc(entry.subject) + '</span>' : '') +
        '</span>'
      : '') +
    '</span>' +
    '<span class="repo-chevron" aria-hidden="true">▾</span>' +
    '</button>' +
    '</div>' +
    '<div class="repo-detail" id="' + detailId + '"' + (open ? '' : ' hidden') + '>' +
    (desc ? '<p class="repo-desc">' + esc(desc) + '</p>' : '') +
    '<div class="repo-meta">' + tagChipsHTML(entry.tags) + metaBits.join('') + '</div>' +
    '<div class="repo-actions">' +
    '<button type="button" class="btn ghost sm" data-repo-action="archive" data-repo-key="' + key + '">' + (entry.archived ? '↩ 꺼내기' : '🗂 숨기기') + '</button>' +
    '<button type="button" class="btn soft sm" data-repo-action="import" data-repo-key="' + key + '">📥 보관함에 저장</button>' +
    rosterButtonHTML(r.quiz, 'repo:' + r.key) +
    '<button type="button" class="btn soft sm repo-qr-btn" data-repo-action="qr" data-repo-key="' + key + '" aria-label="' + esc(r.title) + ' 반복 모드 QR 코드" title="반복 모드 QR 코드 · 바로 입장 링크">📲 QR</button>' + // v1.8.3
    '</div>' +
    '</div>' +
    '</div>';
}

function loadLibrary() {
  const raw = readJson(localStorage.getItem(LIBRARY_KEY));
  return buildLibraryFromRaw(raw);
}
function saveLibrary() {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify({ version: 1, activeId: library.activeId, quizzes: library.quizzes }));
  } catch (e) {}
}
function writeActiveQuizKey() {
  try { localStorage.setItem(QUIZ_KEY, JSON.stringify(state.quiz)); } catch (e) {}
}
// 지금 편집 중인 state.quiz 를 보관함의 현재 퀴즈 항목에 반영
function persistActiveQuiz() {
  const item = library.quizzes.find(function (q) { return q.id === library.activeId; });
  if (!item) return;
  item.title = state.quiz.title || '제목 없음';
  item.description = state.quiz.description || '';
  item.grade = state.quiz.grade || '';
  item.difficulty = state.quiz.difficulty || '';
  item.subject = state.quiz.subject || '';
  item.tags = parseTags(state.quiz.tags);
  item.questions = clone(state.quiz.questions || []);
  item.updatedAt = Date.now();
  saveLibrary();
}

async function initLibrary() {
  const loaded = loadLibrary();
  if (loaded.quizzes.length) {
    library.quizzes = loaded.quizzes;
    library.activeId = loaded.activeId || library.quizzes[0].id;
  } else {
    // 예전 버전의 단일 저장 퀴즈(quizkiz.quiz.v1)를 자동으로 이전
    let quiz = null;
    const singleRaw = localStorage.getItem(QUIZ_KEY);
    if (singleRaw) {
      try {
        const nq = normalizeQuiz(JSON.parse(singleRaw));
        if (nq.questions.length) quiz = nq;
      } catch (e) { console.warn('저장된 퀴즈를 읽지 못했어요', e); }
    }
    if (!quiz) quiz = await loadDefaultQuiz(); // 첫 사용자에게 샘플 퀴즈 제공
    const item = makeQuizItem(quiz);
    library.quizzes = [item];
    library.activeId = item.id;
  }
  const active = library.quizzes.find(function (q) { return q.id === library.activeId; }) || library.quizzes[0];
  library.activeId = active.id;
  state.quiz = quizFromItem(active);
  saveLibrary();
  writeActiveQuizKey();
}

function switchActiveQuiz(id) {
  const item = library.quizzes.find(function (q) { return q.id === id; });
  if (!item) return false;
  if (library.activeId === id) return true;
  flushEditorSave(); // 지금 퀴즈의 편집 내용을 먼저 저장 (아직 이전 activeId 기준)
  library.activeId = id;
  state.quiz = quizFromItem(item);
  writeActiveQuizKey();
  saveLibrary();
  return true;
}

function createNewQuiz(openEditor) {
  flushEditorSave();
  const item = makeQuizItem({ title: '새 퀴즈', description: '', questions: [] });
  library.quizzes.push(item);
  library.activeId = item.id;
  state.quiz = quizFromItem(item);
  E.selectedId = null;
  writeActiveQuizKey();
  saveLibrary();
  renderHomeQuizInfo();
  renderLibraryPanel();
  if (openEditor) handleGo('editor');
  else toast('새 퀴즈를 만들었어요. 편집기에서 문제를 추가해 보세요!');
}

function duplicateLibraryQuiz(id) {
  const item = library.quizzes.find(function (q) { return q.id === id; });
  if (!item) return;
  const copy = makeQuizItem({
    title: (item.title || '퀴즈') + ' (복사본)',
    description: item.description || '',
    grade: item.grade, difficulty: item.difficulty, subject: item.subject, tags: item.tags,
    questions: clone(item.questions || []),
  });
  copy.title = copy.title.slice(0, 60);
  copy.questions.forEach(function (q) { q.id = 'q_' + uid(); });
  library.quizzes.push(copy);
  saveLibrary();
  renderLibraryPanel();
  toast('‘' + (item.title || '퀴즈') + '’을(를) 복제했어요.');
}

async function deleteLibraryQuiz(id) {
  const item = library.quizzes.find(function (q) { return q.id === id; });
  if (!item) return;
  const ok = await confirmDialog({
    title: '퀴즈를 삭제할까요?',
    message: '‘' + (item.title || '제목 없음') + '’ (' + (item.questions || []).length + '문제)을 보관함에서 삭제해요. 되돌릴 수 없어요.',
    okText: '삭제', cancelText: '취소',
  });
  if (!ok) return;
  library.quizzes = library.quizzes.filter(function (q) { return q.id !== id; });
  removeLibraryIdMarks(id); // v1.5: 즐겨찾기·아카이브 표시도 함께 정리
  if (library.activeId === id) {
    if (library.quizzes.length) {
      library.activeId = library.quizzes[0].id;
      state.quiz = quizFromItem(library.quizzes[0]);
    } else {
      const blank = makeQuizItem({ title: '새 퀴즈', description: '', questions: [] });
      library.quizzes.push(blank);
      library.activeId = blank.id;
      state.quiz = quizFromItem(blank);
    }
    writeActiveQuizKey();
    E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
  }
  saveLibrary();
  renderHomeQuizInfo();
  renderLibraryPanel();
  if (currentScreen === 'editor') renderEditorAll();
  toast('퀴즈를 삭제했어요.');
}

function importRepoQuiz(key) {
  const r = repoQuizzes.find(function (x) { return x.key === key; });
  if (!r) return;
  const item = makeQuizItem({ title: r.title || r.quiz.title, description: r.description || r.quiz.description, grade: r.quiz.grade || '', difficulty: r.quiz.difficulty || '', subject: r.quiz.subject || '', tags: r.quiz.tags || r.tags, questions: clone(r.quiz.questions) });
  item.questions.forEach(function (q) { q.id = 'q_' + uid(); });
  library.quizzes.push(item);
  saveLibrary();
  renderLibraryPanel();
  toast('‘' + (item.title || '퀴즈') + '’을(를) 내 보관함에 저장했어요! (' + item.questions.length + '문제)');
}

// 저장소(quizzes/index.json) 퀴즈 목록 불러오기 — GitHub에 파일을 올리면 자동으로 나타나요
async function loadRepoQuizzes() {
  repoQuizzes = [];
  try {
    const res = await fetch('quizzes/index.json', { cache: 'no-store' });
    if (!res.ok) return;
    const raw = await res.json();
    const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.quizzes) ? raw.quizzes : []);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const ent = list[i];
      let file = '', titleHint = '', descHint = '', idHint = ''; // v1.8.3: ?solo=<id> 매칭용
      if (typeof ent === 'string') file = ent;
      else if (ent && typeof ent === 'object') {
        file = String(ent.file || ent.path || ent.url || '');
        titleHint = String(ent.title || '');
        descHint = String(ent.description || '');
        idHint = String(ent.id || '');
      }
      if (!file) continue;
      const url = (/^(https?:)?\/\//i.test(file) || file.charAt(0) === '/') ? file : ('quizzes/' + file.replace(/^\.\//, ''));
      try {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) continue;
        const text = await r.text();
        const quiz = parseAndValidateQuizText(text);
        // v1.8.3: 퀴즈 JSON에 적힌 id(있으면)도 ?solo= 매칭 후보로 보관해요
        let rawId = '';
        try {
          const rawObj = JSON.parse(extractJsonText(text));
          const src = (rawObj && !Array.isArray(rawObj) && rawObj.quiz && typeof rawObj.quiz === 'object') ? rawObj.quiz : rawObj;
          rawId = String((src && src.id) || '').trim();
        } catch (e) { /* id 없음 */ }
        out.push({ key: 'repo_' + i, file: file, url: url, id: rawId || idHint, title: titleHint || quiz.title, description: descHint || quiz.description, quiz: quiz, questions: quiz.questions.length });
      } catch (e) { console.warn('저장소 퀴즈를 불러오지 못했어요:', file, e); }
    }
    repoQuizzes = out;
  } catch (e) { /* 저장소 퀴즈 없음 (file:// 등) */ }
}

function backupLibrary() {
  const payload = {
    app: 'quizkiz', type: 'library-backup', version: 1,
    exportedAt: new Date().toISOString(),
    activeId: library.activeId, quizzes: library.quizzes,
  };
  const d = new Date();
  const pad = function (n) { return String(n).padStart(2, '0'); };
  const stamp = '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes());
  downloadFile('quizkiz-library-' + stamp + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  toast('보관함 전체(' + library.quizzes.length + '개 퀴즈)를 JSON으로 백업했어요!');
}

async function restoreLibraryFromText(text) {
  const parsed = parseLibraryBackup(text);
  if (!parsed.kind) { toast('백업 파일을 읽지 못했어요. Quizkiz 보관함 백업 JSON인지 확인해 주세요.', 4200); return; }
  if (parsed.kind === 'backup') {
    const ok = await confirmDialog({
      title: '보관함을 백업 파일로 되돌릴까요?',
      message: '지금 보관함의 ' + library.quizzes.length + '개 퀴즈가 백업 파일의 ' + parsed.quizzes.length + '개 퀴즈로 바뀌어요.',
      okText: '되돌리기', cancelText: '취소',
    });
    if (!ok) return;
    library.quizzes = parsed.quizzes;
    const act = library.quizzes.find(function (q) { return q.id === parsed.activeId; }) || library.quizzes[0];
    library.activeId = act ? act.id : null;
    state.quiz = act ? quizFromItem(act) : { version: 1, title: '새 퀴즈', description: '', questions: [] };
    E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
    writeActiveQuizKey();
    saveLibrary();
    renderHomeQuizInfo();
    renderLibraryPanel();
    if (currentScreen === 'editor') renderEditorAll();
    toast('보관함을 백업 파일 내용으로 되돌렸어요! (' + library.quizzes.length + '개 퀴즈)');
  } else {
    const item = parsed.quizzes[0];
    library.quizzes.push(item);
    saveLibrary();
    renderLibraryPanel();
    toast('‘' + (item.title || '퀴즈') + '’을(를) 보관함에 새 퀴즈로 추가했어요! (' + item.questions.length + '문제)');
  }
}

function libFilteredView() {
  const entries = buildLibraryEntries();
  const libEntries = filterQuizEntries(entries.filter(function (e) { return e.kind === 'lib'; }), libUI);
  const repoEntries = filterQuizEntries(entries.filter(function (e) { return e.kind === 'repo'; }), libUI);
  return { entries: entries, libEntries: libEntries, repoEntries: repoEntries };
}

function libEmptyMessageHTML() {
  if (libUI.showArchived) return '아카이브에 숨긴 퀴즈가 없어요. 퀴즈 카드의 [🗂 아카이브(숨김)] 버튼으로 보관할 수 있어요.';
  const filtering = libUI.grade !== '전체' || libUI.subject !== '전체' || (libUI.tag && libUI.tag !== '전체') || String(libUI.query || '').trim();
  if (filtering) return '조건에 맞는 퀴즈가 없어요. 검색어나 필터를 바꿔 보세요.';
  return '아직 저장된 퀴즈가 없어요. [+ 새 퀴즈 만들기]로 시작해 보세요.';
}

// 필터·검색·정렬 결과만 다시 그려요 (검색창 포커스 유지)
function updateLibraryResults() {
  const root = $('#home-library');
  if (!root) return;
  const view = libFilteredView();
  const listEl = $('#library-list', root);
  if (listEl) {
    if (view.libEntries.length) {
      listEl.innerHTML = view.libEntries.map(function (e) {
        const item = library.quizzes.find(function (q) { return q.id === e.ref; });
        return libCardHTML(item, e);
      }).join('');
    } else {
      listEl.innerHTML = '<div class="empty-state">' + esc(libEmptyMessageHTML()) + '</div>';
    }
  }
  // v3.1.0: 저장소 퀴즈 목록은 「퀴즈 도서관」 메뉴(js/modules/library-catalog.js)로 옮겼어요
  const mergeBtn = $('#btn-lib-merge', root);
  if (mergeBtn) {
    libMergeIds = libMergeIds.filter(function (id) { return library.quizzes.some(function (q) { return q.id === id; }); });
    mergeBtn.disabled = libMergeIds.length !== 2;
    mergeBtn.textContent = '🔗 2개 합치기 (' + libMergeIds.length + '/2)';
  }
  const hint = $('#lib-result-hint', root);
  if (hint) hint.textContent = '표시 ' + view.libEntries.length + '개';
  const arcTab = $('#lib-archive-toggle', root);
  if (arcTab) {
    const archivedCount = view.entries.filter(function (e) { return e.archived; }).length;
    arcTab.textContent = '🗂 아카이브 보기 (' + archivedCount + ')';
  }
}

function renderLibraryPanel() {
  const root = $('#home-library');
  if (!root) return;
  const entries = buildLibraryEntries();
  const opts = libraryFilterOptions(entries);
  if (libUI.grade !== '전체' && opts.grades.indexOf(libUI.grade) < 0) libUI.grade = '전체';
  if (libUI.subject !== '전체' && opts.subjects.indexOf(libUI.subject) < 0) libUI.subject = '전체';
  const archivedCount = entries.filter(function (e) { return e.archived; }).length;

  const tagList = Array.from(new Set([].concat.apply([], entries.map(function (e) { return e.tags || []; })))).sort();
  if (libUI.tag && tagList.indexOf(libUI.tag) < 0) libUI.tag = '전체';

  const activeEl = document.activeElement;
  const wasSearch = !!(activeEl && activeEl.id === 'lib-search');
  const caret = (wasSearch && typeof activeEl.selectionStart === 'number') ? activeEl.selectionStart : null;

  root.innerHTML =
    '<div class="lib-head">' +
    '<div class="card-head-row"><h3>📚 내 퀴즈 <span class="pill-soft" id="library-count">' + library.quizzes.length + '개</span></h3>' +
    '<div class="lib-tools">' +
    '<button type="button" class="btn primary sm" id="btn-lib-new">＋ 새 퀴즈 만들기</button>' +
    '<button type="button" class="btn ghost sm" id="btn-lib-backup">📤 전체 백업</button>' +
    '<button type="button" class="btn ghost sm" data-roster="">👥 우리 반 이름</button>' +
    '<button type="button" class="btn ghost sm" id="btn-lib-merge" disabled>🔗 2개 합치기</button>' +
    '<label class="btn ghost sm file-btn">📂 복원<input type="file" id="lib-restore-input" accept=".json,application/json" hidden></label>' +
    '</div></div>' +
    '<p class="hint">내가 만든 퀴즈를 골라 <b>수업 형태(수업용 · 퀴즈런 · 혼자 복습) → 방 열기</b>로 바로 시작해요. (이 브라우저에 자동 저장)</p>' +
    '</div>' +
    '<div class="lib-filters" id="lib-filters">' +
    '<div class="lib-chip-row" role="group" aria-label="학년 필터"><span class="lib-chip-label">학년</span>' +
    libChipButtonHTML('data-lib-grade', '전체', libUI.grade) +
    opts.grades.map(function (g) { return libChipButtonHTML('data-lib-grade', g, libUI.grade); }).join('') +
    '</div>' +
    '<div class="lib-chip-row" role="group" aria-label="과목 필터"><span class="lib-chip-label">과목</span>' +
    libChipButtonHTML('data-lib-subject', '전체', libUI.subject) +
    opts.subjects.map(function (s) { return libChipButtonHTML('data-lib-subject', s, libUI.subject); }).join('') +
    '</div>' +
    (tagList.length ? '<div class="lib-chip-row" role="group" aria-label="태그 필터"><button type="button" class="btn ghost sm" id="btn-lib-tags" aria-expanded="' + !!libUI.tagOpen + '">🏷 태그' + (libUI.tag && libUI.tag !== '전체' ? ': ' + esc(libUI.tag) : '') + (libUI.tagOpen ? ' ▴' : ' ▾') + '</button>' +
      (libUI.tagOpen ? ['전체'].concat(tagList).map(function (t) { return libChipButtonHTML('data-lib-tagf', t, libUI.tag || '전체'); }).join('') : '') + '</div>' : '') +
    '<div class="lib-search-row">' +
    '<input type="search" id="lib-search" class="input lib-search" placeholder="🔍 제목·쪽수·키워드 검색 (예: 140, 풍습, 광복)" aria-label="퀴즈 검색" autocomplete="off" value="' + esc(libUI.query) + '">' +
    '<select id="lib-sort" class="input lib-sort" aria-label="정렬">' +
    '<option value="recent"' + (libUI.sort === 'recent' ? ' selected' : '') + '>최신순</option>' +
    '<option value="pages"' + (libUI.sort === 'pages' ? ' selected' : '') + '>쪽수순</option>' +
    '<option value="name"' + (libUI.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
    '</select>' +
    '</div>' +
    '<div class="lib-view-row">' +
    '<button type="button" class="lib-view-tab' + (!libUI.showArchived ? ' active' : '') + '" data-lib-view="all" aria-pressed="' + (!libUI.showArchived ? 'true' : 'false') + '">📚 전체 보기</button>' +
    '<button type="button" class="lib-view-tab' + (libUI.showArchived ? ' active' : '') + '" id="lib-archive-toggle" data-lib-view="archive" aria-pressed="' + (libUI.showArchived ? 'true' : 'false') + '">🗂 아카이브 보기 (' + archivedCount + ')</button>' +
    '<span class="lib-result-hint" id="lib-result-hint" aria-live="polite"></span>' +
    '</div>' +
    '</div>' +
    '<div class="library-list" id="library-list"></div>';

  // 이벤트는 root에 한 번만 달아요 (다시 그릴 때마다 onclick/oninput/onchange를 바꿔 끼워요)
  root.onclick = function (e) {
    const viewBtn = e.target.closest('[data-lib-view]');
    if (viewBtn) { libUI.showArchived = viewBtn.dataset.libView === 'archive'; renderLibraryPanel(); return; }
    const gradeBtn = e.target.closest('[data-lib-grade]');
    if (gradeBtn) { libUI.grade = gradeBtn.dataset.libGrade; renderLibraryPanel(); return; }
    const subjBtn = e.target.closest('[data-lib-subject]');
    if (subjBtn) { libUI.subject = subjBtn.dataset.libSubject; renderLibraryPanel(); return; }
    if (e.target.closest('#btn-lib-tags')) { libUI.tagOpen = !libUI.tagOpen; renderLibraryPanel(); return; }
    const tagBtn = e.target.closest('[data-lib-tagf]');
    if (tagBtn) { libUI.tag = tagBtn.dataset.libTagf; renderLibraryPanel(); return; }
    if (e.target.closest('#btn-lib-merge')) { mergeLibraryQuizzes(); return; }
    const libToggle = e.target.closest('[data-lib-toggle]');
    if (libToggle) {
      const lk = libToggle.dataset.libToggle;
      libExpandedKeys = repoAccordionToggle(libExpandedKeys, lk);
      updateLibraryResults();
      const again = root.querySelector('[data-lib-toggle="' + lk + '"]');
      if (again) again.focus();
      return;
    }
    if (e.target.closest('#btn-lib-new')) { createNewQuiz(true); return; }
    if (e.target.closest('#btn-lib-backup')) { backupLibrary(); return; }
    // v1.7: 저장소 퀴즈 아코디언 — 제목 줄을 누르면 상세가 펼쳐지고/접혀요 (여러 줄 동시에 OK · 버튼 클릭은 여기서 처리)
    const repoToggle = e.target.closest('[data-repo-toggle]');
    if (repoToggle) {
      const tk = repoToggle.dataset.repoToggle;
      repoExpandedKeys = repoAccordionToggle(repoExpandedKeys, tk);
      updateLibraryResults();
      const again = root.querySelector('[data-repo-toggle="' + tk + '"]');
      if (again && typeof again.focus === 'function') { try { again.focus(); } catch (err) {} }
      return;
    }
    const repoBtn = e.target.closest('[data-repo-action]');
    if (repoBtn) {
      const key = repoBtn.dataset.repoKey;
      const action = repoBtn.dataset.repoAction;
      const r = repoQuizzes.find(function (x) { return x.key === key; });
      if (!r) return;
      const favId = 'repo:' + r.file;
      if (action === 'import') { importRepoQuiz(key); return; }
      if (action === 'qr') { openSoloQrModal(r); return; } // v1.8.3: 반복 모드 전용 QR 모달
      if (action === 'fav') {
        const on = toggleFavoriteId(favId);
        toast(on ? '★ 즐겨찾기에 추가했어요 — 맨 위에 고정돼요.' : '즐겨찾기에서 뺐어요.');
        updateLibraryResults();
        return;
      }
      if (action === 'archive') {
        const on = toggleArchiveId(favId);
        toast(on ? '🗂 아카이브로 숨겼어요. [아카이브 보기]에서 언제든 꺼낼 수 있어요.' : '↩ 아카이브에서 꺼냈어요.');
        updateLibraryResults();
        return;
      }
      return;
    }
    const libBtn = e.target.closest('[data-lib-action]');
    if (libBtn) {
      const id = libBtn.dataset.libId;
      const action = libBtn.dataset.libAction;
      if (action === 'dup') { duplicateLibraryQuiz(id); return; }
      if (action === 'del') { deleteLibraryQuiz(id); return; }
      if (action === 'fav') {
        const on = toggleFavoriteId(id);
        toast(on ? '★ 즐겨찾기에 추가했어요 — 맨 위에 고정돼요.' : '즐겨찾기에서 뺐어요.');
        updateLibraryResults();
        return;
      }
      if (action === 'archive') {
        const on = toggleArchiveId(id);
        toast(on ? '🗂 아카이브로 숨겼어요. [아카이브 보기]에서 언제든 꺼낼 수 있어요.' : '↩ 아카이브에서 꺼냈어요.');
        updateLibraryResults();
        return;
      }
      if (action === 'class') {
        if (!switchActiveQuiz(id)) return;
        renderLibraryPanel(); renderHomeQuizInfo();
        if (window.QKStartQuizFlow) window.QKStartQuizFlow('class'); // v3.1.0: 퀴즈 선택 → 수업 형태(수업용·퀴즈런·혼자 복습) → 방 열기
        else { T.pickedMode = 'class'; handleGo('teacher'); }
        return;
      }
      if (action === 'solo') {
        if (!switchActiveQuiz(id)) return;
        renderLibraryPanel(); renderHomeQuizInfo();
        if (window.QKStartQuizFlow) window.QKStartQuizFlow('solo'); // v3.1.0: 수업 형태 화면에서 '혼자 복습'을 골라 둔 채로 열어요
        else { T.pickedMode = 'solo'; handleGo('teacher'); }
        return;
      }
      if (action === 'edit') {
        if (!switchActiveQuiz(id)) return;
        renderLibraryPanel(); renderHomeQuizInfo(); handleGo('editor'); return;
      }
    }
  };
  root.oninput = function (e) {
    if (e.target && e.target.id === 'lib-search') {
      libUI.query = e.target.value || '';
      updateLibraryResults();
    }
  };
  root.onchange = async function (e) {
    const mid = e.target && e.target.dataset.libMerge;
    if (mid) {
      libMergeIds = libMergeIds.filter(function (x) { return x !== mid; });
      if (e.target.checked) libMergeIds.push(mid);
      if (libMergeIds.length > 2) libMergeIds.shift(); // 최근에 고른 2개만
      updateLibraryResults();
      return;
    }
    if (e.target && e.target.id === 'lib-sort') {
      libUI.sort = e.target.value || 'recent';
      updateLibraryResults();
      return;
    }
    if (e.target && e.target.id === 'lib-restore-input') {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { const text = await f.text(); await restoreLibraryFromText(text); }
      catch (err) { toast('파일을 읽지 못했어요.'); }
      e.target.value = '';
    }
  };

  updateLibraryResults();

  if (wasSearch) {
    const inp = $('#lib-search', root);
    if (inp) {
      inp.focus();
      try { inp.setSelectionRange(caret, caret); } catch (e) {}
    }
  }
}

function renderEditorSwitcher() {
  const sel = $('#editor-quiz-switch');
  if (!sel) return;
  sel.innerHTML = library.quizzes.map(function (item) {
    return '<option value="' + esc(item.id) + '"' + (item.id === library.activeId ? ' selected' : '') + '>' +
      esc(item.title || '제목 없음') + ' · ' + (item.questions || []).length + '문제</option>';
  }).join('');
}

/* ───────────────────────── 홈 ───────────────────────── */
function bestKeyForQuiz() {
  return (state.quiz.title || 'quiz').trim() + '|' + state.quiz.questions.length;
}
function loadBests() {
  const b = readJson(localStorage.getItem(BEST_KEY));
  return (b && typeof b === 'object') ? b : {};
}
function getBest() { return loadBests()[bestKeyForQuiz()] || null; }
function saveBest(entry) {
  const b = loadBests();
  b[bestKeyForQuiz()] = entry;
  try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) {}
}

function renderHome() {
  renderHomeQuizInfo();
  renderLibraryPanel();
  // v3.1.0: 교사 홈 = 사이드바 3메뉴(홈·내 퀴즈·퀴즈 도서관) + 모듈러 홈 대시보드(js/modules/home-dashboard.js)
  if (typeof renderHomeDashboard === 'function') renderHomeDashboard();
  if (typeof renderLibraryCatalog === 'function') renderLibraryCatalog();
  const best = getBest();
  const chip = $('#home-solo-best');
  if (chip) chip.textContent = (best && best.score > 0) ? ('🏆 최고 점수 ' + fmtNum(best.score) + '점') : '아직 기록이 없어요';
}
function renderHomeQuizInfo() {
  const el = $('#home-quiz-info');
  if (!el) return;
  const q = state.quiz;
  el.innerHTML = '<span class="qi-icon" aria-hidden="true">📚</span>' +
    '<span class="qi-text">현재 퀴즈 <b>' + esc(q.title || '제목 없음') + '</b> · ' + q.questions.length + '문제</span>' +
    '<button type="button" class="btn tiny soft" data-go="editor">✏️ 편집하기</button>';
}