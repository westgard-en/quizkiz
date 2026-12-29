/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/spike-runner.js  (v1.9)
   ───────────────────────────────────────────────────────────────────
   · 「가시를 피해서」 4가지 모드 랜덤 미니게임 (로봇 추격 모드)
     1) 기본 가시 피하기 (지오메트리 대시 스타일) — 점프로 가시를 넘어요
     2) 비행기 모드 — 꾹 누르면 상승 · 놓으면 하강, 천장·바닥 가시 사이를 통과
     3) 웨이브 구간 — 꾹 누르면 위 · 놓으면 아래, 좁은 통로를 지그재그로 통과
     4) 화살표 피하기 — 다가오는 가시의 화살표(← → ↑ ↓)를 제때 누르기
   · 가시·점프 패턴은 매번(seed) 랜덤 생성 · 별도 튜토리얼 없이 바로 플레이
   · 결과는 기존 코인 기록 형식(c|개수|스턴|2배|at|이름) 그대로 저장 → Firebase 규칙 그대로 통과
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → spike-runner → student → editor → app
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

const SPIKE_MODES = [
  { id: 1, key: 'basic', name: '기본 가시 피하기', ico: '🌵', hint: '👆 화면을 누르면 점프! 가시를 넘어요 (꾹 누르면 연속 점프)' },
  { id: 2, key: 'plane', name: '비행기 모드', ico: '✈️', hint: '✈️ 꾹 누르면 상승 · 놓으면 하강! 천장·바닥 가시 사이를 지나요' },
  { id: 3, key: 'wave',  name: '웨이브 구간', ico: '〰️', hint: '〰️ 꾹 누르면 위로 · 놓으면 아래로! 좁은 통로를 통과하세요' },
  { id: 4, key: 'arrow', name: '화살표 피하기', ico: '🧭', hint: '🧭 다가오는 가시의 화살표를 누르세요! (← → ↑ ↓ · 화면 버튼)' }
];
const SP_MAX_COINS = 30;
const SP_HIT_EARLY = 430; // 화살표 판정: 도착 0.43초 전부터
const SP_HIT_LATE = 260;  // 도착 0.26초 후까지
const SP_ARROWS = [
  { key: 'left', glyph: '←', label: '왼쪽' },
  { key: 'right', glyph: '→', label: '오른쪽' },
  { key: 'up', glyph: '↑', label: '위' },
  { key: 'down', glyph: '↓', label: '아래' }
];

/* ── 라운드 미니게임 선택(교사 클라이언트가 miniSeed로 결정) ──
   v3.2.0: minigames/registry.js 의 「포함할 미니게임」(quizkiz.quizrun.games.v1) 중에서만 무작위 선택.
   registry.js 에 새 게임을 추가하면 여기 로테이션에도 자동으로 들어와요. */
function raceV19MiniPick(seed) {
  if (typeof qkQuizrunPick === 'function') {
    const p = qkQuizrunPick(seed);
    return { id: p.id, kind: p.kind, mode: p.mode, duration: p.duration };
  }
  const s = Math.abs(Math.floor(Number(seed) || 0));
  const game = QK_GAMES[s % QK_GAMES.length];
  return { id: game.id, kind: game.miniKind || game.kind, mode: game.mode, duration: game.quizrunMs || game.duration() };
}
function spikeMiniModeFor(meta) {
  const mm = Number(meta && meta.miniMode);
  if (mm >= 1 && mm <= 4) return SPIKE_MODES[mm - 1];
  const seed = Math.abs(Math.floor(Number(meta && meta.miniSeed) || 0));
  return SPIKE_MODES[0];
}
function spikeMiniLabel(meta) {
  const m = spikeMiniModeFor(meta);
}

/* ── 랜덤 레벨 생성 ── */
function spikeRunBasicLevel(rnd, U, startX, endX, floorY) {
  const lv = { spikes: [], coins: [], walls: [], pads: [], orbs: [] };
  const spW = U * 0.72, spH = U * 0.86, padW = U * 1.15, padH = Math.max(10, U * 0.34);
  const coin = function (cx, h) { if (lv.coins.length < SP_MAX_COINS) lv.coins.push({ x: cx, h: h, taken: false }); };
  const spike = function (sx, y) { lv.spikes.push({ x: sx, w: spW, h: spH, y: y }); };
  const wall = function (wx, w, h) { lv.walls.push({ x: wx, y: floorY - h, w: w, h: h }); };
  const pad = function (px, y) { lv.pads.push({ x: px, y: y, w: padW, h: padH, used: false, bounce: 0 }); };
  const far = function (base, r) { return U * (base + rnd() * r); };
  let x = startX + U * 1.1, guard = 0;
  for (let i = 0; i < 3; i++) coin(x + i * U * 0.82, U * 0.54);
  x += 3 * U * 0.82 + far(2.6, 0.7);
  while (x < endX - U * 2.4 && guard++ < 80) {
    const k = rnd();
    let span, step;
    if (k < 0.48) { // 가시 1~3개
      const n = k < 0.22 ? 1 : (k < 0.40 ? 2 : 3);
      for (let i = 0; i < n; i++) spike(x + i * spW);
      span = n * spW; step = (n === 1 ? 0 : span) + far(n === 1 ? 8.6 : (n === 2 ? 8.0 : 8.2), 1.4);
    } else if (k < 0.64) { // 부스터 + 벽
      pad(x, floorY); wall(x + 2.2 * U, 2.1 * U, 2.25 * U);
      span = 4.3 * U; step = far(9.3, 1.4);
    } else if (k < 0.72) { // 벽 위 부스터 → 높은 벽
      wall(x, 2.6 * U, 1.25 * U); pad(x + 2.6 * U - padW - 6, floorY - 1.25 * U); wall(x + 4.45 * U, 2.3 * U, 2.95 * U);
      span = 6.75 * U; step = far(10.15, 1.2);
    } else if (k < 0.86) { // 오브 + 가시 3개
      lv.orbs.push({ x: x + 2.05 * U, y: floorY - 2.05 * U, r: U * 0.56, used: false, pulse: 0 });
      for (let i = 0; i < 3; i++) spike(x + 0.9 * U + i * spW);
      span = 3.06 * U;
      if (rnd() < 0.5) { wall(x + 4.45 * U, 2.4 * U, 1.85 * U); span = 6.85 * U; step = far(10.45, 1.2); }
      else step = far(9.2, 1.4);
    } else { // 계단벽
      const w = U * (2.4 + rnd() * 1.2);
      wall(x, w, 1.32 * U);
      if (w > 3.1 * U && rnd() < 0.5) lv.spikes.push({ x: x + w * 0.52, w: spW, h: spH * 0.92, y: floorY - 1.32 * U });
      span = w; step = w + far(7.0, 1.4);
    }
    const arcN = 2 + Math.floor(rnd() * 2), peak = U * (2.15 + rnd() * 0.45);
    for (let i = 0; i < arcN; i++) {
      const t = i / (arcN - 1);
      coin(x - U * 0.15 + (span + U * 0.3) * t, U + peak * Math.sin(Math.PI * t));
    }
    x += step;
    if (rnd() < 0.4 && x < endX - U * 3) {
      const n = 1 + Math.floor(rnd() * 2);
      for (let i = 0; i < n; i++) coin(x + i * U * 0.82, U * 0.54);
      x += n * U * 0.82 + U * 0.4;
    }
  }
  return lv;
}
// v2.6.0: 벽 속 동전과, 높은 벽에서 떨어지는 동안 중력 때문에 닿을 수 없는 아래쪽 동전 제거
function spikePruneCoins(lv, U, floorY, speed) {
  const r = U * 0.32, gr = 2 * U * CR_JUMP_H / (CR_AIR_HALF * CR_AIR_HALF);
  lv.coins = lv.coins.filter(function (c) {
    return lv.walls.every(function (w) {
      const top = floorY - w.y, end = w.x + w.w;
      if (c.x > w.x && c.x < end && c.h < top - r) return false;
      if (top <= U * 2 || c.x <= end) return true; // 낮은 벽 낙하 동전은 유지
      const t = (c.x - end) / speed;
      return c.h + r >= Math.max(0, top - 0.5 * gr * t * t);
    });
  });
  return lv;
}

