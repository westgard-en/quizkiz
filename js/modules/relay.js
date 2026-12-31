'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.7.0 · js/modules/relay.js — 🎲 무한 릴레이 (?game=relay) · 🔋 상단 슬림 배터리 게이지 생존
   ───────────────────────────────────────────────────────────────────
   · ?game=relay 로 열면 로그인·교사 화면 없이 바로 릴레이 시작 화면.
   · v3.7.0 Option A: 하트 3개를 완전히 걷어내고 «상단 슬림 HUD 배터리 게이지»로 교체했어요.
       - 시작 100% · 실제 플레이 중에만 실시간 감소(전환 카드 1.4초 동안은 멈춤 → 100% 공평)
         R1~3 −1.8%/초 · R4~6 −2.6%/초 · R7~9 −3.4%/초 · R10+ −3.4%/초 상한 (v3.8.0 · 0.1초마다 부드럽게)
       - 라운드 종료 시 3등급 부스터(tier)에 따라 충전: tier0 +0% · tier1(+3%) +20% · tier2(+6%) +35% (최대 100%)
       - 라운드 종료 플래시: 실제 획득 점수 "+1,300점" + "⚡ +20% / +35%" 충전 팝 + 배터리 바가 스르르 차오름
       - 배터리가 0%가 되면 게임 오버(총점 · 클리어 판 수 · 오늘 최고 점수)
   · 게임 목록은 minigames/registry.js 의 QK_GAMES 단일 소스 그대로! (31종 랜덤 · startSolo 컨테이너형 / startRoom 방형 자동 편입)
   · 판정: 게임 onFinish(score, stats) → registry.js qkBoostTierOfResult(gameId, stats) 0/1/2.
   · onFinish 가 오면 0.9초 플래시(충전 결과 + 점수 팝) → 게임 destroy() → 1.4초 전환 카드 → 다음 게임.
   · ✕ 를 누르면 확인 없이 즉시 stop()/destroy() 후 시작 화면 복귀(onFinish 오발 0).
   · 오늘 최고 기록은 기기 localStorage(quizkiz.relay.best.v1) { date:'YYYY-MM-DD', best:N } — 날짜가 바뀌면 자동 초기화.
   · Firebase 0 · 외부 요청 0.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const BEST_KEY = 'quizkiz.relay.best.v1';
  /* v3.7.0: 🔋 배터리 게이지 생존 시스템 (Option A — 상단 슬림 HUD) */
  const BATTERY_MAX = 100;                 // 시작 100%
  const RECHARGE_PCT = [0, 20, 35];        // tier 0 → +0% · tier 1(+3%) → +20% · tier 2(+6%) → +35%
  const DRAIN_BANDS = [                    // 라운드 구간별 초당 감소량(%/초)
    { upto: 3, rate: 1.8 },
    { upto: 6, rate: 2.6 },
    { upto: 9, rate: 3.4 },
    { upto: Infinity, rate: 3.4 }          // v3.8.0: R10+ 방전율 -4.2 → -3.4%/s 상한 (2등급 +35% 충전이면 판당 +1%씩 생존 가능)
  ];
  const DRAIN_TICK_MS = 100;               // 0.1초마다 부드럽게 감소
  const BASE_SEC = 10;       // 기본 제한시간 10초
  const MIN_SEC = 7;         // 최소 7초 바닥
  const STEP_CLEARS = 5;     // 5판 클리어마다 -1초
  const TRANSITION_MS = 1400; // 전환 카드 자동 진행
  const FLASH_MS = 900;       // 충전 결과 플래시
  const POLL_MS = 100;        // 방(Room)형 게임 완료 폴링
  const STOPWATCH_ID = 'retro-stopwatch';
  const STOPWATCH_READY_GRACE_MS = 6000; // 스톱워치: 시작을 6초 넘게 안 누르면 시간 초과 실패
  const STOPWATCH_MAX_RUN_MS = 17000;    // 스톱워치: 시작 뒤 자동정지(15초)+쿨다운(1초) 여유

  /* 짧은 한 줄 행동 힌트 — 신규 게임은 기본 '목표를 넘겨!' 폴백 */
  const HINTS = {
    'dash': '선인장 피해!',
    'line-pang': '한 줄 채워!',
    'retro-stopwatch': '시간 맞춰!',
    'fruit-shop': '묶음 탭!',
    'laundry-sort': '빨래 나눠!',
    'burger-stack': '버거 쌓아!',
    'popcorn-pop': '팝콘 톡!',
    'odd-sticker': '다른 거 찾아!',
    'ruler-catch': '자 잡아!',
    /* v3.5.0: ID-004 ~ ID-013 중 8종 (v3.6.0: 연잎 퐁당!·딩동 순서 기억! 삭제) */
    'balloon-order': '번호대로 톡!',
    'marble-count': '구슬 세어!',
    'shadow-match': '그림자 찾아!',
    'paper-slice': '딱 맞게 잘라!',
    'mini-pair': '짝 찾아!', /* v3.7.0: 🧠 메모리 게임 */
    'magnet-tilt': '같은 색 받아!',
    'shell-shuffle': '별 찾아!',
    'rps-flash': '지시대로 내!',
    /* v3.6.0: ID-014 ~ ID-021 신규 8종 */
    'pipe-turn': '관 돌려!',
    'wood-chop': '반대쪽 톡!',
    'mole-bonk': '잎 두더지 콕!',
    'color-mix': '무슨 색?',
    'cake-pin': '12시에 톡!',
    /* v3.8.0: ID-022 ~ ID-029 중 4종 유지 (v3.10.0: 면발·계란·버블랩·얼음 썰매 삭제) */
    'croc-tooth': '멈출까 더 뽑을까?',
    'fly-swat': '벌레 톡!',
    'soap-bubble': '바람 불어!',
    'paper-toss': '골인 슛!',
    /* v3.10.0: ID-031 ~ ID-035 신규 5종 */
    'tissue-wipe': '휴지로 쓱싹!',
    'sneaky-bone': '몰래 챙겨!',
    'frame-level': '반듯하게 딱!',
    'fuse-blow': '후후 불어!',
    'cat-umbrella': '우산 씌워!'
  };
  const DEFAULT_HINT = '목표를 넘겨!';
  const DEFAULT_GOAL = '목표: +3% 부스터 이상';
  /* 목표 기준선 — 모두 registry.js 부스터 기준(1등급 +3%)의 최저 통과선과 같은 수치 */
  const GOALS = {
    'dash': function () { return '목표: 코인 10개 이상 (+3%)'; },
    'line-pang': function () { return '목표: 2줄 이상 (+3%)'; },
    'retro-stopwatch': function () { return '목표: 성공 ±0.50초 이내'; },
    'fruit-shop': function () { return '목표: 주문 2개 이상 (+3%)'; },
    'laundry-sort': function () { return '목표: 7벌 이상 (+3%)'; },
    'burger-stack': function () { return '목표: 5층 이상 (+3%)'; },
    'popcorn-pop': function () { return '목표: 5개 이상 (+3%)'; },
    'odd-sticker': function () { return '목표: 3판 이상 (+3%)'; },
    'ruler-catch': function () { return '목표: 최고 12cm 이내 (+3%)'; },
    /* v3.5.0: ID-004 ~ ID-013 중 8종 — 1등급(+3%) 문턱을 제한시간에 비례해 반올림(각 게임 내부 문턱과 동일) */
    'balloon-order': function (sec) { return '목표: 풍선 ' + Math.max(1, Math.round(7 * sec / 10)) + '개 이상 (+3%)'; },
    'marble-count': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(2 * sec / 10)) + '문제 이상 (+3%)'; },
    'shadow-match': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(4 * sec / 10)) + '문제 이상 (+3%)'; },
    'paper-slice': function (sec) { return '목표: ' + Math.max(1, Math.round(5 * sec / 10)) + '점 이상 (+3%)'; },
    'mini-pair': function (sec) { return '목표: ' + Math.max(1, Math.round(3 * sec / 10)) + '쌍 이상 (+3%)'; },
    'magnet-tilt': function (sec) { return '목표: 구슬 ' + Math.max(1, Math.round(5 * sec / 10)) + '개 이상 (+3%)'; },
    'shell-shuffle': function (sec) { return '목표: ' + Math.max(1, Math.round(2 * sec / 10)) + '판 이상 (+3%)'; },
    'rps-flash': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(5 * sec / 10)) + '문제 이상 (+3%)'; },
    /* v3.6.0: ID-014 ~ ID-021 신규 8종 */
    'pipe-turn': function (sec) { return '목표: ' + Math.max(1, Math.round(2 * sec / 10)) + '개 연결 (+3%)'; },
    'wood-chop': function (sec) { return '목표: ' + Math.max(1, Math.round(6 * sec / 10)) + '개 자르기 (+3%)'; },
    'mole-bonk': function (sec) { return '목표: 두더지 ' + Math.max(1, Math.round(5 * sec / 10)) + '번 콕 (+3%)'; },
    'color-mix': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(3 * sec / 10)) + '문제 이상 (+3%)'; },
    'cake-pin': function (sec) { return '목표: 촛불 ' + Math.max(1, Math.round(3 * sec / 10)) + '번 꽂기 (+3%)'; },
    /* v3.8.0: ID-022 ~ ID-029 중 4종 유지 — 1등급(+3%) 문턱을 제한시간에 비례해 반올림(각 게임 부스터 문턱과 동일) */
    'croc-tooth': function (sec) { return '목표: ' + Math.max(1, Math.round(12 * sec / 10)) + '점 이상 (+3%)'; },
    'fly-swat': function (sec) { return '목표: 벌레 ' + Math.max(1, Math.round(7 * sec / 10)) + '마리 이상 (+3%)'; },
    'soap-bubble': function (sec) { return '목표: ' + Math.max(1, Math.round(40 * sec / 10)) + '점 이상 (+3%)'; },
    'paper-toss': function (sec) { return '목표: ' + Math.max(1, Math.round(9 * sec / 10)) + '점 이상 (+3%)'; },
    /* v3.10.0: ID-031 ~ ID-035 신규 5종 — baseScore 1등급(+3%) 문턱(10초 기준 280·150·240·420·45) */
    'tissue-wipe': function (sec) { return '목표: ' + Math.max(1, Math.round(280 * sec / 10)) + '점 이상 (+3%)'; },
    'sneaky-bone': function (sec) { return '목표: ' + Math.max(1, Math.round(150 * sec / 10)) + '점 이상 (+3%)'; },
    'frame-level': function (sec) { return '목표: ' + Math.max(1, Math.round(240 * sec / 10)) + '점 이상 (+3%)'; },
    'fuse-blow': function (sec) { return '목표: ' + Math.max(1, Math.round(420 * sec / 10)) + '점 이상 (+3%)'; },
    'cat-umbrella': function (sec) { return '목표: ' + Math.max(1, Math.round(45 * sec / 10)) + '점 이상 (+3%)'; }
  };
  /* v3.6.0: 6판+ 도전 구간(2등급 +6%) 목표 문구 — 각 게임 부스터 2등급 문턱과 같은 수치 */
  const GOALS2 = {
    'dash': function () { return '목표: 코인 20개 이상 (+6%)'; },
    'line-pang': function () { return '목표: 5줄 이상 (+6%)'; },
    'retro-stopwatch': function () { return '목표: 퍼펙트 ±0.20초 이내'; },
    'fruit-shop': function () { return '목표: 주문 4개 이상 (+6%)'; },
    'laundry-sort': function () { return '목표: 12벌 이상 (+6%)'; },
    'burger-stack': function () { return '목표: 8층 이상 (+6%)'; },
    'popcorn-pop': function () { return '목표: 10개 이상 (+6%)'; },
    'odd-sticker': function () { return '목표: 6판 이상 (+6%)'; },
    'ruler-catch': function () { return '목표: 최고 5cm 이내 (+6%)'; },
    'balloon-order': function () { return '목표: 풍선 12개 이상 (+6%)'; },
    'marble-count': function () { return '목표: 정답 4문제 이상 (+6%)'; },
    'shadow-match': function () { return '목표: 정답 7문제 이상 (+6%)'; },
    'paper-slice': function () { return '목표: 10점 이상 (+6%)'; },
    'mini-pair': function () { return '목표: 6쌍 이상 (+6%)'; },
    'magnet-tilt': function () { return '목표: 구슬 9개 이상 (+6%)'; },
    'shell-shuffle': function () { return '목표: 3판 이상 (+6%)'; },
    'rps-flash': function () { return '목표: 정답 8문제 이상 (+6%)'; },
    'pipe-turn': function (sec) { return '목표: ' + Math.max(1, Math.round(4 * sec / 10)) + '개 연결 (+6%)'; },
    'wood-chop': function (sec) { return '목표: ' + Math.max(1, Math.round(11 * sec / 10)) + '개 자르기 (+6%)'; },
    'mole-bonk': function (sec) { return '목표: 두더지 ' + Math.max(1, Math.round(8 * sec / 10)) + '번 콕 (+6%)'; },
    'color-mix': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(5 * sec / 10)) + '문제 이상 (+6%)'; },
    'cake-pin': function (sec) { return '목표: 촛불 ' + Math.max(1, Math.round(6 * sec / 10)) + '번 꽂기 (+6%)'; },
    /* v3.8.0: ID-022 ~ ID-029 중 4종 유지 — 2등급(+6%) 문턱 (30초 · 60초 선형 스케일) */
    'croc-tooth': function (sec) { return '목표: ' + Math.max(1, Math.round(24 * sec / 10)) + '점 이상 (+6%)'; },
    'fly-swat': function (sec) { return '목표: 벌레 ' + Math.max(1, Math.round(12 * sec / 10)) + '마리 이상 (+6%)'; },
    'soap-bubble': function (sec) { return '목표: ' + Math.max(1, Math.round(55 * sec / 10)) + '점 이상 (+6%)'; },
    'paper-toss': function (sec) { return '목표: ' + Math.max(1, Math.round(15 * sec / 10)) + '점 이상 (+6%)'; },
    /* v3.10.0: ID-031 ~ ID-035 신규 5종 — baseScore 2등급(+6%) 문턱(10초 기준 560·330·480·800·70) */
    'tissue-wipe': function (sec) { return '목표: ' + Math.max(1, Math.round(560 * sec / 10)) + '점 이상 (+6%)'; },
    'sneaky-bone': function (sec) { return '목표: ' + Math.max(1, Math.round(330 * sec / 10)) + '점 이상 (+6%)'; },
    'frame-level': function (sec) { return '목표: ' + Math.max(1, Math.round(480 * sec / 10)) + '점 이상 (+6%)'; },
    'fuse-blow': function (sec) { return '목표: ' + Math.max(1, Math.round(800 * sec / 10)) + '점 이상 (+6%)'; },
    'cat-umbrella': function (sec) { return '목표: ' + Math.max(1, Math.round(70 * sec / 10)) + '점 이상 (+6%)'; }
  };
  /* v3.6.0: 하트 난이도 상승(웜업 5판) → v3.7.0: 하트 삭제 · 배터리 게이지에서는 쓰지 않고 호환용 상수만 남겨요 (목표 표시는 항상 +3% 기준 · +6%는 +35% 충전) */
  const WARMUP_ROUNDS = 5;

  let root = null, stageEl = null, hostEl = null, roomEl = null, hudEl = null;
  let startEl = null, cardEl = null, flashEl = null, overEl = null;
  let run = null;           // 진행 중인 판: { round, battery, cleared, streak, bestStreak, score, records, prevBest, newRecord, lastGameId, cur, lastResult }
  let active = null;        // 실행 중인 게임 런타임 { gameId, game, kind, ctl, key, pollId, finished }
  let phase = 'idle';       // idle | start | transition | playing | flash | gameover
  let timers = [];
  let forcedGameId = null;  // 테스트·디버그용 다음 게임 강제 1회
  let finishCount = 0;
  let bound = false;

  function $(id) { return document.getElementById(id); }
  function nowMs() { return Date.now(); }
  function escHtml(v) {
    if (typeof esc === 'function') return esc(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function fmtNum(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function audioSfx(kind) { try { if (typeof audio !== 'undefined' && audio && typeof audio.sfx === 'function') audio.sfx(kind); } catch (e) {} }
  function arcadeHref() {
    try { if (window.QKArcade && typeof window.QKArcade.urlFor === 'function') return window.QKArcade.urlFor('arcade'); } catch (e) {}
    return '?game=arcade';
  }

  /* ── 오늘 최고 기록 (localStorage · 날짜 바뀌면 자동 리셋) ── */
  function todayStr(d) {
    var t = d || new Date();
    var m = t.getMonth() + 1, day = t.getDate();
    return t.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }
  function loadBest() {
    var today = todayStr();
    try {
      var o = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (o && o.date === today && isFinite(Number(o.best))) {
        return { date: today, best: Math.max(0, Math.floor(Number(o.best))) };
      }
    } catch (e) {}
    return { date: today, best: 0 };
  }
  function todayBest() { return loadBest().best; }
  function saveBest(n) {
    var v = Math.max(0, Math.floor(Number(n) || 0));
    var cur = loadBest();
    if (v <= cur.best) return cur;
    var o = { date: todayStr(), best: v, at: nowMs() };
    try { localStorage.setItem(BEST_KEY, JSON.stringify(o)); } catch (e) {}
    return o;
  }

  /* ── 게임 목록 (QK_GAMES 단일 소스) ── */
  function allGames() { return (typeof QK_GAMES !== 'undefined' && QK_GAMES) ? QK_GAMES : []; }
  function gameExact(id) { return (typeof qkGameExact === 'function') ? qkGameExact(id) : null; }
  function pickGame(prevId) {
    var list = allGames().filter(function (g) { return g && g.id && g.id !== prevId; });
    if (!list.length) list = allGames().filter(function (g) { return g && g.id; });
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }
  function nextGame(prevId) {
    if (forcedGameId) {
      var f = gameExact(forcedGameId);
      forcedGameId = null;
      if (f) return f;
    }
    return pickGame(prevId);
  }
  function hintFor(id) { return Object.prototype.hasOwnProperty.call(HINTS, id) ? HINTS[id] : DEFAULT_HINT; }
  /* v3.7.0: 하트 대신 배터리 — 목표 표시는 항상 1등급(+3%), 2등급(+6%)은 더 큰 충전 보상 */
  function needTierForRound(round) { return 1; }
  /* 라운드 구간별 배터리 감소량(%/초): R1~3 1.8 · R4~6 2.6 · R7~9 3.4 · R10+ 4.2 */
  function roundDrainRate(round) {
    var r = Math.max(1, Math.floor(Number(round) || 1));
    for (var i = 0; i < DRAIN_BANDS.length; i++) if (r <= DRAIN_BANDS[i].upto) return DRAIN_BANDS[i].rate;
    return DRAIN_BANDS[DRAIN_BANDS.length - 1].rate;
  }
  /* 라운드 등급별 충전량: tier 0 → 0% · 1 → +20% · 2 → +35% */
  function rechargeForTier(tier) {
    var t = Math.round(Number(tier) || 0);
    if (t < 0) t = 0; if (t > 2) t = 2;
    return RECHARGE_PCT[t];
  }
  function batteryLevelPct(bat) { return bat <= 30 ? 'low' : (bat <= 60 ? 'mid' : 'high'); }
  function goalFor(id, sec, needTier) {
    if ((Number(needTier) || 1) >= 2 && Object.prototype.hasOwnProperty.call(GOALS2, id)) return GOALS2[id](sec);
    return Object.prototype.hasOwnProperty.call(GOALS, id) ? GOALS[id](sec) : DEFAULT_GOAL;
  }
  function durationSec(cleared) { return Math.max(MIN_SEC, BASE_SEC - Math.floor(Math.max(0, Number(cleared) || 0) / STEP_CLEARS)); }

  /* ── 판정 어댑터 ──
     ① onFinish stats.tier 가 숫자면 최우선 (게임이 tier 0/1/2 를 직접 줄 때)
     ② stats.boosterPct 가 있으면 그 값(>=3 통과, >=6 2등급)
     ③ registry.js qkBoostTierOfResult(gameId, stats) — 각 게임 부스터 기준 함수 */
  function judgeTier(gameId, score, stats) {
    var s = {};
    if (stats && typeof stats === 'object') {
      for (var k in stats) if (Object.prototype.hasOwnProperty.call(stats, k)) s[k] = stats[k];
    }
    if (s.score == null && score != null) s.score = score;
    if (typeof s.tier === 'number' && isFinite(s.tier)) return s.tier >= 2 ? 2 : (s.tier >= 1 ? 1 : 0);
    if (s.boosterPct != null && s.boosterPct !== '' && isFinite(Number(s.boosterPct))) {
      var bp = Number(s.boosterPct);
      return bp >= 6 ? 2 : (bp >= 3 ? 1 : 0);
    }
    if (typeof qkBoostTierOfResult === 'function') {
      var t = qkBoostTierOfResult(gameId, s);
      return (typeof qkClampTier === 'function') ? qkClampTier(t) : t;
    }
    return 0;
  }
  function judge(gameId, score, stats, round) { return judgeTier(gameId, score, stats) >= needTierForRound(round); }
  function judgeForRound(round, gameId, score, stats) { var tier = judgeTier(gameId, score, stats); var need = needTierForRound(round); return { ok: tier >= need, tier: tier, need: need }; }

  function scoreOf(score, stats) {
    var s = stats || {};
    var v = (s.score != null) ? Number(s.score) : Number(score);
    if (!isFinite(v)) v = 0;
    return Math.max(0, Math.round(v));
  }
  function detailFor(gameId, score, stats) {
    var s = stats || {};
    if (gameId === 'dash') return '코인 ' + Math.max(0, Math.round(Number(s.coins != null ? s.coins : score) || 0)) + '개';
    if (gameId === 'line-pang') return Math.max(0, Math.round(Number(s.lines || 0))) + '줄';
    if (gameId === 'retro-stopwatch') {
      if (s.timeout) return '시간 초과';
      var d = (typeof qkDeltaText === 'function') ? qkDeltaText(s.deltaMs) : ((Number(s.deltaMs) || 0) / 1000).toFixed(2) + '초';
      return '오차 ' + d;
    }
    if (gameId === 'fruit-shop') return '주문 ' + Math.max(0, Math.round(Number(s.orders || 0))) + '개';
    if (gameId === 'laundry-sort') return Math.max(0, Math.round(Number(s.sorted || 0))) + '벌';
    if (gameId === 'burger-stack') return Math.max(0, Math.round(Number(s.layers || 0))) + '층';
    if (gameId === 'popcorn-pop') return '팝콘 ' + Math.max(0, Math.round(Number(s.popped || 0))) + '개';
    if (gameId === 'odd-sticker') return Math.max(0, Math.round(Number(s.cleared || 0))) + '판';
    if (gameId === 'ruler-catch') {
      var cm = (s.bestCm != null && isFinite(Number(s.bestCm))) ? Number(s.bestCm) : null;
      return cm != null ? ('최고 ' + cm.toFixed(1) + 'cm') : '놓침';
    }
    /* v3.5.0: ID-004 ~ ID-013 신규 10종 플래시 요약 */
    if (gameId === 'balloon-order') return '풍선 ' + Math.max(0, Math.round(Number(s.popped || 0))) + '개';
    if (gameId === 'marble-count') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    if (gameId === 'shadow-match') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    if (gameId === 'paper-slice') return Math.max(0, Math.round(Number(s.baseScore || 0))) + '점';
    if (gameId === 'mini-pair') return Math.max(0, Math.round(Number(s.pairsFound || 0))) + '쌍';
    if (gameId === 'magnet-tilt') return '구슬 ' + Math.max(0, Math.round(Number(s.received || 0))) + '개';
    if (gameId === 'shell-shuffle') return Math.max(0, Math.round(Number(s.rounds || 0))) + '판';
    if (gameId === 'rps-flash') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    /* v3.6.0: ID-014 ~ ID-021 중 남은 4종 플래시 요약 (v3.7.0: 시계·도레미·시소 삭제) */
    if (gameId === 'pipe-turn') return '연결 ' + Math.max(0, Math.round(Number(s.solved || 0))) + '개';
    if (gameId === 'wood-chop') return Math.max(0, Math.round(Number(s.chopped || 0))) + '개 자름';
    if (gameId === 'mole-bonk') return '콕 ' + Math.max(0, Math.round(Number(s.bonks || 0))) + '번';
    if (gameId === 'color-mix') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    if (gameId === 'cake-pin') return '꽂기 ' + Math.max(0, Math.round(Number(s.placements || 0))) + '번';
    /* v3.8.0: ID-022 ~ ID-029 중 4종 유지 플래시 요약 (v3.10.0: 면발·계란·버블랩·얼음 썰매 삭제) */
    if (gameId === 'croc-tooth') return Math.max(0, Math.round(Number(s.baseScore || 0))) + '점';
    if (gameId === 'fly-swat') return '벌레 ' + Math.max(0, Math.round(Number(s.hits || 0))) + '마리';
    if (gameId === 'soap-bubble') return Math.max(0, Math.round(Number(s.baseScore || 0))) + '점';
    if (gameId === 'paper-toss') return Math.max(0, Math.round(Number(s.baseScore || 0))) + '점';
    /* v3.10.0: ID-031 ~ ID-035 신규 5종 플래시 요약 */
    if (gameId === 'tissue-wipe') return Math.max(0, Math.round(Number(s.baseScore || 0))) + '점';
    if (gameId === 'sneaky-bone') return '뼈다귀 ' + Math.max(0, Math.round(Number(s.bones || 0))) + '개';
    if (gameId === 'frame-level') return '성공 ' + Math.max(0, Math.round(Number(s.perfect || 0) + Number(s.good || 0))) + '번';
    if (gameId === 'fuse-blow') return '불기 ' + Math.max(0, Math.round(Number(s.clears || 0))) + '번';
    if (gameId === 'cat-umbrella') return '뽀송 ' + Math.round(Number(s.dryness || 0)) + '%';
    return scoreOf(score, s) + '점';
  }

  /* ── 타이머 ── */
  function later(fn, ms) {
    var id = setTimeout(function () {
      timers = timers.filter(function (x) { return x !== id; });
      fn();
    }, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach(function (id) { clearTimeout(id); });
    timers = [];
  }
  function clearPoll(a) { if (a && a.pollId) { clearInterval(a.pollId); a.pollId = 0; } }

  /* ── 화면 ── */
  function setPhase(p, extra) {
    phase = p;
    if (root) {
      root.dataset.phase = p;
      if (extra && extra.gameId) root.dataset.game = extra.gameId;
    }
    var inRun = (p === 'transition' || p === 'playing' || p === 'flash');
    if (hudEl) hudEl.hidden = !inRun;
    if (startEl) startEl.hidden = p !== 'start';
    if (cardEl) cardEl.hidden = p !== 'transition';
    if (flashEl) flashEl.hidden = p !== 'flash';
    if (overEl) overEl.hidden = p !== 'gameover';
    if (stageEl) stageEl.hidden = !(p === 'playing' || p === 'flash');
  }
  /* 🪫/🔋 배터리 바 위로 살짝 떠올랐다 사라지는 "+1,300점 · ⚡ +20%" 팝 */
  function popBattery(text) {
    var pop = $('rl-bat-pop');
    if (!pop || !text) return;
    pop.textContent = text;
    pop.classList.remove('is-on');
    void pop.offsetWidth;
    pop.classList.add('is-on');
  }
  function updateHud() {
    if (!run || !hudEl) return;
    var bat = Math.max(0, Math.min(BATTERY_MAX, Number(run.battery) || 0));
    if (root) {
      root.dataset.round = String(run.round);
      root.dataset.battery = String(Math.round(bat * 10) / 10);
      root.dataset.cleared = String(run.cleared);
      root.dataset.needTier = '1';
    }
    var r = $('rl-round'); if (r) r.textContent = 'R' + run.round;
    var sc = $('rl-score'); if (sc) sc.textContent = '총점 ' + fmtNum(run.score);
    var bar = $('rl-bat'), fill = $('rl-bat-fill'), txt = $('rl-bat-txt');
    if (bar) {
      bar.dataset.level = batteryLevelPct(bat);
      bar.setAttribute('aria-valuenow', String(Math.round(bat)));
      bar.setAttribute('aria-valuetext', Math.round(bat) + '%');
    }
    if (fill) fill.style.width = bat.toFixed(1) + '%';
    if (txt) txt.textContent = Math.round(bat) + '%';
  }
  function renderStart() {
    if (!startEl) return;
    var pool = allGames().length;
    startEl.innerHTML = '<div class="rl-start-card">' +
      '<div class="rl-pool-badge" id="rl-pool" data-rl-pool>🎮 <b>' + pool + '종 랜덤</b></div>' +
      '<div class="rl-title">🎲 무한 릴레이</div>' +
      '<div class="rl-battery-hero" aria-label="배터리 100%로 시작">🔋<i></i></div>' +
      '<p class="rl-desc">배터리 <b>100%</b>로 시작! 10초마다 랜덤 미니게임<br><small class="rl-desc-level">플레이하면 배터리가 줄고, 라운드마다 충전! 성공 <b>+20%</b> · 2등급(+6%) <b>+35%</b> · 0%가 되면 끝!</small></p>' +
      '<div class="rl-best-box"><span class="rl-best-label">오늘 최고 점수</span><b class="rl-best-val" id="rl-best" data-rl-best>' + fmtNum(todayBest()) + '점</b></div>' +
      '<button type="button" class="rl-start-btn" id="rl-start-btn" data-rl-start>▶ 시작</button>' +
      '<a class="rl-arcade-link" href="' + escHtml(arcadeHref()) + '" data-rl-arcade>← 오락실</a>' +
      '</div>';
  }
  function showTransition(cur) {
    var g = cur.game;
    if (cardEl) {
      cardEl.dataset.game = g.id;
      var rate = roundDrainRate(run.round);
      var levelText = '🔋 −' + rate.toFixed(1) + '%/초 · 성공 +20% · 2등급 +35%';
      var sol = '';
      if (typeof qkClampTier === 'function') { /* 등급 설명은 아래 고정 문구 */ }
      cardEl.innerHTML = '<div class="rl-card-inner" id="rl-card-inner">' +
        '<div class="rl-card-round" id="rl-card-round">R' + run.round + '</div>' +
        '<div class="rl-card-level" id="rl-card-level" data-rl-level="1" data-drain-rate="' + rate + '">' + escHtml(levelText) + '</div>' +
        '<div class="rl-card-emoji" aria-hidden="true">' + g.emoji + '</div>' +
        '<div class="rl-card-name">' + escHtml(g.name) + '</div>' +
        '<div class="rl-card-hint">' + escHtml(hintFor(g.id)) + '</div>' +
        '<div class="rl-card-goal" id="rl-card-goal">' + escHtml(goalFor(g.id, cur.sec, 1)) + '</div>' +
        '<div class="rl-card-goal rl-card-goal2" id="rl-card-goal2">' + escHtml(goalFor(g.id, cur.sec, 2)) + ' → ⚡ +35%</div>' +
        '<div class="rl-card-time">' + (cur.isWatch ? '⏱ 1판 승부' : ('⏱ ' + cur.sec + '초')) + '</div>' +
        '<div class="rl-card-bar"><i></i></div>' +
        '</div>';
    }
    setPhase('transition', { gameId: g.id });
  }
  function showFlash(tier, cur, info) {
    var g = cur.game;
    var ok = tier >= 1;
    var recharge = Math.max(0, Math.round(Number(info.recharge) || 0));
    if (flashEl) {
      flashEl.dataset.ok = ok ? '1' : '0';
      flashEl.dataset.tier = String(tier);
      flashEl.dataset.recharge = String(recharge);
      flashEl.dataset.gained = String(info.gained || 0);
      flashEl.dataset.battery = String(Math.round(info.battery));
      flashEl.innerHTML = '<div class="rl-flash-box">' +
        '<div class="rl-flash-big">' + (recharge > 0 ? ('🔋 +' + recharge + '% 충전!') : '🪫 +0%… 충전 없음') + '</div>' +
        '<div class="rl-flash-gain" id="rl-flash-gain">+' + fmtNum(info.gained || 0) + '점</div>' +
        '<div class="rl-flash-charge" id="rl-flash-charge">' + (recharge > 0 ? ('⚡ +' + recharge + '%') : '⚡ +0%') + ' · 배터리 ' + Math.round(info.battery) + '%</div>' +
        '<div class="rl-flash-sub">' + g.emoji + ' ' + escHtml(info.detail) + ' · 부스터 ' + escHtml(info.boostText) + (ok ? '' : ' (아직 3등급 +3% 미달)') + '</div>' +
        '</div>';
    }
    setPhase('flash', { gameId: g.id });
  }
  function renderOver() {
    if (!overEl) return;
    var isNew = !!run.newRecord;
    var chips = run.records.map(function (r) {
      return '<span class="rl-chip" data-ok="' + (r.ok ? '1' : '0') + '" data-game="' + escHtml(r.id) + '" title="R' + r.round + ' ' + escHtml(r.name) + ' +' + fmtNum(r.score || 0) + '점">' + r.emoji + ' ' + (r.ok ? '✅' : '❌') + '</span>';
    }).join('');
    overEl.dataset.new = isNew ? '1' : '0';
    overEl.innerHTML = '<div class="rl-over-card">' +
      '<div class="rl-over-emoji" aria-hidden="true">🪫</div>' +
      '<div class="rl-over-title">배터리가 0%가 됐어요!</div>' +
      '<div class="rl-over-big" id="rl-over-scorebox"><small>총점</small><b id="rl-over-score" data-rl-over-score>' + fmtNum(run.score) + '</b><span>점</span></div>' +
      '<div class="rl-over-badge' + (isNew ? ' is-new' : '') + '" id="rl-over-best" data-new="' + (isNew ? '1' : '0') + '">' + (isNew ? ('🏆 오늘 최고 신기록! ' + fmtNum(run.score) + '점') : ('🏆 오늘 최고 ' + fmtNum(todayBest()) + '점')) + '</div>' +
      '<div class="rl-over-stats">' +
      '<div class="rl-stat"><small>클리어</small><b id="rl-over-n" data-rl-over-cleared>' + run.cleared + '판</b></div>' +
      '<div class="rl-stat"><small>최고 연속</small><b id="rl-over-streak" data-rl-over-streak>' + run.bestStreak + '판</b></div>' +
      '</div>' +
      '<div class="rl-over-chips" id="rl-over-chips" aria-label="플레이한 게임 기록">' + chips + '</div>' +
      '<div class="rl-over-actions">' +
      '<button type="button" class="rl-again-btn" id="rl-again-btn" data-rl-again>🔁 다시 하기</button>' +
      '<a class="rl-arcade-link" href="' + escHtml(arcadeHref()) + '" data-rl-arcade>← 오락실</a>' +
      '</div>' +
      '</div>';
  }

  /* ── 학생 상태 초기화 (방·오락실과 같은 규칙) ── */
  function resetStudentState() {
    try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {}
    try { if (typeof qkStopRoomGame === 'function') qkStopRoomGame(); } catch (e) {}
    if (typeof S !== 'undefined' && S) {
      var mod = (typeof AV === 'function') ? AV() : null;
      S.pin = null; S.phase = 'relay';
      S.playerId = 'relay'; S.name = '릴레이';
      S.avatar = (mod && mod.randomAvatar) ? mod.randomAvatar() : null;
      S.miniDoneKey = null; S.miniLocal = null; S.miniCtl = null;
      S.spikeGame = null;
    }
    window.__qkNoMiniBanner = false;
  }

  /* ── 🔋 배터리 감소 티커 (phase==='playing' 일 때만 · 전환 카드·플래시에서는 멈춤) ── */
  function stopDrain(a) { if (a && a.drainId) { clearInterval(a.drainId); a.drainId = 0; } }
  function startDrain(a) {
    if (!a) return;
    stopDrain(a);
    a.lastDrain = nowMs();
    a.drainId = setInterval(function () {
      if (!a || active !== a || a.finished) { stopDrain(a); return; }
      if (phase !== 'playing' || !run) { a.lastDrain = nowMs(); return; } // 전환 카드 1.4초 동안 배터리 정지 = 100% 공평
      var now = nowMs();
      var dt = Math.max(0, Math.min(0.5, (now - a.lastDrain) / 1000));
      a.lastDrain = now;
      if (dt <= 0) return;
      run.drainRate = roundDrainRate(run.round);
      run.battery = Math.max(0, run.battery - run.drainRate * dt);
      updateHud();
      if (run.battery <= 0) {
        run.battery = 0;
        updateHud();
        onGameFinish(a, 0, { batteryOut: true });
      }
    }, DRAIN_TICK_MS);
  }

  /* ── 게임 실행 ── */
  function launchGame() {
    var cur = run && run.cur;
    if (!cur) return;
    var g = cur.game;
    resetStudentState();
    if (hostEl) { hostEl.innerHTML = ''; hostEl.hidden = false; }
    if (roomEl) roomEl.hidden = true;
    var sr = $('student-root'); if (sr) sr.innerHTML = '';

    var a = { gameId: g.id, game: g, kind: '', ctl: null, key: '', pollId: 0, finished: false, startedAt: nowMs() };
    active = a;

    if (g.id === STOPWATCH_ID) {
      // 스톱워치 타이밍! — 1판 단위(onFinish(result) 단일 인자)
      var SGG = (typeof window !== 'undefined') ? window.RetroStopwatchGame : null;
      if (SGG && typeof SGG.start === 'function' && hostEl) {
        a.kind = 'container';
        a.ctl = SGG.start(hostEl, { onFinish: function (result) { onGameFinish(a, result && result.score, result); } });
        if (a.ctl) {
          // 스톱워치 자체 ready 화면에 6초 넘게 머물면 시간 초과 실패 (시작 후에는 게임 자체 자동정지 15초에 맡겨요)
          a.pollId = setInterval(function () {
            if (active !== a || a.finished || !a.ctl) { clearPoll(a); return; }
            var cs = (typeof a.ctl.getState === 'function') ? a.ctl.getState() : null;
            if (!cs) return;
            if (cs.phase === 'ready') {
              if (nowMs() - a.startedAt > STOPWATCH_READY_GRACE_MS) onGameFinish(a, 0, { tier: 'fail', timeout: true });
            } else if ((cs.phase === 'running' || cs.phase === 'blind') && Number(cs.elapsedMs) > STOPWATCH_MAX_RUN_MS) {
              onGameFinish(a, 0, { tier: 'fail', timeout: true });
            }
          }, 250);
        }
      }
    } else if (typeof g.startSolo === 'function' && hostEl) {
      // 컨테이너형 8종 (한 줄 팡! · 과일가게 주문! · 신규 5종 · 폭신곰 연어 캐치! …) — onFinish(score, stats)
      a.kind = 'container';
      try {
        a.ctl = g.startSolo(hostEl, {
          durationMs: cur.durMs,
          onFinish: function (score, stats) { onGameFinish(a, score, stats); }
        });
      } catch (e) { a.ctl = null; }
      if (!a.ctl) a.kind = '';
    }
    if (!a.ctl && typeof g.startRoom === 'function') {
      // 방(Room)형 — 가시를 피해서(스파이크 러너)처럼 #student-root 에 그려지는 게임 (registry 그대로 재사용)
      a.kind = 'room';
      if (hostEl) hostEl.hidden = true;
      if (roomEl) roomEl.hidden = false;
      var now = nowMs();
      var key = (g.keyPrefix || 'r') + 'rl' + now + Math.floor(Math.random() * 900 + 100);
      a.key = key;
      var meta = {
        state: 'minigame', mode: 'relay', miniKind: g.miniKind, miniMode: g.id === 'dash' ? 1 : (g.mode || 0),
        miniKey: key, miniQ: 0, miniSeed: Math.floor(Math.random() * 1e9),
        miniStartedAt: now, miniEndsAt: now + cur.durMs, freePersonal: true, diff: 1, relay: true
      };
      if (typeof S !== 'undefined' && S) {
        S.room = { meta: meta, players: {}, quiz: { questions: [] } };
        S.miniDoneKey = null; S.miniLocal = null;
      }
      var sr2 = $('student-root'); if (sr2) sr2.innerHTML = '';
      var prevBanner = window.__qkNoMiniBanner;
      window.__qkNoMiniBanner = true;
      try {
        if (typeof qkStartRoomGame === 'function') qkStartRoomGame(g.id, S.room, meta, {}, 0, key, {});
      } finally { window.__qkNoMiniBanner = prevBanner; }
      var runningNow = (typeof qkRoomGameActive === 'function') ? qkRoomGameActive() : !!(typeof S !== 'undefined' && S && (S.spikeGame || S.miniCtl || S.laserGame || S.coinGame));
      if (runningNow) a.pollId = setInterval(function () { pollRoom(a); }, POLL_MS);
      else a.kind = '';
    }

    setPhase('playing', { gameId: g.id });
    updateHud();
    startDrain(a); // v3.7.0: 실제 플레이 중에만 배터리 실시간 감소

    if (!a.ctl && a.kind !== 'room') {
      // 게임을 띄우지 못하면(로드 누락 등) 실패 1회로 처리하고 다음으로 넘어가요
      onGameFinish(a, 0, {});
      return;
    }
    var guardMs = (g.id === STOPWATCH_ID) ? null : (cur.durMs + 6500);
    if (guardMs) later(function () { if (active === a && !a.finished) onGameFinish(a, 0, {}); }, guardMs);
  }
  function pollRoom(a) {
    if (!a || active !== a || a.finished) { clearPoll(a); return; }
    var runningNow = (typeof qkRoomGameActive === 'function') ? qkRoomGameActive() : !!(typeof S !== 'undefined' && S && (S.spikeGame || S.miniCtl || S.laserGame || S.coinGame));
    if (typeof S !== 'undefined' && S && S.miniDoneKey === a.key && !runningNow) {
      clearPoll(a);
      var p = S.miniLocal || {};
      onGameFinish(a, (a.gameId === 'dash' ? p.coins : p.score), p);
    }
  }

  /* ── 판정 → 충전/플래시 → 정리/다음 ── */
  function onGameFinish(a, score, stats) {
    if (!a || a.finished) return;
    if (active !== a) return; // ✕ 중단 뒤 늦게 도착한 콜백은 무시 (onFinish 오발 0)
    if (!run || !run.cur || run.cur.id !== a.gameId) return;
    a.finished = true;
    finishCount += 1;
    clearPoll(a);
    stopDrain(a);

    var g = a.game;
    var cur = run.cur;
    var tier = judgeTier(g.id, score, stats);
    var ok = tier >= 1;
    var pct = (typeof qkBoostPct === 'function') ? qkBoostPct(tier) : (tier >= 2 ? 6 : (tier >= 1 ? 3 : 0));
    var recharge = rechargeForTier(tier);
    var sc = scoreOf(score, stats);
    var detail = detailFor(g.id, score, stats);

    var before = Math.max(0, Math.min(BATTERY_MAX, run.battery));
    if (ok) {
      run.cleared += 1;
      run.streak += 1;
      if (run.streak > run.bestStreak) run.bestStreak = run.streak;
    } else {
      run.streak = 0;
    }
    run.score += sc;
    if (run.score > todayBest()) saveBest(run.score);
    if (run.score > run.prevBest) run.newRecord = true;
    /* v3.7.0: 라운드 종료 충전 — tier 0 +0% · 1 +20% · 2 +35% (최대 100%) */
    run.battery = Math.min(BATTERY_MAX, before + recharge);
    run.records.push({ round: run.round, id: g.id, emoji: g.emoji, name: g.name, ok: ok, score: sc });
    run.lastResult = {
      gameId: g.id, round: run.round, score: sc, ok: ok, tier: tier, pct: pct, recharge: recharge,
      battery: run.battery, batteryBefore: before, cleared: run.cleared, detail: detail, stats: stats || {}
    };

    /* 배터리 바가 부드럽게 차오르는 연출 + 점수/충전 팝 */
    var fill = $('rl-bat-fill');
    if (fill) { fill.classList.add('is-charge'); later(function () { var f2 = $('rl-bat-fill'); if (f2) f2.classList.remove('is-charge'); }, 720); }
    updateHud();
    popBattery('+' + fmtNum(sc) + '점' + (recharge > 0 ? ('  ⚡ +' + recharge + '%') : ''));
    showFlash(tier, cur, { detail: detail, boostText: '+' + pct + '%', recharge: recharge, gained: sc, battery: run.battery });
    audioSfx(ok ? 'correct' : 'wrong');

    var token = a;
    later(function () { if (active === token && token.finished) afterFlash(token); }, FLASH_MS);
  }
  function afterFlash(a) {
    if (active !== a) return;
    destroyActive();
    if (!run) return;
    if (run.battery <= 0) gameOver();
    else nextRound();
  }

  function destroyActive() {
    var a = active;
    active = null;
    if (a) {
      clearPoll(a);
      stopDrain(a);
      if (a.ctl) {
        try { if (typeof a.ctl.destroy === 'function') a.ctl.destroy(); else if (typeof a.ctl.stop === 'function') a.ctl.stop(); } catch (e) {}
        a.ctl = null;
      }
    }
    try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {}
    try { if (typeof qkStopRoomGame === 'function') qkStopRoomGame(); } catch (e) {}
    window.__qkNoMiniBanner = false;
    if (hostEl) { hostEl.innerHTML = ''; hostEl.hidden = false; }
    if (roomEl) roomEl.hidden = false;
    var sr = $('student-root'); if (sr) sr.innerHTML = '';
    if (typeof S !== 'undefined' && S) { S.miniDoneKey = null; S.miniLocal = null; S.spikeGame = null; S.miniCtl = null; }
  }

  /* ── 판 진행 ── */
  function nextRound() {
    if (!run) return;
    clearTimers();
    run.round += 1;
    var g = nextGame(run.lastGameId);
    if (!g) { stopRun(); return; }
    run.lastGameId = g.id;
    var isWatch = g.id === STOPWATCH_ID;
    var sec = durationSec(run.cleared);
    run.cur = { game: g, id: g.id, isWatch: isWatch, sec: sec, durMs: sec * 1000 };
    updateHud();
    showTransition(run.cur);
    var roundToken = run.round;
    later(function () {
      if (run && run.round === roundToken && phase === 'transition') launchGame();
    }, TRANSITION_MS);
  }
  function startRun() {
    if (!root) return false;
    clearTimers();
    destroyActive();
    var best = todayBest();
    run = { round: 0, battery: BATTERY_MAX, drainRate: 1.8, cleared: 0, streak: 0, bestStreak: 0, score: 0, records: [], prevBest: best, newRecord: false, lastGameId: null, cur: null, lastResult: null };
    audioSfx('pop');
    nextRound();
    return true;
  }
  function gameOver() {
    clearTimers();
    destroyActive();
    var isNew = run.score > run.prevBest && run.score > 0;
    run.newRecord = isNew;
    if (isNew) saveBest(run.score);
    renderOver();
    setPhase('gameover');
    audioSfx(isNew ? 'chime' : 'timeup');
  }
  function stopRun() {
    clearTimers();
    destroyActive();
    if (flashEl) { flashEl.hidden = true; flashEl.dataset.ok = ''; flashEl.dataset.recharge = ''; flashEl.dataset.gained = ''; }
    run = null;
    if (root) { delete root.dataset.game; root.dataset.round = '0'; root.dataset.battery = String(BATTERY_MAX); root.dataset.cleared = '0'; }
    renderStart();
    setPhase('start');
  }

  /* ── DOM · 부트 ── */
  function ensureRoot() {
    var arc = $('arcade-root');
    if (!arc) return false;
    if ($('rl-root')) { root = $('rl-root'); return true; }
    arc.innerHTML = '<div class="rl" id="rl-root" data-phase="start" data-round="0" data-battery="100" data-cleared="0">' +
      '<div class="rl-hud" id="rl-hud" hidden>' +
      '<span class="rl-hud-round" id="rl-round" data-rl-round>R1</span>' +
      '<div class="rl-bat" id="rl-bat" data-rl-bat data-level="high" role="progressbar" aria-label="배터리" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">' +
      '<i class="rl-bat-fill" id="rl-bat-fill"></i><span class="rl-bat-txt" id="rl-bat-txt">100%</span>' +
      '<span class="rl-bat-pop" id="rl-bat-pop" aria-hidden="true"></span>' +
      '</div>' +
      '<span class="rl-hud-score" id="rl-score" data-rl-score>총점 0</span>' +
      '<button type="button" class="rl-close" id="rl-close" data-rl-close aria-label="릴레이 그만하기" title="그만하기">✕</button>' +
      '</div>' +
      '<div class="rl-stage" id="rl-stage" hidden>' +
      '<div class="rl-host" id="rl-host"></div>' +
      '<div class="rl-room" id="rl-room"></div>' +
      '</div>' +
      '<div class="rl-screen rl-start" id="rl-start"></div>' +
      '<div class="rl-card" id="rl-card" hidden></div>' +
      '<div class="rl-flash" id="rl-flash" hidden></div>' +
      '<div class="rl-screen rl-over" id="rl-over" hidden></div>' +
      '</div>';
    root = $('rl-root'); stageEl = $('rl-stage'); hostEl = $('rl-host'); roomEl = $('rl-room');
    hudEl = $('rl-hud'); startEl = $('rl-start'); cardEl = $('rl-card'); flashEl = $('rl-flash'); overEl = $('rl-over');
    // 방(Room)형 게임(가시를 피해서 등)은 #student-root 에 그려요 — 릴레이 무대 안으로 옮겨요
    var sr = $('student-root');
    if (sr && roomEl && sr.parentNode !== roomEl) roomEl.appendChild(sr);
    if (!bound && root) { root.addEventListener('click', onRootClick); bound = true; }
    return true;
  }
  function onRootClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-rl-start]') || t.closest('[data-rl-again]')) {
      if (e.preventDefault) e.preventDefault();
      audioSfx('pop');
      startRun();
      return;
    }
    if (t.closest('[data-rl-close]')) {
      if (e.preventDefault) e.preventDefault();
      audioSfx('pop');
      stopRun();
      return;
    }
    if (t.closest('[data-rl-arcade]')) {
      // 오락실로 이동 — 남아 있는 게임·타이머를 정리한 뒤 기본 링크 이동
      clearTimers();
      destroyActive();
      run = null;
    }
  }
  function tryBoot() {
    var params = new URLSearchParams(location.search);
    if (params.get('game') !== 'relay') return false;
    document.body.classList.add('arcade-mode', 'relay-mode');
    document.body.dataset.arcade = 'relay';
    if (typeof showScreen === 'function') showScreen('arcade');
    else {
      document.body.classList.remove('booting');
      document.body.dataset.screen = 'arcade';
      document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-arcade'); });
    }
    if (!ensureRoot()) return true;
    renderStart();
    setPhase('start');
    window.scrollTo(0, 0);
    return true;
  }

  window.QKRelay = {
    BEST_KEY: BEST_KEY, BATTERY_MAX: BATTERY_MAX, RECHARGE_PCT: RECHARGE_PCT, DRAIN_BANDS: DRAIN_BANDS, DRAIN_TICK_MS: DRAIN_TICK_MS,
    roundDrainRate: roundDrainRate, rechargeForTier: rechargeForTier, BASE_SEC: BASE_SEC, MIN_SEC: MIN_SEC, STEP_CLEARS: STEP_CLEARS,
    TRANSITION_MS: TRANSITION_MS, FLASH_MS: FLASH_MS, HINTS: HINTS, DEFAULT_HINT: DEFAULT_HINT, DEFAULT_GOAL: DEFAULT_GOAL,
    tryBoot: tryBoot, start: startRun, stop: stopRun, again: startRun,
    todayStr: todayStr, loadBest: loadBest, todayBest: todayBest, saveBest: saveBest,
    pickGame: pickGame, hintFor: hintFor, goalFor: goalFor, durationSec: durationSec,
    WARMUP_ROUNDS: WARMUP_ROUNDS, needTierForRound: needTierForRound, judgeForRound: judgeForRound, batteryLevelPct: batteryLevelPct,
    judge: judge, judgeTier: judgeTier, detailFor: detailFor, scoreOf: scoreOf,
    _forceNext: function (id) { forcedGameId = (id == null || id === '') ? null : String(id); },
    getState: function () {
      return {
        phase: phase,
        run: run ? {
          round: run.round, battery: Math.round(run.battery * 10) / 10, drainRate: roundDrainRate(run.round), cleared: run.cleared, streak: run.streak, bestStreak: run.bestStreak,
          score: run.score, records: run.records.map(function (r) { return { round: r.round, id: r.id, ok: r.ok, score: r.score }; }),
          prevBest: run.prevBest, newRecord: run.newRecord, lastGameId: run.lastGameId,
          needTier: needTierForRound(run.round)
        } : null,
        active: active ? { gameId: active.gameId, finished: active.finished, kind: active.kind, key: active.key } : null,
        lastResult: run && run.lastResult ? run.lastResult : null,
        activeCtl: (active && active.ctl && typeof active.ctl.getState === 'function') ? active.ctl.getState() : null,
        finishCount: finishCount,
        forced: forcedGameId,
        todayBest: todayBest()
      };
    }
  };
})();
