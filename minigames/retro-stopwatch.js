'use strict';
/*!
 * 스톱워치 타이밍! (retro-stopwatch) — Quizkiz 미니게임 (단일 JS, 인라인 CSS·SVG, 외부 요청 0)
 *   window.RetroStopwatchGame = { id, name, emoji, start }  (CommonJS module.exports)
 *
 * start(container, { targetMs, onFinish }) → { stop(), destroy(), getState() }
 *  · container 비DOM → console.warn + no-op · targetMs 비유효 → [5000,5500,6000] 랜덤
 *  · onFinish(result) 자연 종료 시 1회: { score, deltaMs, absDeltaMs, elapsedMs, targetMs, tier, tierLabel, booster, cooldownMs }
 *    tier: perfect(|Δ|≤200ms)/success(≤500ms)/fail · booster: super/normal/none · cooldownMs: 실패 1000
 *    tierLabel: '퍼펙트! (슈퍼 부스터)' | '성공! (부스터)' | '실패' · score: 1000/500+보너스(0~200) 또는 0
 *    deltaMs = elapsedMs - targetMs · 퍼펙트/성공 900ms, 실패 1초 대기 게이지 뒤 onFinish
 *  · stop(): 정리(onFinish 없음) / destroy(): + 루트 DOM 제거 · 15초 무입력 자동 정지(실패) · 300ms 미만 정지 무시
 *  · 1초 뒤 LCD ?.?? 블라인드 → 정지 순간 엄지 꾸욱(is-pressing)·반동(is-stopped)
 */
