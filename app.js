/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · app.js  (Version 1.8.4) — 진입점(상태 · 라우터 · 전역 이벤트 · 부트 · 공개 API)
   ───────────────────────────────────────────────────────────────────
   · 홈 / 수업용(교사 진행) / 학생 참가 / 반복 모드 / 문제 편집기
   · v1.1: 2단계 문제 흐름(intro 설명 시간 → question 풀이), 상단 PIN 바,
     중간 참여, 🏆 현재 순위 보기, 하단 실시간 1~5등 바, 멀티 퀴즈 보관함
   · v1.2: 초1~고3 학년 · 5단계 난이도, 🎤 발표 도우미(캡슐 추첨),
     문제 유형 7종(선택형 4/5지 · OX · 선잇기형 · 서술형 · 빈칸형 · 발표형 · 순서형)
   · v1.3: AI 출제 문항 수 직접 입력(1~50), 선택형 보기 숫자 배지(1·2·3·4·5),
     제한 시간 기본 규칙(기본 30초 · 긴 문제 60초), Gemini 출제 최적화 프롬프트
   · v1.4: 빈칸형 * 개수 = 정답 글자 수(□□풍속), 선잇기형 부분 점수(맞은 쌍 비율),
     표준 YouTube 임베드(www.youtube.com/embed) + 직접 보기 링크,
     이미지 오류 처리 개선(빈 주소·지연 로드 오탐 방지), 혼자 반복에서 발표형 제외
   · v1.5: 보관함·저장소 퀴즈 정리 UX(학년·과목 칩, 검색·정렬, ★즐겨찾기, 아카이브),
     게임 모드 2종(스피드 레이스 · ⚡ 팀 파워업, 학생 답안당 1 write),
     게임 모드에서도 발표형(present) 자동 제외
   · v1.6: Firebase Realtime Database 실연결 + 교사 잠금 — 방 개설·진행은
     선생님 Google 계정 로그인 시에만(서버 규칙 검증), 학생은 PIN+닉네임만으로 참가
   · v1.7: 선택형 보기 1열(가로형 한 줄씩) 배치, 배경음악 랜덤 10곡(Web Audio 신디사이저 ·
     상단 ON/OFF · ⏭ 다음 곡 · 곡 이름 표시), 저장소 퀴즈 목록 제목만 표시(아코디언 펼치기)
   · v1.8: 반복 모드 🏆 우리 반 TOP 10 랭킹 · OX 버튼 O/X 단순화 · 교사 잠금 이메일 숨김(서버 규칙만),
     발표 도우미 click 버그 수정 · 레이스(설명 없이 3·2·1 출발 ·
     경마식 추격 트랙 · ① 코인 러너 8초(바닥+공중 코인·가시 스턴) · ② 3레인 레이저 피하기(결과 1회 write) ·
     하위 20% 역전 보상/황금 스프링 · 레이스 순위·MVP 분리 시상식) · 조합형 인형 아바타(avatars.js 20×20×20+색 10)
   · v2.4.0: 4배 오일파스텔 스티커 아바타 80/80/80 — 캐릭터 80(남20·여20·동물40) + 악세서리 80 + 코스튬 80
     = 524,880 조합(assets/avatars/v2, manifest.json 앵커 · avatars.js 3층 레이어 합성). 입장 화면
     👦 남자·👧 여자·🐾 동물 3칩 + 🎲 다시 뽑기, 교사 ON 이면 꾸미기(기본 옷 착용 원칙) · 저장은 문자열 `v2:boy-03:cos-12:acc-05`
   · v1.8.1: 귀여운 2D 캐릭터 아바타 12종 × 배경 링 10색(120가지, assets/avatars/*.webp) + 거대 로봇 일러스트,
     🪙 코인 러너를 「가시를 피해서」 엔진 그대로 이식(코요테 타임·입력 버퍼·홀드 연속 점프 · △/△△/△△△ 가시 ·
     벽 올라타기/옆면 충돌 · 초록 자동 점프 발판 · 노랑 더블 점프 구슬 · 쨍그랑 파편+스턴 · 아바타 바운스/스트레치/스쿼시)
   · v1.8.2: 단일 파일(9,503줄)을 기능별 모듈 js/*.js 로 분리(순수 리팩토링 · 동작·UI·CSS·데이터 변경 0) —
     js/utils · audio · quiz-data · firebase-sync · library · solo-and-choices · teacher-live ·
     race-mode · coin-runner · student · editor (이 파일은 상태·라우터·전역 이벤트·부트·window.Quizkiz)
   · v1.8.3: 반복 모드 전용 📲 QR 코드(저장소 공식 퀴즈만 · api.qrserver.com 280×280 · 퀴즈 제목 · 링크 복사 ·
     QR 이미지 저장(CORS 실패 시 새 탭 안내) · Esc/배경 클릭 닫기 · 보관함 전용 퀴즈는 친절 안내) ·
     ?solo=<저장소 퀴즈 id> 바로 입장 — 홈을 거치지 않고 반복 모드 즉시 진입(발표형 자동 제외 ·
     보관함에 자동 저장 후 활성 퀴즈로 · 없는 id면 안내 토스트 후 홈 · TOP 10 랭킹 기존과 동일)
   · v1.8.4: 실시간 수업 학생 화면 홈 버튼·이탈 경로 제거(입장·대기·풀이·피드백·미니게임·최종 결과 · 로고 클릭 잠금),
     반복 모드(?solo=) 학생 전용 모드(SO.studentShareMode — 시작·진행·피드백·결과에서 관리자성 설정·QR·홈 숨김 ·
     교사 QR 모달에 「문제 순서 섞기 &sq=1 · 답안지 섞기 &sc=1」 옵션 · 학생에게 자동 적용 · 교사 미리보기는 그대로)
   · 실시간 동기화: Firebase Realtime Database(설정 시) 또는
     로컬 데모 모드(BroadcastChannel + localStorage)
   · Web Audio 5단계 배경음악 + 효과음, CSV(UTF-8 BOM), 포디움·컨페티
   · v3.1.0: 교사 사이드바 3메뉴(홈 · 내 퀴즈 · 퀴즈 도서관) + 모듈러 홈 대시보드(관리자 카드 조립) · 🏃 퀴즈런(로봇 제거 · 1등 기준 카메라 스크롤 · 레인 분산 · 오답 1.5초 정답 표시) · {학생N} 셔플 백
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ───────────────────────── 상태 ───────────────────────── */
let settings = Object.assign({}, DEFAULT_SETTINGS);
const state = { quiz: { version: 1, title: APP_NAME + ' 퀴즈', description: '', questions: [] } };

let currentScreen = 'home';
let authRole = 'pending'; // v1.9: 'teacher' | 'student' — 입구 B (비로그인 / = 학생 참가 화면만)
let adapter = null;
let adapterMode = 'local';
let adapterReady = null;
let toastTimer = null;

// 교사(수업용)
const T = {
  pin: null, hostId: null, room: null, unsub: null, viewKey: '',
  processed: {}, inFlight: new Set(), timerId: null, lastTickSec: null,
  autoRevealKey: null, busy: false, qrTimer: null, rankingOpen: false,
  gateOpen: false, authBusy: false, // v1.6: 교사 Google 로그인 게이트 상태
  gateDenied: false, // v1.8: Google 로그인은 됐지만 서버 규칙이 거절한 경우(선생님 계정 아님)
  pickedMode: 'class', authUser: null, // v1.8.4: 수업하기 모드 선택 화면 상태
  pickerCategory: 'class', // v1.9: 교사 홈 「수업하기」 3종 — 'class' | 'game' | 'solo'
  miniAdvancing: false, // v1.9: 로봇 추격 모드 미니게임 → 자동 다음 진행 중복 방지
  roundBusy: false, // v1.9: 라운드 경계 자동 전환 중복 방지
  gameMinutes: 0, // v1.9: 게임 모드 제한시간 (3~10분 · 교사 선택)
  raceFxKey: '', raceFxTimer: null,
};

// 학생
const S = {
  phase: 'join', pin: null, playerId: null, name: '', lastName: '',
  room: null, unsub: null, viewKey: '', timerId: null, answering: false,
  timeUpShown: false, lastSfxKey: null, podiumFxDone: false, roomClosedShown: false,
  sawPodium: false, draft: null, draftKey: '',
  // v1.8: 아바타 · 미니게임 상태
  avatar: null, avatarDraft: null, avatarChooseKnown: false,
  miniTimer: null, miniKey: '', miniDoneKey: '', miniLocal: null, coinGame: null, laserGame: null, spikeGame: null, miniCtl: null,
  leaderNote: '',
  practice: null, // v1.8.4: 🔁 반복 모드 방(mode: 'solo') 학생 풀이 상태
};

// 반복 모드
const SO = {
  phase: 'config', questions: [], idx: 0, score: 0, combo: 0, maxCombo: 0,
  correctCount: 0, answers: [], prevBest: null, newBest: false,
  timerId: null, questionStartedAt: 0, questionEndsAt: 0, lastTickSec: null,
  lastAnswered: null, draft: null,
  // v1.8: 우리 반 TOP 10 랭킹
  nickname: '', leader: { quizKey: '', rows: [], error: '', local: true, submitted: false, unsub: null, loading: false },
  // v1.8.4: ?solo= 링크·QR로 들어온 학생 전용 모드 · 교사 QR 옵션(sq/sc)
  studentShareMode: false, shareOpts: { shuffleQuestions: false, shuffleOptions: false },
  qrOpts: { sq: false, sc: false }, qrDataSrc: '',
};

// 편집기
const E = { selectedId: null, saveTimer: null };

// v1.2: 발표 도우미(캡슐 추첨) 상태
const PH = { allowRepeat: true, picked: new Set(), drawing: false, pressTimer: null, longFired: false, revealTimer: null, winner: null };

// 내 퀴즈 보관함(멀티 퀴즈) + 저장소 퀴즈
const library = { activeId: null, quizzes: [] };
let repoQuizzes = [];
let pinBarSig = '';
// v1.5: 보관함 정리 UX 상태 (필터·검색·정렬은 현재 화면에서만, 즐겨찾기·아카이브는 localStorage에 저장)
const libUI = { grade: '전체', subject: '전체', query: '', sort: 'recent', showArchived: false };
const libFavSet = new Set();
const libArchSet = new Set();
let repoExpandedKeys = []; // v1.7: 저장소 퀴즈 아코디언 — 펼친 key 목록 (기본 모두 접힘)

/* ───────────────────────── 토스트 · 모달 · 파일 ───────────────────────── */
function toast(msg, ms) {
  const root = $('#toast-root');
  if (!root) return;
  root.innerHTML = '<div class="toast">' + esc(msg) + '</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { root.innerHTML = ''; }, ms || 2800);
}

function confirmDialog(opts) {
  return new Promise(function (resolve) {
    const root = $('#modal-root');
    const title = opts.title || '확인';
    const message = opts.message || '';
    const okText = opts.okText || '확인';
    const cancelText = opts.cancelText || '취소';
    root.innerHTML =
      '<div class="modal-overlay" role="dialog" aria-modal="true">' +
      '<div class="modal-card"><h3>' + esc(title) + '</h3><p>' + esc(message) + '</p>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn ghost sm" data-modal="cancel">' + esc(cancelText) + '</button>' +
      '<button type="button" class="btn primary sm" data-modal="ok">' + esc(okText) + '</button>' +
      '</div></div></div>';
    let done = false;
    function cleanup(val) {
      if (done) return; done = true;
      root.innerHTML = '';
      document.removeEventListener('keydown', onKey);
      resolve(val);
    }
    function onKey(e) { if (e.key === 'Escape') cleanup(false); if (e.key === 'Enter') cleanup(true); }
    root.querySelector('[data-modal="cancel"]').onclick = function () { cleanup(false); };
    root.querySelector('[data-modal="ok"]').onclick = function () { cleanup(true); };
    root.querySelector('.modal-overlay').addEventListener('click', function (e) {
      if (e.target.classList.contains('modal-overlay')) cleanup(false);
    });
    document.addEventListener('keydown', onKey);
    root.querySelector('[data-modal="ok"]').focus();
  });
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
}

function copyText(text, okMsg) {
  function fallback() {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast(okMsg || '복사했어요!');
    } catch (e) { toast('복사하지 못했어요. 링크를 길게 눌러 직접 복사해 주세요.'); }
  }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(function () { toast(okMsg || '복사했어요!'); }, fallback);
  } else fallback();
}

