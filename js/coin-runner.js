/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/coin-runner.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 「가시를 피해서」 이식 — 8초 코인 러너 엔진
   · CR_* 상수(코요테 타임·입력 버퍼·점프 높이) · crPhys / crRunSpeed / crRectOverlap
   · coinRunnerLevel(결정적 seed 레벨: 바닥 코인·아치 코인·가시 △/△△/△△△·벽·초록 발판·노랑 구슬)
   · startCoinRunner · crStepPhysics · tickCoinRunner · crDrawCoinRunner(아바타 바운스/스트레치/스쿼시) · crShatter 파편 · finishCoinRunner
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

/* ═══════════════════════════════════════════════════════════════════
   ① v1.8.1 「가시를 피해서」 엔진 이식 — 8초 코인 러너
   ───────────────────────────────────────────────────────────────────
   mini-apps/avoid-spikes/index.html의 네모 구간 물리·가시·벽·발판·구슬·파편을
   그대로 옮겨 왔어요. 네모 대신 아이의 2D 캐릭터 아바타가 달립니다.
     · 코요테 타임 0.08s · 입력 버퍼 0.12s · 홀드(꾹 누르기) 연속 점프
     · 가시 △ / △△ / △△△ (공정한 안쪽 히트박스 · 반짝 하이라이트)
     · 높은 벽: 윗면 올라타기 OK · 옆면 충돌 = 실패(쨍그랑)
     · 초록 자동 점프 발판(통! +50%) · 노랑 더블 점프 구슬(공중 터치)
     · 코인: 바닥 줄 + 공중 아치 (최대 60개 상한 = Firebase 규칙과 동일)
     · 충돌: 쨍그랑 파편 + 히트스톱 + 남은 시간 스턴 + 별 빙글빙글 → 8초 종료 자동 복귀
   ═══════════════════════════════════════════════════════════════════ */
const CR_COYOTE = 0.08; // 코요테 타임(벽 끝을 벗어나도 잠깐 점프 허용)
const CR_BUFFER = 0.12; // 입력 버퍼(착지 직전 눌러도 착지 순간 점프)
const CR_AIR_HALF = 0.295; // 점프 체공 반시간(총 ≈ 0.59s)
const CR_JUMP_H = 2.55; // 점프 높이 = UNIT × 2.55
const CR_SPIKE_W = 0.72, CR_SPIKE_H = 0.86;
const CR_MAX_COINS = 60;
const CR_GROUND_RATIO = 0.14; // 캔버스 높이 중 바닥 두께 비율

function crPhys(unit) {
  const jumpH = unit * CR_JUMP_H;
  const g = (2 * jumpH) / (CR_AIR_HALF * CR_AIR_HALF);
  const v = g * CR_AIR_HALF;
  return { g: g, v: v };
}
function crRunSpeed(unit, frac) {
  const base = Math.max(245, Math.min(315, unit * 6.8));
  return base * (1 + clamp(frac, 0, 1) * 0.10);
}
function crRectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/* 결정적(seed) 레벨 생성 — 8초 안에 딱 맞게 도착하는 8개 구간.
   초록 발판(padWall)과 노랑 구슬(orbSpikes), △/△△/△△△ 가시, 올라탈 수 있는 벽이 매번 들어가요. */
function coinRunnerLevel(seedStr, unit, playerX) {
  const U = Number(unit) || 40;
  const px = Number(playerX) || 70;
  const rnd = mulberry32(hashStr('cr181|' + String(seedStr)));
  const rr = function (a, b) { return a + rnd() * (b - a); };
  const level = { spikes: [], walls: [], pads: [], orbs: [], coins: [], coinCount: 0, startX: 0, endX: 0, unit: U };
  const spW = U * CR_SPIKE_W, spH = U * CR_SPIKE_H;
  const padW = U * 1.15, padH = Math.max(8, U * 0.34);
  const orbR = U * 0.56;
  function spk(x, base, scale) { level.spikes.push({ x: x, base: base || 0, w: spW, h: spH * (scale || 1) }); }
  function wall(x, topH, w) { level.walls.push({ x: x, top: topH, h: topH, w: w }); }
  function pad(x, base) { level.pads.push({ x: x, base: base || 0, w: padW, h: padH, used: false, bounce: 0 }); }
  function orb(x, h) { level.orbs.push({ x: x, h: h, r: orbR, used: false, pulse: 0 }); }
  function coin(x, h) {
    if (level.coinCount >= CR_MAX_COINS) return;
    level.coinCount++;
    level.coins.push({ x: x, h: h, taken: false });
  }
  function coinLine(x, n, h, step) { for (let i = 0; i < n; i++) coin(x + i * (step || U * 0.82), h); }
  function coinArc(x, n, peak, baseH) {
    const b0 = baseH == null ? U * 0.55 : baseH;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      coin(x + i * U * 0.7, b0 + (peak - b0) * Math.sin(Math.PI * t));
    }
  }

  let x = px + U * 7.5; // 첫 구간은 출발 0.9~1.1초 뒤 도착
  level.startX = x;

  /* 0) 바닥 코인 웰컴 줄 */
  coinLine(x, 5, U * 0.54, U * 0.82);
  x += 4 * U * 0.82 + rr(2.3, 2.8) * U;

  /* 1) 가시 △ 하나 + 공중 아치 */
  spk(x, 0, 1);
  coinArc(x - U * 0.45, 4, U * 2.42);
  x += spW + rr(3.1, 3.5) * U;

  /* 2) 초록 자동 점프 발판 → 높은 벽 (통! 하고 벽 윗면에 내려요) */
  pad(x, 0);
  wall(x + U * 2.2, U * 2.25, U * 2.3);
  const padArc = [U * 1.75, U * 2.85, U * 3.45, U * 3.25, U * 3.0];
  for (let i = 0; i < padArc.length; i++) coin(x + U * 0.45 + i * U * 0.82, padArc[i]);
  x += U * 2.2 + U * 2.3 + rr(3.0, 3.3) * U;

  /* 3) 가시 △△ + 공중 아치 */
  spk(x, 0, 1); spk(x + spW, 0, 1);
  coinArc(x - U * 0.45, 5, U * 2.52);
  x += spW * 2 + rr(3.0, 3.4) * U;

  /* 4) 벽 올라타기 — 윗면에 내려서 달리고 코인 3개 */
  {
    const wallH = U * 1.32;
    const wallW = rr(2.7, 3.1) * U;
    wall(x, wallH, wallW);
    coinLine(x + wallW * 0.26, 3, wallH + U * 0.54, U * 0.78);
    x += wallW + rr(3.3, 3.6) * U;
  }

  /* 5) 노랑 더블 점프 구슬 + 가시 △△△ (공중에서 한 번 더 터치!) */
  spk(x + U * 0.9, 0, 1); spk(x + U * 0.9 + spW, 0, 1); spk(x + U * 0.9 + spW * 2, 0, 1);
  orb(x + U * 1.65, U * 2.0);
  coin(x + U * 1.1, U * 1.75);
  coin(x + U * 2.05, U * 2.5);
  coin(x + U * 2.7, U * 2.3);
  coin(x + U * 3.3, U * 1.85);
  coin(x + U * 3.9, U * 1.3);
  x += U * 0.9 + spW * 3 + rr(4.9, 5.2) * U;

  /* 6) 가시 △△△ + 공중 아치 */
  spk(x, 0, 1); spk(x + spW, 0, 1); spk(x + spW * 2, 0, 1);
  coinArc(x - U * 0.45, 6, U * 2.6);
  x += spW * 3 + rr(3.0, 3.3) * U;

  /* 7) 마무리 바닥 코인 */
  coinLine(x, 4, U * 0.54, U * 0.82);
  x += 3 * U * 0.82;
  level.endX = x;
  return level;
}

