'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/modes/defense-mode.js  (v3.10.6)
   🏰 별빛 판타지 디펜스 — 정답 → 🪙 코인 → 타워 설치 → 웨이브 방어!
   v3.10.6: 아트 전면 리뉴얼 — 성 3단계 스프라이트(멀쩡/균열/반파·화염 · 거대 +50% 좌우 반전 · 72% 노출) · 받침대 올라간 4색 수비수 4종(1.14칸 타일 안쪽 정렬) ·
   매트 3대 테마(① 매트 올리브 초원 ② 매트 황토 사막 ③ 매트 회백 설원) — 무광 종이/흙 그레인 · 어두운 1px 실선 타일 · 따뜻한 흙길 + 무광 납작 돌멩이 · 가장자리 소품(덤불/선인장/눈 소나무)
   그리기 순서: 배경 → 그림자 → 타워·몬스터(Y좌표 순) → 이펙트 · 피격 시 성 흔들림 + 붉은 플래시 · 얼음 마법사 시전 발광/회전
   v3.10.5: 계단식 황금 밸런스(강화비 통일 Lv.2×1.0 · Lv.3×1.5 · 사거리 축소) · 최종 보스 레이드화(HP ×2.5) ·
   맵 ②·③ 여백 균형 재배치(각 38칸) · 강화 가능 타워 ⬆ 초록 화살표 · 동적 난이도(DDA — 최대 침투 거리 기준)
   v3.10.4: 카툰 판타지 전체 리뉴얼 — 15×9 초원/숲/성곽 맵 3종(각 38칸 길 · 97칸 설치) ·
   궁수·얼음 마법사·대포·번개 마법사 탑 + 구울·고블린·오크 전사·돌 골렘·대왕 돌 골렘·오크 대장·붉은 드래곤 ·
   성 HP · 강화 B안 · 인원수 타워 상한(3~12) · 웨이브 중 실시간 설치/강화 · 좌우 분할 · 20초 경고 · 효과음 · 데미지 숫자
   ───────────────────────────────────────────────────────────────────
   · 설계 메모 work/quizkiz-tower-defense-memo.md · 승인 아트 C안 3D 젤리 미니어처
   · 14×9 S자 쿠키 길(38칸) + 설치 가능 88칸(명당 코너 4칸: r2c10·r3c10·r5c3·r6c3)
   · 교사: 3/5/7/10분 선택(기본 5분) · 공용 타임라인(준비 → Wave → … → 시상식)
   · 학생: 정답 +100🪙(3연속 +20) · 실시간 한 칸씩 transaction 배치(1인 최대 3타워) · Lv.1~3 강화
   · 결정적 시뮬레이션: 웨이브 시작 시 타워 배치표·씨앗·인원 스케일로 교사·모든 학생 폰이 같은 전투 재생
   · 점수 = 내 타워가 입힌 피해 + 막타 보너스(처치한 몬스터 최대 체력의 25%) · 공식 순위는 교사 화면 확정
   · Firebase RTDB: rooms/{pin}/defenseTowers/{tile} · defenseBombs/{id} · players/{pid}/defense · defenseFinal
   · 불러오는 순서 (index.html): … → acorn-mode.js → defense-mode.js → scratchpad.js
   ═══════════════════════════════════════════════════════════════════ */

const DEFENSE_MODE_ID = 'defense';
const DEFENSE_MODE_NAME = '별빛 판타지 디펜스';
const DF_COLS = 15;
const DF_ROWS = 9;
const DF_TILE_COUNT = DF_COLS * DF_ROWS; // 135
const DF_MAX_TOWERS = 3;                  // v3.10.4: 최소 3타워 (인원수 자동 상한 = defenseMaxTowers)
const DF_MAX_TOWERS_CAP = 12;             // 1~6명 12개
const DF_TOWER_BUDGET = 80;               // floor(80 / 인원수) → 1~6명 12 · 10명 8 · 18명 4 · 27명+ 3
const DF_STEP = 1 / 60;                   // 결정적 고정 스텝
const DF_KILL_BONUS = 0.25;               // 막타 보너스 = 최대 체력의 25%
const DF_CORRECT_COINS = 100;             // 정답 +100 코인
const DF_STREAK_BONUS = 20;               // 3연속 이상 정답 +20
const DF_STREAK_MIN = 3;
const DF_BOMB_COST = 250;                 // 전체 번개 폭탄
const DF_BOMB_DMG = 420;
const DF_CORRECT_MS = 1100;               // 정답 → 다음 문제까지
const DF_WRONG_MS = 1400;                 // 오답 → 정답 보여 주고 다음 문제까지
const DF_DURATIONS = [3, 5, 7, 10];
const DF_DEFAULT_MIN = 5;
const DF_CASTLE_HP = 20;                  // v3.10.4: 성 HP — 몬스터가 도착하면 깎이고 0이면 패배
const DF_WARN_SEC = 20;                   // v3.10.4: 웨이브 20초 이내 임박 경고
const DF_COUNT3_MS = 3000;                // v3.10.4: 3·2·1 카운트다운
/* v3.10.0: 교사 고정 난이도 3단계 — 시작 화면에서 선택(게임 중 자동 변경 없음) */
const DF_DIFFICULTIES = ['easy', 'normal', 'hard'];
const DF_DEFAULT_DIFFICULTY = 'normal';
const DF_DIFFICULTY = {
  easy: { id: 'easy', emoji: '😊', label: '쉬움', hp: 0.7, speed: 0.9, desc: '체력 ×0.7 · 속도 ×0.9' },
  normal: { id: 'normal', emoji: '⚔️', label: '보통', hp: 1.0, speed: 1.0, desc: '체력 ×1.0 · 속도 ×1.0' },
  hard: { id: 'hard', emoji: '🔥', label: '어려움', hp: 1.4, speed: 1.12, desc: '체력 ×1.4 · 속도 ×1.12' },
};
const DF_ASSET_BASE = 'assets/modes/defense/';
/* v3.10.4: 카툰 판타지 스프라이트 — 내부 ID(heart·ice·popcorn·star)는 Firebase 규칙 호환을 위해 그대로 */
const DF_SPRITE_FILES = {
  heart: 'tower-heart.webp', ice: 'tower-ice.webp', popcorn: 'tower-popcorn.webp', star: 'tower-star.webp',
  castleFull: 'castle-full.webp', castleDamaged: 'castle-damaged.webp', castleCritical: 'castle-critical.webp',
  slime: 'mob-slime.webp', donut: 'mob-donut.webp', cupcake: 'mob-cupcake.webp', pebble: 'mob-miniboss.webp',
  miniboss: 'mob-miniboss.webp', bossGolem: 'mob-boss-golem.webp', bossOrc: 'mob-boss-orc.webp', bossDragon: 'mob-boss-dragon.webp',
  coin: 'coin-star.webp',
};
const DF_MOB_SPRITE = { slime: 'slime', donut: 'donut', cupcake: 'cupcake', pebble: 'pebble', miniboss: 'miniboss', golem: 'bossGolem', orc: 'bossOrc', dragon: 'bossDragon' };

/* ── 타워 4종 (판타지 · 내부 ID 유지) ──
   가격: [Lv.1 설치, Lv.2 강화, Lv.3 강화] · v3.10.5 계단식 황금 밸런스(7.5/7.8/8.1/8.4):
   강화비 통일(Lv.2 = 설치가 ×1.0 · Lv.3 = 설치가 ×1.5) · 사거리 축소(전맵 3줄 동시 저격 해소) ·
   레벨이 오를수록 코인당 DPS 상승 (궁수 0.240 → 0.244 → 0.245 등 4종 모두 Lv.3 이 가장 효율적) */
const DF_TOWERS = {
  heart: {
    id: 'heart', name: '궁수 탑', short: '궁수', emoji: '🏹', kind: 'single', sprite: 'heart',
    cost: [100, 100, 150], dmg: [12, 22, 36], cd: [0.50, 0.45, 0.42], range: [2.2, 2.4, 2.6],
    desc: '빠른 화살 연사 · 앞선 적 1명 집중 공격',
  },
  ice: {
    id: 'ice', name: '얼음 마법사 탑', short: '얼음 마법사', emoji: '❄️', kind: 'ice', sprite: 'ice',
    cost: [150, 150, 225], dmg: [14, 27, 51], cd: [1.0, 0.9, 0.8], range: [2.4, 2.6, 2.8], slow: [0.40, 0.48, 0.55],
    desc: '냉기 둔화 + 얼음 파동 (점수도 쏠쏠!)',
  },
  popcorn: {
    id: 'popcorn', name: '대포 탑', short: '대포', emoji: '💥', kind: 'splash', sprite: 'popcorn',
    cost: [200, 200, 300], dmg: [30, 64, 126], cd: [1.20, 1.10, 1.00], range: [2.4, 2.6, 2.8], splash: [1.5, 1.65, 1.8],
    desc: '광역 폭발 · 몰려올 때 최고',
  },
  star: {
    id: 'star', name: '번개 마법사 탑', short: '번개 마법사', emoji: '⚡', kind: 'chain', sprite: 'star',
    cost: [300, 300, 450], dmg: [32, 66, 120], cd: [0.94, 0.85, 0.73], range: [2.8, 3.0, 3.2], targets: [2, 3, 4], chain: [2.2, 2.4, 2.6],
    desc: '연쇄 번개 · 2 → 3 → 4명',
  },
};
const DF_TOWER_ORDER = ['heart', 'ice', 'popcorn', 'star'];
/* 코인당 DPS (검증·표시용) */
function dfTowerDps(type, lvl) {
  const def = DF_TOWERS[type]; if (!def) return 0;
  const i = clamp((Math.round(Number(lvl) || 1) - 1), 0, 2);
  return Math.round((def.dmg[i] / def.cd[i]) * 100) / 100;
}
function dfTowerDpsPerCoin(type, lvl) {
  const def = DF_TOWERS[type]; if (!def) return 0;
  const i = clamp((Math.round(Number(lvl) || 1) - 1), 0, 2);
  let spent = def.cost[0]; for (let k = 1; k <= i; k++) spent += def.cost[k];
  return Math.round(((def.dmg[i] / def.cd[i]) / spent) * 10000) / 10000;
}

/* ── 몬스터 (카툰 판타지 — 구울 · 고블린 · 오크 전사 · 돌 골렘 · 보스 3종) ──
   v3.10.5: 최종 보스 레이드화 — HP ×2.5 상향 (돌 골렘 3200 · 대왕 돌 골렘 13000 · 오크 대장 11500 · 붉은 드래곤 12500)
   → 혼자서는 못 잡아도 되는 압도적 포스! (여러 명이 힘을 합쳐야 잡아요) */
const DF_MOBS = {
  slime:    { name: '구울', hp: 130, speed: 2.15, r: 0.30, draw: 0.95, sprite: 'slime', castle: 1 },
  donut:    { name: '고블린', hp: 190, speed: 3.50, r: 0.28, draw: 0.92, sprite: 'donut', castle: 1 },
  cupcake:  { name: '오크 전사', hp: 430, speed: 1.20, r: 0.36, draw: 1.12, sprite: 'cupcake', castle: 2 },
  pebble:   { name: '작은 돌멩이', hp: 130, speed: 2.60, r: 0.24, draw: 0.78, sprite: 'pebble', castle: 1 },
  miniboss: { name: '돌 골렘', hp: 3200, speed: 0.95, r: 0.56, draw: 2.30, sprite: 'miniboss', boss: true, mini: true, castle: 5 },
  golem:    { name: '대왕 돌 골렘', hp: 13000, speed: 0.78, r: 0.72, draw: 3.00, sprite: 'bossGolem', boss: true, castle: 12 },
  orc:      { name: '오크 대장', hp: 11500, speed: 0.86, r: 0.70, draw: 3.00, sprite: 'bossOrc', boss: true, castle: 12 },
  dragon:   { name: '붉은 드래곤', hp: 12500, speed: 0.84, r: 0.70, draw: 3.00, sprite: 'bossDragon', boss: true, castle: 12 },
};

/* ── 15×9 맵 3종 — 각 몹 길 38칸 · 설치 가능 97칸 · 길 끝(오른쪽) 칸에 성 ──
   [c0,r0,c1,r1] 직선 구간을 이어 붙여 만든 길 (구간이 만나는 칸은 겹치지 않게 한 칸씩 이어서) */
function dfPathTiles(segs) {
  const L = [];
  segs.forEach(function (s) {
    const dc = Math.sign(s[2] - s[0]), dr = Math.sign(s[3] - s[1]);
    let c = s[0], r = s[1];
    let guard = 0;
    while (guard++ < 200) {
      L.push(c + r * DF_COLS);
      if (c === s[2] && r === s[3]) break;
      c += dc; r += dr;
    }
  });
  return L;
}
const DF_MAP_DEFS = [
  { id: 0, key: 'meadow', name: 'S자 초원 길', emoji: '🌿', boss: 'golem', bossName: '대왕 돌 골렘', gimmick: '체력 50% 이하 → 작은 돌멩이 3마리 소환',
    segs: [[1, 1, 11, 1], [11, 2, 11, 3], [11, 4, 2, 4], [2, 5, 2, 6], [2, 7, 14, 7]] },
  /* v3.10.5: 아래 3줄이 비어 있던 문제 해결 — 1·4·7행으로 세로로 쫙 펴서 3줄 동시 저격 해소 (38칸) */
  { id: 1, key: 'forest', name: '지그재그 숲길', emoji: '🌲', boss: 'orc', bossName: '오크 대장', gimmick: '체력 50% 이하 → 붉게 번쩍이며 속도 1.5배 폭주',
    segs: [[1, 1, 12, 1], [12, 2, 12, 3], [12, 4, 3, 4], [3, 5, 3, 6], [3, 7, 14, 7]] },
  /* v3.10.5: 위 3줄이 비어 있던 문제 + 벽 밀착 해결 — 1~7행 세로 중앙, 좌우 벽에서 한 칸씩 띄움 (38칸) */
  { id: 2, key: 'fortress', name: '중앙 회전 성곽 길', emoji: '🏯', boss: 'dragon', bossName: '붉은 드래곤', gimmick: '주기적으로 주변 타워 1~2개 2초 기절',
    segs: [[1, 3, 1, 7], [2, 7, 14, 7], [14, 6, 14, 4], [13, 4, 7, 4], [7, 3, 7, 1], [8, 1, 14, 1]] },
];
const DF_MAPS = DF_MAP_DEFS.map(function (d) {
  const tiles = dfPathTiles(d.segs);
  const set = {};
  tiles.forEach(function (t) { set[t] = true; });
  return { id: d.id, key: d.key, name: d.name, emoji: d.emoji, boss: d.boss, bossName: d.bossName, gimmick: d.gimmick, tiles: tiles, set: set, len: tiles.length };
});
/* 예전 이름 호환 (맵 0 기준) */
const DF_PATH = DF_MAPS[0].tiles;
const DF_PATH_SET = DF_MAPS[0].set;
const DF_PRIME = {}; // v3.10.4: ✦ 명당 표시 4칸 완전 삭제 — 빈 칸 97칸 전체 설치 가능
const DF_BUILDABLE_COUNT = DF_TILE_COUNT - DF_PATH.length; // 97

function dfMapIndexNum(v) { const n = Math.floor(Number(v)); return DF_MAPS[n] ? n : 0; }
function defenseMapIndex(room) {
  const meta = (room && room.meta) || {};
  const m = meta.defenseMap;
  if (m !== undefined && m !== null && m !== '' && DF_MAPS[Math.floor(Number(m))]) return Math.floor(Number(m));
  const h = hashStr(String(meta.defenseStartedAt || meta.createdAt || 0));
  return (h >>> 0) % DF_MAPS.length;
}
function dfMapOf(mi) { return DF_MAPS[dfMapIndexNum(mi)]; }
function dfMapPath(mi) { return dfMapOf(mi).tiles; }
function dfMapSet(mi) { return dfMapOf(mi).set; }
function dfIsPathTile(tile, mi) { return !!dfMapSet(mi)[tile]; }
function dfIsBuildable(tile, mi) { return tile >= 0 && tile < DF_TILE_COUNT && !dfMapSet(mi)[tile]; }
/* v3.10.4: 인원수 자동 타워 상한 — 1~6명 12 · 10명 8 · 18명 4 · 27명+ 3 */
function defenseMaxTowers(room) {
  const n = Math.max(1, Object.keys((room && room.players) || {}).length);
  return Math.max(DF_MAX_TOWERS, Math.min(DF_MAX_TOWERS_CAP, Math.floor(DF_TOWER_BUDGET / n)));
}

function dfTileIndex(c, r) { return r * DF_COLS + c; }
function dfTileRC(tile) { return { c: tile % DF_COLS, r: Math.floor(tile / DF_COLS) }; }
function dfTileCenter(tile) { const rc = dfTileRC(tile); return { x: rc.c + 0.5, y: rc.r + 0.5 }; }
/* 길 위 위치(0 ~ 37, 칸 중심 단위) → 격자 좌표(칸 단위) */
function dfPathPoint(pathPos, mi) {
  const tiles = dfMapPath(mi);
  const p = clamp(Number(pathPos) || 0, 0, tiles.length - 1);
  const i = Math.floor(p), f = p - i;
  const a = dfTileCenter(tiles[i]);
  const b = dfTileCenter(tiles[Math.min(tiles.length - 1, i + 1)]);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}
function dfPathLength(mi) { return dfMapPath(mi).length; }

/* ── 시간표 (3·5·7·10분) ── */
const DF_SCHEDULE_PHASES = {
  3:  [['prep', 70], ['wave', 20], ['prep', 60], ['wave', 30]],
  5:  [['prep', 65], ['wave', 25], ['prep', 60], ['wave', 30], ['prep', 75], ['wave', 45]],
  7:  [['prep', 70], ['wave', 30], ['prep', 70], ['wave', 30], ['prep', 75], ['wave', 35], ['prep', 65], ['wave', 45]],
  // 10분: 적힌 구간(75+30+75+35+75+35+75+40+75+55=570초)에 마지막 웨이브 +30초를 더해 정확히 600초(10:00)로 맞춰요
  10: [['prep', 75], ['wave', 30], ['prep', 75], ['wave', 35], ['prep', 75], ['wave', 35], ['prep', 75], ['wave', 40], ['prep', 75], ['wave', 85]],
};
function defenseDurationOf(v) {
  const n = Number(v);
  return DF_DURATIONS.indexOf(n) >= 0 ? n : DF_DEFAULT_MIN;
}
const DF_TIMELINE_CACHE = {};
function defenseTimeline(minutes) {
  const m = defenseDurationOf(minutes);
  if (DF_TIMELINE_CACHE[m]) return DF_TIMELINE_CACHE[m];
  const out = [];
  let t = 0, waveNo = 0, totalWaves = 0;
  DF_SCHEDULE_PHASES[m].forEach(function (it) { if (it[0] === 'wave') totalWaves++; });
  DF_SCHEDULE_PHASES[m].forEach(function (it) {
    const dur = it[1];
    if (it[0] === 'prep') out.push({ idx: out.length, type: 'prep', wave: waveNo, start: t, dur: dur, label: (waveNo + 1) + '차 준비' });
    else { out.push({ idx: out.length, type: 'wave', wave: waveNo, start: t, dur: dur, label: 'Wave ' + (waveNo + 1) }); waveNo++; }
    t += dur;
  });
  out.totalSec = t;
  out.totalWaves = totalWaves;
  out.minutes = m;
  DF_TIMELINE_CACHE[m] = out;
  return out;
}
function defenseWaveCount(minutes) { return defenseTimeline(minutes).totalWaves; }

/* 지금 방이 어느 구간인지 (교사·학생 모두 defenseStartedAt 기준 한 시간표를 봐요) */
function defensePhaseAt(room, now) {
  const meta = (room && room.meta) || {};
  const mins = defenseDurationOf(meta.gameMinutes);
  const tl = defenseTimeline(mins);
  const startedAt = Number(meta.defenseStartedAt) || 0;
  const totalMs = tl.totalSec * 1000;
  const t = (Number(now) || Date.now()) - startedAt;
  const ended = t >= totalMs;
  let cur = tl[tl.length - 1];
  for (let i = 0; i < tl.length; i++) {
    if (t >= tl[i].start * 1000 && t < (tl[i].start + tl[i].dur) * 1000) { cur = tl[i]; break; }
  }
  if (t < 0) cur = tl[0];
  const startAt = startedAt + cur.start * 1000;
  const endAt = startedAt + (cur.start + cur.dur) * 1000;
  return {
    idx: cur.idx, type: ended ? 'done' : cur.type, wave: cur.wave, label: cur.label,
    minutes: mins, totalWaves: tl.totalWaves, totalSec: tl.totalSec,
    startAt: startAt, endAt: endAt, dur: cur.dur,
    elapsedMs: clamp((Number(now) || Date.now()) - startAt, 0, cur.dur * 1000),
    remainMs: ended ? 0 : Math.max(0, endAt - (Number(now) || Date.now())),
    leftMs: Math.max(0, startedAt + totalMs - (Number(now) || Date.now())),
    ended: ended,
  };
}

/* 웨이브 구성 */
function defenseWaveSpec(minutes, waveIdx) {
  const m = defenseDurationOf(minutes);
  const w = Math.max(0, Math.floor(Number(waveIdx) || 0));
  const units = [], bosses = [];
  let bossTag = '';
  if (w === 0) {
    units.push({ kind: 'slime', count: 18 }, { kind: 'donut', count: 4 });
  } else if (w === 1) {
    units.push({ kind: 'slime', count: 20 }, { kind: 'donut', count: 10 }, { kind: 'cupcake', count: 6 });
    if (m === 7 || m === 10) { bosses.push({ kind: 'miniboss', count: 1, delay: 6, gap: 8 }); bossTag = '미니보스 1'; }
    if (m === 3) { bosses.push({ kind: 'boss', count: 1, delay: 8, gap: 8 }); bossTag = '보스 1'; }
  } else if (w === 2) {
    units.push({ kind: 'slime', count: 22 }, { kind: 'donut', count: 12 }, { kind: 'cupcake', count: 8 });
    if (m === 5) { bosses.push({ kind: 'boss', count: 1, delay: 12, gap: 8 }); bossTag = '보스 1'; }
    if (m === 10) { bosses.push({ kind: 'miniboss', count: 1, delay: 6, gap: 8 }); bossTag = '미니보스 1'; }
  } else if (w === 3) {
    units.push({ kind: 'slime', count: 20 }, { kind: 'donut', count: 12 }, { kind: 'cupcake', count: 16 });
    if (m === 7) { bosses.push({ kind: 'boss', count: 2, delay: 12, gap: 8 }); bossTag = '보스 2'; }
  } else {
    units.push({ kind: 'slime', count: 24 }, { kind: 'donut', count: 16 }, { kind: 'cupcake', count: 20 });
    if (m === 10) { bosses.push({ kind: 'boss', count: 3, delay: 16, gap: 8 }); bossTag = '보스 3'; }
  }
  let count = 0; units.forEach(function (u) { count += u.count; });
  bosses.forEach(function (b) { count += b.count; });
  return { units: units, bosses: bosses, count: count, bossTag: bossTag };
}

/* 결정적 스폰 계획 (씨앗 고정 → 교사·학생 모두 같은 순서·같은 시각)
   v3.10.4: 스폰 창을 웨이브 앞쪽(50%)에 몰아 배치 → 타워가 없으면 실제로 성에 도착 */
function defenseSpawnPlan(minutes, waveIdx, seed, waveDur, mapIdx) {
  const spec = defenseWaveSpec(minutes, waveIdx);
  const rng = mulberry32((Number(seed) >>> 0) || 1);
  const kinds = [];
  spec.units.forEach(function (u) { for (let i = 0; i < u.count; i++) kinds.push(u.kind); });
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t;
  }
  const n = kinds.length;
  const dur = Math.max(4, Number(waveDur) || 20);
  const windowSec = Math.max(3, dur * 0.5);
  const bossKind = dfMapOf(mapIdx).boss;
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = 0.5 + ((k + 0.15 + rng() * 0.55) / Math.max(1, n)) * windowSec;
    out.push({ kind: kinds[k], spawnAt: Math.round(t * 1000) / 1000, boss: false });
  }
  spec.bosses.forEach(function (b) {
    const kind = b.kind === 'boss' ? bossKind : b.kind;
    for (let i = 0; i < b.count; i++) out.push({ kind: kind, spawnAt: b.delay + i * (b.gap || 8), boss: true });
  });
  out.sort(function (a, b) { return (a.spawnAt - b.spawnAt) || (a.boss ? 1 : 0) - (b.boss ? 1 : 0); });
  return out;
}

/* v3.10.4: 인원 스케일 최소 제한선 0.15 → 0.50 (1~8명 = 0.5 · 18명 = 1.0 · 27명 = 1.5)
   → 1인용(보통 난이도) 구울 HP 65 = Lv.1 궁수(14뎀) 5방 */
function defenseScaleFor(playerCount) {
  const n = Math.max(1, Number(playerCount) || 1);
  return Math.max(0.5, Math.round((n / 18) * 1000) / 1000);
}
function defenseDifficultyOf(v) {
  const k = String(v || '');
  return DF_DIFFICULTY[k] ? k : DF_DEFAULT_DIFFICULTY;
}
function defenseDifficultyMeta(v) { return DF_DIFFICULTY[defenseDifficultyOf(v)]; }
function defenseWaveSeed(room, waveIdx) {
  const meta = (room && room.meta) || {};
  const h = hashStr(String(meta.defenseStartedAt || 0) + '#' + Number(waveIdx || 0));
  return (h >>> 0) || 1;
}

/* ═════════════════════ v3.10.5 동적 난이도 조절 (DDA — 최대 침투 거리 기준) ═════════════════════
   웨이브가 끝날 때 ① 몬스터가 길 38칸 중 가장 멀리 온 비율(maxProgress 0~1) ② 이번 웨이브 성 피격 합계(castleDmg) 로
   다음 웨이브에 누적 적용할 배율을 정해요. 누적 범위 HP ×0.7~×2.0 · 속도 ×0.9~×1.35 (교사가 meta 에 기록 → 전원 같은 값) */