function buildJoinUrl(pin) {
  try {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('join', pin);
    return url.toString();
  } catch (e) { return location.href + '?join=' + pin; }
}

/* ───────────────────────── 화면 전환 ───────────────────────── */
// v1.9 입구 B: 비로그인(학생) 입구 화면에서는 상단 교사용 바·메뉴를 숨기고 학생 참가 화면만 보여요
function syncEntryChrome() {
  const isEntry = currentScreen === 'student' && S.phase !== 'in' && authRole !== 'teacher';
  document.body.classList.toggle('student-entry', isEntry);
  const topbar = document.querySelector('.topbar');
  if (topbar) topbar.hidden = isEntry;
}

function showScreen(name) {
  currentScreen = name;
  document.body.classList.remove('booting'); // 첫 화면이 정해지기 전에는 아무 화면도 보이지 않아요
  $$('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
  document.body.dataset.screen = name;
  // v1.8.4: 학생 화면(실시간 수업 · ?solo= 학생 공유)에서는 상단 BGM·볼륨 컨트롤을 숨겨요 (교사 화면은 그대로)
  document.body.classList.toggle('student-locked', name === 'student' || (name === 'solo' && SO.studentShareMode));
  if (name !== 'teacher') { document.body.classList.remove('rc-board-on'); document.body.classList.remove('ac-board-on'); document.body.classList.remove('df-board-on'); }
  syncEntryChrome();
  window.scrollTo(0, 0);
  if (name !== 'teacher') dismissPresentOverlay();
  syncRoomPinBar();
  syncPresentHelper();
}

async function handleGo(target) {
  // v1.9 입구 B: 교사 메뉴·편집기·반복 모드 미리보기는 교사 로그인 상태에서만
  if ((target === 'teacher' || target === 'editor' || target === 'solo') && authRole !== 'teacher') {
    enterStudentJoin();
    return;
  }
  const ok = await leaveCurrentScreen(target);
  if (!ok) return;
  if (target === 'teacher') await enterTeacher();
  else if (target === 'student') enterStudentJoin();
  else if (target === 'solo') enterSolo();
  else if (target === 'editor') enterEditor();
  else goHome();
}

async function leaveCurrentScreen(next) {
  if (currentScreen === 'teacher' && T.pin) {
    if (next !== 'teacher') {
      const ok = await confirmDialog({
        title: '수업 방을 닫을까요?',
        message: '지금 방을 닫고 이동하면 학생 화면도 함께 닫혀요.',
        okText: '방 닫고 이동', cancelText: '계속 수업하기',
      });
      if (!ok) return false;
      await closeTeacherRoom();
    }
  } else if (currentScreen === 'student' && S.phase === 'in') {
    const ok = await confirmDialog({
      title: '참가를 그만둘까요?',
      message: '퀴즈 화면에서 나가요.', okText: '나가기', cancelText: '계속 풀기',
    });
    if (!ok) return false;
    const inLobby = !!(S.room && S.room.meta && S.room.meta.state === 'lobby');
    leaveStudent(inLobby);
  } else if (currentScreen === 'editor') {
    flushEditorSave();
  }
  if (currentScreen === 'solo') stopSoloTimer();
  audio.setSilent(false);
  audio.setBgmAllowed(true);
  return true;
}

function goHome() {
  // v3.1.0: 방이 열려 있으면(사이드바 메뉴를 보는 중) 타이머를 멈추지 않아요 — 🟢 진행 중 버튼으로 1초 복귀
  if (!(T.pin && T.room)) stopTeacherTimer();
  stopStudentTimer();
  if (typeof stopStudentPracticeTimer === 'function') stopStudentPracticeTimer();
  stopSoloTimer();
  audio.setSilent(false);
  audio.setBgmAllowed(true);
  // v1.9 입구 B: 교사 로그인 상태면 교사 홈(수업하기 · 퀴즈 저장소), 아니면 학생 참가 화면
  if (authRole === 'teacher') {
    showScreen('home');
    renderHome();
  } else {
    enterStudentJoin();
  }
}

/* ── v1.9: 교사 홈(수업하기 · 퀴즈 저장소) 진입 · 수업 종류 선택 ── */
async function enterTeacherHome() {
  showScreen('home');
  renderHome();
}

async function startTeacherCategory(cat) {
  if (authRole !== 'teacher') { enterStudentJoin(); return; }
  const c = (cat === 'game' || cat === 'solo') ? cat : 'class';
  T.pickerCategory = c;
  T.pickedMode = (c === 'game') ? 'race' : c;
  audio.sfx('pop');
  await enterTeacher();
}

// v1.9: 학생 입구 구석의 작은 「교사 로그인」 버튼 — Firebase면 Google 교사 로그인, 로컬 데모면 바로 교사 홈
async function entryTeacherLogin() {
  audio.sfx('pop');
  if (adapterMode === 'firebase' && adapter && adapter.teacherAuth) {
    let user = adapter.teacherAuth.currentUser();
    try { user = user || await adapter.teacherAuth.waitForUser(); } catch (e) {}
    if (isTeacherUser(user)) {
      authRole = 'teacher'; T.authUser = user;
      await enterTeacherHome();
      return;
    }
    T.authUser = user || null; T.gateOpen = true; T.gateDenied = false;
    showScreen('teacher');
    renderTeacherGate(user || null);
    return;
  }
  authRole = 'teacher';
  await enterTeacherHome();
}

// v1.9: 교사 로그인 여부 판정 (Firebase = Google 교사 계정 · 로컬 데모 = 로그인 없음 → 학생 입구로 시작)
async function resolveAuthRole() {
  if (adapterMode === 'firebase' && adapter && adapter.teacherAuth) {
    let user = adapter.teacherAuth.currentUser();
    try { user = await adapter.teacherAuth.waitForUser(); } catch (e) {}
    T.authUser = user || null;
    return isTeacherUser(user) ? 'teacher' : 'student';
  }
  return 'student';
}

function bindGlobalEvents() {
  // 첫 터치에서 오디오 잠금 해제
  document.addEventListener('pointerdown', function () { audio.unlock(); }, { passive: true });
  document.addEventListener('keydown', function () { audio.unlock(); });

  // v1.1: 순위 모달 닫기(Esc) · 설명 시간 [계속] 단축키(Space / Enter)
  document.addEventListener('keydown', function (e) {
    // v1.2: 발표자 추첨 오버레이가 떠 있으면 Esc / Space / Enter 로 바로 닫기
    if (PH.drawing && $('#present-overlay')) {
      if (e.key === 'Escape' || e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        dismissPresentOverlay();
      }
      return;
    }
    // v1.8.1: 코인 러너 PC 조작(Space/↑)은 startCoinRunner의 keydown 핸들러가 직접 처리해요
    // ("가시를 피해서" 이식 — 홀드 연속 점프·입력 버퍼·더블 점프 구슬)
    if (e.key === 'Escape' && T.rankingOpen) { closeRankingModal(); return; }
    if (currentScreen !== 'teacher' || !T.room || !T.room.meta || T.room.meta.state !== 'intro') return;
    if (T.rankingOpen) return;
    const modalRoot = $('#modal-root');
    if (modalRoot && modalRoot.innerHTML) return;
    const tag = (e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '');
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key !== ' ' && e.key !== 'Enter' && e.code !== 'Space') return;
    const btn = (e.target && e.target.closest) ? e.target.closest('button, a, label') : null;
    if (btn && !btn.closest('#btn-begin-question')) return; // 다른 버튼의 Enter/Space는 그 버튼에게
    e.preventDefault();
    beginSolving();
  });

  // 화면 이동 버튼
  document.addEventListener('click', function (e) {
    // v1.8: 학생 입장 화면 조합형 아바타 선택 (탭 · 부위 옵션 · 🎲 랜덤)
    if (onAvatarBuilderClick(e)) return;
    // v1.6: 교사 Google 로그인 게이트 · 교사 로그아웃
    if (e.target.closest('#btn-teacher-google')) { teacherGoogleSignIn(); return; }
    if (e.target.closest('#btn-teacher-signout')) { teacherSignOut(); return; }
    // v1.9: 학생 입구 구석의 작은 교사 로그인 버튼 · 교사 홈 「수업하기」 3종 선택
    if (e.target.closest('#btn-entry-teacher-login')) { entryTeacherLogin(); return; }
    const classCatBtn = e.target.closest('[data-class-cat]');
    if (classCatBtn) { startTeacherCategory(classCatBtn.dataset.classCat); return; }
    // v1.5: 교사 대기실 — 게임 모드 선택 · 팀 다시 섞기
    const modeBtn = e.target.closest('[data-teacher-mode]');
    if (modeBtn) { setTeacherMode(modeBtn.dataset.teacherMode); return; }
    if (e.target.closest('#btn-team-reshuffle')) { reshuffleTeams(); return; }
    // v1.1: 상단 PIN 바의 순위 보기 · 링크 복사 · 순위 모달 닫기
    if (e.target.closest('#room-pin-rank')) { openRankingModal(); return; }
    if (e.target.closest('#room-pin-copy')) {
      const p = T.pin || S.pin;
      if (p) copyText(buildJoinUrl(p), '학생 접속 링크를 복사했어요!');
      return;
    }
    if (e.target.closest('#ranking-close') || e.target.closest('#ranking-close-btn')) { closeRankingModal(); return; }
    if (e.target.classList && e.target.classList.contains('ranking-overlay')) { closeRankingModal(); return; }

    const goBtn = e.target.closest('[data-go]');
    if (goBtn) { handleGo(goBtn.dataset.go); return; }

    if (e.target.closest('#btn-solo-reveal')) { soloRevealPresent(); return; }
    // v1.8.4: 학생 공유 모드의 「처음부터 다시 풀기」
    if (e.target.closest('[data-solo-restart]')) { restartSoloFromStart(); return; }
    // v1.8.3: 반복 모드 화면 상단(시작 · 진행 · 피드백 헤더)의 📲 QR 버튼
    if (e.target.closest('[data-solo-qr]')) { openSoloQrForCurrent(); return; }

    if (e.target.closest('#present-helper')) return; // v1.8: 추첨은 #present-helper 자체 click 리스너가 처리해요

    const volBtn = e.target.closest('[data-bgm-level]');
    if (volBtn) { audio.unlock(); setSetting('bgmLevel', Number(volBtn.dataset.bgmLevel)); return; }

    // v1.7: 상단 BGM 알약 — ON/OFF 토글 · ⏭ 다음 곡
    if (e.target.closest('#bgm-toggle')) { toggleBgm(); return; }
    if (e.target.closest('#bgm-next')) { audio.unlock(); audio.next(); syncBgmPill(); return; }
    // v1.8.4: 수업하기 모드 선택 화면 기본 설정의 배경음악 ON/OFF · ⏭ 다음 곡
    if (e.target.closest('#picker-bgm-toggle')) { toggleBgm(); return; }
    if (e.target.closest('#picker-bgm-next')) { audio.unlock(); audio.next(); syncBgmPill(); return; }

    const thumb = e.target.closest('.yt-thumb');
    if (thumb) {
      const card = thumb.closest('.yt-card');
      if (!card) return;
      const id = card.dataset.ytId;
      const start = Number(card.dataset.ytStart) || 0;
      const end = Number(card.dataset.ytEnd) || 0;
      if (!id) return;
      const watchUrl = youtubeWatchUrl(id, start);
      card.innerHTML = '<div class="yt-frame"><iframe src="' + esc(youtubeEmbedSrc(id, start, end)) + '" title="유튜브 영상" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe></div>' +
        '<div class="yt-watch-row"><a class="yt-watch-link" href="' + esc(watchUrl) + '" target="_blank" rel="noopener noreferrer">▶ 유튜브에서 직접 보기 ↗</a></div>';
      return;
    }

    const tile = e.target.closest('.answer-tile[data-choice]');
    if (tile && !tile.disabled) {
      const choice = Number(tile.dataset.choice);
      if (tile.closest('#solo-root')) { answerSolo(choice); return; }
      if (tile.closest('#student-root')) {
        // v1.8.4: 🔁 반복 모드 방 — 즉시 채점 피드백
        if (isStudentPractice()) { answerPracticeChoice(choice); return; }
        // v3.9.0: 🍰 별빛 디저트 디펜스 — 보기 선택
        if (typeof isDefenseActive === 'function' && isDefenseActive()) { defenseSubmitPayload({ choice: choice }); return; }
        // v2.3.0: 🏃 퀴즈런 개인 자유 속도 — 내 문제에 바로 답하기
        if (typeof isAcornActive === 'function' && isAcornActive()) { acornSubmitPayload({ choice: choice }); return; }
        if (typeof isRaceFreeActive === 'function' && isRaceFreeActive()) { raceFreeSubmitPayload({ choice: choice }); return; }
        submitStudentAnswer({ choice: choice }); return;
      }
    }

    // v1.2: 선잇기 · 순서형 · 주관식 제출
    if (handleAnswerAreaClick(e)) return;
  });

  // v1.2: 주관식 입력 → 제출 버튼 활성화 + Enter 제출
  document.addEventListener('input', function (e) {
    const t = e.target;
    if (!t || t.id !== 'answer-text-input') return;
    const stuRoot = t.closest('#student-root');
    const soloRoot = t.closest('#solo-root');
    const root = stuRoot || soloRoot;
    if (!root) return;
    // v1.8.4: 🔁 반복 모드 방 — 주관식 입력은 연습 초안에 저장
    if (stuRoot && isStudentPractice()) {
      const pq = practiceCurrentQuestion();
      if (pq && (pq.type === 'short' || pq.type === 'blank')) { const d = practiceDraftFor(pq); d.text = t.value; }
      const pbtn = root.querySelector('#btn-answer-submit');
      if (pbtn) pbtn.disabled = !t.value.trim();
      return;
    }
    const qIdxNow = stuRoot
      ? (typeof studentActiveQIndex === 'function' ? studentActiveQIndex() : (S.room && S.room.meta ? S.room.meta.qIndex : 0))
      : SO.idx;
    const q = stuRoot
      ? (S.room && S.room.meta && S.room.quiz ? quizQuestionAt(S.room, qIdxNow) : null)
      : SO.questions[SO.idx];
    if (q && (q.type === 'short' || q.type === 'blank')) {
      if (soloRoot) { const d = soloDraftFor(q); d.text = t.value; }
      else { const d = getStudentDraft(qIdxNow, q); d.text = t.value; }
    }
    const btn = root.querySelector('#btn-answer-submit');
    if (btn) btn.disabled = !t.value.trim();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    const t = e.target;
    if (!t || t.id !== 'answer-text-input') return;
    const stuRoot = t.closest('#student-root');
    const soloRoot = t.closest('#solo-root');
    if (!stuRoot && !soloRoot) return;
    e.preventDefault();
    const btn = (stuRoot || soloRoot).querySelector('#btn-answer-submit');
    if (btn && !btn.disabled) handleAnswerSubmit(soloRoot ? 'solo' : (stuRoot && isStudentPractice() ? 'practice' : 'student'));
  });

  document.addEventListener('change', function (e) {
    const tg = e.target.closest('[data-toggle]');
    if (tg) { setSetting(tg.dataset.toggle, tg.checked); }
  });

  // 홈으로(브랜드) — v1.8.4: 실시간 수업 학생 화면 · 학생 공유 반복 모드에서는 홈 이동을 막아요
  const brand = $('#brand-btn');
  if (brand) brand.addEventListener('click', function () {
    if (isStudentLockedScreen()) { toast(studentLockedMessage()); return; }
    if (authRole !== 'teacher') { enterStudentJoin(); return; }
    handleGo('home');
  });

  // 편집기 정적 요소
  const quizTitle = $('#editor-quiz-title');
  if (quizTitle) quizTitle.addEventListener('input', function () { state.quiz.title = quizTitle.value; scheduleSaveQuiz(); });
  const quizTags = $('#editor-quiz-tags');
  if (quizTags) quizTags.addEventListener('input', function () { state.quiz.tags = parseTags(quizTags.value); scheduleSaveQuiz(); });
  const quizDesc = $('#editor-quiz-desc');
  if (quizDesc) quizDesc.addEventListener('input', function () { state.quiz.description = quizDesc.value; scheduleSaveQuiz(); });
  const gradeSel = $('#editor-quiz-grade');
  if (gradeSel) gradeSel.addEventListener('change', function () { state.quiz.grade = gradeSel.value; scheduleSaveQuiz(); });
  const diffSel = $('#editor-quiz-difficulty');
  if (diffSel) diffSel.addEventListener('change', function () { state.quiz.difficulty = diffSel.value; scheduleSaveQuiz(); });
  const importEl = $('#editor-import');
  if (importEl) importEl.addEventListener('change', handleImportFile);
  const exportBtn = $('#editor-export');
  if (exportBtn) exportBtn.addEventListener('click', exportQuizJSON);
  const sampleBtn = $('#editor-sample');
  if (sampleBtn) sampleBtn.addEventListener('click', restoreSampleQuiz);
  const startClassBtn = $('#editor-start-class');
  if (startClassBtn) startClassBtn.addEventListener('click', function () { flushEditorSave(); handleGo('teacher'); });

  // AI 출제 통로
  const copyPromptBtn = $('#btn-copy-ai-prompt');
  if (copyPromptBtn) copyPromptBtn.addEventListener('click', copyAiPrompt);
  // v1.3: 문항 수 빠른 선택(5/10/15) + 직접 입력(1~50)
  const aiCountInput = $('#ai-count-custom');
  if (aiCountInput) {
    aiCountInput.addEventListener('input', function () { syncAiCountUI(); });
    aiCountInput.addEventListener('change', function () { readAiCount(); });
    aiCountInput.addEventListener('blur', function () { readAiCount(); });
    aiCountInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); readAiCount(); }
    });
    syncAiCountUI();
  }
  $$('[data-ai-count]').forEach(function (btn) {
    btn.addEventListener('click', function () { setAiCount(Number(btn.dataset.aiCount)); });
  });
  const openPasteBtn = $('#btn-open-paste');
  if (openPasteBtn) openPasteBtn.addEventListener('click', openAiPasteModal);
  const importAiEl = $('#editor-import-ai');
  if (importAiEl) importAiEl.addEventListener('change', handleImportFile);
  const promptDocBtn = $('#btn-download-prompt-md');
  if (promptDocBtn) promptDocBtn.addEventListener('click', downloadPromptDoc);

  const editorList = $('#editor-list');
  if (editorList) editorList.addEventListener('click', function (e) {
    const item = e.target.closest('.editor-item');
    if (!item) return;
    flushEditorSave();
    E.selectedId = item.dataset.eid;
    renderEditorList();
    renderEditorForm();
  });
  const editorAdd = $('#editor-add');
  if (editorAdd) editorAdd.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-add-question]');
    if (!btn) return;
    flushEditorSave();
    addQuestion(btn.dataset.addQuestion);
  });
  const editorForm = $('#editor-form');
  if (editorForm) {
    editorForm.addEventListener('input', onEditorFormInput);
    editorForm.addEventListener('change', onEditorFormChange);
    editorForm.addEventListener('click', onEditorFormClick);
  }

  // v1.1: 편집기의 보관함 퀴즈 전환기
  const edSwitch = $('#editor-quiz-switch');
  if (edSwitch) edSwitch.addEventListener('change', function () {
    const targetId = edSwitch.value;
    flushEditorSave();
    if (!switchActiveQuiz(targetId)) return;
    E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
    renderEditorAll();
    renderHomeQuizInfo();
    renderLibraryPanel();
    toast('보관함에서 퀴즈를 바꿨어요.');
  });
}