/* ── 파티클 도우미 ── */
function crDust(g, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    g.particles.push({
      kind: 'dot',
      x: x + (Math.random() - 0.5) * g.unit * 0.7,
      y: y + (Math.random() - 0.5) * g.unit * 0.2,
      vx: -g.speed * 0.35 - 60 + Math.random() * 120,
      vy: -30 - Math.random() * 100,
      r: 2.5 + Math.random() * 3.5,
      color: color,
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.55,
      g: 420
    });
  }
}
function crSparkle(g, x, y) {
  for (let i = 0; i < 7; i++) {
    const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.3;
    const spd = 60 + Math.random() * 130;
    g.particles.push({
      kind: 'diamond', x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40,
      r: 3 + Math.random() * 3.5, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 10,
      color: i % 2 === 0 ? '#fde047' : '#ffffff', life: 0.3 + Math.random() * 0.2, maxLife: 0.5, g: 120
    });
  }
}
function crBurst(g, x, y, color) {
  for (let i = 0; i < 16; i++) {
    const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.2;
    const spd = 80 + Math.random() * 200;
    g.particles.push({
      kind: 'diamond', x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      r: 4 + Math.random() * 5, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 8,
      color: i % 2 === 0 ? color : '#ffffff', life: 0.45 + Math.random() * 0.35, maxLife: 0.8, g: 160
    });
  }
}
function crFloat(g, x, y, text, color) {
  g.floaters.push({ x: x, y: y, text: text, color: color || '#fde047', t: 0.62, life: 0.62 });
}
function crStarPath(ctx, cx, cy, R, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = (i % 2 === 0) ? R : r;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function crNeonRidge(ctx, w, groundY, offset, amp, fill, stroke) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, groundY);
  for (let x = -20; x <= w + 20; x += 10) {
    const wx = x + offset;
    const hgt = amp * (0.55 + 0.45 * Math.sin(wx * 0.017) * Math.cos(wx * 0.0073 + 1.3));
    ctx.lineTo(x, groundY - Math.max(8, hgt));
  }
  ctx.lineTo(w + 20, groundY);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function crMetrics(cv, unitFixed) {
  const rect = cv.getBoundingClientRect();
  const w = Math.max(260, Math.round(rect.width || 560));
  const h = Math.max(190, Math.round(rect.height || 300));
  const unit = unitFixed || clamp(Math.round(h * 0.165), 26, 44);
  const groundY = h - Math.max(32, Math.round(h * CR_GROUND_RATIO));
  const playerX = Math.max(46, Math.round(w * 0.14));
  return { w: w, h: h, unit: unit, groundY: groundY, playerX: playerX };
}

