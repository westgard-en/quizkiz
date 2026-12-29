'use strict';
/* v2.0: 예고 배너 · 똥피하기 · 두더지 팡팡 (결과 형식은 기존 laser/coin 그대로) */
function miniBanner(text) {
  const el = document.createElement('div');
  el.className = 'mg-banner'; el.textContent = text;
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 1500);
}
/* v3.1.0: 트랙 로봇 그림을 삭제한 뒤 똥피하기 위쪽 '똥 뿌리는 구름' 그림을 따로 둬요 */
function poopDropperSVG() {
  return '<svg viewBox="0 0 120 80" aria-hidden="true">' +
    '<circle cx="36" cy="42" r="24" fill="#fde68a" stroke="#f59e0b" stroke-width="4"/>' +
    '<circle cx="84" cy="42" r="24" fill="#fde68a" stroke="#f59e0b" stroke-width="4"/>' +
    '<ellipse cx="60" cy="48" rx="52" ry="26" fill="#fde68a" stroke="#f59e0b" stroke-width="4"/>' +
    '<circle cx="46" cy="46" r="4.5" fill="#78350f"/><circle cx="74" cy="46" r="4.5" fill="#78350f"/>' +
    '<path d="M48 58 Q60 66 72 58" fill="none" stroke="#78350f" stroke-width="4" stroke-linecap="round"/></svg>';
}
const POOP_SCALE = 0.8;    // 똥 크기 (1 = 예전 크기)
const DD_AVATAR_PX = 104;  // 아바타 크기 (예전 52)
// 그림의 투명 여백을 뺀 실제 외곽(0~1). 못 읽으면 기본값을 써요
function fitPoopAvatar(me, hats) {
  me.box = { l: 0.18, r: 0.82, t: 0.08, b: 0.94 };
  const img = me.querySelector('img');
  const place = function () {
    try {
      const n = 60, c = document.createElement('canvas');
      c.width = c.height = n;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, n, n);
      const px = ctx.getImageData(0, 0, n, n).data;
      let l = n, r = 0, t = n, b = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (px[(y * n + x) * 4 + 3] < 40) continue;
        l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1);
      }
      if (r > l) me.box = { l: l / n, r: r / n, t: t / n, b: b / n };
    } catch (e) {}
    hats.style.bottom = ((1 - me.box.t) * 100) + '%';
  };
  if (img && !img.complete) img.addEventListener('load', place, { once: true });
  else if (img) place();
}
function poopTouches(me, drop) {
  const a = me.getBoundingClientRect(), d = drop.getBoundingClientRect(), box = me.box;
  const x = d.left + d.width / 2, y = d.top + d.height / 2, r = d.height * 0.3;
  const flip = me.classList.contains('left');
  const l = a.left + a.width * (flip ? 1 - box.r : box.l), rt = a.left + a.width * (flip ? 1 - box.l : box.r);
  return x + r > l && x - r < rt && y + r > a.top + a.height * box.t && y - r < a.top + a.height * box.b;
}
/* v3.2.0: 똥 한 알 DOM — 무지개(🌈)는 똥(💩) 정중앙에 겹쳐 놓아요(아치/아우라가 뒤·위, 똥은 정중앙).
   박스 중심 = 시각 중심 = 히트박스 중심이 같아요. */
