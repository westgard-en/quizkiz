'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/modes/defense-mode.js  (v3.10.0)
   🍰 별빛 디저트 디펜스 — 정답 → 🪙 코인 → 타워 설치 → 웨이브 방어!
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
const DEFENSE_MODE_NAME = '별빛 디저트 디펜스';
const DF_COLS = 14;
const DF_ROWS = 9;
const DF_TILE_COUNT = DF_COLS * DF_ROWS; // 126
const DF_MAX_TOWERS = 3;                  // 학생 1인 최대 3타워
const DF_STEP = 1 / 60;                   // 결정적 고정 스텝
const DF_KILL_BONUS = 0.25;               // 막타 보너스 = 최대 체력의 25%
const DF_CORRECT_COINS = 100;             // 정답 +100 코인
const DF_STREAK_BONUS = 20;               // 3연속 이상 정답 +20
const DF_STREAK_MIN = 3;
const DF_BOMB_COST = 250;                 // 전체 반짝 폭탄
const DF_BOMB_DMG = 420;
const DF_CORRECT_MS = 1100;               // 정답 → 다음 문제까지
const DF_WRONG_MS = 1400;                 // 오답 → 정답 보여 주고 다음 문제까지
const DF_DURATIONS = [3, 5, 7, 10];
const DF_DEFAULT_MIN = 5;
/* v3.10.0: 교사 고정 난이도 3단계 — 시작 화면에서 선택(게임 중 자동 변경 없음) */
const DF_DIFFICULTIES = ['easy', 'normal', 'hard'];
const DF_DEFAULT_DIFFICULTY = 'normal';
const DF_DIFFICULTY = {
  easy: { id: 'easy', emoji: '😊', label: '쉬움', hp: 0.7, speed: 0.9, desc: '체력 ×0.7 · 속도 ×0.9' },
  normal: { id: 'normal', emoji: '⚔️', label: '보통', hp: 1.0, speed: 1.0, desc: '체력 ×1.0 · 속도 ×1.0' },
  hard: { id: 'hard', emoji: '🔥', label: '어려움', hp: 1.4, speed: 1.12, desc: '체력 ×1.4 · 속도 ×1.12' },
};
const DF_ASSET_BASE = 'assets/modes/defense/';
const DF_SPRITE_FILES = {
  heart: 'tower-heart.webp', ice: 'tower-ice.webp', popcorn: 'tower-popcorn.webp', star: 'tower-star.webp',
  slime: 'mob-slime.webp', donut: 'mob-donut.webp', cupcake: 'mob-cupcake.webp', miniboss: 'mob-cupcake.webp', boss: 'mob-boss.webp',
  coin: 'coin-star.webp',
};

/* ── 타워 4종 (가격: [Lv.1 설치, Lv.2 강화, Lv.3 강화]) ── */
const DF_TOWERS = {
  heart: {
    id: 'heart', name: '젤리 하트 슈터', short: '하트 슈터', emoji: '💗', kind: 'single', sprite: 'heart',
    cost: [100, 120, 200], dmg: [14, 22, 34], cd: [0.45, 0.40, 0.32], range: [3.2, 3.5, 3.8],
    desc: '빠른 연사 · 앞선 적 1명 집중 공격',
  },
  ice: {
    id: 'ice', name: '빙수 크리스탈', short: '빙수 크리스탈', emoji: '🍧', kind: 'ice', sprite: 'ice',
    cost: [150, 150, 240], dmg: [8, 13, 19], cd: [1.0, 0.95, 0.85], range: [2.2, 2.5, 2.8], slow: [0.35, 0.42, 0.50],
    desc: '주변 둔화 + 냉기 파동 (점수도 쏠쏠!)',
  },
  popcorn: {
    id: 'popcorn', name: '팝콘 버킷 캐논', short: '팝콘 캐논', emoji: '🍿', kind: 'splash', sprite: 'popcorn',
    cost: [200, 180, 280], dmg: [24, 36, 52], cd: [1.25, 1.15, 1.0], range: [3.0, 3.3, 3.6], splash: [1.5, 1.65, 1.8],
    desc: '광역 폭발 · 몰려올 때 최고',
  },
  star: {
    id: 'star', name: '별빛 등대', short: '별빛 등대', emoji: '⭐', kind: 'chain', sprite: 'star',
    cost: [350, 260, 380], dmg: [30, 45, 68], cd: [0.9, 0.82, 0.72], range: [3.4, 3.7, 4.0], targets: [2, 3, 4], chain: [2.2, 2.4, 2.6],
    desc: '연쇄 별빛 광선 · 2 → 3 → 4명',
  },
};
const DF_TOWER_ORDER = ['heart', 'ice', 'popcorn', 'star'];

/* ── 몬스터 (디저트 젤리 4종 + 미니보스) ── */
const DF_MOBS = {
  slime:    { name: '젤리 슬라임', hp: 60, speed: 1.05, r: 0.30, draw: 0.95, sprite: 'slime' },
  donut:    { name: '도넛 링', hp: 85, speed: 1.72, r: 0.28, draw: 0.92, sprite: 'donut' },
  cupcake:  { name: '컵케이크 탱커', hp: 230, speed: 0.60, r: 0.36, draw: 1.08, sprite: 'cupcake' },
  miniboss: { name: '미니 보스 컵케이크', hp: 1100, speed: 0.48, r: 0.50, draw: 1.5, sprite: 'miniboss', boss: true, mini: true },
  boss:     { name: '무지개 곰젤리', hp: 3400, speed: 0.40, r: 0.62, draw: 1.85, sprite: 'boss', boss: true },
};

/* ── 14×9 S자 쿠키 길 (38칸) ──
   Row 1 col 0..11 (→) · Col 11 row 2..3 (↓) · Row 4 col 2..11 (←) · Col 2 row 5..6 (↓) · Row 7 col 2..13 (→) */
const DF_PATH = (function () {
  const list = [];
  for (let c = 0; c <= 11; c++) list.push(c + 1 * DF_COLS);
  for (let r = 2; r <= 3; r++) list.push(11 + r * DF_COLS);
  for (let c = 11; c >= 2; c--) list.push(c + 4 * DF_COLS);
  for (let r = 5; r <= 6; r++) list.push(2 + r * DF_COLS);
  for (let c = 2; c <= 13; c++) list.push(c + 7 * DF_COLS);
  return list;
})();
const DF_PATH_SET = {};
DF_PATH.forEach(function (t) { DF_PATH_SET[t] = true; });
/* 명당 안쪽 코너 4칸 (r2c10 · r3c10 · r5c3 · r6c3) */
const DF_PRIME = {};
[10 + 2 * DF_COLS, 10 + 3 * DF_COLS, 3 + 5 * DF_COLS, 3 + 6 * DF_COLS].forEach(function (t) { DF_PRIME[t] = true; });
const DF_BUILDABLE_COUNT = DF_TILE_COUNT - DF_PATH.length; // 88

function dfTileIndex(c, r) { return r * DF_COLS + c; }
function dfTileRC(tile) { return { c: tile % DF_COLS, r: Math.floor(tile / DF_COLS) }; }
function dfTileCenter(tile) { const rc = dfTileRC(tile); return { x: rc.c + 0.5, y: rc.r + 0.5 }; }
function dfIsBuildable(tile) { return tile >= 0 && tile < DF_TILE_COUNT && !DF_PATH_SET[tile]; }
/* 길 위 위치(0 ~ 37, 칸 중심 단위) → 격자 좌표(칸 단위) */
function dfPathPoint(pathPos) {
  const p = clamp(Number(pathPos) || 0, 0, DF_PATH.length - 1);
  const i = Math.floor(p), f = p - i;
  const a = dfTileCenter(DF_PATH[i]);
  const b = dfTileCenter(DF_PATH[Math.min(DF_PATH.length - 1, i + 1)]);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}
function dfPathLength() { return DF_PATH.length; }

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

/* 결정적 스폰 계획 (씨앗 고정 → 교사·학생 모두 같은 순서·같은 시각) */
function defenseSpawnPlan(minutes, waveIdx, seed, waveDur) {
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
  const windowSec = Math.max(3, dur * 0.7);
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = 0.5 + ((k + 0.15 + rng() * 0.7) / Math.max(1, n)) * windowSec;
    out.push({ kind: kinds[k], spawnAt: Math.round(t * 1000) / 1000, boss: false });
  }
  spec.bosses.forEach(function (b) {
    for (let i = 0; i < b.count; i++) out.push({ kind: b.kind, spawnAt: b.delay + i * (b.gap || 8), boss: true });
  });
  out.sort(function (a, b) { return (a.spawnAt - b.spawnAt) || (a.boss ? 1 : 0) - (b.boss ? 1 : 0); });
  return out;
}

