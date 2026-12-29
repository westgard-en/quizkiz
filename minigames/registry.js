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