function startCoinRunner(room, meta, q, qIndex, key) {
  const root = $('#student-root');
  if (!root) return;
  const reward = raceV18RoundReward(room, qIndex, 'coin');
  const doubled = !!reward[S.playerId];
  const startAt = Number(meta.miniStartedAt) || Date.now();
  const duration = COIN_RUNNER_MS;
  root.innerHTML = miniShellHTML(room, 'coin',
    '<div class="coin-runner cr-arcade" id="coin-runner" data-coins="0" data-stunned="false" data-doubled="' + (doubled ? 'true' : 'false') + '" data-state="ready" data-jumps="0" data-pads="0" data-orbs="0">' +
    '<div class="cr-hud">' +
    '<span class="cr-hud-coins">🪙 <b id="coin-count">0</b>' + (doubled ? ' <small class="cr-x2">×2 코인 2배!</small>' : '') + '</span>' +
    '<span class="cr-hud-hint">👆 화면 아무 곳이나 탭! 꾹 누르면 연속 점프</span>' +
    '</div>' +
    '<div class="cr-stage" id="cr-stage"><canvas id="coin-canvas" class="coin-canvas" aria-label="가시를 피해서 코인 러너 게임 화면"></canvas>' +
    '<div class="cr-stun" id="coin-stun" hidden><b>쨍그랑! 가시에 걸렸어요!</b><small>남은 시간 동안 멈춤…</small></div>' +
    '</div>' +
    '<p class="cr-foot" id="cr-foot">가시 <b class="cr-ic">△</b> 는 뛰어넘고, 초록 발판은 <b>통!</b> · 노랑 구슬은 공중에서 한 번 더!</p>' +
    '</div>');
  const cv = $('#coin-canvas');
  if (!cv) return;
  const m0 = crMetrics(cv);
  const unit = m0.unit;
  const phys = crPhys(unit);
  const mod = AV();
  const av = mod ? mod.normalizeAvatar(playerAvatarOf(room, S.playerId) || S.avatar) : null;
  const col = av && mod ? mod.colorOf(av) : { ring: '#fb7185', ringDark: '#c94459', bg: '#ffe6e2' };
  const avatarImg = new Image();
  const level = coinRunnerLevel(String(meta.miniSeed || 0) + '|' + S.playerId, unit, m0.playerX);
  const game = {
    key: key, doubled: doubled, duration: duration, startedAt: startAt,
    canvas: cv, w: m0.w, h: m0.h, dpr: 1, unit: unit, groundY: m0.groundY, playerX: m0.playerX,
    g: phys.g, v: phys.v, coinR: unit * 0.30,
    level: level, scrollX: 0, speed: crRunSpeed(unit, 0), elapsed: 0, lastTs: 0,
    y: m0.groundY - unit, vy: 0, onGround: true, rot: 0, tilt: 0, scaleX: 1, scaleY: 1,
    coyote: 0, buffer: 0, holding: false,
    collected: 0, jumps: 0, padsHit: 0, orbsHit: 0,
    stunned: false, stunAt: 0, stunReason: '', hitstop: 0, shake: 0, flash: 0,
    shardX: 0, shardY: 0, particles: [], floaters: [], animT: 0, dustAcc: 0,
    avatarImg: avatarImg, avatarReady: false, avatarColor: col, avatarFile: av && mod ? mod.url(av) : '',
    coinPulse: 0, lastCoinSfx: 0, done: false, raf: 0, cleanup: null
  };
  if (game.avatarFile) {
    avatarImg.onload = function () { game.avatarReady = true; };
    avatarImg.onerror = function () { game.avatarReady = false; };
    avatarImg.src = game.avatarFile;
  }
  S.coinGame = game;
  // 입력: 화면 아무 곳이나 터치/클릭 + 꾹 누르기(홀드 연속 점프) + Space/↑/W — 캔버스 전체가 점프 버튼!
  const onDown = function (e) {
    if (e && e.cancelable) e.preventDefault();
    const gg = S.coinGame; if (!gg || gg.done) return;
    gg.holding = true;
    coinRunnerTap();
  };
  const onUp = function () { const gg = S.coinGame; if (gg && !gg.done) gg.holding = false; };
  const onKeyDown = function (e) {
    if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'KeyW') return;
    if (e.repeat) return;
    e.preventDefault();
    const gg = S.coinGame; if (!gg || gg.done) return;
    gg.holding = true;
    coinRunnerTap();
  };
  const onKeyUp = function (e) {
    if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'KeyW') return;
    const gg = S.coinGame; if (gg && !gg.done) gg.holding = false;
  };
  const stage = $('#cr-stage') || cv;
  // 캔버스가 아니라 무대 전체(#cr-stage)에 한 번만 붙여요 — 화면 아무 곳이나 탭/홀드!
  stage.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  game.cleanup = function () {
    try { stage.removeEventListener('pointerdown', onDown); } catch (e) {}
    try { window.removeEventListener('pointerup', onUp); } catch (e) {}
    try { window.removeEventListener('pointercancel', onUp); } catch (e) {}
    try { window.removeEventListener('keydown', onKeyDown); } catch (e) {}
    try { window.removeEventListener('keyup', onKeyUp); } catch (e) {}
  };
  game.raf = requestAnimationFrame(tickCoinRunner);
  startMiniCountdown(room, key);
}