function spikeRunPlaneLevel(rnd, U, startX, endX, topY, botY) {
  const H = botY - topY;
  const lv = { floor: [], ceil: [], coins: [] };
  let x = startX + U * 0.8;
  let guard = 0;
  while (x < endX - U * 1.6 && guard++ < 80) {
    const gapH = clamp(U * (2.5 + rnd() * 0.9), U * 2.3, H * 0.72);
    const rest = Math.max(0, H - gapH);
    const ceilH = rest * (0.18 + rnd() * 0.64);
    const floorH = Math.max(U * 0.35, rest - ceilH);
    const segW = U * (1.5 + rnd() * 1.3);
    lv.ceil.push({ x: x, w: segW, h: Math.max(U * 0.35, ceilH) });
    lv.floor.push({ x: x, w: segW, h: floorH });
    const gapTop = topY + Math.max(U * 0.35, ceilH);
    const cy = gapTop + (botY - floorH - gapTop) * 0.5;
    if (lv.coins.length < SP_MAX_COINS) lv.coins.push({ x: x + segW * 0.5, y: cy, taken: false });
    x += segW + U * (2.3 + rnd() * 1.2);
  }
  return lv;
}
function spikeRunWaveLevel(rnd, U, startX, endX, topY, botY) {
  const H = botY - topY;
  const lv = { blocks: [], coins: [] };
  const segW = U * 2.0;
  let x = startX + U * 0.6;
  let center = topY + H * 0.5;
  let guard = 0;
  while (x < endX - U * 0.4 && guard++ < 120) {
    const half = U * (0.98 + rnd() * 0.32);
    const step = (rnd() - 0.5) * U * 1.5;
    center = clamp(center + step, topY + half + U * 0.42, botY - half - U * 0.42);
    const topH = Math.max(0, (center - half) - topY);
    const botH = Math.max(0, botY - (center + half));
    lv.blocks.push({ x: x, w: segW, topH: topH, botH: botH });
    if (lv.coins.length < SP_MAX_COINS) lv.coins.push({ x: x + segW * 0.5, y: center, taken: false });
    x += segW;
  }
  return lv;
}
function spikeRunArrowSchedule(rnd, duration) {
  const list = [];
  let t = 1150;
  let prev = -1;
  while (t < duration - 500) {
    let d = Math.floor(rnd() * 4);
    if (d === prev) d = (d + 1 + Math.floor(rnd() * 3)) % 4;
    prev = d;
    list.push({ dir: d, at: t, state: 'wait', pressed: -1 });
    t += 520 + Math.floor(rnd() * 320);
  }
  return list;
}

/* ── 공통 도우미 ── */
function spMetrics(cv) {
  const rect = cv.getBoundingClientRect();
  const w = Math.max(280, Math.round(rect.width || 560));
  const h = Math.max(180, Math.round(rect.height || 300));
  const unit = clamp(Math.round(h * 0.15), 24, 42);
  return { w: w, h: h, unit: unit };
}
function spOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
function spDust(g, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    g.particles.push({
      x: x + (Math.random() - 0.5) * g.U * 0.6, y: y + (Math.random() - 0.5) * g.U * 0.3,
      vx: -g.speed * 0.3 - 30 + Math.random() * 90, vy: -20 - Math.random() * 80,
      r: 2 + Math.random() * 3, color: color || 'rgba(226,232,240,0.8)', life: 0.32 + Math.random() * 0.2, maxLife: 0.5
    });
  }
}
function spFloat(g, x, y, text, color) {
  g.floaters.push({ x: x, y: y, text: text, color: color || '#f59e0b', t: 0.6, life: 0.6 });
}
function spSparkle(g, x, y, color) {
  for (let i = 0; i < 7; i++) {
    const a = (Math.PI * 2 * i) / 7 + Math.random() * 0.4;
    g.particles.push({ x: x, y: y, vx: Math.cos(a) * (70 + Math.random() * 110), vy: Math.sin(a) * (70 + Math.random() * 110) - 30, r: 3 + Math.random() * 3, color: i % 2 ? (color || '#fde047') : '#ffffff', life: 0.32 + Math.random() * 0.18, maxLife: 0.52 });
  }
}
function spShatter(g, now, reason) {
  if (g.stunned) return;
  g.stunned = true; g.stunAt = now; g.stunReason = reason || '가시에 닿았어요!';
  g.shake = 0.34; g.flash = 0.6;
  const col = g.avatarColor || { ring: '#fb7185', bg: '#ffe6e2', ringDark: '#c94459' };
  const cx = g.px + g.U * 0.5, cy = g.py + g.U * 0.5;
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 340;
    g.particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, r: 5 + Math.random() * 10, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 14, color: i % 3 === 0 ? col.bg : (i % 3 === 1 ? col.ring : '#ffffff'), life: 0.8 + Math.random() * 0.5, maxLife: 1.3, shard: true });
  }
  const el = $('#spike-runner');
  if (el) el.dataset.stunned = 'true';
  const stun = $('#spike-stun');
  if (stun) {
    stun.hidden = false;
    const b = stun.querySelector('b'); if (b) b.textContent = '쨍그랑! ' + g.stunReason;
  }
  audio.sfx('shatter');
}

