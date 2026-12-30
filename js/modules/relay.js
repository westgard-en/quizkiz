'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.4.0 · js/modules/relay.js — 🎲 하트 3개 무한 릴레이 (?game=relay)
   ───────────────────────────────────────────────────────────────────
   · ?game=relay 로 열면 로그인·교사 화면 없이 바로 릴레이 시작 화면.
   · 하트 3개로 10초 랜덤 미니게임이 끝없이 이어져요. 목표(부스터 3% 이상)를 넘으면 클리어,
     못 넘으면 하트 -1. 하트가 0이 되면 게임 오버.
   · 게임 목록은 minigames/registry.js 의 QK_GAMES 단일 소스 그대로!
     → QK_GAMES 에 새 미니게임이 추가되면 (startSolo 컨테이너형 · 또는 startRoom) 이 파일 수정 0줄로 자동 편입.
   · 판정: 게임 onFinish(score, stats) 의 stats.tier >= 1 → stats.boosterPct >= 3
           → registry.js qkBoostTierOfResult(gameId, stats) >= 1 순서(최우선 → 폴백).
     미니게임 파일은 한 줄도 고치지 않고 이 파일의 어댑터만으로 20종 전부를 판정해요.
   · 판정 어댑터:
       - 컨테이너형(startSolo) 18종: start(container,{durationMs,onFinish(score,stats)})
         · retro-stopwatch: start(container,{onFinish(result)}) — 1판 단위(성공 ±0.50초 이내)
       - 방(Room)형 (가시를 피해서 등): registry qkStartRoomGame → S.miniDoneKey/S.miniLocal 폴링(미니게임 무수정)
   · onFinish 가 오면 0.9초 플래시(✅ 클리어! / 💔 아쉽! 하트 -1) → 게임 destroy() → 1.4초 전환 카드 → 다음 게임.
   · ✕ 를 누르면 확인 없이 즉시 stop()/destroy() 후 시작 화면 복귀(onFinish 오발 0).
   · 오늘 최고 기록은 기기 localStorage(quizkiz.relay.best.v1) { date:'YYYY-MM-DD', best:N } — 날짜가 바뀌면 자동 초기화.
   · Firebase 0 · 외부 요청 0.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const BEST_KEY = 'quizkiz.relay.best.v1';
  const HEARTS_MAX = 3;
  const BASE_SEC = 10;       // 기본 제한시간 10초
  const MIN_SEC = 7;         // 최소 7초 바닥
  const STEP_CLEARS = 5;     // 5판 클리어마다 -1초
  const TRANSITION_MS = 1400; // 전환 카드 자동 진행
  const FLASH_MS = 900;       // 성공/실패 플래시
  const POLL_MS = 100;        // 방(Room)형 게임 완료 폴링
  const STOPWATCH_ID = 'retro-stopwatch';
  const STOPWATCH_READY_GRACE_MS = 6000; // 스톱워치: 시작을 6초 넘게 안 누르면 시간 초과 실패
  const STOPWATCH_MAX_RUN_MS = 17000;    // 스톱워치: 시작 뒤 자동정지(15초)+쿨다운(1초) 여유

  /* 짧은 한 줄 행동 힌트 — 신규 게임은 기본 '목표를 넘겨!' 폴백 */
  const HINTS = {
    'bear-salmon': '연어 잡아!',
    'dash': '가시 피해!',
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
    'mini-pair': '짝 찾아!',
    'magnet-tilt': '같은 색 받아!',
    'shell-shuffle': '별 찾아!',
    'rps-flash': '지시대로 내!',
    /* v3.6.0: ID-014 ~ ID-021 신규 8종 */
    'pipe-turn': '관 돌려!',
    'wood-chop': '반대쪽 톡!',
    'scale-balance': '무게 맞춰!',
    'mole-bonk': '잎 두더지 콕!',
    'color-mix': '무슨 색?',
    'clock-read': '몇 시?',
    'piano-drop': '박자에 톡!',
    'cake-pin': '12시에 톡!'
  };
  const DEFAULT_HINT = '목표를 넘겨!';
  const DEFAULT_GOAL = '목표: +3% 부스터 이상';
  /* 목표 기준선 — 모두 registry.js 부스터 기준(1등급 +3%)의 최저 통과선과 같은 수치 */
  const GOALS = {
    'bear-salmon': function (sec) {
      var t1 = (typeof qkBearSalmonThresholds === 'function') ? qkBearSalmonThresholds(sec * 1000).t1 : Math.ceil(3 * sec / 10);
      return '목표: 연어 ' + t1 + '마리 이상 (+3%)';
    },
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
    'scale-balance': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(3 * sec / 10)) + '문제 이상 (+3%)'; },
    'mole-bonk': function (sec) { return '목표: 두더지 ' + Math.max(1, Math.round(5 * sec / 10)) + '번 콕 (+3%)'; },
    'color-mix': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(3 * sec / 10)) + '문제 이상 (+3%)'; },
    'clock-read': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(2 * sec / 10)) + '문제 이상 (+3%)'; },
    'piano-drop': function (sec) { return '목표: 건반 ' + Math.max(1, Math.round(7 * sec / 10)) + '번 성공 (+3%)'; },
    'cake-pin': function (sec) { return '목표: 촛불 ' + Math.max(1, Math.round(3 * sec / 10)) + '번 꽂기 (+3%)'; }
  };
  /* v3.6.0: 6판+ 도전 구간(2등급 +6%) 목표 문구 — 각 게임 부스터 2등급 문턱과 같은 수치 */
  const GOALS2 = {
    'bear-salmon': function (sec) {
      var t2 = (typeof qkBearSalmonThresholds === 'function') ? qkBearSalmonThresholds(sec * 1000).t2 : Math.ceil(6 * sec / 10);
      return '목표: 연어 ' + t2 + '마리 이상 (+6%)';
    },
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
    'scale-balance': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(5 * sec / 10)) + '문제 이상 (+6%)'; },
    'mole-bonk': function (sec) { return '목표: 두더지 ' + Math.max(1, Math.round(8 * sec / 10)) + '번 콕 (+6%)'; },
    'color-mix': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(5 * sec / 10)) + '문제 이상 (+6%)'; },
    'clock-read': function (sec) { return '목표: 정답 ' + Math.max(1, Math.round(4 * sec / 10)) + '문제 이상 (+6%)'; },
    'piano-drop': function (sec) { return '목표: 건반 ' + Math.max(1, Math.round(12 * sec / 10)) + '번 성공 (+6%)'; },
    'cake-pin': function (sec) { return '목표: 촛불 ' + Math.max(1, Math.round(6 * sec / 10)) + '번 꽂기 (+6%)'; }
  };
  /* v3.6.0: 하트 난이도 상승 — 1~5판(웜업)은 1등급(+3%) 이상 통과, 6판부터(메인)는 2등급(+6%) 이상이어야 통과 */
  const WARMUP_ROUNDS = 5;

  let root = null, stageEl = null, hostEl = null, roomEl = null, hudEl = null;
  let startEl = null, cardEl = null, flashEl = null, overEl = null;
  let run = null;           // 진행 중인 판: { round, hearts, cleared, streak, bestStreak, score, records, prevBest, newRecord, lastGameId, cur, lastResult }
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
  function needTierForRound(round) { return (Number(round) || 1) > WARMUP_ROUNDS ? 2 : 1; }
  function goalFor(id, sec, needTier) {
    if ((Number(needTier) || 1) >= 2 && Object.prototype.hasOwnProperty.call(GOALS2, id)) return GOALS2[id](sec);
    return Object.prototype.hasOwnProperty.call(GOALS, id) ? GOALS[id](sec) : DEFAULT_GOAL;
  }
  function durationSec(cleared) { return Math.max(MIN_SEC, BASE_SEC - Math.floor(Math.max(0, Number(cleared) || 0) / STEP_CLEARS)); }

  /* ── 판정 어댑터 ──
     ① onFinish stats.tier 가 숫자면 최우선 (bear-salmon tier 0/1/2)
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
    if (gameId === 'bear-salmon') return '연어 ' + Math.max(0, Math.round(Number(s.caught != null ? s.caught : score) || 0)) + '마리';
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
    /* v3.6.0: ID-014 ~ ID-021 신규 8종 플래시 요약 */
    if (gameId === 'pipe-turn') return '연결 ' + Math.max(0, Math.round(Number(s.solved || 0))) + '개';
    if (gameId === 'wood-chop') return Math.max(0, Math.round(Number(s.chopped || 0))) + '개 자름';
    if (gameId === 'scale-balance') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    if (gameId === 'mole-bonk') return '콕 ' + Math.max(0, Math.round(Number(s.bonks || 0))) + '번';
    if (gameId === 'color-mix') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    if (gameId === 'clock-read') return '정답 ' + Math.max(0, Math.round(Number(s.correct || 0))) + '문제';
    if (gameId === 'piano-drop') return '성공 ' + (Math.max(0, Math.round(Number(s.perfect || 0))) + Math.max(0, Math.round(Number(s.good || 0)))) + '번';
    if (gameId === 'cake-pin') return '꽂기 ' + Math.max(0, Math.round(Number(s.placements || 0))) + '번';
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
  function heartsText(n) {
    var s = '';
    for (var i = 0; i < HEARTS_MAX; i++) s += (i < n ? '❤️' : '🤍');
    return s;
  }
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
  function updateHud() {
    if (!run || !hudEl) return;
    if (root) {
      root.dataset.round = String(run.round);
      root.dataset.hearts = String(run.hearts);
      root.dataset.cleared = String(run.cleared);
    }
    var r = $('rl-round'); if (r) r.textContent = 'R' + run.round;
    var h = $('rl-hearts'); if (h) { h.textContent = heartsText(run.hearts); h.setAttribute('aria-label', '하트 ' + run.hearts + '개'); }
    var c = $('rl-cleared'); if (c) c.textContent = '클리어 ' + run.cleared;
    var need = needTierForRound(run.round);
    if (root) root.dataset.needTier = String(need);
    var nd = $('rl-need'); if (nd) { nd.textContent = need >= 2 ? '🔥 도전 +6%' : '기본 +3%'; nd.dataset.need = String(need); }
  }
  function renderStart() {
    if (!startEl) return;
    var pool = allGames().length;
    startEl.innerHTML = '<div class="rl-start-card">' +
      '<div class="rl-pool-badge" id="rl-pool" data-rl-pool>🎮 <b>' + pool + '종 랜덤</b></div>' +
      '<div class="rl-title">🎲 무한 릴레이</div>' +
      '<div class="rl-hearts-big" aria-label="하트 3개">❤️❤️❤️</div>' +
      '<p class="rl-desc">목표 넘으면 클리어! 못 넘으면 하트 -1<br><small class="rl-desc-level">1~5판은 +3% 이상 · 6판부터는 +6% 이상!</small></p>' +
      '<div class="rl-best-box"><span class="rl-best-label">오늘 최고 기록</span><b class="rl-best-val" id="rl-best" data-rl-best>' + todayBest() + '판</b></div>' +
      '<button type="button" class="rl-start-btn" id="rl-start-btn" data-rl-start>▶ 시작</button>' +
      '<a class="rl-arcade-link" href="' + escHtml(arcadeHref()) + '" data-rl-arcade>← 오락실</a>' +
      '</div>';
  }
  function showTransition(cur) {
    var g = cur.game;
    if (cardEl) {
      cardEl.dataset.game = g.id;
      var needTier = needTierForRound(run.round);
      var levelText = needTier >= 2 ? '🔥 도전 구간 (6판~) · +6% 이상' : '기본 구간 (1~5판) · +3% 이상';
      cardEl.innerHTML = '<div class="rl-card-inner" id="rl-card-inner">' +
        '<div class="rl-card-round" id="rl-card-round">R' + run.round + '</div>' +
        '<div class="rl-card-level" id="rl-card-level" data-rl-level="' + needTier + '">' + escHtml(levelText) + '</div>' +
        '<div class="rl-card-emoji" aria-hidden="true">' + g.emoji + '</div>' +
        '<div class="rl-card-name">' + escHtml(g.name) + '</div>' +
        '<div class="rl-card-hint">' + escHtml(hintFor(g.id)) + '</div>' +
        '<div class="rl-card-goal" id="rl-card-goal">' + escHtml(goalFor(g.id, cur.sec, needTier)) + '</div>' +
        '<div class="rl-card-time">' + (cur.isWatch ? '⏱ 1판 승부' : ('⏱ ' + cur.sec + '초')) + '</div>' +
        '<div class="rl-card-bar"><i></i></div>' +
        '</div>';
    }
    setPhase('transition', { gameId: g.id });
  }
  function showFlash(ok, cur, info) {
    var g = cur.game;
    if (flashEl) {
      flashEl.dataset.ok = ok ? '1' : '0';
      flashEl.innerHTML = '<div class="rl-flash-box">' +
        '<div class="rl-flash-big">' + (ok ? '✅ 클리어!' : '💔 아쉽! 하트 -1') + '</div>' +
        '<div class="rl-flash-sub">' + g.emoji + ' ' + escHtml(info.detail) + ' · ' + escHtml(info.boostText) + (ok ? '' : (' (목표 +' + (needTierForRound(run.round) >= 2 ? 6 : 3) + '%) · 남은 하트 ' + run.hearts)) + '</div>' +
        '</div>';
    }
    setPhase('flash', { gameId: g.id });
  }
  function renderOver() {
    if (!overEl) return;
    var isNew = !!run.newRecord;
    var chips = run.records.map(function (r) {
      return '<span class="rl-chip" data-ok="' + (r.ok ? '1' : '0') + '" data-game="' + escHtml(r.id) + '" title="R' + r.round + ' ' + escHtml(r.name) + '">' + r.emoji + ' ' + (r.ok ? '✅' : '❌') + '</span>';
    }).join('');
    overEl.dataset.new = isNew ? '1' : '0';
    overEl.innerHTML = '<div class="rl-over-card">' +
      '<div class="rl-over-emoji" aria-hidden="true">💔</div>' +
      '<div class="rl-over-title">하트를 다 썼어요!</div>' +
      '<div class="rl-over-big" id="rl-over-cleared"><small>클리어</small><b id="rl-over-n" data-rl-over-cleared>' + run.cleared + '</b><span>판</span></div>' +
      '<div class="rl-over-badge' + (isNew ? ' is-new' : '') + '" id="rl-over-best" data-new="' + (isNew ? '1' : '0') + '">' + (isNew ? '🏆 오늘 최고 신기록!' : ('🏆 오늘 최고 ' + todayBest() + '판')) + '</div>' +
      '<div class="rl-over-stats">' +
      '<div class="rl-stat"><small>최고 연속</small><b id="rl-over-streak" data-rl-over-streak>' + run.bestStreak + '판</b></div>' +
      '<div class="rl-stat"><small>누적 점수</small><b id="rl-over-score" data-rl-over-score>' + fmtNum(run.score) + '점</b></div>' +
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

  /* ── 판정 → 플래시 → 정리/다음 ── */
  function onGameFinish(a, score, stats) {
    if (!a || a.finished) return;
    if (active !== a) return; // ✕ 중단 뒤 늦게 도착한 콜백은 무시 (onFinish 오발 0)
    if (!run || !run.cur || run.cur.id !== a.gameId) return;
    a.finished = true;
    finishCount += 1;
    clearPoll(a);

    var g = a.game;
    var cur = run.cur;
    var tier = judgeTier(g.id, score, stats);
    var needTier = needTierForRound(run.round);
    var ok = tier >= needTier;
    var pct = (typeof qkBoostPct === 'function') ? qkBoostPct(tier) : (tier >= 2 ? 6 : (tier >= 1 ? 3 : 0));
    var sc = scoreOf(score, stats);
    var detail = detailFor(g.id, score, stats);

    if (ok) {
      run.cleared += 1;
      run.streak += 1;
      if (run.streak > run.bestStreak) run.bestStreak = run.streak;
      if (run.cleared > todayBest()) saveBest(run.cleared);
      if (run.cleared > run.prevBest) run.newRecord = true;
    } else {
      run.hearts = Math.max(0, run.hearts - 1);
      run.streak = 0;
    }
    run.score += sc;
    run.records.push({ round: run.round, id: g.id, emoji: g.emoji, name: g.name, ok: ok, score: sc });
    run.lastResult = { gameId: g.id, round: run.round, score: sc, ok: ok, tier: tier, pct: pct, detail: detail, hearts: run.hearts, cleared: run.cleared, stats: stats || {} };

    updateHud();
    showFlash(ok, cur, { detail: detail, boostText: '+' + pct + '%' });
    audioSfx(ok ? 'correct' : 'wrong');

    var token = a;
    later(function () { if (active === token && token.finished) afterFlash(token); }, FLASH_MS);
  }
  function afterFlash(a) {
    if (active !== a) return;
    destroyActive();
    if (!run) return;
    if (run.hearts <= 0) gameOver();
    else nextRound();
  }

  function destroyActive() {
    var a = active;
    active = null;
    if (a) {
      clearPoll(a);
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
    run = { round: 0, hearts: HEARTS_MAX, cleared: 0, streak: 0, bestStreak: 0, score: 0, records: [], prevBest: best, newRecord: false, lastGameId: null, cur: null, lastResult: null };
    audioSfx('pop');
    nextRound();
    return true;
  }
  function gameOver() {
    clearTimers();
    destroyActive();
    var isNew = run.cleared > run.prevBest && run.cleared > 0;
    run.newRecord = isNew;
    if (isNew) saveBest(run.cleared);
    renderOver();
    setPhase('gameover');
    audioSfx(isNew ? 'chime' : 'timeup');
  }
  function stopRun() {
    clearTimers();
    destroyActive();
    if (flashEl) { flashEl.hidden = true; flashEl.dataset.ok = ''; }
    run = null;
    if (root) { delete root.dataset.game; root.dataset.round = '0'; root.dataset.hearts = String(HEARTS_MAX); root.dataset.cleared = '0'; }
    renderStart();
    setPhase('start');
  }

  /* ── DOM · 부트 ── */
  function ensureRoot() {
    var arc = $('arcade-root');
    if (!arc) return false;
    if ($('rl-root')) { root = $('rl-root'); return true; }
    arc.innerHTML = '<div class="rl" id="rl-root" data-phase="start" data-round="0" data-hearts="3" data-cleared="0">' +
      '<div class="rl-hud" id="rl-hud" hidden>' +
      '<span class="rl-hud-round" id="rl-round" data-rl-round>R1</span>' +
      '<span class="rl-hud-hearts" id="rl-hearts" data-rl-hearts aria-label="하트 3개">❤️❤️❤️</span>' +
      '<span class="rl-hud-cleared" id="rl-cleared" data-rl-cleared>클리어 0</span>' +
      '<span class="rl-hud-need" id="rl-need" data-rl-need data-need="1">기본 +3%</span>' +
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
    BEST_KEY: BEST_KEY, HEARTS_MAX: HEARTS_MAX, BASE_SEC: BASE_SEC, MIN_SEC: MIN_SEC, STEP_CLEARS: STEP_CLEARS,
    TRANSITION_MS: TRANSITION_MS, FLASH_MS: FLASH_MS, HINTS: HINTS, DEFAULT_HINT: DEFAULT_HINT, DEFAULT_GOAL: DEFAULT_GOAL,
    tryBoot: tryBoot, start: startRun, stop: stopRun, again: startRun,
    todayStr: todayStr, loadBest: loadBest, todayBest: todayBest, saveBest: saveBest,
    pickGame: pickGame, hintFor: hintFor, goalFor: goalFor, durationSec: durationSec,
    WARMUP_ROUNDS: WARMUP_ROUNDS, needTierForRound: needTierForRound, judgeForRound: judgeForRound,
    judge: judge, judgeTier: judgeTier, detailFor: detailFor, scoreOf: scoreOf,
    _forceNext: function (id) { forcedGameId = (id == null || id === '') ? null : String(id); },
    getState: function () {
      return {
        phase: phase,
        run: run ? {
          round: run.round, hearts: run.hearts, cleared: run.cleared, streak: run.streak, bestStreak: run.bestStreak,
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