function crJump(g) {
  g.vy = -g.v;
  g.onGround = false;
  g.coyote = 0;
  g.buffer = 0;
  g.jumps += 1;
  g.scaleX = 0.82; g.scaleY = 1.22; // 점프: 위로 늘어나기(stretch)
  crDust(g, g.playerX + g.unit * 0.5, g.y + g.unit, '#cbd5e1', 8);
  audio.sfx('jump');
}
function crTouchedOrb(g) {
  const cx = g.playerX + g.unit * 0.5, cy = g.y + g.unit * 0.5, hitPad = g.unit * 0.62;
  for (let i = 0; i < g.level.orbs.length; i++) {
    const o = g.level.orbs[i];
    if (o.used) continue;
    const sx = o.x - g.scrollX, sy = g.groundY - o.h;
    const dx = cx - sx, dy = cy - sy;
    const lim = o.r + hitPad;
    if (dx * dx + dy * dy <= lim * lim) return o;
  }
  return null;
}
function coinRunnerTap() {
  const g = S.coinGame;
  if (!g || g.done || g.stunned) return;
  if (g.elapsed < 0) return;
  // 노랑 구슬: 공중에서 닿은 상태로 새로 터치하면 더블 점프!
  const orb = crTouchedOrb(g);
  if (orb) {
    g.vy = -g.v * 1.02;
    g.onGround = false; g.coyote = 0; g.buffer = 0;
    g.scaleX = 0.78; g.scaleY = 1.28;
    orb.used = true; orb.pulse = 1.0; orb.usedAt = Date.now();
    g.orbsHit += 1;
    const sx = orb.x - g.scrollX, sy = g.groundY - orb.h;
    crBurst(g, sx, sy, '#fde047');
    crFloat(g, sx, sy - 20, '더블 점프!', '#fde047');
    audio.sfx('spring');
    return;
  }
  if (g.onGround || g.coyote > 0) crJump(g);
  else g.buffer = CR_BUFFER; // 착지 직전 입력 버퍼
}
function crShatter(g, now, reason) {
  if (g.stunned) return;
  g.stunned = true; g.stunAt = now; g.stunReason = reason || '가시에 닿았어요!';
  g.hitstop = 0.07; g.shake = 0.34; g.flash = 0.62;
  const cx = g.playerX + g.unit * 0.5;
  const cy = clamp(g.y + g.unit * 0.5, g.groundY - g.unit * 2.5, g.groundY - g.unit * 0.25);
  g.shardX = cx; g.shardY = cy;
  const col = g.avatarColor || { ring: '#fb7185', ringDark: '#c94459', bg: '#ffe6e2' };
  const baseColors = [col.bg, col.ring, '#ffffff', '#e0f2fe', '#ffffff', col.ringDark, col.ring, '#fde68a'];
  for (let i = 0; i < 30; i++) { // 쨍그랑 유리 파편 30개
    const ang = Math.random() * Math.PI * 2;
    const spd = 90 + Math.random() * 380;
    g.particles.push({
      kind: 'shard',
      x: cx + (Math.random() - 0.5) * g.unit * 0.6,
      y: cy + (Math.random() - 0.5) * g.unit * 0.6,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 160,
      r: 6 + Math.random() * 13, rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 14,
      color: baseColors[i % baseColors.length],
      life: 0.9 + Math.random() * 0.65, maxLife: 1.55, g: 760
    });
  }
  const el = $('#coin-runner');
  if (el) { el.dataset.stunned = 'true'; el.dataset.stunReason = g.stunReason; }
  const stun = $('#coin-stun');
  if (stun) {
    stun.hidden = false;
    const b = stun.querySelector('b'); if (b) b.textContent = '쨍그랑! ' + g.stunReason;
  }
  audio.sfx('shatter');
}

function crUpdateParticles(g, dt) {
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    p.life -= dt;
    if (p.life <= 0) { g.particles.splice(i, 1); continue; }
    p.vy += p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += p.vrot * dt;
  }
  for (let i = g.floaters.length - 1; i >= 0; i--) {
    const f = g.floaters[i];
    f.t -= dt;
    f.y -= 26 * dt;
    if (f.t <= 0) g.floaters.splice(i, 1);
  }
}