const DF_DDA = {
  hpMin: 0.7, hpMax: 2.0, spdMin: 0.9, spdMax: 1.35,
  crush:  { hp: 1.30, spd: 1.10, text: '⚠️ 초장에 컷! 다음 웨이브 대폭 강화!' },
  mild:   { hp: 1.15, spd: 1.00, text: '⚔️ 다음 웨이브가 조금 강해집니다!' },
  clutch: { hp: 1.00, spd: 1.00, text: '🔥 아슬아슬 명승부! 난이도 유지' },
  relief: { hp: 0.85, spd: 1.00, text: '🛡️ 성이 큰 피해! 다음 웨이브 완화' },
};
function defenseDdaTier(maxProgress, castleDmg) {
  const mp = clamp(Number(maxProgress) || 0, 0, 1);
  const cd = Math.max(0, Number(castleDmg) || 0);
  if (cd >= 5) return 'relief';          // 성 큰 피해 → 완화
  if (mp < 0.40) return 'crush';         // 초장 컷 → 대폭 강화
  if (mp < 0.70) return 'mild';          // 무난 방어 → 조금 강화
  return 'clutch';                       // 아슬아슬 명승부 → 유지
}
function defenseDdaNext(prevHp, prevSpd, maxProgress, castleDmg) {
  const tier = defenseDdaTier(maxProgress, castleDmg);
  const step = DF_DDA[tier];
  const hp0 = clamp(Number(prevHp) || 1, DF_DDA.hpMin, DF_DDA.hpMax);
  const spd0 = clamp(Number(prevSpd) || 1, DF_DDA.spdMin, DF_DDA.spdMax);
  const hp = clamp(Math.round(hp0 * step.hp * 1000) / 1000, DF_DDA.hpMin, DF_DDA.hpMax);
  const spd = clamp(Math.round(spd0 * step.spd * 1000) / 1000, DF_DDA.spdMin, DF_DDA.spdMax);
  return { tier: tier, hp: hp, spd: spd, text: step.text, maxProgress: clamp(Number(maxProgress) || 0, 0, 1), castleDmg: Math.max(0, Number(castleDmg) || 0) };
}
/* 웨이브 시작 순간 — 직전 웨이브에서 정해진 DDA 배너를 웨이브 시작 배너 뒤에 띄워요 (교사·학생 공용) */
function defenseDdaBannerAtWaveStart(role, meta, waveIdx) {
  if (!(waveIdx > 0)) return;
  const tier = String((meta && meta.defenseDdaTier) || '');
  const fromWave = Number(meta && meta.defenseDdaWave);
  if (!DF_DDA[tier] || !(fromWave === waveIdx - 1)) return;
  const txt = DF_DDA[tier].text;
  setTimeout(function () { defenseBanner(role, txt, 2600); }, 1650);
}

/* ── 타워 능력치 (레벨 1~3) ── */
function dfTowerPower(t) {
  const def = DF_TOWERS[t && t.type] || DF_TOWERS.heart;
  const i = clamp((Math.round(Number(t && t.lvl) || 1) - 1), 0, 2);
  return {
    type: def.id, kind: def.kind, lvl: i + 1,
    dmg: def.dmg[i], cd: def.cd[i], range: def.range[i],
    splash: def.splash ? def.splash[i] : 0,
    targets: def.targets ? def.targets[i] : 1,
    chain: def.chain ? def.chain[i] : 0,
    slow: def.slow ? def.slow[i] : 0,
  };
}
function dfTowerUpgradeCost(type, lvl) {
  const def = DF_TOWERS[type]; if (!def) return 0;
  const cur = clamp(Number(lvl) || 1, 1, 3);
  return cur >= 3 ? 0 : def.cost[cur]; // lvl1→cost[1], lvl2→cost[2]
}

/* ═════════════════════ 결정적 웨이브 시뮬레이션 (순수 로직 · v3.10.4 판타지) ═════════════════════ */
function defenseCreateSim(opts) {
  const o = opts || {};
  const mins = defenseDurationOf(o.minutes);
  const waveIdx = Math.max(0, Math.floor(Number(o.waveIdx) || 0));
  const waveDur = Math.max(1, Number(o.waveDur) || 20);
  const seed = (Number(o.seed) >>> 0) || 1;
  const diff = defenseDifficultyMeta(o.difficulty); // 교사 고정 난이도 체력·속도 배율
  const mapIdx = dfMapIndexNum(o.map);
  const mapDef = DF_MAPS[mapIdx];
  const ddaHp = clamp(Number(o.ddaHp) || 1, DF_DDA.hpMin, DF_DDA.hpMax);
  const ddaSpd = clamp(Number(o.ddaSpd) || 1, DF_DDA.spdMin, DF_DDA.spdMax);
  const scale = Math.max(0.05, Number(o.scale) || 1) * diff.hp * ddaHp;
  const towers = (Array.isArray(o.towers) ? o.towers : []).map(function (t) {
    return { tile: Number(t.tile), type: DF_TOWERS[t.type] ? t.type : 'heart', lvl: clamp(Math.round(Number(t.lvl) || 1), 1, 3), pid: String(t.pid || '') };
  }).filter(function (t) { return t.tile >= 0 && t.tile < DF_TILE_COUNT && !mapDef.set[t.tile]; });
  towers.sort(function (a, b) { return a.tile - b.tile; });
  towers.forEach(function (t) {
    const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; t.cd = 0;
    t.liveAt = 0; t.stunUntil = 0; t.pendingLvl = 0; t.pendingAt = 0;
  });
  const plan = defenseSpawnPlan(mins, waveIdx, seed, waveDur, mapIdx);
  const monsters = plan.map(function (p, i) {
    const def = DF_MOBS[p.kind] || DF_MOBS.slime;
    const maxHp = Math.max(1, Math.round(def.hp * scale));
    return {
      id: i, kind: p.kind, boss: !!def.boss, mini: !!def.mini, name: def.name, castle: def.castle || 1,
      maxHp: maxHp, hp: maxHp, spawnAt: p.spawnAt, state: 'wait',
      pathPos: 0, baseSpeed: def.speed * diff.speed * ddaSpd, speed: def.speed * diff.speed * ddaSpd, r: def.r, draw: def.draw,
      variant: 0, slow: 0, flash: 0, recoil: 0, x: 0, y: 0, enraged: false, summoned: false, nextStunAt: -1,
    };
  });
  const hasCHp = !(o.castleHp === undefined || o.castleHp === null || o.castleHp === '' || !isFinite(Number(o.castleHp)));
  const sim = {
    minutes: mins, waveIdx: waveIdx, waveDur: waveDur, seed: seed, scale: scale, map: mapIdx, mapKey: mapDef.key,
    difficulty: diff.id, difficultyHp: diff.hp, difficultySpeed: diff.speed,
    ddaHp: ddaHp, ddaSpd: ddaSpd, maxPos: 0, castleDmg: 0,
    time: 0, stepCount: 0, towers: towers, monsters: monsters, effects: [], events: [], scores: {}, bombs: [], popups: [],
    castleMax: DF_CASTLE_HP, castleHp: hasCHp ? clamp(Math.round(Number(o.castleHp)), 0, DF_CASTLE_HP) : DF_CASTLE_HP,
    castleDown: false, castleHitAt: -9, nextMonId: monsters.length, popSeq: 0, mvp: null,
    stats: { total: monsters.length, spawned: 0, alive: 0, killed: 0, escaped: 0, bosses: 0, killsBy: {} },
  };
  monsters.forEach(function (m) { if (m.boss) sim.stats.bosses++; });
  (Array.isArray(o.bombs) ? o.bombs : []).forEach(function (b, i) {
    sim.bombs.push({ id: String((b && b.id) || ('b' + i)), pid: String((b && b.pid) || ''), at: Math.max(0, Number(b && b.at) || 0), applied: false });
  });
  return sim;
}

function dfSimDamage(sim, m, dmg, pid, t) {
  if (!m || m.state !== 'live') return 0;
  const owner = String(pid || '');
  let sc = sim.scores[owner];
  if (!sc) sc = sim.scores[owner] = { damage: 0, kills: 0, bonus: 0, score: 0 };
  const dealt = Math.min(m.hp, Math.max(0, Number(dmg) || 0));
  m.hp -= dealt; m.flash = 0.18; m.recoil = 1;
  sc.damage += dealt;
  if (dealt > 0) {
    sim.popups.push({ x: m.x + ((m.id % 3) - 1) * 0.14, y: m.y - 0.3, val: Math.round(dealt), boss: !!m.boss, born: t, id: (sim.popSeq = (sim.popSeq || 0) + 1) });
    if (sim.popups.length > 70) sim.popups.splice(0, sim.popups.length - 70);
  }
  if (m.hp <= 0) {
    m.hp = 0; m.state = 'dead';
    sc.kills += 1;
    sc.bonus += Math.round(m.maxHp * DF_KILL_BONUS);
    sim.stats.killed += 1;
    sim.stats.killsBy[owner] = (sim.stats.killsBy[owner] || 0) + 1;
    sim.effects.push({ type: 'pop', x: m.x, y: m.y, born: t, life: 0.55, boss: m.boss, mini: m.mini });
    sim.events.push({ type: 'kill', kind: m.kind, boss: m.boss, mini: m.mini, id: m.id, name: m.name });
  }
  sc.score = sc.damage + sc.bonus;
  return dealt;
}

/* v3.10.4: 대왕 돌 골렘 — HP 50% 이하에서 작은 돌멩이 3마리 소환 (시뮬레이션 안에서 결정적으로 추가) */
function dfSimAddMonster(sim, kind, pathPos) {
  const def = DF_MOBS[kind] || DF_MOBS.slime;
  const maxHp = Math.max(1, Math.round(def.hp * sim.scale));
  const pos = clamp(Number(pathPos) || 0, 0, dfPathLength(sim.map) - 1);
  const pt = dfPathPoint(pos, sim.map);
  const m = {
    id: sim.nextMonId++, kind: kind, boss: !!def.boss, mini: !!def.mini, name: def.name, castle: def.castle || 1,
    maxHp: maxHp, hp: maxHp, spawnAt: sim.time, state: 'live', pathPos: pos,
    baseSpeed: def.speed * sim.difficultySpeed * sim.ddaSpd, speed: def.speed * sim.difficultySpeed * sim.ddaSpd, r: def.r, draw: def.draw,
    variant: 0, slow: 0, flash: 0.2, recoil: 0, x: pt.x, y: pt.y, enraged: false, summoned: false, nextStunAt: -1,
  };
  sim.monsters.push(m);
  sim.stats.total += 1; sim.stats.spawned += 1;
  sim.events.push({ type: 'spawn', kind: kind, boss: false, mini: false, id: m.id, summon: true, name: def.name });
  return m;
}

function defenseSimStep(sim) {
  const dt = DF_STEP;
  sim.time += dt; sim.stepCount += 1;
  const t = sim.time;
  const pathLen = dfPathLength(sim.map);
  // 0) 예약된 타워 강화 적용 (웨이브 중 강화 — at 시각에 맞춰 결정적)
  for (let ti = 0; ti < sim.towers.length; ti++) {
    const tw = sim.towers[ti];
    if (tw.pendingLvl && t >= tw.pendingAt) { tw.lvl = tw.pendingLvl; tw.pendingLvl = 0; }
  }
  // 1) 스폰
  for (let i = 0; i < sim.monsters.length; i++) {
    const m = sim.monsters[i];
    if (m.state === 'wait' && t >= m.spawnAt) {
      m.state = 'live';
      const pt = dfPathPoint(0, sim.map); m.x = pt.x; m.y = pt.y;
      sim.stats.spawned += 1;
      sim.events.push({ type: 'spawn', kind: m.kind, boss: m.boss, mini: m.mini, id: m.id, name: m.name });
    }
  }
  const live = [];
  for (let i = 0; i < sim.monsters.length; i++) { if (sim.monsters[i].state === 'live') live.push(sim.monsters[i]); }
  // 2) 얼음 마법사 둔화 오라
  for (let i = 0; i < live.length; i++) live[i].slow = 0;
  for (let ti = 0; ti < sim.towers.length; ti++) {
    const tw = sim.towers[ti];
    if (tw.type !== 'ice') continue;
    if (tw.liveAt && t < tw.liveAt) continue;
    if (tw.stunUntil && t < tw.stunUntil) continue;
    const p = dfTowerPower(tw);
    for (let i = 0; i < live.length; i++) {
      const m = live[i]; const dx = m.x - tw.x, dy = m.y - tw.y;
      const rr = p.range + m.r;
      if (dx * dx + dy * dy <= rr * rr && p.slow > m.slow) m.slow = p.slow;
    }
  }
  // 3) 보스 고유 기믹 — 오크 대장 폭주(속도 1.5배) · 대왕 돌 골렘 소환 · 붉은 드래곤 타워 기절
  for (let i = 0; i < live.length; i++) {
    const m = live[i];
    if (m.kind === 'orc' && !m.enraged && m.hp <= m.maxHp * 0.5) {
      m.enraged = true;
      sim.events.push({ type: 'enrage', kind: m.kind, id: m.id, name: m.name });
    }
    if (m.kind === 'golem' && !m.summoned && m.hp <= m.maxHp * 0.5) {
      m.summoned = true;
      sim.events.push({ type: 'summon', kind: m.kind, id: m.id, name: m.name });
      for (let k = 0; k < 3; k++) dfSimAddMonster(sim, 'pebble', Math.max(0.2, m.pathPos - 0.6 - k * 0.45));
    }
    if (m.kind === 'dragon') {
      if (m.nextStunAt < 0) m.nextStunAt = t + 4.5;
      if (t >= m.nextStunAt) {
        m.nextStunAt = t + 5.0;
        const cand = [];
        for (let ti = 0; ti < sim.towers.length; ti++) {
          const tw = sim.towers[ti];
          if (tw.liveAt && t < tw.liveAt) continue;
          const dx = tw.x - m.x, dy = tw.y - m.y;
          cand.push({ tw: tw, d2: dx * dx + dy * dy });
        }
        cand.sort(function (a, b) { return (a.d2 - b.d2) || (a.tw.tile - b.tw.tile); });
        let hit = 0;
        for (let k = 0; k < cand.length && k < 2; k++) {
          if (cand[k].d2 > 36) break; // 주변 6칸 안
          cand[k].tw.stunUntil = t + 2.0; hit++;
        }
        if (!hit && cand.length) { cand[0].tw.stunUntil = t + 2.0; hit = 1; }
        if (hit) sim.events.push({ type: 'stun', kind: m.kind, id: m.id, count: hit, name: m.name });
      }
    }
  }
  // 4) 이동
  for (let i = 0; i < live.length; i++) {
    const m = live[i];
    if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
    if (m.recoil > 0) m.recoil = Math.max(0, m.recoil - dt * 5);
    m.speed = m.baseSpeed * (m.enraged ? 1.5 : 1);
    m.pathPos += m.speed * (1 - m.slow) * dt;
    if (m.pathPos > sim.maxPos) sim.maxPos = m.pathPos; // v3.10.5 DDA: 이번 웨이브 최대 침투 거리
    if (m.pathPos >= pathLen - 1) {
      m.pathPos = pathLen - 1;
      const pt = dfPathPoint(m.pathPos, sim.map); m.x = pt.x; m.y = pt.y;
      m.state = 'escaped';
      sim.stats.escaped += 1;
      const cdmg = m.castle || 1;
      sim.castleDmg += cdmg; // v3.10.5 DDA: 이번 웨이브 성 피격 합계
      sim.castleHp = Math.max(0, sim.castleHp - cdmg);
      sim.castleHitAt = t;
      sim.events.push({ type: 'escape', kind: m.kind, boss: m.boss, id: m.id, dmg: cdmg, castleHp: sim.castleHp, name: m.name });
      if (sim.castleHp <= 0 && !sim.castleDown) { sim.castleDown = true; sim.events.push({ type: 'castleDown' }); }
    } else {
      const pt = dfPathPoint(m.pathPos, sim.map); m.x = pt.x; m.y = pt.y;
    }
  }
  // 5) 타워 발사
  for (let ti = 0; ti < sim.towers.length; ti++) {
    const tw = sim.towers[ti];
    if (tw.liveAt && t < tw.liveAt) continue;
    if (tw.stunUntil && t < tw.stunUntil) continue;
    if (tw.cd > 0) { tw.cd -= dt; if (tw.cd > 0) continue; }
    const p = dfTowerPower(tw);
    let target = null;
    for (let i = 0; i < live.length; i++) {
      const m = live[i]; if (m.state !== 'live') continue;
      const dx = m.x - tw.x, dy = m.y - tw.y; const rr = p.range + m.r;
      if (dx * dx + dy * dy <= rr * rr && (!target || m.pathPos > target.pathPos)) target = m;
    }
    if (!target) { tw.cd = 0; continue; }
    tw.cd = p.cd;
    sim.events.push({ type: 'fire', kind: tw.type, tile: tw.tile });
    if (tw.type === 'heart') {
      sim.effects.push({ type: 'beam', kind: 'heart', x1: tw.x, y1: tw.y, x2: target.x, y2: target.y, born: t, life: 0.18 });
      dfSimDamage(sim, target, p.dmg, tw.pid, t);
    } else if (tw.type === 'ice') {
      sim.effects.push({ type: 'ring', x: tw.x, y: tw.y, r: p.range, born: t, life: 0.45 });
      for (let i = 0; i < live.length; i++) {
        const m = live[i]; if (m.state !== 'live') continue;
        const dx = m.x - tw.x, dy = m.y - tw.y; const rr = p.range + m.r;
        if (dx * dx + dy * dy <= rr * rr) dfSimDamage(sim, m, p.dmg, tw.pid, t);
      }
    } else if (tw.type === 'popcorn') {
      const cx = target.x, cy = target.y;
      sim.effects.push({ type: 'burst', x: cx, y: cy, r: p.splash, born: t, life: 0.45 });
      for (let i = 0; i < live.length; i++) {
        const m = live[i]; if (m.state !== 'live') continue;
        const dx = m.x - cx, dy = m.y - cy; const rr = p.splash + m.r;
        if (dx * dx + dy * dy <= rr * rr) dfSimDamage(sim, m, p.dmg, tw.pid, t);
      }
    } else if (tw.type === 'star') {
      const pts = [{ x: tw.x, y: tw.y }];
      const hit = [];
      let cur = target;
      while (cur && hit.length < p.targets) {
        hit.push(cur);
        pts.push({ x: cur.x, y: cur.y });
        dfSimDamage(sim, cur, p.dmg, tw.pid, t);
        if (hit.length >= p.targets) break;
        let next = null, best = Infinity;
        for (let i = 0; i < live.length; i++) {
          const m = live[i]; if (m.state !== 'live' || hit.indexOf(m) >= 0) continue;
          const dx = m.x - cur.x, dy = m.y - cur.y; const d2 = dx * dx + dy * dy;
          if (d2 <= p.chain * p.chain && d2 < best) { best = d2; next = m; }
        }
        cur = next;
      }
      sim.effects.push({ type: 'chain', pts: pts, born: t, life: 0.26 });
    }
  }
  // 6) 전체 번개 폭탄
  for (let bi = 0; bi < sim.bombs.length; bi++) {
    const b = sim.bombs[bi];
    if (b.applied || t < b.at) continue;
    b.applied = true;
    sim.effects.push({ type: 'bomb', born: t, life: 0.7 });
    for (let i = 0; i < live.length; i++) {
      const m = live[i]; if (m.state !== 'live') continue;
      dfSimDamage(sim, m, DF_BOMB_DMG, b.pid || '__bomb', t);
    }
  }
  // 7) 효과·팝업 정리 (렌더러가 다 쓴 뒤)
  if (sim.stepCount % 15 === 0 && sim.effects.length) {
    sim.effects = sim.effects.filter(function (e) { return (t - e.born) < (e.life || 0.5); });
  }
  if (sim.stepCount % 15 === 0 && sim.popups.length) {
    sim.popups = sim.popups.filter(function (e) { return (t - e.born) < 0.8; });
  }
  let alive = 0;
  for (let i = 0; i < sim.monsters.length; i++) if (sim.monsters[i].state === 'live') alive++;
  sim.stats.alive = alive;
}

/* v3.10.4: 웨이브 중 실시간 설치·강화 — room 의 타워 목록을 sim 에 결정적으로 반영 (at 타임스탬프 기준) */
function defenseSimSyncTowers(sim, towers, phStartAt) {
  const out = { added: 0, upgraded: 0, placed: [] };
  if (!sim || !Array.isArray(towers)) return out;
  const have = {};
  for (let i = 0; i < sim.towers.length; i++) have[sim.towers[i].tile] = sim.towers[i];
  const start = Number(phStartAt) || 0;
  const mapSet = dfMapSet(sim.map);
  for (let i = 0; i < towers.length; i++) {
    const t = towers[i];
    if (!t || !DF_TOWERS[t.type]) continue;
    if (!(t.tile >= 0 && t.tile < DF_TILE_COUNT) || mapSet[t.tile]) continue;
    const at = t.at ? clamp((Number(t.at) - start) / 1000, 0, sim.waveDur) : 0;
    const lv = clamp(Math.round(Number(t.lvl) || 1), 1, 3);
    const cur = have[t.tile];
    if (!cur) {
      const c = dfTileCenter(t.tile);
      const liveAt = (t.at && at > sim.time + 0.05) ? at : 0;
      const nt = { tile: t.tile, type: t.type, lvl: lv, pid: String(t.pid || ''), x: c.x, y: c.y, cd: 0, liveAt: liveAt, stunUntil: 0, pendingLvl: 0, pendingAt: 0 };
      sim.towers.push(nt); have[t.tile] = nt;
      out.added += 1; out.placed.push(t.tile);
    } else {
      const targetLv = cur.pendingLvl || cur.lvl;
      if (lv > targetLv) {
        if (t.at && at > sim.time + 0.05) { cur.pendingLvl = lv; cur.pendingAt = at; }
        else cur.lvl = lv;
        out.upgraded += 1;
      }
    }
  }
  if (out.added) sim.towers.sort(function (a, b) { return a.tile - b.tile; });
  return out;
}

/* targetTime(초) 까지 고정 스텝으로 진행 (waveDur에서 정지) */
function defenseSimAdvance(sim, targetTime) {
  const cap = Math.min(Number(targetTime) || 0, sim.waveDur);
  let guard = 0;
  while (sim.time + DF_STEP <= cap + 1e-6 && guard < 12000) { defenseSimStep(sim); guard++; }
  return sim.time;
}
/* 테스트·밸런스용: 웨이브 한 판을 끝까지 돌려 점수만 돌려줘요 */
function defenseSimulateWave(opts) {
  const sim = defenseCreateSim(opts);
  defenseSimAdvance(sim, sim.waveDur);
  const scores = {};
  Object.keys(sim.scores).forEach(function (pid) { scores[pid] = Object.assign({}, sim.scores[pid]); });
  return { scores: scores, stats: Object.assign({}, sim.stats), time: sim.time };
}