function poopDropEl(type) {
  const el = document.createElement('span');
  el.className = 'dd-drop ' + type;
  el.style.fontSize = (34 * POOP_SCALE) + 'px';
  if (type === 'rainbow') {
    const rb = document.createElement('span'); rb.className = 'dd-rb dd-rb-rainbow'; rb.setAttribute('aria-hidden', 'true'); rb.textContent = '🌈';
    const pp = document.createElement('span'); pp.className = 'dd-rb dd-rb-poop'; pp.setAttribute('aria-hidden', 'true'); pp.textContent = '💩';
    el.appendChild(rb); el.appendChild(pp);
  } else {
    el.textContent = type === 'umbrella' ? '☂️' : '💩';
  }
  return el;
}
function startPoopGame(room, meta, q, qIndex, key, opts) {
  const root = $('#student-root');
  if (!root) return;
  const av = S.avatar || playerAvatarOf(S.room, S.playerId) || (AV() && AV().randomAvatar && AV().randomAvatar()) || null;
  root.innerHTML = miniShellHTML(room, 'laser',
    '<div class="dd-stage" id="dd-stage"><div class="dd-robot">' + poopDropperSVG() + '</div><div class="dd-me" id="dd-me"><span class="dd-hats" id="dd-hats"></span>' + avatarBadgeHTML(av, av ? '' : S.name, DD_AVATAR_PX) + '</div><div class="dd-floor" aria-hidden="true"></div><div class="dd-piles" id="dd-piles" aria-hidden="true"></div><b class="dd-info" id="dd-info"></b></div>');
  startMiniCountdown(room, key);
  if (!window.__qkNoMiniBanner) miniBanner('다음 게임: 똥피하기! 방향키로 똥을 피해요!');
  // v2.3.0: 개인 자유 속도 미니게임 — 적응형 난이도 배율(1.15~1.25, 상한 1.25) · 예외 보상 없음(동일 보너스)
  const diffMult = meta.freePersonal ? clamp(Number(meta.diff) || 1, 1, 1.25) : 1;
  const firstDropAt = meta.freePersonal ? 400 : 1500;
  const stage = $('#dd-stage'), me = $('#dd-me'), info = $('#dd-info'), robot = stage.querySelector('.dd-robot');
  // v3.2.0: 시간 오버라이드(오락실 10/30/60초) — opts.durationMs → meta.miniEndsAt → 기본 8초
  const startAt = Number(meta.miniStartedAt) || Date.now();
  const totalMs = (opts && Number(opts.durationMs)) || Math.max(3000, (Number(meta.miniEndsAt) || 0) - startAt) || LASER_TOTAL_MS;
  const endAt = startAt + totalMs;
  const g = { key: key, x: 50, dir: 0, hit: 0, totalHit: 0, dodged: 3, done: false, raf: 0,
    shield: meta.freePersonal ? false : !!raceV18RoundReward(room, qIndex, 'shield')[S.playerId], shieldUsed: false, slowMoveUntil: 0, lastHitAt: 0 };
  S.laserGame = g;
  let drops = [], last = performance.now(), next = 0, slowUntil = 0;
  let piles = []; // { el, x }
  const pilesEl = $('#dd-piles'), hats = $('#dd-hats');
function addPile(x) {
  const layer = piles.filter(function (p) { return Math.abs(p.x - x) < 7; }).length; // 같은 자리 누적 단수
  const el = document.createElement('span');
  el.className = 'dd-pile'; el.textContent = '💩';
  const jx = Math.random() * 8 - 4, rot = Math.random() * 30 - 15;
  el.style.left = clamp(x + jx, 4, 96) + '%';
  el.style.bottom = 'calc(10% - 3px + ' + (layer * 8) + 'px)';
  el.style.setProperty('--rot', rot.toFixed(1) + 'deg');
  el.style.fontSize = (24 - Math.min(6, layer * 2)) + 'px';
  pilesEl.appendChild(el); piles.push({ el: el, x: x });
  if (piles.length > 26) { const old = piles.shift(); old.el.classList.add('out'); setTimeout(function () { old.el.remove(); }, 350); }  // 최대 26개 FIFO
}
  function onPoopHit(now) {
    g.slowMoveUntil = now + 1500; g.lastHitAt = now;
    if (hats.childElementCount < 3) { const h = document.createElement('span'); h.className = 'dd-hat'; h.textContent = '💩'; hats.appendChild(h); }
    stage.classList.remove('hit'); me.classList.remove('hit'); void stage.offsetWidth;
    stage.classList.add('hit'); me.classList.add('hit');
    setTimeout(function () { if (g.lastHitAt === now) { stage.classList.remove('hit'); me.classList.remove('hit'); } }, 280);
    audio.sfx('wrong');
  }
  let lastPos = g.x;
  fitPoopAvatar(me, hats);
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
    g.x = clamp(g.x + (e.clientX - lastX) / stage.clientWidth * 100 * (performance.now() < g.slowMoveUntil ? 0.5 : 1), 6, 94);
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
    const t = Date.now() - startAt, p = clamp(t / totalMs, 0, 1);
    g.x = clamp(g.x + g.dir * 75 * dt * (now < g.slowMoveUntil ? 0.5 : 1), 6, 94);
    me.classList.toggle('slowed', now < g.slowMoveUntil);
    me.style.left = g.x + '%';
    me.classList.toggle('shield', g.shield);
    if (g.x !== lastPos) me.classList.toggle('left', g.x < lastPos);
    lastPos = g.x;
    robot.style.left = (50 + Math.sin(now / 500) * 35) + '%';
    stage.dataset.sky = p < 0.34 ? 'morning' : (p < 0.67 ? 'sunset' : 'night');
    if (t > firstDropAt && now > next /* 배너 직후 바로 첫 똥 */) {
      next = now + (520 - 320 * p) / diffMult;
      const r = Math.random();
      const type = r < 0.05 ? 'rainbow' : (r < 0.09 ? 'umbrella' : 'poop');
      const el = poopDropEl(type);
      stage.appendChild(el);
      drops.push({ el: el, type: type, x: 8 + Math.random() * 84, y: 8 });
    }
    const speed = (45 + 45 * p) * diffMult * (now < slowUntil ? 0.5 : 1);
    drops = drops.filter(function (d) {
      d.y += speed * dt;
      d.el.style.left = d.x + '%'; d.el.style.top = d.y + '%';
      if (poopTouches(me, d.el)) {
        if (d.type === 'rainbow') slowUntil = now + 3000;
        else if (d.type === 'umbrella') g.shield = true;
        else if (g.shield) { g.shield = false; g.shieldUsed = true; }
        else { g.hit = Math.min(3, g.hit + 1); g.totalHit += 1; onPoopHit(now); }
        d.el.remove(); return false;
      }
      if (d.y >= 90) { d.el.remove(); if (d.type === 'poop') addPile(d.x); return false; }
      return true;
    });
    g.dodged = 3 - g.hit;
    const slowLeft = g.slowMoveUntil - now;
    info.textContent = (g.shield ? '☂️ ' : '') + '맞음 ' + g.hit + '/3' + (slowLeft > 0 ? ' · 🐢 ' + (slowLeft / 1000).toFixed(1) + 's' : '');
    info.classList.toggle('full', g.hit >= 3);
    if (Date.now() >= endAt) { finishLaserGame(); return; }
    g.raf = requestAnimationFrame(loop);
  };
  g.raf = requestAnimationFrame(loop);
}