function crStepPhysics(g, dt, now) {
  const ps = g.unit;
  const groundY = g.groundY;
  // squash-and-stretch 복원
  g.scaleX += (1 - g.scaleX) * Math.min(1, dt * 12);
  g.scaleY += (1 - g.scaleY) * Math.min(1, dt * 12);
  if (g.buffer > 0) g.buffer = Math.max(0, g.buffer - dt);
  if (g.coyote > 0) g.coyote = Math.max(0, g.coyote - dt);

  const prevY = g.y;
  g.vy += g.g * dt;
  g.y += g.vy * dt;

  let landed = false;
  // 바닥 착지
  if (g.y + ps >= groundY) {
    if (!g.onGround && g.vy > 160) {
      g.scaleX = 1.18; g.scaleY = 0.84; // 착지: 살짝 눌리기(squash)
      crDust(g, g.playerX + ps * 0.5, groundY, '#94a3b8', 7);
    }
    g.y = groundY - ps; g.vy = 0; g.onGround = true; landed = true;
  }
  // 벽: 윗면은 안전 착지, 옆면은 실패(쨍그랑)
  for (let i = 0; i < g.level.walls.length; i++) {
    const w = g.level.walls[i];
    const sx = w.x - g.scrollX;
    if (sx > g.playerX + ps + 20 || sx + w.w < g.playerX - 20) continue;
    const topY = groundY - w.top;
    if (crRectOverlap(g.playerX + 2, g.y + 2, ps - 4, ps - 4, sx, topY, w.w, w.h)) {
      const prevBottom = prevY + ps;
      if (prevBottom <= topY + 18 && g.vy >= 0) {
        if (!g.onGround && g.vy > 160) {
          g.scaleX = 1.16; g.scaleY = 0.86;
          crDust(g, g.playerX + ps * 0.5, topY, '#67e8f9', 6);
        }
        g.y = topY - ps; g.vy = 0; g.onGround = true; landed = true;
      } else {
        crShatter(g, now, '벽 옆면에 부딪혔어요!');
        return;
      }
    }
  }
  if (landed) {
    g.coyote = CR_COYOTE;
    // 꾹 누르고 있거나(홀드) 착지 직전에 눌렀다면(버퍼) 착지하자마자 연속 점프!
    if (g.holding || g.buffer > 0) crJump(g);
  } else {
    if (g.onGround) g.coyote = CR_COYOTE; // 벽 끝을 밟고 막 벗어남 → 코요테 타임
    g.onGround = false;
  }

  // 점프 중 상승 회전(앞으로 한 바퀴) / 착지하면 부드럽게 0으로
  if (!g.onGround) {
    g.rot += dt * 6.4;
  } else {
    const target = Math.round(g.rot / (Math.PI * 2)) * (Math.PI * 2);
    g.rot += (target - g.rot) * Math.min(1, dt * 16);
    g.tilt = Math.sin(g.animT * 15) * 0.045 + 0.05; // 달리기 미세 앞 기울기
  }

  // 초록 자동 점프 발판 (+50% 높이 = v × √1.5, 통!)
  for (let i = 0; i < g.level.pads.length; i++) {
    const p = g.level.pads[i];
    if (p.used) continue;
    const sx = p.x - g.scrollX;
    if (sx > g.playerX + ps + 20 || sx + p.w < g.playerX - 20) continue;
    const padBottom = groundY - p.base;
    if (crRectOverlap(g.playerX + 2, g.y + 4, ps - 4, ps - 2, sx - 4, padBottom - p.h - 6, p.w + 8, p.h + 10)) {
      g.vy = -g.v * Math.sqrt(1.5);
      g.onGround = false; g.coyote = 0; g.buffer = 0;
      g.scaleX = 0.74; g.scaleY = 1.34;
      p.used = true; p.bounce = 1.0;
      g.padsHit += 1;
      crDust(g, sx + p.w * 0.5, padBottom - p.h, '#4ade80', 8);
      crDust(g, sx + p.w * 0.5, padBottom - p.h, '#bbf7d0', 8);
      crFloat(g, sx + p.w * 0.5, padBottom - p.h - 20, '통!', '#86efac');
      audio.sfx('spring');
    }
  }

  // 가시 △ 충돌 (삼각형 안쪽의 공정한 히트박스)
  for (let i = 0; i < g.level.spikes.length; i++) {
    const s = g.level.spikes[i];
    const sx = s.x - g.scrollX;
    if (sx > g.playerX + ps + 10 || sx + s.w < g.playerX - 10) continue;
    const padX = ps * 0.16, padY = ps * 0.12;
    const sBottom = groundY - s.base - 2;
    const sTop = groundY - s.base - s.h * 0.78;
    if (crRectOverlap(g.playerX + padX, g.y + padY, ps - padX * 2, ps - padY * 2, sx + s.w * 0.22, sTop, s.w * 0.56, sBottom - sTop)) {
      crShatter(g, now, '가시에 닿았어요!');
      return;
    }
  }

  // 황금 코인 먹기 (원형 반짝 코인 · 최대 60개)
  const cx0 = g.playerX, cy0 = g.y, cx1 = g.playerX + ps, cy1 = g.y + ps;
  for (let i = 0; i < g.level.coins.length; i++) {
    const c = g.level.coins[i];
    if (c.taken) continue;
    const sx = c.x - g.scrollX;
    if (sx < -40 || sx > g.w + 40) continue;
    const sy = groundY - c.h;
    const nx = Math.max(cx0, Math.min(sx, cx1));
    const ny = Math.max(cy0, Math.min(sy, cy1));
    const ddx = sx - nx, ddy = sy - ny;
    const rad = g.coinR + 5;
    if (ddx * ddx + ddy * ddy <= rad * rad) {
      c.taken = true;
      if (g.collected < CR_MAX_COINS) g.collected += 1;
      crSparkle(g, sx, sy);
      crFloat(g, sx, sy - 14, '+1', '#fde047');
      if (now - g.lastCoinSfx > 35) { g.lastCoinSfx = now; audio.sfx('pop'); }
    }
  }

  // 달릴 때 바닥 먼지 파티클
  g.dustAcc += dt;
  if (g.onGround && g.dustAcc > 0.085) {
    g.dustAcc = 0;
    g.particles.push({
      kind: 'dot', x: g.playerX - 4, y: g.y + ps - 2 + Math.random() * 2,
      vx: -g.speed * 0.4 - 20 - Math.random() * 40, vy: -12 - Math.random() * 26,
      r: 2 + Math.random() * 2.4, color: 'rgba(226,232,240,0.75)', life: 0.3, maxLife: 0.3, g: 20
    });
  }

  // 발판 bounce · 구슬 pulse 감쇠
  for (let i = 0; i < g.level.pads.length; i++) { const p = g.level.pads[i]; if (p.bounce > 0) p.bounce = Math.max(0, p.bounce - dt * 4.5); }
  for (let i = 0; i < g.level.orbs.length; i++) { const o = g.level.orbs[i]; if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 3.5); }
}

function crUpdateHud(g, el, elapsed) {
  const jumpH = Math.max(0, g.groundY - g.unit - g.y);
  el.dataset.coins = String(g.collected);
  el.dataset.stunned = g.stunned ? 'true' : 'false';
  el.dataset.state = g.stunned ? 'stunned' : (elapsed < 0 ? 'ready' : 'running');
  el.dataset.scroll = String(Math.round(g.scrollX));
  el.dataset.grounded = g.onGround ? 'true' : 'false';
  el.dataset.height = String(Math.round(jumpH));
  el.dataset.jumps = String(g.jumps);
  el.dataset.pads = String(g.padsHit);
  el.dataset.orbs = String(g.orbsHit);
  el.dataset.speed = String(Math.round(g.speed));
  const cEl = $('#coin-count'); if (cEl) cEl.textContent = String(g.collected);
  const remain = Math.max(0, Math.ceil((g.duration - elapsed) / 1000));
  $$('[data-mini-remain]').forEach(function (x) { x.textContent = String(remain); });
}