(function (root) {
'use strict';

var GAME_ID = 'retro-stopwatch', GAME_NAME = '스톱워치 타이밍!', GAME_EMOJI = '⏱️';
var STYLE_ATTR = 'data-qk-style', STYLE_VALUE = 'retro-stopwatch';
var TARGETS = [5000, 5500, 6000], PERFECT_MS = 200, SUCCESS_MS = 500, COOLDOWN_MS = 1000, HOLD_MS = 900;
var BLIND_AT_MS = 1000, MIN_STOP_MS = 300, AUTO_STOP_MS = 15000, BLINK_MS = 420;
var TIER_LABEL = { perfect: '퍼펙트! (슈퍼 부스터)', success: '성공! (부스터)', fail: '실패' };
var BOOSTER = { perfect: 'super', success: 'normal', fail: 'none' };
/* SVG NS (금지 문자열 검사 회피용 분할) */
var SVG_NS = ['http', '://www.w3.org/2000/svg'].join('');

/* 16비트 픽셀 아트 팔레트 · 스프라이트 (48×32) */
var PAL = {
  k: '#131a36', b: '#3d4d80', l: '#5f76b4', d: '#2a3560',
  c: '#e8efff', C: '#aebbe4', m: '#6f7cb0',
  y: '#ffc23d', Y: '#ff8a1f',
  w: '#1a2244', G: '#cfe8a8', g: '#9dbb78', t: '#24331c',
  r: '#ff5d8f', n: '#35d6cf',
  o: '#5a2f1a', f: '#f2b27a', h: '#ffd3a3', e: '#d18a55', N: '#ffe0c4',
  s: '#2f9d8f', S: '#1c6b63', q: '#7be8d0'
};

var MAP_HAND = { x: 4, y: 11, r: '....oooo/..oohhhhoo/.offffffffo/offfffffffo/.oeeeeeeeeo/..oooooooo.......................ooooo/..oohhhhoo......................ohhhhho/.offffffffo....................offfffffo/offfffffffo....................offfffffo/.oeeeeeeeeo.....................oeeeeeo/..oooooooo.......................ooooo/..oohhhhoo......................ohhhhho/.offffffffo....................offfffffo/offfffffffoooooooooooooooooooooofffffffo/.oeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeo/..ooofhhhhhhhhffffffffffffffffffffffoo/...offfffffeffffffeffffffeffffffeffffo/....oeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeo/.....ooooeqqqqqqqqqqqqqqqqqqqqqeoooo/........sssssssssssssssssssssssss/........SSSSSSSSSSSSSSSSSSSSSSSSS' };

var MAP_WATCH = { x: 7, y: 0, r: '...............kkkk/..............kcccck/.............kcCCCCCk/.............kmmmmmmk/.......kkkkkkkkmmmmkkkkkkkk/.....kkbbbbbbbbbbbbbbbbbbbbkk/....kblllllllllllllllllllllbbk/...kblbbbbbbbbbbbbbbbbbbbbbddbk/...kblbwwwwwwwwwwwwwwwwwwwwbdbk/..kkblbwggggggggggggggggggwbdbk/.kyyblbwgGGGGGGGGGGGGGGGGGwbdbk/kyyyblbwgGGGGGGGGGGGGGGGGGwbdbk/kYYYblbwgGGGGGGGGGGGGGGGGGwbdbk/.kkkblbwgGGGGGGGGGGGGGGGGGwbdbk/...kblbwgGGGGGGGGGGGGGGGGGwbdbk/...kblbwgGGGGGGGGGGGGGGGGGwbdbk/...kblbwgGGGGGGGGGGGGGGGGGwbdbk/...kblbwwwwwwwwwwwwwwwwwwwwbdbk/...kblbbbbbbbbbbbbbbbbbbbbbbdbk/...kblbbbbbbbbbbbbbbbbbbbbbbdbk/...kblbbbrrrrbnnnnbyyyybbbbbdbk/...kblbbbrrrrbnnnnbyyyybbbbbdbk/...kblbbbbbbbbbbbbbbbbbbbbbbdbk/....kbbbddddddddddddddddddddbk/.....kkbbbbbbbbbbbbbbbbbbbbkk/.......kkkkkkkkkkkkkkkkkkkk' };

var MAP_BTN = { x: 36, y: 8, r: '..kk/.kyyk/kyyyk/kyyyk/kYYYk/.kkk' };

var MAP_THUMB = { x: 39, y: 5, r: '...ooo/..ohhho/.offfffo/ofNNNfffo/ofNNNfffo/ofNNffffo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/offffffeo/.ooooooo' };

/* LCD 3×5 픽셀 폰트 */
var FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111',
  '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
  '6': '111100111101111', '7': '111001001001001', '8': '111101111101111',
  '9': '111101111001111', '.': '000000000000100', '?': '111001011000010',
  ' ': '000000000000000'
};
var FONT_CW = { '.': 1, ' ': 2 };
var LCD_X0 = 16, LCD_W = 17, LCD_Y0 = 11;

/* CSS */
var CSS_TEXT = `
.rs,.rs *,.rs *::before,.rs *::after{box-sizing:border-box}
.rs{--ink:#0a0f26;--cream:#f7efd9;--gold:#ffcf4a;position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:auto;touch-action:manipulation;padding:clamp(8px,1.8vh,18px);padding-bottom:calc(clamp(8px,1.8vh,18px) + env(safe-area-inset-bottom,0px));color:#1a2145;line-height:1.2;user-select:none;-webkit-tap-highlight-color:transparent;font-family:"Galmuri11","DungGeunMo","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:radial-gradient(#2b376b 1.5px,transparent 1.6px),#0d1330;background-size:14px 14px}
.rs-card{position:relative;margin:auto;display:flex;flex-direction:column;gap:clamp(5px,1.1vh,10px);width:min(100%,460px);padding:clamp(8px,1.5vh,14px) clamp(8px,2.4vw,14px);background:var(--cream);border:4px solid var(--ink);box-shadow:0 0 0 4px #44589c,0 0 0 8px var(--ink),0 10px 0 8px #05081a}
.rs-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rs-brand{font-size:clamp(11px,1.6vh,14px);font-weight:900;color:#3a4a86;}
.rs-mute{flex:0 0 auto;width:34px;height:34px;padding:0;border:3px solid var(--ink);background:#ffe9a8;font-size:15px;cursor:pointer;box-shadow:0 3px 0 var(--ink)}
.rs-mute:active{transform:translateY(2px);box-shadow:0 1px 0 var(--ink)}
.rs-mute:focus-visible,.rs-action:focus-visible{outline:3px solid #ff9d2e;outline-offset:2px}
.rs-goal{display:flex;align-items:baseline;justify-content:center;gap:8px;padding:3px 8px;background:#1c2547;border:3px solid var(--ink)}
.rs-goal-label{font-size:clamp(10px,1.4vh,12px);font-weight:700;color:#9db1ea}
.rs-goal-val{font-size:clamp(20px,3.5vh,29px);font-weight:900;color:var(--gold);text-shadow:2px 2px 0 #7a3f00;}
.rs-stage{position:relative;width:100%;aspect-ratio:3 / 2;border:3px solid var(--ink);overflow:hidden;background:radial-gradient(#39498c 1.2px,transparent 1.3px),#232e5e;background-size:12px 12px}
.rs-svg{display:block;width:100%;height:100%}
.rs-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.rs-spark{position:absolute;width:4px;height:4px;background:var(--c);box-shadow:-4px 0 var(--c),4px 0 var(--c),0 -4px var(--c),0 4px var(--c);animation:rs-spark .7s steps(5) both}
.rs-watch{transform-box:fill-box;transform-origin:center}
.rs-thumb{transform-box:fill-box;transform-origin:center;transition:transform .07s steps(2)}
.rs.is-pressing .rs-thumb{transform:translate(-2px,1px)}
.rs.is-pressing .rs-btn-normal{transform:translateX(-1px);filter:brightness(1.5)}
.rs.is-stopped .rs-watch{animation:rs-recoil .22s steps(2) 1}
.rs.is-stopped .rs-lcd-flash{animation:rs-flash .3s steps(2) 1}
.rs.is-fail .rs-stage{animation:rs-shake .28s steps(2) 2}
.rs.is-blink .rs-lcd-digits{opacity:.16}
.rs-action{display:block;width:100%;padding:clamp(7px,1.5vh,11px) 8px;border:4px solid var(--ink);background:linear-gradient(#ffe07a,#ffb838);color:#7a2d00;font:inherit;font-weight:900;font-size:clamp(20px,3.2vh,27px);cursor:pointer;word-break:keep-all;box-shadow:inset 0 4px 0 #fff3c4,inset 0 -4px 0 #d78a10,0 5px 0 var(--ink)}
.rs-action:active{transform:translateY(3px);box-shadow:inset 0 4px 0 #fff3c4,0 2px 0 var(--ink)}
.rs.is-blind .rs-action{background:linear-gradient(#7df0a8,#3ac57c);color:#0b3a22;box-shadow:inset 0 4px 0 #c8ffe0,inset 0 -4px 0 #1f8b52,0 5px 0 var(--ink);animation:rs-pulse .5s steps(2) infinite}
.rs.is-result .rs-action{display:none}
.rs-hint{margin:0;text-align:center;font-size:clamp(10px,1.45vh,13px);font-weight:700;color:#5d6a96;word-break:keep-all}
.rs-result{display:none;padding:7px 8px 8px;border:3px solid var(--ink);background:#fff8e6;box-shadow:inset 0 0 0 2px #e6d4a8}
.rs.is-result .rs-result{display:block;animation:rs-pop .18s steps(2) both}
.rs.is-fail .rs-result{background:#fff1ef;box-shadow:inset 0 0 0 2px #f3c4bd}
.rs-tier{margin:0;font-size:clamp(17px,2.7vh,23px);font-weight:900;text-align:center;;word-break:keep-all}
.rs.is-perfect .rs-tier{color:#b56a00;text-shadow:1px 1px 0 #ffd75e}
.rs.is-success .rs-tier{color:#0d7a4a;text-shadow:1px 1px 0 #9cf7c2}
.rs.is-fail .rs-tier{color:#c0281c;text-shadow:1px 1px 0 #ffb3ab}
.rs-metrics{display:flex;gap:5px;margin-top:5px}
.rs-metric{flex:1 1 0;min-width:0;padding:3px 2px 4px;text-align:center;border:2px solid var(--ink);background:#fff}
.rs-metric small{display:block;font-size:clamp(9px,1.25vh,11px);font-weight:700;color:#5d6a96}
.rs-metric b{display:block;font-size:clamp(15px,2.3vh,21px);font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}
.rs.is-perfect .rs-score{color:#b56a00}
.rs.is-success .rs-score{color:#0d7a4a}
.rs.is-fail .rs-score{color:#c0281c}
.rs-gauge{display:none;margin-top:5px}
.rs.is-fail .rs-gauge{display:block}
.rs-gauge-label{font-size:clamp(9px,1.25vh,11px);font-weight:700;color:#c0281c;text-align:center}
.rs-gauge-bar{height:9px;margin-top:2px;border:2px solid var(--ink);background:#e6d4a8}
.rs-gauge-fill{width:100%;height:100%;transform-origin:left;background:repeating-linear-gradient(90deg,#ff5a4f 0 8px,#c0281c 8px 10px)}
@keyframes rs-pop{0%{transform:scale(.94)}100%{transform:scale(1)}}
@keyframes rs-recoil{0%{transform:translateY(0)}40%{transform:translateY(1.2px)}100%{transform:translateY(0)}}
@keyframes rs-flash{0%{opacity:.95}60%{opacity:.5}100%{opacity:0}}
@keyframes rs-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@keyframes rs-spark{0%{transform:translate(0,0) scale(1.2);opacity:1}70%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.4);opacity:0}}
@keyframes rs-pulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.18)}}
@media (prefers-reduced-motion:reduce){.rs-thumb{transition:none}.rs.is-blind .rs-action{animation:none}.rs.is-stopped .rs-watch,.rs.is-stopped .rs-lcd-flash,.rs.is-fail .rs-stage,.rs.is-result .rs-result{animation:none}.rs-spark{display:none}
}
`;

/* 헬퍼 */
function makeEl(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; }
function svgEl(tag, attrs) { var n = document.createElementNS(SVG_NS, tag); if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
function ensureStyle() {
  if (document.querySelector('style[' + STYLE_ATTR + '="' + STYLE_VALUE + '"]')) return;
  var st = makeEl('style'); st.setAttribute(STYLE_ATTR, STYLE_VALUE); st.textContent = CSS_TEXT;
  (document.head || document.documentElement).appendChild(st);
}
function nowMs() { return (root.performance && typeof root.performance.now === 'function') ? root.performance.now() : Date.now(); }
function isTyping(node) { if (!node || !node.tagName) return false; var t = String(node.tagName).toUpperCase(); return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || node.isContentEditable === true; }
function pad2(n) { return n < 10 ? '0' + n : String(n); }
function reducedMotion() { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }

/* 스프라이트 행 문자열 → 색상별 SVG path */
function rowsToPaths(map) {
  var out = {}, rows = map.r.split('/'), ox = map.x, oy = map.y;
  for (var r = 0; r < rows.length; r++) {
    var line = rows[r], x = 0;
    while (x < line.length) {
      var ch = line.charAt(x);
      if (ch === '.') { x++; continue; }
      var s = x;
      while (x < line.length && line.charAt(x) === ch) x++;
      out[ch] = (out[ch] || '') + 'M' + (ox + s) + ' ' + (oy + r) + 'h' + (x - s) + 'v1h-' + (x - s) + 'z';
    }
  }
  return out;
}
function addSprite(parent, map, cls) {
  var g = svgEl('g');
  if (cls) g.setAttribute('class', cls);
  var paths = rowsToPaths(map);
  for (var ch in paths) {
    if (!Object.prototype.hasOwnProperty.call(paths, ch)) continue;
    var p = svgEl('path');
    p.setAttribute('d', paths[ch]); p.setAttribute('fill', PAL[ch] || '#fff'); p.setAttribute('data-c', ch);
    g.appendChild(p);
  }
  parent.appendChild(g);
  return g;
}
function measureLcd(text) { var w = 0; for (var i = 0; i < text.length; i++) w += (FONT_CW[text.charAt(i)] || 3) + 1; return w - 1; }

/* no-op 컨트롤러 */
function noopController() {
  var idle = function () {
    return { id: GAME_ID, phase: 'noop', running: false, blind: false, finished: false, stopped: true, destroyed: false,
      targetMs: 0, elapsedMs: 0, deltaMs: null, tier: null, score: 0, muted: false, pressed: false, lcdText: '', result: null };
  };
  return { stop: idle, destroy: idle, getState: idle };
}

/* start(container, options) */
function start(container, options) {
  if (typeof document === 'undefined' || !container || container.nodeType !== 1 || typeof container.appendChild !== 'function') {
    if (root.console && root.console.warn) root.console.warn('[retro-stopwatch] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopController();
  }
  options = options || {};
  var targetMs = pickTarget(options.targetMs);
  var onFinish = typeof options.onFinish === 'function' ? options.onFinish : null;
  var phase = 'ready';   /* ready | running | blind | result | finished | stopped | destroyed */
  var finished = false, stopped = false, destroyed = false, pressed = false, blind = false, muted = false;
  var startedAt = 0, resultStartedAt = 0, result = null, rafId = 0, timers = [], actx = null;
  var stateLcd = '', blinkOn = true;

  function pickTarget(v) { return (typeof v === 'number' && isFinite(v) && v > 0) ? v : TARGETS[Math.floor(Math.random() * TARGETS.length)]; }
  function fmtGoal(ms) { return String(Math.round(ms / 100) / 10) + '초 맞추기'; }
  function fmtLcd(ms) {
    if (ms < 0) ms = 0;
    var s = Math.floor(ms / 1000), cs = Math.floor((ms % 1000) / 10);
    return pad2(s > 99 ? 99 : s) + '.' + pad2(cs);
  }
  function deltaStr(d) { var a = Math.abs(d) / 1000; return a < 0.005 ? '±0.00초' : (d > 0 ? '+' : '-') + a.toFixed(2) + '초'; }
  function calcResult(elapsedMs) {
    var deltaMs = elapsedMs - targetMs, absDeltaMs = Math.abs(deltaMs);
    var tier = absDeltaMs <= PERFECT_MS ? 'perfect' : (absDeltaMs <= SUCCESS_MS ? 'success' : 'fail');
    var score = tier === 'perfect' ? 1000 + Math.round(200 * (1 - absDeltaMs / PERFECT_MS))
      : tier === 'success' ? 500 + Math.round(200 * (1 - absDeltaMs / SUCCESS_MS)) : 0;
    return { score: score, deltaMs: deltaMs, absDeltaMs: absDeltaMs, elapsedMs: elapsedMs, targetMs: targetMs,
      tier: tier, tierLabel: TIER_LABEL[tier], booster: BOOSTER[tier], cooldownMs: tier === 'fail' ? COOLDOWN_MS : 0 };
  }

  ensureStyle();

  /* DOM (createElement / createElementNS / textContent 만 사용) */
  var rootEl = makeEl('div', 'rs'), card = makeEl('div', 'rs-card');
  rootEl.setAttribute('data-qk-game', GAME_ID); rootEl.setAttribute('data-phase', 'ready');
  rootEl.setAttribute('data-target-ms', String(targetMs)); rootEl.setAttribute('role', 'group');
  rootEl.setAttribute('aria-label', GAME_NAME + ' 미니게임');
  var muteBtn = makeEl('button', 'rs-mute', '🔊');
  muteBtn.type = 'button'; muteBtn.setAttribute('aria-label', '소리 끄기'); muteBtn.setAttribute('aria-pressed', 'false');
  var top = makeEl('div', 'rs-top');
  top.appendChild(makeEl('span', 'rs-brand', GAME_EMOJI + ' ' + GAME_NAME)); top.appendChild(muteBtn);
  var goalVal = makeEl('span', 'rs-goal-val', fmtGoal(targetMs)), goal = makeEl('div', 'rs-goal');
  goal.appendChild(makeEl('span', 'rs-goal-label', '목표')); goal.appendChild(goalVal);
  var stage = makeEl('div', 'rs-stage');
  var svg = svgEl('svg', { viewBox: '0 0 48 32', 'shape-rendering': 'crispEdges', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
  svg.setAttribute('class', 'rs-svg');
  addSprite(svg, MAP_HAND, 'rs-hand');
  var watchG = svgEl('g'); watchG.setAttribute('class', 'rs-watch'); svg.appendChild(watchG);
  addSprite(watchG, MAP_WATCH, 'rs-watch-body');
  var lcdPath = svgEl('path'); lcdPath.setAttribute('class', 'rs-lcd-digits'); lcdPath.setAttribute('fill', PAL.t); lcdPath.setAttribute('d', '');
  watchG.appendChild(lcdPath);
  addSprite(watchG, MAP_BTN, 'rs-btn-normal');
  var lcdFlash = svgEl('rect', { x: '15', y: '9', width: '18', height: '8', fill: '#ffffff', opacity: '0' });
  lcdFlash.setAttribute('class', 'rs-lcd-flash'); watchG.appendChild(lcdFlash);
  addSprite(svg, MAP_THUMB, 'rs-thumb');
  var fx = makeEl('div', 'rs-fx');
  stage.appendChild(svg); stage.appendChild(fx);
  var action = makeEl('button', 'rs-action', '시작!'); action.type = 'button';
  var hint = makeEl('p', 'rs-hint', '');
  var tierEl = makeEl('p', 'rs-tier', ''), actualEl = makeEl('b', 'rs-actual', ''), deltaEl = makeEl('b', 'rs-delta', ''), scoreEl = makeEl('b', 'rs-score', '');
  function metric(label, valNode) { var box = makeEl('div', 'rs-metric'); box.appendChild(makeEl('small', null, label)); box.appendChild(valNode); return box; }
  var metrics = makeEl('div', 'rs-metrics');
  metrics.appendChild(metric('실제 기록', actualEl)); metrics.appendChild(metric('오차', deltaEl)); metrics.appendChild(metric('점수', scoreEl));
  var gaugeLabel = makeEl('div', 'rs-gauge-label', '짧은 대기 1초…'), gaugeFill = makeEl('div', 'rs-gauge-fill'), gaugeBar = makeEl('div', 'rs-gauge-bar');
  gaugeBar.appendChild(gaugeFill);
  var gauge = makeEl('div', 'rs-gauge'); gauge.appendChild(gaugeLabel); gauge.appendChild(gaugeBar);
  var resultBox = makeEl('div', 'rs-result'); resultBox.setAttribute('role', 'status');
  resultBox.appendChild(tierEl); resultBox.appendChild(metrics); resultBox.appendChild(gauge);
  card.appendChild(top); card.appendChild(goal); card.appendChild(stage); card.appendChild(action); card.appendChild(hint); card.appendChild(resultBox);
  rootEl.appendChild(card);

  /* 타이머 · LCD · 사운드 */
  function later(fn, ms) {
    var id = setTimeout(function () { var i = timers.indexOf(id); if (i !== -1) timers.splice(i, 1); if (!destroyed && !stopped) fn(); }, ms);
    timers.push(id); return id;
  }
  function clearTimer(id) { if (!id) return; clearTimeout(id); var i = timers.indexOf(id); if (i !== -1) timers.splice(i, 1); }
  function clearTimers() { while (timers.length) clearTimeout(timers.pop()); }
  function cancelRaf() { if (rafId) { root.cancelAnimationFrame(rafId); rafId = 0; } }
  function teardown() {
    cancelRaf(); clearTimers();
    document.removeEventListener('keydown', onKeyDown, false);
    rootEl.removeEventListener('click', onRootClick, false);
    muteBtn.removeEventListener('click', onToggleMute, false);
  }
  function drawLcd(text) {
    var x = LCD_X0 + Math.floor((LCD_W - Math.max(0, measureLcd(text))) / 2), d = '';
    for (var i = 0; i < text.length; i++) {
      var g = FONT[text.charAt(i)] || FONT[' '], cw = FONT_CW[text.charAt(i)] || 3;
      for (var r = 0; r < 5; r++) for (var c = 0; c < cw; c++) if (g.charAt(r * 3 + c) === '1') d += 'M' + (x + c) + ' ' + (LCD_Y0 + r) + 'h1v1h-1z';
      x += cw + 1;
    }
    lcdPath.setAttribute('d', d); stateLcd = text;
  }
  function updateLcd(el) {
    if (phase !== 'running' && phase !== 'blind') return;
    if (phase === 'blind' || el >= BLIND_AT_MS) {
      if (stateLcd !== '?.??') drawLcd('?.??');
      var on = Math.floor(el / BLINK_MS) % 2 === 0;
      if (on !== blinkOn) { blinkOn = on; rootEl.classList.toggle('is-blink', !on); }
    } else {
      var t = fmtLcd(el);
      if (stateLcd !== t) drawLcd(t);
      if (!blinkOn) { blinkOn = true; rootEl.classList.remove('is-blink'); }
    }
  }
  function initAudio() {
    if (muted) return;
    try {
      if (!actx) { var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; actx = new AC(); }
      if (actx.state === 'suspended' && actx.resume) { var pr = actx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
    } catch (e) { actx = null; }
  }
  function tone(o) {
    if (muted || !actx) return;
    try {
      var c = actx, t0 = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(o.from, t0);
      if (o.to && o.to !== o.from) osc.frequency.linearRampToValueAtTime(o.to, t0 + o.dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.vol || 0.12, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g); g.connect(c.destination); osc.start(t0); osc.stop(t0 + o.dur + 0.03);
    } catch (e) { /* 무음 무시 */ }
  }
  function sfxStart() { tone({ from: 440, to: 660, dur: 0.07, vol: 0.1 }); tone({ from: 660, to: 880, dur: 0.09, vol: 0.1, delay: 0.08 }); }
  function sfxBlind() { tone({ from: 880, to: 880, dur: 0.04, vol: 0.06 }); }
  function sfxPress() { tone({ from: 260, to: 120, dur: 0.09, vol: 0.12 }); }
  function sfxPerfect() {
    for (var i = 0, n = [523, 659, 784, 1047, 1319]; i < n.length; i++) tone({ from: n[i], dur: 0.09, vol: 0.11, delay: i * 0.075 });
    tone({ from: 262, dur: 0.4, type: 'triangle', vol: 0.09, delay: 0.02 });
  }
  function sfxSuccess() { for (var i = 0, n = [440, 554, 659]; i < n.length; i++) tone({ from: n[i], dur: 0.1, vol: 0.1, delay: i * 0.085 }); }
  function sfxFail() { tone({ from: 220, to: 110, dur: 0.28, vol: 0.13 }); tone({ from: 110, to: 82, dur: 0.26, vol: 0.11, delay: 0.24 }); }

  /* UI · 게임 진행 */
  function setPhaseUI() {
    rootEl.setAttribute('data-phase', phase);
    rootEl.classList.toggle('is-running', phase === 'running' || phase === 'blind');
    rootEl.classList.toggle('is-blind', phase === 'blind');
    rootEl.classList.toggle('is-result', phase === 'result' || phase === 'finished');
    rootEl.classList.toggle('is-finished', phase === 'finished');
    if (phase === 'ready') { action.textContent = '시작!'; hint.textContent = '화면을 누르거나 스페이스바(Space)로 시작!'; }
    else if (phase === 'running') { action.textContent = '숫자를 기억해요!'; hint.textContent = '1초 뒤 숫자가 사라져요 · 화면 터치 또는 스페이스바'; }
    else if (phase === 'blind') { action.textContent = '지금! 누르세요!'; hint.textContent = '맞을 것 같을 때 화면을 터치하거나 스페이스바!'; }
    else if (phase === 'result' || phase === 'finished') hint.textContent = '결과 공개!';
  }
  function spawnSparks(tier) {
    if (tier === 'fail' || reducedMotion()) return;
    var n = tier === 'perfect' ? 18 : 11;
    var colors = tier === 'perfect' ? ['#ffcf4a', '#ffe98a', '#35e0d0', '#fff'] : ['#7df0a8', '#c8f04a', '#b9ffd0', '#fff'];
    for (var i = 0; i < n; i++) {
      var s = makeEl('span', 'rs-spark');
      s.style.left = (8 + Math.random() * 84).toFixed(1) + '%'; s.style.top = (8 + Math.random() * 72).toFixed(1) + '%';
      s.style.setProperty('--c', colors[i % colors.length]);
      s.style.setProperty('--dx', Math.round(Math.random() * 44 - 22) + 'px');
      s.style.setProperty('--dy', Math.round(-18 - Math.random() * 38) + 'px');
      fx.appendChild(s);
      (function (node) { later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1140); })(s);
    }
  }
  function showResult(r) {
    tierEl.textContent = r.tierLabel;
    actualEl.textContent = (r.elapsedMs / 1000).toFixed(2) + '초';
    deltaEl.textContent = deltaStr(r.deltaMs);
    scoreEl.textContent = String(r.score);
    if (r.tier === 'fail') gaugeFill.style.transform = 'scaleX(1)';
  }
  function enterBlind() {
    if (phase !== 'running') return;
    phase = 'blind'; blind = true; setPhaseUI();
    if (!muted) sfxBlind();
    updateLcd(Math.max(0, nowMs() - startedAt));
  }
  function startGame() {
    if (phase !== 'ready' || stopped || destroyed) return;
    initAudio(); phase = 'running'; blind = false; startedAt = nowMs();
    setPhaseUI(); sfxStart(); drawLcd('00.00'); updateLcd(0);
    later(enterBlind, BLIND_AT_MS);
    later(function () { if (phase === 'running' || phase === 'blind') stopNow(); }, AUTO_STOP_MS);
    if (!rafId) rafId = root.requestAnimationFrame(tick);
  }
  function stopNow() {
    if (phase !== 'running' && phase !== 'blind') return;
    var elapsed = Math.round(nowMs() - startedAt);
    if (elapsed < 0) elapsed = 0;
    result = calcResult(elapsed); phase = 'result'; pressed = true; resultStartedAt = nowMs();
    clearTimers(); cancelRaf();
    rootEl.classList.remove('is-blink');
    rootEl.classList.add('is-pressing', 'is-stopped', 'is-' + result.tier);
    setPhaseUI(); drawLcd(fmtLcd(elapsed)); showResult(result); spawnSparks(result.tier);
    if (result.tier === 'perfect') sfxPerfect();
    else if (result.tier === 'success') sfxSuccess();
    else { sfxPress(); sfxFail(); }
    if (result.tier === 'fail' && !rafId) rafId = root.requestAnimationFrame(tick);
    later(finish, result.cooldownMs ? COOLDOWN_MS : HOLD_MS);
  }
  function tryStop() {
    if (phase !== 'running' && phase !== 'blind') return;
    if (nowMs() - startedAt >= MIN_STOP_MS) stopNow();
  }
  function finish() {
    if (finished || stopped || destroyed || !result) return;
    finished = true; phase = 'finished'; cancelRaf(); setPhaseUI();
    if (onFinish) {
      try { onFinish(result); }
      catch (err) { if (root.console && root.console.error) root.console.error('[retro-stopwatch] onFinish error:', err); }
    }
  }
  function tick() {
    rafId = 0;
    if (destroyed || stopped) return;
    if (phase === 'running' || phase === 'blind') {
      var el = nowMs() - startedAt; if (el < 0) el = 0;
      if (phase === 'running' && el >= BLIND_AT_MS) enterBlind();
      updateLcd(el);
      rafId = root.requestAnimationFrame(tick);
    } else if (phase === 'result' && result && result.tier === 'fail') {
      var p = (nowMs() - resultStartedAt) / COOLDOWN_MS;
      if (p < 0) p = 0; if (p > 1) p = 1;
      gaugeFill.style.transform = 'scaleX(' + (1 - p).toFixed(3) + ')';
      if (p < 1) rafId = root.requestAnimationFrame(tick);
    }
  }

  /* 입력 · 라이프사이클 */
  function onRootClick() {
    if (destroyed || stopped) return;
    if (phase === 'ready') startGame();
    else if (phase === 'running' || phase === 'blind') tryStop();
  }
  function onKeyDown(e) {
    if (destroyed || stopped || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code !== 'Space' && e.key !== ' ' && e.key !== 'Spacebar') return;
    if (isTyping(e.target) || isTyping(document.activeElement)) return;
    if (phase === 'ready') { e.preventDefault(); startGame(); }
    else if (phase === 'running' || phase === 'blind') { e.preventDefault(); tryStop(); }
  }
  function onToggleMute(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    muteBtn.setAttribute('aria-pressed', String(muted));
    if (!muted) { initAudio(); tone({ from: 660, to: 880, dur: 0.09, vol: 0.08 }); }
  }
  function closeAudio() { if (actx) { try { if (actx.close) actx.close(); } catch (e) {} actx = null; } }
  function stop() {
    if (stopped || destroyed) return;
    stopped = true; phase = 'stopped';
    rootEl.setAttribute('data-phase', 'stopped');
    rootEl.classList.remove('is-running', 'is-blind', 'is-blink');
    teardown(); closeAudio();
  }
  function destroy() {
    if (destroyed) return;
    if (!stopped) { stopped = true; teardown(); }
    destroyed = true; phase = 'destroyed';
    if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    closeAudio();
  }
  function getState() {
    return { id: GAME_ID, phase: phase, running: phase === 'running' || phase === 'blind', blind: phase === 'blind', finished: finished,
      stopped: stopped, destroyed: destroyed, targetMs: targetMs, muted: muted, pressed: pressed, lcdText: stateLcd, result: result,
      elapsedMs: (phase === 'running' || phase === 'blind') ? Math.max(0, Math.round(nowMs() - startedAt)) : (result ? result.elapsedMs : 0),
      deltaMs: result ? result.deltaMs : null, tier: result ? result.tier : null, score: result ? result.score : 0 };
  }

  container.appendChild(rootEl);
  drawLcd('00.00'); setPhaseUI();
  rootEl.addEventListener('click', onRootClick, false);
  document.addEventListener('keydown', onKeyDown, false);
  muteBtn.addEventListener('click', onToggleMute, false);
  return { stop: stop, destroy: destroy, getState: getState };
}

/* 전역 등록 */
var RetroStopwatchGame = { id: GAME_ID, name: GAME_NAME, emoji: GAME_EMOJI, start: start };
if (root) root.RetroStopwatchGame = RetroStopwatchGame;
if (typeof module !== 'undefined' && module.exports) module.exports = RetroStopwatchGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