// v1.8.4: 학생 화면 잠금 — ?join=PIN · ?pin=PIN · 홈의 「학생 참가」로 들어온 학생 모드 전체
// (상단 Quizkiz 로고를 눌러도 홈으로 나가지 못해요 · 교사 화면은 그대로)
function isStudentLockedScreen() {
  if (currentScreen === 'student') return true;
  if (currentScreen === 'solo' && SO.studentShareMode) return true;
  return false;
}
function studentLockedMessage() {
  if (currentScreen === 'solo') return '반복 학습 중에는 나갈 수 없어요.';
  return '수업 중에는 나갈 수 없어요.';
}

function handleUrlJoin() {
  const params = new URLSearchParams(location.search);
  const pin = String(params.get('join') || params.get('pin') || '').replace(/\D/g, '');
  if (/^\d{4,6}$/.test(pin)) enterStudentJoin(pin);
}

/* ───────────────────────── 부트 ───────────────────────── */
async function boot() {
  settings = loadSettings();
  audio.setLevel(settings.bgmLevel);
  ensurePresentHelper();
  bindGlobalEvents();
  renderVolumeControls();
  syncSettingsUI();
  window.addEventListener('resize', function () { drawMatchLines(); });

  // v3.2.0: ?game=arcade · ?game={id} — 로그인·교사 화면 없이 아이들 전용 공유 오락실
  if (window.QKArcade && window.QKArcade.tryBoot && window.QKArcade.tryBoot()) return;

  adapterReady = initAdapter();
  await adapterReady;
  loadLibraryUIState(); // v1.5: ★ 즐겨찾기 · 🗂 아카이브 목록 불러오기
  await initLibrary();
  await loadRepoQuizzes();
  // v1.8.3: ?solo=<저장소 퀴즈 id> 로 열면 홈을 거치지 않고 바로 반복 모드로 들어가요 (없는 id면 안내 토스트 후 홈)
  const soloId = soloParamFromUrl();
  if (soloId !== null && openSoloFromUrl(soloId)) return;
  // v1.9 입구 B: 비로그인으로 / 에 들어오면 학생 참가 화면만, 교사 로그인 상태면 교사 홈(수업하기 · 퀴즈 저장소)
  authRole = await resolveAuthRole();
  // v1.6: 교사 Google 로그인 상태가 바뀌면(리디렉션 로그인 포함) 화면을 다시 판단해요
  if (adapter && adapter.teacherAuth) {
    try {
      adapter.teacherAuth.onAuthChange(function (user) {
        if (T.authBusy) return;
        const isT = isTeacherUser(user);
        if (isT && authRole !== 'teacher') {
          authRole = 'teacher'; T.authUser = user;
          if (!T.pin && currentScreen === 'teacher') enterTeacherHome();
        } else if (!isT && authRole === 'teacher') {
          authRole = 'student'; T.authUser = null;
          if (!T.pin && (currentScreen === 'home' || currentScreen === 'teacher')) enterStudentJoin();
        }
      });
    } catch (e) { console.warn('교사 로그인 상태 감지 실패', e); }
  }
  if (authRole === 'teacher') { showScreen('home'); renderHome(); }
  else { enterStudentJoin(); }
  handleUrlJoin();
}

