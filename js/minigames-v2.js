'use strict';
/* v2.0: 예고 배너 · 똥피하기 · 두더지 팡팡 (결과 형식은 기존 laser/coin 그대로) */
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
    '<div class="dd-stage" id="dd-stage"><div class="dd-robot">' + rcRobotSVG() + '</div><div class="dd-me" id="dd-me">' + avatarBadgeHTML(S.avatar, S.avatar ? '' : S.name, 52) + '</div><b class="dd-info" id="dd-info"></b></div>');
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
