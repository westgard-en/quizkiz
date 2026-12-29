'use strict';
/*!
 * 한 줄 팡! (line-pang) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS, 외부 요청 0)
 * window.LinePangGame = { id, name, emoji, start } (module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *  · container 비DOM → console.warn + no-op · durationMs 비유효 → 10000 · onFinish(score, stats) 자연 종료 시 1회(score, stats={score,lines,maxCombo,hits,misses,durationMs})
 *  · stop()/destroy(): 정리 + onFinish 없음(destroy 는 루트 DOM 제거) · 활성 줄 빈칸(1~2칸)과 맞는 후보 1개를 탭/클릭 또는 1·2·3 키로 선택
 *  · 정답 100+(콤보-1)×20, 오답 콤보 0 + 220ms 쿨다운
 */
(function (root) {
'use strict';

var GAME_ID = 'line-pang', GAME_NAME = '한 줄 팡!', GAME_EMOJI = '🍪';
var STYLE_ATTR = 'data-qk-style', STYLE_VALUE = 'line-pang';
var DEFAULT_MS = 10000, COLS = 7, LOW_MS = 3000, COOLDOWN_MS = 220;
var FILL_MS = 150, SLIDE_MS = 220, READY_MS = FILL_MS + SLIDE_MS + 30;
var BASE_POINTS = 100, COMBO_STEP = 20;

var KINDS = [
  { id: 'single', label: '한 칸', step: 0, maxStart: 6 }, { id: 'pair-tight', label: '붙은 두 칸', step: 1, maxStart: 5 },
  { id: 'pair-gap1', label: '한 칸 띄운 두 칸', step: 2, maxStart: 4 }, { id: 'pair-gap2', label: '두 칸 띄운 두 칸', step: 3, maxStart: 3 },
  { id: 'pair-gap3', label: '세 칸 띄운 두 칸', step: 4, maxStart: 2 }
];
var PASTELS = ['lp-c1', 'lp-c2', 'lp-c3', 'lp-c4', 'lp-c5', 'lp-c6'];
var PARTICLE_COLORS = ['#ffb3c7', '#ffcf9e', '#ffe98a', '#9fe8c6', '#a8d8ff', '#cdb6ff'];

function randInt(n) { return Math.floor(Math.random() * n); }
function shuffle(a) {
  for (var i = a.length - 1; i > 0; i--) { var j = randInt(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function gapsFor(k, s) { return k.step ? [s, s + k.step] : [s]; }
function kindById(id) {
  for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === id) return KINDS[i];
  return KINDS[0];
}
function createRound() {
  var kind = KINDS[randInt(KINDS.length)], gaps = gapsFor(kind, randInt(kind.maxStart + 1));
  var others = KINDS.filter(function (k) { return k !== kind; });
  shuffle(others);
  var cands = [
    { kindId: kind.id, gaps: gaps.slice(), correct: true },
    { kindId: others[0].id, gaps: gapsFor(others[0], randInt(others[0].maxStart + 1)), correct: false },
    { kindId: others[1].id, gaps: gapsFor(others[1], randInt(others[1].maxStart + 1)), correct: false }
  ];
  shuffle(cands);
  var ci = 0;
  for (var i = 0; i < 3; i++) if (cands[i].correct) ci = i;
  return { kindId: kind.id, gaps: gaps.slice(), candidates: cands, correctIndex: ci };
}

var CSS_TEXT = `
.lp,.lp *,.lp *::before,.lp *::after{box-sizing:border-box;}
.lp {  --ink:#6b4b32;--soft:#a58363;--cg:clamp(4px,1.1vw,7px);--rg:clamp(5px,1.3vw,8px);  position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:auto;  padding:clamp(8px,2vh,20px);padding-bottom:calc(clamp(8px,2vh,20px) + env(safe-area-inset-bottom,0px));  color:var(--ink);line-height:1.25;user-select:none;-webkit-tap-highlight-color:transparent;  font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;  background:radial-gradient(90% 60% at 10% 0%,#ffe6f0,#ffe6f000 60%),radial-gradient(90% 60% at 95% 8%,#e1f1ff,#e1f1ff00 58%),linear-gradient(#fff8ee,#ffeedb);}
.lp-card{position:relative;margin:auto;display:flex;flex-direction:column;gap:clamp(8px,1.5vh,14px);width:min(100%,456px);padding:clamp(10px,1.6vh,15px) clamp(10px,3vw,16px) clamp(12px,1.8vh,16px);border-radius:30px;background:linear-gradient(#fffdf8,#fff5e6);box-shadow:0 4px 0 #e2ba8c80;}
.lp-hud{display:flex;align-items:center;gap:clamp(6px,1.8vw,10px);padding:7px 8px;border-radius:20px;background:#fff4e2eb;}
.lp-stat{display:flex;flex-direction:column;align-items:center;min-width:56px;padding:2px 8px 3px;border-radius:14px;background:#fff;box-shadow:0 2px 0 #e4c2988c;font-weight:900;font-variant-numeric:tabular-nums;}
.lp-label{font-size:clamp(10px,1.35vh,12px);font-weight:700;color:var(--soft);}
.lp-score-val{font-size:clamp(19px,2.9vh,26px);color:#e0643c;}
.lp-combo-val{font-size:clamp(17px,2.5vh,22px);color:#8f6b4d;}
.lp-combo.is-hot{background:linear-gradient(#ffe7a6,#ffc66e);}
.lp-combo.is-hot .lp-combo-val{color:#b24d14;}
.lp-time{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;}
.lp-time-top{display:flex;align-items:baseline;justify-content:space-between;}
.lp-time-val{font-size:clamp(17px,2.4vh,22px);font-weight:900;font-variant-numeric:tabular-nums;}
.lp-bar{height:clamp(9px,1.5vh,12px);border-radius:999px;background:#f1e0c9;box-shadow:inset 0 2px 3px #8c5c2e33;overflow:hidden;}
.lp-bar-fill{width:100%;height:100%;border-radius:999px;transform-origin:left;background:linear-gradient(90deg,#8fe0bd,#7fd0ef 48%,#a9b6ff);}
.lp-time.is-low .lp-time-val{color:#e6512f;}
.lp-time.is-low .lp-bar-fill{background:linear-gradient(90deg,#ffb36b,#ff7d6b);}
.lp-mute{flex:0 0 auto;width:38px;height:38px;padding:0;border:0;border-radius:50%;background:#fff;font-size:17px;cursor:pointer;}
.lp-mute:focus-visible,.lp-option:focus-visible{outline:3px solid #ffad55;outline-offset:2px;}
.lp-board{position:relative;padding:clamp(12px,3vw,18px) clamp(10px,2.6vw,16px);border-radius:26px;background:radial-gradient(120% 100% at 30% 0%,#fce8cc,#e9c190);box-shadow:inset 0 2px 0 #fff9,inset 0 -5px 0 #be824642;}
.lp-stack{position:relative;display:flex;flex-direction:column;gap:var(--rg);}
.lp-row{position:relative;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cg);transition:transform 220ms cubic-bezier(.2,.85,.3,1.08),opacity .2s;}
.lp-row.is-active::after{content:"";position:absolute;inset:-5px;border-radius:20px;border:3px solid #ffad55;box-shadow:0 0 0 4px #ffad5538,inset 0 0 0 2px #fff7;pointer-events:none;}
.lp-row.is-active.is-wrong::after{border-color:#ff7f6e;box-shadow:0 0 0 4px #ff7f6e4d;}
.lp-row.is-wrong .lp-cell{animation:lp-shake .22s ease;}
.lp-cell{position:relative;aspect-ratio:1 / 1.06;min-width:0;}
.lp-tile,.lp-gap{position:absolute;inset:0;border-radius:30%;}
.lp-tile{display:block;overflow:hidden;background:radial-gradient(58% 52% at 28% 22%,#ffffffd9,#fff0 70%),linear-gradient(155deg,var(--ta),var(--tb));box-shadow:inset 0 -4px 0 #78461e24,inset 0 2px 0 #fff8,0 3px 0 #96602e38;}
.lp-tile::before{content:"";position:absolute;inset:16% 14% 20%;border-radius:34%;background-image:radial-gradient(circle,#ffffffd9 0 8%,#0000 9%),radial-gradient(circle,#fff8 0 6%,#0000 7%);background-size:46% 46%,38% 38%;background-position:14% 18%,70% 64%;background-repeat:no-repeat;}
.lp-c1{--ta:#ffc7d5;--tb:#ff9bb8;}
.lp-c2{--ta:#ffd8ad;--tb:#ffb376;}
.lp-c3{--ta:#fff2ab;--tb:#ffd95e;}
.lp-c4{--ta:#c6f3da;--tb:#8fe0bb;}
.lp-c5{--ta:#c3e6ff;--tb:#8cc8ff;}
.lp-c6{--ta:#e0d3ff;--tb:#b9a3ff;}
.lp-gap{border:2.5px dashed #b07a4299;background:#fffaf06b;}
.lp-tile.is-pop{animation:lp-pop .16s cubic-bezier(.2,1.4,.4,1) both;}
.lp-options{display:flex;flex-direction:column;gap:clamp(6px,1.2vh,10px);}
.lp-options.is-locked .lp-option{pointer-events:none;}
.lp-option{position:relative;display:flex;align-items:center;justify-content:flex-start;gap:clamp(6px,1.5vw,10px);width:100%;min-height:80px;padding:10px clamp(8px,2vw,12px);border:2px solid #e2b4828c;border-radius:22px;background:linear-gradient(#fff,#fff4e3);box-shadow:0 4px 0 #d6a47073;cursor:pointer;transition:transform .12s,box-shadow .12s;font:inherit;color:inherit;}
.lp-option:active{transform:translateY(2px);}
.lp-option.is-wrong{border-color:#ff9384;background:linear-gradient(#fff8f6,#ffe9e3);box-shadow:0 4px 0 #f078646e,0 0 0 4px #ff8a7a38;animation:lp-shake .22s ease;}
.lp-badge{flex:0 0 auto;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;color:#fff;background:linear-gradient(160deg,#ffd18c,#ff9d6c);z-index:2;box-shadow:0 0 0 2px #fff,0 2px 0 #d6845238;}
.lp-mini{position:relative;flex:1 1 auto;min-width:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cg);align-items:center;margin:0;}
.lp-mini-cell{position:relative;z-index:1;grid-row:1;aspect-ratio:1 / 1.06;min-width:0;}
.lp-mini-block{position:absolute;inset:0;border-radius:30%;background:linear-gradient(155deg,var(--ta),var(--tb));box-shadow:inset 0 2px 0 #fff8,0 2px 0 #96602e38;}
.lp-bridge{position:relative;z-index:0;grid-row:1;display:flex;align-items:center;pointer-events:none;}
.lp-bridge::before{content:"";width:100%;height:4px;border-radius:999px;background:repeating-linear-gradient(90deg,#a8764699 0 5px,#0000 5px 10px);}
.lp-fx{position:absolute;inset:0;z-index:5;pointer-events:none;}
.lp-particle{position:absolute;left:var(--x);top:var(--y);width:var(--sz);height:var(--sz);margin:calc(var(--sz) / -2) 0 0 calc(var(--sz) / -2);border-radius:50%;background:var(--pc);animation:lp-burst .64s cubic-bezier(.2,.7,.3,1) both;}
.lp-float{position:absolute;display:flex;flex-direction:column;align-items:center;animation:lp-float .85s ease-out both;}
.lp-float-main{font-size:clamp(26px,5.4vh,38px);font-weight:900;color:#ff6f4e;text-shadow:0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff;}
.lp-float-combo{font-size:clamp(15px,2.6vh,20px);font-weight:900;color:#fff;padding:2px 10px 3px;border-radius:999px;background:linear-gradient(#ffb060,#ff7f5e);}
.lp-overlay{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:18px;border-radius:inherit;background:#fff8eebd;backdrop-filter:blur(3px);}
.lp-result{width:min(100%,320px);padding:20px 18px 22px;text-align:center;border-radius:26px;border:2px solid #ffc482bf;background:linear-gradient(#fffdf8,#fff1dc);box-shadow:0 8px 0 #e0b27e80;}
.lp-result-title{font-size:clamp(15px,2.2vh,18px);color:var(--soft);}
.lp-result-summary{margin-top:8px;font-size:clamp(18px,2.9vh,23px);font-weight:900;color:#e0643c;line-height:1.35;word-break:keep-all;}
@keyframes lp-pop{0%{transform:scale(.35);opacity:.4;} 70%{transform:scale(1.12);opacity:1;} 100%{transform:scale(1);}}
@keyframes lp-shake{0%,100%{transform:none;} 30%{transform:translateX(-5px);} 70%{transform:translateX(5px);}}
@keyframes lp-burst{0%{transform:translate(0,0) scale(.5);opacity:1;} 70%{opacity:1;} 100%{transform:translate(var(--dx),var(--dy)) scale(.9) rotate(var(--rot));opacity:0;}}
@keyframes lp-float{0%{transform:translate(-50%,-30%) scale(.5);opacity:0;} 25%{transform:translate(-50%,-55%) scale(1.1);opacity:1;} 55%{transform:translate(-50%,-65%);opacity:1;} 100%{transform:translate(-50%,-120%);opacity:0;}}
@media (prefers-reduced-motion:reduce) {
.lp-row{transition-duration:.01ms;}
.lp-particle{display:none;}
.lp-float{animation:none;transform:translate(-50%,-90%);}
.lp-tile.is-pop,.lp-row.is-wrong .lp-cell,.lp-option.is-wrong{animation:none;}
}
`;

/* ---------- DOM 헬퍼 (모두 DOM API) ---------- */
function makeEl(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = String(text);
  return n;
}
function add(parent) {
  for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
  return parent;
}
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
function ensureStyle() {
  if (document.querySelector('style[' + STYLE_ATTR + '="' + STYLE_VALUE + '"]')) return;
  var st = makeEl('style');
  st.setAttribute(STYLE_ATTR, STYLE_VALUE);
  st.textContent = CSS_TEXT;
  (document.head || document.documentElement).appendChild(st);
}
function nowMs() {
  return (root.performance && typeof root.performance.now === 'function') ? root.performance.now() : Date.now();
}
function isTyping(node) {
  if (!node || !node.tagName) return false;
  var tag = String(node.tagName).toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable === true;
}
function noopController() {
  var idle = function () { return { running: false, finished: false, stopped: true, destroyed: false,
    score: 0, combo: 0, maxCombo: 0, lines: 0, hits: 0, misses: 0, durationMs: DEFAULT_MS, timeLeftMs: 0, round: null }; };
  return { stop: idle, destroy: idle, getState: idle };
}

/* ---------- start(container, options) ---------- */
function start(container, options) {
  if (typeof document === 'undefined' || !container || container.nodeType !== 1 || typeof container.appendChild !== 'function') {
    if (root.console && root.console.warn) root.console.warn('[line-pang] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopController();
  }
  options = options || {};
  var dur = (typeof options.durationMs === 'number' && isFinite(options.durationMs) && options.durationMs > 0) ? options.durationMs : DEFAULT_MS;
  var onFinish = typeof options.onFinish === 'function' ? options.onFinish : null;
  var score = 0, combo = 0, maxCombo = 0, lines = 0, hits = 0, misses = 0;
  var phase = 'playing', running = true, finished = false, stopped = false, destroyed = false, muted = false;
  var startedAt = nowMs(), rafId = 0, pending = new Set(), cur = null, roundNo = 0;
  var rows = [], btns = [], overlay = null, actx = null;

  function later(fn, ms) {
    var id = setTimeout(function () { pending.delete(id); if (!destroyed) fn(); }, ms);
    pending.add(id); return id;
  }
  function removeLater(node, ms) { later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms); }

  ensureStyle();

  var rootEl = makeEl('div', 'lp');
  rootEl.setAttribute('data-qk-game', GAME_ID);
  rootEl.setAttribute('role', 'group');
  rootEl.setAttribute('aria-label', GAME_NAME + ' 미니게임');
  var card = makeEl('div', 'lp-card');
  var scoreV = makeEl('span', 'lp-score-val', '0');
  var timeV = makeEl('span', 'lp-time-val', (dur / 1000).toFixed(1));
  var fill = makeEl('div', 'lp-bar-fill');
  var timeWrap = add(makeEl('div', 'lp-time'), add(makeEl('div', 'lp-time-top'), makeEl('span', 'lp-label', '남은 시간'), timeV), add(makeEl('div', 'lp-bar'), fill));
  var comboV = makeEl('span', 'lp-combo-val', '0');
  var comboBox = add(makeEl('div', 'lp-stat lp-combo'), makeEl('span', 'lp-label', '콤보'), comboV);
  var mute = makeEl('button', 'lp-mute', '🔊');
  mute.type = 'button'; mute.setAttribute('aria-label', '소리 끄기'); mute.setAttribute('aria-pressed', 'false');
  var hud = add(makeEl('div', 'lp-hud'), add(makeEl('div', 'lp-stat lp-score'), makeEl('span', 'lp-label', '점수'), scoreV), timeWrap, comboBox, mute);
  var stack = makeEl('div', 'lp-stack'), fx = makeEl('div', 'lp-fx');
  var board = add(makeEl('div', 'lp-board'), stack, fx);
  var opts = makeEl('div', 'lp-options');
  opts.setAttribute('role', 'group'); opts.setAttribute('aria-label', '블록 후보 3개');
  add(card, hud, board, opts); rootEl.appendChild(card);

  function pastel(prev, prev2) {
    var i = randInt(PASTELS.length), g = 0;
    while (prev !== null && PASTELS[i] === prev && prev === prev2 && g++ < 12) i = randInt(PASTELS.length);
    return PASTELS[i];
  }
  function setTile(cell, cls, extra) {
    clear(cell);
    var t = makeEl('span', 'lp-tile ' + cls + (extra ? ' ' + extra : ''));
    cell.appendChild(t); return t;
  }
  function setGap(cell) { clear(cell); cell.appendChild(makeEl('span', 'lp-gap')); }
  function makeRow() {
    var rowEl = makeEl('div', 'lp-row'), cells = [];
    for (var c = 0; c < COLS; c++) { var cell = makeEl('div', 'lp-cell'); rowEl.appendChild(cell); cells.push(cell); }
    return { el: rowEl, cells: cells };
  }
  function paintDeco(row) {
    var p = null, p2 = null;
    for (var c = 0; c < COLS; c++) { var k = pastel(p, p2); p2 = p; p = k; setTile(row.cells[c], k); }
  }
  function setActive(row, round) {
    for (var c = 0; c < COLS; c++) {
      if (round.gaps.indexOf(c) !== -1) setGap(row.cells[c]);
      else if (!row.cells[c].querySelector('.lp-tile')) setTile(row.cells[c], PASTELS[randInt(PASTELS.length)]);
    }
    row.el.classList.add('is-active'); row.el.classList.remove('is-wrong');
  }

  function mini(p, ci) {
    var m = makeEl('span', 'lp-mini');
    m.setAttribute('aria-hidden', 'true');
    if (p.gaps.length === 2 && p.gaps[1] - p.gaps[0] > 1) {
      var br = makeEl('span', 'lp-bridge');
      br.style.gridColumn = (p.gaps[0] + 1) + ' / ' + (p.gaps[1] + 2);
      m.appendChild(br);
    }
    for (var c = 0; c < COLS; c++) {
      var cell = makeEl('span', 'lp-mini-cell');
      cell.style.gridColumn = String(c + 1); cell.style.gridRow = '1';
      if (p.gaps.indexOf(c) !== -1) cell.appendChild(makeEl('span', 'lp-mini-block ' + ['lp-c1', 'lp-c4', 'lp-c5'][ci]));
      m.appendChild(cell);
    }
    return m;
  }
  function drawOpts() {
    clear(opts); btns = [];
    for (var i = 0; i < cur.candidates.length; i++) {
      var cand = cur.candidates[i], btn = makeEl('button', 'lp-option lp-opt-' + i);
      btn.type = 'button';
      btn.setAttribute('data-qk-option', String(i));
      btn.setAttribute('aria-label', (i + 1) + '번 후보: ' + kindById(cand.kindId).label);
      var badge = makeEl('span', 'lp-badge', String(i + 1));
      badge.setAttribute('aria-hidden', 'true');
      add(btn, badge, mini(cand, i));
      btn.addEventListener('click', (function (idx) { return function () { choose(idx); }; })(i));
      opts.appendChild(btn); btns.push(btn);
    }
    opts.classList.toggle('is-locked', phase !== 'playing');
  }

  function setHud() {
    scoreV.textContent = String(score); comboV.textContent = String(combo);
    comboBox.classList.toggle('is-hot', combo >= 2);
  }
  function remaining() { var r = dur - (nowMs() - startedAt); return r > 0 ? r : 0; }
  function setTimer(rem) {
    timeV.textContent = (Math.max(0, rem) / 1000).toFixed(1);
    fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, rem / dur)) + ')';
    timeWrap.classList.toggle('is-low', running && rem <= LOW_MS);
  }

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
      osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.from, t0);
      if (o.to && o.to !== o.from) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.18, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g); g.connect(c.destination); osc.start(t0); osc.stop(t0 + o.dur + 0.03);
    } catch (e) { /* 무음 */ }
  }
  function sfxPop(n) {
    var b = 520 + Math.min(n, 12) * 38;
    tone({ from: b, to: b * 1.5, dur: 0.11, type: 'triangle', vol: 0.16 });
    tone({ from: b * 2, to: b * 2.4, dur: 0.09, type: 'sine', vol: 0.07, delay: 0.06 });
    if (n >= 2) tone({ from: b * 1.5, to: b * 2, dur: 0.14, type: 'sine', vol: 0.09, delay: 0.1 });
  }
  function sfxMiss() {
    tone({ from: 240, to: 165, dur: 0.16, type: 'triangle', vol: 0.1 });
    tone({ from: 180, to: 140, dur: 0.18, type: 'sine', vol: 0.06, delay: 0.05 });
  }

  function ptOf(cell) {
    var a = fx.getBoundingClientRect(), b = cell.getBoundingClientRect();
    return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, h: b.height };
  }
  function burst(cells, n) {
    var count = 10 + Math.min(n, 5) * 2;
    for (var i = 0; i < cells.length; i++) {
      var pt = ptOf(cells[i]);
      for (var k = 0; k < count; k++) {
        var ang = Math.random() * Math.PI * 2, d = 26 + Math.random() * 46;
        var p = makeEl('span', 'lp-particle' + (Math.random() < 0.3 ? ' is-bar' : ''));
        p.style.setProperty('--x', pt.x.toFixed(1) + 'px'); p.style.setProperty('--y', pt.y.toFixed(1) + 'px');
        p.style.setProperty('--dx', Math.round(Math.cos(ang) * d) + 'px'); p.style.setProperty('--dy', Math.round(Math.sin(ang) * d - 14) + 'px');
        p.style.setProperty('--rot', Math.round(Math.random() * 240 - 120) + 'deg');
        p.style.setProperty('--sz', (5 + Math.random() * 7).toFixed(1) + 'px');
        p.style.setProperty('--pc', PARTICLE_COLORS[randInt(PARTICLE_COLORS.length)]);
        fx.appendChild(p); removeLater(p, 720);
      }
    }
  }
  function popText(cells, n) {
    var pt = ptOf(cells[0]);
    if (cells.length > 1) { var p2 = ptOf(cells[1]); pt = { x: (pt.x + p2.x) / 2, y: (pt.y + p2.y) / 2, h: pt.h }; }
    var w = makeEl('span', 'lp-float');
    w.style.left = pt.x.toFixed(1) + 'px'; w.style.top = (pt.y - pt.h * 0.35).toFixed(1) + 'px';
    w.appendChild(makeEl('span', 'lp-float-main', '팡!'));
    if (n >= 2) w.appendChild(makeEl('span', 'lp-float-combo', n + ' 콤보!'));
    fx.appendChild(w); removeLater(w, 900);
  }

  function initRows() {
    for (var i = 0; i < 3; i++) { var d = makeRow(); paintDeco(d); stack.appendChild(d.el); rows.push(d); }
    cur = createRound(); roundNo = 1;
    var a = makeRow(); stack.appendChild(a.el); setActive(a, cur); rows.push(a);
    drawOpts();
  }
  function nextRound() {
    if (!running || destroyed) return;
    var kept = [rows[0], rows[1], rows[2]], tops = [], rowH = 0;
    for (var i = 0; i < kept.length; i++) { var r = kept[i].el.getBoundingClientRect(); tops.push(r.top); if (i === 0) rowH = r.height; }
    var gapPx = 0;
    try { gapPx = parseFloat(root.getComputedStyle(stack).rowGap) || 0; } catch (e) {}
    var old = rows[3];
    if (old && old.el.parentNode) old.el.parentNode.removeChild(old.el);
    cur = createRound(); roundNo += 1;
    var top = makeRow(); paintDeco(top);
    stack.insertBefore(top.el, stack.firstChild);
    top.el.style.opacity = '0'; top.el.style.transform = 'translateY(' + (-(rowH + gapPx)).toFixed(1) + 'px)';
    rows = [top, kept[0], kept[1], kept[2]];
    for (var k = 0; k < rows.length; k++) rows[k].el.classList.remove('is-active', 'is-wrong');
    setActive(kept[2], cur);
    for (i = 0; i < kept.length; i++) {
      var delta = tops[i] - kept[i].el.getBoundingClientRect().top;
      kept[i].el.style.transition = 'none';
      kept[i].el.style.transform = 'translateY(' + delta.toFixed(1) + 'px)';
    }
    void stack.offsetHeight;
    root.requestAnimationFrame(function () {
      for (var m = 0; m < kept.length; m++) { kept[m].el.style.transition = ''; kept[m].el.style.transform = ''; }
      top.el.style.opacity = '1'; top.el.style.transform = 'translateY(0)';
    });
    drawOpts();
  }
  function hitOk() {
    initAudio();
    combo += 1; hits += 1; lines += 1;
    if (combo > maxCombo) maxCombo = combo;
    score += BASE_POINTS + (combo - 1) * COMBO_STEP;
    phase = 'clearing'; opts.classList.add('is-locked');
    var act = rows[3], cells = [];
    for (var g = 0; g < cur.gaps.length; g++) {
      var cell = act.cells[cur.gaps[g]];
      setTile(cell, PASTELS[randInt(PASTELS.length)], 'is-pop'); cells.push(cell);
    }
    burst(cells, combo); popText(cells, combo); sfxPop(combo); setHud();
    later(nextRound, FILL_MS);
    later(function () { if (phase === 'clearing') { phase = 'playing'; opts.classList.remove('is-locked'); } }, READY_MS);
  }
  function hitMiss(index) {
    misses += 1; combo = 0; phase = 'cooldown'; opts.classList.add('is-locked');
    var btn = btns[index], act = rows[3];
    if (btn) { btn.classList.remove('is-wrong'); void btn.offsetWidth; btn.classList.add('is-wrong'); }
    if (act) { act.el.classList.remove('is-wrong'); void act.el.offsetWidth; act.el.classList.add('is-wrong'); }
    sfxMiss(); setHud();
    later(function () {
      if (btn) btn.classList.remove('is-wrong');
      if (act) act.el.classList.remove('is-wrong');
      if (phase === 'cooldown') { phase = 'playing'; opts.classList.remove('is-locked'); }
    }, COOLDOWN_MS);
  }
  function choose(i) {
    if (!running || phase !== 'playing' || !cur) return;
    var c = cur.candidates[i];
    if (!c) return;
    initAudio();
    if (c.correct) hitOk(); else hitMiss(i);
  }

  function statsOf() {
    return { score: score, lines: lines, maxCombo: maxCombo, hits: hits, misses: misses, durationMs: dur };
  }
  function showResult() {
    if (overlay) return;
    overlay = makeEl('div', 'lp-overlay');
    var box = add(makeEl('div', 'lp-result'),
      makeEl('div', 'lp-result-title', GAME_EMOJI + ' ' + GAME_NAME + ' 끝!'),
      makeEl('div', 'lp-result-summary', score + '점 · ' + lines + '줄 · 최고 ' + maxCombo + '콤보'));
    box.setAttribute('role', 'status');
    overlay.appendChild(box); card.appendChild(overlay);
  }
  function teardown() {
    running = false;
    if (rafId) { root.cancelAnimationFrame(rafId); rafId = 0; }
    pending.forEach(function (id) { clearTimeout(id); });
    pending.clear();
    document.removeEventListener('keydown', onKeyDown, false);
  }
  function finish() {
    if (finished || stopped || destroyed) return;
    finished = true; phase = 'finished'; teardown();
    opts.classList.add('is-locked'); setTimer(0); showResult();
    var st = statsOf();
    if (onFinish) {
      try { onFinish(st.score, st); }
      catch (err) { if (root.console && root.console.error) root.console.error('[line-pang] onFinish error:', err); }
    }
  }
  function tick() {
    if (!running) return;
    var rem = remaining();
    if (rem <= 0) { setTimer(0); finish(); return; }
    setTimer(rem); rafId = root.requestAnimationFrame(tick);
  }
  function stop() {
    if (stopped || destroyed) return;
    stopped = true; phase = 'stopped'; teardown();
    opts.classList.add('is-locked'); timeWrap.classList.remove('is-low');
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (!finished && !stopped) { stopped = true; phase = 'stopped'; }
    teardown();
    if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    if (actx) { try { if (actx.close) actx.close(); } catch (e) {} actx = null; }
  }
  function onKeyDown(e) {
    if (!running || phase === 'finished' || phase === 'stopped' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTyping(e.target) || isTyping(document.activeElement)) return;
    if (e.key !== '1' && e.key !== '2' && e.key !== '3') return;
    e.preventDefault(); choose(parseInt(e.key, 10) - 1);
  }
  function toggleMute(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    muted = !muted;
    mute.textContent = muted ? '🔇' : '🔊';
    mute.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    mute.setAttribute('aria-pressed', String(muted));
    mute.classList.toggle('is-muted', muted);
    if (!muted) { initAudio(); tone({ from: 660, to: 880, dur: 0.09, type: 'sine', vol: 0.08 }); }
  }
  mute.addEventListener('click', toggleMute);

  function roundInfo() {
    if (!cur) return null;
    return { kindId: cur.kindId, gaps: cur.gaps.slice(), correctIndex: cur.correctIndex,
      candidates: cur.candidates.map(function (c) { return { kindId: c.kindId, gaps: c.gaps.slice(), correct: c.correct }; }) };
  }
  function getState() {
    return { id: GAME_ID, running: running, finished: finished, stopped: stopped, destroyed: destroyed, phase: phase,
      score: score, combo: combo, maxCombo: maxCombo, lines: lines, hits: hits, misses: misses, durationMs: dur,
      timeLeftMs: (running && !finished && !stopped && !destroyed) ? Math.max(0, Math.round(remaining())) : 0,
      muted: muted, roundNumber: roundNo, round: roundInfo() };
  }

  container.appendChild(rootEl);
  initRows();
  document.addEventListener('keydown', onKeyDown, false);
  startedAt = nowMs(); setHud(); setTimer(dur);
  rafId = root.requestAnimationFrame(tick);
  later(finish, dur);

  return { stop: stop, destroy: destroy, getState: getState };
}

/* ---------- 전역 등록 ---------- */
var LinePangGame = { id: GAME_ID, name: GAME_NAME, emoji: GAME_EMOJI, start: start };
if (root) root.LinePangGame = LinePangGame;
if (typeof module !== 'undefined' && module.exports) module.exports = LinePangGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