// 테스트/디버깅용 최소 공개
window.Quizkiz = {
  parseYoutube: parseYoutube,
  parseYoutubeTime: parseYoutubeTime,
  normalizeQuiz: normalizeQuiz,
  normalizeQuestion: normalizeQuestion,
  buildActiveQuestions: buildActiveQuestions,
  computeRanking: computeRanking,
  buildResultsCSV: buildResultsCSV,
  csvCell: csvCell,
  extractJsonText: extractJsonText,
  parseAndValidateQuizText: parseAndValidateQuizText,
  buildAiPrompt: buildAiPrompt,
  toUniversalQuiz: toUniversalQuiz,
  top5Items: top5Items,
  parseLibraryBackup: parseLibraryBackup,
  buildLibraryFromRaw: buildLibraryFromRaw,
  makeQuizItem: makeQuizItem,
  // v1.2
  GRADES: GRADES,
  DIFFICULTIES: DIFFICULTIES,
  // v1.3
  CHOICE_STYLES: CHOICE_STYLES,
  AI_COUNT_MIN: AI_COUNT_MIN,
  AI_COUNT_MAX: AI_COUNT_MAX,
  TYPE_LABELS: TYPE_LABELS,
  detectQuestionType: detectQuestionType,
  transformBlankPrompt: transformBlankPrompt,
  filledBlankText: filledBlankText,
  normAnswerText: normAnswerText,
  answerTextMatches: answerTextMatches,
  gradeAnswer: gradeAnswer,
  correctAnswerLabel: correctAnswerLabel,
  formatAnswerText: formatAnswerText,
  isScorable: isScorable,
  toggleSequence: toggleSequence,
  // v1.4
  blankStarGroups: blankStarGroups,
  blankCountInfo: blankCountInfo,
  blankCountStatusHTML: blankCountStatusHTML,
  matchPairStats: matchPairStats,
  matchPairReview: matchPairReview,
  matchReviewHTML: matchReviewHTML,
  gradeDetail: gradeDetail,
  matchPartialPoints: matchPartialPoints,
  isPartialRecord: isPartialRecord,
  buildSoloQuestions: buildSoloQuestions,
  safeImageUrl: safeImageUrl,
  youtubeEmbedSrc: youtubeEmbedSrc,
  youtubeWatchUrl: youtubeWatchUrl,
  mediaHTML: mediaHTML,
  // v1.5: 보관함 정리 UX
  LIB_FAV_KEY: LIBRARY_FAV_KEY,
  LIB_ARCHIVE_KEY: LIBRARY_ARCH_KEY,
  SUBJECT_ORDER: SUBJECT_ORDER,
  parsePageRange: parsePageRange,
  detectGrade: detectGrade,
  detectSubject: detectSubject,
  libraryFilterOptions: libraryFilterOptions,
  filterQuizEntries: filterQuizEntries,
  loadLibraryUIState: loadLibraryUIState,
  isFavoriteId: isFavoriteId,
  isArchivedId: isArchivedId,
  toggleFavoriteId: toggleFavoriteId,
  toggleArchiveId: toggleArchiveId,
  // v1.5: 게임 모드 (present 제외 · 스피드 레이스 · 팀 파워업)
  TEACHER_MODES: TEACHER_MODES,
  normalizeTeacherMode: normalizeTeacherMode,
  quizModeInfo: quizModeInfo,
  buildGameQuestions: buildGameQuestions,
  buildModeQuestions: buildModeQuestions,
  RACE_FINISH: RACE_FINISH,
  RACE_BOOSTER_TILES: RACE_BOOSTER_TILES,
  RACE_MAX_MOVE: RACE_MAX_MOVE,
  RACE_MIN_MOVE: RACE_MIN_MOVE,
  raceBaseMove: raceBaseMove,
  raceBoosterTileHit: raceBoosterTileHit,
  computeRaceMove: computeRaceMove,
  racePositionsBefore: racePositionsBefore,
  raceAutoBoostSet: raceAutoBoostSet,
  computeRaceState: computeRaceState,
  TEAM_DEFS: TEAM_DEFS,
  TEAM_CATCHUP_EVERY: TEAM_CATCHUP_EVERY,
  TEAM_CATCHUP_RATIO: TEAM_CATCHUP_RATIO,
  teamCountFor: teamCountFor,
  computeTeamAssignment: computeTeamAssignment,
  nextTeamSeed: nextTeamSeed,
  computeTeamState: computeTeamState,
  // v1.6: Firebase 실연결 · 교사 Google 로그인 잠금
  isTeacherUser: isTeacherUser,
  isPermissionDeniedError: isPermissionDeniedError,
  // v1.8: 반복 모드 TOP 10 랭킹 · 레이스 · 아바타
  LEADER_MAX: LEADER_MAX,
  LEADER_MAX_SCORE: LEADER_MAX_SCORE,
  leaderboardQuizKey: leaderboardQuizKey,
  leaderNameKey: leaderNameKey,
  sanitizeLeaderEntry: sanitizeLeaderEntry,
  leaderboardRowsFromMap: leaderboardRowsFromMap,
  leaderboardLocalRead: leaderboardLocalRead,
  leaderboardLocalMerge: leaderboardLocalMerge,
  leaderEntryString: leaderEntryString,
  parseLeaderEntry: parseLeaderEntry,
  coinResultString: coinResultString,
  laserResultString: laserResultString,
  parseMiniResult: parseMiniResult,
  LAUNCH_MS: LAUNCH_MS,
  COIN_RUNNER_MS: COIN_RUNNER_MS,
  COIN_BOOST_PER: COIN_BOOST_PER,
  COIN_MAX_BOOST: COIN_MAX_BOOST,
  LASER_BOOST_PER: LASER_BOOST_PER,
  LASER_LANES: LASER_LANES,
  LASER_LEAD_MS: LASER_LEAD_MS,
  LASER_FIRE_MS: LASER_FIRE_MS,
  LASER_GAP_MS: LASER_GAP_MS,
  LASER_CYCLE_MS: LASER_CYCLE_MS,
  LASER_WARN_MS: LASER_WARN_MS,
  LASER_SHOTS: LASER_SHOTS,
  LASER_TOTAL_MS: LASER_TOTAL_MS,
  ROCKET_BOOST: ROCKET_BOOST,
  GOLDEN_JUMP: GOLDEN_JUMP,
  BOTTOM_RATIO: BOTTOM_RATIO,
  raceV18LaserAfter: raceV18LaserAfter,
  raceV18LaserPlan: raceV18LaserPlan,
  raceV18BottomSet: raceV18BottomSet,
  computeRaceV18: computeRaceV18,
  coinRunnerLevel: coinRunnerLevel,
  // v1.8.1: 「가시를 피해서」 이식 상수 (단위 테스트용)
  CR_COYOTE: CR_COYOTE,
  CR_BUFFER: CR_BUFFER,
  CR_AIR_HALF: CR_AIR_HALF,
  CR_JUMP_H: CR_JUMP_H,
  CR_MAX_COINS: CR_MAX_COINS,
  crPhys: crPhys,
  crRunSpeed: crRunSpeed,
  raceV18MiniKey: raceV18MiniKey,
  avatarShort: avatarShort,
  normalizePlayerAvatar: normalizePlayerAvatar,
  randomPlayerAvatar: randomPlayerAvatar,
  // v1.7: 배경음악 랜덤 10곡 · 저장소 아코디언
  QUIZ_BGM_TRACKS: QUIZ_BGM_TRACKS,
  bgmTrackLabel: bgmTrackLabel,
  bgmTrackIndexSafe: bgmTrackIndexSafe,
  pickRandomTrackIndex: pickRandomTrackIndex,
  repoAccordionToggle: repoAccordionToggle,
  isRepoExpanded: isRepoExpanded,
  // v1.8.3: 반복 모드 QR · ?solo= 바로 입장
  repoQuizId: repoQuizId,
  findRepoQuizById: findRepoQuizById,
  findRepoQuizForQuiz: findRepoQuizForQuiz,
  buildSoloDirectUrl: buildSoloDirectUrl,
  soloParamFromUrl: soloParamFromUrl,
  // v1.8.4: 반복 모드 QR 섞기 옵션 · 학생 공유 모드
  soloQrUrlWithOpts: soloQrUrlWithOpts,
  soloShareParamsFromUrl: soloShareParamsFromUrl,
  practiceGradeAnswer: practiceGradeAnswer,
  // v1.9: 퀴즈런 미니게임 선택 · 가시 피하기 4모드 · 4칸 레이저
  raceV19MiniPick: raceV19MiniPick,
  SPIKE_MODES: SPIKE_MODES,
  spikeMiniModeFor: spikeMiniModeFor,
  laserLaneAt: laserLaneAt,
  // v1.9: 게임 제한시간 · 라운드 수 · 무한 출제
  CHASE_MIN_MINUTES: CHASE_MIN_MINUTES,
  CHASE_MAX_MINUTES: CHASE_MAX_MINUTES,
  clampGameMinutes: clampGameMinutes,
  chaseRoundCountForMinutes: chaseRoundCountForMinutes,
  // v3.0.0 → v3.1.0: 퀴즈런 밸런스 · 1등 기준 카메라(무한 트랙) · 레인 분산 · 4개 부문 시상식
  CHASE_MOVE_MIN: CHASE_MOVE_MIN,
  CHASE_MOVE_MAX: CHASE_MOVE_MAX,
  CHASE_COIN_BOOST_PER: CHASE_COIN_BOOST_PER,
  CHASE_COIN_MAX_BOOST: CHASE_COIN_MAX_BOOST,
  CHASE_LASER_BOOST_PER: CHASE_LASER_BOOST_PER,
  RUN_LEADER_X: RUN_LEADER_X,
  RUN_SCROLL_SCALE: RUN_SCROLL_SCALE,
  RUN_MIN_X: RUN_MIN_X,
  RUN_METERS_PER_POS: RUN_METERS_PER_POS,
  RUN_SCROLL_PX_PER_POS: RUN_SCROLL_PX_PER_POS,
  runLeaderPos: runLeaderPos,
  runScreenX: runScreenX,
  runDistanceM: runDistanceM,
  runLaneTop: runLaneTop,
  runScrollPx: runScrollPx,
  runFinishX: runFinishX,
  chaseBaseMove: chaseBaseMove,
  chasePlayerStats: chasePlayerStats,
  computeChaseAwards: computeChaseAwards,
  computeChaseV19: computeChaseV19,
  computeChaseTotals: computeChaseTotals,
  quizQuestionAt: quizQuestionAt,
  // v3.1.0: {학생N} 셔플 백 · 퀴즈런 오답 1.5초 표시 · 수업 설정 기억
  rosterFill: (typeof rosterFill === 'function') ? rosterFill : null,
  rosterDrawMap: (typeof rosterDrawMap === 'function') ? rosterDrawMap : null,
  RF_FLASH_MS: (typeof RF_FLASH_MS !== 'undefined') ? RF_FLASH_MS : null,
  RF_WRONG_FLASH_MS: (typeof RF_WRONG_FLASH_MS !== 'undefined') ? RF_WRONG_FLASH_MS : null,
  raceFreeAnswerDelay: (typeof raceFreeAnswerDelay === 'function') ? raceFreeAnswerDelay : null,
  // v3.2.0: 미니게임 3등급 거리 부스터 · 통일 registry · 공유 오락실 · 아바타 1.1배
  QK_BOOST_PCT: (typeof QK_BOOST_PCT !== 'undefined') ? QK_BOOST_PCT : null,
  QK_BOOST_M: (typeof QK_BOOST_M !== 'undefined') ? QK_BOOST_M : null,
  qkBoostPct: (typeof qkBoostPct === 'function') ? qkBoostPct : null,
  qkBoostM: (typeof qkBoostM === 'function') ? qkBoostM : null,
  qkGameExact: (typeof qkGameExact === 'function') ? qkGameExact : null,
  qkGameByMiniKind: (typeof qkGameByMiniKind === 'function') ? qkGameByMiniKind : null,
  qkGameByKeyPrefix: (typeof qkGameByKeyPrefix === 'function') ? qkGameByKeyPrefix : null,
  qkBoostTierOfResult: (typeof qkBoostTierOfResult === 'function') ? qkBoostTierOfResult : null,
  qkBoostTierOfKey: (typeof qkBoostTierOfKey === 'function') ? qkBoostTierOfKey : null,
  qkQuizrunGames: (typeof qkQuizrunGames === 'function') ? qkQuizrunGames : null,
  qkQuizrunEnabledIds: (typeof qkQuizrunEnabledIds === 'function') ? qkQuizrunEnabledIds : null,
  qkQuizrunSetEnabled: (typeof qkQuizrunSetEnabled === 'function') ? qkQuizrunSetEnabled : null,
  qkQuizrunPick: (typeof qkQuizrunPick === 'function') ? qkQuizrunPick : null,
  qkStartRoomGame: (typeof qkStartRoomGame === 'function') ? qkStartRoomGame : null,
  qkRoomGameActive: (typeof qkRoomGameActive === 'function') ? qkRoomGameActive : null,
  QK_GAMES: (typeof QK_GAMES !== 'undefined') ? QK_GAMES : null,
  RUN_AVATAR_SCALE: (typeof RUN_AVATAR_SCALE !== 'undefined') ? RUN_AVATAR_SCALE : null,
  runAvatarSize: (typeof runAvatarSize === 'function') ? runAvatarSize : null,
  poopDropEl: (typeof poopDropEl === 'function') ? poopDropEl : null,
  POOP_SCALE: (typeof POOP_SCALE !== 'undefined') ? POOP_SCALE : null,
  ARCADE_BEST_KEY: (typeof QKArcade !== 'undefined' && QKArcade.BEST_KEY) || 'quizkiz.arcade.best.v1',
  version: APP_VERSION,
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();