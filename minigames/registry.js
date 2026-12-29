'use strict';
/* 미니게임 등록부: 본수업과 🧪 테스트 창이 같이 읽어요. 새 게임은 여기에 한 번만 등록해요.
   kind/mode = 저장·채점 형식('laser' | 'coin'), start(room, meta, q, qIndex, key) */
const QK_GAMES = [
  { id: 'poop', kind: 'laser', mode: 0, emoji: '💩', name: '똥피하기', sub: '방향키로 똥을 피해요!', duration: function () { return LASER_TOTAL_MS; },
    start: function (room, meta, q, qIndex, key) { startPoopGame(room, meta, q, qIndex, key); } },
  { id: 'dash', kind: 'coin', mode: 1, emoji: '🌵', name: '가시를 피해서', sub: '가시를 점프로 피하세요!', duration: function () { return COIN_RUNNER_MS; },
    start: function (room, meta, q, qIndex, key) { startSpikeGame(room, meta, q, qIndex, key); } },
];
function qkGame(id) { return QK_GAMES.find(function (x) { return x.id === id; }) || QK_GAMES[0]; }
function qkGameByKind(kind) { return qkGame(kind === 'laser' ? 'poop' : 'dash'); }

/* 🧪 테스트 창 전용 미니게임 (v3.1.1 — 퀴즈런 랜덤 로테이션 QK_GAMES 에는 넣지 않아요)
   계약: start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
   window.LinePangGame 은 minigames/line-pang.js (defer 로 이 파일 다음에 로드) — 호출할 때 읽어요.
   v3.1.2 추가: retro-stopwatch(ID-002) — 계약 start(container, { targetMs, onFinish(result) }) → { stop(), destroy(), getState() } */
const QK_TEST_GAMES = [
  { id: 'line-pang', emoji: '🍪', name: '한 줄 팡!', sub: '빈칸에 딱 맞는 조각을 1탭으로!', durationMs: 10000,
    start: function (container, options) {
      if (typeof window === 'undefined' || !window.LinePangGame || typeof window.LinePangGame.start !== 'function') {
        if (typeof console !== 'undefined') console.warn('[registry] window.LinePangGame 이 없어요 — minigames/line-pang.js 로드 확인');
        return null;
      }
      return window.LinePangGame.start(container, options);
    } },
  { id: 'retro-stopwatch', emoji: '⏱️', name: '스톱워치 타이밍!', sub: '숫자가 사라진 뒤 감으로 목표 시간을 맞춰요!',
    start: function (container, options) {
      if (typeof window === 'undefined' || !window.RetroStopwatchGame || typeof window.RetroStopwatchGame.start !== 'function') {
        if (typeof console !== 'undefined') console.warn('[registry] window.RetroStopwatchGame 이 없어요 — minigames/retro-stopwatch.js 로드 확인');
        return null;
      }
      return window.RetroStopwatchGame.start(container, options);
    } },
];
function qkTestGame(id) { return QK_TEST_GAMES.find(function (x) { return x.id === id; }) || null; }
function qkAllGames() { return QK_GAMES.concat(QK_TEST_GAMES); }