/* ── 시작 ── */
function startSpikeGame(room, meta, q, qIndex, key) {
  const root = $('#student-root');
  if (!root) return;
  const mode = spikeMiniModeFor(meta);
  if (!window.__qkNoMiniBanner) miniBanner('다음 게임: 가시를 피해서! 가시를 점프로 피하세요!');
  const doubled = meta.freePersonal ? false : !!raceV18RoundReward(room, qIndex, 'coin')[S.playerId];
  // v2.3.0: 적응형 난이도 — 상위 랭킹 학생은 속도·밀도 배율(1.15~1.25, 상한 1.25)
  const diffMult = meta.freePersonal ? clamp(Number(meta.diff) || 1, 1, 1.25) : 1;
  const startAt = Number(meta.miniStartedAt) || Date.now();
  const arrowBtns = mode.key === 'arrow'
    ? '<div class="sp-arrows" id="sp-arrows" role="group" aria-label="화살표 버튼">' +
      SP_ARROWS.map(function (a) { return '<button type="button" class="sp-arrow" data-sp-arrow="' + a.key + '" aria-label="' + a.label + '">' + a.glyph + '</button>'; }).join('') +
      '</div>'
    : '';
  root.innerHTML = miniShellHTML(room, 'coin',
    '<div class="spike-runner sp-mode-' + mode.key + '" id="spike-runner" data-mode="' + mode.key + '" data-mode-id="' + mode.id + '" data-coins="0" data-stunned="false" data-doubled="' + (doubled ? 'true' : 'false') + '" data-state="ready">' +
    '<div class="sp-hud">' +
    '<span class="sp-hud-mode">' + mode.ico + ' ' + esc(mode.name) + '</span>' +
    '<span class="sp-hud-coins">🪙 <b id="sp-coin-count">0</b>' + (doubled ? ' <small class="cr-x2">×2</small>' : '') + '</span>' +
    '</div>' +
    '<div class="sp-wrap" id="sp-wrap"><div class="sp-stage" id="sp-stage">' +
    '<canvas id="sp-canvas" class="sp-canvas" aria-label="가시를 피해서 ' + esc(mode.name) + ' 게임 화면"></canvas>' +
    '<div class="sp-stun" id="spike-stun" hidden><b>쨍그랑!</b><small>남은 시간 동안 멈춤…</small></div>' +
    '</div>' + arrowBtns +
    '</div><div class="neon-colors">' + NEON_COLORS.map(function (c) { return '<button type="button" data-neon="' + c.id + '" aria-label="' + c.id + '" style="background:' + c.main + '"></button>'; }).join('') + '</div>' +
    '<p class="sp-hint">' + esc(mode.hint) + '</p>' +
    '</div>');
  const cv = $('#sp-canvas');
  if (!cv) return;
  const m0 = spMetrics(cv);
  const U = m0.unit;
  const mod = AV();
  const av = mod ? mod.normalizeAvatar(playerAvatarOf(room, S.playerId) || S.avatar) : null;
  const col = (av && mod && mod.colorOf) ? mod.colorOf(av) : { ring: '#fb7185', ringDark: '#c94459', bg: '#ffe6e2' };
  const avatarImg = new Image();
  const avatarLayers = [];
  const seedBase = String(Number(meta.miniSeed) || 0) + '|' + mode.id + '|' + (S.playerId || '') + '|' + Date.now() + '|' + Math.random(); // 매 판 새 맵
  const rnd = mulberry32(hashStr('sp19|' + seedBase));
  const durMs = Math.max(4000, ((Number(meta.miniEndsAt) || 0) - startAt) || COIN_RUNNER_MS);
  const g = {
    key: key, mode: mode, duration: durMs, startedAt: startAt, canvas: cv,
    w: m0.w, h: m0.h, dpr: 1, U: U, groundY: m0.h - Math.max(30, Math.round(m0.h * 0.13)),
    topY: Math.max(10, Math.round(m0.h * 0.06)),
    px: Math.max(42, Math.round(m0.w * 0.16)), py: 0, vy: 0, vx: 0,
    holding: false, onGround: true, jumps: 0, buffer: 0, coyote: 0, rot: 0, scaleX: 1, scaleY: 1,
    speed: 0, scrollX: 0, animT: 0, elapsed: 0, lastTs: 0, lastCoinSfx: 0,
    level: null, coins: [], collected: 0, hearts: 3, prompts: [],
    stunned: false, stunAt: 0, stunReason: '', shake: 0, flash: 0, hitFlash: 0,
    particles: [], floaters: [], avatarImg: avatarImg, avatarReady: false, avatarLayers: avatarLayers, avatarColor: col,
    doubled: doubled, done: false, raf: 0, cleanup: null, dustAcc: 0,
    arrowFlash: 0, arrowFlashKey: '', arrowFlashOk: true, diffMult: diffMult
  };
  const startX = g.px + U * 6.5;
  const estSpeed = Math.max(245, Math.min(315, U * 6.8));
  const endX = startX + estSpeed * diffMult * (durMs / 1000) + U * 6;
  if (mode.key === 'basic') {
    g.level = spikePruneCoins(spikeRunBasicLevel(rnd, U, startX, endX, g.groundY), U, g.groundY,
      Math.max(245, Math.min(315, U * 6.8)) * (g.w / 560 < 1 ? 0.82 : 1));
    g.coins = g.level.coins;
    g.py = g.groundY - U;
  } else if (mode.key === 'plane') {
    g.level = spikeRunPlaneLevel(rnd, U, startX, endX, g.topY, g.groundY);
    g.coins = g.level.coins;
    g.py = (g.topY + g.groundY) * 0.5 - U * 0.5;
  } else if (mode.key === 'wave') {
    g.level = spikeRunWaveLevel(rnd, U, startX, endX, g.topY, g.groundY);
    g.coins = g.level.coins;
    g.py = (g.topY + g.groundY) * 0.5;
  } else {
    g.level = null;
    g.prompts = spikeRunArrowSchedule(rnd, durMs);
    g.py = g.groundY - U * 1.25;
  }
  if (mod && mod.url && av) {
    // v2.4.1: 캐릭터 단독 webp 대신 3층 레이어(코스튬·악세서리 포함)를 그대로 캔버스에 그려요
    const layers = (typeof mod.layoutLayers === 'function') ? mod.layoutLayers(av) : [];
    if (layers.length && mod.v2Base) {
      layers.forEach(function (L) {
        const im = new Image();
        const lay = { img: im, left: L.left, top: L.top, width: L.width, z: L.z, clip: L.clip || '', ready: false };
        im.onload = function () {
          lay.ready = true;
          g.avatarReady = avatarLayers.every(function (x) { return x.ready; });
        };
        im.onerror = function () { g.avatarReady = false; };
        im.src = mod.v2Base + L.file;
        avatarLayers.push(lay);
      });
    } else {
      avatarImg.onload = function () { g.avatarReady = true; };
      avatarImg.onerror = function () { g.avatarReady = false; };
      avatarImg.src = mod.url(av);
    }
  }
  S.spikeGame = g;

  // 입력 — 화면 아무 곳이나 탭/꾹 누르기 + 키보드(Space/↑) · 화살표 모드는 ← → ↑ ↓ + 화면 버튼
  const stage = $('#sp-wrap') || cv;
  const onDown = function (e) {
    if (e && e.cancelable) e.preventDefault();
    const gg = S.spikeGame; if (!gg || gg.done) return;
    gg.holding = true;
    spPress(gg);
  };
  const onUp = function () { const gg = S.spikeGame; if (gg && !gg.done) gg.holding = false; };
  const onKeyDown = function (e) {
    const gg = S.spikeGame; if (!gg || gg.done) return;
    const k = e.key;
    if (gg.mode.key === 'arrow') {
      let d = -1;
      if (k === 'ArrowLeft') d = 0; else if (k === 'ArrowRight') d = 1; else if (k === 'ArrowUp') d = 2; else if (k === 'ArrowDown') d = 3;
      if (d < 0) return;
      e.preventDefault();
      if (e.repeat) return;
      spArrowPress(gg, d);
      return;
    }
    if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'KeyW') return;
    e.preventDefault();
    if (e.repeat) return;
    gg.holding = true;
    spPress(gg);
  };
  const onKeyUp = function (e) {
    const gg = S.spikeGame; if (!gg || gg.done) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') gg.holding = false;
  };
  stage.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  $$('#sp-arrows [data-sp-arrow]').forEach(function (btn) {
    const idx = SP_ARROWS.findIndex(function (a) { return a.key === btn.dataset.spArrow; });
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      const gg = S.spikeGame; if (!gg || gg.done) return;
      spArrowPress(gg, idx);
    });
  });
  g.cleanup = function () {
    try { stage.removeEventListener('pointerdown', onDown); } catch (e) {}
    try { window.removeEventListener('pointerup', onUp); } catch (e) {}
    try { window.removeEventListener('pointercancel', onUp); } catch (e) {}
    try { window.removeEventListener('keydown', onKeyDown); } catch (e) {}
    try { window.removeEventListener('keyup', onKeyUp); } catch (e) {}
  };
  g.raf = requestAnimationFrame(tickSpikeGame);
  startMiniCountdown(room, key);
}

