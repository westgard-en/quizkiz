/*!
 * 폭신곰 연어 캐치! (bear-salmon) — Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS, 외부 요청 0 — 로컬 WebP 에셋만)
 * window.BearSalmonGame = { id:'bear-salmon', name:'폭신곰 연어 캐치!', emoji:'🐻', start } · module.exports
 * start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *   · 비DOM(container 없음) → console.warn + no-op 컨트롤러
 *   · durationMs 비유효(<1000 · NaN) → 10000
 *   · onFinish(score, stats)는 자연 종료 때 정확히 1회 (stop()/destroy() 는 0회)
 *   · stats = { caught, pebbles, misses, bestStreak, durationMs, score, boosterPct, tier }
 *
 * 규칙 (v3.3.3 — 강 폭 확대·속도 일정·히트박스 정밀화)
 *   · 파란 셀로판지 강물(water-tile 전체 배경)에서 폭신곰을 좌우로 이동 (모바일 드래그/터치 · PC ←/→ · 마우스 이동)
 *     → 좌우 각 5%만 얇은 골판지·펠트 강둑(bank-edge.webp) · 물길이 화면 폭 약 90% (이동 8~92% · 등장 11~89%)
 *   · 이동 속도: PC 키보드·모바일 터치/드래그/마우스 모두 같은 최대 SPEED = 95 %/s (지수 보간 없음 · 8→92% 횡단 ≈ 0.88초)
 *   · 연어 : 돌멩이 = 50 : 50 (isRock = Math.random() < 0.5) · 10초 약 24~26개 (22~26개)
 *   · 내려오는 펠트 연어를 잡으면 +1점 · 종이 물방울 + 기쁨 모션 · 연어는 2컷 꼬리(a/b) 교차 + S자 사행 헤엄
 *   · 굴러오는 골판지 돌멩이에 부딪히면 -1점(최저 0점 바닥) + 0.35초 흔들림/어지럼 + 종이 먼지
 *   · 곰 하반신은 화면 아래로(bottom: -4% → 허벅지 아래 다리만 가림 · 얼굴·팔·상체·배 보임) · 히트박스는 실제 얼굴·상체 알파 실루엣 실측 기준
 *     (bear-idle.webp 161×220 알파: 윗선 0.9% · 얼굴·상체 행 5~62% 반폭 중앙값 0.357W) · 돌멩이 ×0.65 · 연어 ×0.95 · 화면 밖(y>99) 판정 없음
 *   · 부스터 3등급(시간 비례 스케일 · 10초 기준): 6점 이상 +6% · 3~5점 +3% · 2점 이하 +0%
 *     → 30초는 18점↑ +6% / 9~17점 +3% · 60초는 36점↑ +6% / 18~35점 +3%
 *   · 에셋: assets/minigames/bear-salmon/*.webp (water-tile · bank-edge · bear-idle/happy/dizzy · salmon-a/b · rock)
 */
