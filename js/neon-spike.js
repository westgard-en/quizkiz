'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.7.0 · js/neon-spike.js — 🐸 「사막비개구리 런」 순수 코드 네온 벡터 리스킨
   ───────────────────────────────────────────────────────────────────
   · 승인 시안: downloads/rainfrog-pure-vector-mockup.png — Canvas 2D 벡터 도형만(이미지·WebP 0).
   · 엔진(spike-runner.js)의 물리·히트박스·난이도·6테마 구조는 그대로 두고,
     그리기(spDrawBasic · spDrawWall · spDrawPad · spDrawOrb · spDrawCoins · spDrawAvatar)만 교체해요.
   · 주인공: 통통 네모 사막비개구리(둥근 네모 몸 · 주근깨 점 · 크림 배 · 반짝 동그란 눈 · 삐죽 입 · 짧은 다리 · 크림 네온 테두리)
     점프/착지 시 스쿼시&스트레치(g.scaleX/scaleY) 그대로 반영.
   · 장애물: 빛나는 네온 초록 사구아로 선인장(팔 여러 개 + 은은한 글로우)
   · 벽: 바닥선(groundY)에 딱 맞춘 빛나는 사암/사막 상자 블록
   · 점프대: 위쪽 화살표(^)가 빛나는 청록 사막 덤불 스프링
   · 점프 오브: 빛나는 고리 안의 물방울 오브
   · 배경: 6가지 사막 시간대 팔레트(노을 사막 기본 · 별빛 오아시스 밤 · 새벽 메사 · 신기루 청록 · 협곡 황금 · 라벤더 사구)
     + 겹겹의 부드러운 곡선 모래언덕 실루엣 + 지평선 해/달 글로우
   ═══════════════════════════════════════════════════════════════════ */

