'use strict';
/* v2.0: 예고 배너 · 똥피하기 · 두더지 팡팡 (결과 형식은 기존 laser/coin 그대로) */
const MOLE_MODE = { id: 5, key: 'mole', name: '두더지 팡팡', ico: '🔨' };
const MOLE_SVG = '<svg viewBox="0 0 60 60" aria-hidden="true"><path class="m-body" d="M8 60V30a22 22 0 0 1 44 0v30z"/><path fill="#8b5a2b" d="M8 30a22 22 0 0 1 44 0q-22-8-44 0z"/><circle class="m-eye" cx="21" cy="30" r="4"/><circle class="m-eye" cx="39" cy="30" r="4"/><ellipse cx="30" cy="39" rx="6" ry="4" fill="#f9a8d4"/><circle cx="14" cy="53" r="6" fill="#fcd9b6"/><circle cx="46" cy="53" r="6" fill="#fcd9b6"/></svg>';
function miniBanner(text) {
  const el = document.createElement('div');
  el.className = 'mg-banner'; el.textContent = text;
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 1500);
}
function startPoopGame(room, meta, q, qIndex, key) {
  const root = $('#student-root');
  if (!root) return;
  root.innerHTML = miniShellHTML(room, 'laser',
    '<div class="dd-stage" id="dd-stage"><div class="dd-robot">' + rcRobotSVG() + '</div><div class="dd-me" id="dd-me">' + avatarBadgeHTML(S.avatar, S.avatar ? '' : S.name, 52) + '</div><b class="dd-info" id="dd-info"></b></div>' +
    '<div class="dd-btns"><button type="button" data-dd="-1">◀</button><button type="button" data-dd="1">▶</button></div>');
  startMiniCountdown(room, key);
  if (!window.__qkNoMiniBanner) miniBanner('다음 게임: 똥피하기! 방향키로 똥을 피해요!');
  // v2.3.0: 개인 자유 속도 미니게임 — 적응형 난이도 배율(1.15~1.25, 상한 1.25) · 예외 보상 없음(동일 보너스)
  const diffMult = meta.freePersonal ? clamp(Number(meta.diff) || 1, 1, 1.25) : 1;
  const firstDropAt = meta.freePersonal ? 400 : 1500;
  const stage = $('#dd-stage'), me = $('#dd-me'), info = $('#dd-info'), robot = stage.querySelector('.dd-robot');
  const startAt = Number(meta.miniStartedAt) || Date.now(), endAt = startAt + LASER_TOTAL_MS;
  const g = { key: key, x: 50, dir: 0, hit: 0, dodged: 3, done: false, raf: 0,
    shield: meta.freePersonal ? false : !!raceV18RoundReward(room, qIndex, 'shield')[S.playerId], shieldUsed: false };
  S.laserGame = g;
  let drops = [], last = performance.now(), next = 0, slowUntil = 0;
  const keys = function (e) {
    const d = e.key === 'ArrowLeft' ? -1 : (e.key === 'ArrowRight' ? 1 : 0);
    if (!d) return;
    e.preventDefault();
    g.dir = e.type === 'keydown' ? d : 0;
  };
  let lastX = null;
  const point = function (e) {
    if (e.type === 'pointerdown') { lastX = e.clientX; stage.setPointerCapture(e.pointerId); return; }
    if (lastX === null || !e.buttons) return;
    g.x = clamp(g.x + (e.clientX - lastX) / stage.clientWidth * 100, 6, 94);
    lastX = e.clientX;
  };
  const release = function () { g.dir = 0; };
  window.addEventListener('keydown', keys); window.addEventListener('keyup', keys); window.addEventListener('pointerup', release);
  stage.onpointerdown = stage.onpointermove = point;
  $$('[data-dd]').forEach(function (b) { b.onpointerdown = function () { g.dir = Number(b.dataset.dd); }; });
  g.cleanup = function () {
    window.removeEventListener('keydown', keys); window.removeEventListener('keyup', keys); window.removeEventListener('pointerup', release);
    drops.forEach(function (d) { d.el.remove(); });
  };
  const loop = function (now) {
    if (g.done) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = Date.now() - startAt, p = clamp(t / LASER_TOTAL_MS, 0, 1);
    g.x = clamp(g.x + g.dir * 75 * dt, 6, 94);
    me.style.left = g.x + '%';
    robot.style.left = (50 + Math.sin(now / 500) * 35) + '%';
    stage.dataset.sky = p < 0.34 ? 'morning' : (p < 0.67 ? 'sunset' : 'night');
    if (t > firstDropAt && now > next /* 배너 직후 바로 첫 똥 */) {
      next = now + (520 - 320 * p) / diffMult;
      const r = Math.random();
      const type = r < 0.06 ? 'gold' : (r < 0.11 ? 'rainbow' : (r < 0.15 ? 'umbrella' : 'poop'));
      const el = document.createElement('span');
      el.className = 'dd-drop ' + type;
      el.textContent = type === 'umbrella' ? '☂️' : (type === 'rainbow' ? '🌈💩' : '💩');
      stage.appendChild(el);
      drops.push({ el: el, type: type, x: 8 + Math.random() * 84, y: 8 });
    }
    const speed = (45 + 45 * p) * diffMult * (now < slowUntil ? 0.5 : 1);
    drops = drops.filter(function (d) {
      d.y += speed * dt;
      d.el.style.left = d.x + '%'; d.el.style.top = d.y + '%';
      if (d.y > 78 && d.y < 94 && Math.abs(d.x - g.x) < 8) {
        if (d.type === 'gold') g.hit = Math.max(0, g.hit - 1);
        else if (d.type === 'rainbow') slowUntil = now + 3000;
        else if (d.type === 'umbrella') g.shield = true;
        else if (g.shield) { g.shield = false; g.shieldUsed = true; }
        else g.hit = Math.min(3, g.hit + 1);
        d.el.remove(); return false;
      }
      if (d.y > 100) { d.el.remove(); return false; }
      return true;
    });
    g.dodged = 3 - g.hit;
    info.textContent = (g.shield ? '☂️ ' : '') + '맞음 ' + g.hit + '/3';
    if (Date.now() >= endAt) { finishLaserGame(); return; }
    g.raf = requestAnimationFrame(loop);
  };
  g.raf = requestAnimationFrame(loop);
}
function startMoleGame(room, meta, key) {
  const root = $('#student-root');
  const doubled = meta.freePersonal ? false : !!raceV18RoundReward(room, Number(meta.miniQ) || 0, 'coin')[S.playerId];
  // v2.3.0: 개인 자유 속도 미니게임 — 적응형 난이도 배율(1.15~1.25, 상한 1.25)
  const diffMult = meta.freePersonal ? clamp(Number(meta.diff) || 1, 1, 1.25) : 1;
  root.innerHTML = miniShellHTML(room, 'coin', '<b class="mole-score">🪙 <span id="mole-score">0</span></b><div class="mole-grid">' + ('<button type="button" aria-label="구멍">' + MOLE_SVG + '</button>').repeat(9) + '</div>');
  startMiniCountdown(room, key);
  if (!window.__qkNoMiniBanner) miniBanner('다음 게임: 두더지 팡팡! 두더지를 잡으세요!');
  const holes = $$('.mole-grid button'), endAt = (Number(meta.miniStartedAt) || Date.now()) + COIN_RUNNER_MS;
  const g = { key: key, mode: MOLE_MODE, collected: 0, combo: 0, doubled: doubled, stunned: false, done: false, raf: 0, prompts: [] };
  S.spikeGame = g;
  const timers = [];
  const later = function (fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const hide = function (h) { clearTimeout(h.t); h.className = ''; };
  holes.forEach(function (h) {
    h.onpointerdown = function () {
      if (g.done || !h.classList.contains('up')) return; // 빼꼼 상태는 못 잡아요
      if (h.classList.contains('z')) {
        g.collected = Math.max(0, g.collected - 3); g.combo = 0;
        const grid = h.parentNode;
        grid.classList.add('shake'); later(function () { grid.classList.remove('shake'); }, 300);
      } else { g.combo++; g.collected += g.combo >= 3 ? 3 : 2; }
      hide(h);
      $('#mole-score').textContent = g.collected;
    };
  });
  const spawn = function () {
    const free = holes.filter(function (h) { return !h.className; });
    const h = free[Math.floor(Math.random() * free.length)];
    if (!h || holes.length - free.length >= 3) return;
    const zombie = Math.random() < 0.25;
    h.className = 'peek';
    h.t = later(function () {
      h.className = zombie ? 'up z' : 'up';
      h.t = later(function () { if (!zombie) g.combo = 0; hide(h); }, (450 + Math.random() * 500) / diffMult);
    }, (180 + Math.random() * 320) / diffMult);
  };
  const tick = function () {
    if (g.done) return;
    spawn();
    if (holes.filter(function (h) { return h.className; }).length < 2) spawn();
    later(tick, (250 + Math.random() * 300) / diffMult);
  };
  later(tick, meta.freePersonal ? 300 : 1500);
  const end = setTimeout(function () { if (!g.done) finishSpikeGame(); }, Math.max(0, endAt - Date.now()));
  g.cleanup = function () { timers.forEach(clearTimeout); clearTimeout(end); holes.forEach(hide); };
}