function defenseScaleFor(playerCount) {
  const n = Math.max(1, Number(playerCount) || 1);
  // v3.10.0: 최소 제한선 0.35 → 0.15 (3명이면 0.167배 — 1~5명도 1인당 정량 비례)
  return Math.max(0.15, Math.round((n / 18) * 1000) / 1000);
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

/* ═════════════════════ 결정적 웨이브 시뮬레이션 (순수 로직) ═════════════════════ */
function defenseCreateSim(opts) {
  const o = opts || {};
  const mins = defenseDurationOf(o.minutes);
  const waveIdx = Math.max(0, Math.floor(Number(o.waveIdx) || 0));
  const waveDur = Math.max(1, Number(o.waveDur) || 20);
  const seed = (Number(o.seed) >>> 0) || 1;
  const diff = defenseDifficultyMeta(o.difficulty); // v3.10.0: 난이도 체력·속도 배율(교사 고정)
  const scale = Math.max(0.05, Number(o.scale) || 1) * diff.hp;
  const towers = (Array.isArray(o.towers) ? o.towers : []).map(function (t) {
    return { tile: Number(t.tile), type: DF_TOWERS[t.type] ? t.type : 'heart', lvl: clamp(Math.round(Number(t.lvl) || 1), 1, 3), pid: String(t.pid || '') };
  }).filter(function (t) { return t.tile >= 0 && t.tile < DF_TILE_COUNT && !DF_PATH_SET[t.tile]; });
  towers.sort(function (a, b) { return a.tile - b.tile; });
  towers.forEach(function (t) {
    const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; t.cd = 0;
  });
  const plan = defenseSpawnPlan(mins, waveIdx, seed, waveDur);
  const monsters = plan.map(function (p, i) {
    const def = DF_MOBS[p.kind] || DF_MOBS.slime;
    const maxHp = Math.max(1, Math.round(def.hp * scale));
    return {
      id: i, kind: p.kind, boss: !!def.boss, mini: !!def.mini,
      maxHp: maxHp, hp: maxHp, spawnAt: p.spawnAt, state: 'wait',
      pathPos: 0, baseSpeed: def.speed * diff.speed, speed: def.speed * diff.speed, r: def.r, draw: def.draw,
      variant: i % 4, slow: 0, flash: 0, recoil: 0, x: 0, y: 0,
    };
  });
  const sim = {
    minutes: mins, waveIdx: waveIdx, waveDur: waveDur, seed: seed, scale: scale,
    difficulty: diff.id, difficultyHp: diff.hp, difficultySpeed: diff.speed,
    time: 0, stepCount: 0, towers: towers, monsters: monsters, effects: [], events: [], scores: {}, bombs: [],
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
  if (m.hp <= 0) {
    m.hp = 0; m.state = 'dead';
    sc.kills += 1;
    sc.bonus += Math.round(m.maxHp * DF_KILL_BONUS);
    sim.stats.killed += 1;
    sim.stats.killsBy[owner] = (sim.stats.killsBy[owner] || 0) + 1;
    sim.effects.push({ type: 'pop', x: m.x, y: m.y, born: t, life: 0.55, boss: m.boss, mini: m.mini });
    sim.events.push({ type: 'kill', kind: m.kind, boss: m.boss, mini: m.mini, id: m.id });
  }
  sc.score = sc.damage + sc.bonus;
  return dealt;
}

function defenseSimStep(sim) {
  const dt = DF_STEP;
  sim.time += dt; sim.stepCount += 1;
  const t = sim.time;
  // 1) 스폰
  for (let i = 0; i < sim.monsters.length; i++) {
    const m = sim.monsters[i];
    if (m.state === 'wait' && t >= m.spawnAt) {
      m.state = 'live';
      const pt = dfPathPoint(0); m.x = pt.x; m.y = pt.y;
      sim.stats.spawned += 1;
      sim.events.push({ type: 'spawn', kind: m.kind, boss: m.boss, mini: m.mini, id: m.id });
    }
  }
  const live = [];
  for (let i = 0; i < sim.monsters.length; i++) { if (sim.monsters[i].state === 'live') live.push(sim.monsters[i]); }
  // 2) 빙수 둔화 오라
  for (let i = 0; i < live.length; i++) live[i].slow = 0;
  for (let ti = 0; ti < sim.towers.length; ti++) {
    const tw = sim.towers[ti];
    if (tw.type !== 'ice') continue;
    const p = dfTowerPower(tw);
    for (let i = 0; i < live.length; i++) {
      const m = live[i]; const dx = m.x - tw.x, dy = m.y - tw.y;
      const rr = p.range + m.r;
      if (dx * dx + dy * dy <= rr * rr && p.slow > m.slow) m.slow = p.slow;
    }
  }
  // 3) 이동
  for (let i = 0; i < live.length; i++) {
    const m = live[i];
    if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
    if (m.recoil > 0) m.recoil = Math.max(0, m.recoil - dt * 5);
    m.pathPos += m.baseSpeed * (1 - m.slow) * dt;
    if (m.pathPos >= DF_PATH.length - 1) {
      m.pathPos = DF_PATH.length - 1;
      const pt = dfPathPoint(m.pathPos); m.x = pt.x; m.y = pt.y;
      m.state = 'escaped';
      sim.stats.escaped += 1;
      sim.events.push({ type: 'escape', kind: m.kind, id: m.id });
    } else {
      const pt = dfPathPoint(m.pathPos); m.x = pt.x; m.y = pt.y;
    }
  }
  // 4) 타워 발사
  for (let ti = 0; ti < sim.towers.length; ti++) {
    const tw = sim.towers[ti];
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
    if (tw.type === 'heart') {
      sim.effects.push({ type: 'beam', kind: 'heart', x1: tw.x, y1: tw.y, x2: target.x, y2: target.y, born: t, life: 0.16 });
      dfSimDamage(sim, target, p.dmg, tw.pid, t);
    } else if (tw.type === 'ice') {
      sim.effects.push({ type: 'ring', x: tw.x, y: tw.y, r: p.range, born: t, life: 0.42 });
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
      sim.effects.push({ type: 'chain', pts: pts, born: t, life: 0.24 });
    }
  }
  // 5) 전체 반짝 폭탄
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
  // 효과 정리 (렌더러가 다 쓴 뒤)
  if (sim.stepCount % 15 === 0 && sim.effects.length) {
    sim.effects = sim.effects.filter(function (e) { return (t - e.born) < (e.life || 0.5); });
  }
  let alive = 0;
  for (let i = 0; i < sim.monsters.length; i++) if (sim.monsters[i].state === 'live') alive++;
  sim.stats.alive = alive;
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
function defenseTowersOf(room) {
  const map = (room && room.defenseTowers) || {};
  const list = [];
  Object.keys(map).forEach(function (k) {
    const t = map[k];
    if (!t || typeof t !== 'object') return;
    const tile = Number(k);
    if (!(tile >= 0 && tile < DF_TILE_COUNT) || DF_PATH_SET[tile]) return;
    if (!DF_TOWERS[t.type]) return;
    list.push({ tile: tile, type: t.type, lvl: clamp(Math.round(Number(t.lvl) || 1), 1, 3), pid: String(t.pid || ''), at: Number(t.at) || 0 });
  });
  list.sort(function (a, b) { return a.tile - b.tile; });
  return list;
}
function defenseTowersMap(room) {
  const out = {};
  defenseTowersOf(room).forEach(function (t) { out[t.tile] = t; });
  return out;
}
function defensePlayerTowers(room, pid) {
  return defenseTowersOf(room).filter(function (t) { return t.pid === pid; });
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
  if (mine.length < DF_MAX_TOWERS) return false;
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
    'meta/defensePhaseIdx': -1, 'meta/defensePhaseAt': 0, 'meta/defenseWaveIdx': -1, 'meta/defenseScale': 0,
    'meta/gameStartedAt': now, 'meta/gameEndsAt': now + totalMs, 'meta/endReason': null,
    'meta/questionStartedAt': 0, 'meta/questionEndsAt': 0, 'meta/updatedAt': now,
    'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null, 'meta/miniSeed': 0, 'meta/miniMode': 0,
  };
  Object.keys(room.players || {}).forEach(function (pid) { patch['players/' + pid + '/defense'] = defenseEmptyPlayerState(now); });
  try {
    await adapter.update(T.pin, '', patch);
  } catch (e) {
    console.error(e);
    toast('별빛 디저트 디펜스를 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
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

/* ═════════════════════ 스프라이트 · 캔버스 렌더러 ═════════════════════ */
const DF_SPR = { imgs: {}, tinted: {}, started: false, loaded: 0, total: 0 };
function defenseSprites() {
  if (DF_SPR.started) return DF_SPR;
  DF_SPR.started = true;
  const keys = Object.keys(DF_SPRITE_FILES);
  DF_SPR.total = keys.length;
  keys.forEach(function (k) {
    const file = DF_SPRITE_FILES[k];
    const img = new Image();
    img.onload = function () {
      DF_SPR.imgs[k] = img; DF_SPR.loaded += 1;
      if (k === 'slime') dfBuildSlimeTints(img);
    };
    img.onerror = function () { DF_SPR.imgs[k] = null; };
    img.src = DF_ASSET_BASE + file;
    DF_SPR.imgs[k] = DF_SPR.imgs[k] || null;
  });
  return DF_SPR;
}
/* 슬라임 색 변형 4종 (민트 기본 + 딸기/포도/오렌지 느낌의 hue 회전) */
function dfBuildSlimeTints(img) {
  const hues = [0, 110, 215, 300];
  for (let i = 1; i < hues.length; i++) {
    try {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      g.filter = 'hue-rotate(' + hues[i] + 'deg) saturate(1.25)';
      g.drawImage(img, 0, 0, 128, 128);
      DF_SPR.tinted[i] = c;
    } catch (e) { DF_SPR.tinted[i] = null; }
  }
}
function dfSpriteFor(key, variant) {
  const spr = DF_SPR;
  if (key === 'slime' && variant && spr.tinted[variant]) return spr.tinted[variant];
  return spr.imgs[key] || null;
}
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

/* 정적 배경 (별밤 벨벳 배경 + 격자 + 프로스티드 쿠키 S자 길) — 크기 바뀔 때만 다시 그림 */
function dfBuildStaticCanvas(W, H, L, dpr) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = L.cell, ox = L.ox, oy = L.oy;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#160f30'); gr.addColorStop(0.52, '#261954'); gr.addColorStop(1, '#120c26');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const glow = function (x, y, r, color) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const span = Math.max(W, H);
  glow(W * 0.27, H * 0.2, span * 0.44, 'rgba(124,84,230,0.30)');
  glow(W * 0.78, H * 0.8, span * 0.42, 'rgba(226,96,182,0.17)');
  glow(W * 0.52, H * 0.5, span * 0.3, 'rgba(80,160,255,0.08)');
  const rnd = mulberry32(20261231);
  const unit = cell / 70;
  for (let i = 0; i < 120; i++) {
    const x = rnd() * W, y = rnd() * H, r = (0.5 + rnd() * 1.7) * unit;
    const a = 0.18 + rnd() * 0.72;
    g.fillStyle = rnd() < 0.16 ? ('rgba(255,226,150,' + a.toFixed(2) + ')') : ('rgba(232,226,255,' + a.toFixed(2) + ')');
    g.beginPath(); g.arc(x, y, Math.max(0.6, r), 0, 6.2832); g.fill();
  }
  for (let i = 0; i < 12; i++) {
    const x = rnd() * W, y = rnd() * H, s = (2 + rnd() * 3.4) * unit;
    g.strokeStyle = 'rgba(255,240,200,0.5)'; g.lineWidth = Math.max(0.8, s * 0.2); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke();
  }
  // 보드 패널
  dfRoundRect(g, ox - cell * 0.14, oy - cell * 0.14, cell * DF_COLS + cell * 0.28, cell * DF_ROWS + cell * 0.28, cell * 0.42);
  g.fillStyle = 'rgba(15,9,36,0.5)'; g.fill();
  g.strokeStyle = 'rgba(176,156,255,0.28)'; g.lineWidth = Math.max(1.5, cell * 0.022); g.stroke();
  // 설치 가능 칸
  for (let r = 0; r < DF_ROWS; r++) {
    for (let c = 0; c < DF_COLS; c++) {
      const tile = c + r * DF_COLS;
      if (DF_PATH_SET[tile]) continue;
      const x = ox + c * cell, y = oy + r * cell, pad = cell * 0.06, prime = !!DF_PRIME[tile];
      dfRoundRect(g, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.18);
      g.fillStyle = prime ? 'rgba(255,214,130,0.10)' : 'rgba(255,255,255,0.035)'; g.fill();
      g.strokeStyle = prime ? 'rgba(255,214,130,0.45)' : 'rgba(170,150,255,0.13)'; g.lineWidth = Math.max(1, cell * 0.018); g.stroke();
      if (prime) {
        const cx = x + cell * 0.5, cy = y + cell * 0.5, s = cell * 0.16;
        g.strokeStyle = 'rgba(255,226,150,0.65)'; g.lineWidth = Math.max(1, cell * 0.026);
        g.beginPath(); g.moveTo(cx - s, cy); g.lineTo(cx + s, cy); g.moveTo(cx, cy - s); g.lineTo(cx, cy + s); g.stroke();
      }
    }
  }
  // 쿠키 길 (S자 리본)
  const pts = DF_PATH.map(function (t) { const rc = dfTileRC(t); return { x: ox + (rc.c + 0.5) * cell, y: oy + (rc.r + 0.5) * cell }; });
  const trace = function () { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  trace(); g.strokeStyle = 'rgba(8,5,22,0.6)'; g.lineWidth = cell * 1.02; g.stroke();
  trace(); g.strokeStyle = '#8c5a30'; g.lineWidth = cell * 0.92; g.stroke();
  trace(); g.strokeStyle = '#d99f60'; g.lineWidth = cell * 0.84; g.stroke();
  trace(); g.strokeStyle = '#edbd82'; g.lineWidth = cell * 0.62; g.stroke();
  DF_PATH.forEach(function (t, i) {
    const rc = dfTileRC(t);
    const cx = ox + (rc.c + 0.5) * cell, cy = oy + (rc.r + 0.5) * cell;
    dfRoundRect(g, ox + rc.c * cell + cell * 0.09, oy + rc.r * cell + cell * 0.09, cell * 0.82, cell * 0.82, cell * 0.2);
    g.fillStyle = 'rgba(255,236,205,0.18)'; g.fill();
    g.strokeStyle = 'rgba(255,246,230,0.34)'; g.lineWidth = Math.max(1, cell * 0.03); g.stroke();
    const pr = mulberry32(1000 + t);
    const cols = ['#ff9ecb', '#8fd9ff', '#fff2a8', '#c5a8ff', '#9ff2c9', '#ffb38a'];
    for (let k = 0; k < 4; k++) {
      const sx = cx + (pr() - 0.5) * cell * 0.52, sy = cy + (pr() - 0.5) * cell * 0.52;
      g.fillStyle = cols[Math.floor(pr() * cols.length)];
      g.save(); g.translate(sx, sy); g.rotate(pr() * 3.14);
      g.fillRect(-cell * 0.06, -cell * 0.02, cell * 0.12, cell * 0.04); g.restore();
    }
    if (i % 5 === 2) { g.fillStyle = '#7a4a22'; g.beginPath(); g.arc(cx + cell * 0.1, cy - cell * 0.05, cell * 0.05, 0, 6.2832); g.fill(); }
  });
  // 진행 방향 화살표
  for (let i = 2; i < pts.length - 1; i += 4) {
    const a = pts[i], b = pts[i + 1], ang = Math.atan2(b.y - a.y, b.x - a.x);
    g.save(); g.translate(a.x, a.y); g.rotate(ang);
    g.strokeStyle = 'rgba(255,255,255,0.38)'; g.lineWidth = Math.max(1.5, cell * 0.05); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-cell * 0.08, -cell * 0.1); g.lineTo(cell * 0.04, 0); g.lineTo(-cell * 0.08, cell * 0.1); g.stroke();
    g.restore();
  }
  // 시작 문 (보랏빛) · 도착 별빛 문 (황금)
  { const p = pts[0]; const rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, cell * 0.55); rg.addColorStop(0, 'rgba(180,150,255,0.8)'); rg.addColorStop(1, 'rgba(180,150,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, cell * 0.55, 0, 6.2832); g.fill(); }
  { const p = pts[pts.length - 1]; const rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, cell * 0.75); rg.addColorStop(0, 'rgba(255,230,130,0.85)'); rg.addColorStop(0.5, 'rgba(255,190,80,0.35)'); rg.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, cell * 0.75, 0, 6.2832); g.fill(); dfDrawStar(g, p.x, p.y, cell * 0.24, cell * 0.11, '#ffe27a', 'rgba(160,100,20,0.6)'); }
  return c;
}

/* 동적 장면 (타워 · 몬스터 · 이펙트) — 교사 보드와 학생 전투 캔버스 공용 */
function dfRenderScene(canvas, holder, scene) {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(1, Math.round(canvas.clientWidth * dpr)), ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const g = canvas.getContext('2d');
  if (!g) return;
  const L = dfCanvasLayout(canvas);
  const skey = L.W + 'x' + L.H + '@' + dpr;
  if (holder.staticKey !== skey || !holder.staticCanvas) {
    holder.staticCanvas = dfBuildStaticCanvas(L.W, L.H, L, dpr);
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
  const sim = scene.sim || null;
  const simT = sim ? sim.time : 0;

  // 1) 빙수 오라 (타워 아래)
  (scene.towers || []).forEach(function (t) {
    if (t.type !== 'ice') return;
    const p = dfTowerPower(t);
    const cx = px(t.x), cy = py(t.y);
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, p.range * cell);
    rg.addColorStop(0, 'rgba(140,215,255,0.16)'); rg.addColorStop(1, 'rgba(140,215,255,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, p.range * cell, 0, 6.2832); g.fill();
    g.strokeStyle = 'rgba(150,220,255,0.22)'; g.lineWidth = Math.max(1, cell * 0.025); g.stroke();
  });

  // 2) 타워
  (scene.towers || []).forEach(function (t) {
    const cx = px(t.x), cy = py(t.y);
    const pop = t.at ? dfEaseOutBack(clamp((now - t.at) / 380, 0, 1)) : 1;
    const idle = 1 + Math.sin(now / 420 + t.tile * 0.7) * 0.028;
    const sz = cell * 1.0 * Math.max(0.2, pop) * idle;
    if (t.lvl >= 3) {
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.62);
      rg.addColorStop(0, 'rgba(255,224,130,0.38)'); rg.addColorStop(1, 'rgba(255,224,130,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, cell * 0.62, 0, 6.2832); g.fill();
    } else if (t.lvl === 2) {
      g.fillStyle = 'rgba(190,170,255,0.16)'; g.beginPath(); g.arc(cx, cy, cell * 0.5, 0, 6.2832); g.fill();
    }
    // 타일 바닥 그림자
    g.fillStyle = 'rgba(6,3,18,0.42)';
    g.beginPath(); g.ellipse(cx, cy + cell * 0.3, cell * 0.3 * pop, cell * 0.11 * pop, 0, 0, 6.2832); g.fill();
    const img = dfSpriteFor(t.type, 0);
    if (img) {
      g.drawImage(img, cx - sz / 2, cy - sz / 2 - cell * 0.05, sz, sz);
    } else {
      g.fillStyle = '#ffd6ea'; g.beginPath(); g.arc(cx, cy, sz * 0.32, 0, 6.2832); g.fill();
    }
    // 레벨 별 핍 (1~3)
    for (let k = 0; k < t.lvl; k++) {
      const sx = cx + (k - (t.lvl - 1) / 2) * cell * 0.16, sy = cy + cell * 0.36;
      dfDrawStar(g, sx, sy, cell * 0.065, cell * 0.03, '#ffe27a', 'rgba(120,70,10,0.65)');
    }
    if (scene.hoverTile === t.tile) {
      dfRoundRect(g, px(t.x - 0.5) + 2, py(t.y - 0.5) + 2, cell - 4, cell - 4, cell * 0.2);
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(1.5, cell * 0.04); g.stroke();
    }
  });

  // 3) 몬스터 + 이펙트
  if (sim) {
    for (let i = 0; i < sim.monsters.length; i++) {
      const m = sim.monsters[i];
      if (m.state !== 'live') continue;
      const cx = px(m.x), cy = py(m.y);
      const bob = Math.sin(simT * 7 + m.id * 1.3) * cell * 0.03;
      const sc = (1 + m.recoil * 0.16) * (1 - m.flash * 0.3);
      const sz = cell * m.draw * sc;
      const drawY = cy + bob - (m.boss ? cell * 0.12 : 0);
      // 그림자
      g.fillStyle = 'rgba(5,2,16,0.4)';
      g.beginPath(); g.ellipse(cx, cy + cell * 0.26, cell * 0.26 * (m.draw * 0.8), cell * 0.09 * (m.draw * 0.8), 0, 0, 6.2832); g.fill();
      const img = dfSpriteFor(m.kind === 'miniboss' ? 'miniboss' : (m.kind || 'slime'), m.variant);
      if (img) g.drawImage(img, cx - sz / 2, drawY - sz / 2, sz, sz);
      else { g.fillStyle = '#ffe0f0'; g.beginPath(); g.arc(cx, drawY, sz * 0.3, 0, 6.2832); g.fill(); }
      // 둔화 표시 (얼음 링)
      if (m.slow > 0) {
        g.strokeStyle = 'rgba(160,225,255,' + (0.45 + 0.25 * Math.sin(simT * 9 + m.id)).toFixed(2) + ')';
        g.lineWidth = Math.max(1.5, cell * 0.045);
        g.beginPath(); g.ellipse(cx, cy + cell * 0.22, sz * 0.34, sz * 0.14, 0, 0, 6.2832); g.stroke();
      }
      // 피격 플래시
      if (m.flash > 0) {
        const a = Math.min(0.55, m.flash * 3.2);
        const rg = g.createRadialGradient(cx, drawY, 0, cx, drawY, sz * 0.62);
        rg.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(2) + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(cx, drawY, sz * 0.62, 0, 6.2832); g.fill();
      }
      // 체력 바 (보스 상시 · 아픈 몬스터만)
      if (m.boss || m.hp < m.maxHp) {
        const bw = Math.max(cell * 0.56, sz * 0.62), bh = m.boss ? Math.max(5, cell * 0.075) : Math.max(3, cell * 0.045);
        const bx = cx - bw / 2, by = drawY - sz * 0.55 - bh - cell * 0.06;
        g.fillStyle = 'rgba(8,4,20,0.72)';
        dfRoundRect(g, bx - 1, by - 1, bw + 2, bh + 2, bh); g.fill();
        const ratio = clamp(m.hp / m.maxHp, 0, 1);
        g.fillStyle = ratio > 0.5 ? '#7df29a' : (ratio > 0.25 ? '#ffd166' : '#ff6b9d');
        dfRoundRect(g, bx, by, Math.max(2, bw * ratio), bh, bh * 0.5); g.fill();
      }
    }
    // 4) 이펙트
    const fx = sim.effects || [];
    for (let i = 0; i < fx.length; i++) {
      const e = fx[i];
      const k = (simT - e.born) / (e.life || 0.4);
      if (k < 0 || k > 1) continue;
      const fade = 1 - k;
      if (e.type === 'beam') {
        const x1 = px(e.x1), y1 = py(e.y1), x2 = px(e.x2), y2 = py(e.y2);
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        g.strokeStyle = 'rgba(255,122,184,' + (fade * 0.75).toFixed(2) + ')'; g.lineWidth = cell * 0.14 * fade + 1;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = 'rgba(255,235,246,' + (fade * 0.95).toFixed(2) + ')'; g.lineWidth = cell * 0.05 * fade + 0.5;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.restore();
      } else if (e.type === 'ring') {
        const cx = px(e.x), cy = py(e.y), rr = cell * e.r * (0.25 + 0.75 * k);
        g.save(); g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(150,222,255,' + (fade * 0.85).toFixed(2) + ')'; g.lineWidth = Math.max(1.5, cell * 0.07 * fade);
        g.beginPath(); g.arc(cx, cy, rr, 0, 6.2832); g.stroke();
        g.fillStyle = 'rgba(150,222,255,' + (fade * 0.12).toFixed(2) + ')'; g.fill();
        g.restore();
      } else if (e.type === 'burst') {
        const cx = px(e.x), cy = py(e.y), rr = cell * e.r * (0.35 + 0.65 * Math.min(1, k * 1.6));
        g.save(); g.globalCompositeOperation = 'lighter';
        const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        rg.addColorStop(0, 'rgba(255,236,160,' + (fade * 0.8).toFixed(2) + ')'); rg.addColorStop(1, 'rgba(255,160,60,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, rr, 0, 6.2832); g.fill();
        for (let p = 0; p < 10; p++) {
          const ang = p * 0.628 + e.born * 3.1;
          const dist = rr * (0.55 + 0.55 * k);
          g.fillStyle = p % 2 ? 'rgba(255,224,130,' + (fade * 0.95).toFixed(2) + ')' : 'rgba(255,255,240,' + (fade * 0.9).toFixed(2) + ')';
          g.beginPath(); g.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist - k * cell * 0.1, cell * 0.045, 0, 6.2832); g.fill();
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
              const jig = Math.sin(s * 12.9 + e.born * 40) * Math.min(cell * 0.16, len * 0.18);
              g.lineTo(mx - dy / len * jig, my + dx / len * jig);
              g.lineTo(bx, by);
            }
            g.stroke();
          };
          drawChain(Math.max(2, cell * 0.1 * fade + 1), 'rgba(255,206,90,' + (fade * 0.8).toFixed(2) + ')');
          drawChain(Math.max(1, cell * 0.04 * fade + 0.5), 'rgba(255,250,220,' + (fade * 0.95).toFixed(2) + ')');
          for (let s = 1; s < pts.length; s++) {
            g.fillStyle = 'rgba(255,240,170,' + (fade * 0.5).toFixed(2) + ')';
            g.beginPath(); g.arc(px(pts[s].x), py(pts[s].y), cell * 0.16 * (0.5 + k * 0.7), 0, 6.2832); g.fill();
          }
          g.restore();
        }
      } else if (e.type === 'bomb') {
        g.save(); g.globalCompositeOperation = 'lighter';
        const rg = g.createRadialGradient(ox + cell * 7, oy + cell * 4.5, 0, ox + cell * 7, oy + cell * 4.5, cell * 9);
        rg.addColorStop(0, 'rgba(255,244,200,' + (fade * 0.7).toFixed(2) + ')'); rg.addColorStop(1, 'rgba(255,180,80,0)');
        g.fillStyle = rg; g.fillRect(0, 0, L.W, L.H);
        g.strokeStyle = 'rgba(255,236,160,' + (fade * 0.9).toFixed(2) + ')'; g.lineWidth = Math.max(2, cell * 0.12 * fade);
        g.beginPath(); g.arc(ox + cell * 7, oy + cell * 4.5, cell * 7.5 * k, 0, 6.2832); g.stroke();
        g.restore();
      } else if (e.type === 'pop') {
        const cx = px(e.x), cy = py(e.y);
        const n = e.boss ? 14 : 7, dist = cell * (e.boss ? 1.1 : 0.55) * (0.3 + 0.85 * k);
        g.save();
        for (let p = 0; p < n; p++) {
          const ang = p * (6.2832 / n) + e.born * 2;
          const cols = ['#ffd166', '#ff8fc7', '#8fd9ff', '#c5a8ff', '#fff3b0'];
          g.fillStyle = cols[p % cols.length]; g.globalAlpha = fade;
          g.beginPath(); g.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist - k * cell * 0.25, cell * (e.boss ? 0.07 : 0.045), 0, 6.2832); g.fill();
        }
        g.globalAlpha = 1;
        if (e.boss) {
          g.fillStyle = 'rgba(255,240,180,' + (fade * 0.9).toFixed(2) + ')';
          g.font = '900 ' + Math.round(cell * 0.32) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('✨', cx, cy - k * cell * 0.5);
        }
        g.restore();
      }
    }
  }
}

/* ═════════════════════ 교사 화면 — 별빛 디저트 디펜스 라이브 보드 ═════════════════════ */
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
function defenseShopHTML() {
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
    '<div class="df-shop-note"><b>1인 3타워</b><small>남는 코인은 강화에!</small></div>' +
    '</div>';
}
function defenseBoardHTML(room) {
  const meta = room.meta || {};
  const mins = defenseDurationOf(meta.gameMinutes);
  const tl = defenseTimeline(mins);
  const count = Object.keys(room.players || {}).length;
  const pin = meta.pin || T.pin || '';
  const steps = tl.map(function (p) {
    const boss = p.type === 'wave' ? defenseWaveSpec(mins, p.wave).bossTag : '';
    return '<div class="df-step' + (p.type === 'wave' ? ' wave' : '') + '" data-df-step="' + p.idx + '">' +
      '<span class="df-step-dot"></span><span class="df-step-label">' + esc(p.label) + '</span>' +
      '<span class="df-step-dur">' + p.dur + '초</span>' + (boss ? '<span class="df-step-boss">' + esc(boss) + '</span>' : '') + '</div>';
  }).join('');
  return '<div class="df-board" id="df-board" data-df-min="' + mins + '">' +
    '<div class="df-topbar">' +
      '<span class="df-brand"><span aria-hidden="true">🍰</span><b>별빛 디저트 디펜스</b><span class="df-tag">' + mins + '분 · ' + tl.totalWaves + '웨이브 · v3.9.0</span></span>' +
      '<span class="df-chip phase" id="df-phase-chip" data-df-phase>1차 준비</span>' +
      '<span class="df-chip clock">⏱ <b data-df-timer>00:00</b></span>' +
      '<span class="df-chip wave">🌊 <b data-df-wave>0</b>/' + tl.totalWaves + '</span>' +
      '<span class="df-chip pin">PIN <b>' + esc(pin) + '</b></span>' +
      '<span class="df-chip count">👥 <b data-df-count>' + count + '</b>명</span>' +
      '<button type="button" class="df-chip sound" id="btn-df-sound" aria-label="배경음악 켜기/끄기">🔊</button>' +
      '<button type="button" class="df-chip end" id="btn-df-end">종료</button>' +
    '</div>' +
    '<div class="df-main">' +
      '<div class="df-canvas-wrap" id="df-canvas-wrap">' +
        '<canvas id="df-canvas" class="df-canvas" aria-label="별빛 디저트 디펜스 전장"></canvas>' +
        '<div class="df-banner" id="df-banner" hidden></div>' +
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
    defenseShopHTML() +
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
    const ok = await confirmDialog({ title: '별빛 디저트 디펜스를 끝낼까요?', message: '지금 끝내면 바로 최종 결과(시상식)로 넘어가요.', okText: '게임 끝내기', cancelText: '계속하기' });
    if (ok) finishDefenseGame('teacher');
  });
  const sndBtn = root.querySelector('#btn-df-sound');
  if (sndBtn) sndBtn.addEventListener('click', function () { toggleBgm(); syncDefenseSoundBtn(root); });
  syncDefenseSoundBtn(root);
  if (T.defense && T.defense.raf) { try { cancelAnimationFrame(T.defense.raf); } catch (e) {} }
  T.defense = {
    canvas: root.querySelector('#df-canvas'), holder: {}, raf: null, sim: null, official: {},
    bannerAt: 0, lastPopSfx: 0, phaseBusy: false, ended: false, lastRankSig: '', lastClock: '', lastCount: -1, lastWaveTxt: '',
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
  const count = Object.keys(room.players || {}).length;
  if (count !== df.lastCount) { df.lastCount = count; const ce = root.querySelector('[data-df-count]'); if (ce) ce.textContent = String(count); }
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
    defenseStepsPatch(root, ph);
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
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    if (ev.type === 'spawn' && ev.boss) {
      defenseBanner(role, ev.mini ? '🧁 미니 보스 등장!' : '🐻 무지개 곰젤리 보스 등장!', 1900);
      if (role === 'teacher') audio.sfx('alarm');
    } else if (ev.type === 'kill') {
      if (role === 'teacher') {
        if (ev.boss) { audio.sfx('chime'); defenseBanner(role, ev.mini ? '✨ 미니 보스 처치!' : '✨ 곰젤리 보스를 물리쳤어요!', 1500); }
        else { const now = Date.now(); if (now - (df.lastPopSfx || 0) > 90) { df.lastPopSfx = now; audio.sfx('pop'); } }
      }
    } else if (ev.type === 'escape' && ev.boss) {
      defenseBanner(role, '💨 보스가 별빛 문으로 지나갔어요!', 1500);
    }
  }
}
function defenseFinalizeWave(room, df, role) {
  const sim = df.sim;
  if (!sim) return;
  df.sim = null;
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
    if (Object.keys(patch).length && T.pin) {
      try { const pr = adapter.update(T.pin, '', patch); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
    df.lastRankSig = '';
  } else {
    defenseStudentWaveResult(sim);
  }
}
function defenseSyncSimRoom(room, ph, df, role, now) {
  if (ph.type === 'wave') {
    if (!df.sim || df.sim.waveIdx !== ph.wave) {
      if (df.sim) defenseFinalizeWave(room, df, role);
      const towers = defenseTowersOf(room);
      const scale = defenseScaleFor(Object.keys(room.players || {}).length);
      const bombs = [];
      defenseBombsOf(room).forEach(function (b) {
        if (b.wave !== ph.wave) return;
        bombs.push({ id: b.id, pid: b.pid, at: clamp((b.ts - ph.startAt) / 1000, 0, ph.dur) });
      });
      df.sim = defenseCreateSim({ minutes: ph.minutes, waveIdx: ph.wave, waveDur: ph.dur, seed: defenseWaveSeed(room, ph.wave), scale: scale, difficulty: (room.meta && room.meta.defenseDifficulty) || DF_DEFAULT_DIFFICULTY, towers: towers, bombs: bombs });
      if (ph.elapsedMs <= 400) defenseBanner(role, '🌊 Wave ' + (ph.wave + 1) + ' 시작!', 1500);
    } else {
      const have = {};
      (df.sim.bombs || []).forEach(function (b) { have[b.id] = true; });
      defenseBombsOf(room).forEach(function (b) {
        if (b.wave !== ph.wave || have[b.id]) return;
        const at = clamp((b.ts - ph.startAt) / 1000, 0, ph.dur);
        df.sim.bombs.push({ id: b.id, pid: b.pid, at: Math.max(df.sim.time + 0.02, at), applied: false });
        have[b.id] = true;
        defenseBanner(role, '💥 전체 반짝 폭탄!', 1300);
      });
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
  }
  const towers = defenseTowersOf(room).map(function (t) { const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; return t; });
  dfRenderScene(df.canvas, df.holder, { now: now, towers: towers, sim: df.sim });
  df.raf = requestAnimationFrame(defenseTeacherFrame);
}

/* ── 교사 시상식 (별빛 디저트 디펜스 공식 순위) ── */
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
    '<div class="podium-head"><span class="stage-pill">🏆 최종 결과 · 🍰 별빛 디저트 디펜스</span><h2>시상식!</h2>' +
    '<p class="muted">' + esc(room.quiz.title || meta.quizTitle || '퀴즈') + ' · ' + defenseDurationOf(meta.gameMinutes) + '분 · ' + defenseWaveCount(meta.gameMinutes) + '웨이브 · 점수 = 피해 + 막타 보너스</p></div>' +
    '<div class="card ac-result-top df-result-top" id="df-result-top"><div class="card-head-row"><span class="card-label">🍰 디저트 디펜스 최종 순위</span><span class="pill-soft">공식 결과 · 교사 화면 확정</span></div><ol class="ac-res-list">' + (top5 || '<li class="muted">참가자가 없어요</li>') + '</ol></div>' +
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
    '<div class="rc-time-presets df-time-presets" role="group" aria-label="별빛 디저트 디펜스 제한시간 빠른 선택">' + presets + '</div>' +
    '<div class="rc-time-summary" id="df-time-summary">' + esc(defenseTimeSummary(mins)) + '</div>' +
    '<p class="helper">정답 = <b>🪙 100 코인</b>(3연속 +20) · 준비 시간에 <b>실시간으로 타워 설치</b>(1인 3개) · 웨이브가 시작되면 자동으로 전투 화면! 점수 = <b>내 타워가 입힌 피해 + 막타 보너스</b></p>' +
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
  return d.emoji + ' ' + d.label + ' — 몬스터 ' + d.desc + ' · 인원수 비례 스케일(최소 0.15)은 그대로';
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
    '<div class="df-diff-btns" role="group" aria-label="별빛 디저트 디펜스 난이도 선택">' + btns + '</div>' +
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
  };
}
function defenseTeardown() {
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
  return '<div class="df-s-top">' +
    '<span class="df-s-pill mode">🍰 디저트 디펜스</span>' +
    '<span class="df-s-pill timer">⏱ <b data-df-timer>' + dfFmtClock(ph.leftMs) + '</b></span>' +
    '<span class="df-s-pill coin"><img class="df-coin-mini" src="' + DF_ASSET_BASE + DF_SPRITE_FILES.coin + '" alt=""><b data-df-coins>' + fmtNum(me.coins) + '</b></span>' +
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
    '<div class="df-s-phase"><span class="df-s-chip" data-df-phase-label>' + esc(ph.type === 'prep' ? ((ph.wave + 1) + '차 준비 · 문제 풀고 설치!') : (ph.label + ' 전투!')) + '</span>' +
      '<span class="df-s-chip soft">🌊 Wave <b data-df-wave>' + Math.min(ph.totalWaves, ph.wave + 1) + '</b>/' + ph.totalWaves + '</span></div>' +
    (ws ? '<div class="df-wave-note" data-df-wave-note>🌊 Wave ' + (ws.wave + 1) + ' 결과! 내 피해 <b>' + fmtNum(ws.damage) + '</b> · 처치 <b>' + ws.kills + '</b> · 점수 <b>+' + fmtNum(ws.score) + '</b></div>' : '') +
    '<div class="df-qbar"><span class="df-qnum">문제 <b data-df-qn>' + (df.qn + 1) + '</b></span>' + typePillHTML(q) +
      '<span class="df-qstat">정답 <b data-df-correct>' + fmtNum(me.correct) + '</b> · 오답 <b data-df-wrong>' + fmtNum(me.wrong) + '</b>' + (me.streak >= 2 ? ' · 🔥 ' + me.streak + '연속' : '') + '</span></div>' +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, opt) + '</div>' +
    '<div id="stu-status"><div class="wait-banner">' + studentAnswerHint(q) + ' · 정답을 맞히면 🪙 코인!</div></div>' +
    '<div id="df-prompt-slot"></div>' +
    '<div class="df-eq-note">💥 피해 <b data-df-my-damage>' + fmtNum(me.damage) + '</b> · 🏅 처치 <b data-df-my-kills>' + me.kills + '</b> · ⭐ 점수 <b data-df-my-score>' + fmtNum(me.score) + '</b></div>' +
    '</div>';
}
function defenseRenderQuestion(room, df) {
  const root = $('#student-root');
  if (!root || !df.q) return;
  root.innerHTML = defenseQuestionHTML(room, df, df.q);
  bindBrokenImages(root);
  drawMatchLines(root);
  const limitMs = Math.max(1, (Number(df.q.timeLimit) || 30) * 1000);
  updateTimerUI(root, Math.max(0, df.qEndsAt - Date.now()), limitMs);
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
  const pl = root.querySelector('[data-df-phase-label]');
  if (pl) pl.textContent = (ph.type === 'prep' ? ((ph.wave + 1) + '차 준비 · 문제 풀고 설치!') : (ph.label + ' 전투!'));
  const wv = root.querySelector('[data-df-wave]');
  if (wv) wv.textContent = String(Math.min(ph.totalWaves, ph.wave + 1));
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
    if (me.coins >= 100 && mine.length < DF_MAX_TOWERS) df.promptOpen = true;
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

/* ── 학생: 웨이브 전투 화면 ── */
function defenseStudentSyncSim(room, ph, df) {
  if (ph.type !== 'wave') return;
  if (!df.sim || df.sim.waveIdx !== ph.wave) {
    const towers = defenseTowersOf(room);
    const scale = defenseScaleFor(Object.keys(room.players || {}).length);
    const bombs = [];
    defenseBombsOf(room).forEach(function (b) { if (b.wave === ph.wave) bombs.push({ id: b.id, pid: b.pid, at: clamp((b.ts - ph.startAt) / 1000, 0, ph.dur) }); });
    df.sim = defenseCreateSim({ minutes: ph.minutes, waveIdx: ph.wave, waveDur: ph.dur, seed: defenseWaveSeed(room, ph.wave), scale: scale, difficulty: (room.meta && room.meta.defenseDifficulty) || DF_DEFAULT_DIFFICULTY, towers: towers, bombs: bombs });
    df.preWave = Object.assign({}, defenseMe(room, df));
    df.simBombs = {};
    bombs.forEach(function (b) { df.simBombs[b.id] = true; });
  } else {
    defenseBombsOf(room).forEach(function (b) {
      if (b.wave !== ph.wave || df.simBombs[b.id]) return;
      const at = clamp((b.ts - ph.startAt) / 1000, 0, ph.dur);
      df.sim.bombs.push({ id: b.id, pid: b.pid, at: Math.max(df.sim.time + 0.02, at), applied: false });
      df.simBombs[b.id] = true;
      defenseBanner('student', '💥 전체 반짝 폭탄!', 1300);
    });
  }
}
function defenseStudentWave(room, ph, df, now) {
  if (df.view !== 'battle' || df.waveShown !== ph.wave) {
    if (df.timerId) { clearInterval(df.timerId); df.timerId = null; }
    if (df.pendingTimer) { clearTimeout(df.pendingTimer); df.pendingTimer = null; }
    df.phase = 'between';
    df.promptOpen = false; df.pausedRemainMs = null; df.mapSelectedTile = -1;
    df.view = 'battle'; df.waveShown = ph.wave;
    df.sim = null; df.simBombs = {}; df.preWave = null;
    defenseRenderBattle(room, ph, df);
    defenseStudentSyncSim(room, ph, df);
    const elapsed = clamp((now - ph.startAt) / 1000, 0, ph.dur);
    if (elapsed > 0.4) { /* 늦게 들어온 경우 다음 프레임에서 따라잡아요 */ }
    defenseStudentBattleFrame();
  }
}
function defenseRenderBattle(room, ph, df) {
  const root = $('#student-root');
  if (!root) return;
  const me = defenseMe(room, df);
  root.innerHTML = '<div class="student-stage df-student df-stu-battle" id="df-student" data-df-view="battle" data-df-wave="' + ph.wave + '">' +
    '<div class="df-s-top">' +
      '<span class="df-s-pill mode">🍰 디저트 디펜스</span>' +
      '<span class="df-s-pill wavepill">🌊 Wave <b>' + (ph.wave + 1) + '</b>/' + ph.totalWaves + ' · ⏱ <b data-df-battle-timer>' + Math.max(0, Math.ceil(ph.remainMs / 1000)) + '</b>초</span>' +
      '<span class="df-s-pill coin"><img class="df-coin-mini" src="' + DF_ASSET_BASE + DF_SPRITE_FILES.coin + '" alt=""><b data-df-coins>' + fmtNum(me.coins) + '</b></span>' +
    '</div>' +
    '<div class="df-battle-wrap"><canvas id="df-stu-canvas" class="df-canvas df-stu-canvas" aria-label="웨이브 전투 화면"></canvas>' +
      '<div class="df-banner" id="df-stu-banner" hidden></div></div>' +
    '<div class="df-battle-stats">' +
      '<div class="df-bstat"><span>💥 내 피해</span><b data-df-my-damage>0</b></div>' +
      '<div class="df-bstat"><span>🏅 처치</span><b data-df-my-kills>0</b></div>' +
      '<div class="df-bstat"><span>⭐ 내 점수</span><b data-df-my-score>' + fmtNum(me.score) + '</b></div>' +
    '</div>' +
    '<button type="button" class="df-bomb-btn" id="df-bomb-btn" hidden>💥 전체 반짝 폭탄 · 🪙 ' + DF_BOMB_COST + '</button>' +
    '<p class="df-battle-note">내 타워가 웨이브를 막아 내는 중… 끝나면 다시 문제로 돌아가요!</p>' +
    '</div>';
  df.battleCanvas = root.querySelector('#df-stu-canvas');
  df.battleHolder = df.battleHolder || {};
  defensePatchBombBtn(room, df);
  bindBrokenImages(root);
}
function defensePatchBombBtn(room, df) {
  if (df.view !== 'battle') return;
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
  const towers = defenseTowersOf(room).map(function (t) { const c = dfTileCenter(t.tile); t.x = c.x; t.y = c.y; return t; });
  dfRenderScene(df.battleCanvas, df.battleHolder || (df.battleHolder = {}), { now: now, towers: towers, sim: df.sim });
  const root = $('#student-root');
  if (root) {
    const tl = root.querySelector('[data-df-battle-timer]'); if (tl) tl.textContent = String(Math.max(0, Math.ceil(ph.remainMs / 1000)));
    const sc = (df.sim && df.sim.scores[S.playerId]) || { damage: 0, kills: 0, score: 0 };
    const pre = df.preWave || { damage: 0, kills: 0, score: 0 };
    const setT = function (sel, v) { const el = root.querySelector(sel); if (el && el.textContent !== v) el.textContent = v; };
    setT('[data-df-my-damage]', fmtNum(pre.damage + sc.damage));
    setT('[data-df-my-kills]', String(pre.kills + sc.kills));
    setT('[data-df-my-score]', fmtNum(Math.max(df.me ? df.me.score : 0, pre.score + sc.score)));
  }
  defensePatchBombBtn(room, df);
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
  }
  df.battleRaf = requestAnimationFrame(defenseStudentBattleFrame);
}
/* 웨이브 종료 — 이번 웨이브 내 점수를 내 누적 점수에 반영(최댓값 병합 → 중복 가산 없음) */
function defenseStudentWaveResult(sim) {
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
  df.waveSummary = { wave: sim.waveIdx, damage: sc.damage, kills: sc.kills, score: sc.score, fresh: true };
  df.preWave = null;
}
function defenseStudentFinishWave(room, ph, df) {
  if (df.battleRaf) { try { cancelAnimationFrame(df.battleRaf); } catch (e) {} df.battleRaf = null; }
  if (df.sim) defenseFinalizeWave(room, df, 'student');
  df.sim = null; df.simBombs = {}; df.preWave = null;
  df.view = 'quiz'; df.phase = 'between'; df.waveShown = -1; df.q = null; df.battleCanvas = null;
}