/* ── 6가지 사막 테마 (시간대) ───────────────────────────────────────── */
const DESERT_THEMES = [
  { id:'sunset', name:'노을 사막',
    skyTop:'#2a1546', skyMid:'#7a2d68', skyBot:'#f2834e', horizonGlow:'rgba(255,214,140,0.55)',
    celestial:'sun', celestialColor:'#ffe8a6', celestialGlow:'rgba(255,214,120,0.55)', deco:'stars',
    starColor:'#ffeccc',
    dune1:'#5c2347', dune2:'#8f3d4c', dune3:'#c4664a',
    groundTop:'#f4b25b', groundLine:'#ffeaa8', groundBody:'#3a1a2a', groundDeep:'#281020', groundMark:'#7a3f45',
    cactusBody:'#27b673', cactusLight:'#8effc4', cactusDark:'#0c5a3a', cactusGlow:'rgba(110,255,170,0.75)', cactusFlower:'#ffd0e0',
    crateTop:'#f2b76f', crateBody:'#a85c2e', crateDark:'#5f2e17', crateEdge:'#ffe3ad', crateGlow:'rgba(255,214,140,0.55)',
    padBody:'#19b5ae', padLight:'#8ffff2', padDark:'#0a6468', padGlow:'rgba(100,245,235,0.7)',
    orbGlow:'rgba(120,240,255,0.85)', orbRing:'#a8f8ff', orbDrop:'#35cdea', orbCore:'#e2fdff',
    coin1:'#fff6d0', coin2:'#ffd24a', coin3:'#e08a12', coinRim:'#7a4a10', glowHero:'rgba(255,230,170,0.85)' },
  { id:'night', name:'별빛 오아시스 밤',
    skyTop:'#081226', skyMid:'#122a52', skyBot:'#2a5f86', horizonGlow:'rgba(140,230,255,0.4)',
    celestial:'moon', celestialColor:'#eef7ff', celestialGlow:'rgba(190,230,255,0.5)', deco:'stars',
    starColor:'#eaf4ff',
    dune1:'#0e2440', dune2:'#173a5c', dune3:'#21587a',
    groundTop:'#4fd0c0', groundLine:'#c9fff4', groundBody:'#081b2c', groundDeep:'#04101c', groundMark:'#1b4c5c',
    cactusBody:'#1fa98c', cactusLight:'#7fffe0', cactusDark:'#0a4f42', cactusGlow:'rgba(90,255,220,0.7)', cactusFlower:'#ffe28a',
    crateTop:'#4f7fa6', crateBody:'#254a6e', crateDark:'#0f2740', crateEdge:'#bfeaff', crateGlow:'rgba(140,220,255,0.55)',
    padBody:'#1a86c9', padLight:'#8fe6ff', padDark:'#0a446e', padGlow:'rgba(120,210,255,0.7)',
    orbGlow:'rgba(120,240,255,0.9)', orbRing:'#a8f8ff', orbDrop:'#35cdea', orbCore:'#e2fdff',
    coin1:'#fffbe0', coin2:'#ffe07a', coin3:'#d69a1e', coinRim:'#6e4708', glowHero:'rgba(180,240,255,0.8)' },
  { id:'dawn', name:'새벽 메사',
    skyTop:'#3b2a6e', skyMid:'#b4568a', skyBot:'#ffb98a', horizonGlow:'rgba(255,235,200,0.5)',
    celestial:'sun', celestialColor:'#fff0c9', celestialGlow:'rgba(255,215,170,0.5)', deco:'stars',
    starColor:'#fff1e6',
    dune1:'#7a4a7a', dune2:'#b06a78', dune3:'#e0957a',
    groundTop:'#ffc98a', groundLine:'#fff3d6', groundBody:'#4a2a3e', groundDeep:'#331a2c', groundMark:'#8a5a5a',
    cactusBody:'#35b28a', cactusLight:'#a0ffd6', cactusDark:'#0f5e48', cactusGlow:'rgba(130,255,200,0.7)', cactusFlower:'#fff0a8',
    crateTop:'#ffcf9a', crateBody:'#b56e48', crateDark:'#6b3a24', crateEdge:'#fff0d6', crateGlow:'rgba(255,230,190,0.55)',
    padBody:'#2aa8b8', padLight:'#9cf2ff', padDark:'#0f5e6e', padGlow:'rgba(140,230,255,0.7)',
    orbGlow:'rgba(150,235,255,0.85)', orbRing:'#b8f4ff', orbDrop:'#42c8ea', orbCore:'#e8fdff',
    coin1:'#fffbe8', coin2:'#ffd86a', coin3:'#dc8f28', coinRim:'#7a4a14', glowHero:'rgba(255,240,210,0.85)' },
  { id:'mirage', name:'신기루 청록',
    skyTop:'#0d454c', skyMid:'#1f8a86', skyBot:'#8fe6c8', horizonGlow:'rgba(220,255,240,0.45)',
    celestial:'sun', celestialColor:'#f2fff2', celestialGlow:'rgba(180,255,230,0.5)', deco:'stars',
    starColor:'#eafff4',
    dune1:'#155e63', dune2:'#23817c', dune3:'#3aa891',
    groundTop:'#7df0c4', groundLine:'#e0fff4', groundBody:'#0d3a3e', groundDeep:'#07262a', groundMark:'#2a7a78',
    cactusBody:'#3fcf86', cactusLight:'#b0ffd0', cactusDark:'#12633f', cactusGlow:'rgba(150,255,190,0.75)', cactusFlower:'#ffe8f0',
    crateTop:'#9ce6cf', crateBody:'#2e8f84', crateDark:'#145a56', crateEdge:'#e0fff6', crateGlow:'rgba(180,255,240,0.55)',
    padBody:'#1aa9c9', padLight:'#9cf4ff', padDark:'#0a5e78', padGlow:'rgba(140,240,255,0.75)',
    orbGlow:'rgba(150,245,255,0.85)', orbRing:'#c0f9ff', orbDrop:'#3ccbe8', orbCore:'#e8feff',
    coin1:'#fffbe6', coin2:'#ffe070', coin3:'#dd9820', coinRim:'#7a4d10', glowHero:'rgba(230,255,240,0.85)' },
  { id:'canyon', name:'협곡 황금',
    skyTop:'#3a1d10', skyMid:'#9a4a16', skyBot:'#ffc04a', horizonGlow:'rgba(255,235,160,0.55)',
    celestial:'sun', celestialColor:'#fff6cf', celestialGlow:'rgba(255,225,120,0.55)', deco:'stars',
    starColor:'#fff2cc',
    dune1:'#6b2d16', dune2:'#a24d1c', dune3:'#d47a2a',
    groundTop:'#ffd257', groundLine:'#fff6c4', groundBody:'#4f2410', groundDeep:'#33160a', groundMark:'#8a4a1e',
    cactusBody:'#34c26c', cactusLight:'#b8ffb0', cactusDark:'#146030', cactusGlow:'rgba(160,255,150,0.7)', cactusFlower:'#ffd8e8',
    crateTop:'#ffd27a', crateBody:'#b86a22', crateDark:'#6b380e', crateEdge:'#fff0bc', crateGlow:'rgba(255,220,130,0.55)',
    padBody:'#12b2a2', padLight:'#8ffff0', padDark:'#065e5a', padGlow:'rgba(100,245,225,0.7)',
    orbGlow:'rgba(140,245,255,0.85)', orbRing:'#b4f8ff', orbDrop:'#38c8e6', orbCore:'#e6fdff',
    coin1:'#fffbe0', coin2:'#ffd94a', coin3:'#e08a12', coinRim:'#7a460c', glowHero:'rgba(255,240,190,0.85)' },
  { id:'lavender', name:'라벤더 사구',
    skyTop:'#241046', skyMid:'#6a3aa6', skyBot:'#e0a2e8', horizonGlow:'rgba(255,225,250,0.45)',
    celestial:'sun', celestialColor:'#fff0d0', celestialGlow:'rgba(255,205,170,0.5)', deco:'stars',
    starColor:'#fff0ff',
    dune1:'#3f2172', dune2:'#6a3d96', dune3:'#9a63b8',
    groundTop:'#e2a2f0', groundLine:'#fbe6ff', groundBody:'#2a1846', groundDeep:'#1a0e30', groundMark:'#6a4a8a',
    cactusBody:'#2fc48e', cactusLight:'#a0ffd6', cactusDark:'#0e5e42', cactusGlow:'rgba(130,255,205,0.7)', cactusFlower:'#ffe0f4',
    crateTop:'#d9a6f0', crateBody:'#6a4396', crateDark:'#3a2160', crateEdge:'#fbe9ff', crateGlow:'rgba(235,200,255,0.55)',
    padBody:'#1fb0c9', padLight:'#98f2ff', padDark:'#0a5e78', padGlow:'rgba(130,235,255,0.7)',
    orbGlow:'rgba(150,240,255,0.85)', orbRing:'#b8f6ff', orbDrop:'#3ecbe8', orbCore:'#e8fdff',
    coin1:'#fffbe8', coin2:'#ffd96a', coin3:'#dc9128', coinRim:'#784812', glowHero:'rgba(255,235,255,0.85)' }
];