'use strict';
(function (root) {
  'use strict';
  var GAME_ID = 'bear-salmon', GAME_NAME = '폭신곰 연어 캐치!', GAME_EMOJI = '🐻';
  var STYLE_ATTR = 'data-qk-style', STYLE_VALUE = 'bear-salmon';
  var ASSET_BASE = 'assets/minigames/bear-salmon/';
  var DEFAULT_MS = 10000, MIN_MS = 1000, LOW_MS = 3000;
  var DIZZY_MS = 350, HAPPY_MS = 380;           // 돌멩이 0.35초 흔들림 · 연어 기쁨 모션
  var LANE_MIN = 8, LANE_MAX = 92;              // 강물 안쪽 이동 범위 (%) — 좌우 강둑 각 5%
  var SPAWN_MIN = 11, SPAWN_MAX = 89;           // 등장 x 범위 (%)
  var SPEED = 95;                               // 키보드·터치/드래그·마우스 공통 최대 이동 %/s (8→92% ≈ 0.88초)
  var ROCK_RATIO = 0.6;                         // v3.6.0: 연어 : 돌멩이 = 40 : 60
  var ROCK_W = 0.65, SALMON_W = 0.95;           // 히트박스 폭 배율 (돌멩이 타이트 · 연어 손맛)
  var SILHOUETTE_TOP_FRAC = 0.009;              // bear-idle.webp 알파 실루엣 윗선 (2/220 px)
  var SILHOUETTE_HALF_FRAC = 0.357;             // 얼굴·상체 행(5~62%) 실루엣 반폭 중앙값 (/161px)
  var BEAR_BOTTOM_PCT = 4;                      // 곰 하반신이 화면 아래로 가려지는 비율 (CSS bottom: -4%)
  var VISIBLE_MAX_Y = 99;                       // 화면 밖(하단 가림)에서는 충돌 판정 안 함
  var HINT_FADE_MS = 1000;                      // 안내 문구 1초 뒤 페이드아웃
  var BOOST_PCT = [0, 3, 6];
  var BOOST_BASE_MS = 10000, BOOST_T2 = 6, BOOST_T1 = 3; // 10초 기준 6점↑ +6% · 3점↑ +3%

  /* ── 부스터 3등급 (시간 비례 스케일 · 순수 함수라 테스트에서 바로 확인해요) ── */
  function boostThresholds(durationMs) {
    var scale = Math.max(0.1, (Number(durationMs) || DEFAULT_MS) / BOOST_BASE_MS);
    return { t2: Math.ceil(BOOST_T2 * scale), t1: Math.ceil(BOOST_T1 * scale) };
  }
  function tierFor(score, durationMs) {
    var th = boostThresholds(durationMs), s = Math.max(0, Math.round(Number(score) || 0));
    return s >= th.t2 ? 2 : (s >= th.t1 ? 1 : 0);
  }

  function mk(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function nowT() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }

  var CSS_TEXT = '\n' +
    '.bsal,.bsal *,.bsal *::before,.bsal *::after{box-sizing:border-box}\n' +
    '.bsal{position:relative;width:100%;height:100%;min-height:360px;overflow:hidden;border-radius:18px;background:#2b8fd6;color:#243447;line-height:1.25;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif}\n' +
    '.bsal-stage{position:absolute;inset:0;background:#2b8fd6 url(' + ASSET_BASE + 'water-tile.webp) center/280px 560px repeat;animation:bsalFlow 5.2s linear infinite;touch-action:none;cursor:ew-resize;overflow:hidden}\n' +
    '@keyframes bsalFlow{from{background-position:0 0}to{background-position:0 560px}}\n' +
    '.bsal-bank{position:absolute;top:0;bottom:0;width:5%;z-index:1;pointer-events:none;background:url(' + ASSET_BASE + 'bank-edge.webp) center/100% 100% no-repeat;box-shadow:inset 0 0 12px rgba(20,60,90,.18)}\n' +
    '.bsal-bank-l{left:0}\n' +
    '.bsal-bank-r{right:0;transform:scaleX(-1)}\n' +
    '.bsal-hud{position:absolute;top:8px;left:0;right:0;z-index:6;display:flex;justify-content:center;align-items:center;gap:6px;flex-wrap:wrap;padding:0 8px;pointer-events:none}\n' +
    '.bsal-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.92);border:2px solid #e3f2ff;font-size:13px;font-weight:900;color:#23405a;box-shadow:0 2px 0 rgba(30,70,110,.2);white-space:nowrap}\n' +
    '.bsal-chip b{font-size:15px;color:#1c6fb0}\n' +
    '.bsal-boost[data-tier="2"]{background:linear-gradient(#fff2b8,#ffd76b);border-color:#ffc94a;color:#7a4a00}\n' +
    '.bsal-boost[data-tier="1"]{background:#e3f8ef;border-color:#9be3cd;color:#0f5f48}\n' +
    '.bsal-mute{pointer-events:auto;width:34px;height:34px;border-radius:50%;border:2px solid #e3f2ff;background:rgba(255,255,255,.94);font-size:15px;cursor:pointer;padding:0}\n' +
    '.bsal-stage.is-low .bsal-time{color:#c2410c}\n' +
    '.bsal-fx{position:absolute;inset:0;z-index:4;overflow:hidden;pointer-events:none}\n' +
    '.bsal-ent{position:absolute;pointer-events:none;will-change:top,left,transform;filter:drop-shadow(0 3px 0 rgba(15,50,80,.22))}\n' +
    '.bsal-salmon{width:clamp(46px,12.5vw,62px);height:auto}\n' +
    '.bsal-rock{width:calc(clamp(42px,11.5vw,56px) * var(--sz,1));height:auto}\n' +
    '.bsal-bear{position:absolute;bottom:-4%;left:50%;width:clamp(76px,21vw,108px);aspect-ratio:161/220;transform:translateX(-50%);z-index:3;pointer-events:none;filter:drop-shadow(0 5px 0 rgba(16,60,95,.28));will-change:left}\n' +
    '.bsal-bear img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;pointer-events:none;user-select:none;-webkit-user-drag:none}\n' +
    '.bsal-bear[data-state="idle"] .bsal-bear-img[data-pose="idle"]{opacity:1}\n' +
    '.bsal-bear[data-state="happy"] .bsal-bear-img[data-pose="happy"]{opacity:1}\n' +
    '.bsal-bear[data-state="dizzy"] .bsal-bear-img[data-pose="dizzy"]{opacity:1}\n' +
    '.bsal-bear[data-state="idle"]{animation:bsalBob 1.15s ease-in-out infinite}\n' +
    '@keyframes bsalBob{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-4px)}}\n' +
    '.bsal-bear[data-state="happy"]{animation:bsalHop .38s ease-out}\n' +
    '@keyframes bsalHop{0%{transform:translateX(-50%) translateY(0) scale(1)}40%{transform:translateX(-50%) translateY(-18px) scale(1.08)}100%{transform:translateX(-50%) translateY(0) scale(1)}}\n' +
    '.bsal-bear[data-state="dizzy"]{animation:bsalWobble .35s linear}\n' +
    '@keyframes bsalWobble{0%,100%{transform:translateX(-50%) rotate(0)}20%{transform:translateX(calc(-50% - 8px)) rotate(-9deg)}40%{transform:translateX(calc(-50% + 8px)) rotate(9deg)}60%{transform:translateX(calc(-50% - 5px)) rotate(-6deg)}80%{transform:translateX(calc(-50% + 5px)) rotate(6deg)}}\n' +
    '.bsal-drop{position:absolute;width:10px;height:13px;border-radius:60% 60% 55% 55%/72% 72% 45% 45%;background:rgba(255,255,255,.94);border:1.5px solid #86c9ea;transform:translate(-50%,-50%);animation:bsalDrop .55s ease-out forwards}\n' +
    '@keyframes bsalDrop{0%{opacity:1;transform:translate(-50%,-50%) scale(.7)}100%{opacity:0;transform:translate(calc(-50% + var(--dx,0px)),calc(-50% + var(--dy,-30px))) scale(1.05)}}\n' +
    '.bsal-dust{position:absolute;width:12px;height:12px;border-radius:50%;background:#ede3cf;border:1.5px solid #b8a988;transform:translate(-50%,-50%);animation:bsalDust .45s ease-out forwards}\n' +
    '@keyframes bsalDust{0%{opacity:1;transform:translate(-50%,-50%) scale(.6)}100%{opacity:0;transform:translate(calc(-50% + var(--dx,0px)),calc(-50% + var(--dy,-16px))) scale(1.15)}}\n' +
    '.bsal-pop{position:absolute;z-index:5;font-size:22px;font-weight:900;transform:translate(-50%,-50%);animation:bsalPop .68s ease-out forwards;text-shadow:0 2px 0 rgba(20,70,110,.65),0 0 5px rgba(0,0,0,.2);pointer-events:none}\n' +
    '.bsal-pop.is-plus{color:#ffffff}\n' +
    '.bsal-pop.is-minus{color:#ffe1b0}\n' +
    '@keyframes bsalPop{0%{opacity:0;transform:translate(-50%,-40%) scale(.7)}20%{opacity:1;transform:translate(-50%,-70%) scale(1.1)}100%{opacity:0;transform:translate(-50%,-190%) scale(1)}}\n' +
    '.bsal-hint{position:absolute;left:8px;bottom:8px;z-index:5;margin:0;padding:2px 10px;max-width:calc(100% - 16px);overflow:hidden;text-overflow:ellipsis;border-radius:999px;background:rgba(255,255,255,.66);font-size:clamp(9.5px,1.4vw,11px);font-weight:800;color:#2c5670;white-space:nowrap;pointer-events:none;transition:opacity .55s ease;opacity:1}\n' +
    '.bsal-hint.is-fade{opacity:0}\n' +
    '.bsal-result{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(12,42,72,.55)}\n' +
    '.bsal-result[hidden]{display:none}\n' +
    '.bsal-card{width:min(100%,380px);display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 16px 14px;border-radius:24px;background:linear-gradient(#ffffff,#eef8ff);border:3px solid #9fd4f2;box-shadow:0 14px 34px rgba(10,40,70,.35);text-align:center}\n' +
    '.bsal-card-title{font-size:14px;font-weight:900;color:#3d6a8a}\n' +
    '.bsal-card-score{font-size:44px;font-weight:900;color:#1c6fb0;line-height:1}\n' +
    '.bsal-card-score small{font-size:17px;color:#4e7690;margin-left:3px}\n' +
    '.bsal-card-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%;margin-top:4px}\n' +
    '.bsal-metric{display:flex;flex-direction:column;gap:1px;padding:6px 6px;border-radius:12px;background:#fff;border:1.5px solid #d9ecf8}\n' +
    '.bsal-metric small{font-size:11px;font-weight:800;color:#5b7b92}\n' +
    '.bsal-metric b{font-size:16px;font-weight:900;color:#23405a}\n' +
    '.bsal-card-bt{margin-top:2px;padding:4px 12px;border-radius:999px;background:#e3f8ef;font-size:13px;font-weight:900;color:#0f5f48}\n' +
    '.bsal-card-bt[data-tier="2"]{background:linear-gradient(#fff2b8,#ffd76b);color:#7a4a00}\n' +
    '.bsal-card-rule{font-size:11px;font-weight:800;color:#5b7b92;line-height:1.45;word-break:keep-all}\n' +
    '.bsal-card-foot{font-size:11px;font-weight:800;color:#7b95a8}\n';

  function ensureStyle(doc) {
    if (doc.querySelector('style[' + STYLE_ATTR + '="' + STYLE_VALUE + '"]')) return;
    var st = doc.createElement('style');
    st.setAttribute(STYLE_ATTR, STYLE_VALUE);
    st.textContent = CSS_TEXT;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function noopCtl() {
    return {
      stop: function () {}, destroy: function () {},
      getState: function () { return { id: GAME_ID, phase: 'noop', running: false, finished: false, stopped: false, destroyed: false, score: 0, caught: 0, pebbles: 0, misses: 0, durationMs: 0, timeLeftMs: 0 }; }
    };
  }

  function start(container, options) {
    if (!container || typeof container.appendChild !== 'function' || typeof document === 'undefined') {
      if (root.console && root.console.warn) root.console.warn('[bear-salmon] container 가 없어 실행하지 않아요');
      return noopCtl();
    }
    var opts = options || {};
    var rawDur = Number(opts.durationMs);
    var dur = (isFinite(rawDur) && rawDur >= MIN_MS) ? rawDur : DEFAULT_MS;
    var finishCb = (typeof opts.onFinish === 'function') ? opts.onFinish : null;
    var doc = container.ownerDocument || document;
    ensureStyle(doc);

    var score = 0, caught = 0, pebbles = 0, misses = 0, streak = 0, bestStreak = 0;
    var phase = 'playing', running = true, finished = false, stopped = false, destroyed = false, muted = false;
    var startedAt = nowT(), rafId = 0, pending = [], actx = null;
    var bearX = 50, targetX = null, keyDir = 0, dragging = false;
    var happyUntil = 0, dizzyUntil = 0, bearState = 'idle';
    var entities = [], spawnCount = 0, spawnSalmon = 0, spawnRock = 0, nextSpawnAt = 0;
    var viewW = 0, viewH = 0, bearW = 0, bearH = 0, viewTick = 0;
    var bearTopY = 60, bearBotY = VISIBLE_MAX_Y, bearHalfW = 4, rockHalfW = 2.6, salmonHalfW = 3.8;

    var rootEl = mk('div', 'bsal');
    rootEl.setAttribute('data-qk-game', GAME_ID);
    rootEl.setAttribute('role', 'group');
    rootEl.setAttribute('aria-label', GAME_NAME + ' 미니게임');

    var stage = mk('div', 'bsal-stage');
    var bankL = mk('div', 'bsal-bank bsal-bank-l'); bankL.setAttribute('aria-hidden', 'true');
    var bankR = mk('div', 'bsal-bank bsal-bank-r'); bankR.setAttribute('aria-hidden', 'true');
    var hud = mk('div', 'bsal-hud');
    var chipScore = add(mk('span', 'bsal-chip'), mk('span', 'bsal-score', '0'), (function () { var s = mk('span', null, '점'); return s; })());
    var chipTimeWrap = mk('span', 'bsal-chip');
    var timeV = add(chipTimeWrap, mk('span', null, '⏱ '), mk('b', 'bsal-time', (dur / 1000).toFixed(1)));
    add(chipTimeWrap, mk('span', null, '초'));
    var chipBoost = mk('span', 'bsal-chip bsal-boost'); chipBoost.setAttribute('data-tier', '0');
    var boostV = mk('b', null, '+0%');
    add(chipBoost, mk('span', null, '부스터 '), boostV);
    var muteBtn = mk('button', 'bsal-mute', '🔊');
    muteBtn.type = 'button'; muteBtn.setAttribute('aria-label', '소리 끄기'); muteBtn.setAttribute('aria-pressed', 'false');
    add(hud, chipScore, chipTimeWrap, chipBoost, muteBtn);

    var fx = mk('div', 'bsal-fx'); fx.setAttribute('aria-hidden', 'true');

    var bearEl = mk('div', 'bsal-bear'); bearEl.setAttribute('data-bsal-bear', ''); bearEl.setAttribute('data-state', 'idle');
    var poses = [['idle', 'bear-idle.webp', '폭신곰'], ['happy', 'bear-happy.webp', '연어를 잡은 폭신곰'], ['dizzy', 'bear-dizzy.webp', '돌멩이에 부딪힌 폭신곰']];
    for (var pi = 0; pi < poses.length; pi++) {
      var im = mk('img', 'bsal-bear-img');
      im.setAttribute('data-pose', poses[pi][0]);
      im.src = ASSET_BASE + poses[pi][1];
      im.alt = poses[pi][2];
      im.draggable = false;
      bearEl.appendChild(im);
    }
    var hint = mk('p', 'bsal-hint', '드래그 · ← → 이동 — 연어는 잡고, 돌멩이는 피해요!');

    add(stage, bankL, bankR, fx, bearEl, hud, hint);
    add(rootEl, stage);
    container.appendChild(rootEl);

    /* ── 소리 (Web Audio · 실패해도 조용히 무시) ── */
    function initAudio() {
      if (muted) return;
      try {
        if (!actx) { var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; actx = new AC(); }
        if (actx.state === 'suspended' && actx.resume) { var p = actx.resume(); if (p && p.catch) p.catch(function () {}); }
      } catch (e) { actx = null; }
    }
    function tone(o) {
      if (muted || !actx) return;
      try {
        var c = actx, t0 = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
        osc.type = o.type || 'sine';
        osc.frequency.setValueAtTime(o.from, t0);
        if (o.to && o.to !== o.from) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(o.vol || 0.14, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
        osc.connect(g); g.connect(c.destination);
        osc.start(t0); osc.stop(t0 + o.dur + 0.03);
      } catch (e) {}
    }
    function sfxCatch(n) {
      var b = 520 + Math.min(n - 1, 8) * 24;
      tone({ from: b, to: b * 1.55, dur: 0.1, type: 'triangle', vol: 0.13 });
      tone({ from: b * 1.6, to: b * 2.1, dur: 0.09, type: 'sine', vol: 0.07, delay: 0.05 });
    }
    function sfxHit() {
      tone({ from: 170, to: 95, dur: 0.16, type: 'square', vol: 0.07 });
      tone({ from: 120, to: 80, dur: 0.18, type: 'triangle', vol: 0.12, delay: 0.02 });
    }
    function sfxFinish() {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) tone({ from: notes[i], dur: 0.16, type: 'triangle', vol: 0.1, delay: i * 0.11 });
    }
    function toggleMute(ev) {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      muted = !muted;
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
      muteBtn.setAttribute('aria-pressed', String(muted));
      if (!muted) { initAudio(); tone({ from: 660, to: 880, dur: 0.09, type: 'sine', vol: 0.08 }); }
    }
    muteBtn.addEventListener('click', toggleMute);

    /* ── 타이머 헬퍼 (stop/destroy 시 전부 정리) ── */
    function later(fn, ms) {
      var id = setTimeout(function () {
        pending = pending.filter(function (x) { return x !== id; });
        if (!destroyed && !stopped) fn();
      }, ms);
      pending.push(id);
      return id;
    }
    function removeLater(node, ms) { later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms); }

    function measure() {
      viewW = Math.max(1, stage.clientWidth); viewH = Math.max(1, stage.clientHeight);
      bearW = bearEl.offsetWidth || 90; bearH = bearEl.offsetHeight || 120;
      // 히트박스: 변환(translate/scale 애니메이션)에 영향 없는 레이아웃 실측 + 알파 실루엣 비율
      var topPx = bearEl.offsetTop + bearH * SILHOUETTE_TOP_FRAC;
      var botPx = bearEl.offsetTop + bearH;
      bearTopY = topPx / viewH * 100;
      bearBotY = Math.min(VISIBLE_MAX_Y, botPx / viewH * 100);
      bearHalfW = (bearW * SILHOUETTE_HALF_FRAC) / viewW * 100;
      rockHalfW = bearHalfW * ROCK_W;
      salmonHalfW = bearHalfW * SALMON_W;
    }
    function remaining() { var r = dur - (nowT() - startedAt); return r > 0 ? r : 0; }
    function setTimer(rem) {
      timeV.textContent = (Math.max(0, rem) / 1000).toFixed(1);
      stage.classList.toggle('is-low', running && !finished && rem <= LOW_MS);
    }
    function updateHud() {
      chipScore.firstChild.textContent = String(score);
      var tier = tierFor(score, dur);
      boostV.textContent = '+' + BOOST_PCT[tier] + '%';
      chipBoost.setAttribute('data-tier', String(tier));
    }

    /* ── 종이 물방울 · 먼지 · 점수 팝 ── */
    function spawnDrops(xPct, yPct, count) {
      for (var i = 0; i < count; i++) {
        var d = mk('span', 'bsal-drop');
        d.style.left = xPct + '%'; d.style.top = yPct + '%';
        var ang = Math.random() * Math.PI * 2, dist = 22 + Math.random() * 34;
        d.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
        d.style.setProperty('--dy', Math.round(Math.sin(ang) * dist - 16) + 'px');
        fx.appendChild(d); removeLater(d, 580);
      }
    }
    function spawnDust(xPct, yPct, count) {
      for (var i = 0; i < count; i++) {
        var d = mk('span', 'bsal-dust');
        d.style.left = xPct + '%'; d.style.top = yPct + '%';
        var ang = Math.random() * Math.PI * 2, dist = 14 + Math.random() * 22;
        d.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
        d.style.setProperty('--dy', Math.round(Math.sin(ang) * dist - 12) + 'px');
        fx.appendChild(d); removeLater(d, 480);
      }
    }
    function spawnPop(xPct, yPct, delta) {
      var el = mk('span', 'bsal-pop ' + (delta >= 0 ? 'is-plus' : 'is-minus'), delta >= 0 ? ('+' + delta) : String(delta));
      el.style.left = xPct + '%'; el.style.top = (yPct - 6) + '%';
      fx.appendChild(el); removeLater(el, 720);
    }

    /* ── 내려오는 것들 (연어 · 돌멩이) ── */
    function spawnEntity(nowMs, progress) {
      var isRock = Math.random() < ROCK_RATIO;
      var el = mk('img', 'bsal-ent ' + (isRock ? 'bsal-rock' : 'bsal-salmon'));
      el.draggable = false;
      el.setAttribute('data-kind', isRock ? 'rock' : 'salmon');
      var x = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      var e;
      if (isRock) {
        el.src = ASSET_BASE + 'rock.webp';
        el.alt = '돌멩이';
        el.style.setProperty('--sz', (0.62 + Math.random() * 0.38).toFixed(2));
        spawnRock += 1;
        e = { type: 'rock', el: el, x: x, y: -9, vy: 27 + progress * 6 + Math.random() * 9, rot: Math.random() * 360, rotV: (Math.random() < 0.5 ? -1 : 1) * (85 + Math.random() * 130), t: 0 };
      } else {
        el.src = ASSET_BASE + 'salmon-a.webp';
        el.alt = '연어';
        spawnSalmon += 1;
        var amp = 2.5 + Math.random() * 4.0;
        var baseX = clamp(x, SPAWN_MIN + amp, SPAWN_MAX - amp);
        e = { type: 'salmon', el: el, x: baseX, baseX: baseX, y: -9, vy: 30 + progress * 7 + Math.random() * 8, t: 0, amp: amp, freq: 1.6 + Math.random() * 1.3, phase: Math.random() * Math.PI * 2, frame: -1, frameOffset: Math.floor(Math.random() * 300) };
      }
      el.style.left = e.x + '%'; el.style.top = e.y + '%';
      el.style.transform = 'translate(-50%,-50%)';
      stage.insertBefore(el, fx); // fx 아래 · 배경 위 (fx 다음에 bear/hud 가 있어요)
      entities.push(e);
      spawnCount += 1;
    }
    function removeEntity(e) {
      var i = entities.indexOf(e);
      if (i >= 0) entities.splice(i, 1);
      if (e.el && e.el.parentNode) e.el.parentNode.removeChild(e.el);
    }

    function catchSalmon(e, now) {
      caught += 1; score += 1; streak += 1; if (streak > bestStreak) bestStreak = streak;
      happyUntil = now + HAPPY_MS;
      spawnDrops(e.x, Math.min(92, e.y), 4 + Math.min(4, Math.floor(streak / 2)));
      spawnPop(bearX, e.y, 1);
      sfxCatch(streak);
      updateHud();
      removeEntity(e);
    }
    function hitRock(e, now) {
      pebbles += 1; streak = 0;
      var floor = score <= 0;
      score = Math.max(0, score - 1); // 최저 0점 바닥
      dizzyUntil = now + DIZZY_MS;     // 0.35초 어지럼/흔들림
      spawnDust(e.x, clamp(bearTopY + 4, 20, 95), 5);
      spawnPop(e.x, clamp(bearTopY, 20, 95), floor ? 0 : -1);
      sfxHit();
      updateHud();
      removeEntity(e);
    }

    /* ── 입력: 포인터(드래그·마우스 이동) + ←/→ ── */
    function xFromEvent(ev) {
      var r = stage.getBoundingClientRect();
      return clamp((ev.clientX - r.left) / Math.max(1, r.width) * 100, LANE_MIN, LANE_MAX);
    }
    var onStageDown = function (ev) {
      if (ev.button != null && ev.button !== 0) return;
      initAudio();
      dragging = true;
      targetX = xFromEvent(ev);
      try { stage.setPointerCapture(ev.pointerId); } catch (e) {}
      if (ev.cancelable) ev.preventDefault();
    };
    var onStageMove = function (ev) {
      if (ev.pointerType !== 'mouse' && !dragging) return; // 터치는 누른 채 끌 때만 · PC 마우스는 그냥 따라와요
      targetX = xFromEvent(ev);
    };
    var onStageUp = function () { dragging = false; };
    stage.addEventListener('pointerdown', onStageDown, { passive: false });
    stage.addEventListener('pointermove', onStageMove, { passive: true });
    stage.addEventListener('pointerup', onStageUp);
    stage.addEventListener('pointercancel', onStageUp);

    var onKey = function (ev) {
      if (destroyed || !running || phase !== 'playing') return;
      var t = ev.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      var d = 0;
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') d = -1;
      else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') d = 1;
      if (!d) return;
      if (ev.preventDefault) ev.preventDefault();
      initAudio();
      keyDir = (ev.type === 'keydown') ? d : 0;
      targetX = null; // 키를 쓰는 동안은 포인터 목표 해제
    };
    doc.addEventListener('keydown', onKey);
    doc.addEventListener('keyup', onKey);

    /* ── 메인 루프 ── */
    function tick() {
      if (!running) return;
      var now = nowT();
      var rem = remaining();
      if (rem <= 0) { setTimer(0); finish(); return; }
      setTimer(rem);

      viewTick += 1;
      if (viewTick % 20 === 1 || !viewW) measure();
      var dt = 1 / 60; // rAF 간격 기준 (아래에서 실측으로 보정)
      if (tick._last) dt = clamp((now - tick._last) / 1000, 0.001, 0.05);
      tick._last = now;

      // 곰 이동 — 키보드·터치/드래그·마우스 모두 같은 최대 SPEED (%/s) · 지수 보간 없음
      if (keyDir) {
        bearX += keyDir * SPEED * dt;
      } else if (targetX != null) {
        var diff = targetX - bearX, maxStep = SPEED * dt;
        bearX += Math.abs(diff) <= maxStep ? diff : (diff > 0 ? maxStep : -maxStep);
      }
      bearX = clamp(bearX, LANE_MIN, LANE_MAX);
      bearEl.style.left = bearX.toFixed(2) + '%';

      // 포즈 (happy > dizzy > idle · 실제로 바뀔 때만 dataset 갱신 → 애니메이션 재시작)
      var st = (now < dizzyUntil) ? 'dizzy' : (now < happyUntil ? 'happy' : 'idle');
      if (st !== bearState) { bearState = st; bearEl.setAttribute('data-state', st); }

      // 등장 타이밍 (진행할수록 조금씩 빨라져요)
      var progress = clamp(1 - rem / dur, 0, 1);
      if (!nextSpawnAt) nextSpawnAt = now + 600;
      if (now >= nextSpawnAt) {
        spawnEntity(now, progress);
        nextSpawnAt = now + (360 - 90 * progress) + Math.random() * 140;
      }

      for (var i = entities.length - 1; i >= 0; i--) {
        var e = entities[i];
        e.t += dt;
        e.y += e.vy * dt;
        if (e.type === 'salmon') {
          e.x = clamp(e.baseX + Math.sin(e.phase + e.t * e.freq) * e.amp, SPAWN_MIN, SPAWN_MAX);
          var fr = Math.floor((e.t * 1000 + e.frameOffset) / 140) % 2; // 2컷 꼬리 교차
          if (fr !== e.frame) {
            e.frame = fr;
            e.el.src = ASSET_BASE + (fr === 0 ? 'salmon-a.webp' : 'salmon-b.webp');
            e.el.setAttribute('data-frame', fr === 0 ? 'a' : 'b');
          }
          e.el.style.left = e.x.toFixed(2) + '%';
          e.el.style.top = e.y.toFixed(2) + '%';
          // 잡기 판정: 곰 얼굴·상체 실루엣 폭 ×0.95 · 머리 위쪽 여유 3% · 화면 밖(y>99) 판정 없음
          if (e.y >= bearTopY - 3 && e.y <= bearBotY && Math.abs(e.x - bearX) <= salmonHalfW) { catchSalmon(e, now); continue; }
          if (e.y > 106) { misses += 1; streak = 0; removeEntity(e); }
        } else {
          e.rot += e.rotV * dt;
          e.el.style.left = e.x.toFixed(2) + '%';
          e.el.style.top = e.y.toFixed(2) + '%';
          e.el.style.transform = 'translate(-50%,-50%) rotate(' + (e.rot % 360).toFixed(1) + 'deg)';
          // 돌멩이 충돌: 곰 얼굴·상체 실루엣 폭 ×0.65 (타이트) · 화면 밖(y>99) 판정 없음 → -1점 · 0.35초 어지럼
          if (e.y >= bearTopY && e.y <= bearBotY && Math.abs(e.x - bearX) <= rockHalfW) { hitRock(e, now); continue; }
          if (e.y > 106) removeEntity(e);
        }
      }

      stage.setAttribute('data-bear-x', bearX.toFixed(1));
      rafId = root.requestAnimationFrame(tick);
    }

    /* ── 결과 · 종료 계약 ── */
    function statsOf() {
      return {
        caught: caught, pebbles: pebbles, misses: misses, bestStreak: bestStreak,
        durationMs: dur, score: score, boosterPct: BOOST_PCT[tierFor(score, dur)], tier: tierFor(score, dur)
      };
    }
    function metric(label, value) {
      var c = mk('div', 'bsal-metric');
      add(c, mk('small', null, label), mk('b', null, value));
      return c;
    }
    function showResult() {
      var tier = tierFor(score, dur);
      var th = boostThresholds(dur);
      var sec = Math.round(dur / 1000);
      var overlay = mk('div', 'bsal-result'); overlay.id = 'bsal-result';
      var card = mk('div', 'bsal-card'); card.setAttribute('role', 'status');
      add(card, mk('div', 'bsal-card-title', GAME_EMOJI + ' ' + GAME_NAME + ' 끝!'));
      var sc = mk('div', 'bsal-card-score', String(score)); sc.appendChild(mk('small', null, '점'));
      card.appendChild(sc);
      var grid = mk('div', 'bsal-card-grid');
      add(grid,
        metric('잡은 연어', caught + '마리'),
        metric('맞은 돌멩이', pebbles + '번'),
        metric('놓친 연어', misses + '마리'),
        metric('최고 연속', bestStreak + '콤보'));
      card.appendChild(grid);
      var bt = mk('div', 'bsal-card-bt', '추천 부스터 +' + BOOST_PCT[tier] + '% · ' + (tier === 2 ? '최고 등급!' : (tier === 1 ? '좋아요!' : '다음엔 더!')));
      bt.setAttribute('data-tier', String(tier));
      card.appendChild(bt);
      card.appendChild(mk('div', 'bsal-card-rule', sec + '초 기준 ' + th.t2 + '점↑ +6% · ' + th.t1 + '~' + (th.t2 - 1) + '점 +3% · 그 아래 +0%'));
      card.appendChild(mk('div', 'bsal-card-foot', '제한시간 ' + sec + '초 · 연어 +1점 / 돌멩이 -1점(최저 0점)'));
      overlay.appendChild(card);
      rootEl.appendChild(overlay);
    }
    function teardown() {
      running = false;
      if (rafId) { try { root.cancelAnimationFrame(rafId); } catch (e) {} rafId = 0; }
      for (var i = 0; i < pending.length; i++) clearTimeout(pending[i]);
      pending = [];
      doc.removeEventListener('keydown', onKey);
      doc.removeEventListener('keyup', onKey);
      stage.removeEventListener('pointerdown', onStageDown);
      stage.removeEventListener('pointermove', onStageMove);
      stage.removeEventListener('pointerup', onStageUp);
      stage.removeEventListener('pointercancel', onStageUp);
      muteBtn.removeEventListener('click', toggleMute);
      for (var j = entities.length - 1; j >= 0; j--) if (entities[j].el && entities[j].el.parentNode) entities[j].el.parentNode.removeChild(entities[j].el);
      entities = [];
    }
    function finish() {
      if (finished || stopped || destroyed) return;
      finished = true; phase = 'finished';
      teardown();
      setTimer(0);
      stage.classList.remove('is-low');
      bearEl.setAttribute('data-state', 'idle');
      showResult();
      sfxFinish();
      var st = statsOf();
      if (finishCb) {
        try { finishCb(st.score, st); } catch (err) { if (root.console && root.console.error) root.console.error('[bear-salmon] onFinish error:', err); }
      }
    }
    function stop() {
      if (stopped || destroyed) return;
      stopped = true; phase = 'stopped';
      teardown();
      stage.classList.remove('is-low');
    }
    function destroy() {
      if (destroyed) return;
      if (!stopped) { stopped = true; teardown(); }
      destroyed = true; phase = 'destroyed';
      if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      if (actx) { try { if (actx.close) actx.close(); } catch (e) {} actx = null; }
      if (root.__qkBearSalmonCtl === ctl) root.__qkBearSalmonCtl = null;
    }
    function getState() {
      var active = running && !finished && !stopped && !destroyed;
      var t = nowT();
      return {
        id: GAME_ID, phase: phase, running: running, finished: finished, stopped: stopped, destroyed: destroyed,
        score: score, caught: caught, pebbles: pebbles, misses: misses, bestStreak: bestStreak, streak: streak,
        durationMs: dur, timeLeftMs: active ? Math.max(0, Math.round(remaining())) : 0,
        bearX: Math.round(bearX * 10) / 10, bearState: bearState, dragging: dragging,
        tier: tierFor(score, dur), boosterPct: BOOST_PCT[tierFor(score, dur)],
        thresholds: boostThresholds(dur), spawnCount: spawnCount, spawnedSalmon: spawnSalmon, spawnedRock: spawnRock, muted: muted,
        hitbox: { top: Math.round(bearTopY * 10) / 10, bottom: Math.round(bearBotY * 10) / 10, halfW: Math.round(bearHalfW * 100) / 100, rockHalfW: Math.round(rockHalfW * 100) / 100, salmonHalfW: Math.round(salmonHalfW * 100) / 100 },
        limits: { laneMin: LANE_MIN, laneMax: LANE_MAX, spawnMin: SPAWN_MIN, spawnMax: SPAWN_MAX, speed: SPEED, rockRatio: ROCK_RATIO },
        entities: entities.map(function (e) { return { kind: e.type, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10 }; })
      };
    }

    var ctl = { stop: stop, destroy: destroy, getState: getState };
    root.__qkBearSalmonCtl = ctl;

    measure();
    bearEl.style.left = bearX + '%';
    updateHud();
    setTimer(dur);
    startedAt = nowT();
    rafId = root.requestAnimationFrame(tick);
    later(finish, dur);
    later(function () { hint.classList.add('is-fade'); }, HINT_FADE_MS);
    return ctl;
  }

  var BearSalmonGame = {
    id: GAME_ID, name: GAME_NAME, emoji: GAME_EMOJI, start: start,
    boostThresholds: boostThresholds, tierFor: tierFor, BOOST_PCT: BOOST_PCT.slice()
  };
  if (root) root.BearSalmonGame = BearSalmonGame;
  if (typeof module !== 'undefined' && module.exports) module.exports = BearSalmonGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
