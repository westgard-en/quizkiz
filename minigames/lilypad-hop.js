'use strict';
/*!
 * 🐸 연잎 퐁당! (lilypad-hop) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0) · window.LilypadHopGame = { id:'lilypad-hop', name:'🐸 연잎 퐁당!', emoji:'🐸', start } (module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *  · container 비DOM → console.warn+no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 1회(stop/destroy 0회)
 *  · 5줄 보드(현재 칸 + 미리보기 4줄) · 다음 줄의 초록 연잎을 ←/→·A/D·버튼·보드 좌우 탭으로 선택
 *  · 정답 +100+(콤보-1)×20(상한 콤보 11) · 오답 0점·콤보 0·실수+1·0.35초 잠금 후 같은 줄 재시도
 *  · 부스터(10초 기준): 점프 14↑ +6% / 8~13 +3% / 7↓ 0% · 30·60초는 ×(durationMs/10000) 반올림
 *  · stats = { score, baseScore, boosterRate, boosterTier, jumps, hits, misses, maxCombo, durationMs }
 *    boosterTier: 'high'|'mid'|'none' · hits = 점프 성공 수(jumps)
 */
(function (root) {
'use strict';

var GAME_ID = 'lilypad-hop', GAME_NAME = '🐸 연잎 퐁당!', GAME_EMOJI = '🐸';
var STYLE_ATTR = 'data-qk-style', STYLE_VALUE = 'lilypad-hop';
var SVG_NS = 'http://www.w3.org/2000/svg';
var DEFAULT_MS = 10000, LOW_MS = 3000, ROWS = 5; // 현재 칸 1 + 미리보기 4줄 · INTRO_MS = 첫 0.2초 연출 잠금
var INTRO_MS = 200;
var JUMP_MS = 150, SCROLL_MS = 220, MIN_SCROLL_MS = 120, SPLASH_MS = 200, STUMBLE_MS = 350; // 오답: 120ms 첨벙 낙하 + 0.35초 잠금
var BASE_POINTS = 100, COMBO_STEP = 20, COMBO_CAP = 11;
var BOOST_HIGH = 14, BOOST_MID = 8; // 10초 기준(30·60초는 ×(durationMs/10000) 반올림)
var DROP_COLORS = ['#FFFFFF', '#D6F0E4', '#E8F5DC', '#FFD1D6', '#8FD687', '#BFE3C0', '#9AD4E8'];

function randInt(n) { return Math.floor(Math.random() * n); }

/* ---------- DOM 헬퍼 (모두 DOM API) ---------- */
function makeEl(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; }
function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
var SVG_ATTRS = { v: 'viewBox', f: 'fill', s: 'stroke', w: 'stroke-width', o: 'opacity', t: 'transform', X: 'cx', Y: 'cy', R: 'rx', Q: 'ry', W: 'width', H: 'height', l: 'stroke-linecap', j: 'stroke-linejoin', c: 'class', a: 'aria-hidden', u: 'focusable', p: 'preserveAspectRatio' };
var SVG_TAGS = { e: 'ellipse', c: 'circle', p: 'path' };
function svgEl(tag, attrs, parent) {
  var n = document.createElementNS(SVG_NS, SVG_TAGS[tag] || tag);
  if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(SVG_ATTRS[k] || k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}
function svgRoot(v) { return svgEl('svg', { v: v, a: 'true', u: 'false' }); }
function ensureStyle() {
  if (document.querySelector('style[' + STYLE_ATTR + '="' + STYLE_VALUE + '"]')) return;
  var st = makeEl('style'); st.setAttribute(STYLE_ATTR, STYLE_VALUE); st.textContent = CSS_TEXT;
  (document.head || document.documentElement).appendChild(st);
}
function nowMs() { return (root.performance && typeof root.performance.now === 'function') ? root.performance.now() : Date.now(); }
function isTyping(node) {
  if (!node || !node.tagName) return false;
  var tag = String(node.tagName).toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable === true;
}
function noopController() {
  var idle = function () { return { id: GAME_ID, running: false, finished: false, stopped: true, destroyed: false, phase: 'noop', score: 0, combo: 0, maxCombo: 0, jumps: 0, hits: 0, misses: 0, durationMs: DEFAULT_MS, timeLeftMs: 0, muted: false, locked: true, nextSafeSide: null }; };
  return { stop: idle, destroy: idle, getState: idle };
}

/* ---------- 인라인 SVG 도안 (연못 정원·연잎·개구리·연꽃) ---------- */
function art(vb, list) { var s = svgRoot(vb); for (var i = 0; i < list.length; i++) svgEl(list[i][0], list[i][1], s); return s; }
function padSafeSvg() {
  return art('0 0 100 64', [
    ['e', {X:50,Y:59,R:40,Q:5,f:'#2F6A4A',o:.18}],
    ['p', {d:'M50 32 L69.4 57.4 A46 28 0 1 0 30.6 57.4 Z',f:'#6FBF73',s:'#3E8E5E',w:3,j:'round'}],
    ['e', {X:50,Y:26,R:34,Q:16,f:'#8FD687',o:.5}],
    ['p', {d:'M14 28 A38 22 0 0 1 44 8',f:'none',s:'#C6F0BE',w:3,l:'round',o:.9}],
    ['p', {d:'M50 40 L50 9',f:'none',s:'#3E8E5E',w:2.4,l:'round',o:.8}],
    ['p', {d:'M50 40 L22 20',f:'none',s:'#3E8E5E',w:2.4,l:'round',o:.8}],
    ['p', {d:'M50 40 L78 20',f:'none',s:'#3E8E5E',w:2.4,l:'round',o:.8}],
  ]);
}
function padCrackedSvg() {
  return art('0 0 100 64', [
    ['e', {X:50,Y:59,R:40,Q:5,f:'#5E4129',o:.18}],
    ['p', {d:'M50 32 L69.4 57.4 A46 28 0 1 0 30.6 57.4 Z',f:'#B98B5E',s:'#7C5A3A',w:3,j:'round'}],
    ['e', {X:50,Y:26,R:33,Q:15,f:'#CDA277',o:.55}],
    ['p', {d:'M30 14 L37 23 L30 31 L38 39',f:'none',s:'#5E4129',w:2.6,l:'round',j:'round'}],
    ['p', {d:'M66 10 L60 21 L68 30 L61 39 L67 48',f:'none',s:'#5E4129',w:2.6,l:'round',j:'round'}],
    ['p', {d:'M46 20 L52 28 L45 34 L51 42',f:'none',s:'#6E4E31',w:2.2,l:'round',j:'round'}],
    ['p', {d:'M14 30 A38 22 0 0 1 40 9',f:'none',s:'#E0BE95',w:2.4,l:'round',o:.8}]
  ]);
}
function frogSitSvg() {
  return art('0 0 100 94', [
    ['e', {X:22,Y:82,R:16,Q:10,f:'#5FA347',t:'rotate(-12 22 82)'}],
    ['e', {X:78,Y:82,R:16,Q:10,f:'#5FA347',t:'rotate(12 78 82)'}],
    ['e', {X:50,Y:60,R:33,Q:26,f:'#8FCF6B',s:'#4C8A3B',w:3}],
    ['e', {X:50,Y:69,R:19,Q:14,f:'#D7EEBC',o:.8}],
    ['e', {X:34,Y:83,R:9,Q:6,f:'#7CC05C'}],
    ['e', {X:66,Y:83,R:9,Q:6,f:'#7CC05C'}],
    ['c', {X:24,Y:63,r:5.2,f:'#F3A894',o:.9}],
    ['c', {X:76,Y:63,r:5.2,f:'#F3A894',o:.9}],
    ['c', {X:33,Y:25,r:12.5,f:'#8FCF6B',s:'#4C8A3B',w:3}],
    ['c', {X:67,Y:25,r:12.5,f:'#8FCF6B',s:'#4C8A3B',w:3}],
    ['c', {X:33,Y:23,r:7.5,f:'#FFFFFF'}],
    ['c', {X:67,Y:23,r:7.5,f:'#FFFFFF'}],
    ['c', {X:34.5,Y:23.5,r:3.6,f:'#2F3A1C'}],
    ['c', {X:68.5,Y:23.5,r:3.6,f:'#2F3A1C'}],
    ['c', {X:33.2,Y:21.6,r:1.3,f:'#FFFFFF'}],
    ['c', {X:67.2,Y:21.6,r:1.3,f:'#FFFFFF'}],
    ['p', {d:'M41 61 Q50 69 59 61',f:'none',s:'#3E6B2E',w:2.6,l:'round'}]
  ]);
}
function frogJumpSvg() {
  return art('0 0 100 94', [
    ['e', {X:17,Y:72,R:19,Q:8,f:'#5FA347',t:'rotate(-28 17 72)'}],
    ['e', {X:83,Y:72,R:19,Q:8,f:'#5FA347',t:'rotate(28 83 72)'}],
    ['e', {X:5,Y:84,R:9,Q:4.6,f:'#7CC05C',t:'rotate(-34 5 84)'}],
    ['e', {X:95,Y:84,R:9,Q:4.6,f:'#7CC05C',t:'rotate(34 95 84)'}],
    ['e', {X:50,Y:54,R:30,Q:24,f:'#8FCF6B',s:'#4C8A3B',w:3}],
    ['e', {X:50,Y:61,R:17,Q:12,f:'#D7EEBC',o:.8}],
    ['e', {X:21,Y:44,R:11,Q:5.5,f:'#7CC05C',t:'rotate(-42 21 44)'}],
    ['e', {X:79,Y:44,R:11,Q:5.5,f:'#7CC05C',t:'rotate(42 79 44)'}],
    ['c', {X:23,Y:56,r:4.6,f:'#F3A894',o:.9}],
    ['c', {X:77,Y:56,r:4.6,f:'#F3A894',o:.9}],
    ['c', {X:36,Y:19,r:11,f:'#8FCF6B',s:'#4C8A3B',w:3}],
    ['c', {X:64,Y:19,r:11,f:'#8FCF6B',s:'#4C8A3B',w:3}],
    ['c', {X:36,Y:18,r:6.5,f:'#FFFFFF'}],
    ['c', {X:64,Y:18,r:6.5,f:'#FFFFFF'}],
    ['c', {X:37,Y:18.5,r:3.2,f:'#2F3A1C'}],
    ['c', {X:65,Y:18.5,r:3.2,f:'#2F3A1C'}],
    ['e', {X:50,Y:56,R:5.2,Q:3.8,f:'#3E6B2E',o:.85}]
  ]);
}
function lotusSvg() {
  var pt = 'M32 44 C22 34 24 16 32 5 C40 16 42 34 32 44 Z';
  return art('0 0 64 52', [
    ['e', {X:32,Y:46,R:22,Q:5,f:'#6FBF73',o:.7}],
    ['p', {d:pt,f:'#FFD1D6',s:'#E8616C',w:2,t:'rotate(-58 32 44)'}],
    ['p', {d:pt,f:'#FFD1D6',s:'#E8616C',w:2,t:'rotate(58 32 44)'}],
    ['p', {d:pt,f:'#F27C86',s:'#E8616C',w:2,t:'rotate(-30 32 44)'}],
    ['p', {d:pt,f:'#F27C86',s:'#E8616C',w:2,t:'rotate(30 32 44)'}],
    ['p', {d:pt,f:'#E8616C',s:'#C94855',w:2}],
    ['c', {X:32,Y:38,r:5,f:'#FFE08A',s:'#DDA23A',w:1.5}]
  ]);
}
function pondBgSvg() {
  var s = svgEl('svg', {v:'0 0 400 360',a:'true',u:'false',p:'xMidYMid slice',c:'lh-bg'});
  var g = svgEl('g', {c:'lh-rip'}, s);
  var ripples = [['M14 54 q16 -7 32 0 t32 0 t32 0', '#FFFFFF', 0.55, 2.6], ['M244 84 q15 -6 30 0 t30 0 t30 0', '#D6F0E4', 1, 2.6], ['M30 150 q14 -6 28 0 t28 0', '#FFFFFF', 0.42, 2.4], ['M282 178 q14 -6 28 0 t28 0 t28 0', '#D6F0E4', 1, 2.4], ['M22 262 q16 -7 32 0 t32 0 t32 0', '#FFFFFF', 0.5, 2.6]];
  for (var i = 0; i < ripples.length; i++) { var r = ripples[i]; svgEl('p', {d:r[0],f:'none',s:r[1],o:r[2],w:r[3],l:'round'}, g); }
  var pads = [[34, 112, 19, 9], [368, 206, 17, 8], [44, 236, 15, 7], [374, 58, 18, 8]];
  for (var k = 0; k < pads.length; k++) { var p = pads[k]; svgEl('e', {X:p[0],Y:p[1],R:p[2],Q:p[3],f:'#9FD49C',o:.5}, s); svgEl('e', {X:p[0],Y:p[1],R:(p[2] * 0.6).toFixed(1),Q:(p[3] * 0.55).toFixed(1),f:'#BFE3C0',o:.6}, s); }
  var grass = ['M12 360 C8 322 18 302 12 278', 'M28 360 C30 330 20 314 26 292', 'M388 360 C392 320 380 302 386 276', 'M376 356 C372 328 382 312 376 290'];
  for (var j = 0; j < grass.length; j++) svgEl('p', {d:grass[j],f:'none',s:'#7FB878',o:.55,w:3,l:'round'}, s);
  return s;
}

/* ---------- 인라인 CSS (모든 클래스·키프레임 lh- 접두사) ---------- */
var CSS_TEXT = `
.lh,.lh *,.lh *::before,.lh *::after{box-sizing:border-box;}
.lh{--ink:#4E3A26;--soft:#8B7458;--pd:clamp(60px,17.5vw,82px);--ph:calc(var(--pd) * .62);--rip:1;position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:auto;padding:clamp(6px,1.3vh,16px);padding-bottom:calc(clamp(6px,1.3vh,16px) + env(safe-area-inset-bottom,0px));color:var(--ink);line-height:1.25;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;background:radial-gradient(80% 55% at 8% 0%,#FFF7E8,#FFF7E800 62%),radial-gradient(70% 50% at 95% 100%,#E8F5DC,#E8F5DC00 65%),linear-gradient(#FFF9EE,#F3EFDB);}
.lh-card{position:relative;margin:auto;display:flex;flex-direction:column;gap:clamp(7px,1.3vh,11px);width:min(100%,460px);padding:clamp(8px,1.2vh,12px) clamp(6px,1.9vw,14px) clamp(10px,1.6vh,14px);border-radius:28px;background:linear-gradient(#FFFDF6,#FFF3E2);box-shadow:0 4px 0 #D9C4A480;}
.lh-hud{display:flex;align-items:center;gap:clamp(5px,1.6vw,9px);padding:7px 8px;border-radius:20px;background:#FFF6E6EB;}
.lh-stat{display:flex;flex-direction:column;align-items:center;min-width:52px;padding:2px 7px 3px;border-radius:13px;background:#FFFEF9;font-weight:900;font-variant-numeric:tabular-nums;}
.lh-label{font-size:clamp(9px,1.3vh,11.5px);font-weight:800;color:var(--soft);white-space:nowrap;}
.lh-score-val{font-size:clamp(18px,2.8vh,25px);color:#C9573C;line-height:1.15;}
.lh-combo-val{font-size:clamp(16px,2.4vh,21px);color:#4F7D45;line-height:1.15;}
.lh-combo.is-hot{background:linear-gradient(#FFF0B8,#FFD577);}
.lh-combo.is-hot .lh-combo-val{color:#B35A0B;}
.lh-time{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;}
.lh-time-top{display:flex;align-items:baseline;justify-content:space-between;gap:4px;}
.lh-time-val{font-size:clamp(15px,2.2vh,20px);font-weight:900;font-variant-numeric:tabular-nums;}
.lh-bar{height:clamp(8px,1.4vh,11px);border-radius:999px;background:#EFE2CB;box-shadow:inset 0 2px 3px #8C5C2E33;overflow:hidden;}
.lh-bar-fill{width:100%;height:100%;border-radius:999px;transform-origin:left;background:linear-gradient(90deg,#8FD687,#69BFA0 52%,#7FB6D9);}
.lh-time.is-low .lh-time-val{color:#C9573C;}
.lh-mute{flex:0 0 auto;width:40px;height:40px;padding:0;border:1.5px solid #DEC8A6;border-radius:50%;background:#FFFEF9;font:inherit;font-size:17px;line-height:1;cursor:pointer;}
.lh-mute:focus-visible,.lh-btn:focus-visible{outline:3px solid #E8616C;outline-offset:2px;}
.lh-pond{position:relative;padding:clamp(6px,1.2vh,12px) clamp(5px,1.5vw,12px);border-radius:24px;overflow:hidden;isolation:isolate;background:radial-gradient(72% 60% at 30% 8%,#F4FBEA,#F4FBEA00 62%),linear-gradient(180deg,#E8F5DC,#CDE9C9 56%,#BFE3C0);box-shadow:inset 0 0 0 2px #FFFFFF88;}
.lh-bg{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;}
.lh-rip{animation:lh-drift 9s ease-in-out infinite alternate;animation-duration:calc(9s / var(--rip,1));}
.lh-lotus{position:absolute;z-index:0;width:clamp(42px,11vw,58px);pointer-events:none;}
.lh-lotus svg{display:block;width:100%;height:auto;}
.lh-lotus-a{top:-2px;left:2px;transform:rotate(-6deg);}
.lh-lotus-b{right:2px;bottom:-4px;transform:rotate(8deg);}
.lh-rows{position:relative;z-index:1;display:flex;flex-direction:column;gap:calc(var(--pd) * .08);}
.lh-row{position:relative;display:grid;grid-template-columns:1fr 1fr;align-items:end;height:calc(var(--pd) * .94);transition:transform var(--scroll,220ms) ease,opacity .2s ease;}
.lh-slot{position:relative;display:flex;justify-content:center;align-items:flex-end;height:100%;}
.lh-pad{position:relative;width:var(--pd);height:var(--ph);animation:lh-bob 2.8s ease-in-out infinite alternate;}
.lh-pad svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 2px #2F6A4A38);}
.lh-row.is-current .lh-pad.is-safe svg{filter:drop-shadow(0 0 5px #FFF8) drop-shadow(0 3px 2px #2F6A4A38);}
.lh-pad.is-hit{animation:lh-crack .32s ease;}
.lh-frog{position:absolute;left:50%;bottom:calc(var(--ph) * .34);width:calc(var(--pd) * .76);transform:translateX(-50%);z-index:3;pointer-events:none;}
.lh-pose{display:block;}
.lh-pose svg{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 3px 2px #2F6A4A45);}
.lh-frog .lh-pose-jump{display:none;}
.lh-frog:is(.is-hop,.is-splash) .lh-pose-sit{display:none;}
.lh-frog:is(.is-hop,.is-splash) .lh-pose-jump{display:block;}
.lh-frog.is-hop{animation:lh-hop 150ms cubic-bezier(.3,.7,.5,1) both;}
.lh-frog.is-splash{animation:lh-splash 200ms ease-in both;}
.lh-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;}
.lh-drop{position:absolute;left:var(--x);top:var(--y);width:var(--sz);height:var(--sz);margin:calc(var(--sz) / -2) 0 0 calc(var(--sz) / -2);border-radius:50%;background:var(--pc);animation:lh-drop .62s cubic-bezier(.2,.7,.3,1) both;}
.lh-drop.is-splash{animation-duration:.5s;}
.lh-float{position:absolute;display:flex;flex-direction:column;align-items:center;white-space:nowrap;animation:lh-float .65s ease-out both;}
.lh-float-main{font-size:clamp(22px,4.2vh,30px);font-weight:900;color:#2E7D4F;text-shadow:0 2px 0 #FFF,0 0 6px #FFF;}
.lh-float-combo{font-size:clamp(12px,2vh,15px);font-weight:900;color:#FFF;padding:1px 8px 2px;border-radius:999px;background:linear-gradient(#F09A5E,#E8616C);}
.lh-float.is-bad .lh-float-main{color:#2E6E8E;}
.lh-controls{display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,2vw,12px);}
.lh-controls.is-locked .lh-btn{opacity:.6;}
.lh-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:84px;padding:8px 6px;border:2.5px solid #8FBF87;border-radius:22px;background:linear-gradient(#FFFEF8,#EEF7DE);box-shadow:0 4px 0 #7EA97A66;color:#3E6B3E;font:inherit;font-weight:900;cursor:pointer;transition:transform .1s,opacity .15s;}
.lh-btn:active{transform:translateY(2px);}
.lh-btn-arrow{font-size:clamp(24px,3.4vh,30px);line-height:1;color:#5E9A5A;}
.lh-btn-txt{font-size:clamp(17px,2.5vh,21px);letter-spacing:.02em;}
.lh-hint{text-align:center;font-size:clamp(10px,1.35vh,12px);font-weight:700;color:#8A7357;}
.lh-overlay{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;border-radius:inherit;background:#FFF9ECC9;}
.lh-result{width:min(100%,330px);padding:18px 16px 20px;text-align:center;border-radius:26px;border:2px solid #E9C08B;background:linear-gradient(#FFFDF7,#FFF0D9);box-shadow:0 8px 0 #D9BE9680;}
.lh-result-title{font-size:clamp(13px,1.9vh,16px);font-weight:800;color:#8B7458;}
.lh-result-score{margin-top:2px;font-size:clamp(36px,6vh,46px);font-weight:900;color:#C9573C;line-height:1.1;}
.lh-result-score small{font-size:.42em;margin-left:3px;color:#8B7458;}
.lh-result-sub{margin-top:4px;font-size:clamp(14px,2.1vh,17px);font-weight:900;color:#4E3A26;}
.lh-booster{display:inline-flex;align-items:center;gap:5px;margin-top:8px;padding:4px 12px 5px;border-radius:999px;background:linear-gradient(#FFE9A4,#FFC861);border:1.5px solid #D9A03A;color:#7A4A0A;font-size:clamp(11px,1.55vh,13px);font-weight:900;}
.lh-booster.is-none{background:#F4E9D2;border-color:#DCC7A2;color:#8A7357;}
@keyframes lh-bob{0%{transform:translateY(0);}100%{transform:translateY(-3px);}}
@keyframes lh-hop{0%{transform:translate(-50%,var(--hop,0px)) scaleY(.86) scaleX(1.08);}55%{transform:translate(-50%,calc(var(--hop,0px) * -.32)) scaleY(1.16) scaleX(.92);}100%{transform:translate(-50%,0) scale(1);}}
@keyframes lh-splash{0%{transform:translate(-50%,0) rotate(0);opacity:1;}100%{transform:translate(calc(-50% + var(--sx,0px) * .85),calc(var(--sy,0px) * .8 + 44px)) rotate(30deg) scale(.7);opacity:0;}}
@keyframes lh-crack{0%,100%{transform:none;}30%{transform:translateX(-4px) rotate(-3deg);}70%{transform:translateX(4px) rotate(2deg);}}
@keyframes lh-drop{0%{transform:translate(0,0) scale(.4);opacity:1;}65%{opacity:1;}100%{transform:translate(var(--dx),var(--dy)) scale(.85);opacity:0;}}
@keyframes lh-float{0%{transform:translate(-50%,-30%) scale(.5);opacity:0;}25%{transform:translate(-50%,-65%) scale(1.1);opacity:1;}100%{transform:translate(-50%,-140%);opacity:0;}}
@keyframes lh-drift{0%{transform:translateX(-6px);}100%{transform:translateX(6px);}}
@media (min-width:900px) and (max-height:820px){.lh{--pd:92px;}.lh-card{width:min(100%,560px);}}
@media (prefers-reduced-motion:reduce){.lh-row{transition-duration:.01ms;}.lh-pad,.lh-rip{animation:none !important;}.lh-frog.is-hop,.lh-frog.is-splash{animation-duration:.01ms !important;}.lh-float{animation:none;transform:translate(-50%,-100%);}.lh-drop{display:none;}.lh-overlay,.lh-result{animation:none;}}
`;

/* ---------- start(container, options) ---------- */
function start(container, options) {
  if (typeof document === 'undefined' || !container || container.nodeType !== 1 || typeof container.appendChild !== 'function') {
    if (root.console && root.console.warn) root.console.warn('[lilypad-hop] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopController();
  }
  options = options || {};
  var dur = (typeof options.durationMs === 'number' && isFinite(options.durationMs) && options.durationMs > 0) ? options.durationMs : DEFAULT_MS;
  var onFinish = typeof options.onFinish === 'function' ? options.onFinish : null;
  var score = 0, finalScore = 0, combo = 0, maxCombo = 0, jumps = 0, hits = 0, misses = 0;
  var phase = 'intro', running = true, finished = false, stopped = false, destroyed = false, muted = false;
  var startedAt = nowMs(), rafId = 0, pending = new Set(), rows = [], scrollMs = SCROLL_MS, overlay = null, actx = null;

  function later(fn, ms) { var id = setTimeout(function () { pending.delete(id); if (!destroyed) fn(); }, ms); pending.add(id); return id; }
  function removeLater(node, ms) { later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms); }

  ensureStyle();

  /* ---------- DOM 구성 ---------- */
  var rootEl = makeEl('div', 'lh');
  rootEl.setAttribute('data-qk-game', GAME_ID); rootEl.setAttribute('role', 'group'); rootEl.setAttribute('aria-label', GAME_NAME + ' 미니게임');
  var card = makeEl('div', 'lh-card');
  var scoreV = makeEl('span', 'lh-score-val', '0'), comboV = makeEl('span', 'lh-combo-val', '0');
  var comboBox = add(makeEl('div', 'lh-stat lh-combo'), makeEl('span', 'lh-label', '콤보'), comboV);
  var timeV = makeEl('span', 'lh-time-val', (dur / 1000).toFixed(1)), fill = makeEl('div', 'lh-bar-fill');
  var timeWrap = add(makeEl('div', 'lh-time'), add(makeEl('div', 'lh-time-top'), makeEl('span', 'lh-label', '남은 시간'), timeV), add(makeEl('div', 'lh-bar'), fill));
  var mute = makeEl('button', 'lh-mute', '🔊');
  mute.type = 'button'; mute.setAttribute('aria-label', '소리 끄기'); mute.setAttribute('aria-pressed', 'false');
  var hud = add(makeEl('div', 'lh-hud'), add(makeEl('div', 'lh-stat'), makeEl('span', 'lh-label', '점수'), scoreV), timeWrap, comboBox, mute);

  var pond = makeEl('div', 'lh-pond');
  pond.setAttribute('role', 'group'); pond.setAttribute('aria-label', '연못 보드 · 현재 칸과 미리보기 4줄');
  var lotusA = makeEl('div', 'lh-lotus lh-lotus-a'); lotusA.setAttribute('aria-hidden', 'true'); lotusA.appendChild(lotusSvg());
  var lotusB = makeEl('div', 'lh-lotus lh-lotus-b'); lotusB.setAttribute('aria-hidden', 'true'); lotusB.appendChild(lotusSvg());
  var stackEl = makeEl('div', 'lh-rows');
  var fxEl = makeEl('div', 'lh-fx'); fxEl.setAttribute('aria-hidden', 'true');
  add(pond, pondBgSvg(), lotusA, lotusB, stackEl, fxEl);

  var frogEl = makeEl('div', 'lh-frog'); frogEl.setAttribute('aria-hidden', 'true');
  var poseSit = makeEl('div', 'lh-pose lh-pose-sit'); poseSit.appendChild(frogSitSvg());
  var poseJump = makeEl('div', 'lh-pose lh-pose-jump'); poseJump.appendChild(frogJumpSvg());
  add(frogEl, poseSit, poseJump);

  var btnL = makeEl('button', 'lh-btn lh-btn-left'); btnL.type = 'button'; btnL.setAttribute('aria-label', '왼쪽 연잎으로 점프 (←)');
  add(btnL, makeEl('span', 'lh-btn-arrow', '←'), makeEl('span', 'lh-btn-txt', '왼쪽'));
  var btnR = makeEl('button', 'lh-btn lh-btn-right'); btnR.type = 'button'; btnR.setAttribute('aria-label', '오른쪽 연잎으로 점프 (→)');
  add(btnR, makeEl('span', 'lh-btn-txt', '오른쪽'), makeEl('span', 'lh-btn-arrow', '→'));
  var controlsEl = add(makeEl('div', 'lh-controls'), btnL, btnR);
  var hint = makeEl('div', 'lh-hint', '← / → 키로도 점프! · 보드 좌우를 탭해도 돼요');

  add(card, hud, pond, controlsEl, hint);
  rootEl.appendChild(card);

  /* ---------- 연잎 줄 만들기 ---------- */
  function createRow() {
    var data = { safe: Math.random() < 0.5 ? 'L' : 'R' };
    var el = makeEl('div', 'lh-row'); el.setAttribute('data-safe', data.safe === 'L' ? 'left' : 'right'); el.setAttribute('aria-hidden', 'true');
    var slots = {}, pads = {}, sides = ['L', 'R'];
    for (var i = 0; i < 2; i++) {
      var side = sides[i], isSafe = side === data.safe;
      var slot = makeEl('div', 'lh-slot');
      var pad = makeEl('div', 'lh-pad ' + (isSafe ? 'is-safe' : 'is-cracked')); pad.setAttribute('data-pad', isSafe ? 'safe' : 'cracked');
      pad.appendChild(isSafe ? padSafeSvg() : padCrackedSvg());
      slot.appendChild(pad); el.appendChild(slot);
      slots[side] = slot; pads[side] = pad;
    }
    data.el = el; data.slots = slots; data.pads = pads;
    return data;
  }
  function initBoard() {
    rows = [];
    for (var i = 0; i < ROWS; i++) rows.push(createRow());
    for (var k = ROWS - 1; k >= 0; k--) stackEl.appendChild(rows[k].el);
    rows[0].slots[rows[0].safe].appendChild(frogEl);
    rows[0].el.classList.add('is-current');
  }

  /* ---------- HUD·타이머 ---------- */
  function setHud() { scoreV.textContent = String(score); comboV.textContent = String(combo); comboBox.classList.toggle('is-hot', combo >= 2); }
  function remaining() { var r = dur - (nowMs() - startedAt); return r > 0 ? r : 0; }
  function setTimer(rem) {
    timeV.textContent = (Math.max(0, rem) / 1000).toFixed(1);
    fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, rem / dur)).toFixed(4) + ')';
    timeWrap.classList.toggle('is-low', running && rem <= LOW_MS);
  }
  function setLocked(locked) { controlsEl.classList.toggle('is-locked', !!locked); }

  /* ---------- 사운드 (Web Audio, 첫 입력 후 생성) ---------- */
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
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.16, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g); g.connect(c.destination); osc.start(t0); osc.stop(t0 + o.dur + 0.03);
    } catch (e) { /* 무음 */ }
  }
  function sfxJump(n) { var b = 620 + Math.min(n - 1, 10) * 30; tone({ from: b, to: b + 260, dur: 0.09, type: 'sine', vol: 0.16 }); } // 폴롱 620→880Hz, 콤보마다 +30Hz(최대 +300Hz)
  function sfxSplash() { tone({ from: 180, to: 90, dur: 0.22, type: 'triangle', vol: 0.16 }); }
  function sfxFinish() { tone({ from: 587.33, dur: 0.16, type: 'triangle', vol: 0.1 }); tone({ from: 880, dur: 0.3, type: 'sine', vol: 0.1, delay: 0.14 }); }

  /* ---------- 물방울·물결 효과 ---------- */
  function fxPoint(el) { var a = fxEl.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, h: b.height }; }
  function dropBurst(padEl, n, colors) {
    var pt = fxPoint(padEl), count = 7 + Math.min(n, 5) * 2;
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2, d = 18 + Math.random() * 34;
      var p = makeEl('span', 'lh-drop');
      p.style.setProperty('--x', pt.x.toFixed(1) + 'px'); p.style.setProperty('--y', pt.y.toFixed(1) + 'px');
      p.style.setProperty('--dx', Math.round(Math.cos(ang) * d) + 'px'); p.style.setProperty('--dy', Math.round(Math.sin(ang) * d - 18) + 'px');
      p.style.setProperty('--sz', (5 + Math.random() * 6).toFixed(1) + 'px'); p.style.setProperty('--pc', colors[randInt(colors.length)]);
      fxEl.appendChild(p); removeLater(p, 680);
    }
  }
  function floatText(padEl, main, comboN, isBad) {
    var pt = fxPoint(padEl);
    var w = makeEl('span', 'lh-float' + (isBad ? ' is-bad' : ''));
    w.style.left = (fxEl.clientWidth / 2).toFixed(1) + 'px'; w.style.top = pt.y.toFixed(1) + 'px';
    w.appendChild(makeEl('span', 'lh-float-main', main));
    if (comboN >= 2) w.appendChild(makeEl('span', 'lh-float-combo', comboN + ' 콤보!'));
    fxEl.appendChild(w); removeLater(w, 700);
  }

  /* ---------- 속도·부스터 계산 ---------- */
  function speedStep() { return dur > DEFAULT_MS ? Math.min(4, Math.floor(jumps / 10)) : 0; }
  function scrollDuration() { return Math.max(MIN_SCROLL_MS, Math.round(SCROLL_MS * (1 - 0.1 * speedStep()))); }
  function rippleScale() { return 1 + 0.4 * (speedStep() / 4); }
  function boosterOf(j) {
    var f = dur / DEFAULT_MS, hi = Math.max(1, Math.round(BOOST_HIGH * f)), mid = Math.max(1, Math.round(BOOST_MID * f));
    if (j >= hi) return { tier: 'high', rate: 0.06 };
    if (j >= mid) return { tier: 'mid', rate: 0.03 };
    return { tier: 'none', rate: 0 };
  }

  /* ---------- 판정 ---------- */
  function doJump(side) {
    jumps += 1; hits += 1; combo += 1;
    if (combo > maxCombo) maxCombo = combo;
    var gain = BASE_POINTS + Math.min(combo - 1, COMBO_CAP - 1) * COMBO_STEP;
    score += gain; phase = 'jump'; setLocked(true);
    var target = rows[1], fromPad = rows[0].pads[rows[0].safe], toPad = target.pads[side];
    var hopPx = Math.max(20, Math.round(fromPad.getBoundingClientRect().bottom - toPad.getBoundingClientRect().bottom));
    target.slots[side].appendChild(frogEl);
    frogEl.style.setProperty('--hop', hopPx + 'px');
    frogEl.classList.remove('is-splash'); frogEl.classList.add('is-hop');
    rows[0].el.classList.remove('is-current');
    dropBurst(toPad, combo, DROP_COLORS); floatText(toPad, '+' + gain, combo, false); sfxJump(combo); setHud();
    rootEl.style.setProperty('--rip', rippleScale().toFixed(2));
    later(function () {
      if (!running || destroyed) return;
      phase = 'scroll'; startScroll();
      later(function () {
        if (!running || destroyed) return;
        frogEl.classList.remove('is-hop'); frogEl.style.removeProperty('--hop');
        if (phase === 'scroll') { phase = 'playing'; setLocked(false); }
      }, scrollMs);
    }, JUMP_MS);
  }
  function startScroll() {
    var old0 = rows[0], top4 = rows[4], gapPx = 0;
    try { gapPx = parseFloat(root.getComputedStyle(stackEl).rowGap) || 0; } catch (e) {}
    var pitch = Math.round(old0.el.getBoundingClientRect().height + gapPx);
    if (!(pitch > 0)) pitch = 60;
    scrollMs = scrollDuration(); stackEl.style.setProperty('--scroll', scrollMs + 'ms');
    if (old0.el.parentNode) old0.el.parentNode.removeChild(old0.el);
    var top = createRow();
    stackEl.insertBefore(top.el, stackEl.firstChild);
    rows = [rows[1], rows[2], rows[3], top4, top];
    for (var i = 0; i < 4; i++) { rows[i].el.style.transition = 'none'; rows[i].el.style.transform = 'translateY(' + pitch + 'px)'; }
    top.el.style.transition = 'none'; top.el.style.transform = 'translateY(-' + pitch + 'px)'; top.el.style.opacity = '0';
    void stackEl.offsetHeight;
    rows[0].el.classList.add('is-current');
    root.requestAnimationFrame(function () {
      if (destroyed) return;
      for (var k = 0; k < 4; k++) { rows[k].el.style.transition = ''; rows[k].el.style.transform = ''; }
      top.el.style.transition = ''; top.el.style.transform = ''; top.el.style.opacity = '1';
    });
  }
  function doStumble(side) {
    misses += 1; combo = 0; phase = 'stumble'; setLocked(true); setHud();
    var next = rows[1], toPad = next.pads[side], fromPad = rows[0].pads[rows[0].safe];
    var fr = fromPad.getBoundingClientRect(), tr = toPad.getBoundingClientRect();
    frogEl.style.setProperty('--sx', Math.round((tr.left + tr.width / 2) - (fr.left + fr.width / 2)) + 'px');
    frogEl.style.setProperty('--sy', Math.round((tr.top + tr.height / 2) - (fr.top + fr.height / 2)) + 'px');
    frogEl.classList.remove('is-hop'); frogEl.classList.add('is-splash');
    toPad.classList.remove('is-hit'); void toPad.offsetWidth; toPad.classList.add('is-hit');
    dropBurst(toPad, 4, DROP_COLORS); floatText(toPad, '첨벙!', 0, true); sfxSplash();
    later(function () { toPad.classList.remove('is-hit'); }, 330);
    later(function () {
      if (!running || destroyed) return;
      frogEl.classList.remove('is-splash'); frogEl.style.removeProperty('--sx'); frogEl.style.removeProperty('--sy');
    }, SPLASH_MS);
    later(function () { if (running && !destroyed && phase === 'stumble') { phase = 'playing'; setLocked(false); } }, STUMBLE_MS);
  }
  function choose(side) {
    if (!running || destroyed || finished || stopped) return;
    if (remaining() <= 0) { finish(); return; }   // 종료 시각과 입력 동시 → 종료 우선
    if (phase !== 'playing') return;
    initAudio();
    if (side === rows[1].safe) doJump(side); else doStumble(side);
  }

  /* ---------- 종료·결과 ---------- */
  function showResult(st) {
    if (overlay) return;
    overlay = makeEl('div', 'lh-overlay');
    var box = makeEl('div', 'lh-result'); box.setAttribute('role', 'status');
    box.appendChild(makeEl('div', 'lh-result-title', GAME_EMOJI + ' 연잎 퐁당! 결과'));
    var big = makeEl('div', 'lh-result-score', String(st.score)); big.appendChild(makeEl('small', null, '점')); box.appendChild(big);
    var pct = Math.round(st.boosterRate * 100), midNeed = Math.max(1, Math.round(BOOST_MID * dur / DEFAULT_MS));
    var btxt = pct > 0 ? ('🚀 부스터 +' + pct + '% · ' + st.jumps + '점프 달성!') : ('부스터 +0% · ' + midNeed + '점프부터 +3%');
    box.appendChild(makeEl('div', 'lh-booster' + (st.boosterTier === 'none' ? ' is-none' : ''), btxt));
    box.appendChild(makeEl('div', 'lh-result-sub', st.jumps + '점프 · 최고 ' + st.maxCombo + '콤보 · 실수 ' + st.misses + '번'));
    overlay.appendChild(box); card.appendChild(overlay);
  }
  function computeStats() {
    var b = boosterOf(jumps);
    finalScore = score > 0 ? Math.round(score * (1 + b.rate)) : 0;
    return { score: finalScore, baseScore: score, boosterRate: b.rate, boosterTier: b.tier, jumps: jumps, hits: hits, misses: misses, maxCombo: maxCombo, durationMs: dur };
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
    setLocked(true); setTimer(0); clear(fxEl); frogEl.classList.remove('is-hop', 'is-splash');
    var st = computeStats();
    showResult(st); sfxFinish();
    if (onFinish) {
      try { onFinish(st.score, st); }
      catch (err) { if (root.console && root.console.error) root.console.error('[lilypad-hop] onFinish error:', err); }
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
    stopped = true; if (phase !== 'finished') phase = 'stopped';
    teardown(); setLocked(true); timeWrap.classList.remove('is-low');
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (!finished && !stopped) { stopped = true; phase = 'stopped'; }
    teardown();
    if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    if (actx) { try { if (actx.close) actx.close(); } catch (e) {} actx = null; }
  }

  /* ---------- 입력 ---------- */
  function onKeyDown(e) {
    if (!running || finished || stopped || destroyed) return;
    if (e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTyping(e.target) || isTyping(document.activeElement)) return;
    var side = null, key = e.key;
    if (key === 'ArrowLeft') side = 'L';
    else if (key === 'ArrowRight') side = 'R';
    else { var k = String(key).toLowerCase(); if (k === 'a') side = 'L'; else if (k === 'd') side = 'R'; }
    if (!side) return;
    e.preventDefault();
    choose(side);
  }
  function onPondDown(e) {
    if (!running || destroyed || finished || stopped) return;
    if (e.button != null && e.button > 0) return;
    var r = pond.getBoundingClientRect();
    if (!r.width) return;
    if (e.preventDefault) e.preventDefault();
    choose((e.clientX - r.left) < r.width / 2 ? 'L' : 'R');
  }
  function toggleMute(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    muted = !muted;
    mute.textContent = muted ? '🔇' : '🔊';
    mute.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    mute.setAttribute('aria-pressed', String(muted));
    if (!muted) { initAudio(); tone({ from: 660, to: 880, dur: 0.09, type: 'sine', vol: 0.08 }); }
    if (mute.blur) mute.blur();
  }
  mute.addEventListener('click', toggleMute);
  btnL.addEventListener('click', function (e) { if (e) e.preventDefault(); choose('L'); });
  btnR.addEventListener('click', function (e) { if (e) e.preventDefault(); choose('R'); });

  function getState() {
    var b = boosterOf(jumps);
    return { id: GAME_ID, running: running, finished: finished, stopped: stopped, destroyed: destroyed, phase: phase,
      score: finished ? finalScore : score, combo: combo, maxCombo: maxCombo, jumps: jumps, hits: hits, misses: misses,
      durationMs: dur, timeLeftMs: (running && !finished && !stopped && !destroyed) ? Math.max(0, Math.round(remaining())) : 0,
      muted: muted, locked: phase !== 'playing', nextSafeSide: rows[1] ? rows[1].safe : null, boosterTier: b.tier, boosterRate: b.rate };
  }

  container.appendChild(rootEl);
  initBoard();
  document.addEventListener('keydown', onKeyDown, false);
  pond.addEventListener('pointerdown', onPondDown, false);
  startedAt = nowMs(); setHud(); setTimer(dur); setLocked(true); rootEl.style.setProperty('--rip', '1');
  rafId = root.requestAnimationFrame(tick);
  later(function () { if (running && !destroyed && phase === 'intro') { phase = 'playing'; setLocked(false); } }, INTRO_MS);
  later(finish, dur);

  return { stop: stop, destroy: destroy, getState: getState };
}

/* ---------- 전역 등록 ---------- */
var LilypadHopGame = { id: GAME_ID, name: GAME_NAME, emoji: GAME_EMOJI, start: start };
if (root) root.LilypadHopGame = LilypadHopGame;
if (typeof module !== 'undefined' && module.exports) module.exports = LilypadHopGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