function tickCoinRunner(ts) {
  const g = S.coinGame;
  if (!g || g.done) return;
  const el = $('#coin-runner');
  if (!el || !g.canvas || !g.canvas.isConnected) {
    if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
    g.done = true;
    if (S.coinGame === g) S.coinGame = null;
    return;
  }
  const now = Date.now();
  const elapsed = now - g.startedAt;
  g.elapsed = elapsed;
  if (elapsed >= g.duration) { finishCoinRunner(); return; }
  if (!g.lastTs) g.lastTs = ts || now;
  const dtMs = Math.min(45, Math.max(1, (ts || g.lastTs) - g.lastTs));
  g.lastTs = ts || g.lastTs;
  const dt = dtMs / 1000;
  g.animT += dt;

  // 캔버스 크기 (회전·리사이즈 대응)
  const rect = g.canvas.getBoundingClientRect();
  g.w = Math.max(260, Math.round(rect.width || g.w));
  g.h = Math.max(180, Math.round(rect.height || g.h));
  g.groundY = g.h - Math.max(32, Math.round(g.h * CR_GROUND_RATIO));
  g.playerX = Math.max(46, Math.round(g.w * 0.14));
  g.dpr = Math.min(2, window.devicePixelRatio || 1);
  if (g.canvas.width !== Math.round(g.w * g.dpr) || g.canvas.height !== Math.round(g.h * g.dpr)) {
    g.canvas.width = Math.round(g.w * g.dpr);
    g.canvas.height = Math.round(g.h * g.dpr);
  }

  if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.2);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
  crUpdateParticles(g, dt);

  // 히트스톱(쨍그랑 직후 아주 짧은 정지 프레임)
  if (g.hitstop > 0) {
    g.hitstop -= dt;
    crUpdateHud(g, el, elapsed);
    crDrawCoinRunner(g);
    g.raf = requestAnimationFrame(tickCoinRunner);
    return;
  }

  if (elapsed >= 0 && !g.stunned) {
    const frac = clamp(elapsed / g.duration, 0, 1);
    g.speed = crRunSpeed(g.unit, frac);
    g.scrollX += g.speed * dt;
    crStepPhysics(g, dt, now);
  }

  crUpdateHud(g, el, elapsed);
  crDrawCoinRunner(g);
  g.raf = requestAnimationFrame(tickCoinRunner);
}