function spFindTouchedOrb(g) {
  const U = g.U, cx = g.px + U * 0.5, cy = g.py + U * 0.5, hitPad = U * 0.62;
  for (const o of g.level.orbs) {
    if (o.used) continue;
    const dx = cx - (o.x - g.scrollX), dy = cy - o.y, lim = o.r + hitPad;
    if (dx * dx + dy * dy <= lim * lim) return o;
  }
  return null;
}
function spPress(g) {
  if (!g || g.done || g.stunned) return;
  if (g.elapsed < 0) return;
  if (g.mode.key === 'basic') {
    const orb = spFindTouchedOrb(g);
    if (orb) { // 공중 2차 점프 (탭해야 발동)
      g.vy = -(2 * g.U * CR_JUMP_H / CR_AIR_HALF) * 1.02;
      g.onGround = false; g.coyote = 0; g.buffer = 0; g.scaleX = 0.78; g.scaleY = 1.28;
      orb.used = true; orb.pulse = 1.0;
      spSparkle(g, orb.x - g.scrollX, orb.y, '#fde047');
      audio.sfx('spring');
      return;
    }
    if (g.onGround || g.coyote > 0) spJump(g);
    else g.buffer = CR_BUFFER;
    return;
  }
  if (g.mode.key === 'arrow') {
    // 화살표 모드는 화면 탭이 아니라 화살표 버튼/키로만 판정해요
    return;
  }
  // plane / wave: holding만 사용
}
function spJump(g) {
  const jumpH = g.U * CR_JUMP_H;
  const half = CR_AIR_HALF;
  g.vy = -(2 * jumpH) / half;
  g.onGround = false; g.coyote = 0; g.buffer = 0;
  g.jumps += 1;
  g.scaleX = 0.82; g.scaleY = 1.2;
  spDust(g, g.px + g.U * 0.5, g.groundY, 7, 'rgba(148,163,184,0.8)');
  audio.sfx('jump');
}
function spArrowPress(g, dir) {
  if (!g || g.done || g.stunned || g.mode.key !== 'arrow') return;
  const t = g.elapsed;
  if (t < 0) return;
  let target = null;
  for (let i = 0; i < g.prompts.length; i++) {
    const p = g.prompts[i];
    if (p.state !== 'wait') continue;
    if (t >= p.at - SP_HIT_EARLY && t <= p.at + SP_HIT_LATE) { target = p; break; }
  }
  if (!target) return;
  if (target.dir === dir) {
    target.state = 'ok'; target.pressed = dir;
    g.collected = Math.min(SP_MAX_COINS, g.collected + 1);
    spSparkle(g, g.px + g.U * 0.5, g.py, '#fde047');
    spFloat(g, g.px + g.U * 0.5, g.py - 12, '회피! +1', '#16a34a');
    audio.sfx('pop');
  } else {
    target.state = 'bad'; target.pressed = dir;
    g.hearts -= 1;
    g.arrowFlash = 0.4; g.arrowFlashKey = SP_ARROWS[dir].glyph; g.arrowFlashOk = false;
    audio.sfx('wrong');
    if (g.hearts <= 0) spShatter(g, Date.now(), '화살표를 놓쳤어요!');
  }
}

function spAnim(g, ts, el) {
  el.dataset.coins = String(g.collected);
  el.dataset.stunned = g.stunned ? 'true' : 'false';
  el.dataset.state = g.stunned ? 'stunned' : (g.elapsed < 0 ? 'ready' : 'running');
  el.dataset.hearts = String(Math.max(0, g.hearts));
  el.dataset.prompts = String(g.prompts.filter(function (p) { return p.state === 'ok'; }).length);
  const cEl = $('#sp-coin-count'); if (cEl) cEl.textContent = String(g.collected);
  const remain = Math.max(0, Math.ceil((g.duration - g.elapsed) / 1000));
  $$('[data-mini-remain]').forEach(function (x) { x.textContent = String(remain); });
}

function tickSpikeGame(ts) {
  const g = S.spikeGame;
  if (!g || g.done) return;
  const el = $('#spike-runner');
  if (!el || !g.canvas || !g.canvas.isConnected) {
    if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
    g.done = true;
    if (S.spikeGame === g) S.spikeGame = null;
    return;
  }
  const now = Date.now();
  g.elapsed = now - g.startedAt;
  if (g.elapsed >= g.duration) { finishSpikeGame(); return; }
  if (!g.lastTs) g.lastTs = ts || now;
  const dt = Math.min(0.045, Math.max(0.001, ((ts || g.lastTs) - g.lastTs) / 1000));
  g.lastTs = ts || g.lastTs;
  g.animT += dt;

  const rect = g.canvas.getBoundingClientRect();
  g.w = Math.max(280, Math.round(rect.width || g.w));
  g.h = Math.max(180, Math.round(rect.height || g.h));
  g.groundY = g.h - Math.max(30, Math.round(g.h * 0.13));
  g.topY = Math.max(10, Math.round(g.h * 0.06));
  g.px = Math.max(42, Math.round(g.w * 0.16));
  g.dpr = Math.min(2, window.devicePixelRatio || 1);
  if (g.canvas.width !== Math.round(g.w * g.dpr) || g.canvas.height !== Math.round(g.h * g.dpr)) {
    g.canvas.width = Math.round(g.w * g.dpr);
    g.canvas.height = Math.round(g.h * g.dpr);
  }

  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
  if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.2);
  if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt * 3);
  if (g.arrowFlash > 0) g.arrowFlash = Math.max(0, g.arrowFlash - dt * 2.2);

  // 파티클
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    p.life -= dt;
    if (p.life <= 0) { g.particles.splice(i, 1); continue; }
    p.vy += (p.shard ? 700 : 220) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += (p.vrot || 0) * dt;
  }
  for (let i = g.floaters.length - 1; i >= 0; i--) {
    const f = g.floaters[i];
    f.t -= dt; f.y -= 26 * dt;
    if (f.t <= 0) g.floaters.splice(i, 1);
  }

  if (g.elapsed >= 0 && !g.stunned) {
    if (g.mode.key === 'basic') spStepBasic(g, dt, now);
    else if (g.mode.key === 'plane') spStepPlane(g, dt, now);
    else if (g.mode.key === 'wave') spStepWave(g, dt, now);
    else spStepArrow(g, dt, now);
  }
  spAnim(g, ts, el);
  spDraw(g);
  g.raf = requestAnimationFrame(tickSpikeGame);
}