/* ── 학생: 타워 지도 (실시간 배치 · 강화) ── */
function defenseMapSig(room, df) {
  const me = defenseMe(room, df);
  const tm = defenseTowersMap(room);
  const parts = Object.keys(tm).sort(function (a, b) { return a - b; }).map(function (k) { return k + ':' + tm[k].type + ':' + tm[k].lvl + ':' + (tm[k].pid === S.playerId ? 'me' : 'x'); });
  return parts.join(',') + '|c' + me.coins + '|s' + df.mapSelected + '|t' + df.mapSelectedTile + '|u' + me.score;
}
function defenseRenderMap(room, df) {
  const root = $('#student-root');
  if (!root) return;
  const me = defenseMe(room, df);
  const tmap = defenseTowersMap(room);
  const mine = [];
  Object.keys(tmap).forEach(function (k) { if (tmap[k].pid === S.playerId) mine.push(tmap[k]); });
  const slotsLeft = DF_MAX_TOWERS - mine.length;
  const sel = DF_TOWERS[df.mapSelected] || DF_TOWERS.heart;
  const canPlace = slotsLeft > 0 && me.coins >= sel.cost[0];
  const picks = DF_TOWER_ORDER.map(function (id) {
    const t = DF_TOWERS[id];
    const afford = me.coins >= t.cost[0];
    const on = df.mapSelected === id;
    return '<button type="button" class="df-pick' + (on ? ' on' : '') + (afford ? ' afford' : ' off') + '" data-df-pick="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<img src="' + DF_ASSET_BASE + DF_SPRITE_FILES[t.sprite] + '" alt="">' +
      '<span class="df-pick-name">' + t.emoji + ' ' + esc(t.short || t.name) + '</span>' +
      '<span class="df-pick-cost">🪙 ' + fmtNum(t.cost[0]) + '</span></button>';
  }).join('');
  let cells = '';
  for (let r = 0; r < DF_ROWS; r++) {
    for (let c = 0; c < DF_COLS; c++) {
      const tile = c + r * DF_COLS;
      const tw = tmap[tile];
      let cls = 'df-tile';
      let inner = '';
      if (DF_PATH_SET[tile]) {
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
        cls += ' empty' + (DF_PRIME[tile] ? ' prime' : '');
        if (canPlace) cls += ' can-place';
        if (DF_PRIME[tile]) inner = '<span class="df-prime-star" aria-hidden="true">✦</span>';
      }
      cells += '<button type="button" class="' + cls + '" data-tile="' + tile + '" aria-label="' + (r + 1) + '행 ' + (c + 1) + '열">' + inner + '</button>';
    }
  }
  let upSlot = '';
  if (df.mapSelectedTile >= 0 && tmap[df.mapSelectedTile] && tmap[df.mapSelectedTile].pid === S.playerId) {
    const tw = tmap[df.mapSelectedTile];
    const tdef = DF_TOWERS[tw.type];
    const cost = dfTowerUpgradeCost(tw.type, tw.lvl);
    upSlot = '<div class="df-upgrade-panel" id="df-upgrade-panel" data-df-up-tile="' + tw.tile + '">' +
      '<img src="' + DF_ASSET_BASE + DF_SPRITE_FILES[tdef.sprite] + '" alt="">' +
      '<div class="df-up-body"><b>' + tdef.emoji + ' ' + esc(tdef.name) + ' Lv.' + tw.lvl + '</b><small>' + esc(tdef.desc) + '</small></div>' +
      (tw.lvl >= 3 ? '<span class="df-up-max">✨ 최고 레벨!</span>' :
        '<button type="button" class="btn primary sm df-up-btn" id="df-upgrade-btn" data-df-upgrade="' + tw.tile + '"' + (me.coins >= cost ? '' : ' disabled') + '>⬆ Lv.' + (tw.lvl + 1) + ' 강화 · 🪙 ' + fmtNum(cost) + '</button>') +
      '<button type="button" class="btn ghost sm df-up-close" id="df-upgrade-close" data-df-up-close aria-label="강화 창 닫기">✕</button>' +
      '</div>';
  }
  const ph = defensePhaseAt(room, Date.now());
  root.innerHTML = '<div class="student-stage df-student df-stu-map" id="df-student" data-df-view="map">' +
    defenseTopBarHTML(room, df, true) +
    '<div class="df-map-head">' +
      '<span class="df-s-chip">내 타워 <b data-df-my-towers>' + mine.length + '</b>/3</span>' +
      '<span class="df-s-chip soft">💥 <b data-df-my-damage>' + fmtNum(me.damage) + '</b> · 🏅 <b data-df-my-kills>' + me.kills + '</b></span>' +
      '<span class="df-s-chip gold">⭐ <b data-df-my-score>' + fmtNum(me.score) + '</b>점</span>' +
      '<button type="button" class="df-back-quiz" id="btn-df-back-quiz" data-df-back-quiz>📝 문제로 →</button>' +
    '</div>' +
    '<div class="df-picks" role="group" aria-label="설치할 타워 고르기">' + picks + '</div>' +
    '<div class="df-grid" id="df-grid" role="group" aria-label="타워 설치 지도">' + cells + '</div>' +
    '<div class="df-map-help" id="df-map-help">' + (slotsLeft <= 0 ? '타워 3개를 모두 설치했어요! 내 타워를 눌러 <b>강화</b>하세요.' : (canPlace ? ('빈 칸을 누르면 <b>' + esc(sel.emoji + ' ' + sel.name) + '</b> 설치! ✦ 명당 코너가 좋아요') : '코인을 모으면 타워를 살 수 있어요! (정답 +100🪙)')) + '</div>' +
    '<div id="df-upgrade-slot">' + upSlot + '</div>' +
    '</div>';
  bindBrokenImages(root);
  const pl = root.querySelector('[data-df-phase-label]');
  if (pl) pl.textContent = (ph.type === 'prep' ? ((ph.wave + 1) + '차 준비 · 문제 풀고 설치!') : (ph.label + ' 전투!'));
  df.mapSig = defenseMapSig(room, df);
}
function defenseOpenMap(room, df) {
  if (!df || !isDefenseActive()) return;
  const ph = defensePhaseAt(room, Date.now());
  if (ph.type !== 'prep' || ph.ended) { toast('웨이브 중에는 설치 화면을 열 수 없어요!'); return; }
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
async function defensePlaceTower(tile, type) {
  const df = S.defense;
  const room = S.room;
  if (!df || !room || !isDefenseActive()) return;
  if (df.placing) return;
  const def = DF_TOWERS[type];
  if (!def) return;
  if (!dfIsBuildable(tile)) { toast('쿠키 길 위에는 설치할 수 없어요!'); return; }
  const ph = defensePhaseAt(room, Date.now());
  if (ph.type !== 'prep') { toast('웨이브 중에는 설치할 수 없어요!'); return; }
  const mine = defensePlayerTowers(room, S.playerId);
  if (mine.length >= DF_MAX_TOWERS) { toast('타워는 1인 최대 3개까지 설치할 수 있어요!'); return; }
  const me = defenseMe(room, df);
  if (me.coins < def.cost[0]) { toast('코인이 부족해요! (필요 🪙' + def.cost[0] + ')'); return; }
  if (defenseTowersMap(room)[tile]) { toast('이미 타워가 있는 칸이에요!'); return; }
  df.placing = true;
  try {
    const now = Date.now();
    const res = await adapter.transaction(S.pin, 'defenseTowers/' + tile, function (cur) {
      if (cur) return undefined; // 이미 다른 친구가 설치 → 충돌 취소
      return { pid: S.playerId, type: type, lvl: 1, at: now };
    });
    if (!res || !res.committed) {
      audio.sfx('wrong');
      toast('앗! 다른 친구가 먼저 설치했어요. 다른 칸을 골라 주세요!');
      df.mapSig = '';
      if (S.room && isDefenseActive() && df.view === 'map') defenseRenderMap(S.room, df);
      return;
    }
    const left = Math.max(0, me.coins - def.cost[0]);
    me.coins = left;
    defenseWriteMe({ coins: left });
    audio.sfx('pop');
    toast(def.emoji + ' ' + def.name + ' 설치 완료! (-🪙' + def.cost[0] + ')');
    df.mapSig = '';
    if (S.room && isDefenseActive() && df.view === 'map') defenseRenderMap(S.room, df);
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
  const ph = defensePhaseAt(room, Date.now());
  if (ph.type !== 'prep') { toast('웨이브 중에는 강화할 수 없어요!'); return; }
  const tw = defenseTowersMap(room)[tile];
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
    if (!res || !res.committed) { toast('강화하지 못했어요. 다시 눌러 주세요.'); return; }
    const left = Math.max(0, me.coins - cost);
    me.coins = left;
    defenseWriteMe({ coins: left });
    audio.sfx('chime');
    toast('⬆ Lv.' + wantLvl + ' 강화 완료! (-🪙' + cost + ')');
    df.mapSig = '';
    if (S.room && isDefenseActive() && df.view === 'map') defenseRenderMap(S.room, df);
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
  if (!defenseBombAvailable(room, S.playerId)) { toast('아직 전체 반짝 폭탄을 쓸 수 없어요!'); return; }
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
    toast('💥 전체 반짝 폭탄 투척! (-🪙' + DF_BOMB_COST + ')');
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
  df.phase = 'ended'; df.view = 'ended'; df.sim = null;
  const root = $('#student-root');
  if (!root) return;
  const me = defenseMe(room, df);
  const rows = defenseRankRows(room);
  const idx = rows.findIndex(function (r) { return r.pid === S.playerId; });
  root.innerHTML = '<div class="student-stage df-student df-stu-ended" id="df-student" data-df-view="ended">' +
    '<div class="ac-ended-card df-ended-card"><div class="ac-ended-emoji" aria-hidden="true">⏰</div><h2>시간 종료!</h2>' +
    '<p class="ac-ended-sub">선생님이 결과를 열면 순위가 나타나요. 잠깐만 기다려 주세요!</p>' +
    '<div class="ac-ended-totals"><span>💥 피해 <b>' + fmtNum(me.damage) + '</b></span><span>🏅 처치 <b>' + fmtNum(me.kills) + '</b></span><span>⭐ 점수 <b>' + fmtNum(me.score) + '</b></span></div>' +
    (idx >= 0 ? '<div class="ac-ended-rank">현재 <b>' + (idx + 1) + '위</b> / ' + rows.length + '명</div>' : '') +
    '<div class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></div></div></div>';
}

/* ── 학생 최종 결과 (시상식) ── */
function renderDefenseStudentFinal(room) {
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
    '<div class="card stu-acorn-result df-stu-result"><div class="card-label">🍰 별빛 디저트 디펜스 결과</div>' +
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
      if (root) { const t = root.querySelector('[data-df-timer]'); if (t) t.textContent = dfFmtClock(ph.leftMs); }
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
    if (df.view !== 'map') return;
    df.mapSelected = pick.dataset.dfPick; df.mapSelectedTile = -1;
    defenseRenderMap(S.room, df);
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
    if (!dfIsBuildable(tile)) { toast('쿠키 길 위에는 설치할 수 없어요!'); return; }
    const tw = defenseTowersMap(S.room)[tile];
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
}
