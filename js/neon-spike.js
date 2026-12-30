'use strict';
/* v2.5.0 「가시를 피해서」 네온 화면 (원작 토큰) */
const NEON_COLORS = [
  { id:'red',    light:'#f87171', main:'#ef4444', dark:'#b91c1c', stroke:'#450a0a', soft:'#fecaca', trail:'rgba(248,113,113,0.65)' },
  { id:'orange', light:'#fb923c', main:'#f97316', dark:'#c2410c', stroke:'#431407', soft:'#fed7aa', trail:'rgba(251,146,60,0.65)'  },
  { id:'yellow', light:'#fde047', main:'#eab308', dark:'#a16207', stroke:'#422006', soft:'#fef08a', trail:'rgba(253,224,71,0.65)'  },
  { id:'green',  light:'#4ade80', main:'#16a34a', dark:'#15803d', stroke:'#052e16', soft:'#86efac', trail:'rgba(134,239,172,0.55)' },
  { id:'blue',   light:'#60a5fa', main:'#2563eb', dark:'#1d4ed8', stroke:'#172554', soft:'#bfdbfe', trail:'rgba(96,165,250,0.65)'  },
  { id:'indigo', light:'#818cf8', main:'#4f46e5', dark:'#3730a3', stroke:'#1e1b4b', soft:'#c7d2fe', trail:'rgba(129,140,248,0.65)' },
  { id:'purple', light:'#c084fc', main:'#9333ea', dark:'#7e22ce', stroke:'#3b0764', soft:'#e9d5ff', trail:'rgba(192,132,252,0.65)' }
];
// 기본 초록(green)
const NEON_THEMES = [
  { name:'밤하늘 우주', skyTop:'#0b1026', skyMid:'#1e1b4b', skyBot:'#312e81', horizonGlow:'rgba(129,140,248,0.28)',
    hill1:'#17153a', hill2:'#0f1029', groundTop:'#4f46e5', groundBody:'#1e1b4b', groundLine:'#a5b4fc',
    wallTop:'#6366f1', wallBody:'#27245e', wallEdge:'#c7d2fe', spikeFill:'#e0e7ff', spikeShade:'#818cf8', spikeOutline:'#0f172a', deco:'stars' },
  { name:'노을 사막', skyTop:'#451a03', skyMid:'#c2410c', skyBot:'#fb923c', horizonGlow:'rgba(254,240,138,0.42)',
    hill1:'#9a3412', hill2:'#7c2d12', groundTop:'#f59e0b', groundBody:'#78350f', groundLine:'#fef08a',
    wallTop:'#fbbf24', wallBody:'#92400e', wallEdge:'#fef3c7', spikeFill:'#fef3c7', spikeShade:'#ea580c', spikeOutline:'#431407', deco:'sun' },
  { name:'네온 시티', skyTop:'#0f172a', skyMid:'#3b0764', skyBot:'#86198f', horizonGlow:'rgba(232,121,249,0.35)',
    hill1:'#1e1b4b', hill2:'#0f172a', groundTop:'#e879f9', groundBody:'#1e1033', groundLine:'#67e8f9',
    wallTop:'#22d3ee', wallBody:'#164e63', wallEdge:'#cffafe', spikeFill:'#fdf4ff', spikeShade:'#e879f9', spikeOutline:'#1e1033', deco:'city' },
  { name:'민트 초원', skyTop:'#0284c7', skyMid:'#38bdf8', skyBot:'#bae6fd', horizonGlow:'rgba(255,255,255,0.45)',
    hill1:'#34d399', hill2:'#10b981', groundTop:'#10b981', groundBody:'#065f46', groundLine:'#a7f3d0',
    wallTop:'#059669', wallBody:'#064e3b', wallEdge:'#d1fae5', spikeFill:'#f8fafc', spikeShade:'#94a3b8', spikeOutline:'#064e3b', deco:'clouds' },
  { name:'깊은 바다', skyTop:'#042f2e', skyMid:'#0f766e', skyBot:'#14b8a6', horizonGlow:'rgba(153,246,228,0.32)',
    hill1:'#115e59', hill2:'#083344', groundTop:'#2dd4bf', groundBody:'#042f2e', groundLine:'#ccfbf1',
    wallTop:'#0ea5e9', wallBody:'#0c4a6e', wallEdge:'#bae6fd', spikeFill:'#f0fdfa', spikeShade:'#5eead4', spikeOutline:'#042f2e', deco:'bubbles' },
  { name:'라벤더 숲', skyTop:'#2e1065', skyMid:'#6d28d9', skyBot:'#f0abfc', horizonGlow:'rgba(253,242,248,0.38)',
    hill1:'#4c1d95', hill2:'#3b0764', groundTop:'#c084fc', groundBody:'#3b0764', groundLine:'#f5d0fe',
    wallTop:'#a855f7', wallBody:'#4c1d95', wallEdge:'#f3e8ff', spikeFill:'#faf5ff', spikeShade:'#d8b4fe', spikeOutline:'#2e1065', deco:'fireflies' }
];
// 오브(더블 점프 '햇빛 구슬') 그리기 핵심: 글로우 → 10줄기 광선(회전) → #eab308 링 → #fef08a 코어 → #fff 중심
let neonLast = -1;
function neonColor() {
  let id = 'green';
  try { id = localStorage.getItem('quizkiz.spikeColor') || id; } catch (e) {}
  return NEON_COLORS.find(function (c) { return c.id === id; }) || NEON_COLORS[3];
}
function neonTheme(g) {
  if (!g.theme) {
    let i = Math.floor(Math.random() * NEON_THEMES.length);
    if (i === neonLast) i = (i + 1) % NEON_THEMES.length;
    neonLast = i; g.theme = NEON_THEMES[i];
  }
  return g.theme;
}
function neonDot(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill();
}
function spDrawWall(ctx, th, w, sx) {
  ctx.save();
ctx.fillStyle = th.wallBody; ctx.fillRect(sx, w.y, w.w, w.h);
ctx.fillStyle = th.wallTop;  ctx.fillRect(sx, w.y, w.w, Math.min(10, w.h));
ctx.strokeStyle = th.wallEdge; ctx.lineWidth = 2.5; ctx.strokeRect(sx + 1, w.y + 1, w.w - 2, w.h - 2);
ctx.fillStyle = 'rgba(255,255,255,0.08)';
if (w.w > 24 && w.h > 24) ctx.fillRect(sx + 6, w.y + 14, w.w - 12, Math.max(0, w.h - 22));
  ctx.restore();
}
function spDrawPad(ctx, pad, sx, t) {
  ctx.save();
const cx = sx + pad.w * 0.5;
const bounceLift = pad.bounce > 0 ? Math.sin(pad.bounce * Math.PI) * 8 : 0;
const h = pad.h + bounceLift, yTop = pad.y - h;
const rayAlpha = pad.used ? 0.25 : (0.55 + 0.35 * Math.sin(t * 8));
ctx.strokeStyle = 'rgba(134,239,172,' + rayAlpha.toFixed(3) + ')';
ctx.lineWidth = 2.4; ctx.lineCap = 'round';
for (let i = -2; i <= 2; i++) {                      // 5줄기 글로우 광선
  const rx = cx + i * (pad.w * 0.17);
  const lift = ((t * 28 + (i + 2) * 9) % 16);
  ctx.beginPath(); ctx.moveTo(rx, yTop - 2); ctx.lineTo(rx, yTop - 8 - lift * 0.55); ctx.stroke();
}
const grad = ctx.createLinearGradient(sx, yTop, sx, pad.y);   // 반타원 스프링 몸통
grad.addColorStop(0, '#bbf7d0'); grad.addColorStop(0.5, '#22c55e'); grad.addColorStop(1, '#15803d');
ctx.fillStyle = grad;
ctx.beginPath(); ctx.moveTo(sx, pad.y); ctx.quadraticCurveTo(cx, yTop - h * 0.55, sx + pad.w, pad.y); ctx.closePath(); ctx.fill();
ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();
}
function spDrawOrb(ctx, o, g, px, py, U, t) {
const cx = px + U * 0.5, cy = py + U * 0.5;
const ox = o.x - g.scrollX, oy = o.y;
const inRange = !o.used && Math.hypot(cx - ox, cy - oy) <= (o.r + U * 0.62);
const pulseScale = 1 + (o.pulse > 0 ? Math.sin(o.pulse * Math.PI) * 0.45 : (inRange ? 0.16 : 0.06 * Math.sin(t * 6)));
ctx.save(); ctx.translate(ox, oy); ctx.scale(pulseScale, pulseScale);
ctx.globalAlpha = o.used ? 0.35 : 1;
if (!o.used) {
  const reach = o.r * (inRange ? 2.0 : 1.55);
  const glow = ctx.createRadialGradient(0, 0, o.r * 0.2, 0, 0, reach);
  glow.addColorStop(0, inRange ? 'rgba(254,240,138,0.85)' : 'rgba(253,224,71,0.45)');
  glow.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, reach, 0, Math.PI * 2); ctx.fill();
}
ctx.save(); ctx.rotate(t * (inRange ? 3.5 : 1.4));
ctx.strokeStyle = inRange ? '#fef9c3' : '#fde047'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
for (let i = 0; i < 10; i++) {
  const a = (Math.PI * 2 * i) / 10;
  ctx.beginPath(); ctx.moveTo(Math.cos(a) * o.r * 0.92, Math.sin(a) * o.r * 0.92);
  ctx.lineTo(Math.cos(a) * o.r * 1.32, Math.sin(a) * o.r * 1.32); ctx.stroke();
}
ctx.restore();
ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.82, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2.2; ctx.stroke();
ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.56, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.25, 0, Math.PI * 2); ctx.fill();
ctx.restore();
}
spDrawBasic = function (ctx, g, w, h, U, t) {
  const th = neonTheme(g), gy = g.groundY;
  const sky = ctx.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, th.skyTop); sky.addColorStop(0.55, th.skyMid); sky.addColorStop(1, th.skyBot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const glow = ctx.createLinearGradient(0, gy - h * 0.3, 0, gy);
  glow.addColorStop(0, 'rgba(0,0,0,0)'); glow.addColorStop(1, th.horizonGlow);
  ctx.fillStyle = glow; ctx.fillRect(0, gy - h * 0.3, w, h * 0.3);
  const wrap = function (x) { return ((x % (w + 80)) + w + 80) % (w + 80) - 40; };
  if (th.deco === 'sun') neonDot(ctx, w * 0.75, h * 0.3, h * 0.13, '#fde68a');
  else for (let i = 0; i < 18; i++) {
    const x = wrap(i * 97 - g.scrollX * 0.15), y = (i * 53) % Math.max(1, gy * 0.6) + 8;
    if (th.deco === 'city') { ctx.fillStyle = 'rgba(103,232,249,0.25)'; ctx.fillRect(x, gy - 30 - (i * 37) % (h * 0.3), 22, h * 0.4); }
    else if (th.deco === 'clouds') { if (i < 6) { neonDot(ctx, x, y * 0.5, 13, '#fff'); neonDot(ctx, x + 14, y * 0.5, 10, '#fff'); } }
    else if (th.deco === 'bubbles') { ctx.strokeStyle = 'rgba(204,251,241,0.6)'; ctx.beginPath(); ctx.arc(x, wrap(y - t * 20), 3 + i % 5, 0, Math.PI * 2); ctx.stroke(); }
    else neonDot(ctx, x, y, th.deco === 'fireflies' ? 2.5 + Math.sin(t * 3 + i) : 1.6, th.deco === 'fireflies' ? '#fef08a' : '#e0e7ff');
  }
  [[th.hill1, 0.25, 0.2], [th.hill2, 0.45, 0.12]].forEach(function (l) {
    ctx.fillStyle = l[0]; ctx.beginPath(); ctx.moveTo(0, gy);
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, gy - h * l[2] * (0.7 + 0.3 * Math.sin((x + g.scrollX * l[1]) / 70)));
    ctx.lineTo(w, gy); ctx.fill();
  });
  ctx.fillStyle = th.groundBody; ctx.fillRect(0, gy, w, h - gy);
  ctx.fillStyle = th.groundTop; ctx.fillRect(0, gy, w, 6);
  ctx.fillStyle = th.groundLine;
  for (let x = -(g.scrollX % (U * 1.6)); x < w; x += U * 1.6) ctx.fillRect(x, gy + 10, U * 0.6, 3);
  g.level.walls.forEach(function (wl) {
    // v3.6.0: 벽은 항상 바닥선 위에 서게 — y 가 바닥선을 넘으면 바닥선에 맞춰 그려요
    const wy = Math.min(wl.y, gy - wl.h);
    const drawW = (wy === wl.y) ? wl : { x: wl.x, y: wy, w: wl.w, h: wl.h };
    const sx = wl.x - g.scrollX; if (sx < w && sx + wl.w > 0) spDrawWall(ctx, th, drawW, sx);
  });
  g.level.pads.forEach(function (p) { const sx = p.x - g.scrollX; if (sx < w && sx + p.w > 0) spDrawPad(ctx, p, sx, t); });
  g.level.spikes.forEach(function (s) {
    const by = s.y || gy;
    const x = s.x - g.scrollX;
    if (x > w + 30 || x + s.w < -30) return;
    ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + s.w / 2, by - s.h); ctx.lineTo(x + s.w, by); ctx.closePath();
    ctx.fillStyle = th.spikeFill; ctx.fill();
    ctx.strokeStyle = th.spikeOutline; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = th.spikeShade; ctx.beginPath(); ctx.moveTo(x + s.w / 2, by - s.h); ctx.lineTo(x + s.w, by); ctx.lineTo(x + s.w / 2, by); ctx.fill();
  });
  g.level.orbs.forEach(function (o) { const sx = o.x - g.scrollX; if (sx > -60 && sx < w + 60) spDrawOrb(ctx, o, g, g.px, g.py, U, t); });
  spDrawCoins(ctx, g, false);
  spDrawAvatar(ctx, g, g.px + U * 0.5, g.py + U * 0.5, U * 1.05, g.rot);
};
function neonRad(ctx, r, stops) {
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  stops.forEach(function (s) { grad.addColorStop(s[0], s[1]); });
  return grad;
}
function neonRing(ctx, rad, color, width, from, to) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  ctx.arc(0, 0, rad, (from || 0) * Math.PI / 180, (to === undefined ? 360 : to) * Math.PI / 180); ctx.stroke();
}
function spDrawMedal(ctx, r) { // C안 햇살 링 메달
  const disc = function (rad, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); };
  const o = 'rgba(255,140,0,', y = 'rgba(255,192,36,';
  disc(r * 1.34, neonRad(ctx, r * 1.34, [[0, o + '0)'], [0.55, o + '0.06)'], [0.71, o + '0.24)'], [0.8, o + '0.29)'], [0.9, o + '0.11)'], [1, o + '0)']]));
  disc(r * 1.15, neonRad(ctx, r * 1.15, [[0, y + '0)'], [0.7, y + '0)'], [0.86, y + '0.2)'], [0.94, y + '0.07)'], [1, y + '0)']]));
  disc(r * 0.99, neonRad(ctx, r * 1.06, [[0, '#fff3c4'], [0.22, '#fde68a'], [0.5, '#fbbf24'], [0.78, '#f59e0b'], [1, '#d97706']]));
  const rim = ctx.createLinearGradient(-0.75 * r, -0.9 * r, 0.75 * r, 0.9 * r);
  [[0, '#fffbe6'], [0.24, '#fde68a'], [0.52, '#fbbf24'], [0.78, '#d97706'], [1, '#92400e']].forEach(function (s) { rim.addColorStop(s[0], s[1]); });
  ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r * 0.99, 0, Math.PI * 2); ctx.arc(0, 0, r * 0.775, 0, Math.PI * 2, true); ctx.fill('evenodd');
  neonRing(ctx, r * 0.895, 'rgba(255,252,235,0.73)', r * 0.03, 196, 286);
  neonRing(ctx, r * 0.875, 'rgba(120,53,15,0.45)', r * 0.03, 16, 106);
  neonRing(ctx, r, '#713f12', r * 0.059);
  neonRing(ctx, r * 0.775, '#78350f', r * 0.03);
  neonRing(ctx, r * 0.635, 'rgba(255,247,214,0.92)', r * 0.03);
  neonRing(ctx, r * 0.545, 'rgba(255,247,214,0.43)', r * 0.016);
  disc(r * 0.5, neonRad(ctx, r * 0.5, [[0, 'rgba(255,255,255,1)'], [0.26, 'rgba(255,251,235,0.94)'], [0.58, 'rgba(254,240,138,0.59)'], [1, 'rgba(253,224,71,0)']]));
  disc(r * 0.195, '#fff');
  neonRing(ctx, r * 0.285, 'rgba(255,255,255,0.55)', r * 0.023);
}
spDrawCoins = function (ctx, g, absoluteY) {
  const t = g.animT;
  g.coins.forEach(function (c) {
    const x = c.x - g.scrollX, r = g.U * 0.32 * (1 + Math.sin(t * 5 + c.x) * 0.06);
    if (c.taken || x < -r * 1.6 || x > g.w + r * 1.6) return;
    ctx.save(); ctx.translate(x, absoluteY ? c.y : g.groundY - c.h);
    spDrawMedal(ctx, r);
    ctx.restore();
  });
};
spDrawAvatar = function (ctx, g, cx, cy, size, rot) {
  const c = neonColor(), s = size, h = s / 2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0); ctx.scale(g.scaleX, g.scaleY);
  const fill = ctx.createLinearGradient(-h, -h, h, h);
  fill.addColorStop(0, c.light); fill.addColorStop(1, c.main);
  ctx.fillStyle = fill; ctx.strokeStyle = c.stroke; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -h); ctx.arcTo(h, -h, h, h, s * 0.22); ctx.arcTo(h, h, -h, h, s * 0.22); ctx.arcTo(-h, h, -h, -h, s * 0.22); ctx.arcTo(-h, -h, h, -h, s * 0.22);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-h * 0.6, -h * 0.78, s * 0.6, s * 0.12);
  [-0.2, 0.16].forEach(function (x) {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(s * x, -s * 0.12, s * 0.16, s * 0.22);
    ctx.fillStyle = '#fff'; ctx.fillRect(s * x + s * 0.08, -s * 0.09, s * 0.06, s * 0.06);
  });
  ctx.restore();
};
document.addEventListener('pointerdown', function (e) {
  const b = e.target.closest('[data-neon]');
  if (!b) return;
  e.stopPropagation();
  try { localStorage.setItem('quizkiz.spikeColor', b.dataset.neon); } catch (err) {}
}, true);
