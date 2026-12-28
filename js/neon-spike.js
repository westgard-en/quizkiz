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
  g.level.spikes.forEach(function (s) {
    const x = s.x - g.scrollX;
    if (x > w + 30 || x + s.w < -30) return;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + s.w / 2, gy - s.h); ctx.lineTo(x + s.w, gy); ctx.closePath();
    ctx.fillStyle = th.spikeFill; ctx.fill();
    ctx.strokeStyle = th.spikeOutline; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = th.spikeShade; ctx.beginPath(); ctx.moveTo(x + s.w / 2, gy - s.h); ctx.lineTo(x + s.w, gy); ctx.lineTo(x + s.w / 2, gy); ctx.fill();
  });
  spDrawCoins(ctx, g, false);
  spDrawAvatar(ctx, g, g.px + U * 0.5, g.py + U * 0.5, U * 1.05, g.rot);
};
spDrawCoins = function (ctx, g, absoluteY) {
  const t = g.animT;
  g.coins.forEach(function (c) {
    const x = c.x - g.scrollX;
    if (c.taken || x < -24 || x > g.w + 24) return;
    const y = absoluteY ? c.y : g.groundY - c.h, r = g.U * 0.32 * (1 + Math.sin(t * 5 + c.x) * 0.06);
    neonDot(ctx, x, y, r * 1.55, 'rgba(253,224,71,0.25)');
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = t * 0.8 + i * Math.PI / 5;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); ctx.lineTo(x + Math.cos(a) * r * 1.32, y + Math.sin(a) * r * 1.32); ctx.stroke();
    }
    neonDot(ctx, x, y, r * 0.82, '#eab308');
    ctx.strokeStyle = '#713f12'; ctx.stroke();
    neonDot(ctx, x, y, r * 0.56, '#fef08a');
    neonDot(ctx, x, y, r * 0.25, '#fff');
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
