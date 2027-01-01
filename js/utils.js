/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/utils.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김 · v1.8.4 버전 표시)
   ───────────────────────────────────────────────────────────────────
   · 공통 상수 · 유틸 · 채점 · 아바타 도우미 · YouTube/미디어
   · APP_VERSION·저장 키·기본 설정·학년/난이도·문제 유형 라벨·게임 모드 상수·샘플 퀴즈 폴백
   · $ / $$ / esc / clamp / uid / clone / 포맷 / 랜덤·seed(shuffleArray · mulberry32)
   · 문제 유형 판별·채점 (빈칸 · 선잇기 · 순서 · 서술 · OX) · 정답 라벨/포맷
   · 아바타 도우미 (avatars.js = window.QuizkizAvatars 연결) · YouTube 파서 · 이미지/영상 HTML
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ───────────────────────── 상수 & 유틸 ───────────────────────── */
const APP_VERSION = '3.10.3'; // v3.10.3: 실플레이 피드백 4건 — paper-toss 던지는 손 74° 대각선 스냅 · sneaky-bone ?/! 경고 확대·손 스프라이트 교체·명령 배너 삭제 · fly-swat 파리 속도 ×1.5·파리채 ×0.8·스윙 ×1.3 · frame-level/cat-umbrella 명령 배너 삭제 · v3.10.2: 불독·손 투명 WebP 스프라이트 4장 교체(sneaky-bone 불독 2종·손 · paper-toss 손) · v3.10.1: 🎮 미니게임 28종(악어 이빨·콧물 휴지·도화선 불기 삭제) · 5종 정밀 개선(고양이 우산 전면 개편·파리채 스윙/무작위·휴지통 높은 포물선·불독·액자 반사광) · v3 아바타 80종(16동물·2단계 4×4 선택창) · 디펜스 인원 스케일 0.15·교사 난이도 3단계(쉬움0.7/보통1.0/어려움1.4·속도0.9/1.0/1.12) · 악어 이빨 치킨게임 · 버거 잘림 낙하 · 휴지통 상향 궤적·칠판 점수
const QUIZ_KEY = 'quizkiz.quiz.v1';
const LIBRARY_KEY = 'quizkiz.library.v1';
const LIBRARY_FAV_KEY = 'quizkiz.library.favorites.v1'; // v1.5: ★ 즐겨찾기 (퀴즈 ID 목록)
const LIBRARY_ARCH_KEY = 'quizkiz.library.archived.v1'; // v1.5: 🗂 아카이브(숨김) 퀴즈 ID 목록
const SETTINGS_KEY = 'quizkiz.settings.v1';
const BEST_KEY = 'quizkiz.best.v1';
const TEACHER_SESSION_KEY = 'quizkiz.teacher.v1';
const STUDENT_SESSION_KEY = 'quizkiz.student.v1';
const APP_NAME = 'Quizkiz';
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
// v1.8: 교사 잠금 이메일은 공개 소스에 두지 않아요. 실제 권한 통제는 Firebase 보안 규칙(auth.token.email)과
//      Firebase Auth 상태가 서버 쪽에서 담당하고, 화면에는 "선생님 계정으로 로그인해 주세요."만 안내해요.
// v1.8: 반복 모드 TOP 10 랭킹 · 아바타 (v3.1.0: 로봇 얼굴 UI 제거 — ROBOT_FACE_KEY 는 옛 저장값 정리용으로만 남겨요)
const LEADERBOARD_KEY = 'quizkiz.leaderboard.v1';
const LEADER_FALLBACK_KEY = 'quizkiz.leaderboard.fallback.v1';
const LEADER_MAX = 10;
const LEADER_MAX_SCORE = 1000000;
const NICKNAME_KEY = 'quizkiz.nickname.v1';
const AVATAR_STORE_KEY = 'quizkiz.avatar.v1';
const ROBOT_FACE_KEY = 'quizkiz.robotface.v1';
const ROBOT_FACE_SIZE = 200; // px · 원형 크롭 DataURL (160~240 권장)
// v1.8: 레이스 상수 (v3.1.0: 퀴즈런)
const LAUNCH_MS = 3200; // 출발 준비 3·2·1
const COIN_RUNNER_MS = 8000; // 정답 보너스 코인 러너 8초
const LASER_LEAD_MS = 500;
const LASER_WARN_MS = 800; // 빨간 예고선 0.8초
const LASER_FIRE_MS = 500;
const LASER_GAP_MS = 300;
const LASER_SHOTS = 3;
const LASER_CYCLE_MS = LASER_WARN_MS + LASER_FIRE_MS + LASER_GAP_MS;
const LASER_TOTAL_MS = 8000; // 똥피하기: 다른 미니게임과 같은 8초 
const LASER_LANES = 4; // v1.9: 3칸 → 4칸 폭 (연속 좌우 이동)
const COIN_BOOST_PER = 1; // 코인 1개 = 부스터 +1%
const COIN_MAX_BOOST = 20;
const LASER_BOOST_PER = 3; // 레이저 1번 회피 = +3%
const ROCKET_BOOST = 12; // 하위 20% 비상 로켓 부스터 (+12%)
const GOLDEN_JUMP = 20; // 황금 스프링 대점프 (+20%)
const BOTTOM_RATIO = 0.2; // 하위 20% (최소 1명)
const RACE_V18_ROBOT_SPAN = 62; // (옛 로봇 추격용 값 · v3.1.0 퀴즈런에서는 쓰지 않아요)
const RACE_V18_SPURT = 14; // 마지막 문제 스퍼트 추가