/* ── 1) 기본 가시 피하기 ── */
function spStepBasic(g, dt, now) {
  const U = g.U;
  g.scaleX += (1 - g.scaleX) * Math.min(1, dt * 12);
  g.scaleY += (1 - g.scaleY) * Math.min(1, dt * 12);
  if (g.buffer > 0) g.buffer = Math.max(0, g.buffer - dt);
  if (g.coyote > 0) g.coyote = Math.max(0, g.coyote - dt);
  const frac = clamp(g.elapsed / g.duration, 0, 1);
  g.speed = Math.max(245, Math.min(315, U * 6.8)) * (1 + frac * 0.10) * (g.w / 560 < 1 ? 0.82 : 1) * (Number(g.diffMult) || 1);
  g.scrollX += g.speed * dt;

  const jumpH = U * CR_JUMP_H;
  const gr = (2 * jumpH) / (CR_AIR_HALF * CR_AIR_HALF);
  const prevY = g.py;
  g.vy += gr * dt;
  g.py += g.vy * dt;
  let landed = false;
  if (g.py + U >= g.groundY) {
    if (!g.onGround && g.vy > 160) { g.scaleX = 1.16; g.scaleY = 0.86; spDust(g, g.px + U * 0.5, g.groundY, 6, 'rgba(148,163,184,0.8)'); }
    g.py = g.groundY - U; g.vy = 0; g.onGround = true; landed = true;
  }
const prevBottom = prevY + U;
for (const w of g.level.walls) {
  const wx = w.x - g.scrollX;
  if (wx > g.px + U + 12 || wx + w.w < g.px - 12) continue;
  if (!spOverlap(g.px + 2, g.py + 2, U - 4, U - 1.99, wx, w.y, w.w, w.h)) continue;
  if (prevBottom <= w.y + 18 && g.vy >= 0) {           // 윗면 착지
    if (!g.onGround && g.vy > 160) { g.scaleX = 1.16; g.scaleY = 0.86; spDust(g, g.px + U*0.5, w.y, 6, 'rgba(148,163,184,0.8)'); }
    g.py = w.y - U; g.vy = 0; g.onGround = true; landed = true;
  } else {                                              // 옆면·아래 충돌 = 실패
    spShatter(g, now, '벽에 부딪혔어요!'); return;
  }
}
  const half = CR_AIR_HALF;
for (const pad of g.level.pads) {
  if (pad.used) continue;
  const padX = pad.x - g.scrollX;
  if (!spOverlap(g.px + 2, g.py + 4, U - 4, U - 2, padX - 4, pad.y - pad.h - 6, pad.w + 8, pad.h + 10)) continue;
  g.vy = -(2 * jumpH / half) * Math.sqrt(1.5);   // 점프 높이 +50%
  g.onGround = false; g.coyote = 0; g.buffer = 0;
  g.scaleX = 0.74; g.scaleY = 1.34;
  pad.used = true; pad.bounce = 1.0;             // 1회용
  spDust(g, padX + pad.w * 0.5, pad.y - pad.h, 8, '#4ade80');
  spDust(g, padX + pad.w * 0.5, pad.y - pad.h, 8, '#bbf7d0');
  audio.sfx('spring');
  break;
}
  if (landed) {
    g.coyote = CR_COYOTE;
    if (g.holding || g.buffer > 0) spJump(g);
  } else if (g.onGround) { g.coyote = CR_COYOTE; g.onGround = false; }
  if (!g.onGround) g.rot += dt * 6.2;
  else g.rot += (Math.round(g.rot / (Math.PI * 2)) * (Math.PI * 2) - g.rot) * Math.min(1, dt * 16);

  // 가시 충돌
  const spikes = g.level.spikes;
  for (let i = 0; i < spikes.length; i++) {
    const s = spikes[i];
    const sx = s.x - g.scrollX;
    if (sx > g.px + U + 12 || sx + s.w < g.px - 12) continue;
    const by = s.y || g.groundY;
    const sBottom = by - 2;
    const sTop = by - s.h * 0.78;
    if (spOverlap(g.px + U * 0.16, g.py + U * 0.12, U * 0.68, U * 0.76, sx + s.w * 0.24, sTop, s.w * 0.52, sBottom - sTop)) {
      spShatter(g, now, '가시에 닿았어요!');
      return;
    }
  }
  spCollectCoins(g, now, g.px, g.py, U, 'h');
  g.dustAcc += dt;
  if (g.onGround && g.dustAcc > 0.09) {
    g.dustAcc = 0;
    g.particles.push({ x: g.px - 2, y: g.py + U - 2, vx: -g.speed * 0.35 - 20, vy: -10 - Math.random() * 20, r: 2 + Math.random() * 2, color: 'rgba(203,213,225,0.8)', life: 0.28, maxLife: 0.28 });
  }
  for (const p of g.level.pads) if (p.bounce > 0) p.bounce = Math.max(0, p.bounce - dt * 4.5);
  for (const o of g.level.orbs) if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 3.5);
}

/* ── 2) 비행기 모드 ── */
function spStepPlane(g, dt, now) {
  const U = g.U;
  const frac = clamp(g.elapsed / g.duration, 0, 1);
  g.speed = Math.max(235, Math.min(300, U * 6.5)) * (1 + frac * 0.08) * (g.w / 560 < 1 ? 0.82 : 1);
  g.scrollX += g.speed * dt;
  const accUp = -U * 15.5, accDown = U * 10.5;
  g.vy += (g.holding ? accUp : accDown) * dt;
  g.vy = clamp(g.vy, -U * 7.2, U * 7.2);
  g.py += g.vy * dt;
  if (g.py < g.topY) { g.py = g.topY; g.vy = Math.max(0, g.vy); }
  if (g.py + U * 0.82 > g.groundY) { g.py = g.groundY - U * 0.82; g.vy = Math.min(0, g.vy); }
  g.rot = clamp(g.vy / (U * 8), -0.45, 0.45);

  const hitW = U * 0.7, hitH = U * 0.62, hx = g.px + U * 0.15, hy = g.py + U * 0.1;
  const arr = [g.level.floor, g.level.ceil];
  for (let k = 0; k < arr.length; k++) {
    const list = arr[k];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const sx = s.x - g.scrollX;
      if (sx > g.px + U + 14 || sx + s.w < g.px - 14) continue;
      const top = k === 0 ? (g.groundY - s.h) : g.topY;
      const y0 = top + (k === 0 ? s.h * 0.2 : s.h * 0.2);
      const h0 = s.h * 0.8;
      if (spOverlap(hx, hy, hitW, hitH, sx + s.w * 0.15, y0, s.w * 0.7, h0)) {
        spShatter(g, now, k === 0 ? '바닥 가시에 닿았어요!' : '천장 가시에 닿았어요!');
        return;
      }
    }
  }
  spCollectCoins(g, now, g.px + U * 0.1, g.py + U * 0.05, U * 0.8, 'y');
}