/* ═════════════════════ 상태 · 배치표 도우미 ═════════════════════ */
function dfFmtClock(ms) {
  const s = Math.max(0, Math.ceil(Number(ms) / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function defenseEmptyPlayerState(now) {
  return { coins: 0, streak: 0, correct: 0, wrong: 0, damage: 0, kills: 0, bonus: 0, score: 0, bombUsed: 0, updatedAt: Number(now) || 0 };
}
function defenseNormalizePlayerState(raw) {
  const d = (raw && typeof raw === 'object') ? raw : {};
  const num = function (v, max) { return clamp(Math.round(Number(v) || 0), 0, max == null ? 1e9 : max); };
  return {
    coins: num(d.coins, 1e6),
    streak: num(d.streak, 1e4),
    correct: num(d.correct, 1e5),
    wrong: num(d.wrong, 1e5),
    damage: num(d.damage, 1e9),
    kills: num(d.kills, 1e6),
    bonus: num(d.bonus, 1e9),
    score: num(d.score, 1e9),
    bombUsed: num(d.bombUsed, 1e4),
    updatedAt: Number(d.updatedAt) || 0,
  };
}
function defensePlayerState(room, pid) {
  const p = room && room.players && room.players[pid];
  return defenseNormalizePlayerState(p && p.defense);
}
function defenseTowersOf(room, mapIdx) {
  const map = (room && room.defenseTowers) || {};
  const mi = (mapIdx === undefined || mapIdx === null) ? defenseMapIndex(room) : dfMapIndexNum(mapIdx);
  const pathSet = dfMapSet(mi);
  const list = [];
  Object.keys(map).forEach(function (k) {
    const t = map[k];
    if (!t || typeof t !== 'object') return;
    const tile = Number(k);
    if (!(tile >= 0 && tile < DF_TILE_COUNT) || pathSet[tile]) return;
    if (!DF_TOWERS[t.type]) return;
    list.push({ tile: tile, type: t.type, lvl: clamp(Math.round(Number(t.lvl) || 1), 1, 3), pid: String(t.pid || ''), at: Number(t.at) || 0 });
  });
  list.sort(function (a, b) { return a.tile - b.tile; });
  return list;
}
function defenseTowersMap(room, mapIdx) {
  const out = {};
  defenseTowersOf(room, mapIdx).forEach(function (t) { out[t.tile] = t; });
  return out;
}
function defensePlayerTowers(room, pid, mapIdx) {
  return defenseTowersOf(room, mapIdx).filter(function (t) { return t.pid === pid; });
}
function defenseBombsOf(room) {
  const map = (room && room.defenseBombs) || {};
  const list = [];
  Object.keys(map).forEach(function (k) {
    const b = map[k]; if (!b || typeof b !== 'object') return;
    list.push({ id: k, pid: String(b.pid || ''), wave: Number(b.wave) || 0, ts: Number(b.ts) || 0 });
  });
  list.sort(function (a, b) { return a.ts - b.ts; });
  return list;
}
function defenseBombAvailable(room, pid) {
  const meta = (room && room.meta) || {};
  const mins = defenseDurationOf(meta.gameMinutes);
  if (mins !== 7 && mins !== 10) return false;
  const ph = defensePhaseAt(room, Date.now());
  if (ph.type !== 'wave' || ph.wave < 2) return false; // 후반 웨이브(3번째 웨이브부터)
  const mine = defensePlayerTowers(room, pid);
  if (mine.length < defenseMaxTowers(room)) return false;
  if (!mine.every(function (t) { return t.lvl >= 3; })) return false;
  const st = defensePlayerState(room, pid);
  if (st.coins < DF_BOMB_COST) return false;
  if (defenseBombsOf(room).some(function (b) { return b.pid === pid && b.wave === ph.wave; })) return false;
  return true;
}

/* 순위 행 만들기 — opts.extra(pid→{score,damage,kills,bonus})가 있으면 더한 점수로 정렬 */
function defenseRankRows(room, opts) {
  const o = opts || {};
  const players = (room && room.players) || {};
  const rows = Object.keys(players).map(function (pid) {
    const p = players[pid] || {};
    const st = defenseNormalizePlayerState(p.defense);
    const ex = (o.extra && o.extra[pid]) || null;
    const damage = st.damage + (ex ? (Number(ex.damage) || 0) : 0);
    const kills = st.kills + (ex ? (Number(ex.kills) || 0) : 0);
    const bonus = st.bonus + (ex ? (Number(ex.bonus) || 0) : 0);
    const score = (ex && ex.absolute != null) ? (Number(ex.score) || 0) : (st.score + (ex ? (Number(ex.score) || 0) : 0));
    return {
      id: pid, pid: pid, name: p.name || '친구', avatar: p.avatar || null,
      joinedAt: Number(p.joinedAt) || 0,
      coins: st.coins, correct: st.correct,
      damage: damage, kills: kills, bonus: bonus, score: Math.max(damage + bonus, score),
    };
  });
  rows.sort(function (a, b) {
    return (b.score - a.score) || (b.kills - a.kills) || (b.correct - a.correct) || (a.joinedAt - b.joinedAt) || String(a.name).localeCompare(String(b.name), 'ko');
  });
  rows.forEach(function (r, i) { r.rank = i + 1; });
  return rows;
}
function defenseFinalRows(room) {
  const fin = (room && room.defenseFinal) || null;
  if (fin && Array.isArray(fin.rows) && fin.rows.length) {
    return fin.rows.map(function (r, i) {
      return {
        id: String(r.pid || ''), pid: String(r.pid || ''), name: r.name || '친구', avatar: r.avatar || null,
        score: Number(r.score) || 0, damage: Number(r.damage) || 0, kills: Number(r.kills) || 0, bonus: Number(r.bonus) || 0,
        correct: Number(r.correct) || 0, coins: Number(r.coins) || 0, rank: Number(r.rank) || (i + 1),
      };
    }).sort(function (a, b) { return a.rank - b.rank; });
  }
  return defenseRankRows(room);
}

/* ═════════════════════ 방 판별 · 시작/종료 (교사) ═════════════════════ */
function isDefenseRoom(room) {
  return !!(room && room.meta && normalizeTeacherMode(room.meta.mode) === 'defense');
}
function defenseStartKey(room) {
  const m = (room && room.meta) || {};
  return String(m.defenseStartedAt || m.gameStartedAt || 0) + ':' + String(m.gameEndsAt || 0);
}
async function startDefenseClass(room, quizView, active, shufQ, shufO) {
  const mins = defenseDurationOf((room.meta && room.meta.gameMinutes) || T.gameMinutes || DF_DEFAULT_MIN);
  const tl = defenseTimeline(mins);
  const now = Date.now();
  const totalMs = tl.totalSec * 1000;
  const patch = {
    quiz: { title: quizView.title || '퀴즈', questions: active },
    answers: {}, mini: null, defenseTowers: null, defenseBombs: null, defenseFinal: null,
    'meta/state': 'question', 'meta/qIndex': 0, 'meta/total': active.length,
    'meta/quizTitle': quizView.title || '퀴즈', 'meta/mode': 'defense',
    'meta/shuffleQuestions': shufQ, 'meta/shuffleOptions': shufO,
    'meta/gameMinutes': mins, 'meta/defenseStartedAt': now, 'meta/defenseEndedAt': 0,
    'meta/defenseMap': Math.floor(Math.random() * DF_MAPS.length), 'meta/defenseCastleHp': DF_CASTLE_HP,
    'meta/defensePhaseIdx': -1, 'meta/defensePhaseAt': 0, 'meta/defenseWaveIdx': -1, 'meta/defenseScale': 0,
    'meta/defenseDdaHp': 1, 'meta/defenseDdaSpd': 1, 'meta/defenseDdaTier': '', 'meta/defenseDdaWave': -1,
    'meta/gameStartedAt': now, 'meta/gameEndsAt': now + totalMs, 'meta/endReason': null,
    'meta/questionStartedAt': 0, 'meta/questionEndsAt': 0, 'meta/updatedAt': now,
    'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null, 'meta/miniSeed': 0, 'meta/miniMode': 0,
  };
  Object.keys(room.players || {}).forEach(function (pid) { patch['players/' + pid + '/defense'] = defenseEmptyPlayerState(now); });
  try {
    await adapter.update(T.pin, '', patch);
  } catch (e) {
    console.error(e);
    toast('별빛 판타지 디펜스를 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!Object.keys(room.players || {}).length) toast('입장한 친구가 없어요. 혼자서 테스트로 진행할게요.');
  T.dfEnding = false; T.dfLastSec = 0;
  audio.newRound(); audio.sfx('alarm');
}

async function finishDefenseGame(reason) {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'question' || T.busy || T.dfEnding) return;
  T.dfEnding = true; T.busy = true;
  try {
    const df = T.defense;
    const live = {};
    if (df && df.sim) {
      Object.keys(df.sim.scores).forEach(function (pid) { live[pid] = df.sim.scores[pid]; });
    }
    const rows = defenseRankRows(room, { extra: live }).map(function (r) {
      return { pid: r.pid, name: r.name, avatar: r.avatar, score: r.score, damage: r.damage, kills: r.kills, bonus: r.bonus, correct: r.correct, coins: r.coins, rank: r.rank };
    });
    const now = Date.now();
    await adapter.update(T.pin, '', {
      defenseFinal: { ts: now, reason: reason || 'time', minutes: defenseDurationOf(room.meta.gameMinutes), rows: rows },
      'meta/state': 'podium', 'meta/endReason': reason || 'time', 'meta/defenseEndedAt': now, 'meta/updatedAt': now,
    });
  } catch (e) { console.error(e); T.dfEnding = false; }
  T.busy = false;
}

/* ═════════════════════ 스프라이트 · 캔버스 렌더러 (v3.10.4 판타지: 낮 초원 + 성 + 노란 길 + 풀숲) ═════════════════════ */
const DF_SPR = { imgs: {}, started: false, loaded: 0, total: 0 };
function defenseSprites() {
  if (DF_SPR.started) return DF_SPR;
  DF_SPR.started = true;
  const keys = Object.keys(DF_SPRITE_FILES);
  DF_SPR.total = keys.length;
  keys.forEach(function (k) {
    const file = DF_SPRITE_FILES[k];
    const img = new Image();
    img.onload = function () { DF_SPR.imgs[k] = img; DF_SPR.loaded += 1; };
    img.onerror = function () { DF_SPR.imgs[k] = null; };
    img.src = DF_ASSET_BASE + file;
    DF_SPR.imgs[k] = DF_SPR.imgs[k] || null;
  });
  return DF_SPR;
}
function dfSpriteFor(key) { return DF_SPR.imgs[key] || null; }
function dfRoundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
function dfDrawStar(g, cx, cy, R, r, fill, stroke) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = (i % 2 === 0) ? R : r;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(1, R * 0.12); g.stroke(); }
}
function dfEaseOutBack(t) {
  const c1 = 1.70158, c3 = c1 + 1;
  const x = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
function dfCanvasLayout(canvas) {
  const W = Math.max(120, canvas.clientWidth || 300);
  const H = Math.max(80, canvas.clientHeight || 200);
  const cell = Math.min(W / DF_COLS, H / DF_ROWS);
  return { W: W, H: H, cell: cell, ox: (W - cell * DF_COLS) / 2, oy: (H - cell * DF_ROWS) / 2 };
}
/* 성 배치 (v3.10.6) — 거대 성(+50%) · 좌우 반전(성문이 길 오는 왼쪽을 정면으로) · 오른쪽으로 걸쳐 약 72% 노출 */
const DF_CASTLE_ASP = 420 / 461;   // castle-*.webp 가로/세로 비율
const DF_CASTLE_GATE_U = 0.638;    // 원본 스프라이트 안 성문 중심 x 비율 (좌우 반전 후 1 - 0.638)
const DF_CASTLE_GATE_V = 0.90;     // 원본 스프라이트 안 성문 바닥 y 비율
const DF_CASTLE_SCALE = 1.50;      // v3.10.5(높이 2.18칸) 대비 +50% 확대
const DF_CASTLE_VISIBLE = 0.72;    // 보드 오른쪽으로 걸쳐 보이는 비율 (나머지 28%는 보드 밖 · 캔버스 경계가 클립)
function dfCastleAnchor(L, mapIdx) {
  const tiles = dfMapPath(mapIdx);
  const rc = dfTileRC(tiles[tiles.length - 1]);
  const cell = L.cell;
  const endX = L.ox + (rc.c + 0.5) * cell;
  const endY = L.oy + (rc.r + 0.5) * cell;
  const boardRight = L.ox + cell * DF_COLS;
  const h = cell * 2.18 * DF_CASTLE_SCALE;
  const w = h * DF_CASTLE_ASP;
  const left = boardRight - w * DF_CASTLE_VISIBLE;
  const minTop = L.oy + cell * 0.04;
  let top = endY + cell * 0.62 - h;
  if (top < minTop) top = minTop;   // 위쪽 끝이 보드 밖으로 잘리지 않게
  const bottomY = top + h;
  return {
    left: left, top: top, w: w, h: h, bottomY: bottomY,
    x: left + w / 2, y: endY,
    gateX: left + (1 - DF_CASTLE_GATE_U) * w, gateY: top + DF_CASTLE_GATE_V * h,
    endX: endX, endY: endY,
  };
}

/* v3.10.6: 매트 3대 테마 — ① 매트 올리브 초원 ② 매트 황토 사막 ③ 매트 회백 설원 (확정 프리뷰 톤 그대로) */
const DF_MATTE_THEMES = [
  { key: 'meadow',
    base: '#6d8749', blotL: 'rgba(196,214,150,0.05)', blotD: 'rgba(44,60,28,0.06)',
    tile: [122, 148, 86], tileLine: 'rgba(50,66,32,0.66)', tileHi: 'rgba(226,238,190,0.09)',
    grainD: 'rgba(46,62,28,0.22)', grainL: 'rgba(214,228,170,0.20)',
    road: '#c2a278', roadLight: '#cbad83', roadLine: '#7b6544', roadShadow: 'rgba(44,58,28,0.26)',
    pebble: '#a48a66', pebbleHi: 'rgba(196,172,134,0.55)', pebbleLine: 'rgba(100,80,52,0.62)', pebbleDot: 'rgba(112,90,60,0.60)',
    portalLight: '#ebe3cf', portalRing: '#60387e', portalDark: '#2c1640',
    frameIn: 'rgba(30,42,20,0.45)' },
  { key: 'desert',
    base: '#a68c60', blotL: 'rgba(236,212,166,0.06)', blotD: 'rgba(110,86,52,0.07)',
    tile: [190, 158, 112], tileLine: 'rgba(102,80,48,0.66)', tileHi: 'rgba(255,240,200,0.10)',
    grainD: 'rgba(108,82,48,0.24)', grainL: 'rgba(244,222,174,0.20)',
    road: '#b8905d', roadLight: '#c29a66', roadLine: '#6d5330', roadShadow: 'rgba(84,62,30,0.26)',
    pebble: '#8f734c', pebbleHi: 'rgba(178,150,108,0.55)', pebbleLine: 'rgba(78,58,30,0.64)', pebbleDot: 'rgba(96,72,40,0.58)',
    portalLight: '#efe3c8', portalRing: '#924b2a', portalDark: '#44200f',
    frameIn: 'rgba(72,52,24,0.45)' },
  { key: 'snow',
    base: '#a3adb6', blotL: 'rgba(250,253,255,0.08)', blotD: 'rgba(96,110,124,0.07)',
    tile: [202, 210, 216], tileLine: 'rgba(100,112,124,0.62)', tileHi: 'rgba(255,255,255,0.12)',
    grainD: 'rgba(108,122,136,0.20)', grainL: 'rgba(255,255,255,0.28)',
    road: '#adb7c0', roadLight: '#b8c2ca', roadLine: '#66727d', roadShadow: 'rgba(66,80,94,0.26)',
    pebble: '#7d8994', pebbleHi: 'rgba(190,198,206,0.55)', pebbleLine: 'rgba(52,64,76,0.62)', pebbleDot: 'rgba(74,86,98,0.58)',
    portalLight: '#eef2f5', portalRing: '#2f5a9e', portalDark: '#12204a',
    frameIn: 'rgba(46,58,70,0.45)' },
];
function dfThemeOf(mi) { return DF_MATTE_THEMES[dfMapIndexNum(mi)] || DF_MATTE_THEMES[0]; }

/* 정적 배경 (v3.10.6 매트) — 무광 종이/흙 그레인 + 어두운 1px 실선 타일 + 따뜻한 흙길 + 무광 납작 돌멩이 + 지역 가장자리 소품 — 크기/맵 바뀔 때만 다시 그림 */
function dfBuildStaticCanvas(W, H, L, dpr, mapIdx) {
  const mi = dfMapIndexNum(mapIdx);
  const mapDef = DF_MAPS[mi];
  const pathSet = mapDef.set;
  const th = dfThemeOf(mi);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = L.cell, ox = L.ox, oy = L.oy;
  const rnd = mulberry32(20270102 + mi * 977);
  const rr = function (a, b) { return a + rnd() * (b - a); };
  const bw = cell * DF_COLS, bh = cell * DF_ROWS;

  /* ── 1) 바탕 — 무광 단색 + 낮은 대비의 불규칙한 흙/종이 얼룩 (매끈한 원형 광택 없음) ── */
  g.fillStyle = th.base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const bx = rr(ox - cell, ox + bw + cell), by = rr(oy - cell, oy + bh + cell);
    const rx = cell * rr(1.1, 2.8), ry = cell * rr(0.8, 2.0);
    g.save(); g.translate(bx, by); g.rotate(rr(0, 3.1416));
    g.fillStyle = rnd() < 0.5 ? th.blotL : th.blotD;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 6.2832); g.fill();
    g.restore();
  }

  /* ── 2) 설치 칸 타일 — 무광 라운드 사각형 + 은은한 어두운 1px 실선만 (흰 유리 테두리 제거) ── */
  for (let r = 0; r < DF_ROWS; r++) {
    for (let cc = 0; cc < DF_COLS; cc++) {
      const tile = cc + r * DF_COLS;
      if (pathSet[tile]) continue;
      const x = ox + cc * cell, y = oy + r * cell, pad = cell * 0.05, rad = cell * 0.115;
      const jit = Math.round((rnd() - 0.5) * 9);
      dfRoundRect(g, x + pad, y + pad, cell - pad * 2, cell - pad * 2, rad);
      g.fillStyle = 'rgb(' + clamp(th.tile[0] + jit, 0, 255) + ',' + clamp(th.tile[1] + jit, 0, 255) + ',' + clamp(th.tile[2] + Math.round(jit * 0.7), 0, 255) + ')';
      g.fill();
      // 옅은 안쪽 상단 빛 (무광 종이 질감 — 유리 반사 아님)
      g.strokeStyle = th.tileHi; g.lineWidth = Math.max(1, cell * 0.018);
      g.beginPath(); g.moveTo(x + pad + cell * 0.13, y + pad + cell * 0.04); g.lineTo(x + cell - pad - cell * 0.13, y + pad + cell * 0.04); g.stroke();
      // 은은한 어두운 1px 실선 테두리
      dfRoundRect(g, x + pad, y + pad, cell - pad * 2, cell - pad * 2, rad);
      g.strokeStyle = th.tileLine; g.lineWidth = Math.max(1, cell * 0.015); g.stroke();
      // 타일 안 미세 스펙클
      for (let k = 0; k < 5; k++) {
        g.fillStyle = rnd() < 0.5 ? th.grainD : th.grainL;
        g.beginPath(); g.arc(x + rr(pad + cell * 0.07, cell - pad - cell * 0.07), y + rr(pad + cell * 0.07, cell - pad - cell * 0.07), Math.max(0.7, cell * rr(0.008, 0.016)), 0, 6.2832); g.fill();
      }
    }
  }

  /* ── 3) 지역별 가장자리 소품 (초원=덤불 · 사막=선인장 · 설원=눈 덮인 소나무) ── */
  const propBush = function (cx, cy, s) {
    g.fillStyle = 'rgba(40,58,24,0.26)'; g.beginPath(); g.ellipse(cx, cy + s * 0.50, s * 0.96, s * 0.28, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#587a3c'; g.beginPath(); g.ellipse(cx, cy + s * 0.22, s * 0.92, s * 0.46, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#688c47'; g.beginPath(); g.arc(cx - s * 0.04, cy - s * 0.16, s * 0.58, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(146,176,104,0.28)'; g.beginPath(); g.arc(cx - s * 0.2, cy - s * 0.34, s * 0.2, 0, 6.2832); g.fill();
  };
  const propCactus = function (cx, cy, s) {
    g.fillStyle = 'rgba(92,68,34,0.24)'; g.beginPath(); g.ellipse(cx, cy + s * 1.52, s * 0.86, s * 0.22, 0, 0, 6.2832); g.fill();
    const grn = '#4f8a57', grnD = '#3e7346';
    g.fillStyle = grn;
    dfRoundRect(g, cx - s * 0.30, cy - s * 0.82, s * 0.60, s * 2.34, s * 0.30); g.fill();
    dfRoundRect(g, cx - s * 0.98, cy - s * 0.34, s * 0.42, s * 0.80, s * 0.21); g.fill();
    dfRoundRect(g, cx - s * 0.86, cy - s * 0.14, s * 0.80, s * 0.36, s * 0.18); g.fill();
    dfRoundRect(g, cx + s * 0.58, cy - s * 0.60, s * 0.42, s * 0.80, s * 0.21); g.fill();
    dfRoundRect(g, cx + s * 0.10, cy - s * 0.40, s * 0.80, s * 0.36, s * 0.18); g.fill();
    g.fillStyle = grnD; g.fillRect(cx - s * 0.06, cy - s * 0.68, s * 0.09, s * 2.08);
  };
  const propPine = function (cx, cy, s) {
    g.fillStyle = 'rgba(64,78,92,0.26)'; g.beginPath(); g.ellipse(cx, cy + s * 1.02, s * 0.72, s * 0.2, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#4a4334'; g.fillRect(cx - s * 0.09, cy + s * 0.74, s * 0.18, s * 0.32);
    g.fillStyle = '#3d6b55';
    g.beginPath(); g.moveTo(cx, cy - s * 0.88); g.lineTo(cx + s * 0.62, cy + s * 0.22); g.lineTo(cx - s * 0.62, cy + s * 0.22); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx, cy - s * 0.26); g.lineTo(cx + s * 0.86, cy + s * 0.86); g.lineTo(cx - s * 0.86, cy + s * 0.86); g.closePath(); g.fill();
    // 눈 덮인 꼭대기
    g.fillStyle = '#e9eff3';
    g.beginPath(); g.moveTo(cx, cy - s * 0.88); g.lineTo(cx + s * 0.36, cy - s * 0.12); g.lineTo(cx + s * 0.16, cy - s * 0.24); g.lineTo(cx + s * 0.02, cy - s * 0.04); g.lineTo(cx - s * 0.16, cy - s * 0.24); g.lineTo(cx - s * 0.36, cy - s * 0.12); g.closePath(); g.fill();
    g.fillStyle = 'rgba(233,239,243,0.92)';
    g.beginPath(); g.moveTo(cx - s * 0.44, cy + s * 0.40); g.lineTo(cx + s * 0.44, cy + s * 0.40); g.lineTo(cx + s * 0.64, cy + s * 0.64); g.lineTo(cx - s * 0.64, cy + s * 0.64); g.closePath(); g.fill();
  };
  const themeKey = th.key;
  const propFn = themeKey === 'desert' ? propCactus : (themeKey === 'snow' ? propPine : propBush);
  const propS = themeKey === 'desert' ? cell * 0.15 : (themeKey === 'snow' ? cell * 0.15 : cell * 0.20);
  const edgeProps = [];
  for (let cc = 0; cc < DF_COLS; cc++) {
    if (!pathSet[cc] && rnd() < 0.70) edgeProps.push([ox + (cc + rr(0.28, 0.72)) * cell, oy + cell * (themeKey === 'desert' ? 0.56 : 0.30)]);
    if (!pathSet[cc + (DF_ROWS - 1) * DF_COLS] && rnd() < 0.70) edgeProps.push([ox + (cc + rr(0.28, 0.72)) * cell, oy + cell * (DF_ROWS - (themeKey === 'desert' ? 0.68 : 0.30))]);
  }
  for (let r = 1; r < DF_ROWS - 1; r++) {
    if (!pathSet[0 + r * DF_COLS] && rnd() < 0.55) edgeProps.push([ox + cell * 0.30, oy + (r + rr(0.30, 0.70)) * cell]);
    if (!pathSet[(DF_COLS - 1) + r * DF_COLS] && rnd() < 0.55) edgeProps.push([ox + cell * (DF_COLS - 0.30), oy + (r + rr(0.30, 0.70)) * cell]);
  }
  edgeProps.forEach(function (p) { propFn(p[0], p[1], propS); });

  /* ── 4) 길 — 따뜻한 흙길 (둥근 코너 · 은은한 어두운 1px 실선 · 무광 납작 돌멩이) ── */
  const pts = mapDef.tiles.map(function (t) { const rc = dfTileRC(t); return { x: ox + (rc.c + 0.5) * cell, y: oy + (rc.r + 0.5) * cell }; });
  const tracePath = function (ctx) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); };
  const pathW = cell * 0.90;
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.shadowColor = th.roadShadow; g.shadowBlur = cell * 0.18; g.shadowOffsetY = cell * 0.05;
  tracePath(g); g.strokeStyle = th.roadShadow; g.lineWidth = pathW + cell * 0.06; g.stroke();
  g.restore();
  g.lineJoin = 'round'; g.lineCap = 'round';
  tracePath(g); g.strokeStyle = th.roadLine; g.lineWidth = pathW + cell * 0.055; g.stroke();
  tracePath(g); g.strokeStyle = th.road; g.lineWidth = pathW; g.stroke();
  tracePath(g); g.strokeStyle = th.roadLight; g.lineWidth = pathW * 0.74; g.stroke();

  /* 무광 납작 돌멩이 — 작은 네모 판석 제거, 불규칙한 납작 돌멩이 + 티끌 */
  const blob = function (bx, by, rad, pr) {
    const n = 7, vp = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + 0.35;
      const rj = rad * (0.72 + pr() * 0.5);
      vp.push([bx + Math.cos(a) * rj * 1.12, by + Math.sin(a) * rj * 0.84]);
    }
    g.beginPath();
    const mid = function (p, q) { return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
    const m0 = mid(vp[n - 1], vp[0]);
    g.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const p = vp[i], q = vp[(i + 1) % n], m = mid(p, q);
      g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    g.closePath();
  };
  mapDef.tiles.forEach(function (t, ti) {
    const rc = dfTileRC(t);
    const cx = ox + (rc.c + 0.5) * cell, cy = oy + (rc.r + 0.5) * cell;
    const pr = mulberry32(7100 + mi * 131 + ti * 17);
    const n = 5 + Math.floor(pr() * 3);
    for (let k = 0; k < n; k++) {
      const ax = cx + (pr() - 0.5) * cell * 0.62, ay = cy + (pr() - 0.5) * cell * 0.60;
      const rad = cell * (0.045 + pr() * 0.055);
      blob(ax, ay, rad, pr);
      g.fillStyle = th.pebble; g.fill();
      g.strokeStyle = th.pebbleLine; g.lineWidth = Math.max(1, cell * 0.013); g.stroke();
      g.fillStyle = th.pebbleHi;
      g.beginPath(); g.ellipse(ax - rad * 0.18, ay - rad * 0.26, rad * 0.5, rad * 0.22, -0.3, 0, 6.2832); g.fill();
    }
    for (let k = 0; k < 6; k++) {
      g.fillStyle = th.pebbleDot;
      g.beginPath(); g.arc(cx + (pr() - 0.5) * cell * 0.8, cy + (pr() - 0.5) * cell * 0.78, Math.max(0.8, cell * (0.012 + pr() * 0.014)), 0, 6.2832); g.fill();
    }
  });

  /* ── 5) 시작 지점 — 매트 소환진 (옅은 테 · 테마 고리 · 짙은 중심) ── */
  {
    const p = pts[0], R = Math.max(6, cell * 0.34);
    g.fillStyle = th.portalLight; g.beginPath(); g.arc(p.x, p.y, R, 0, 6.2832); g.fill();
    g.fillStyle = th.portalRing; g.beginPath(); g.arc(p.x, p.y, R * 0.86, 0, 6.2832); g.fill();
    g.fillStyle = th.portalDark; g.beginPath(); g.arc(p.x, p.y, R * 0.56, 0, 6.2832); g.fill();
  }

  /* ── 6) 전체 무광 종이/흙 그레인 — 미세 스펙클 + 짧은 티끌 획 ── */
  for (let i = 0; i < 1100; i++) {
    const gx = rr(ox, ox + bw), gy = rr(oy, oy + bh);
    g.fillStyle = rnd() < 0.5 ? th.grainD : th.grainL;
    g.beginPath(); g.arc(gx, gy, Math.max(0.7, cell * rr(0.006, 0.013)), 0, 6.2832); g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 170; i++) {
    const gx = rr(ox, ox + bw), gy = rr(oy, oy + bh);
    const a = rr(0.6, 2.5), len = cell * rr(0.028, 0.065);
    g.strokeStyle = rnd() < 0.5 ? th.grainD : th.grainL;
    g.lineWidth = Math.max(0.8, cell * 0.013);
    g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + Math.cos(a) * len, gy + Math.sin(a) * len); g.stroke();
  }

  /* ── 7) 보드 테두리 프레임 — 얇은 밝은 테 + 어두운 실선 ── */
  dfRoundRect(g, ox - cell * 0.06, oy - cell * 0.06, bw + cell * 0.12, bh + cell * 0.12, cell * 0.30);
  g.strokeStyle = 'rgba(255,255,255,0.42)'; g.lineWidth = Math.max(2, cell * 0.05); g.stroke();
  dfRoundRect(g, ox - cell * 0.015, oy - cell * 0.015, bw + cell * 0.03, bh + cell * 0.03, cell * 0.28);
  g.strokeStyle = th.frameIn; g.lineWidth = Math.max(1.5, cell * 0.035); g.stroke();
  return c;
}
/* 좌표 → 가장 가까운 길 칸 (숲 장식이 길 위에 그려지지 않게) */
function dfPathTileNear(x, y, L) {
  const cc = clamp(Math.floor((x - L.ox) / L.cell), 0, DF_COLS - 1);
  const rr = clamp(Math.floor((y - L.oy) / L.cell), 0, DF_ROWS - 1);
  return cc + rr * DF_COLS;
}