const DEFAULT_SETTINGS = { shuffleQuestions: false, shuffleOptions: false, bgmLevel: 2, bgmLastLevel: 2, liveTop5: true, avatarChoose: true }; // v1.7: bgmLastLevel = ON/OFF 토글 때 되살릴 볼륨 · v2.6.3: avatarChoose = 학생 대기실 아바타 직접 선택(기본 ON · localStorage 저장)

// v1.3: 보기 기호를 숫자 1·2·3·4·5로 통일 (색 구분은 유지 → 색약 접근성 + 기기별 크기 균일)
const CHOICE_STYLES = [
  { shape: '1', cls: 'c-red' },
  { shape: '2', cls: 'c-blue' },
  { shape: '3', cls: 'c-amber' },
  { shape: '4', cls: 'c-green' },
  { shape: '5', cls: 'c-purple' },
];
const AI_COUNT_MIN = 1;
const AI_COUNT_MAX = 50;
const OX_STYLES = [
  { shape: 'O', cls: 'c-blue' },
  { shape: 'X', cls: 'c-red' },
];

// v1.2: 학년(초1~고3) · 난이도 5단계
const GRADES = ['초1', '초2', '초3', '초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];
const DIFFICULTIES = ['쉬움', '기초', '기본', '보통', '응용', '심화'];

// v1.5: 보관함 과목 자동 분류 (subject 필드 또는 제목·설명 키워드)
const SUBJECT_ORDER = ['사회', '과학', '국어', '수학', '영어', '기타'];
const SUBJECT_KEYWORDS = ['사회', '과학', '국어', '수학', '영어'];

// v1.5: 게임 모드 (교사 시작 화면에서 선택 · Firebase Spark 안전: 학생 답안당 1 write)
const TEACHER_MODES = ['class', 'race', 'acorn', 'defense', 'speed', 'team', 'solo']; // v3.3.0: 숲속 도토리 대작전(acorn) · v3.9.0: 별빛 디저트 디펜스(defense) 추가
const RACE_FINISH = 100; // 보물섬 도착 지점 (%) · 트랙은 0~100%
const RACE_BOOSTER_TILES = [30, 60]; // 부스터 타일 위치 (%)
const RACE_MAX_MOVE = 25; // 한 문제 최대 이동 (%)
const RACE_MIN_MOVE = 5; // 정답 시 최소 이동 (%)
const RACE_AUTOBOOST_EVERY = 3; // 매 3문제마다 뒤처진 친구에게 자동 부스터
// 팀 파워업: 2~4팀 · 연속 2문제 → 2배 점수, 연속 3문제 → 방어막 · 3문제마다 역전 부스트
const TEAM_DEFS = [
  { id: 'red', name: '빨강팀', color: '#e5484d', shape: '●', num: 1, cls: 'team-red' },
  { id: 'blue', name: '파랑팀', color: '#2f6fed', shape: '▲', num: 2, cls: 'team-blue' },
  { id: 'green', name: '초록팀', color: '#1f9d55', shape: '■', num: 3, cls: 'team-green' },
  { id: 'yellow', name: '노랑팀', color: '#d99a00', shape: '★', num: 4, cls: 'team-yellow' },
];
const TEAM_CATCHUP_EVERY = 3; // 매 3문제 체크포인트
const TEAM_CATCHUP_RATIO = 0.8; // 꼴찌 팀 점수가 1위 팀의 80% 미만이면 역전 부스트(2×)

const TYPE_LABELS = {
  choice: '선택형', ox: 'OX 퀴즈', match: '선잇기형', short: '서술형',
  blank: '빈칸형', present: '발표형', order: '순서형',
};
const TYPE_SHORT = {
  choice: '선택형', ox: 'OX', match: '선잇기', short: '서술형',
  blank: '빈칸형', present: '발표형', order: '순서형',
};
const TYPE_ORDER = ['choice', 'ox', 'match', 'short', 'blank', 'present', 'order'];
const TYPE_ALIASES = {
  choice: ['choice', 'mc', 'multiple', 'multiplechoice', '4지선다', '5지선다', '선택형', '객관식', '객관식형', '사지선다', '오지선다'],
  ox: ['ox', 'o/x', 'truefalse', 'true_false', 'tf', 'oxquiz', 'ox퀴즈', '참거짓', '참/거짓'],
  match: ['match', 'matching', '선잇기', '선잇기형', '연결', '연결형', 'pair', 'pairs', '짝짓기'],
  short: ['short', 'shortanswer', 'short_answer', '주관식', '서술형', '단답형', '단답', 'text', 'input'],
  blank: ['blank', 'fillblank', 'fill_blank', 'fillintheblank', '빈칸', '빈칸형', 'cloze'],
  present: ['present', 'presentation', '발표', '발표형', 'discussion', '토의', '토의형'],
  order: ['order', 'ordering', 'sequence', '순서', '순서형', '나열'],
};
const MATCH_COLORS = ['#e11d48', '#2563eb', '#d97706', '#16a34a', '#9333ea'];

// sample-quiz.json 을 불러오지 못할 때(file:// 등) 쓰는 내장 사본
const SAMPLE_QUIZ_FALLBACK = {
  version: 1,
  title: '우리 반 첫 퀴즈 — 과학·사회 상식',
  description: '4지선다 3문제 + OX 1문제로 구성된 샘플 퀴즈예요. 문제와 해설에 이미지·유튜브가 들어 있어요.',
  questions: [
    {
      id: 'q1', type: 'choice',
      prompt: '식물이 햇빛을 이용해 스스로 양분을 만드는 과정은 무엇일까요?',
      options: ['광합성', '소화', '증산', '호흡'], correctIndex: 0, timeLimit: 20, points: 1000,
      image: 'images/sample-photosynthesis.svg', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
      explanation: "식물은 잎에서 햇빛·물·이산화 탄소를 이용해 양분을 만들어요. 이 과정을 '광합성'이라고 해요. 광합성을 할 때는 산소도 함께 만들어 낸답니다!",
      explanationImage: 'images/sample-photosynthesis-explain.svg', explanationYoutubeUrl: '', explanationYoutubeStart: 0, explanationYoutubeEnd: 0,
    },
    {
      id: 'q2', type: 'choice',
      prompt: '우리나라의 수도는 어디일까요?',
      options: ['부산', '인천', '서울', '대전'], correctIndex: 2, timeLimit: 15, points: 1000,
      image: '', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
      explanation: '우리나라의 수도는 서울이에요. 대한민국의 정부 청사와 국회, 대통령 관저가 있는 곳이기도 하답니다.',
      explanationImage: '', explanationYoutubeUrl: '', explanationYoutubeStart: 0, explanationYoutubeEnd: 0,
    },
    {
      id: 'q3', type: 'choice',
      prompt: '물이 수증기에서 다시 물방울로 변하는 과정을 무엇이라고 할까요?',
      options: ['증발', '응결', '융해', '끓음'], correctIndex: 1, timeLimit: 20, points: 1000,
      image: '', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
      explanation: "기체인 수증기가 차가운 곳을 만나 액체인 물방울로 변하는 현상을 '응결'이라고 해요. 차가운 컵 표면에 물방울이 맺히는 것이 바로 응결이랍니다!",
      explanationImage: '', explanationYoutubeUrl: 'https://youtu.be/RArBDWBGl4k', explanationYoutubeStart: 5, explanationYoutubeEnd: 0,
    },
    {
      id: 'q4', type: 'ox',
      prompt: '해는 동쪽에서 떠서 서쪽으로 진다.',
      options: ['O', 'X'], correctIndex: 0, answer: true, timeLimit: 10, points: 1000,
      image: '', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
      explanation: '맞아요! 지구가 서쪽에서 동쪽으로 자전하기 때문에, 해는 동쪽에서 떠서 서쪽으로 지는 것처럼 보인답니다.',
      explanationImage: 'images/sample-sun.svg', explanationYoutubeUrl: '', explanationYoutubeStart: 0, explanationYoutubeEnd: 0,
    },
  ],
};

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
function readJson(str) { try { return JSON.parse(str); } catch (e) { return null; } }
function fmtNum(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
function fmtTime(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function safeImageUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^(javascript|data|vbscript):/i.test(s)) return '';
  if (s.startsWith('//')) return 'https:' + s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return /^https?:/i.test(s) ? s : '';
  return s;
}
function normName(s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); }