/* ── 3) 웨이브 구간 ── */
function spStepWave(g, dt, now) {
  const U = g.U;
  const frac = clamp(g.elapsed / g.duration, 0, 1);
  g.speed = Math.max(225, Math.min(290, U * 6.2)) * (1 + frac * 0.08) * (g.w / 560 < 1 ? 0.82 : 1);
  g.scrollX += g.speed * dt;
  const waveV = U * 4.6;
  g.vy = g.holding ? -waveV : waveV;
  g.py += g.vy * dt;
  const half = U * 0.36;
  if (g.py < g.topY + half) { g.py = g.topY + half; }
  if (g.py > g.groundY - half) { g.py = g.groundY - half; }
  g.rot = g.holding ? -0.62 : 0.62;

  const cx = g.px + U * 0.3, cy = g.py;
  const hit = U * 0.46;
  const blocks = g.level.blocks;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const sx = b.x - g.scrollX;
    if (sx > g.px + U + 14 || sx + b.w < g.px - 14) continue;
    if (b.topH > 0 && spOverlap(cx - hit, cy - hit, hit * 2, hit * 2, sx, g.topY, b.w, b.topH)) {
      spShatter(g, now, '벽에 부딪혔어요!');
      return;
    }
    if (b.botH > 0 && spOverlap(cx - hit, cy - hit, hit * 2, hit * 2, sx, g.groundY - b.botH, b.w, b.botH)) {
      spShatter(g, now, '벽에 부딪혔어요!');
      return;
    }
  }
  spCollectCoins(g, now, cx - U * 0.3, cy - U * 0.5, U * 0.6, 'point', cy, cx);
  g.dustAcc += dt;
  if (g.dustAcc > 0.07) {
    g.dustAcc = 0;
    g.particles.push({ x: cx, y: cy, vx: -g.speed * 0.25, vy: (Math.random() - 0.5) * 30, r: 2 + Math.random() * 2.4, color: 'rgba(139,92,246,0.55)', life: 0.3, maxLife: 0.3 });
  }
}

/* ── 4) 화살표 피하기 ── */
function spStepArrow(g, dt, now) {
  const U = g.U;
  const t = g.elapsed;
  for (let i = 0; i < g.prompts.length; i++) {
    const p = g.prompts[i];
    if (p.state !== 'wait') continue;
    if (t > p.at + SP_HIT_LATE) {
      p.state = 'miss';
      g.hearts -= 1;
      spFloat(g, g.px + U * 0.5, g.py - 10, '놓침!', '#dc2626');
      audio.sfx('wrong');
      g.hitFlash = 0.5;
      if (g.hearts <= 0) { spShatter(g, now, '화살표를 놓쳤어요!'); return; }
    }
  }
  g.dustAcc += dt;
  if (g.dustAcc > 0.3) {
    g.dustAcc = 0;
    g.particles.push({ x: g.px + U * (0.4 + Math.random() * 0.6), y: g.py + U, vx: -20 - Math.random() * 30, vy: -8 - Math.random() * 16, r: 2 + Math.random() * 2, color: 'rgba(148,163,184,0.5)', life: 0.3, maxLife: 0.3 });
  }
}

// 코인 먹기 (기본/비행기는 h(바닥 높이), 웨이브는 y(절대 높이) · point는 원형 판정)
function spCollectCoins(g, now, px, py, size, mode, cyAbs, cxAbs) {
  for (let i = 0; i < g.coins.length; i++) {
    const c = g.coins[i];
    if (c.taken) continue;
    const sx = c.x - g.scrollX;
    if (sx < -40 || sx > g.w + 40) continue;
    const sy = (mode === 'y') ? c.y : (mode === 'point' ? c.y : (g.groundY - c.h));
    if (mode === 'point') {
      const ddx = sx - cxAbs, ddy = sy - cyAbs;
      if (ddx * ddx + ddy * ddy <= Math.pow(g.U * 0.72, 2)) {
        c.taken = true;
        if (g.collected < SP_MAX_COINS) g.collected += 1;
        spSparkle(g, sx, sy, '#fde047');
        if (now - g.lastCoinSfx > 35) { g.lastCoinSfx = now; audio.sfx('pop'); }
      }
      continue;
    }
    const nx = Math.max(px, Math.min(sx, px + size));
    const ny = Math.max(py, Math.min(sy, py + size));
    const ddx = sx - nx, ddy = sy - ny;
    if (ddx * ddx + ddy * ddy <= Math.pow(g.U * 0.34 + 5, 2)) {
      c.taken = true;
      if (g.collected < SP_MAX_COINS) g.collected += 1;
      spSparkle(g, sx, sy, '#fde047');
      spFloat(g, sx, sy - 12, '+1', '#f59e0b');
      if (now - g.lastCoinSfx > 35) { g.lastCoinSfx = now; audio.sfx('pop'); }
    }
  }
}