/* 붉은 피격 플래시용 실루엣 캐시 (성 스프라이트 단계별) */
const DF_CASTLE_TINT_CACHE = {};
function dfCastleTint(stage, img) {
  if (DF_CASTLE_TINT_CACHE[stage]) return DF_CASTLE_TINT_CACHE[stage];
  try {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || img.width || 420) / 2));
    c.height = Math.max(1, Math.round((img.naturalHeight || img.height || 461) / 2));
    const tg = c.getContext('2d');
    tg.drawImage(img, 0, 0, c.width, c.height);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = '#ff3a1e'; tg.fillRect(0, 0, c.width, c.height);
    DF_CASTLE_TINT_CACHE[stage] = c;
    return c;
  } catch (e) { return null; }
}

/* 동적 장면 (성 · 타워 · 몬스터 · 이펙트 · 데미지 숫자 · 성 HP) — 교사 보드와 학생 전투 캔버스 공용 */
function dfRenderScene(canvas, holder, scene) {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(1, Math.round(canvas.clientWidth * dpr)), ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const g = canvas.getContext('2d');
  if (!g) return;
  const L = dfCanvasLayout(canvas);
  const sim = scene.sim || null;
  const mi = dfMapIndexNum(scene.map !== undefined ? scene.map : (sim ? sim.map : 0));
  const skey = mi + ':' + L.W + 'x' + L.H + '@' + dpr;
  if (holder.staticKey !== skey || !holder.staticCanvas) {
    holder.staticCanvas = dfBuildStaticCanvas(L.W, L.H, L, dpr, mi);
    holder.staticKey = skey;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cw, ch);
  g.drawImage(holder.staticCanvas, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = L.cell, ox = L.ox, oy = L.oy;
  const px = function (x) { return ox + x * cell; };
  const py = function (y) { return oy + y * cell; };
  const now = scene.now || Date.now();
  const simT = sim ? sim.time : 0;

  // 0) 거대 성 — HP 비율 3단계 스프라이트 · 좌우 반전(성문이 길 오는 왼쪽을 정면으로) · 피격 흔들림 + 붉은 플래시
  {
    const cas = dfCastleAnchor(L, mi);
    const maxHp = sim ? sim.castleMax : DF_CASTLE_HP;
    const hp = sim ? sim.castleHp : (scene.castleHp != null ? scene.castleHp : DF_CASTLE_HP);
    const ratio = clamp(hp / Math.max(1, maxHp), 0, 1);
    const stage = ratio > 0.5 ? 'castleFull' : (ratio > 0.2 ? 'castleDamaged' : 'castleCritical');
    const hitAge = sim ? (sim.time - (sim.castleHitAt != null ? sim.castleHitAt : -9)) : 9;
    const hitK = hitAge >= 0 && hitAge < 0.42 ? (1 - hitAge / 0.42) : 0;
    const casShake = hitK > 0 ? Math.sin(hitAge * 62) * cell * 0.08 * hitK : 0;
    const cimg = dfSpriteFor(stage);
    if (cimg) {
      // 성 아래 부드러운 무광 그림자
      g.fillStyle = 'rgba(22,30,14,0.24)';
      g.beginPath(); g.ellipse(cas.left + cas.w * 0.5, cas.bottomY - cas.h * 0.03, cas.w * 0.44, cas.h * 0.085, 0, 0, 6.2832); g.fill();
      // v3.10.6: 좌우 반전(scale(-1,1)) — 성문이 길 오는 쪽(왼쪽)을 정면으로
      g.save(); g.translate(casShake, 0);
      g.translate(cas.left + cas.w, cas.top); g.scale(-1, 1);
      g.drawImage(cimg, 0, 0, cas.w, cas.h);
      g.restore();
      if (hitK > 0) {
        const tint = dfCastleTint(stage, cimg);
        if (tint) { g.save(); g.globalAlpha = hitK * 0.30; g.translate(casShake, 0); g.translate(cas.left + cas.w, cas.top); g.scale(-1, 1); g.drawImage(tint, 0, 0, cas.w, cas.h); g.restore(); }
      }
      // 성 위험(20% 이하) — 성탑 화염 일렁임 발광 (반전 후 중앙 탑 위치)
      if (ratio <= 0.2 && !(sim && sim.castleDown)) {
        const fl = 0.55 + 0.45 * Math.sin(now / 130);
        const fx = cas.left + cas.w * 0.46, fy = cas.top + cas.h * 0.17;
        g.save(); g.globalCompositeOperation = 'lighter';
        const fg2 = g.createRadialGradient(fx, fy, 0, fx, fy, cell * 0.72);
        fg2.addColorStop(0, 'rgba(255,176,64,' + (0.34 * fl).toFixed(2) + ')'); fg2.addColorStop(1, 'rgba(255,120,30,0)');
        g.fillStyle = fg2; g.beginPath(); g.arc(fx, fy, cell * 0.72, 0, 6.2832); g.fill();
        g.restore();
      }
    }
  }

  // 1) 얼음 마법사 냉기 오라 (타워 아래)
  const towers = scene.towers || [];
  towers.forEach(function (t) {
    if (t.type !== 'ice') return;
    const p = dfTowerPower(t);
    const cx = px(t.x), cy = py(t.y);
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, p.range * cell);
    rg.addColorStop(0, 'rgba(150,225,255,0.26)'); rg.addColorStop(1, 'rgba(150,225,255,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, p.range * cell, 0, 6.2832); g.fill();
    g.strokeStyle = 'rgba(140,215,255,0.35)'; g.lineWidth = Math.max(1, cell * 0.03); g.stroke();
  });

  // 2) 그림자 레이어 — 타워·몬스터 발밑 그림자를 먼저 한 번에 (v3.10.6 그리기 순서: 배경 → 그림자 → 타워·몬스터(Y좌표 순) → 이펙트)
  towers.forEach(function (t) {
    const cx = px(t.x), cy = py(t.y);
    const pop = t.at ? dfEaseOutBack(clamp((now - t.at) / 380, 0, 1)) : 1;
    g.fillStyle = 'rgba(28,40,18,0.30)';
    g.beginPath(); g.ellipse(cx, cy + cell * 0.325, cell * 0.32 * pop, cell * 0.10 * pop, 0, 0, 6.2832); g.fill();
  });
  if (sim) {
    for (let i = 0; i < sim.monsters.length; i++) {
      const m = sim.monsters[i];
      if (m.state !== 'live') continue;
      const cx = px(m.x), cy = py(m.y);
      g.fillStyle = 'rgba(28,40,18,0.32)';
      g.beginPath(); g.ellipse(cx, cy + cell * 0.26 * Math.min(2, m.draw * 0.55), cell * 0.26 * (m.draw * 0.8), cell * 0.09 * (m.draw * 0.8), 0, 0, 6.2832); g.fill();
    }
  }

  // 3) 타워 + 몬스터 본체 — Y좌표 순 (아래쪽에 있는 것이 앞에 그려져 서로 가리지 않음)
  const dfDrawTower = function (t) {
    const cx = px(t.x), cy = py(t.y);
    const pop = t.at ? dfEaseOutBack(clamp((now - t.at) / 380, 0, 1)) : 1;
    const idle = 1 + Math.sin(now / 420 + t.tile * 0.7) * 0.028;
    const sz = cell * 1.14 * Math.max(0.2, pop) * idle;   // v3.10.6: 1.30 → 1.14 (타일 안쪽 정렬)
    const footY = cy + cell * 0.36;                       // 받침대를 자기 타일 안쪽으로 살짝 올림 (아래 줄 길을 가리지 않게)
    const stunned = !!(sim && t.stunUntil && t.stunUntil > sim.time);
    if (t.lvl >= 3) {
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.60);
      rg.addColorStop(0, 'rgba(255,224,130,0.46)'); rg.addColorStop(1, 'rgba(255,224,130,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, cell * 0.60, 0, 6.2832); g.fill();
    } else if (t.lvl === 2) {
      g.fillStyle = 'rgba(190,170,255,0.20)'; g.beginPath(); g.arc(cx, cy, cell * 0.48, 0, 6.2832); g.fill();
    }
    const img = dfSpriteFor(t.type);
    if (img) {
      if (stunned) g.globalAlpha = 0.55;
      g.drawImage(img, cx - sz / 2, footY - sz, sz, sz);
      g.globalAlpha = 1;
    }
    // v3.10.6: 얼음 마법사 — 시전 순간 마법진 발광 + 별가루 회전
    if (t.type === 'ice' && sim && sim.effects) {
      let castK = 0;
      for (let ei = 0; ei < sim.effects.length; ei++) {
        const ef = sim.effects[ei];
        if (ef.type === 'ring' && Math.abs(ef.x - t.x) < 0.01 && Math.abs(ef.y - t.y) < 0.01) {
          const kk = (sim.time - ef.born) / (ef.life || 0.45);
          if (kk >= 0 && kk <= 1) castK = Math.max(castK, 1 - kk);
        }
      }
      if (castK > 0) {
        const bx = cx, by = cy + cell * 0.30;
        g.save(); g.globalCompositeOperation = 'lighter';
        const cg = g.createRadialGradient(bx, by, 0, bx, by, cell * 0.60);
        cg.addColorStop(0, 'rgba(170,236,255,' + (0.55 * castK).toFixed(2) + ')'); cg.addColorStop(1, 'rgba(120,200,255,0)');
        g.fillStyle = cg; g.beginPath(); g.ellipse(bx, by, cell * 0.60, cell * 0.36, 0, 0, 6.2832); g.fill();
        const rot = now / 150;
        for (let p = 0; p < 3; p++) {
          const ang = rot + p * 2.0944;
          dfDrawStar(g, bx + Math.cos(ang) * cell * 0.44, by + Math.sin(ang) * cell * 0.22 - cell * 0.32, cell * 0.085, cell * 0.038, 'rgba(220,250,255,' + (0.9 * castK).toFixed(2) + ')', null);
        }
        g.restore();
      }
    }
    // 레벨 별 핍 (1~3)
    if (t.lvl > 0) {
      for (let k = 0; k < t.lvl; k++) {
        const sx = cx + (k - (t.lvl - 1) / 2) * cell * 0.16, sy = cy + cell * 0.385;
        dfDrawStar(g, sx, sy, cell * 0.058, cell * 0.027, '#ffe27a', 'rgba(120,70,10,0.8)');
      }
    }
    if (stunned) {
      const label = '🔥 기절!';
      g.font = '900 ' + Math.round(cell * 0.3) + 'px system-ui, sans-serif';
      const tw2 = g.measureText(label).width + cell * 0.24, bh = cell * 0.42;
      dfRoundRect(g, cx - tw2 / 2, cy - cell * 0.86, tw2, bh, bh / 2);
      g.fillStyle = 'rgba(200,40,20,0.92)'; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, cell * 0.04); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, cx, cy - cell * 0.65);
    }
  };
  const dfDrawMonster = function (m) {
    const cx = px(m.x), cy = py(m.y);
    const bob = Math.sin(simT * 7 + m.id * 1.3) * cell * 0.03;
    const sc = (1 + m.recoil * 0.16) * (1 - m.flash * 0.3);
    const sz = cell * m.draw * sc;
    const drawY = cy + bob - (m.boss ? cell * 0.12 : 0) - (m.mini ? cell * 0.06 : 0);
    const img = dfSpriteFor(DF_MOB_SPRITE[m.kind] || 'slime');
    if (img) g.drawImage(img, cx - sz / 2, drawY - sz / 2, sz, sz);
    // 둔화 표시 (얼음 링)
    if (m.slow > 0) {
      g.strokeStyle = 'rgba(150,220,255,' + (0.55 + 0.25 * Math.sin(simT * 9 + m.id)).toFixed(2) + ')';
      g.lineWidth = Math.max(1.5, cell * 0.05);
      g.beginPath(); g.ellipse(cx, cy + cell * 0.2, sz * 0.34, sz * 0.14, 0, 0, 6.2832); g.stroke();
    }
    // 오크 대장 폭주 — 붉은 오라
    if (m.enraged) {
      const rg2 = g.createRadialGradient(cx, drawY, 0, cx, drawY, sz * 0.6);
      rg2.addColorStop(0, 'rgba(255,60,30,' + (0.32 + 0.16 * Math.sin(simT * 16)).toFixed(2) + ')'); rg2.addColorStop(1, 'rgba(255,60,30,0)');
      g.fillStyle = rg2; g.beginPath(); g.arc(cx, drawY, sz * 0.6, 0, 6.2832); g.fill();
      g.font = '900 ' + Math.round(cell * 0.3) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ff3b1f'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, cell * 0.05);
      g.strokeText('폭주!', cx, drawY - sz * 0.56); g.fillText('폭주!', cx, drawY - sz * 0.56);
    }
    // 피격 플래시
    if (m.flash > 0) {
      const a = Math.min(0.6, m.flash * 3.2);
      const rg = g.createRadialGradient(cx, drawY, 0, cx, drawY, sz * 0.62);
      rg.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(2) + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(cx, drawY, sz * 0.62, 0, 6.2832); g.fill();
    }
    // 체력 바 (보스 상시 · 아픈 몬스터만)
    if (m.boss || m.hp < m.maxHp) {
      const bw = Math.max(cell * 0.56, sz * 0.62), bh = m.boss ? Math.max(6, cell * 0.085) : Math.max(3, cell * 0.05);
      const bx = cx - bw / 2;
      let by = drawY - sz * 0.55 - bh - cell * 0.06;
      if (by < cell * 0.42) by = cell * 0.42; // 큰 보스가 맨 위 칸에 있어도 체력 바·이름이 캔버스 밖으로 잘리지 않게
      g.fillStyle = 'rgba(20,15,10,0.78)';
      dfRoundRect(g, bx - 1.5, by - 1.5, bw + 3, bh + 3, bh); g.fill();
      const ratio = clamp(m.hp / m.maxHp, 0, 1);
      g.fillStyle = ratio > 0.5 ? '#4ee07a' : (ratio > 0.25 ? '#ffd166' : '#ff5a6e');
      dfRoundRect(g, bx, by, Math.max(2, bw * ratio), bh, bh * 0.5); g.fill();
      if (m.boss) {
        g.font = '900 ' + Math.round(cell * 0.26) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.lineWidth = Math.max(2.5, cell * 0.07); g.strokeStyle = 'rgba(30,20,10,0.9)'; g.fillStyle = '#fff7d6';
        const ny = Math.max(cell * 0.3, by - cell * 0.04);
        g.strokeText(m.name, cx, ny); g.fillText(m.name, cx, ny);
      }
    }
  };
  const drawables = [];
  towers.forEach(function (t) { drawables.push({ y: t.y, k: 0, t: t }); });
  if (sim) {
    for (let i = 0; i < sim.monsters.length; i++) {
      const m = sim.monsters[i];
      if (m.state !== 'live') continue;
      drawables.push({ y: m.y, k: 1, m: m });
    }
  }
  drawables.sort(function (a, b) { return (a.y - b.y) || (a.k - b.k); });
  drawables.forEach(function (d) { if (d.k === 0) dfDrawTower(d.t); else dfDrawMonster(d.m); });

  // 3-b) v3.10.5: 강화 가능한 내 타워 위 ⬆ 초록 화살표 배지 (코인 충분 · Lv.3 미만) — 부드럽게 통통 튀기
  const upTiles = scene.upTiles || null;
  if (upTiles) {
    towers.forEach(function (t) {
      if (!upTiles[t.tile]) return;
      const cx = px(t.x), cy = py(t.y);
      const bounce = Math.abs(Math.sin(now / 260 + t.tile * 0.9));
      const r = cell * 0.21;
      const bx = cx, by = cy - cell * 0.46 - bounce * cell * 0.14;
      const glow = g.createRadialGradient(bx, by, 0, bx, by, r * 1.9);
      glow.addColorStop(0, 'rgba(80,255,120,' + (0.42 + bounce * 0.22).toFixed(2) + ')'); glow.addColorStop(1, 'rgba(80,255,120,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(bx, by, r * 1.9, 0, 6.2832); g.fill();
      g.beginPath(); g.arc(bx, by, r, 0, 6.2832);
      g.fillStyle = '#22c94e'; g.fill();
      g.strokeStyle = '#f2fff5'; g.lineWidth = Math.max(1.6, cell * 0.05); g.stroke();
      // ⬆ 화살 (흰색)
      g.beginPath();
      g.moveTo(bx, by - r * 0.58);
      g.lineTo(bx + r * 0.58, by + r * 0.06);
      g.lineTo(bx + r * 0.22, by + r * 0.06);
      g.lineTo(bx + r * 0.22, by + r * 0.6);
      g.lineTo(bx - r * 0.22, by + r * 0.6);
      g.lineTo(bx - r * 0.22, by + r * 0.06);
      g.lineTo(bx - r * 0.58, by + r * 0.06);
      g.closePath();
      g.fillStyle = '#ffffff'; g.fill();
    });
  }

  // 4) 이펙트 · 데미지 숫자
  if (sim) {
    // 4) 이펙트 (v3.10.4: 1.6~2배 확대 + 밝은 글로우)
    const fx = sim.effects || [];
    for (let i = 0; i < fx.length; i++) {
      const e = fx[i];
      const k = (simT - e.born) / (e.life || 0.4);
      if (k < 0 || k > 1) continue;
      const fade = 1 - k;
      if (e.type === 'beam') {
        // 궁수 — 화살 궤적 (금빛 글로우 + 흰 화살촉)
        const x1 = px(e.x1), y1 = py(e.y1), x2 = px(e.x2), y2 = py(e.y2);
        const ang = Math.atan2(y2 - y1, x2 - x1);
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        g.strokeStyle = 'rgba(255,170,60,' + (fade * 0.7).toFixed(2) + ')'; g.lineWidth = cell * 0.22 * fade + 2;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = 'rgba(255,246,210,' + (fade * 0.98).toFixed(2) + ')'; g.lineWidth = cell * 0.085 * fade + 1;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.translate(x2, y2); g.rotate(ang);
        g.fillStyle = 'rgba(255,255,240,' + fade.toFixed(2) + ')';
        g.beginPath(); g.moveTo(cell * 0.2, 0); g.lineTo(-cell * 0.06, -cell * 0.13); g.lineTo(-cell * 0.01, 0); g.lineTo(-cell * 0.06, cell * 0.13); g.closePath(); g.fill();
        g.restore();
      } else if (e.type === 'ring') {
        const cx = px(e.x), cy = py(e.y), rr = cell * e.r * (0.25 + 0.75 * k);
        g.save(); g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(150,228,255,' + (fade * 0.95).toFixed(2) + ')'; g.lineWidth = Math.max(2.5, cell * 0.13 * fade);
        g.beginPath(); g.arc(cx, cy, rr, 0, 6.2832); g.stroke();
        g.strokeStyle = 'rgba(230,250,255,' + (fade * 0.8).toFixed(2) + ')'; g.lineWidth = Math.max(1.5, cell * 0.055 * fade);
        g.beginPath(); g.arc(cx, cy, rr * 0.86, 0, 6.2832); g.stroke();
        g.fillStyle = 'rgba(150,222,255,' + (fade * 0.16).toFixed(2) + ')'; g.fill();
        g.restore();
      } else if (e.type === 'burst') {
        const cx = px(e.x), cy = py(e.y), rr = cell * e.r * (0.45 + 0.75 * Math.min(1, k * 1.6));
        g.save(); g.globalCompositeOperation = 'lighter';
        const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        rg.addColorStop(0, 'rgba(255,244,170,' + (fade * 0.95).toFixed(2) + ')');
        rg.addColorStop(0.45, 'rgba(255,160,60,' + (fade * 0.55).toFixed(2) + ')');
        rg.addColorStop(1, 'rgba(255,120,40,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, rr, 0, 6.2832); g.fill();
        for (let p = 0; p < 12; p++) {
          const ang = p * 0.5236 + e.born * 3.1;
          const dist = rr * (0.55 + 0.55 * k);
          g.fillStyle = p % 2 ? 'rgba(255,224,130,' + (fade * 0.98).toFixed(2) + ')' : 'rgba(255,255,240,' + (fade * 0.95).toFixed(2) + ')';
          g.beginPath(); g.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist - k * cell * 0.12, cell * 0.07, 0, 6.2832); g.fill();
        }
        g.restore();
      } else if (e.type === 'chain') {
        const pts = e.pts || [];
        if (pts.length >= 2) {
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
          const drawChain = function (w, col) {
            g.strokeStyle = col; g.lineWidth = w; g.beginPath();
            g.moveTo(px(pts[0].x), py(pts[0].y));
            for (let s = 1; s < pts.length; s++) {
              const ax = px(pts[s - 1].x), ay = py(pts[s - 1].y), bx = px(pts[s].x), by = py(pts[s].y);
              const mx = (ax + bx) / 2, my = (ay + by) / 2;
              const dx = bx - ax, dy = by - ay, len = Math.sqrt(dx * dx + dy * dy) || 1;
              const jig = Math.sin(s * 12.9 + e.born * 40) * Math.min(cell * 0.22, len * 0.2);
              g.lineTo(mx - dy / len * jig, my + dx / len * jig);
              g.lineTo(bx, by);
            }
            g.stroke();
          };
          drawChain(Math.max(3, cell * 0.18 * fade + 1.5), 'rgba(255,206,70,' + (fade * 0.85).toFixed(2) + ')');
          drawChain(Math.max(2, cell * 0.075 * fade + 1), 'rgba(255,255,235,' + (fade * 0.98).toFixed(2) + ')');
          for (let s = 1; s < pts.length; s++) {
            const sg = g.createRadialGradient(px(pts[s].x), py(pts[s].y), 0, px(pts[s].x), py(pts[s].y), cell * 0.3 * (0.5 + k * 0.7));
            sg.addColorStop(0, 'rgba(255,250,190,' + (fade * 0.85).toFixed(2) + ')'); sg.addColorStop(1, 'rgba(255,220,90,0)');
            g.fillStyle = sg; g.beginPath(); g.arc(px(pts[s].x), py(pts[s].y), cell * 0.3 * (0.5 + k * 0.7), 0, 6.2832); g.fill();
          }
          g.restore();
        }
      } else if (e.type === 'bomb') {
        g.save(); g.globalCompositeOperation = 'lighter';
        const bx = ox + cell * (DF_COLS / 2), by = oy + cell * (DF_ROWS / 2);
        const rg = g.createRadialGradient(bx, by, 0, bx, by, cell * 10);
        rg.addColorStop(0, 'rgba(255,250,210,' + (fade * 0.8).toFixed(2) + ')'); rg.addColorStop(1, 'rgba(255,180,80,0)');
        g.fillStyle = rg; g.fillRect(0, 0, L.W, L.H);
        g.strokeStyle = 'rgba(255,240,170,' + (fade * 0.95).toFixed(2) + ')'; g.lineWidth = Math.max(3, cell * 0.16 * fade);
        g.beginPath(); g.arc(bx, by, cell * 8 * k, 0, 6.2832); g.stroke();
        g.restore();
      } else if (e.type === 'pop') {
        const cx = px(e.x), cy = py(e.y);
        const n = e.boss ? 16 : 8, dist = cell * (e.boss ? 1.3 : 0.65) * (0.3 + 0.85 * k);
        g.save();
        for (let p = 0; p < n; p++) {
          const ang = p * (6.2832 / n) + e.born * 2;
          const cols = ['#ffd166', '#ff8fc7', '#8fd9ff', '#c5a8ff', '#fff3b0'];
          g.fillStyle = cols[p % cols.length]; g.globalAlpha = fade;
          g.beginPath(); g.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist - k * cell * 0.28, cell * (e.boss ? 0.09 : 0.06), 0, 6.2832); g.fill();
        }
        g.globalAlpha = 1;
        if (e.boss) {
          g.fillStyle = 'rgba(255,244,190,' + (fade * 0.95).toFixed(2) + ')';
          g.font = '900 ' + Math.round(cell * 0.42) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('✨', cx, cy - k * cell * 0.5);
        }
        g.restore();
      }
    }
    // 5) 데미지 숫자 팝업 (-14, -32 …)
    const pops = sim.popups || [];
    if (pops.length) {
      g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < pops.length; i++) {
        const e = pops[i];
        const k = (simT - e.born) / 0.8;
        if (k < 0 || k > 1) continue;
        const a = k < 0.7 ? 1 : (1 - (k - 0.7) / 0.3);
        const rise = k * cell * 0.85;
        const scale = k < 0.15 ? (0.6 + k / 0.15 * 0.55) : 1.05;
        const fs = Math.round(cell * (e.boss ? 0.42 : 0.36) * scale);
        g.globalAlpha = Math.max(0, Math.min(1, a));
        g.font = '900 ' + fs + 'px "Jua", system-ui, sans-serif';
        g.lineWidth = Math.max(3, fs * 0.24); g.strokeStyle = 'rgba(70,30,10,0.92)'; g.lineJoin = 'round';
        g.strokeText('-' + e.val, px(e.x), py(e.y) - rise);
        g.fillStyle = e.boss ? '#ffd23e' : '#ff4d3d';
        g.fillText('-' + e.val, px(e.x), py(e.y) - rise);
      }
      g.restore();
    }
  }
  // 6) 성 HP 게이지 (실제 HP — 피격 시 흔들림 + 불꽃)
  {
    const ca = dfCastleAnchor(L, mi);
    const maxHp = sim ? sim.castleMax : DF_CASTLE_HP;
    const hp = sim ? sim.castleHp : (scene.castleHp != null ? scene.castleHp : DF_CASTLE_HP);
    const ratio = clamp(hp / Math.max(1, maxHp), 0, 1);
    const hitAge = sim ? (sim.time - (sim.castleHitAt != null ? sim.castleHitAt : -9)) : 9;
    const shake = hitAge >= 0 && hitAge < 0.4 ? Math.sin(hitAge * 60) * cell * 0.07 * (1 - hitAge / 0.4) : 0;
    const bw = cell * 1.90, bh = Math.max(8, cell * 0.17);
    // v3.10.6: 거대 성의 '보이는 부분' 가운데에 HP 바를 맞춤 (캔버스 오른쪽 밖으로 잘리지 않게)
    const visL = Math.max(2, ca.left), visR = Math.min(L.W - 2, ca.left + ca.w);
    const barCx = clamp((visL + visR) / 2, bw / 2 + 4, L.W - bw / 2 - 4);
    const bx = barCx - bw / 2, by = ca.bottomY + cell * 0.08;
    if (hitAge >= 0 && hitAge < 0.4) {
      const fg = g.createRadialGradient(barCx, ca.top + ca.h * 0.45, 0, barCx, ca.top + ca.h * 0.45, cell * 1.5);
      fg.addColorStop(0, 'rgba(255,90,40,' + ((1 - hitAge / 0.4) * 0.36).toFixed(2) + ')'); fg.addColorStop(1, 'rgba(255,90,40,0)');
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = fg; g.beginPath(); g.arc(barCx, ca.top + ca.h * 0.45, cell * 1.5, 0, 6.2832); g.fill();
      g.restore();
    }
    g.save(); g.translate(shake, 0);
    dfRoundRect(g, bx - 2.5, by - 2.5, bw + 5, bh + 5, bh);
    g.fillStyle = 'rgba(20,30,15,0.82)'; g.fill();
    g.strokeStyle = '#fff8e6'; g.lineWidth = Math.max(1.5, cell * 0.035); g.stroke();
    const col = ratio > 0.5 ? '#4fe07a' : (ratio > 0.25 ? '#ffc94a' : '#ff4b55');
    dfRoundRect(g, bx, by, Math.max(3, bw * ratio), bh, bh * 0.5);
    g.fillStyle = col; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; dfRoundRect(g, bx + 1, by + 1, Math.max(2, bw * ratio - 2), bh * 0.34, bh * 0.3); g.fill();
    g.font = '900 ' + Math.round(Math.max(10, cell * 0.27)) + 'px "Jua", system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = Math.max(2.5, cell * 0.07); g.strokeStyle = 'rgba(30,25,10,0.9)'; g.fillStyle = '#fff';
    g.strokeText('HP ' + hp + '/' + maxHp, barCx, by + bh / 2 + 0.5);
    g.fillText('HP ' + hp + '/' + maxHp, barCx, by + bh / 2 + 0.5);
    g.restore();
  }
}