/* ───────────────────────── v1.2 유틸 (유형 · 채점 · 빈칸) ───────────────────────── */
function hashStr(s) {
  const str = String(s || '');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 같은 문제 id면 항상 같은 섞인 순서가 나오도록(화면을 다시 그려도 순서 유지)
function seededShuffle(arr, seedStr) {
  const a = arr.slice();
  const rnd = mulberry32(hashStr(seedStr || 'seed'));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function deriveShuffledIndices(n, key) {
  const base = [];
  for (let i = 0; i < n; i++) base.push(i);
  if (n <= 1) return base;
  const out = seededShuffle(base, key);
  // 우연히 원래 순서 그대로 나오면 답이 그대로 보이므로 한 번 뒤집어요
  if (out.every(function (v, i) { return v === i; })) out.reverse();
  return out;
}
// 서술형·빈칸형 답 비교: 앞뒤 공백 제거 · 내부 연속 공백 1칸 · 영어 소문자
function normAnswerText(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase(); }
function answerTextMatches(q, input) {
  const got = normAnswerText(input);
  if (!got) return false;
  const list = (q && Array.isArray(q.acceptedAnswers)) ? q.acceptedAnswers : [];
  return list.some(function (a) { return normAnswerText(a) === got; });
}
// 빈칸형: 연속된 * 하나가 □ 하나 (예: **풍속 → □□풍속, ***** → □□□□□). 초성은 그대로 둬요.
function transformBlankPrompt(text) { return String(text == null ? '' : text).replace(/\*+/g, function (m) { return '□'.repeat(m.length); }); }
// v1.4: 빈칸 * 개수와 첫 번째 정답의 글자 수(공백 제외)가 맞는지 확인
function blankStarGroups(text) { return (String(text == null ? '' : text).match(/\*+/g) || []).map(function (m) { return m.length; }); }
function blankCountInfo(prompt, acceptedAnswers) {
  const groups = blankStarGroups(prompt);
  const primary = (Array.isArray(acceptedAnswers) && acceptedAnswers[0]) ? String(acceptedAnswers[0]) : '';
  const expected = primary.replace(/\s+/g, '').length;
  const hasStar = groups.length > 0;
  const boxCount = groups.reduce(function (a, b) { return a + b; }, 0);
  return { groups: groups, boxCount: boxCount, expected: expected, hasStar: hasStar, ok: hasStar && expected > 0 && groups.every(function (n) { return n === expected; }) };
}
function blankCountStatusHTML(q) {
  const info = blankCountInfo(q && q.prompt, q && q.acceptedAnswers);
  if (!info.hasStar) return '<span class="bcs muted">질문에 *를 넣으면 □ 빈칸 개수를 첫 번째 정답 글자 수와 맞는지 확인해 드려요. (예: **풍속 → □□풍속)</span>';
  const boxText = info.groups.map(function (n) { return '□ ' + n + '개'; }).join(' / ');
  if (info.ok) return '<span class="bcs ok">✅ ' + esc(boxText) + ' = 첫 번째 정답 ' + info.expected + '글자 · 정확히 맞아요</span>';
  if (!info.expected) return '<span class="bcs warn">⚠ ' + esc(boxText) + ' · 첫 번째 정답을 입력하면 글자 수와 맞춰 확인해 드려요</span>';
  return '<span class="bcs warn">⚠ ' + esc(boxText) + ' ≠ 첫 번째 정답 ' + info.expected + '글자 · * 개수를 ' + info.expected + '개로 맞춰 주세요 (예: 정답 세시 → **풍속)</span>';
}
function blankPromptHTML(q) {
  if (q && q.type === 'blank') {
    return esc(transformBlankPrompt(q.prompt)).replace(/□+/g, function (m) { return '<span class="blank-boxes">' + m + '</span>'; });
  }
  return esc(q ? q.prompt : '');
}
function filledBlankText(q) {
  const t = transformBlankPrompt(q && q.prompt ? q.prompt : '');
  const primary = (q && q.acceptedAnswers && q.acceptedAnswers[0]) || '';
  if (!primary) return t;
  return t.replace(/□+/g, primary);
}
function isScorable(q) { return !!q && q.type !== 'present'; }
function typeLabelOf(q) { return (q && TYPE_LABELS[q.type]) || '선택형'; }
function typeShortOf(q) { return (q && TYPE_SHORT[q.type]) || '선택형'; }
// 순서 지정(편집기 체크 버튼 · 학생 순서 선택 공용): 번호가 있으면 빼고, 없으면 맨 뒤에 붙여요
function toggleSequence(arr, idx) {
  const out = Array.isArray(arr) ? arr.slice() : [];
  const p = out.indexOf(idx);
  if (p >= 0) out.splice(p, 1); else out.push(idx);
  return out;
}
// v1.4: 선잇기형은 맞은 쌍 수를 세어 부분 점수(비례)까지 계산해요.
function matchPairStats(q, ans) {
  const pairs = (q && Array.isArray(q.pairs)) ? q.pairs : [];
  const total = pairs.length;
  const m = (ans && Array.isArray(ans.match)) ? ans.match : [];
  let correct = 0;
  for (let i = 0; i < total; i++) {
    if (m[i] != null && Number(m[i]) === i) correct++;
  }
  return { total: total, correct: correct, ratio: total ? correct / total : 0 };
}
function matchPairReview(q, ans) {
  const pairs = (q && Array.isArray(q.pairs)) ? q.pairs : [];
  const m = (ans && Array.isArray(ans.match)) ? ans.match : [];
  return pairs.map(function (p, i) {
    const chosenIdx = (m[i] != null && Number.isFinite(Number(m[i]))) ? Number(m[i]) : null;
    const chosen = (chosenIdx != null && pairs[chosenIdx]) ? pairs[chosenIdx].right : '';
    return { index: i, left: p.left, right: p.right, chosen: chosen, ok: chosenIdx === i };
  });
}
function gradeAnswer(q, ans) {
  if (!q || !ans) return false;
  if (q.type === 'choice' || q.type === 'ox') return Number(ans.choice) === Number(q.correctIndex);
  if (q.type === 'match') {
    const st = matchPairStats(q, ans);
    return st.total > 0 && st.correct === st.total;
  }
  if (q.type === 'short' || q.type === 'blank') return answerTextMatches(q, ans.text);
  if (q.type === 'order') {
    const o = ans.order;
    const ao = q.answerOrder || [];
    if (!Array.isArray(o) || o.length !== ao.length || !ao.length) return false;
    return o.every(function (v, i) { return Number(v) === Number(ao[i]); });
  }
  return false;
}
// 채점 상세 — correct(완전 정답) / partial(부분 점수) / 맞은 쌍 수
function gradeDetail(q, ans) {
  if (!q || !ans) return { correct: false, partial: false, correctPairs: 0, totalPairs: 0, ratio: 0 };
  if (q.type === 'match') {
    const st = matchPairStats(q, ans);
    if (!st.total) return { correct: false, partial: false, correctPairs: 0, totalPairs: 0, ratio: 0 };
    return { correct: st.correct === st.total, partial: st.correct > 0 && st.correct < st.total, correctPairs: st.correct, totalPairs: st.total, ratio: st.ratio };
  }
  const ok = gradeAnswer(q, ans);
  return { correct: ok, partial: false, correctPairs: ok ? 1 : 0, totalPairs: 1, ratio: ok ? 1 : 0 };
}
// 부분 점수 = 시간 가중 기본점 × (맞은 쌍 / 전체 쌍), 10점 단위 반올림(최소 10점)
function matchPartialPoints(fullBase, detail) {
  if (!detail || !detail.totalPairs) return 0;
  if (detail.correct) return fullBase;
  if (!detail.partial) return 0;
  const raw = fullBase * (detail.correctPairs / detail.totalPairs);
  return Math.max(10, Math.round(raw / 10) * 10);
}
function isPartialRecord(q, rec) {
  if (!q || q.type !== 'match' || !rec) return false;
  if (rec.partial === true) return true;
  if (rec.partial === false || rec.correct === true) return false;
  if (rec.matchCorrect != null && rec.matchTotal != null) return Number(rec.matchCorrect) > 0 && Number(rec.matchCorrect) < Number(rec.matchTotal);
  return false;
}
function correctAnswerLabel(q) {
  if (!q) return '';
  if (q.type === 'choice' || q.type === 'ox') return choiceLabel(q, q.correctIndex);
  if (q.type === 'match') return (q.pairs || []).map(function (p) { return p.left + ' – ' + p.right; }).join(', ');
  if (q.type === 'short' || q.type === 'blank') return (q.acceptedAnswers || []).join(' / ');
  if (q.type === 'order') return (q.answerOrder || []).map(function (i) { return (q.items || [])[i] || ''; }).join(' → ');
  return '';
}
function formatAnswerText(q, a) {
  if (!q || !a) return '';
  if (q.type === 'choice' || q.type === 'ox') return choiceLabel(q, Number(a.choice));
  if (q.type === 'match') {
    const m = Array.isArray(a.match) ? a.match : [];
    return (q.pairs || []).map(function (p, i) {
      const r = m[i] != null ? (q.pairs || [])[Number(m[i])] : null;
      return r ? (p.left + ' – ' + r.right) : null;
    }).filter(Boolean).join(', ');
  }
  if (q.type === 'short' || q.type === 'blank') return String(a.text == null ? '' : a.text);
  if (q.type === 'order') {
    const o = Array.isArray(a.order) ? a.order : [];
    return o.map(function (i) { return (q.items || [])[Number(i)] || ''; }).join(' → ');
  }
  return '';
}
function safeFilename(name) {
  const s = String(name || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  return s || 'quiz';
}
function avatarColor(name) {
  const s = String(name || '?');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return 'hsl(' + h + ' 66% 52%)';
}
function initialOf(name) { return Array.from(String(name || '').trim())[0] || '?'; }

/* ───────────────────────── v1.8: 조합형 인형 아바타 도우미 ───────────────────────── */
function AV() { return window.QuizkizAvatars || null; }
function avatarShort(name) {
  const mod = AV();
  if (mod && mod.shortName) return mod.shortName(name);
  return Array.from(String(name || '').trim()).slice(0, 2).join('') || '?';
}
function normalizePlayerAvatar(av) {
  const mod = AV();
  if (!av) return null;
  if (mod) return mod.normalizeAvatar(av);
  return av;
}
function randomPlayerAvatar() {
  const mod = AV();
  return mod ? mod.randomAvatar() : null;
}
// 아바타 + 머리 위 2글자 배지 (레이스 트랙·미니게임용). 아바타가 없으면 동그라미로 폴백
// v2.4.1: name 이 비었을 때 '?' 배지가 끼지 않게 badge 를 아예 넣지 않아요
function avatarBadgeHTML(avatar, name, size) {
  const mod = AV();
  const sz = Number(size) || 40;
  if (mod && avatar) return mod.html(avatar, { size: sz, badge: name ? avatarShort(name) : '' });
  return '<span class="avatar-fallback" style="width:' + sz + 'px;height:' + sz + 'px;background:' + avatarColor(name) + '">' + esc(avatarShort(name)) + '</span>';
}
// 아바타 + 전체 닉네임 (대기실·순위표·시상식용)
function avatarNameHTML(avatar, name, size, extraCls) {
  const mod = AV();
  const sz = Number(size) || 26;
  if (mod && avatar) return mod.html(avatar, { size: sz, cls: 'qa-inline' + (extraCls ? ' ' + extraCls : '') });
  return '<i class="avatar sm' + (extraCls ? ' ' + extraCls : '') + '" style="background:' + avatarColor(name) + '" aria-hidden="true">' + esc(initialOf(name)) + '</i>';
}
/* v3.7.0: 얼굴 줌 아바타 — 대기실·도토리 대작전처럼 작은 원 안에서 얼굴을 크게 보여 줄 때 */
function avatarFaceHTML(avatar, name, size) { return avatarNameHTML(avatar, name, size, 'av-face'); }
function playerAvatarOf(room, pid) {
  const p = room && room.players && room.players[pid];
  return p && p.avatar ? p.avatar : null;
}

/* ───────────────────────── YouTube 파서 ───────────────────────── */
function parseYoutubeTime(str) {
  if (str == null) return null;
  const s = String(str).trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return (parseInt(m[1] || 0, 10) * 3600) + (parseInt(m[2] || 0, 10) * 60) + parseInt(m[3] || 0, 10);
}

function parseYoutube(input) {
  const s = String(input || '').trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return { id: s, start: 0, end: 0 };
  let url;
  try { url = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch (e) { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, '');
  let id = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/').filter(Boolean)[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const parts = url.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live', 'v'].indexOf(parts[0]) >= 0) id = parts[1];
    }
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  const start = parseYoutubeTime(url.searchParams.get('start') || url.searchParams.get('t')) || 0;
  const end = parseYoutubeTime(url.searchParams.get('end')) || 0;
  return { id: id, start: start, end: end };
}

// v1.4: 표준 www.youtube.com/embed 주소 사용 (youtube-nocookie.com은 일부 환경에서 재생이 막혀요)
function youtubeEmbedSrc(id, start, end) {
  const params = new URLSearchParams();
  params.set('autoplay', '1');
  params.set('rel', '0');
  params.set('modestbranding', '1');
  params.set('playsinline', '1');
  if (start > 0) params.set('start', String(start));
  if (end > start) params.set('end', String(end));
  return 'https://www.youtube.com/embed/' + id + '?' + params.toString();
}
function youtubeWatchUrl(id, start) {
  return 'https://www.youtube.com/watch?v=' + encodeURIComponent(String(id || '')) + (Number(start) > 0 ? '&t=' + Number(start) + 's' : '');
}

/* ───────────────────────── 미디어 렌더링 ───────────────────────── */
function mediaHTML(image, ytUrl, ytStart, ytEnd) {
  let html = '';
  const img = safeImageUrl(image);
  if (img) {
    html += '<figure class="media-img"><img src="' + esc(img) + '" alt="문제 이미지" loading="lazy">' +
      '<figcaption class="img-broken">이미지를 불러오지 못했어요.<br>주소를 확인해 주세요.</figcaption></figure>';
  }
  const y = parseYoutube(ytUrl);
  if (y) {
    const start = Number(ytStart) > 0 ? Number(ytStart) : (y.start || 0);
    const end = Number(ytEnd) > 0 ? Number(ytEnd) : 0;
    const rangeText = (start || end)
      ? (start ? fmtTime(start) : '0:00') + (end > start ? ' ~ ' + fmtTime(end) : '부터')
      : '';
    const watchUrl = youtubeWatchUrl(y.id, start);
    html += '<div class="yt-card" data-yt-id="' + esc(y.id) + '" data-yt-start="' + start + '" data-yt-end="' + end + '">' +
      '<button type="button" class="yt-thumb" aria-label="유튜브 영상 재생">' +
      '<img src="https://i.ytimg.com/vi/' + esc(y.id) + '/hqdefault.jpg" alt="" loading="lazy">' +
      '<span class="yt-play" aria-hidden="true">▶</span>' +
      (rangeText ? '<span class="yt-range">' + esc(rangeText) + '</span>' : '') +
      '</button>' +
      '<div class="yt-meta"><span class="yt-label">▶ 유튜브 영상</span>' +
      '<a class="yt-watch-link" href="' + esc(watchUrl) + '" target="_blank" rel="noopener noreferrer">유튜브에서 직접 보기 ↗</a></div>' +
      '</div>';
  }
  return html;
}

function bindBrokenImages(root) {
  $$('img', root).forEach((img) => {
    if (img.dataset.errBound) return;
    const src = img.getAttribute('src');
    if (!src || !String(src).trim()) return; // v1.4: 빈 이미지 주소는 오류로 표시하지 않아요
    img.dataset.errBound = '1';
    const markBroken = () => {
      const fig = img.closest('.media-img');
      if (fig) fig.classList.add('broken');
      const prev = img.closest('.img-preview');
      if (prev) prev.classList.add('broken');
    };
    const markOk = () => {
      const fig = img.closest('.media-img');
      if (fig) fig.classList.remove('broken');
      const prev = img.closest('.img-preview');
      if (prev) prev.classList.remove('broken');
    };
    img.addEventListener('error', markBroken);
    img.addEventListener('load', markOk);
    // v1.4: loading="lazy" 이미지는 아직 요청 전에 complete=true/naturalWidth=0 으로 보일 수 있어
    //       즉시 오류로 단정하지 않아요. (load/error 이벤트로만 판단)
    if (img.loading !== 'lazy' && img.complete) {
      if (img.naturalWidth > 0) markOk(); else markBroken();
    }
  });
}