function crDrawCoinRunner(g) {
  const cv = g.canvas;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const w = g.w, h = g.h, U = g.unit, groundY = g.groundY, t = g.animT;
  ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (g.shake > 0) {
    const m = 9 * (g.shake / 0.34);
    ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
  }

  /* 1) 네온 아케이드 하늘 */
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#090e2b'); sky.addColorStop(0.45, '#132257'); sky.addColorStop(0.82, '#0e3f61'); sky.addColorStop(1, '#0c5670');
  ctx.fillStyle = sky; ctx.fillRect(-20, -20, w + 40, h + 40);
  // 반짝이는 별
  const starH = Math.max(60, groundY - U * 1.2);
  for (let i = 0; i < 26; i++) {
    const bx = ((i * 173.3 - g.scrollX * 0.05) % (w + 40) + (w + 40)) % (w + 40) - 20;
    const by = (i * 53.7) % starH + 6;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i * 1.7));
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = i % 3 === 0 ? '#a5f3fc' : (i % 3 === 1 ? '#f0abfc' : '#fef9c3');
    ctx.fillRect(bx, by, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
  // 원경 네온 능선 2겹 (패럴랙스)
  crNeonRidge(ctx, w, groundY, g.scrollX * 0.12, U * 2.2, 'rgba(56,189,248,0.20)', 'rgba(34,211,238,0.55)');
  crNeonRidge(ctx, w, groundY, g.scrollX * 0.26, U * 1.35, 'rgba(168,85,247,0.24)', 'rgba(232,121,249,0.55)');
  // 지평선 빛무리
  const hzGlow = ctx.createLinearGradient(0, groundY - U * 2.2, 0, groundY);
  hzGlow.addColorStop(0, 'rgba(34,211,238,0)'); hzGlow.addColorStop(1, 'rgba(34,211,238,0.30)');
  ctx.fillStyle = hzGlow; ctx.fillRect(0, groundY - U * 2.2, w, U * 2.2);

  /* 2) 청록 네온 격자 바닥 */
  const floorGrad = ctx.createLinearGradient(0, groundY, 0, h);
  floorGrad.addColorStop(0, '#0b3348'); floorGrad.addColorStop(1, '#051a28');
  ctx.fillStyle = floorGrad; ctx.fillRect(0, groundY, w, h - groundY);
  const step = Math.max(34, U * 1.15);
  const off = g.scrollX % step;
  ctx.strokeStyle = 'rgba(103,232,249,0.36)'; ctx.lineWidth = 1.5;
  for (let k = -1; k * step - off < w + step; k++) {
    const bx = k * step - off;
    const tx = w / 2 + (bx - w / 2) * 0.78;
    ctx.beginPath(); ctx.moveTo(tx, groundY); ctx.lineTo(bx, h); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(103,232,249,0.24)';
  for (let i = 0; i < 4; i++) {
    const fy = groundY + (h - groundY) * Math.pow((i + 1) / 4, 1.5);
    ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w, fy); ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(34,211,238,0.9)'; ctx.shadowBlur = 12;
  ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(w, groundY); ctx.stroke();
  ctx.restore();

  /* 3) 벽 (네온 블록 · 윗면 착지 OK) */
  for (let i = 0; i < g.level.walls.length; i++) {
    const wall = g.level.walls[i];
    const sx = wall.x - g.scrollX;
    if (sx > w + 60 || sx + wall.w < -60) continue;
    const topY = groundY - wall.top;
    ctx.save();
    ctx.shadowColor = 'rgba(34,211,238,0.65)'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#15164a'; ctx.fillRect(sx, topY, wall.w, wall.h);
    ctx.shadowBlur = 0;
    const wg = ctx.createLinearGradient(0, topY, 0, topY + wall.h);
    wg.addColorStop(0, 'rgba(99,102,241,0.55)'); wg.addColorStop(0.25, 'rgba(30,27,75,0.10)'); wg.addColorStop(1, 'rgba(8,47,73,0.35)');
    ctx.fillStyle = wg; ctx.fillRect(sx, topY, wall.w, wall.h);
    ctx.fillStyle = '#22d3ee'; ctx.fillRect(sx, topY, wall.w, Math.min(9, U * 0.22));
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(sx + 3, topY + 2, Math.max(0, wall.w - 6), 2.4);
    ctx.strokeStyle = 'rgba(103,232,249,0.28)'; ctx.lineWidth = 2;
    for (let y = topY + 16; y < topY + wall.h - 6; y += 16) { ctx.beginPath(); ctx.moveTo(sx + 5, y); ctx.lineTo(sx + wall.w - 5, y); ctx.stroke(); }
    ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2.2; ctx.strokeRect(sx + 1, topY + 1, wall.w - 2, wall.h - 2);
    ctx.restore();
  }

  /* 4) 초록 자동 점프 발판 (통! 스프링) */
  for (let i = 0; i < g.level.pads.length; i++) {
    const p = g.level.pads[i];
    const sx = p.x - g.scrollX;
    if (sx > w + 50 || sx + p.w < -50) continue;
    const baseY = groundY - p.base;
    const cx = sx + p.w * 0.5;
    const bounceLift = p.bounce > 0 ? Math.sin(p.bounce * Math.PI) * 8 : 0;
    const ph = p.h + bounceLift;
    const yTop = baseY - ph;
    const rayAlpha = p.used ? 0.25 : (0.55 + 0.35 * Math.sin(t * 8));
    ctx.save();
    ctx.strokeStyle = 'rgba(134,239,172,' + rayAlpha.toFixed(2) + ')'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let k = -2; k <= 2; k++) {
      const rx = cx + k * (p.w * 0.17);
      const lift = ((t * 28 + (k + 2) * 9) % 16);
      ctx.beginPath(); ctx.moveTo(rx, yTop - 2); ctx.lineTo(rx, yTop - 8 - lift * 0.55); ctx.stroke();
    }
    const pg = ctx.createLinearGradient(sx, yTop, sx, baseY);
    pg.addColorStop(0, '#bbf7d0'); pg.addColorStop(0.5, '#22c55e'); pg.addColorStop(1, '#15803d');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.moveTo(sx, baseY); ctx.quadraticCurveTo(cx, yTop - ph * 0.55, sx + p.w, baseY); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(cx - p.w * 0.16, yTop + ph * 0.28, p.w * 0.14, ph * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* 5) 가시 △ (날카롭고 깔끔한 아케이드 감각 + 반짝 하이라이트) */
  for (let i = 0; i < g.level.spikes.length; i++) {
    const s = g.level.spikes[i];
    const sx = s.x - g.scrollX;
    if (sx > w + 40 || sx + s.w < -40) continue;
    const baseY = groundY - s.base, topY = baseY - s.h;
    ctx.save();
    ctx.shadowColor = 'rgba(251,113,133,0.7)'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(sx, baseY); ctx.lineTo(sx + s.w * 0.5, topY); ctx.lineTo(sx + s.w, baseY); ctx.closePath();
    const sg = ctx.createLinearGradient(sx, topY, sx + s.w, baseY);
    sg.addColorStop(0, '#fff1f2'); sg.addColorStop(0.35, '#fb7185'); sg.addColorStop(1, '#be123c');
    ctx.fillStyle = sg; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + s.w * 0.5, topY + 5); ctx.lineTo(sx + s.w * 0.31, baseY - 4); ctx.lineTo(sx + s.w * 0.5, baseY - 4); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    const tw = 0.5 + 0.5 * Math.sin(t * 6 + s.x * 0.02);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * tw).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(sx + s.w * 0.5, topY + 8, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* 6) 노랑 더블 점프 구슬 */
  for (let i = 0; i < g.level.orbs.length; i++) {
    const o = g.level.orbs[i];
    const sx = o.x - g.scrollX;
    if (sx > w + 60 || sx < -60) continue;
    const sy = groundY - o.h;
    ctx.save();
    ctx.translate(sx, sy);
    const pcx = g.playerX + U * 0.5, pcy = g.y + U * 0.5;
    const inRange = !o.used && !g.stunned && Math.hypot(pcx - sx, pcy - sy) <= (o.r + U * 0.62);
    const pulseScale = 1 + (o.pulse > 0 ? Math.sin(o.pulse * Math.PI) * 0.45 : (inRange ? 0.16 : 0.06 * Math.sin(t * 6)));
    ctx.scale(pulseScale, pulseScale);
    ctx.globalAlpha = o.used ? 0.32 : 1;
    if (!o.used) {
      const glow = ctx.createRadialGradient(0, 0, o.r * 0.2, 0, 0, o.r * (inRange ? 2.0 : 1.55));
      glow.addColorStop(0, inRange ? 'rgba(254,240,138,0.85)' : 'rgba(253,224,71,0.45)');
      glow.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, o.r * (inRange ? 2.0 : 1.55), 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); ctx.rotate(t * (inRange ? 3.5 : 1.4));
    ctx.strokeStyle = inRange ? '#fef9c3' : '#fde047'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const a = (Math.PI * 2 * k) / 10;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * o.r * 0.92, Math.sin(a) * o.r * 0.92); ctx.lineTo(Math.cos(a) * o.r * 1.32, Math.sin(a) * o.r * 1.32); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.25, 0, Math.PI * 2); ctx.fill();
    if (!o.used) {
      ctx.fillStyle = '#713f12'; ctx.font = '900 ' + Math.round(o.r * 0.72) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('2', 0, 1);
    }
    ctx.restore();
  }

  /* 7) 황금 코인 (별 마크 · 특수문자 ₩ 없음) */
  const cr = g.coinR;
  for (let i = 0; i < g.level.coins.length; i++) {
    const c = g.level.coins[i];
    if (c.taken) continue;
    const sx = c.x - g.scrollX;
    if (sx < -30 || sx > w + 30) continue;
    const sy = groundY - c.h;
    const shim = 0.86 + 0.14 * Math.cos(t * 5 + c.x * 0.02);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(shim, 1);
    ctx.shadowColor = 'rgba(253,224,71,0.75)'; ctx.shadowBlur = 10;
    const cg = ctx.createRadialGradient(-cr * 0.3, -cr * 0.35, cr * 0.15, 0, 0, cr);
    cg.addColorStop(0, '#fffbe0'); cg.addColorStop(0.55, '#ffd43b'); cg.addColorStop(1, '#f59e0b');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, cr * 0.68, 0, Math.PI * 2); ctx.stroke();
    crStarPath(ctx, 0, cr * 0.06, cr * 0.5, cr * 0.22);
    ctx.fillStyle = '#fff7cc'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(-cr * 0.42, -cr * 0.45, cr * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* 8) 플레이어 — 아이의 2D 캐릭터 아바타 (바운스 · stretch · squash · 회전) */
  if (!g.stunned) {
    const ps = U;
    const cx = g.playerX + ps * 0.5;
    const bob = g.onGround ? Math.sin(t * 15) * ps * 0.055 : 0; // 달릴 때 통통 바운스
    const cy = g.y + ps * 0.5 + bob;
    const heightAbove = Math.max(0, groundY - (g.y + ps));
    const shAlpha = Math.max(0.08, 0.28 - heightAbove / (ps * 14));
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,' + shAlpha.toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(cx, groundY + 4, Math.max(10, ps * 0.42 - heightAbove * 0.08), 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(g.rot + (g.onGround ? (g.tilt || 0) : 0));
    ctx.scale(g.scaleX, g.scaleY);
    ctx.shadowColor = g.avatarColor.ring + 'aa'; ctx.shadowBlur = 16;
    if (g.avatarReady && g.avatarImg) {
      const ds = ps * 1.2;
      ctx.drawImage(g.avatarImg, -ds / 2, -ds / 2, ds, ds);
    } else {
      ctx.fillStyle = g.avatarColor.bg; ctx.beginPath(); ctx.arc(0, 0, ps * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = g.avatarColor.ring; ctx.stroke();
    }
    ctx.restore();
  } else {
    // 쨍그랑 스턴: 별 빙글빙글
    const sx = g.shardX, sy = g.shardY;
    ctx.save();
    ctx.font = '900 ' + Math.round(U * 0.5) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const a = t * 5.2;
    for (let i = 0; i < 3; i++) {
      const ang = a + (i * Math.PI * 2) / 3;
      ctx.fillStyle = i === 1 ? '#fef08a' : '#fde047';
      ctx.fillText('★', sx + Math.cos(ang) * U * 0.62, sy - U * 0.35 + Math.sin(ang) * U * 0.24);
    }
    ctx.restore();
  }

  /* 9) 파티클 (먼지 · 반짝 · 파편) + 떠오르는 글자 */
  for (let i = 0; i < g.particles.length; i++) {
    const p = g.particles[i];
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save(); ctx.globalAlpha = a;
    if (p.kind === 'dot') {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'shard') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.72, p.r * 0.45); ctx.lineTo(-p.r * 0.55, p.r * 0.8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.3; ctx.stroke();
    } else if (p.kind === 'diamond') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.65, 0); ctx.lineTo(0, p.r); ctx.lineTo(-p.r * 0.65, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < g.floaters.length; i++) {
    const f = g.floaters[i];
    const a = Math.max(0, f.t / f.life);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = '900 ' + Math.round(U * 0.42) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,15,40,0.85)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color || '#fde047'; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  /* 10) 충돌 섬광 */
  if (g.flash > 0) {
    ctx.fillStyle = 'rgba(224,242,254,' + (g.flash * 0.55).toFixed(3) + ')';
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }
  ctx.restore();
}
function finishCoinRunner() {
  const g = S.coinGame;
  if (!g) return;
  g.done = true;
  try { cancelAnimationFrame(g.raf); } catch (e) {}
  if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
  const coins = clamp(Math.round(g.collected), 0, CR_MAX_COINS);
  const payload = { key: g.key, coins: coins, stunned: !!g.stunned, doubled: !!g.doubled, at: Date.now(), name: S.name };
  S.coinGame = null;
  S.miniDoneKey = g.key;
  S.miniLocal = payload;
  if (S.pin && S.playerId) {
    try { adapter.set(S.pin, 'mini/' + g.key + '/' + S.playerId, coinResultString({ coins: coins, stunned: !!g.stunned, doubled: !!g.doubled, at: payload.at, name: S.name })).catch(function (e) { console.warn('코인 결과 저장 실패', e); }); } catch (e) { console.warn(e); }
  }
  renderCoinRunnerDone(S.room, g.key, payload);
}
function renderCoinRunnerDone(room, key, payload) {
  const root = $('#student-root');
  if (!root) return;
  let p = payload;
  if (!p) {
    const m = parseMiniResult(room && room.mini && room.mini[key] && room.mini[key][S.playerId]);
    p = m && m.kind === 'coin' ? { key: key, coins: clamp(Math.round(Number(m.coins) || 0), 0, 60), stunned: !!m.stunned, doubled: !!m.doubled } : { key: key, coins: 0, stunned: false, doubled: false };
  }
  const coins = clamp(Math.round(Number(p.coins) || 0), 0, 60);
  const doubled = !!p.doubled;
  const boost = Math.min(COIN_MAX_BOOST, coins * (doubled ? 2 : 1) * COIN_BOOST_PER);
  root.innerHTML = miniShellHTML(room || S.room || {}, 'coin',
    '<div class="mini-done" id="coin-done" data-coins="' + coins + '" data-doubled="' + (doubled ? 'true' : 'false') + '" data-stunned="' + (p.stunned ? 'true' : 'false') + '">' +
    '<div class="mini-done-emoji" aria-hidden="true">' + (p.stunned ? '💫' : '🪙') + '</div>' +
    '<h2>' + (p.stunned ? '가시에 걸렸지만 ' : '') + '코인 ' + coins + '개 획득!</h2>' +
    '<p>' + (doubled ? '🪙×2 코인 2배 적용! ' : '') + '부스터 <b>+' + boost + '%</b> 적립!</p>' +
    '<p class="mini-wait-note" id="mini-wait-note">다음 문제 준비 중… 선생님이 넘기면 이어져요.</p>' +
    '</div>');
  startMiniCountdown(room || S.room || {}, key);
}