/* ═════════════════════ 교사 화면 — 별빛 판타지 디펜스 라이브 보드 ═════════════════════ */
function defenseSyncTopbarHeight() {
  try {
    const tb = document.querySelector('.topbar');
    const h = (tb && tb.offsetHeight) ? tb.offsetHeight : 66;
    document.documentElement.style.setProperty('--df-tb-h', h + 'px');
    document.body.style.setProperty('--df-tb-h', h + 'px');
  } catch (e) {}
}
let defenseTbBound = false;
function defenseBindTopbarSync() {
  defenseSyncTopbarHeight();
  if (defenseTbBound) return;
  defenseTbBound = true;
  window.addEventListener('resize', defenseSyncTopbarHeight);
  window.addEventListener('orientationchange', defenseSyncTopbarHeight);
}
function syncDefenseSoundBtn(root) {
  const btn = (root || document).querySelector('#btn-df-sound');
  if (!btn) return;
  const on = audio.isEnabled();
  btn.textContent = on ? '🔊' : '🔇';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
}
/* ═════════════════════ v3.10.4: 판타지 디펜스 효과음 — Web Audio 합성 (외부 파일 0KB) ═════════════════════
   🔊 음소거 버튼(toggleBgm → audio.isEnabled) · 학생 기기 무음(audio.isSilent)을 그대로 존중 */