/* 첫 판 기본 = 노을 사막(인덱스 0) · 같은 테마가 연달아 나오지 않게 무작위 선택 */
let desertLast = -1;
function desertTheme(g) {
  if (!g.theme) {
    let i = Math.floor(Math.random() * DESERT_THEMES.length);
    if (i === desertLast) i = (i + 1) % DESERT_THEMES.length;
    desertLast = i;
    g.theme = DESERT_THEMES[i];
  }
  return g.theme;
}
/* 옛 이름 호환(다른 파일이 부를 수 있어요) */
function neonTheme(g) { return desertTheme(g); }

/* ── 공통 캔버스 도우미 ─────────────────────────────────────────────── */
function dsRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
function dsGlow(ctx, color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur; }
function dsNoGlow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }

/* ── 바닥(모래) 아래 점선 장식 ──────────────────────────────────────── */
function dsDrawGround(ctx, th, g, w, h, gy, U) {
  const grad = ctx.createLinearGradient(0, gy, 0, h);
  grad.addColorStop(0, th.groundBody);
  grad.addColorStop(1, th.groundDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, gy, w, h - gy);
  /* 지평선 네온 라인 */
  ctx.save();
  dsGlow(ctx, th.groundLine, 14);
  ctx.fillStyle = th.groundLine;
  ctx.fillRect(0, gy - 1, w, 4);
  ctx.restore();
  ctx.fillStyle = th.groundTop;
  ctx.fillRect(0, gy + 3, w, 5);
  /* 모래 바닥 짧은 점선 (스크롤) */
  const gap = U * 1.35, off = (g.scrollX * 0.85) % gap;
  ctx.fillStyle = th.groundMark;
  for (let x = -off; x < w + gap; x += gap) {
    dsRoundRect(ctx, x, gy + 16, U * 0.44, 3.5, 2); ctx.fill();
    dsRoundRect(ctx, x + gap * 0.52, gy + 27, U * 0.26, 3, 1.5); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = -((g.scrollX * 1.4) % (U * 2.4)); x < w + U * 2.4; x += U * 2.4) {
    ctx.beginPath(); ctx.arc(x, gy + 42, 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

/* ── 배경: 사막 시간대 하늘 + 해/달 + 겹겹 모래언덕 ─────────────────── */
function dsDrawSky(ctx, th, g, w, h, gy, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, th.skyTop); sky.addColorStop(0.55, th.skyMid); sky.addColorStop(1, th.skyBot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  /* 별 */
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const x = ((i * 97.3 - g.scrollX * 0.04) % (w + 20) + (w + 20)) % (w + 20) - 10;
    const y = ((i * 53.7) % Math.max(40, gy * 0.62)) + 8;
    const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7);
    ctx.globalAlpha = (i % 5 === 0 ? 0.85 : 0.45) * tw;
    ctx.fillStyle = th.starColor;
    ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 2.1 : 1.25, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  /* 해 / 달 — 지평선 언덕 뒤로 반쯤 걸쳐 */
  const cx = w * 0.62, cy = gy - h * 0.085, R = Math.max(34, Math.min(78, h * 0.1));
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, R * 0.35, cx, cy, R * 2.7);
  halo.addColorStop(0, th.celestialGlow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, R * 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = th.celestialColor;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  if (th.celestial === 'moon') {
    ctx.fillStyle = th.skyMid;
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(cx + R * 0.42, cy - R * 0.22, R * 0.86, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  /* 수평선 글로우 */
  const glow = ctx.createLinearGradient(0, gy - h * 0.34, 0, gy);
  glow.addColorStop(0, 'rgba(0,0,0,0)'); glow.addColorStop(1, th.horizonGlow);
  ctx.fillStyle = glow; ctx.fillRect(0, gy - h * 0.34, w, h * 0.34);
  /* 곡선 모래언덕 3겹 (먼 산 → 가까운 산) */
  const layers = [
    { color: th.dune1, amp: Math.min(h * 0.085, 74), base: gy - h * 0.045, freq: 150, par: 0.10, ph: 0.4 },
    { color: th.dune2, amp: Math.min(h * 0.075, 62), base: gy - h * 0.018, freq: 118, par: 0.22, ph: 2.1 },
    { color: th.dune3, amp: Math.min(h * 0.06, 50), base: gy + 6, freq: 92, par: 0.38, ph: 4.0 }
  ];
  layers.forEach(function (L) {
    ctx.fillStyle = L.color;
    ctx.beginPath();
    ctx.moveTo(0, gy + 4);
    for (let x = 0; x <= w + 10; x += 10) {
      const u = (x + g.scrollX * L.par) / L.freq + L.ph;
      const y = L.base - L.amp * (0.55 + 0.45 * Math.sin(u)) - L.amp * 0.22 * Math.sin(u * 2.3 + 1.1);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 10, gy + 4);
    ctx.closePath(); ctx.fill();
  });
}

/* ── 벽: 빛나는 사암 / 사막 상자 블록 ───────────────────────────────── */
function spDrawWall(ctx, th, wl, sx) {
  const x = sx, y = wl.y, w = wl.w, h = wl.h;
  if (w < 2 || h < 2) return;
  ctx.save();
  /* 바깥 네온 글로우 */
  dsGlow(ctx, th.crateGlow, 10);
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, th.crateTop); body.addColorStop(0.5, th.crateBody); body.addColorStop(1, th.crateDark);
  ctx.fillStyle = body;
  dsRoundRect(ctx, x, y, w, h, Math.min(8, w * 0.12, h * 0.14)); ctx.fill();
  dsNoGlow(ctx);
  /* 상자 테두리 + 안쪽 판 */
  ctx.strokeStyle = th.crateEdge; ctx.lineWidth = 2.4;
  dsRoundRect(ctx, x + 1.2, y + 1.2, w - 2.4, h - 2.4, Math.min(7, w * 0.1, h * 0.12)); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.6;
  if (w > 20 && h > 20) {
    dsRoundRect(ctx, x + 6, y + 8, w - 12, h - 14, 4); ctx.stroke();
    /* 나무 결 / 벽돌 가로줄 */
    ctx.beginPath();
    const midY = y + h * 0.42;
    ctx.moveTo(x + 6, midY); ctx.lineTo(x + w - 6, midY);
    if (h > 42) { ctx.moveTo(x + w * 0.5, y + 8); ctx.lineTo(x + w * 0.5, midY); }
    ctx.stroke();
  }
  /* 위쪽 하이라이트 */
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  dsRoundRect(ctx, x + 5, y + 3.5, Math.max(0, w - 10), 3, 1.5); ctx.fill();
  /* 모서리 못 4개 */
  ctx.fillStyle = th.crateEdge;
  [[0.16, 0.16], [0.84, 0.16], [0.16, 0.84], [0.84, 0.84]].forEach(function (p) {
    if (w > 26 && h > 26) { ctx.beginPath(); ctx.arc(x + w * p[0], y + h * p[1], 1.6, 0, Math.PI * 2); ctx.fill(); }
  });
  ctx.restore();
}

/* ── 점프대: 화살표(^)가 빛나는 청록 사막 덤불 스프링 ───────────────── */
function spDrawPad(ctx, pad, sx, t, th) {
  th = th || (DESERT_THEMES[0]);
  const cx = sx + pad.w * 0.5;
  const bounceLift = pad.bounce > 0 ? Math.sin(pad.bounce * Math.PI) * 7 : 0;
  const bh = Math.max(pad.h * 2.0, 14) - bounceLift;
  const bw = pad.w * 0.96;
  const by = pad.y;
  ctx.save();
  if (!pad.used) { dsGlow(ctx, th.padGlow, 16); } else { ctx.globalAlpha = 0.55; }
  /* 덤불 몸통 — 둥근 이파리 봉우리 5개 */
  const grad = ctx.createLinearGradient(0, by - bh, 0, by);
  grad.addColorStop(0, th.padLight); grad.addColorStop(0.5, th.padBody); grad.addColorStop(1, th.padDark);
  ctx.fillStyle = grad;
  const bumps = [[-0.34, 0.62, 0.30], [-0.16, 0.86, 0.30], [0.04, 0.98, 0.34], [0.24, 0.84, 0.30], [0.40, 0.60, 0.26]];
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.5, by);
  bumps.forEach(function (b) {
    const bx = cx + bw * b[0], br = bw * b[2], top = by - bh * b[1];
    ctx.quadraticCurveTo(bx - br, top - br * 0.2, bx, top);
    ctx.quadraticCurveTo(bx + br, top - br * 0.2, bx + br * 0.9, by - bh * Math.min(0.5, b[1] * 0.55));
  });
  ctx.lineTo(cx + bw * 0.5, by);
  ctx.closePath(); ctx.fill();
  dsNoGlow(ctx);
  ctx.strokeStyle = th.padDark; ctx.lineWidth = 2;
  ctx.stroke();
  /* 위쪽 화살표 ^ 글로우 */
  if (!pad.used) {
    ctx.save();
    dsGlow(ctx, th.padLight, 12);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2.6, pad.w * 0.09);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const cxm = cx, cym = by - bh * 0.46, aw = pad.w * 0.17;
    ctx.beginPath(); ctx.moveTo(cxm - aw, cym + aw * 0.7); ctx.lineTo(cxm, cym - aw * 0.45); ctx.lineTo(cxm + aw, cym + aw * 0.7); ctx.stroke();
    ctx.strokeStyle = th.padLight; ctx.lineWidth = Math.max(1.4, pad.w * 0.05);
    ctx.beginPath(); ctx.moveTo(cxm - aw * 0.7, cym + aw * 1.55); ctx.lineTo(cxm, cym + aw * 0.45); ctx.lineTo(cxm + aw * 0.7, cym + aw * 1.55); ctx.stroke();
    ctx.restore();
    /* 위로 떠오르는 작은 빛 점 */
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.6 + i * 0.37) % 1;
      ctx.globalAlpha = (1 - ph) * 0.7;
      ctx.fillStyle = th.padLight;
      ctx.beginPath(); ctx.arc(cx + (i - 1) * pad.w * 0.22, by - bh - 6 - ph * 18, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/* ── 점프 오브: 빛나는 고리 안의 물방울 오브 ───────────────────────── */
function spDrawOrb(ctx, o, g, px, py, U, t, th) {
  th = th || DESERT_THEMES[0];
  const ox = o.x - g.scrollX, oy = o.y, r = o.r;
  const cx = px + U * 0.5, cy = py + U * 0.5;
  const inRange = !o.used && Math.hypot(cx - ox, cy - oy) <= (r + U * 0.62);
  const pulseScale = 1 + (o.pulse > 0 ? Math.sin(o.pulse * Math.PI) * 0.4 : (inRange ? 0.14 : 0.05 * Math.sin(t * 5)));
  ctx.save();
  ctx.translate(ox, oy); ctx.scale(pulseScale, pulseScale);
  ctx.globalAlpha = o.used ? 0.3 : 1;
  if (!o.used) {
    const reach = r * (inRange ? 1.95 : 1.5);
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, reach);
    glow.addColorStop(0, th.orbGlow); glow.addColorStop(1, 'rgba(120,240,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, reach, 0, Math.PI * 2); ctx.fill();
  }
  /* 바깥 고리 (글로우) */
  ctx.save();
  dsGlow(ctx, th.orbGlow, inRange ? 18 : 10);
  ctx.strokeStyle = th.orbRing; ctx.lineWidth = Math.max(2.4, r * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.stroke();
  dsNoGlow(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  /* 고리 위를 도는 작은 별 4개 */
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const a = t * (inRange ? 2.6 : 1.1) + i * Math.PI / 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, Math.max(1.4, r * 0.075), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  /* 물방울 몸통 */
  const dr = r * 0.62;
  ctx.save();
  ctx.translate(0, dr * 0.04);
  const dg = ctx.createLinearGradient(0, -dr * 1.2, 0, dr);
  dg.addColorStop(0, th.orbCore); dg.addColorStop(0.55, th.orbDrop); dg.addColorStop(1, '#0f7fb0');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(0, -dr * 1.18);
  ctx.bezierCurveTo(dr * 0.55, -dr * 0.48, dr * 1.02, -dr * 0.02, dr * 0.94, dr * 0.38);
  ctx.bezierCurveTo(dr * 0.86, dr * 0.86, dr * 0.42, dr * 1.02, 0, dr * 1.02);
  ctx.bezierCurveTo(-dr * 0.42, dr * 1.02, -dr * 0.86, dr * 0.86, -dr * 0.94, dr * 0.38);
  ctx.bezierCurveTo(-dr * 1.02, -dr * 0.02, -dr * 0.55, -dr * 0.48, 0, -dr * 1.18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.2, r * 0.06); ctx.stroke();
  /* 하이라이트 */
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(-dr * 0.32, dr * 0.12, dr * 0.2, dr * 0.32, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

/* ── 코인: 반짝이는 황금 태양 코인 ──────────────────────────────────── */
function spDrawCoinOne(ctx, x, y, r, th, t, seed) {
  ctx.save();
  ctx.translate(x, y);
  const shim = 0.86 + 0.14 * Math.cos(t * 5 + seed);
  ctx.scale(shim, 1);
  dsGlow(ctx, 'rgba(255,214,90,0.65)', 10);
  const cg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r);
  cg.addColorStop(0, th.coin1); cg.addColorStop(0.55, th.coin2); cg.addColorStop(1, th.coin3);
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  dsNoGlow(ctx);
  ctx.strokeStyle = th.coinRim; ctx.lineWidth = Math.max(1.6, r * 0.16);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.32, r * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
spDrawCoins = function (ctx, g, absoluteY) {
  const t = g.animT;
  const th = desertTheme(g);
  const r = g.U * 0.3;
  for (let i = 0; i < g.coins.length; i++) {
    const c = g.coins[i];
    if (c.taken) continue;
    const x = c.x - g.scrollX;
    if (x < -r * 1.8 || x > g.w + r * 1.8) continue;
    spDrawCoinOne(ctx, x, absoluteY ? c.y : (g.groundY - c.h), r, th, t, c.x * 0.02);
  }
};

/* ── 장애물: 빛나는 네온 사구아로 선인장 ───────────────────────────── */
function dsCactus(ctx, sx, by, w, h, th, t) {
  const cx = sx + w / 2;
  const tw = Math.max(8, w * 0.36);              // 줄기 굵기
  const armW = Math.max(6, w * 0.2);             // 팔 굵기
  const top = by - h;
  ctx.save();
  /* 네온 글로우 */
  dsGlow(ctx, th.cactusGlow, 12);
  /* 팔 2개 — 굵은 둥근 선으로 그려 부드러운 사구아로 실루엣 */
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const arms = [
    { fromX: cx - tw * 0.42, fromY: by - h * 0.44, outX: cx - w * 0.32, outY: by - h * 0.44, upY: by - h * 0.80 },
    { fromX: cx + tw * 0.42, fromY: by - h * 0.56, outX: cx + w * 0.32, outY: by - h * 0.56, upY: by - h * 0.92 }
  ];
  arms.forEach(function (a) {
    ctx.strokeStyle = th.cactusDark; ctx.lineWidth = armW + 4;
    ctx.beginPath(); ctx.moveTo(a.fromX, a.fromY); ctx.lineTo(a.outX, a.outY); ctx.lineTo(a.outX, a.upY); ctx.stroke();
    ctx.strokeStyle = th.cactusBody; ctx.lineWidth = armW;
    ctx.beginPath(); ctx.moveTo(a.fromX, a.fromY); ctx.lineTo(a.outX, a.outY); ctx.lineTo(a.outX, a.upY); ctx.stroke();
    /* 옅은 하이라이트 */
    ctx.strokeStyle = th.cactusLight; ctx.globalAlpha = 0.55; ctx.lineWidth = Math.max(1.4, armW * 0.24);
    ctx.beginPath(); ctx.moveTo(a.outX - armW * 0.22, a.outY - 2); ctx.lineTo(a.outX - armW * 0.22, a.upY + armW * 0.2); ctx.stroke();
    ctx.globalAlpha = 1;
  });
  /* 중앙 줄기 — 둥근 위쪽 */
  dsRoundRect(ctx, cx - tw / 2, top, tw, h, tw / 2);
  const bg = ctx.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
  bg.addColorStop(0, th.cactusLight); bg.addColorStop(0.35, th.cactusBody); bg.addColorStop(1, th.cactusDark);
  ctx.fillStyle = bg; ctx.fill();
  dsNoGlow(ctx);
  ctx.strokeStyle = th.cactusDark; ctx.lineWidth = 2; ctx.stroke();
  /* 줄기 하이라이트 + 세로 골 */
  ctx.strokeStyle = th.cactusLight; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(1.4, tw * 0.16); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - tw * 0.2, top + tw * 0.45); ctx.lineTo(cx - tw * 0.2, by - h * 0.12); ctx.stroke();
  ctx.globalAlpha = 0.35; ctx.strokeStyle = th.cactusDark; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx + tw * 0.16, top + tw * 0.5); ctx.lineTo(cx + tw * 0.16, by - 6); ctx.stroke();
  ctx.globalAlpha = 1;
  /* 아주 작은 가시 점 */
  ctx.fillStyle = th.cactusLight;
  for (let i = 0; i < 3; i++) {
    const yy = top + tw * 0.5 + i * (h - tw) * 0.3;
    ctx.beginPath(); ctx.arc(cx + (i % 2 ? 1 : -1) * tw * 0.36, yy, 1.1, 0, Math.PI * 2); ctx.fill();
  }
  /* 꼭대기 작은 꽃 */
  ctx.fillStyle = th.cactusFlower;
  ctx.beginPath(); ctx.arc(cx, top + 1.5, Math.max(2.2, tw * 0.16), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* ── 주인공: 통통 네모 사막비개구리 (순수 벡터) ─────────────────────── */
function dsFrog(ctx, g, cx, cy, size, t) {
  const th = desertTheme(g);
  const s = size;
  const sx = g.scaleX || 1, sy = g.scaleY || 1;
  /* 공중에서는 회전 대신 상승/하강 기울기 — 착지하면 반듯하게 */
  let tilt = 0;
  if (!g.onGround) tilt = Math.max(-0.16, Math.min(0.2, (Number(g.vy) || 0) / (s * 26)));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);

  const bw = s * 0.92, bh = s * 0.78;       // 몸통(둥근 네모) 크기
  const bx = -bw / 2, byTop = -bh * 0.34;   // 살짝 위로 올려 발 공간 확보

  /* 1) 발 — 짧고 통통한 다리 2개 (공중이면 살짝 오므림) */
  const tuck = g.onGround ? 0 : Math.min(1, Math.abs(Number(g.vy) || 0) / (s * 14));
  const footY = byTop + bh - s * 0.02 - tuck * s * 0.05;
  [-1, 1].forEach(function (d) {
    const fx = d * bw * 0.27 + (g.onGround ? d * Math.sin(t * 14) * s * 0.015 : 0);
    ctx.save();
    dsGlow(ctx, th.glowHero, s * 0.16);
    ctx.fillStyle = '#d9a066';
    dsRoundRect(ctx, fx - s * 0.115, footY - s * 0.06, s * 0.23, s * 0.17, s * 0.075);
    ctx.fill();
    dsNoGlow(ctx);
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = Math.max(1.6, s * 0.035); ctx.stroke();
    /* 발가락 두 줄 */
    ctx.beginPath();
    ctx.moveTo(fx - s * 0.035, footY + s * 0.085); ctx.lineTo(fx - s * 0.035, footY + s * 0.105);
    ctx.moveTo(fx + s * 0.035, footY + s * 0.085); ctx.lineTo(fx + s * 0.035, footY + s * 0.105);
    ctx.stroke();
    ctx.restore();
  });

  /* 2) 몸통 — 크림 네온 테두리 글로우 + 사암빛 몸 */
  ctx.save();
  dsGlow(ctx, th.glowHero, s * 0.30);
  ctx.fillStyle = '#e2b074';
  dsRoundRect(ctx, bx, byTop, bw, bh, s * 0.30);
  ctx.fill();
  dsNoGlow(ctx);
  /* 몸통 그라데이션(위 밝게, 아래 살짝 진하게) */
  const bg = ctx.createLinearGradient(0, byTop, 0, byTop + bh);
  bg.addColorStop(0, 'rgba(255,240,205,0.55)'); bg.addColorStop(0.45, 'rgba(226,176,116,0)'); bg.addColorStop(1, 'rgba(150,92,44,0.32)');
  ctx.fillStyle = bg;
  dsRoundRect(ctx, bx, byTop, bw, bh, s * 0.30); ctx.fill();
  /* 크림 네온 림 스트로크 */
  ctx.save();
  dsGlow(ctx, th.glowHero, s * 0.24);
  ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = Math.max(2, s * 0.062);
  dsRoundRect(ctx, bx, byTop, bw, bh, s * 0.30); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = Math.max(1.3, s * 0.028);
  dsRoundRect(ctx, bx + s * 0.025, byTop + s * 0.025, bw - s * 0.05, bh - s * 0.05, s * 0.28); ctx.stroke();
  /* 3) 크림 배 — 아래쪽 부드러운 타원 */
  ctx.fillStyle = '#f8e6b8';
  ctx.beginPath();
  ctx.ellipse(bw * 0.06, byTop + bh * 0.74, bw * 0.29, bh * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(182,132,72,0.5)'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.stroke();
  /* 4) 갈색 주근깨 점 4개 (왼쪽 위) */
  ctx.fillStyle = 'rgba(128,78,38,0.85)';
  [[-0.30, 0.12, 0.052, 0.040], [-0.21, 0.02, 0.036, 0.030], [-0.34, 0.28, 0.044, 0.034], [-0.13, 0.16, 0.030, 0.026]].forEach(function (f) {
    ctx.beginPath();
    ctx.ellipse(bw * f[0], byTop + bh * (0.30 + f[1]), s * f[2], s * f[3], -0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  /* 5) 반짝 동그란 눈 2개 — 몸통 위쪽 가장자리에 살짝 솟은 */
  const blink = Math.sin(t * 1.9 + 0.6) > 0.985;
  [-1, 1].forEach(function (d) {
    const ex = d * bw * 0.235, ey = byTop + s * 0.015;
    if (blink) {
      ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = Math.max(1.8, s * 0.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ex - s * 0.1, ey); ctx.quadraticCurveTo(ex, ey + s * 0.05, ex + s * 0.1, ey); ctx.stroke();
      return;
    }
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(ex, ey, s * 0.135, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = Math.max(1.6, s * 0.034); ctx.stroke();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.arc(ex + d * s * 0.008, ey + s * 0.012, s * 0.078, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex - s * 0.026, ey - s * 0.026, s * 0.03, 0, Math.PI * 2); ctx.fill();
  });
  /* 6) 볼터치 */
  ctx.fillStyle = 'rgba(240,130,110,0.42)';
  [-1, 1].forEach(function (d) {
    ctx.beginPath(); ctx.ellipse(d * bw * 0.36, byTop + bh * 0.34, s * 0.06, s * 0.04, 0, 0, Math.PI * 2); ctx.fill();
  });
  /* 7) 삐죽 작은 입 */
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = Math.max(1.6, s * 0.034); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.075, byTop + bh * 0.30);
  ctx.quadraticCurveTo(-s * 0.032, byTop + bh * 0.345, 0, byTop + bh * 0.305);
  ctx.quadraticCurveTo(s * 0.032, byTop + bh * 0.345, s * 0.075, byTop + bh * 0.30);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
spDrawAvatar = function (ctx, g, cx, cy, size, rot) {
  dsFrog(ctx, g, cx, cy, size * 1.02, g.animT || 0);
};

/* ── 한 프레임 그리기 ───────────────────────────────────────────────── */
spDrawBasic = function (ctx, g, w, h, U, t) {
  const th = desertTheme(g), gy = g.groundY;
  dsDrawSky(ctx, th, g, w, h, gy, t);
  dsDrawGround(ctx, th, g, w, h, gy, U);
  /* 벽 (사암/상자) — 바닥선 위에 딱 맞춰 */
  g.level.walls.forEach(function (wl) {
    const wy = Math.min(wl.y, gy - wl.h);
    const drawW = (wy === wl.y) ? wl : { x: wl.x, y: wy, w: wl.w, h: wl.h };
    const sx = wl.x - g.scrollX; if (sx < w && sx + wl.w > 0) spDrawWall(ctx, th, drawW, sx);
  });
  /* 점프대 (사막 덤불 스프링) */
  g.level.pads.forEach(function (p) { const sx = p.x - g.scrollX; if (sx < w && sx + p.w > 0) spDrawPad(ctx, p, sx, t, th); });
  /* 장애물 (사구아로 선인장) */
  g.level.spikes.forEach(function (s) {
    const by = s.y || gy;
    const x = s.x - g.scrollX;
    if (x > w + 40 || x + s.w < -40) return;
    dsCactus(ctx, x, by, s.w, s.h, th, t);
  });
  /* 점프 오브 (물방울) */
  g.level.orbs.forEach(function (o) { const sx = o.x - g.scrollX; if (sx > -80 && sx < w + 80) spDrawOrb(ctx, o, g, g.px, g.py, U, t, th); });
  /* 코인 */
  spDrawCoins(ctx, g, false);
  /* 주인공 — 사막비개구리 (착지 시 통통 바운스) */
  const bob = g.onGround ? Math.sin(t * 15) * U * 0.045 : 0;
  spDrawAvatar(ctx, g, g.px + U * 0.5, g.py + U * 0.5 + bob, U * 1.05, g.rot);
};