/* ── 그리기 ── */
function spBg(g, ctx, skyA, skyB, skyC) {
  const w = g.w, h = g.h;
  const sky = ctx.createLinearGradient(0, 0, 0, g.groundY);
  sky.addColorStop(0, skyA); sky.addColorStop(0.6, skyB); sky.addColorStop(1, skyC);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // 구름 2~3개 (패럴랙스)
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 3; i++) {
    const cx = ((i * (w * 0.55) + 60 - g.scrollX * 0.12) % (w + 160) + (w + 160)) % (w + 160) - 80;
    const cy = 24 + i * (h * 0.07);
    ctx.beginPath(); ctx.ellipse(cx, cy, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 22, cy - 6, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function spDrawAvatar(ctx, g, cx, cy, size, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.scale(g.scaleX, g.scaleY);
  const col = g.avatarColor || { ring: '#fb7185', bg: '#ffe6e2' };
  ctx.shadowColor = col.ring + 'aa'; ctx.shadowBlur = 12;
  if (g.avatarLayers && g.avatarLayers.length) {
    // v2.4.1: 3층 레이어 합성(z 오름차순 · split 은 inset 클립을 사각형으로)
    const half = size / 2;
    for (let i = 0; i < g.avatarLayers.length; i++) {
      const L = g.avatarLayers[i];
      if (!L.ready) continue;
      const lw = L.width * size, lx = -half + L.left * size, ly = -half + L.top * size;
      ctx.save();
      if (L.clip) {
        const m = /inset\(([\d.]+)%\s+([\d.]+)%\s+([\d.]+)%\s+([\d.]+)%\)/.exec(L.clip);
        if (m) {
          const ct = parseFloat(m[1]) / 100, cr = parseFloat(m[2]) / 100, cb = parseFloat(m[3]) / 100, cl = parseFloat(m[4]) / 100;
          ctx.beginPath();
          ctx.rect(lx + cl * lw, ly + ct * lw, lw * (1 - cl - cr), lw * (1 - ct - cb));
          ctx.clip();
        }
      }
      ctx.drawImage(L.img, lx, ly, lw, lw);
      ctx.restore();
    }
  } else if (g.avatarReady && g.avatarImg) {
    ctx.drawImage(g.avatarImg, -size / 2, -size / 2, size, size);
  } else {
    ctx.fillStyle = col.bg; ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = col.ring; ctx.stroke();
  }
  ctx.restore();
}
function spDrawParticles(ctx, g) {
  for (let i = 0; i < g.particles.length; i++) {
    const p = g.particles[i];
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save(); ctx.globalAlpha = a;
    if (p.shard) {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.7, p.r * 0.5); ctx.lineTo(-p.r * 0.5, p.r * 0.8); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < g.floaters.length; i++) {
    const f = g.floaters[i];
    const a = Math.max(0, f.t / f.life);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = '900 ' + Math.round(g.U * 0.42) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color || '#fde047'; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}
function spDrawCoins(ctx, g, absoluteY) {
  const cr = g.U * 0.28, t = g.animT;
  for (let i = 0; i < g.coins.length; i++) {
    const c = g.coins[i];
    if (c.taken) continue;
    const sx = c.x - g.scrollX;
    if (sx < -24 || sx > g.w + 24) continue;
    const sy = absoluteY ? c.y : (g.groundY - c.h);
    const shim = 0.86 + 0.14 * Math.cos(t * 5 + c.x * 0.02);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(shim, 1);
    const cg = ctx.createRadialGradient(-cr * 0.3, -cr * 0.35, cr * 0.15, 0, 0, cr);
    cg.addColorStop(0, '#fffbe0'); cg.addColorStop(0.55, '#ffd43b'); cg.addColorStop(1, '#f59e0b');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
}
function spDrawSpike(ctx, x, baseY, w, h, up) {
  ctx.save();
  ctx.beginPath();
  if (up) { ctx.moveTo(x, baseY); ctx.lineTo(x + w * 0.5, baseY - h); ctx.lineTo(x + w, baseY); }
  else { ctx.moveTo(x, baseY); ctx.lineTo(x + w * 0.5, baseY + h); ctx.lineTo(x + w, baseY); }
  ctx.closePath();
  const sg = ctx.createLinearGradient(x, baseY - (up ? h : -h), x + w, baseY);
  sg.addColorStop(0, '#ffe4e6'); sg.addColorStop(0.4, '#fb7185'); sg.addColorStop(1, '#be123c');
  ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}
function spDraw(g) {
  const cv = g.canvas;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const w = g.w, h = g.h, U = g.U, t = g.animT;
  ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (g.shake > 0) { const m = 8 * (g.shake / 0.34); ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m); }

  if (g.mode.key === 'basic') spDrawBasic(ctx, g, w, h, U, t);
  else if (g.mode.key === 'plane') spDrawPlane(ctx, g, w, h, U, t);
  else if (g.mode.key === 'wave') spDrawWave(ctx, g, w, h, U, t);
  else spDrawArrow(ctx, g, w, h, U, t);

  spDrawParticles(ctx, g);
  if (g.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (g.flash * 0.5).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
}
function spDrawBasic(ctx, g, w, h, U, t) {
  // 밝은 파스텔 운동회 하늘 + 잔디 바닥
  spBg(g, ctx, '#c7f9e8', '#e3f4ff', '#f3e8ff');
  const gy = g.groundY;
  const floorG = ctx.createLinearGradient(0, gy, 0, h);
  floorG.addColorStop(0, '#86efac'); floorG.addColorStop(1, '#34d399');
  ctx.fillStyle = floorG; ctx.fillRect(0, gy, w, h - gy);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(0, gy, w, 3);
  // 체크 라인 (스크롤)
  const step = U * 1.6, off = g.scrollX % (step * 2);
  for (let k = -1; k * step - off < w + step; k++) {
    ctx.fillStyle = (k % 2 === 0) ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(k * step - off, gy + 6, step * 0.5, 6);
  }
  for (let i = 0; i < g.level.spikes.length; i++) {
    const s = g.level.spikes[i];
    const sx = s.x - g.scrollX;
    if (sx > w + 30 || sx + s.w < -30) continue;
    spDrawSpike(ctx, sx, gy, s.w, s.h, true);
  }
  spDrawCoins(ctx, g, false);
  spDrawAvatar(ctx, g, g.px + U * 0.5, g.py + U * 0.5 + (g.onGround ? Math.sin(t * 15) * U * 0.05 : 0), U * 1.15, g.rot);
}
function spDrawPlane(ctx, g, w, h, U, t) {
  spBg(g, ctx, '#bfe3ff', '#e0f2fe', '#f5f3ff');
  const gy = g.groundY, ty = g.topY;
  // 바닥 잔디
  ctx.fillStyle = '#6ee7b7'; ctx.fillRect(0, gy, w, h - gy);
  // 천장 구름 띠
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(0, 0, w, ty);
  // 바닥/천장 가시 기둥
  for (let i = 0; i < g.level.floor.length; i++) {
    const s = g.level.floor[i]; const sx = s.x - g.scrollX;
    if (sx > w + 30 || sx + s.w < -30) continue;
    ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, gy); ctx.lineTo(sx + s.w * 0.28, gy - s.h); ctx.lineTo(sx + s.w * 0.72, gy - s.h); ctx.lineTo(sx + s.w, gy); ctx.closePath(); ctx.fill(); ctx.stroke();
    spDrawSpike(ctx, sx + s.w * 0.2, gy - s.h, s.w * 0.6, U * 0.5, true);
  }
  for (let i = 0; i < g.level.ceil.length; i++) {
    const s = g.level.ceil[i]; const sx = s.x - g.scrollX;
    if (sx > w + 30 || sx + s.w < -30) continue;
    ctx.fillStyle = '#c084fc'; ctx.strokeStyle = '#581c87'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(sx + s.w * 0.28, ty + s.h); ctx.lineTo(sx + s.w * 0.72, ty + s.h); ctx.lineTo(sx + s.w, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
    spDrawSpike(ctx, sx + s.w * 0.2, ty + s.h, s.w * 0.6, U * 0.5, false);
  }
  spDrawCoins(ctx, g, true);
  // 비행기 꼬리 + 아바타
  const cx = g.px + U * 0.5, cy = g.py + U * 0.5;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(g.rot);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.moveTo(-U * 0.9, -U * 0.12); ctx.lineTo(-U * 0.3, -U * 0.32); ctx.lineTo(-U * 0.3, U * 0.32); ctx.lineTo(-U * 0.9, U * 0.12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  spDrawAvatar(ctx, g, cx, cy, U * 1.0, g.rot);
}
function spDrawWave(ctx, g, w, h, U, t) {
  spBg(g, ctx, '#e9d5ff', '#e0e7ff', '#dbeafe');
  const gy = g.groundY, ty = g.topY;
  ctx.fillStyle = '#a78bfa'; ctx.fillRect(0, gy, w, h - gy);
  for (let i = 0; i < g.level.blocks.length; i++) {
    const b = g.level.blocks[i]; const sx = b.x - g.scrollX;
    if (sx > w + 30 || sx + b.w < -30) continue;
    ctx.fillStyle = '#8b5cf6'; ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2;
    if (b.topH > 0) { ctx.fillRect(sx, ty, b.w, b.topH); ctx.strokeRect(sx, ty, b.w, b.topH); }
    if (b.botH > 0) { ctx.fillRect(sx, gy - b.botH, b.w, b.botH); ctx.strokeRect(sx, gy - b.botH, b.w, b.botH); }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    if (b.topH > 0) ctx.fillRect(sx + 3, ty + b.topH - 6, b.w - 6, 4);
    if (b.botH > 0) ctx.fillRect(sx + 3, gy - b.botH + 2, b.w - 6, 4);
  }
  spDrawCoins(ctx, g, true);
  // 웨이브 궤적
  ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k <= 5; k++) {
    ctx.lineTo(g.px + U * 0.3 - k * U * 0.5, g.py - (g.holding ? -1 : 1) * k * U * 0.22);
  }
  ctx.stroke();
  spDrawAvatar(ctx, g, g.px + U * 0.3, g.py, U * 0.92, g.rot);
}
function spDrawArrow(ctx, g, w, h, U, t) {
  spBg(g, ctx, '#fef3c7', '#e0f2fe', '#f3e8ff');
  const gy = g.groundY;
  ctx.fillStyle = '#99f6e4'; ctx.fillRect(0, gy, w, h - gy);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(0, gy, w, 3);
  // 판정 존
  const zx = g.px + U * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(59,130,246,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(zx - U * 0.95, gy - U * 2.3, U * 1.9, U * 2.3, 16) : ctx.rect(zx - U * 0.95, gy - U * 2.3, U * 1.9, U * 2.3);
  ctx.stroke(); ctx.restore();
  // 다가오는 화살표 가시
  for (let i = 0; i < g.prompts.length; i++) {
    const p = g.prompts[i];
    if (p.state !== 'wait') continue;
    const dt = p.at - g.elapsed; // ms 남음
    if (dt > 1500 || dt < -SP_HIT_LATE) continue;
    const approach = clamp(dt / 1500, 0, 1);
    const x = zx + (w * 0.78) * approach;
    const active = dt <= SP_HIT_EARLY && dt >= -SP_HIT_LATE;
    const a = SP_ARROWS[p.dir];
    const r = U * (active ? 1.02 : 0.86) * (1 + (active ? 0.06 * Math.sin(t * 14) : 0));
    ctx.save();
    ctx.translate(x, gy - U * 1.15);
    ctx.shadowColor = active ? 'rgba(239,68,68,0.75)' : 'rgba(15,23,42,0.25)'; ctx.shadowBlur = active ? 16 : 6;
    ctx.fillStyle = active ? '#ef4444' : '#f97316';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 ' + Math.round(r * 1.15) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(a.glyph, 0, 2);
    ctx.restore();
    // 아래쪽 가시
    spDrawSpike(ctx, x - U * 0.34, gy, U * 0.68, U * 0.8, true);
  }
  // 하트
  ctx.font = '900 ' + Math.round(U * 0.5) + 'px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < g.hearts ? 1 : 0.28;
    ctx.fillText(i < g.hearts ? '❤️' : '🖤', 14 + i * U * 0.62, 12);
  }
  ctx.globalAlpha = 1;
  // 아바타
  spDrawAvatar(ctx, g, zx, gy - U * 0.62 + Math.sin(t * 8) * U * 0.03, U * 1.05, 0);
  if (g.hitFlash > 0) {
    ctx.fillStyle = 'rgba(239,68,68,' + (g.hitFlash * 0.5).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
  }
}

/* ── 종료 · 결과 ── */
function finishSpikeGame() {
  const g = S.spikeGame;
  if (!g) return;
  g.done = true;
  try { cancelAnimationFrame(g.raf); } catch (e) {}
  if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
  let coins = clamp(Math.round(g.collected), 0, SP_MAX_COINS);
  if (g.mode.key === 'arrow') coins = clamp(g.prompts.filter(function (p) { return p.state === 'ok'; }).length, 0, SP_MAX_COINS);
  const payload = { key: g.key, coins: coins, stunned: !!g.stunned, doubled: !!g.doubled, at: Date.now(), name: S.name, modeKey: g.mode.key, modeName: g.mode.name, modeId: g.mode.id };
  S.spikeGame = null;
  S.miniDoneKey = g.key;
  S.miniLocal = payload;
  if (S.pin && S.playerId) {
    try {
      adapter.set(S.pin, 'mini/' + g.key + '/' + S.playerId, coinResultString({ coins: coins, stunned: !!g.stunned, doubled: !!g.doubled, at: payload.at, name: S.name })).catch(function (e) { console.warn('가시 피하기 결과 저장 실패', e); });
    } catch (e) { console.warn(e); }
  }
  renderSpikeDone(S.room, g.key, payload);
}
function renderSpikeDone(room, key, payload) {
  const root = $('#student-root');
  if (!root) return;
  let p = payload;
  if (!p) {
    const m = parseMiniResult(room && room.mini && room.mini[key] && room.mini[key][S.playerId]);
    p = (m && m.kind === 'coin') ? { key: key, coins: clamp(Math.round(Number(m.coins) || 0), 0, SP_MAX_COINS), stunned: !!m.stunned, doubled: !!m.doubled } : { key: key, coins: 0, stunned: false, doubled: false };
  }
  const coins = clamp(Math.round(Number(p.coins) || 0), 0, SP_MAX_COINS);
  const doubled = !!p.doubled;
  // v3.2.0: 가시를 피해서 3등급 거리 부스터 — 코인 20개↑ +6%(+60m) · 10개↑ +3%(+30m) · 그 외 +0%
  const tier = (typeof qkBoostTierOfResult === 'function') ? qkBoostTierOfResult('dash', { coins: coins, doubled: doubled }) : 0;
  const boost = (typeof qkBoostPct === 'function') ? qkBoostPct(tier) : 0;
  const boostM = (typeof qkBoostM === 'function') ? qkBoostM(tier) : 0;
  root.innerHTML = miniShellHTML(room || S.room || {}, 'coin',
    '<div class="mini-done" id="spike-done" data-coins="' + coins + '" data-doubled="' + (doubled ? 'true' : 'false') + '" data-stunned="' + (p.stunned ? 'true' : 'false') + '" data-tier="' + tier + '" data-boost="' + boost + '">' +
    '<div class="mini-done-emoji" aria-hidden="true">' + (p.stunned ? '💫' : '🪙') + '</div>' +
    '<h2>' + (p.stunned ? '가시에 걸렸지만 ' : '') + '코인 ' + coins + '개 획득!</h2>' +
    '<p>' + (doubled ? '🪙×2 코인 2배 적용! ' : '') + '부스터 <b>+' + boost + '% (+' + boostM + 'm)</b> ' + (boost > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!') + '</p>' +
    '<p class="mini-wait-note" id="mini-wait-note">다음 라운드 준비 중… 곧 이어져요!</p>' +
    '</div>');
  startMiniCountdown(room || S.room || {}, key);
}