const DF_SFX = { ctx: null };
function dfSfxOk() { try { return audio.isEnabled() && !audio.isSilent(); } catch (e) { return false; } }
function dfSfxCtx() {
  if (!dfSfxOk()) return null;
  try {
    if (!DF_SFX.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; DF_SFX.ctx = new AC(); }
    if (DF_SFX.ctx.state === 'suspended' && DF_SFX.ctx.resume) { const pr = DF_SFX.ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
    return DF_SFX.ctx;
  } catch (e) { return null; }
}
function dfSfxTone(c, freq, dur, type, vol, to, delay) {
  try {
    const t0 = c.currentTime + (delay || 0), o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (to && to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) {}
}
function dfSfxNoise(c, dur, vol, freq, delay, type) {
  try {
    const sr = c.sampleRate || 44100, len = Math.max(1, Math.floor(sr * dur));
    const buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const flt = c.createBiquadFilter(); flt.type = type || 'bandpass'; flt.frequency.value = freq || 800; flt.Q.value = 0.8;
    const gn = c.createGain(), t0 = c.currentTime + (delay || 0);
    gn.gain.setValueAtTime(vol || 0.08, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(gn); gn.connect(c.destination); src.start(t0); src.stop(t0 + dur + 0.02);
  } catch (e) {}
}
function dfSfx(kind) {
  const c = dfSfxCtx(); if (!c) return;
  if (kind === 'alert') { dfSfxTone(c, 880, 0.11, 'square', 0.13); dfSfxTone(c, 880, 0.13, 'square', 0.13, null, 0.2); }
  else if (kind === 'tick') dfSfxTone(c, 1250, 0.05, 'sine', 0.1);
  else if (kind === 'wave') { dfSfxTone(c, 170, 0.26, 'sawtooth', 0.2, 55); dfSfxNoise(c, 0.18, 0.14, 220, 0, 'lowpass'); dfSfxTone(c, 392, 0.14, 'triangle', 0.1, null, 0.14); dfSfxTone(c, 523, 0.14, 'triangle', 0.1, null, 0.24); dfSfxTone(c, 659, 0.28, 'triangle', 0.11, null, 0.34); }
  else if (kind === 'hit_heart') { dfSfxTone(c, 1150, 0.05, 'triangle', 0.05, 1500); dfSfxNoise(c, 0.035, 0.035, 3200); }
  else if (kind === 'hit_ice') { dfSfxTone(c, 2200, 0.1, 'sine', 0.055, 1500); dfSfxNoise(c, 0.05, 0.03, 5200); }
  else if (kind === 'hit_popcorn') { dfSfxNoise(c, 0.13, 0.11, 420, 0, 'lowpass'); dfSfxTone(c, 150, 0.13, 'sine', 0.13, 55); }
  else if (kind === 'hit_star') { dfSfxNoise(c, 0.07, 0.065, 3400); dfSfxTone(c, 1900, 0.08, 'sawtooth', 0.045, 600); }
  else if (kind === 'kill') { dfSfxTone(c, 680, 0.08, 'sine', 0.075, 1080); }
  else if (kind === 'bosskill') { [523, 659, 784, 1047].forEach(function (f, i) { dfSfxTone(c, f, i === 3 ? 0.45 : 0.13, i === 3 ? 'triangle' : 'sine', 0.11, null, i * 0.11); }); }
  else if (kind === 'castle') { dfSfxTone(c, 120, 0.26, 'sine', 0.25, 42); dfSfxNoise(c, 0.18, 0.15, 170, 0, 'lowpass'); }
  else if (kind === 'place') { dfSfxNoise(c, 0.04, 0.09, 2000); dfSfxTone(c, 520, 0.05, 'square', 0.065); }
  else if (kind === 'upgrade') { dfSfxTone(c, 1319, 0.12, 'sine', 0.09); dfSfxTone(c, 1760, 0.12, 'sine', 0.085, null, 0.08); dfSfxTone(c, 2093, 0.2, 'triangle', 0.085, null, 0.16); }
}
function dfShake(el, ms) {
  if (!el || !el.classList) return;
  el.classList.remove('df-shake'); void el.offsetWidth; el.classList.add('df-shake');
  clearTimeout(el._dfShakeT);
  el._dfShakeT = setTimeout(function () { el.classList.remove('df-shake'); }, ms || 480);
}
/* 대형 타이머 바 문구 (교사·학생 공용): 준비 중엔 「N차 웨이브까지 X초」 · 전투 중엔 「Wave X/Y 종료까지 X초」 · 20초 이내 경고 */
function defenseWaveBarInfo(ph) {
  const sec = Math.max(0, Math.ceil((Number(ph.remainMs) || 0) / 1000));
  const pct = clamp((Number(ph.elapsedMs) || 0) / Math.max(1, (Number(ph.dur) || 1) * 1000), 0, 1) * 100;
  if (ph.type === 'wave') return { state: 'wave', txt: 'Wave ' + (ph.wave + 1) + '/' + ph.totalWaves + ' 종료까지 ' + sec + '초', sec: sec, pct: pct };
  const warn = sec <= DF_WARN_SEC;
  return { state: warn ? 'warn' : 'prep', txt: (warn ? '⚠️ 경고! ' : '') + (ph.wave + 1) + '차 웨이브까지 ' + sec + '초', sec: sec, pct: pct };
}
function defenseWaveBarHTML() {
  return '<div class="df-wavebar" data-df-wavebar data-state="prep" role="status">' +
    '<div class="df-wavebar-fill" data-df-wavebar-fill style="width:0%"></div>' +
    '<span class="df-wavebar-txt" data-df-wavebar-txt>1차 웨이브까지 60초</span>' +
    '<span class="df-badge-install" data-df-install-badge hidden>타워를 설치하세요!</span>' +
    '</div>';
}
function defensePatchWaveBar(root, ph) {
  if (!root) return;
  const bar = root.querySelector('[data-df-wavebar]'); if (!bar) return;
  const info = defenseWaveBarInfo(ph);
  const txt = bar.querySelector('[data-df-wavebar-txt]');
  const fill = bar.querySelector('[data-df-wavebar-fill]');
  const badge = bar.querySelector('[data-df-install-badge]');
  if (bar.dataset.state !== info.state) bar.dataset.state = info.state;
  if (txt && txt.textContent !== info.txt) txt.textContent = info.txt;
  if (fill) fill.style.width = info.pct.toFixed(1) + '%';
  if (badge && badge.hidden === (info.state === 'warn')) badge.hidden = !(info.state === 'warn');
  const host = root.querySelector('.df-board') || root.querySelector('.df-student');
  if (host) { const on = info.state === 'warn'; if (host.classList.contains('df-warn-on') !== on) host.classList.toggle('df-warn-on', on); }
}
function defenseCountdownInfo(ph) {
  if (!ph || ph.type !== 'prep') return 0;
  if (ph.remainMs > DF_COUNT3_MS) return 0;
  return Math.max(1, Math.ceil(ph.remainMs / 1000));
}
function defensePatchCount3(root, ph) {
  if (!root) return;
  const el = root.querySelector('[data-df-count3]'); if (!el) return;
  const n = defenseCountdownInfo(ph);
  const txt = n ? String(n) : '';
  if (el.textContent !== txt) {
    el.textContent = txt;
    if (txt) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  }
  if (el.hidden === !!txt) el.hidden = !txt;
}

function defenseShopHTML(room) {
  const maxT = defenseMaxTowers(room);
  return '<div class="df-shop" id="df-shop" aria-label="타워 상점과 강화 가격">' +
    '<div class="df-shop-lead"><span class="df-shop-coin" aria-hidden="true">🪙</span><div><b>정답 +100코인</b><small>3연속 정답 +20 · 맞히면 바로 설치!</small></div></div>' +
    DF_TOWER_ORDER.map(function (id) {
      const t = DF_TOWERS[id];
      return '<div class="df-shop-item" data-df-shop="' + id + '">' +
        '<img class="df-shop-img" src="' + DF_ASSET_BASE + DF_SPRITE_FILES[t.sprite] + '" alt="">' +
        '<div class="df-shop-body"><b class="df-shop-name">' + t.emoji + ' ' + esc(t.name) + '</b>' +
        '<span class="df-shop-cost">Lv.1 🪙 ' + fmtNum(t.cost[0]) + '</span>' +
        '<span class="df-shop-up">Lv.2 ' + fmtNum(t.cost[1]) + ' · Lv.3 ' + fmtNum(t.cost[2]) + '</span></div></div>';
    }).join('') +
    '<div class="df-shop-note"><b>1인 ' + maxT + '타워</b><small>남는 코인은 강화에!</small></div>' +
    '</div>';
}
function defenseBoardHTML(room) {
  const meta = room.meta || {};
  const mins = defenseDurationOf(meta.gameMinutes);
  const tl = defenseTimeline(mins);
  const count = Object.keys(room.players || {}).length;
  const pin = meta.pin || T.pin || '';
  const mi = defenseMapIndex(room);
  const mapDef = DF_MAPS[mi];
  const steps = tl.map(function (p) {
    const boss = p.type === 'wave' ? defenseWaveSpec(mins, p.wave).bossTag : '';
    return '<div class="df-step' + (p.type === 'wave' ? ' wave' : '') + '" data-df-step="' + p.idx + '">' +
      '<span class="df-step-dot"></span><span class="df-step-label">' + esc(p.label) + '</span>' +
      '<span class="df-step-dur">' + p.dur + '초</span>' + (boss ? '<span class="df-step-boss">' + esc(boss) + '</span>' : '') + '</div>';
  }).join('');
  return '<div class="df-board" id="df-board" data-df-min="' + mins + '" data-df-map="' + mi + '">' +
    '<div class="df-topbar">' +
      '<span class="df-brand"><span aria-hidden="true">🏰</span><b>별빛 판타지 디펜스</b><span class="df-tag">' + mins + '분 · ' + tl.totalWaves + '웨이브 · ' + esc(mapDef.name) + ' · v3.10.6</span></span>' +
      '<span class="df-chip phase" id="df-phase-chip" data-df-phase>1차 준비</span>' +
      '<span class="df-chip clock">⏱ <b data-df-timer>00:00</b></span>' +
      '<span class="df-chip wave">🌊 <b data-df-wave>0</b>/' + tl.totalWaves + '</span>' +
      '<span class="df-chip castle">🏰 <b data-df-castle>' + DF_CASTLE_HP + '</b>/' + DF_CASTLE_HP + '</span>' +
      '<span class="df-chip pin">PIN <b>' + esc(pin) + '</b></span>' +
      '<span class="df-chip count">👥 <b data-df-count>' + count + '</b>명</span>' +
      '<button type="button" class="df-chip sound" id="btn-df-sound" aria-label="소리 켜기/끄기">🔊</button>' +
      '<button type="button" class="df-chip end" id="btn-df-end">종료</button>' +
    '</div>' +
    '<div class="df-hudbar">' + defenseWaveBarHTML() + '</div>' +
    '<div class="df-main">' +
      '<div class="df-canvas-wrap" id="df-canvas-wrap">' +
        '<canvas id="df-canvas" class="df-canvas" aria-label="별빛 판타지 디펜스 전장"></canvas>' +
        '<div class="df-banner" id="df-banner" hidden></div>' +
        '<div class="df-count3" data-df-count3 hidden aria-hidden="true"></div>' +
      '</div>' +
      '<aside class="df-side">' +
        '<div class="df-rank-card">' +
          '<div class="df-card-head"><h3>🏆 실시간 순위</h3><span class="df-card-sub">TOP 5</span></div>' +
          '<ol class="df-rank-list" id="df-rank-list"></ol>' +
          '<div class="df-rank-foot">점수 = 피해 + 막타 보너스</div>' +
        '</div>' +
        '<div class="df-steps-card">' +
          '<div class="df-card-head"><h3>🗺️ 진행 순서</h3><span class="df-card-sub">' + mins + '분</span></div>' +
          '<div class="df-steps" id="df-steps">' + steps + '</div>' +
        '</div>' +
      '</aside>' +
    '</div>' +
    defenseShopHTML(room) +
    '</div>';
}
function defenseRankListHTML(room, liveScores) {
  const extra = {};
  if (liveScores) Object.keys(liveScores).forEach(function (pid) { extra[pid] = liveScores[pid]; });
  const rows = defenseRankRows(room, { extra: extra });
  if (!rows.length) return '<li class="df-rank-empty">아직 입장한 친구가 없어요.<br>친구들이 들어오면 여기에 순위가 나타나요!</li>';
  const medals = ['🥇', '🥈', '🥉', '4', '5'];
  return rows.slice(0, 5).map(function (r, i) {
    return '<li class="df-rank-row r' + (i + 1) + (r.kills > 0 ? ' has-kill' : '') + '" data-df-rank-pid="' + esc(r.id) + '" data-df-score="' + r.score + '">' +
      '<span class="df-rank-medal" aria-hidden="true">' + medals[i] + '</span>' +
      '<span class="df-rank-who"><b class="df-rank-name">' + esc(r.name) + '</b>' +
      '<small class="df-rank-sub">💥 ' + fmtNum(r.damage) + ' · 🏅 ' + fmtNum(r.kills) + '처치</small></span>' +
      '<b class="df-rank-score">' + fmtNum(r.score) + '</b></li>';
  }).join('');
}
function defenseStepsPatch(root, ph) {
  const box = root && root.querySelector('#df-steps'); if (!box) return;
  $$('.df-step', box).forEach(function (el) {
    const i = Number(el.dataset.dfStep);
    el.classList.toggle('done', i < ph.idx);
    el.classList.toggle('now', i === ph.idx);
    el.classList.toggle('now-wave', i === ph.idx && ph.type === 'wave');
  });
}
function renderTeacherDefense(room) {
  const root = $('#teacher-root');
  if (!root) return;
  defenseBindTopbarSync();
  defenseSprites();
  root.innerHTML = '<div class="stage df-stage-teacher" id="df-teacher">' + defenseBoardHTML(room) + '</div>';
  const endBtn = root.querySelector('#btn-df-end');
  if (endBtn) endBtn.addEventListener('click', async function () {
    const ok = await confirmDialog({ title: '별빛 판타지 디펜스를 끝낼까요?', message: '지금 끝내면 바로 최종 결과(시상식)로 넘어가요.', okText: '게임 끝내기', cancelText: '계속하기' });
    if (ok) finishDefenseGame('teacher');
  });
  const sndBtn = root.querySelector('#btn-df-sound');
  if (sndBtn) sndBtn.addEventListener('click', function () { toggleBgm(); syncDefenseSoundBtn(root); });
  syncDefenseSoundBtn(root);
  if (T.defense && T.defense.raf) { try { cancelAnimationFrame(T.defense.raf); } catch (e) {} }
  T.defense = {
    canvas: root.querySelector('#df-canvas'), holder: {}, raf: null, sim: null, official: {},
    bannerAt: 0, lastPopSfx: 0, phaseBusy: false, ended: false, lastRankSig: '', lastClock: '', lastCount: -1, lastWaveTxt: '',
    lastCastle: -1, hitAt: {}, warnIdx: -1, warnSec: 99, tickSec: '', count3Key: '', waveKey: -1, lastCastleSfx: 0, lastCastleBan: 0, lastMvp: null,
  };
  patchDefenseTeacher(room);
  defenseTeacherFrame();
  ensureTeacherTimer();
}
function patchDefenseTeacher(room) {
  const root = $('#teacher-root');
  if (!root || !root.querySelector('#df-board')) return;
  const df = T.defense; if (!df) return;
  const meta = room.meta || {};
  const now = Date.now();
  const ph = defensePhaseAt(room, now);
  const timerEl = root.querySelector('[data-df-timer]');
  if (timerEl) { const txt = dfFmtClock(ph.remainMs); if (txt !== df.lastClock) { df.lastClock = txt; timerEl.textContent = txt; } }
  const phEl = root.querySelector('[data-df-phase]');
  if (phEl) {
    const label = ph.type === 'wave' ? ('🌊 ' + ph.label + ' 전투!') : ((ph.wave + 1) + '차 준비 · 문제 풀고 설치!');
    if (phEl.textContent !== label) phEl.textContent = label;
    phEl.dataset.dfPhase = ph.type;
  }
  const waveEl = root.querySelector('[data-df-wave]');
  if (waveEl) {
    const txt = String(Math.min(ph.totalWaves, ph.wave + 1));
    if (waveEl.textContent !== txt) waveEl.textContent = txt;
  }
  const castleHp = Number(meta.defenseCastleHp);
  const chp = isFinite(castleHp) && meta.defenseCastleHp !== undefined && meta.defenseCastleHp !== null && meta.defenseCastleHp !== '' ? castleHp : (df.sim ? df.sim.castleHp : DF_CASTLE_HP);
  if (chp !== df.lastCastle) { df.lastCastle = chp; const ce = root.querySelector('[data-df-castle]'); if (ce) ce.textContent = String(chp); }
  const count = Object.keys(room.players || {}).length;
  if (count !== df.lastCount) { df.lastCount = count; const ce = root.querySelector('[data-df-count]'); if (ce) ce.textContent = String(count); }
  defensePatchWaveBar(root, ph);
  defensePatchCount3(root, ph);
  defenseTeacherRankUpdate(root, room, df);
  defenseStepsPatch(root, ph);
}
/* 실시간 순위 갱신 (지난 웨이브까지 누적 + 지금 웨이브 시뮬 점수) — 룸 업데이트·전투 프레임 공용 */
function defenseTeacherRankUpdate(root, room, df) {
  if (!root || !df) return;
  const live = {};
  if (df.sim) Object.keys(df.sim.scores).forEach(function (pid) { live[pid] = df.sim.scores[pid]; });
  const sig = JSON.stringify(live) + '|' + Object.keys(room.players || {}).map(function (pid) { const s = defensePlayerState(room, pid); return pid + ':' + s.score + ':' + s.damage + ':' + s.kills; }).join(',');
  if (sig === df.lastRankSig) return;
  df.lastRankSig = sig;
  const list = root.querySelector('#df-rank-list');
  if (list) list.innerHTML = defenseRankListHTML(room, live);
}
function defenseTeacherTick(room) {
  const meta = room.meta || {};
  if (meta.state !== 'question') return;
  const now = Date.now();
  const ph = defensePhaseAt(room, now);
  const root = $('#teacher-root');
  const df = T.defense;
  if (root && df) {
    const timerEl = root.querySelector('[data-df-timer]');
    if (timerEl) timerEl.textContent = dfFmtClock(ph.remainMs);
    const phEl = root.querySelector('[data-df-phase]');
    if (phEl) {
      const label = ph.type === 'wave' ? ('🌊 ' + ph.label + ' 전투!') : ((ph.wave + 1) + '차 준비 · 문제 풀고 설치!');
      if (phEl.textContent !== label) phEl.textContent = label;
      phEl.dataset.dfPhase = ph.type;
    }
    const waveEl = root.querySelector('[data-df-wave]');
    if (waveEl) { const shown = String(Math.min(ph.totalWaves, ph.wave + 1)); if (waveEl.textContent !== shown) waveEl.textContent = shown; }
    defensePatchWaveBar(root, ph);
    defensePatchCount3(root, ph);
    defenseStepsPatch(root, ph);
    // v3.10.4: 20초 경고 알람(삐-삐-) · 마지막 5초 틱 · 3·2·1 카운트 틱 · 웨이브 시작 나팔/드럼
    if (ph.type === 'prep') {
      const sec = Math.max(0, Math.ceil(ph.remainMs / 1000));
      if (sec <= DF_WARN_SEC && sec > 0) {
        if (df.warnIdx !== ph.idx) { df.warnIdx = ph.idx; df.warnSec = sec; dfSfx('alert'); }
        if (df.warnSec > 15 && sec <= 15) { df.warnSec = 15; dfSfx('alert'); }
        if (df.warnSec > 10 && sec <= 10) { df.warnSec = 10; dfSfx('alert'); }
        if (sec <= 5 && df.tickSec !== ph.idx + ':' + sec) { df.tickSec = ph.idx + ':' + sec; dfSfx('tick'); }
      }
      const c3 = defenseCountdownInfo(ph);
      if (c3 && df.count3Key !== ph.idx + ':' + c3) { df.count3Key = ph.idx + ':' + c3; dfSfx('tick'); }
    } else if (ph.type === 'wave' && df.waveKey !== ph.idx) {
      df.waveKey = ph.idx; dfSfx('wave');
      dfShake(document.getElementById('df-canvas-wrap'), 520);
    }
  }
  // 구간 전환을 room meta에 기록 (학생 화면은 시간표를 그대로 계산하지만, 기록이 있으면 안전)
  const lastIdx = Number(meta.defensePhaseIdx);
  const needWrite = !isFinite(lastIdx) || lastIdx !== ph.idx || (ph.type === 'wave' && Number(meta.defenseWaveIdx) !== ph.wave);
  if (needWrite && df && !df.phaseBusy && !df.ended) {
    df.phaseBusy = true;
    const patch = { defensePhaseIdx: ph.idx, defensePhaseAt: now };
    if (ph.type === 'wave') { patch.defenseWaveIdx = ph.wave; patch.defenseScale = defenseScaleFor(Object.keys(room.players || {}).length); }
    adapter.update(T.pin, 'meta', patch).catch(function () {}).then(function () { if (T.defense) T.defense.phaseBusy = false; });
  }
  if (ph.ended || (Number(meta.gameEndsAt) && now >= Number(meta.gameEndsAt))) finishDefenseGame('time');
}
function defenseBanner(role, text, ms) {
  if (!text) return;
  const id = role === 'teacher' ? 'df-banner' : 'df-stu-banner';
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(function () { el.hidden = true; el.classList.remove('on'); }, ms || 1500);
}
function defenseConsumeEvents(sim, role, df) {
  const evs = sim.events;
  if (!evs.length) return;
  sim.events = [];
  const now = Date.now();
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    if (ev.type === 'spawn' && ev.boss) {
      defenseBanner(role, (ev.mini ? '🪨 ' : '👹 ') + (ev.name || '보스') + ' 등장!', 1900);
      if (role === 'teacher') dfSfx('alert');
    } else if (ev.type === 'kill') {
      if (role === 'teacher') {
        if (ev.boss) { dfSfx('bosskill'); defenseBanner(role, '✨ ' + (ev.name || '보스') + ' 처치!', 1700); }
        else if (now - (df.lastPopSfx || 0) > 85) { df.lastPopSfx = now; dfSfx('kill'); }
      }
    } else if (ev.type === 'fire') {
      if (role === 'teacher') {
        const key = 'hit_' + ev.kind;
        const last = (df.hitAt && df.hitAt[key]) || 0;
        if (now - last > 95) { if (df.hitAt) df.hitAt[key] = now; dfSfx(key); }
      }
    } else if (ev.type === 'escape') {
      if (role === 'teacher') {
        if (now - (df.lastCastleSfx || 0) > 220) { df.lastCastleSfx = now; dfSfx('castle'); dfShake(document.getElementById('df-canvas-wrap'), 420); }
        if (now - (df.lastCastleBan || 0) > 900) { df.lastCastleBan = now; defenseBanner(role, '🏰 성이 공격받았어요! (-' + (ev.dmg || 1) + ')', 1300); }
      } else if (now - (df.lastCastleSfx || 0) > 380) {
        df.lastCastleSfx = now; dfShake(document.getElementById('df-battle-wrap'), 380);
      }
    } else if (ev.type === 'enrage') {
      defenseBanner(role, '🔥 ' + (ev.name || '오크 대장') + ' 폭주! 속도 1.5배', 1700);
      if (role === 'teacher') dfSfx('alert');
    } else if (ev.type === 'summon') {
      defenseBanner(role, '🪨 ' + (ev.name || '대왕 돌 골렘') + '이 돌멩이 3마리를 소환!', 1700);
      if (role === 'teacher') dfSfx('alert');
    } else if (ev.type === 'stun') {
      defenseBanner(role, '🔥 드래곤 불길! 타워 ' + (ev.count || 1) + '개 2초 기절', 1500);
      if (role === 'teacher') dfSfx('hit_popcorn');
    } else if (ev.type === 'castleDown') {
      defenseBanner(role, '💥 성이 무너졌어요!', 2200);
      if (role === 'teacher') dfSfx('castle');
    }
  }
}
function defenseFinalizeWave(room, df, role) {
  const sim = df.sim;
  if (!sim) return;
  df.sim = null;
  // v3.10.5 DDA — 이번 웨이브 최대 침투 거리(maxProgress 0~1) + 성 피격 합계로 다음 웨이브 배율 결정
  const ddaPathLen = dfPathLength(sim.map);
  const ddaMp = clamp((sim.maxPos || 0) / Math.max(1, ddaPathLen - 1), 0, 1);
  const ddaNext = defenseDdaNext(sim.ddaHp, sim.ddaSpd, ddaMp, sim.castleDmg || 0);
  if (role === 'teacher') {
    if (!df.official) df.official = {};
    Object.keys(sim.scores).forEach(function (pid) {
      const sc = sim.scores[pid];
      const o = df.official[pid] || (df.official[pid] = { damage: 0, kills: 0, bonus: 0, score: 0 });
      o.damage += sc.damage; o.kills += sc.kills; o.bonus += sc.bonus; o.score += sc.score;
    });
    const patch = {};
    const now = Date.now();
    Object.keys(room.players || {}).forEach(function (pid) {
      const o = df.official[pid] || { damage: 0, kills: 0, bonus: 0, score: 0 };
      patch['players/' + pid + '/defense/damage'] = o.damage;
      patch['players/' + pid + '/defense/kills'] = o.kills;
      patch['players/' + pid + '/defense/bonus'] = o.bonus;
      patch['players/' + pid + '/defense/score'] = o.score;
      patch['players/' + pid + '/defense/updatedAt'] = now;
    });
    // v3.10.4: 성 HP 를 meta 에 기록 (다음 웨이브가 이어받음)
    patch['meta/defenseCastleHp'] = sim.castleHp;
    // v3.10.5 DDA: 다음 웨이브에 누적 적용할 배율을 meta 에 기록 (교사 확정 → 전원 같은 값)
    patch['meta/defenseDdaHp'] = ddaNext.hp;
    patch['meta/defenseDdaSpd'] = ddaNext.spd;
    patch['meta/defenseDdaTier'] = ddaNext.tier;
    patch['meta/defenseDdaWave'] = sim.waveIdx;
    if (Object.keys(patch).length && T.pin) {
      try { const pr = adapter.update(T.pin, '', patch); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
    // v3.10.4: 웨이브 종료 MVP 한 줄
    let mvp = null;
    Object.keys(sim.scores).forEach(function (pid) {
      const sc = sim.scores[pid];
      if (!sc || sc.score <= 0) return;
      if (!mvp || sc.score > mvp.score) mvp = { pid: pid, score: sc.score };
    });
    if (mvp) {
      const nm = (room.players && room.players[mvp.pid] && room.players[mvp.pid].name) || '친구';
      df.lastMvp = { pid: mvp.pid, name: nm, score: mvp.score, wave: sim.waveIdx };
      defenseBanner('teacher', '🏅 Wave ' + (sim.waveIdx + 1) + ' MVP: ' + nm + ' (+' + fmtNum(mvp.score) + '점)', 2400);
    }
    // v3.10.5 DDA 배너 (MVP 배너 뒤에 표시)
    setTimeout(function () { defenseBanner('teacher', ddaNext.text, 2600); }, mvp ? 2500 : 150);
    df.lastRankSig = '';
  } else {
    defenseStudentWaveResult(sim, ddaNext);
  }
}
function defenseSyncSimRoom(room, ph, df, role, now) {
  if (ph.type === 'wave') {
    if (!df.sim || df.sim.waveIdx !== ph.wave) {
      if (df.sim) defenseFinalizeWave(room, df, role);
      const mi = defenseMapIndex(room);
      const towers = defenseTowersOf(room, mi);
      const scale = defenseScaleFor(Object.keys(room.players || {}).length);
      const bombs = [];
      defenseBombsOf(room).forEach(function (b) {
        if (b.wave !== ph.wave) return;
        bombs.push({ id: b.id, pid: b.pid, at: clamp((b.ts - ph.startAt) / 1000, 0, ph.dur) });
      });
      const meta = room.meta || {};
      df.sim = defenseCreateSim({ minutes: ph.minutes, waveIdx: ph.wave, waveDur: ph.dur, seed: defenseWaveSeed(room, ph.wave), scale: scale, difficulty: meta.defenseDifficulty || DF_DEFAULT_DIFFICULTY, map: mi, castleHp: meta.defenseCastleHp, towers: towers, bombs: bombs, ddaHp: meta.defenseDdaHp, ddaSpd: meta.defenseDdaSpd });
      if (ph.elapsedMs <= 400) defenseBanner(role, '🌊 Wave ' + (ph.wave + 1) + ' 시작!', 1500);
      defenseDdaBannerAtWaveStart(role, meta, ph.wave);
    } else {
      const have = {};
      (df.sim.bombs || []).forEach(function (b) { have[b.id] = true; });
      defenseBombsOf(room).forEach(function (b) {
        if (b.wave !== ph.wave || have[b.id]) return;
        const at = clamp((b.ts - ph.startAt) / 1000, 0, ph.dur);
        df.sim.bombs.push({ id: b.id, pid: b.pid, at: Math.max(df.sim.time + 0.02, at), applied: false });
        have[b.id] = true;
        defenseBanner(role, '💥 전체 번개 폭탄!', 1300);
      });
    }
    // v3.10.4: 웨이브 중 실시간 설치·강화 — room 타워 목록을 sim 에 반영 (at 타임스탬프 기준)
    const twNow = defenseTowersOf(room, df.sim.map);
    twNow.forEach(function (t) { const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; });
    const sync = defenseSimSyncTowers(df.sim, twNow, ph.startAt);
    if (sync.added || sync.upgraded) {
      if (role === 'teacher') { if (sync.added) dfSfx('place'); if (sync.upgraded) dfSfx('upgrade'); }
      if (sync.added) defenseBanner(role, '🏗️ 웨이브 중 타워 설치!', 1100);
      else if (sync.upgraded) defenseBanner(role, '⬆ 웨이브 중 강화!', 1100);
    }
  } else if (df.sim) {
    defenseFinalizeWave(room, df, role);
  }
}
function defenseTeacherFrame() {
  const df = T.defense;
  if (!df) return;
  df.raf = null;
  const room = T.room;
  if (!room || !room.meta || normalizeTeacherMode(room.meta.mode) !== 'defense' || room.meta.state !== 'question' || currentScreen !== 'teacher' || !df.canvas || !df.canvas.isConnected) {
    if (currentScreen !== 'teacher') T.defense = null;
    return;
  }
  const now = Date.now();
  const ph = defensePhaseAt(room, now);
  if (!df.ended) defenseSyncSimRoom(room, ph, df, 'teacher', now);
  if (df.sim) {
    const elapsed = clamp((now - ph.startAt) / 1000, 0, ph.dur);
    defenseSimAdvance(df.sim, elapsed);
    defenseConsumeEvents(df.sim, 'teacher', df);
  }
  if (df.sim && now - (df.lastRankAt || 0) > 280) {
    df.lastRankAt = now;
    defenseTeacherRankUpdate(document.getElementById('teacher-root'), room, df);
    const ce = document.querySelector('#teacher-root [data-df-castle]');
    if (ce && ce.textContent !== String(df.sim.castleHp)) ce.textContent = String(df.sim.castleHp);
  }
  if (df.sim && df.sim.castleDown && !df.ended) {
    df.ended = true;
    df.endedAt = now;
    setTimeout(function () { if (T.defense === df) finishDefenseGame('castle'); }, 1000);
  }
  const mi = defenseMapIndex(room);
  const towers = df.sim ? df.sim.towers : defenseTowersOf(room, mi).map(function (t) { const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; return t; });
  const metaNow = room.meta || {};
  const metaHp = Number(metaNow.defenseCastleHp);
  const prepHp = (metaNow.defenseCastleHp !== undefined && metaNow.defenseCastleHp !== null && metaNow.defenseCastleHp !== '' && isFinite(metaHp)) ? metaHp : DF_CASTLE_HP;
  dfRenderScene(df.canvas, df.holder, { now: now, towers: towers, sim: df.sim, map: mi, castleHp: prepHp });
  df.raf = requestAnimationFrame(defenseTeacherFrame);
}

/* ── 교사 시상식 (별빛 판타지 디펜스 공식 순위) ── */
function defenseTeacherPodiumHTML(room) {
  const rows = defenseFinalRows(room);
  const meta = room.meta || {};
  const slot = function (idx, rank, medal) {
    const p = rows[idx];
    return '<div class="podium-slot p' + rank + (p ? '' : ' empty') + '">' +
      '<div class="podium-person">' +
      '<span class="podium-medal" aria-hidden="true">' + medal + '</span>' +
      '<div class="podium-name">' + (p ? esc(p.name) : '—') + '</div>' +
      '<div class="podium-score">' + (p ? fmtNum(p.score) + '점' : '참가자 없음') + '</div>' +
      '<div class="podium-sub">' + (p ? ('피해 ' + fmtNum(p.damage) + ' · 처치 ' + p.kills) : '') + '</div>' +
      '</div><div class="podium-block"><span class="podium-place">' + rank + '</span></div></div>';
  };
  const top5 = rows.slice(0, 5).map(function (r, i) {
    return '<li class="ac-res-row r' + (i + 1) + '" data-df-final-pid="' + esc(r.pid) + '">' +
      '<span class="ac-res-medal">' + (['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]) + '</span>' +
      avatarNameHTML(r.avatar, r.name, 28, 'av-face') +
      '<b class="ac-res-name">' + esc(r.name) + '</b>' +
      '<span class="ac-res-nums">💥 ' + fmtNum(r.damage) + ' · 🏅 처치 ' + fmtNum(r.kills) + ' · 🪙 ' + fmtNum(r.coins) + '</span>' +
      '<span class="ac-res-total">' + fmtNum(r.score) + '점</span></li>';
  }).join('');
  const table = rows.length ? '<div class="table-scroll"><table class="results-table df-final-table"><thead><tr><th>순위</th><th>닉네임</th><th>점수</th><th>피해</th><th>처치</th><th>막타 보너스</th><th>정답</th><th>코인</th></tr></thead><tbody>' +
    rows.map(function (r) {
      return '<tr data-df-final-rank="' + r.rank + '"><td><span class="rank-num rank-' + r.rank + '">' + r.rank + '</span></td>' +
        '<td class="td-name">' + avatarNameHTML(r.avatar, r.name, 26) + esc(r.name) + '</td>' +
        '<td><b>' + fmtNum(r.score) + '</b>점</td><td>' + fmtNum(r.damage) + '</td><td>' + fmtNum(r.kills) + '</td><td>' + fmtNum(r.bonus) + '</td><td>' + fmtNum(r.correct) + '</td><td>' + fmtNum(r.coins) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty-state">참가한 친구가 없어요.</div>';
  return '<div class="stage stage-podium df-podium" id="df-podium">' +
    '<div class="podium-head"><span class="stage-pill">🏆 최종 결과 · 🏰 별빛 판타지 디펜스</span><h2>시상식!</h2>' +
    '<p class="muted">' + esc(room.quiz.title || meta.quizTitle || '퀴즈') + ' · ' + defenseDurationOf(meta.gameMinutes) + '분 · ' + defenseWaveCount(meta.gameMinutes) + '웨이브 · 점수 = 피해 + 막타 보너스</p></div>' +
    '<div class="card ac-result-top df-result-top" id="df-result-top"><div class="card-head-row"><span class="card-label">🏰 판타지 디펜스 최종 순위</span><span class="pill-soft">공식 결과 · 교사 화면 확정</span></div><ol class="ac-res-list">' + (top5 || '<li class="muted">참가자가 없어요</li>') + '</ol></div>' +
    '<div class="podium">' + slot(1, 2, '🥈') + slot(0, 1, '🥇') + slot(2, 3, '🥉') + '</div>' +
    '<div class="results-card"><div class="card-head-row"><h3>📋 전체 순위</h3><span class="pill-soft">' + rows.length + '명</span></div>' + table + '</div>' +
    '<div class="stage-actions wrap">' +
    '<button type="button" class="btn soft" id="btn-restart-room">🔁 같은 퀴즈로 다시 하기</button>' +
    '<button type="button" class="btn primary" id="btn-close-room">수업 종료 · 홈으로</button></div></div>';
}

/* ═════════════════════ 교사 픽커 — 제한시간 3/5/7/10분 (기본 5분) ═════════════════════ */
function defenseTimeCardHTML() {
  const mins = defenseDurationOf(T.gameMinutes || DF_DEFAULT_MIN);
  const presets = DF_DURATIONS.map(function (m) {
    const on = m === mins;
    return '<button type="button" class="rc-time-preset df-time-preset' + (on ? ' active' : '') + '" data-df-min="' + m + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + m + '분</button>';
  }).join('');
  return '<div class="card picker-time-card df-time-card" id="df-time-card">' +
    '<div class="card-head"><h3>② 게임 제한시간</h3><span class="hint">3 · 5(기본) · 7 · 10분 · 웨이브 수와 보스가 달라져요</span></div>' +
    '<div class="rc-time-presets df-time-presets" role="group" aria-label="별빛 판타지 디펜스 제한시간 빠른 선택">' + presets + '</div>' +
    '<div class="rc-time-summary" id="df-time-summary">' + esc(defenseTimeSummary(mins)) + '</div>' +
    '<p class="helper">정답 = <b>🪙 100 코인</b>(3연속 +20) · <b>실시간으로 타워 설치·강화</b>(인원수에 따라 1인 최대 3~12개) · 웨이브가 시작되면 전원 자동 전투 화면! 점수 = <b>내 타워가 입힌 피해 + 막타 보너스</b></p>' +
    '</div>';
}
function defenseTimeSummary(min) {
  const m = defenseDurationOf(min);
  const tl = defenseTimeline(m);
  const parts = tl.map(function (p) {
    if (p.type === 'prep') return ((p.wave + 1) + '차 준비 ' + p.dur + '초');
    const boss = defenseWaveSpec(m, p.wave).bossTag;
    return ('Wave ' + (p.wave + 1) + '(' + p.dur + '초' + (boss ? ', ' + boss : '') + ')');
  });
  return m + '분 · ' + tl.totalWaves + '웨이브 — ' + parts.join(' → ');
}
function bindDefenseTimeControls() {
  const card = $('#df-time-card');
  if (!card) return;
  if (!DF_DURATIONS.includes(Number(T.gameMinutes))) T.gameMinutes = DF_DEFAULT_MIN;
  const apply = function (v) {
    const mins = defenseDurationOf(v);
    T.gameMinutes = mins;
    saveGameMinutes(mins);
    const sum = $('#df-time-summary'); if (sum) sum.textContent = defenseTimeSummary(mins);
    $$('[data-df-min]', card).forEach(function (b) {
      const on = Number(b.dataset.dfMin) === mins;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  apply(T.gameMinutes);
  $$('[data-df-min]', card).forEach(function (b) { b.addEventListener('click', function () { apply(Number(b.dataset.dfMin)); audio.sfx('pop'); }); });
}

/* ═════════════════════ v3.10.0 교사 고정 난이도 3단계 (😊 쉬움 · ⚔️ 보통 · 🔥 어려움) ═════════════════════ */
function defenseDifficultySummary(v) {
  const d = defenseDifficultyMeta(v);
  return d.emoji + ' ' + d.label + ' — 몬스터 ' + d.desc + ' · 인원수 비례 스케일(최소 0.50)은 그대로';
}
function defenseDifficultyCardHTML() {
  const cur = defenseDifficultyOf(T.dfDifficulty || DF_DEFAULT_DIFFICULTY);
  const btns = DF_DIFFICULTIES.map(function (k) {
    const d = DF_DIFFICULTY[k];
    const on = k === cur;
    return '<button type="button" class="df-diff-btn' + (on ? ' active' : '') + '" data-df-diff="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<span class="df-diff-emo" aria-hidden="true">' + d.emoji + '</span><b>' + d.label + '</b><small>' + d.desc + '</small></button>';
  }).join('');
  return '<div class="card picker-time-card df-diff-card" id="df-diff-card">' +
    '<div class="card-head"><h3>③ 난이도</h3><span class="hint">시작 전 고정 · 게임 도중에 바뀌지 않아요</span></div>' +
    '<div class="df-diff-btns" role="group" aria-label="별빛 판타지 디펜스 난이도 선택">' + btns + '</div>' +
    '<div class="rc-time-summary" id="df-diff-summary">' + esc(defenseDifficultySummary(cur)) + '</div>' +
    '</div>';
}
function bindDefenseDifficultyControls() {
  const card = $('#df-diff-card');
  if (!card) return;
  if (!DF_DIFFICULTY[T.dfDifficulty]) T.dfDifficulty = DF_DEFAULT_DIFFICULTY;
  const apply = function (k) {
    const id = defenseDifficultyOf(k);
    T.dfDifficulty = id;
    const sum = $('#df-diff-summary'); if (sum) sum.textContent = defenseDifficultySummary(id);
    $$('[data-df-diff]', card).forEach(function (b) {
      const on = b.dataset.dfDiff === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  apply(T.dfDifficulty);
  $$('[data-df-diff]', card).forEach(function (b) { b.addEventListener('click', function () { apply(b.dataset.dfDiff); audio.sfx('pop'); }); });
}

/* ═════════════════════ 학생 화면 · 흐름 ═════════════════════ */
function isDefenseActive() {
  return !!(S.defense && S.room && isDefenseRoom(S.room) && S.room.meta && S.room.meta.state === 'question' && currentScreen === 'student' && S.phase === 'in');
}
function defenseInitStudentState(room, key) {
  return {
    startKey: key, qn: -1, phase: 'idle', view: 'quiz',
    q: null, qShownAt: 0, qEndsAt: 0, timerId: null, pendingTimer: null,
    me: defensePlayerState(room, S.playerId), meTouchedAt: 0,
    writeBlocked: false, writeWarned: false,
    promptOpen: false, pausedRemainMs: null,
    mapSelected: 'heart', mapSelectedTile: -1, mapSig: '',
    sim: null, simBombs: {}, preWave: null, waveShown: -1, battleRaf: null, battleCanvas: null, battleHolder: {},
    lastTickSec: null, waveSummary: null, placing: false, bombBusy: false, lastBombCheck: 0,
    panelSig: '', lastPanelAt: 0, count3Key: '', waveShakeKey: -1,
  };
}
let defenseStuResizeBound = false;
function defenseSyncStuTop() {
  try {
    const tb = document.querySelector('.topbar');
    let h = 0;
    if (tb && !tb.hidden) { const cs = getComputedStyle(tb); if (cs.display !== 'none' && cs.visibility !== 'hidden') h = tb.offsetHeight || 0; }
    document.documentElement.style.setProperty('--df-stu-top', (h + 14) + 'px');
  } catch (e) {}
}
function defenseSetWide(on) {
  try {
    document.body.classList.toggle('df-stu-wide', !!on);
    if (on) {
      defenseSyncStuTop();
      if (!defenseStuResizeBound) {
        defenseStuResizeBound = true;
        window.addEventListener('resize', defenseSyncStuTop);
        window.addEventListener('orientationchange', defenseSyncStuTop);
      }
    }
  } catch (e) {}
}
function defenseTeardown() {
  defenseSetWide(false);
  const df = S.defense;
  if (df) {
    if (df.timerId) { try { clearInterval(df.timerId); } catch (e) {} df.timerId = null; }
    if (df.pendingTimer) { try { clearTimeout(df.pendingTimer); } catch (e) {} df.pendingTimer = null; }
    if (df.battleRaf) { try { cancelAnimationFrame(df.battleRaf); } catch (e) {} df.battleRaf = null; }
  }
  S.defense = null;
}
function stopStudentDefense() {
  defenseTeardown();
  S.dfFinalKey = null;
}
function defenseMe(room, df) {
  if (df && df.me) return df.me;
  const st = defensePlayerState(room, S.playerId);
  if (df) df.me = st;
  return st;
}
function defenseSyncMe(room, df) {
  const st = defensePlayerState(room, S.playerId);
  if (!df.me) { df.me = st; return; }
  if (df.writeBlocked) return;
  if (st.updatedAt >= (df.meTouchedAt || 0)) {
    df.me = st;
  } else {
    df.me.damage = Math.max(df.me.damage, st.damage);
    df.me.kills = Math.max(df.me.kills, st.kills);
    df.me.bonus = Math.max(df.me.bonus, st.bonus);
    df.me.score = Math.max(df.me.score, st.score);
  }
}
function defenseWriteMe(paths) {
  const df = S.defense;
  if (!df) return;
  df.meTouchedAt = Date.now();
  if (df.me) df.me.updatedAt = df.meTouchedAt;
  const payload = Object.assign({ updatedAt: df.meTouchedAt }, paths || {});
  try {
    const pr = adapter.update(S.pin, 'players/' + S.playerId + '/defense', payload);
    if (pr && pr.catch) pr.catch(function (err) { defenseWriteFailed(err); });
  } catch (e) { defenseWriteFailed(e); }
}
function defenseWriteFailed(err) {
  console.warn('디펜스 기록을 저장하지 못했어요 (Firebase 규칙 확인)', err);
  const df = S.defense;
  if (!df) return;
  df.writeBlocked = true;
  if (!df.writeWarned) {
    df.writeWarned = true;
    try {
      toast(isPermissionDeniedError(err)
        ? '⚠️ 실시간 저장이 막혀 있어요 (Firebase 규칙에 defense 추가 필요). 이 기기에서만 계속 진행돼요.'
        : '⚠️ 기록을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 5200);
    } catch (e) {}
  }
}
function defenseTopBarHTML(room, df, hideMap) {
  const me = defenseMe(room, df);
  const ph = defensePhaseAt(room, Date.now());
  const maxT = defenseMaxTowers(room);
  return '<div class="df-s-top">' +
    '<span class="df-s-pill mode">🏰 판타지 디펜스</span>' +
    '<span class="df-s-pill timer">⏱ <b data-df-timer>' + dfFmtClock(ph.leftMs) + '</b></span>' +
    '<span class="df-s-pill coin"><img class="df-coin-mini" src="' + DF_ASSET_BASE + DF_SPRITE_FILES.coin + '" alt=""><b data-df-coins>' + fmtNum(me.coins) + '</b></span>' +
    '<span class="df-s-pill maxpill">🏰 <b>' + maxT + '</b>개</span>' +
    (hideMap ? '' : '<button type="button" class="df-s-pill mapbtn" id="btn-df-map" data-df-open-map aria-label="타워 지도 열기">🗺️ 맵</button>') +
    '</div>';
}
function defenseQuestionHTML(room, df, q) {
  const me = defenseMe(room, df);
  const ph = defensePhaseAt(room, Date.now());
  const d = getStudentDraft(df.qn, q);
  const opt = studentAnswerOpts(q, null, d);
  const ws = df.waveSummary && df.waveSummary.fresh ? df.waveSummary : null;
  return '<div class="student-stage df-student df-stu-quiz" id="df-student" data-df-view="quiz">' +
    defenseTopBarHTML(room, df) +
    defenseWaveBarHTML() +
    (ws ? '<div class="df-wave-note" data-df-wave-note>🌊 Wave ' + (ws.wave + 1) + ' 결과! 내 피해 <b>' + fmtNum(ws.damage) + '</b> · 처치 <b>' + ws.kills + '</b> · 점수 <b>+' + fmtNum(ws.score) + '</b>' + (ws.mvp ? '<br>🏅 MVP: <b>' + esc(ws.mvp.name) + '</b> (+' + fmtNum(ws.mvp.score) + '점)' : '') + (ws.dda ? '<br>' + esc(ws.dda) : '') + '</div>' : '') +
    '<div class="df-qbar"><span class="df-qnum">문제 <b data-df-qn>' + (df.qn + 1) + '</b></span>' + typePillHTML(q) +
      '<span class="df-qstat">정답 <b data-df-correct>' + fmtNum(me.correct) + '</b> · 오답 <b data-df-wrong>' + fmtNum(me.wrong) + '</b>' + (me.streak >= 2 ? ' · 🔥 ' + me.streak + '연속' : '') + '</span></div>' +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, opt) + '</div>' +
    '<div id="stu-status"><div class="wait-banner">' + studentAnswerHint(q) + ' · 정답을 맞히면 🪙 코인!</div></div>' +
    '<div id="df-prompt-slot"></div>' +
    '<div class="df-eq-note">💥 피해 <b data-df-my-damage>' + fmtNum(me.damage) + '</b> · 🏅 처치 <b data-df-my-kills>' + me.kills + '</b> · ⭐ 점수 <b data-df-my-score>' + fmtNum(me.score) + '</b></div>' +
    '<div class="df-count3" data-df-count3 hidden aria-hidden="true"></div>' +
    '</div>';
}
function defenseRenderQuestion(room, df) {
  const root = $('#student-root');
  if (!root || !df.q) return;
  defenseSetWide(false);
  defenseSprites();
  root.innerHTML = defenseQuestionHTML(room, df, df.q);
  bindBrokenImages(root);
  drawMatchLines(root);
  const limitMs = Math.max(1, (Number(df.q.timeLimit) || 30) * 1000);
  updateTimerUI(root, Math.max(0, df.qEndsAt - Date.now()), limitMs);
  defensePatchWaveBar(root, defensePhaseAt(room, Date.now()));
  defensePatchPrompt(df);
}
function defensePatchPrompt(df) {
  const slot = document.getElementById('df-prompt-slot');
  if (!slot) return;
  const want = (df.promptOpen && df.view === 'quiz' && df.phase !== 'ended') ? '1' : '0';
  if (slot.dataset.dfOn === want) return;
  slot.dataset.dfOn = want;
  if (want === '1') {
    slot.innerHTML = '<div class="df-prompt-bar" id="df-prompt-bar" role="status">' +
      '<span class="df-prompt-txt">🪙 코인 준비 완료! 지금 타워를 설치할까요?</span>' +
      '<div class="df-prompt-btns">' +
      '<button type="button" class="btn primary sm df-prompt-install" data-df-prompt="install">지금 설치!</button>' +
      '<button type="button" class="btn ghost sm df-prompt-continue" data-df-prompt="continue">계속 풀기</button>' +
      '</div></div>';
  } else if (slot.innerHTML) slot.innerHTML = '';
}
function defensePatchHud(room, df) {
  const root = $('#student-root');
  if (!root) return;
  const me = defenseMe(room, df);
  const ph = defensePhaseAt(room, Date.now());
  const set = function (sel, v) { root.querySelectorAll(sel).forEach(function (el) { if (el.textContent !== v) el.textContent = v; }); };
  set('[data-df-coins]', fmtNum(me.coins));
  set('[data-df-correct]', fmtNum(me.correct));
  set('[data-df-wrong]', fmtNum(me.wrong));
  set('[data-df-my-damage]', fmtNum(me.damage));
  set('[data-df-my-kills]', String(me.kills));
  set('[data-df-my-score]', fmtNum(me.score));
  set('[data-df-timer]', dfFmtClock(ph.leftMs));
  defensePatchWaveBar(root, ph);
  defensePatchCount3(root, ph);
  if (df.view === 'quiz') defensePatchPrompt(df);
}

/* ── 학생: 타이머 · 문제 진행 ── */
function defenseStudentNextQuestion(room, df) {
  if (!isDefenseActive() || !df) return;
  if (df.timerId) { clearInterval(df.timerId); df.timerId = null; }
  if (df.pendingTimer) { clearTimeout(df.pendingTimer); df.pendingTimer = null; }
  const now = Date.now();
  const ph = defensePhaseAt(room, now);
  if (ph.type !== 'prep' || ph.ended) return;
  df.qn = (df.qn < 0 ? 0 : df.qn + 1);
  const q = quizQuestionAt(room, df.qn, S.playerId); // v3.7.0 학생별 셔플 문제 순서
  if (!q) { df.phase = 'idle'; return; }
  df.q = q; df.qShownAt = now; df.qEndsAt = now + (Number(q.timeLimit) || 30) * 1000; df.lastTickSec = null;
  df.phase = 'question'; df.view = 'quiz'; df.pausedRemainMs = null;
  if (typeof scratchReset === 'function') scratchReset(true);
  defenseRenderQuestion(room, df);
  audio.sfx('pop');
  df.timerId = setInterval(defenseStudentTick, 100);
  if (df.waveSummary && df.waveSummary.fresh) {
    const ws = df.waveSummary;
    setTimeout(function () {
      if (!S.defense || S.defense.waveSummary !== ws) return;
      ws.fresh = false;
      const el = document.querySelector('[data-df-wave-note]');
      if (el) el.remove();
    }, 6000);
  }
}
function defenseStudentTick() {
  const df = S.defense;
  if (!df || !isDefenseActive()) { if (df && df.timerId) { clearInterval(df.timerId); df.timerId = null; } return; }
  const room = S.room; const now = Date.now();
  const ph = defensePhaseAt(room, now);
  const root = $('#student-root');
  if (root) { const t = root.querySelector('[data-df-timer]'); if (t) t.textContent = dfFmtClock(ph.leftMs); }
  if (ph.type === 'wave') { defenseStudentWave(room, ph, df, now); return; }
  if (ph.ended) { defenseStudentEnded(room, df); return; }
  const meta = room.meta || {};
  if (Number(meta.gameEndsAt) && now >= Number(meta.gameEndsAt)) { defenseStudentEnded(room, df); return; }
  if (df.view !== 'quiz' || df.phase !== 'question' || !df.q) return;
  const limitMs = Math.max(1, (Number(df.q.timeLimit) || 30) * 1000);
  const remain = df.qEndsAt - now;
  updateTimerUI(root, remain, limitMs);
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== df.lastTickSec) { df.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0) defenseTimeout();
}
function defenseSubmitPayload(payload) {
  const df = S.defense;
  if (!df || !isDefenseActive() || df.phase !== 'question' || !df.q || !payload) return;
  if (Date.now() >= df.qEndsAt) { defenseTimeout(); return; }
  defenseFinishAnswer(payload, false);
}
function defenseHandleSubmit() {
  const df = S.defense;
  if (!df || !isDefenseActive() || df.phase !== 'question' || !df.q) return;
  const d = getStudentDraft(df.qn, df.q);
  const payload = buildAnswerPayload(df.q, d, $('#student-root'));
  if (!payload) return;
  defenseSubmitPayload(payload);
}
function defenseMatchClick(leftIdx, rightIdx) {
  const df = S.defense;
  if (!df || !isDefenseActive() || df.phase !== 'question' || !df.q || df.q.type !== 'match') return;
  const d = getStudentDraft(df.qn, df.q);
  applyMatchPick(d, df.q, leftIdx, rightIdx);
  defenseRefreshAnswerArea();
}
function defenseOrderClick(idx) {
  const df = S.defense;
  if (!df || !isDefenseActive() || df.phase !== 'question' || !df.q || df.q.type !== 'order') return;
  const d = getStudentDraft(df.qn, df.q);
  d.order = toggleSequence(d.order, idx);
  defenseRefreshAnswerArea();
}
function defenseRefreshAnswerArea() {
  const df = S.defense;
  const root = $('#student-root');
  if (!df || !root || !df.q) return;
  const area = root.querySelector('#answer-area');
  if (!area) return;
  const d = getStudentDraft(df.qn, df.q);
  area.innerHTML = answerAreaHTML(df.q, studentAnswerOpts(df.q, null, d));
  drawMatchLines(root);
}
function defenseTimeout() {
  const df = S.defense;
  if (!df || df.phase !== 'question' || !df.q) return;
  defenseFinishAnswer({}, true);
}
function defenseFinishAnswer(payload, isTimeout) {
  const df = S.defense;
  if (!df || df.phase !== 'question' || !df.q) return;
  if (df.timerId) { clearInterval(df.timerId); df.timerId = null; }
  const q = df.q;
  const ans = isTimeout ? {} : payload;
  const detail = gradeDetail(q, ans);
  const correct = !!detail.correct;
  const room = S.room;
  const root = $('#student-root');
  if (root) root.querySelectorAll('.answer-tile[data-choice], #answer-area button, #answer-area input').forEach(function (el) { el.disabled = true; });
  const me = defenseMe(room, df);
  const after = function () {
    df.pendingTimer = null;
    if (S.defense !== df || !isDefenseActive()) return;
    const r = S.room;
    const now2 = Date.now();
    const ph = defensePhaseAt(r, now2);
    if (ph.ended) { defenseStudentEnded(r, df); return; }
    if (ph.type === 'wave') { defenseStudentWave(r, ph, df, now2); return; } // 웨이브가 시작되면 전투 화면으로
    defenseStudentNextQuestion(r, df);
  };
  if (correct) {
    const streak = me.streak + 1;
    const gain = DF_CORRECT_COINS + (streak >= DF_STREAK_MIN ? DF_STREAK_BONUS : 0);
    me.correct += 1; me.streak = streak; me.coins += gain;
    defenseWriteMe({ coins: me.coins, correct: me.correct, streak: me.streak });
    df.phase = 'flash';
    audio.sfx('correct');
    answerFlash(true, '+' + gain + ' 🪙' + (streak >= DF_STREAK_MIN ? ' 🔥 ' + streak + '연속 보너스!' : ''));
    const mine = defensePlayerTowers(room, S.playerId);
    if (me.coins >= 100 && mine.length < defenseMaxTowers(room)) df.promptOpen = true;
    defensePatchHud(room, df);
    defensePatchPrompt(df);
    df.pendingTimer = setTimeout(after, DF_CORRECT_MS);
  } else {
    me.wrong += 1; me.streak = 0;
    defenseWriteMe({ wrong: me.wrong, streak: 0 });
    df.phase = 'flash';
    audio.sfx('wrong');
    if (isTimeout) answerFlash(false, '시간 초과! 정답: ' + correctAnswerLabel(q));
    else answerFlash(false, '정답: ' + correctAnswerLabel(q));
    defensePatchHud(room, df);
    df.pendingTimer = setTimeout(after, DF_WRONG_MS);
  }
}

/* ── 학생: 웨이브 전투 화면 (v3.10.4 판타지: 좌우 분할 [맵 | 상점·강화] · 실시간 설치·강화) ── */
function defenseStudentSyncSim(room, ph, df) {
  if (ph.type !== 'wave') return;
  if (!df.sim || df.sim.waveIdx !== ph.wave) {
    const mi = defenseMapIndex(room);
    const towers = defenseTowersOf(room, mi);
    const scale = defenseScaleFor(Object.keys(room.players || {}).length);
    const bombs = [];
    defenseBombsOf(room).forEach(function (b) { if (b.wave === ph.wave) bombs.push({ id: b.id, pid: b.pid, at: clamp((b.ts - ph.startAt) / 1000, 0, ph.dur) }); });
    const meta = room.meta || {};
    df.sim = defenseCreateSim({ minutes: ph.minutes, waveIdx: ph.wave, waveDur: ph.dur, seed: defenseWaveSeed(room, ph.wave), scale: scale, difficulty: meta.defenseDifficulty || DF_DEFAULT_DIFFICULTY, map: mi, castleHp: meta.defenseCastleHp, towers: towers, bombs: bombs, ddaHp: meta.defenseDdaHp, ddaSpd: meta.defenseDdaSpd });
    defenseDdaBannerAtWaveStart('student', meta, ph.wave);
    df.preWave = Object.assign({}, defenseMe(room, df));
    df.simBombs = {};
    bombs.forEach(function (b) { df.simBombs[b.id] = true; });
  } else {
    defenseBombsOf(room).forEach(function (b) {
      if (b.wave !== ph.wave || df.simBombs[b.id]) return;
      const at = clamp((b.ts - ph.startAt) / 1000, 0, ph.dur);
      df.sim.bombs.push({ id: b.id, pid: b.pid, at: Math.max(df.sim.time + 0.02, at), applied: false });
      df.simBombs[b.id] = true;
      defenseBanner('student', '💥 전체 번개 폭탄!', 1300);
    });
  }
  // v3.10.4: 웨이브 중 실시간 설치·강화 반영 (교사 화면과 같은 at 기준)
  const twNow = defenseTowersOf(room, df.sim.map);
  twNow.forEach(function (t) { const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; });
  const sync = defenseSimSyncTowers(df.sim, twNow, ph.startAt);
  if (sync.added || sync.upgraded) {
    df.panelSig = '';
    if (sync.added) defenseBanner('student', '🏗️ 웨이브 중 타워 설치!', 1100);
    else if (sync.upgraded) defenseBanner('student', '⬆ 웨이브 중 강화!', 1100);
  }
}
function defenseStudentWave(room, ph, df, now) {
  if (df.view !== 'battle' || df.waveShown !== ph.wave) {
    if (df.timerId) { clearInterval(df.timerId); df.timerId = null; }
    if (df.pendingTimer) { clearTimeout(df.pendingTimer); df.pendingTimer = null; }
    df.phase = 'between';
    df.promptOpen = false; df.pausedRemainMs = null; df.mapSelectedTile = -1;
    df.view = 'battle'; df.waveShown = ph.wave;
    df.sim = null; df.simBombs = {}; df.preWave = null; df.panelSig = '';
    defenseRenderBattle(room, ph, df);
    defenseStudentSyncSim(room, ph, df);
    if (df.waveShakeKey !== ph.wave) {
      df.waveShakeKey = ph.wave;
      setTimeout(function () { if (S.defense === df) dfShake(document.getElementById('df-student'), 520); }, 20);
    }
    defenseStudentBattleFrame();
  }
}
/* 내 타워 목록 · 선택된(또는 첫 번째) 내 타워 */
function defenseOwnTiles(room, df, mapIdx) {
  const tm = defenseTowersMap(room, mapIdx);
  const out = [];
  Object.keys(tm).forEach(function (k) { if (tm[k].pid === S.playerId) out.push(tm[k]); });
  out.sort(function (a, b) { return a.tile - b.tile; });
  return out;
}
function defenseSelectedOwnTile(room, df, mapIdx) {
  const tm = defenseTowersMap(room, mapIdx);
  const sel = tm[df.mapSelectedTile];
  if (sel && sel.pid === S.playerId) return sel;
  const mine = defenseOwnTiles(room, df, mapIdx);
  return mine.length ? mine[0] : null;
}
/* 우측(가로) / 하단(세로) 패널 — 타워 상점 4종 + ⬆ 강화 버튼 상시 노출 + 내 전투 수치 + 전체 번개 폭탄 */
function defenseShopPanelHTML(room, df) {
  const me = defenseMe(room, df);
  const mi = defenseMapIndex(room);
  const mine = defenseOwnTiles(room, df, mi);
  const maxT = defenseMaxTowers(room);
  const slotsLeft = maxT - mine.length;
  const sel = DF_TOWERS[df.mapSelected] || DF_TOWERS.heart;
  const canPlace = slotsLeft > 0;
  const picks = DF_TOWER_ORDER.map(function (id) {
    const t = DF_TOWERS[id];
    const afford = me.coins >= t.cost[0] && canPlace;
    const on = df.mapSelected === id;
    return '<button type="button" class="df-pick' + (on ? ' on' : '') + (afford ? ' afford' : ' off') + '" data-df-pick="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<img src="' + DF_ASSET_BASE + DF_SPRITE_FILES[t.sprite] + '" alt="">' +
      '<span class="df-pick-name">' + esc(t.short || t.name) + '</span>' +
      '<span class="df-pick-cost">🪙 ' + fmtNum(t.cost[0]) + '</span></button>';
  }).join('');
  const selTw = defenseSelectedOwnTile(room, df, mi);
  let upHtml = '';
  if (selTw) {
    const tdef = DF_TOWERS[selTw.type];
    const cost = dfTowerUpgradeCost(selTw.type, selTw.lvl);
    const maxed = selTw.lvl >= 3;
    const canUp = !maxed && me.coins >= cost;
    upHtml = '<div class="df-panel-up' + (canUp ? ' can-up' : '') + '" data-df-up-tile="' + selTw.tile + '">' +
      '<div class="df-panel-sel"><img src="' + DF_ASSET_BASE + DF_SPRITE_FILES[tdef.sprite] + '" alt=""><div class="df-panel-selbody"><b>' + tdef.emoji + ' ' + esc(tdef.short || tdef.name) + ' Lv.' + selTw.lvl + '</b><small>' + esc(tdef.desc) + '</small></div></div>' +
      (maxed
        ? '<div class="df-up-btn is-max" data-df-up-max="' + selTw.tile + '">✨ 최고 레벨!</div>'
        : '<button type="button" class="df-up-btn' + (canUp ? ' hot' : '') + '" id="df-upgrade-btn" data-df-upgrade="' + selTw.tile + '"' + (canUp ? '' : ' disabled') + '>⬆ 강화 Lv.' + (selTw.lvl + 1) + ' <span>🪙 ' + fmtNum(cost) + '</span></button>') +
      '</div>';
  } else {
    upHtml = '<div class="df-panel-up df-panel-up-empty"><div class="df-up-btn" aria-disabled="true">⬆ 강화 Lv.2</div><small>타워를 설치하면 여기서 바로 강화!</small></div>';
  }
  return '<aside class="df-panel" id="df-panel" aria-label="타워 상점과 강화">' +
    '<div class="df-panel-title"><b>🏪 타워 상점</b><span>내 타워 <b data-df-my-towers>' + mine.length + '</b>/' + maxT + '</span></div>' +
    '<div class="df-picks" role="group" aria-label="설치할 타워 고르기">' + picks + '</div>' +
    upHtml +
    '<div class="df-panel-stats">' +
      '<span>💥 <b data-df-my-damage>' + fmtNum(me.damage) + '</b></span>' +
      '<span>🏅 <b data-df-my-kills>' + me.kills + '</b></span>' +
      '<span>⭐ <b data-df-my-score>' + fmtNum(me.score) + '</b></span>' +
    '</div>' +
    '<button type="button" class="df-bomb-btn" id="df-bomb-btn" hidden>💥 전체 번개 폭탄 · 🪙 ' + DF_BOMB_COST + '</button>' +
    '<div class="df-panel-help">' + (slotsLeft <= 0 ? '타워를 모두 설치했어요! 내 타워를 눌러 <b>강화</b>하세요.' : (me.coins >= sel.cost[0] ? ('빈 칸을 누르면 <b>' + esc(sel.emoji + ' ' + sel.short) + '</b> 설치!') : '정답을 맞히면 🪙 100 코인!')) + '</div>' +
    '</aside>';
}
function defensePanelSig(room, df) {
  const me = defenseMe(room, df);
  const mi = defenseMapIndex(room);
  const tm = defenseTowersMap(room, mi);
  const parts = Object.keys(tm).sort(function (a, b) { return a - b; }).map(function (k) { return k + ':' + tm[k].type + ':' + tm[k].lvl + ':' + (tm[k].pid === S.playerId ? 'me' : 'x'); });
  return parts.join(',') + '|c' + me.coins + '|s' + df.mapSelected + '|t' + df.mapSelectedTile + '|n' + Object.keys(room.players || {}).length + '|p' + me.score + ':' + me.damage + ':' + me.kills;
}
function defenseBattlePatchPanel(room, df) {
  const el = document.getElementById('df-panel');
  if (!el) return;
  const sig = defensePanelSig(room, df);
  if (sig === df.panelSig) { defensePatchBombBtn(room, df); return; }
  df.panelSig = sig;
  el.outerHTML = defenseShopPanelHTML(room, df);
  defensePatchBombBtn(room, df);
}
function defenseRenderBattle(room, ph, df) {
  const root = $('#student-root');
  if (!root) return;
  defenseSetWide(true);
  defenseSprites();
  const me = defenseMe(room, df);
  df.mapSelectedTile = -1; df.panelSig = '';
  root.innerHTML = '<div class="student-stage df-student df-stu-battle" id="df-student" data-df-view="battle" data-df-wave="' + ph.wave + '">' +
    '<div class="df-s-top">' +
      '<span class="df-s-pill mode">🏰 판타지 디펜스</span>' +
      '<span class="df-s-pill wavepill">🌊 Wave <b>' + (ph.wave + 1) + '</b>/' + ph.totalWaves + '</span>' +
      '<span class="df-s-pill timer">⏱ <b data-df-battle-timer>' + Math.max(0, Math.ceil(ph.remainMs / 1000)) + '</b>초</span>' +
      '<span class="df-s-pill coin"><img class="df-coin-mini" src="' + DF_ASSET_BASE + DF_SPRITE_FILES.coin + '" alt=""><b data-df-coins>' + fmtNum(me.coins) + '</b></span>' +
    '</div>' +
    defenseWaveBarHTML() +
    '<div class="df-play-split">' +
      '<div class="df-battle-wrap" id="df-battle-wrap"><canvas id="df-stu-canvas" class="df-canvas df-stu-canvas" aria-label="웨이브 전투 화면"></canvas>' +
        '<div class="df-banner" id="df-stu-banner" hidden></div>' +
        '<div class="df-count3" data-df-count3 hidden aria-hidden="true"></div>' +
      '</div>' +
      defenseShopPanelHTML(room, df) +
    '</div>' +
    '<p class="df-battle-note">내 타워가 웨이브를 막아 내는 중… 빈 칸을 눌러 지금도 설치·강화할 수 있어요!</p>' +
    '</div>';
  df.battleCanvas = root.querySelector('#df-stu-canvas');
  df.battleHolder = df.battleHolder || {};
  if (df.battleCanvas) df.battleCanvas.addEventListener('click', defenseBattleCanvasClick);
  defensePatchBombBtn(room, df);
  bindBrokenImages(root);
  defensePatchWaveBar(root, ph);
}
/* 전투 화면 캔버스 탭 → 빈 칸이면 설치 · 내 타워면 선택(강화) */
function defenseBattleCanvasClick(ev) {
  const df = S.defense; const room = S.room;
  if (!df || !room || !isDefenseActive() || df.view !== 'battle') return;
  const cv = df.battleCanvas || ev.currentTarget;
  if (!cv) return;
  const rect = cv.getBoundingClientRect();
  const L = dfCanvasLayout(cv);
  const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
  const c = Math.floor((x - L.ox) / L.cell), r = Math.floor((y - L.oy) / L.cell);
  if (c < 0 || c >= DF_COLS || r < 0 || r >= DF_ROWS) return;
  const tile = c + r * DF_COLS;
  const mi = defenseMapIndex(room);
  if (dfIsPathTile(tile, mi)) { toast('길 위에는 설치할 수 없어요!'); return; }
  const tm = defenseTowersMap(room, mi);
  const tw = tm[tile];
  if (tw) {
    if (tw.pid === S.playerId) {
      df.mapSelectedTile = (df.mapSelectedTile === tile ? -1 : tile);
      df.panelSig = '';
      defenseBattlePatchPanel(room, df);
      audio.sfx('pop');
    } else toast('다른 친구의 타워예요!');
    return;
  }
  if (df.mapSelectedTile >= 0) df.mapSelectedTile = -1;
  defensePlaceTower(tile, df.mapSelected);
}
function defensePatchBombBtn(room, df) {
  if (df.view !== 'battle' && df.view !== 'map') return;
  const now = Date.now();
  if (df.lastBombCheck && now - df.lastBombCheck < 220) return;
  df.lastBombCheck = now;
  const btn = document.getElementById('df-bomb-btn');
  if (!btn) return;
  const ok = defenseBombAvailable(S.room || room, S.playerId);
  btn.hidden = !ok;
  btn.disabled = !ok;
}
function defenseStudentBattleDraw(df, room, ph, now) {
  if (!df.battleCanvas || !df.battleCanvas.isConnected) df.battleCanvas = document.getElementById('df-stu-canvas');
  if (!df.battleCanvas) return;
  const mi = df.sim ? df.sim.map : defenseMapIndex(room);
  const towers = df.sim ? df.sim.towers : defenseTowersOf(room, mi).map(function (t) { const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; return t; });
  // v3.10.5: 코인이 충분해 강화 가능한 내 타워 위 ⬆ 초록 화살표
  const upTiles = {};
  const myCoins = defenseMe(room, df).coins;
  towers.forEach(function (t) {
    if (t.pid === S.playerId && t.lvl < 3 && myCoins >= dfTowerUpgradeCost(t.type, t.lvl)) upTiles[t.tile] = true;
  });
  dfRenderScene(df.battleCanvas, df.battleHolder || (df.battleHolder = {}), { now: now, towers: towers, sim: df.sim, map: mi, upTiles: upTiles });
  const root = $('#student-root');
  if (root) {
    const tl = root.querySelector('[data-df-battle-timer]'); if (tl) tl.textContent = String(Math.max(0, Math.ceil(ph.remainMs / 1000)));
    const sc = (df.sim && df.sim.scores[S.playerId]) || { damage: 0, kills: 0, score: 0 };
    const pre = df.preWave || { damage: 0, kills: 0, score: 0 };
    const setT = function (sel, v) { root.querySelectorAll(sel).forEach(function (el) { if (el.textContent !== v) el.textContent = v; }); };
    setT('[data-df-my-damage]', fmtNum(pre.damage + sc.damage));
    setT('[data-df-my-kills]', String(pre.kills + sc.kills));
    setT('[data-df-my-score]', fmtNum(Math.max(df.me ? df.me.score : 0, pre.score + sc.score)));
    setT('[data-df-coins]', fmtNum(defenseMe(room, df).coins));
    defensePatchWaveBar(root, ph);
  }
  if (now - (df.lastPanelAt || 0) > 180) { df.lastPanelAt = now; defenseBattlePatchPanel(room, df); }
}
function defenseStudentBattleFrame() {
  const df = S.defense;
  if (!df) return;
  df.battleRaf = null;
  if (!isDefenseActive() || df.view !== 'battle') return;
  const room = S.room; const now = Date.now();
  const ph = defensePhaseAt(room, now);
  if (ph.type !== 'wave' || ph.wave !== df.waveShown || ph.ended) {
    defenseStudentFinishWave(room, ph, df);
    if (isDefenseActive()) {
      if (ph.ended) defenseStudentEnded(S.room, df);
      else if (ph.type === 'prep') defenseStudentNextQuestion(S.room, df);
    }
    return;
  }
  defenseStudentSyncSim(room, ph, df);
  const sim = df.sim;
  if (sim) {
    const elapsed = clamp((now - ph.startAt) / 1000, 0, ph.dur);
    if (sim.time + DF_STEP <= elapsed + 1e-6) defenseSimAdvance(sim, elapsed);
    defenseConsumeEvents(sim, 'student', df);
    defenseStudentBattleDraw(df, room, ph, now);
    if (sim.castleDown && df.castleDownShown !== sim.waveIdx) { df.castleDownShown = sim.waveIdx; dfShake(document.getElementById('df-battle-wrap'), 500); }
  }
  df.battleRaf = requestAnimationFrame(defenseStudentBattleFrame);
}
/* 웨이브 종료 — 이번 웨이브 내 점수를 내 누적 점수에 반영(최댓값 병합 → 중복 가산 없음) + MVP 한 줄 */
function defenseStudentWaveResult(sim, ddaNext) {
  const df = S.defense;
  if (!df || !sim) return;
  const sc = sim.scores[S.playerId] || { damage: 0, kills: 0, bonus: 0, score: 0 };
  const pre = df.preWave || defenseEmptyPlayerState(0);
  const cur = defenseMe(S.room, df);
  const next = {
    damage: Math.max(cur.damage, pre.damage + sc.damage),
    kills: Math.max(cur.kills, pre.kills + sc.kills),
    bonus: Math.max(cur.bonus, pre.bonus + sc.bonus),
    score: Math.max(cur.score, pre.score + sc.score),
  };
  if (df.me) Object.assign(df.me, next);
  defenseWriteMe(next);
  let mvp = null;
  Object.keys(sim.scores || {}).forEach(function (pid) {
    const s = sim.scores[pid];
    if (!s || s.score <= 0) return;
    if (!mvp || s.score > mvp.score) mvp = { pid: pid, score: s.score };
  });
  if (mvp) {
    const p = (S.room && S.room.players && S.room.players[mvp.pid]) || {};
    mvp.name = p.name || '친구';
  }
  df.waveSummary = { wave: sim.waveIdx, damage: sc.damage, kills: sc.kills, score: sc.score, mvp: mvp, fresh: true, dda: (ddaNext && ddaNext.text) || '' };
  df.preWave = null;
}
function defenseStudentFinishWave(room, ph, df) {
  if (df.battleRaf) { try { cancelAnimationFrame(df.battleRaf); } catch (e) {} df.battleRaf = null; }
  if (df.sim) defenseFinalizeWave(room, df, 'student');
  df.sim = null; df.simBombs = {}; df.preWave = null;
  df.view = 'quiz'; df.phase = 'between'; df.waveShown = -1; df.q = null; df.battleCanvas = null;
  defenseSetWide(false);
}

/* ── 학생: 타워 지도 (실시간 배치 · 강화) ── */
function defenseMapSig(room, df) {
  const me = defenseMe(room, df);
  const tm = defenseTowersMap(room);
  const parts = Object.keys(tm).sort(function (a, b) { return a - b; }).map(function (k) { return k + ':' + tm[k].type + ':' + tm[k].lvl + ':' + (tm[k].pid === S.playerId ? 'me' : 'x'); });
  return parts.join(',') + '|c' + me.coins + '|s' + df.mapSelected + '|t' + df.mapSelectedTile + '|u' + me.score + '|p' + me.damage + ':' + me.kills + '|n' + Object.keys(room.players || {}).length;
}
function defenseRenderMap(room, df) {
  const root = $('#student-root');
  if (!root) return;
  defenseSetWide(true);
  defenseSprites();
  const me = defenseMe(room, df);
  const mi = defenseMapIndex(room);
  const mapDef = DF_MAPS[mi];
  const tmap = defenseTowersMap(room, mi);
  const mine = [];
  Object.keys(tmap).forEach(function (k) { if (tmap[k].pid === S.playerId) mine.push(tmap[k]); });
  const maxT = defenseMaxTowers(room);
  const slotsLeft = maxT - mine.length;
  const sel = DF_TOWERS[df.mapSelected] || DF_TOWERS.heart;
  const canPlace = slotsLeft > 0 && me.coins >= sel.cost[0];
  let cells = '';
  for (let r = 0; r < DF_ROWS; r++) {
    for (let c = 0; c < DF_COLS; c++) {
      const tile = c + r * DF_COLS;
      const tw = tmap[tile];
      let cls = 'df-tile';
      let inner = '';
      if (mapDef.set[tile]) {
        cls += ' path';
      } else if (tw) {
        const tdef = DF_TOWERS[tw.type];
        const isMine = tw.pid === S.playerId;
        cls += ' tower ' + (isMine ? 'mine' : 'other') + ' t-' + tw.type;
        if (isMine) {
          const upCost = dfTowerUpgradeCost(tw.type, tw.lvl);
          if (tw.lvl < 3 && me.coins >= upCost) cls += ' can-up';
        } else cls += ' locked';
        if (df.mapSelectedTile === tile) cls += ' sel';
        inner = '<img class="df-tile-img" src="' + DF_ASSET_BASE + DF_SPRITE_FILES[tdef.sprite] + '" alt="">' +
          '<span class="df-tile-lv">Lv' + tw.lvl + '</span>';
      } else {
        cls += ' empty' + (canPlace ? ' can-place' : '');
      }
      cells += '<button type="button" class="' + cls + '" data-tile="' + tile + '" aria-label="' + (r + 1) + '행 ' + (c + 1) + '열">' + inner + '</button>';
    }
  }
  const ph = defensePhaseAt(room, Date.now());
  root.innerHTML = '<div class="student-stage df-student df-stu-map" id="df-student" data-df-view="map">' +
    defenseTopBarHTML(room, df, true) +
    defenseWaveBarHTML() +
    '<div class="df-play-split">' +
      '<div class="df-map-left">' +
        '<div class="df-map-head">' +
          '<span class="df-s-chip">' + mapDef.emoji + ' ' + esc(mapDef.name) + '</span>' +
          '<span class="df-s-chip soft">내 타워 <b data-df-my-towers>' + mine.length + '</b>/' + maxT + '</span>' +
          '<button type="button" class="df-back-quiz" id="btn-df-back-quiz" data-df-back-quiz>📝 문제로 →</button>' +
        '</div>' +
        '<div class="df-grid" id="df-grid" role="group" aria-label="타워 설치 지도">' + cells + '</div>' +
        '<div class="df-map-help" id="df-map-help">' + (slotsLeft <= 0 ? '타워를 모두 설치했어요! 내 타워를 눌러 <b>강화</b>하세요.' : (me.coins >= sel.cost[0] ? ('빈 칸을 누르면 <b>' + esc(sel.emoji + ' ' + sel.name) + '</b> 설치! 빈 칸 97칸 어디든 OK') : '코인을 모으면 타워를 살 수 있어요! (정답 +100🪙)')) + '</div>' +
      '</div>' +
      defenseShopPanelHTML(room, df) +
    '</div>' +
    '<div class="df-count3" data-df-count3 hidden aria-hidden="true"></div>' +
    '</div>';
  bindBrokenImages(root);
  df.mapSig = defenseMapSig(room, df);
  defensePatchWaveBar(root, ph);
  defensePatchCount3(root, ph);
  defensePatchBombBtn(room, df);
}
function defenseOpenMap(room, df) {
  if (!df || !isDefenseActive()) return;
  const ph = defensePhaseAt(room, Date.now());
  if (ph.type !== 'prep' || ph.ended) { toast('웨이브 중에는 전투 화면의 빈 칸을 눌러 바로 설치해요!'); return; }
  if (df.view === 'map') return;
  if (df.phase === 'question' && df.view === 'quiz' && df.q) {
    df.pausedRemainMs = Math.max(0, df.qEndsAt - Date.now());
    if (df.timerId) { clearInterval(df.timerId); df.timerId = null; }
  } else {
    df.pausedRemainMs = null;
    if (df.pendingTimer) { clearTimeout(df.pendingTimer); df.pendingTimer = null; }
    df.phase = 'between';
  }
  df.view = 'map'; df.promptOpen = false; df.mapSelectedTile = -1; df.mapSig = '';
  const me = defenseMe(room, df);
  if (!DF_TOWERS[df.mapSelected] || me.coins < DF_TOWERS[df.mapSelected].cost[0]) {
    const afford = DF_TOWER_ORDER.find(function (id) { return me.coins >= DF_TOWERS[id].cost[0]; });
    df.mapSelected = afford || df.mapSelected || 'heart';
  }
  defenseRenderMap(room, df);
  audio.sfx('pop');
}
function defenseReturnToQuiz(room, df) {
  if (!df || !isDefenseActive()) return;
  const now = Date.now();
  const ph = defensePhaseAt(room, now);
  if (ph.type === 'wave') { defenseStudentWave(room, ph, df, now); return; }
  df.view = 'quiz'; df.mapSelectedTile = -1;
  defenseSetWide(false);
  if (df.phase === 'question' && df.q) {
    const remain = df.pausedRemainMs;
    df.pausedRemainMs = null;
    if (remain != null) {
      if (remain <= 0) { df.qEndsAt = Date.now(); defenseRenderQuestion(room, df); defenseTimeout(); return; }
      df.qEndsAt = Date.now() + remain;
    }
    defenseRenderQuestion(room, df);
    if (df.timerId) clearInterval(df.timerId);
    df.timerId = setInterval(defenseStudentTick, 100);
    return;
  }
  defenseStudentNextQuestion(room, df);
}
/* v3.10.4: 웨이브 중에도 설치·강화 OK · 선착순 transaction 잠금(실패 시 코인 미차감) */
async function defensePlaceTower(tile, type) {
  const df = S.defense;
  const room = S.room;
  if (!df || !room || !isDefenseActive()) return;
  if (df.placing) return;
  const def = DF_TOWERS[type];
  if (!def) return;
  const mi = defenseMapIndex(room);
  if (!dfIsBuildable(tile, mi)) { toast('길 위에는 설치할 수 없어요!'); return; }
  const maxT = defenseMaxTowers(room);
  const mine = defensePlayerTowers(room, S.playerId, mi);
  if (mine.length >= maxT) { toast('인원수 기준 1인 최대 ' + maxT + '개까지 설치할 수 있어요!'); return; }
  const me = defenseMe(room, df);
  if (me.coins < def.cost[0]) { toast('코인이 부족해요! (필요 🪙' + def.cost[0] + ')'); return; }
  if (defenseTowersMap(room, mi)[tile]) { toast('이미 타워가 있는 칸이에요!'); return; }
  df.placing = true;
  try {
    const now = Date.now();
    const res = await adapter.transaction(S.pin, 'defenseTowers/' + tile, function (cur) {
      if (cur) return undefined; // 이미 다른 친구가 설치 → 선착순 잠금 실패
      return { pid: S.playerId, type: type, lvl: 1, at: now };
    });
    if (!res || !res.committed) {
      audio.sfx('wrong');
      toast('친구가 먼저 설치했어요! 다른 칸을 골라 주세요!');
      df.mapSig = ''; df.panelSig = '';
      if (S.room && isDefenseActive()) {
        if (df.view === 'map') defenseRenderMap(S.room, df);
        else if (df.view === 'battle') defenseBattlePatchPanel(S.room, df);
      }
      return;
    }
    const left = Math.max(0, me.coins - def.cost[0]);
    me.coins = left;
    defenseWriteMe({ coins: left });
    audio.sfx('pop');
    toast(def.emoji + ' ' + def.name + ' 설치 완료! (-🪙' + def.cost[0] + ')');
    df.mapSig = ''; df.panelSig = '';
    if (S.room && isDefenseActive()) {
      if (df.view === 'map') defenseRenderMap(S.room, df);
      else if (df.view === 'battle') defenseBattlePatchPanel(S.room, df);
    }
  } catch (e) {
    console.warn('타워 설치 실패', e);
    if (isPermissionDeniedError(e)) toast('⚠️ 실시간 저장이 막혀 있어요 (Firebase 규칙에 defenseTowers 추가 필요)');
    else toast('설치하지 못했어요. 다시 시도해 주세요.');
  } finally {
    df.placing = false;
  }
}
async function defenseUpgradeTower(tile) {
  const df = S.defense;
  const room = S.room;
  if (!df || !room || !isDefenseActive() || df.placing) return;
  const mi = defenseMapIndex(room);
  const tw = defenseTowersMap(room, mi)[tile];
  if (!tw || tw.pid !== S.playerId) { toast('내 타워만 강화할 수 있어요!'); return; }
  if (tw.lvl >= 3) { toast('이미 최고 레벨(Lv.3)이에요!'); return; }
  const cost = dfTowerUpgradeCost(tw.type, tw.lvl);
  const me = defenseMe(room, df);
  if (me.coins < cost) { toast('코인이 부족해요! (강화 🪙' + cost + ' 필요)'); return; }
  df.placing = true;
  try {
    const now = Date.now();
    const wantLvl = tw.lvl + 1;
    const res = await adapter.transaction(S.pin, 'defenseTowers/' + tile, function (cur) {
      if (!cur || String(cur.pid) !== S.playerId) return undefined;
      if ((Math.round(Number(cur.lvl) || 1)) + 1 !== wantLvl) return undefined;
      return { pid: cur.pid, type: cur.type, lvl: wantLvl, at: now };
    });
    if (!res || !res.committed) { df.mapSig = ''; df.panelSig = ''; toast('강화하지 못했어요. 다시 눌러 주세요.'); return; }
    const left = Math.max(0, me.coins - cost);
    me.coins = left;
    defenseWriteMe({ coins: left });
    audio.sfx('chime');
    toast('⬆ Lv.' + wantLvl + ' 강화 완료! (-🪙' + cost + ')');
    df.mapSig = ''; df.panelSig = '';
    if (S.room && isDefenseActive()) {
      if (df.view === 'map') defenseRenderMap(S.room, df);
      else if (df.view === 'battle') defenseBattlePatchPanel(S.room, df);
    }
  } catch (e) {
    console.warn('타워 강화 실패', e);
    toast('강화하지 못했어요. 다시 시도해 주세요.');
  } finally {
    df.placing = false;
  }
}
async function defenseThrowBomb() {
  const df = S.defense;
  const room = S.room;
  if (!df || !room || !isDefenseActive() || df.bombBusy) return;
  if (!defenseBombAvailable(room, S.playerId)) { toast('아직 전체 번개 폭탄을 쓸 수 없어요!'); return; }
  df.bombBusy = true;
  try {
    const now = Date.now();
    const ph = defensePhaseAt(room, now);
    const me = defenseMe(room, df);
    const left = Math.max(0, me.coins - DF_BOMB_COST);
    me.coins = left; me.bombUsed = (me.bombUsed || 0) + 1;
    defenseWriteMe({ coins: left, bombUsed: me.bombUsed });
    await adapter.set(S.pin, 'defenseBombs/' + ('b_' + uid()), { pid: S.playerId, wave: ph.wave, ts: now });
    audio.sfx('alarm');
    toast('💥 전체 번개 폭탄 투척! (-🪙' + DF_BOMB_COST + ')');
    df.panelSig = '';
    defensePatchHud(room, df);
    defensePatchBombBtn(room, df);
  } catch (e) {
    console.warn('폭탄 실패', e);
    toast('폭탄을 던지지 못했어요.');
  } finally {
    df.bombBusy = false;
  }
}
function defenseStudentEnded(room, df) {
  if (!df || df.phase === 'ended') return;
  if (df.timerId) { clearInterval(df.timerId); df.timerId = null; }
  if (df.pendingTimer) { clearTimeout(df.pendingTimer); df.pendingTimer = null; }
  if (df.battleRaf) { try { cancelAnimationFrame(df.battleRaf); } catch (e) {} df.battleRaf = null; }
  defenseSetWide(false);
  df.phase = 'ended'; df.view = 'ended'; df.sim = null;
  const root = $('#student-root');
  if (!root) return;
  const me = defenseMe(room, df);
  const rows = defenseRankRows(room);
  const idx = rows.findIndex(function (r) { return r.pid === S.playerId; });
  const castleDown = !!(room.meta && room.meta.endReason === 'castle');
  root.innerHTML = '<div class="student-stage df-student df-stu-ended" id="df-student" data-df-view="ended">' +
    '<div class="ac-ended-card df-ended-card"><div class="ac-ended-emoji" aria-hidden="true">' + (castleDown ? '🏰💥' : '⏰') + '</div><h2>' + (castleDown ? '성이 무너졌어요!' : '시간 종료!') + '</h2>' +
    '<p class="ac-ended-sub">선생님이 결과를 열면 순위가 나타나요. 잠깐만 기다려 주세요!</p>' +
    '<div class="ac-ended-totals"><span>💥 피해 <b>' + fmtNum(me.damage) + '</b></span><span>🏅 처치 <b>' + fmtNum(me.kills) + '</b></span><span>⭐ 점수 <b>' + fmtNum(me.score) + '</b></span></div>' +
    (idx >= 0 ? '<div class="ac-ended-rank">현재 <b>' + (idx + 1) + '위</b> / ' + rows.length + '명</div>' : '') +
    '<div class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></div></div></div>';
}

/* ── 학생 최종 결과 (시상식) ── */
function renderDefenseStudentFinal(room) {
  defenseSetWide(false);
  const root = $('#student-root');
  if (!root) return;
  const rows = defenseFinalRows(room);
  const myIdx = rows.findIndex(function (r) { return r.pid === S.playerId; });
  const my = myIdx >= 0 ? rows[myIdx] : { score: 0, damage: 0, kills: 0, correct: 0, coins: 0 };
  const medals = ['🥇', '🥈', '🥉'];
  const emoji = myIdx === 0 ? '🥇' : (myIdx === 1 ? '🥈' : (myIdx === 2 ? '🥉' : '🏅'));
  const top3 = rows.slice(0, 3).map(function (r, i) {
    return '<li class="' + (i === 0 ? 'first' : '') + '"><span aria-hidden="true">' + medals[i] + '</span><span class="t3-name">' + esc(r.name) + '</span><span class="t3-score">' + fmtNum(r.score) + '점</span></li>';
  }).join('');
  root.innerHTML = '<div class="student-stage df-stu-final" id="df-stu-final">' +
    '<div class="final-hero"><div class="final-emoji" aria-hidden="true">' + emoji + '</div>' +
    '<div class="final-title">수고했어요, ' + esc(S.name) + '님!</div>' +
    '<div class="final-rank">' + (myIdx >= 0 ? (myIdx + 1) + '위' : '순위 없음') + ' <span>/ ' + rows.length + '명</span></div>' +
    '<div class="final-score">' + fmtNum(my.score) + '점 · 피해 ' + fmtNum(my.damage) + ' · 처치 ' + my.kills + '</div></div>' +
    '<div class="card stu-acorn-result df-stu-result"><div class="card-label">🏰 별빛 판타지 디펜스 결과</div>' +
    '<ol class="stu-race-top ac-final-top">' + (top3 || '<li>참가자가 없어요</li>') + '</ol>' +
    '<div class="stu-team-line">💥 피해 <b>' + fmtNum(my.damage) + '</b> · 🏅 처치 <b>' + fmtNum(my.kills) + '</b> · ⭐ 점수 <b>' + fmtNum(my.score) + '</b> · 정답 <b>' + fmtNum(my.correct) + '</b>개</div></div>' +
    '<div class="final-done-note" role="status">수업이 끝났어요! 화면을 닫거나 선생님의 안내를 기다려 주세요</div></div>';
  bindBrokenImages(root);
  const key = defenseStartKey(room);
  if (S.dfFinalKey !== key) {
    S.dfFinalKey = key;
    audio.sfx('podium');
    if (myIdx >= 0 && myIdx < 3) launchConfetti();
  }
}

/* ── 교사 방 상태가 바뀔 때 학생 화면 분기 ── */
function handleStudentDefense(room) {
  const meta = (room && room.meta) || {};
  const st = meta.state;
  if (st === 'lobby') {
    if (S.defense) defenseTeardown();
    if (S.viewKey !== 'df-lobby') { S.viewKey = 'df-lobby'; renderStudentView(room, 'lobby', 0); }
    else {
      const el = $('#student-root').querySelector('[data-stu-players]');
      if (el) el.textContent = String(Object.keys(room.players || {}).length);
    }
    return;
  }
  if (st === 'podium') {
    if (S.defense) defenseTeardown();
    const key = 'df-podium:' + defenseStartKey(room);
    if (S.viewKey !== key) { S.viewKey = key; renderDefenseStudentFinal(room); }
    return;
  }
  if (st !== 'question') return;
  let df = S.defense;
  const key = defenseStartKey(room);
  if (!df || df.startKey !== key) {
    if (df) defenseTeardown();
    df = S.defense = defenseInitStudentState(room, key);
    S.viewKey = 'df-game';
  }
  defenseSyncMe(room, df);
  const now = Date.now();
  if (df.phase === 'ended') return;
  const ph = defensePhaseAt(room, now);
  if (ph.ended) { defenseStudentEnded(room, df); return; }
  if (ph.type === 'wave') { defenseStudentWave(room, ph, df, now); return; }
  // 준비 구간
  if (df.sim || df.view === 'battle') defenseStudentFinishWave(room, ph, df);
  if (df.view === 'map') {
    const sig = defenseMapSig(room, df);
    if (sig !== df.mapSig) defenseRenderMap(room, df);
    else {
      const root = $('#student-root');
      if (root) { const t = root.querySelector('[data-df-timer]'); if (t) t.textContent = dfFmtClock(ph.leftMs); defensePatchWaveBar(root, ph); defensePatchCount3(root, ph); }
    }
    return;
  }
  if (df.phase === 'idle' || df.phase === 'between') { defenseStudentNextQuestion(room, df); return; }
  defensePatchHud(room, df);
  if (df.view === 'quiz' && df.phase === 'question' && df.q && now >= df.qEndsAt) defenseTimeout();
}

/* ── 클릭 위임 (학생 지도 · 프롬프트 · 폭탄) ── */
document.addEventListener('click', function (e) {
  const df = S.defense;
  if (!df || !S.room) return;
  const t = e.target;
  if (!(t && t.closest)) return;
  if (t.closest('[data-df-open-map]')) { defenseOpenMap(S.room, df); return; }
  if (t.closest('[data-df-back-quiz]')) { defenseReturnToQuiz(S.room, df); return; }
  const pr = t.closest('[data-df-prompt]');
  if (pr) {
    if (pr.dataset.dfPrompt === 'install') defenseOpenMap(S.room, df);
    else { df.promptOpen = false; defensePatchPrompt(df); }
    return;
  }
  const pick = t.closest('[data-df-pick]');
  if (pick) {
    if (df.view !== 'map' && df.view !== 'battle') return;
    const wasSel = df.mapSelected;
    df.mapSelected = pick.dataset.dfPick; df.mapSelectedTile = -1;
    if (df.view === 'map') defenseRenderMap(S.room, df);
    else { df.panelSig = ''; defenseBattlePatchPanel(S.room, df); if (wasSel !== df.mapSelected) toast('빈 칸을 누르면 ' + DF_TOWERS[df.mapSelected].emoji + ' ' + DF_TOWERS[df.mapSelected].name + ' 설치!'); }
    audio.sfx('pop');
    return;
  }
  if (t.closest('[data-df-up-close]')) { df.mapSelectedTile = -1; defenseRenderMap(S.room, df); return; }
  const upb = t.closest('[data-df-upgrade]');
  if (upb) { defenseUpgradeTower(Number(upb.dataset.dfUpgrade)); return; }
  if (t.closest('#df-bomb-btn')) { defenseThrowBomb(); return; }
  const tileBtn = t.closest('#df-grid [data-tile]');
  if (tileBtn && df.view === 'map') {
    const tile = Number(tileBtn.dataset.tile);
    const mi = defenseMapIndex(S.room);
    if (!dfIsBuildable(tile, mi)) { toast('길 위에는 설치할 수 없어요!'); return; }
    const tw = defenseTowersMap(S.room, mi)[tile];
    if (tw) {
      if (tw.pid === S.playerId) { df.mapSelectedTile = (df.mapSelectedTile === tile ? -1 : tile); defenseRenderMap(S.room, df); audio.sfx('pop'); }
      else toast('다른 친구의 타워예요!');
      return;
    }
    if (df.mapSelectedTile >= 0) df.mapSelectedTile = -1;
    defensePlaceTower(tile, df.mapSelected);
    return;
  }
});

/* ═════════════════════ 검증·테스트용 공개 ═════════════════════ */
if (window.Quizkiz) {
  window.Quizkiz.DEFENSE_MODE_ID = DEFENSE_MODE_ID;
  window.Quizkiz.DF_TOWERS = DF_TOWERS;
  window.Quizkiz.DF_TOWER_ORDER = DF_TOWER_ORDER;
  window.Quizkiz.DF_MOBS = DF_MOBS;
  window.Quizkiz.DF_PATH = DF_PATH;
  window.Quizkiz.DF_PRIME = DF_PRIME;
  window.Quizkiz.DF_DURATIONS = DF_DURATIONS;
  window.Quizkiz.DF_SCHEDULE_PHASES = DF_SCHEDULE_PHASES;
  window.Quizkiz.DF_MAX_TOWERS = DF_MAX_TOWERS;
  window.Quizkiz.DF_BOMB_COST = DF_BOMB_COST;
  window.Quizkiz.DF_BOMB_DMG = DF_BOMB_DMG;
  window.Quizkiz.DF_BUILDABLE_COUNT = DF_BUILDABLE_COUNT;
  window.Quizkiz.defenseDurationOf = defenseDurationOf;
  window.Quizkiz.defenseTimeline = defenseTimeline;
  window.Quizkiz.defenseWaveCount = defenseWaveCount;
  window.Quizkiz.defensePhaseAt = defensePhaseAt;
  window.Quizkiz.defenseWaveSpec = defenseWaveSpec;
  window.Quizkiz.defenseSpawnPlan = defenseSpawnPlan;
  window.Quizkiz.defenseScaleFor = defenseScaleFor;
  window.Quizkiz.defenseDifficultyOf = defenseDifficultyOf;
  window.Quizkiz.defenseDifficultyMeta = defenseDifficultyMeta;
  window.Quizkiz.DF_DIFFICULTY = DF_DIFFICULTY;
  window.Quizkiz.defenseWaveSeed = defenseWaveSeed;
  window.Quizkiz.DF_DDA = DF_DDA;
  window.Quizkiz.defenseDdaTier = defenseDdaTier;
  window.Quizkiz.defenseDdaNext = defenseDdaNext;
  window.Quizkiz.defenseCreateSim = defenseCreateSim;
  window.Quizkiz.defenseSimStep = defenseSimStep;
  window.Quizkiz.defenseSimAdvance = defenseSimAdvance;
  window.Quizkiz.defenseSimulateWave = defenseSimulateWave;
  window.Quizkiz.dfPathPoint = dfPathPoint;
  window.Quizkiz.dfTowerPower = dfTowerPower;
  window.Quizkiz.dfTowerUpgradeCost = dfTowerUpgradeCost;
  window.Quizkiz.dfTileIndex = dfTileIndex;
  window.Quizkiz.dfTileRC = dfTileRC;
  window.Quizkiz.dfIsBuildable = dfIsBuildable;
  window.Quizkiz.defenseTowersOf = defenseTowersOf;
  window.Quizkiz.defensePlayerState = defensePlayerState;
  window.Quizkiz.defenseNormalizePlayerState = defenseNormalizePlayerState;
  window.Quizkiz.defenseRankRows = defenseRankRows;
  window.Quizkiz.defenseFinalRows = defenseFinalRows;
  window.Quizkiz.defenseBombAvailable = defenseBombAvailable;
  window.Quizkiz.defenseTimeSummary = defenseTimeSummary;
  window.Quizkiz.defenseSprites = defenseSprites;
  window.Quizkiz.DF_MAPS = DF_MAPS;
  window.Quizkiz.DF_SPRITE_FILES = DF_SPRITE_FILES;
  window.Quizkiz.DF_CASTLE_HP = DF_CASTLE_HP;
  window.Quizkiz.DF_SPR = DF_SPR;
  window.Quizkiz.defenseMapIndex = defenseMapIndex;
  window.Quizkiz.defenseMaxTowers = defenseMaxTowers;
  window.Quizkiz.defenseSimSyncTowers = defenseSimSyncTowers;
  window.Quizkiz.dfTowerDps = dfTowerDps;
  window.Quizkiz.dfTowerDpsPerCoin = dfTowerDpsPerCoin;
  window.Quizkiz.defenseWaveBarInfo = defenseWaveBarInfo;
  window.Quizkiz.dfSfx = dfSfx;
}
