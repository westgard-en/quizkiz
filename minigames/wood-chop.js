'use strict';
/*!
 * 🪵 통나무 톡톡! (wood-chop) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.WoodChopGame = { id:'wood-chop', name:'🪵 통나무 톡톡!', emoji:'🪵', start } · module.exports 동일 객체
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *  · container 비DOM(none·문자열·일반 객체) → console.warn + no-op 컨트롤러 반환(오류 0)
 *  · durationMs: 기본 10000 / 30000 / 60000 지원, 비유효(누락·0 이하·NaN·Infinity·비숫자) → 10000
 *  · onFinish(score, stats): 자연 종료 시 정확히 1회 · stop()/destroy() 0회
 *  · destroy(): 루트 DOM·타이머 제거(+마지막 인스턴스면 주입한 스타일 태그도 제거). stop(): 정지만.
 * 플레이: 쌓인 통나무 탑 5개 — 맨 아래 활성 통나무에만 흰 절단선 + 나뭇가지(잎 2장 + 「가지」 칩)가
 *         왼쪽/오른쪽으로 뻗어 있다. 가지 반대쪽을 1탭(하단 버튼 · 무대 좌/우 절반 탭 · ←/→ · A/D)
 *         → 절단: 아래 조각이 튕겨 나가고 탑이 한 칸 내려앉음 → 다음 통나무.
 *         가지 쪽 탭 → 흔들림 250ms + 실수 +1 + 콤보 0 + 0.3초 잠금 → 같은 통나무 재시도(방향 유지).
 *         스택 5개를 모두 자르면 +200점 + 새 통나무 탑 슬라이드 인.
 * 점수: 정답 +100 + (콤보-1)×20 (콤보 가산 상한 콤보 11 → 가산 최대 +200) · 스택 클리어 +200 · 오답 0점
 * 부스터(10초 기준, ×(durationMs/10000) 반올림·최소 1): 자른 통나무 11개↑ +6% / 6~10개 +3% / 5개↓ +0%
 *         · 30초 33↑/18~32/17↓ · 60초 66↑/36~65/35↓ · score = baseScore>0 ? round(baseScore×(1+rate)) : 0
 * stats = { score, baseScore, boosterRate, boosterTier, logs, chopped, errors, stacksCleared, maxCombo, durationMs }
 *         · logs = 등장한 통나무 수(현재 진행 중인 통나무 포함) · chopped = 자른 통나무 수(정답)
 *         · errors = 가지 쪽 오답 횟수 · stacksCleared = 완성한 스택(탑) 수 · boosterTier: 'high'|'mid'|'none'
 * 타이밍: 입력 활성 0.2초 · 절단/스택 인 10초 180/300ms · 30초 150/220ms · 60초 140/180ms · 오답 잠금 0.3초 고정
 */
(function (root) {
'use strict';

var GAME_ID = 'wood-chop', GAME_NAME = '🪵 통나무 톡톡!', GAME_EMOJI = '🪵';
var STYLE_ATTR = 'data-qk-style', STYLE_VALUE = 'wood-chop';
var SVG_NS = 'http://www.w3.org/2000/svg';
var DEFAULT_MS = 10000, LOW_MS = 3000, INTRO_MS = 200, STACK = 5;
var SHAKE_MS = 250, LOCK_MS = 300;
var BASE_POINTS = 100, COMBO_STEP = 20, COMBO_CAP = 11, STACK_BONUS = 200;
var BOOST_HIGH = 11, BOOST_MID = 6;
var BIT_COLORS = ['#E9C58B', '#B5793F', '#D9A063', '#7C4F26', '#D8CDBB'];

function randInt(n) { return Math.floor(Math.random() * n); }

/* ---------- DOM 헬퍼 (textContent·setAttribute 만 사용) ---------- */
function makeEl(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; }
function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
var SVG_ATTRS = { v: 'viewBox', f: 'fill', s: 'stroke', w: 'stroke-width', o: 'opacity', t: 'transform', X: 'cx', Y: 'cy', R: 'rx', Q: 'ry', W: 'width', H: 'height', l: 'stroke-linecap', j: 'stroke-linejoin', c: 'class', a: 'aria-hidden', u: 'focusable', p: 'preserveAspectRatio' };
function svgEl(tag, attrs, parent) {
  var n = document.createElementNS(SVG_NS, tag);
  if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(SVG_ATTRS[k] || k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}
function svgRoot(v, cls, par) {
  var s = svgEl('svg', { v: v, a: 'true', u: 'false' }, null);
  if (cls) s.setAttribute('class', cls);
  if (par) s.setAttribute('preserveAspectRatio', par);
  return s;
}
function art(vb, list, cls, par) { var s = svgRoot(vb, cls, par); for (var i = 0; i < list.length; i++) svgEl(list[i][0], list[i][1], s); return s; }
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
  var idle = function () { return { id: GAME_ID, running: false, finished: false, stopped: true, destroyed: false, phase: 'noop', score: 0, combo: 0, maxCombo: 0, logs: 0, chopped: 0, errors: 0, stacksCleared: 0, durationMs: DEFAULT_MS, timeLeftMs: 0, muted: false, locked: true, branchSide: null, answerSide: null, stackLeft: 0, boosterTier: 'none', boosterRate: 0 }; };
  return { stop: idle, destroy: idle, getState: idle };
}

/* ---------- 인라인 SVG 도안 (북유럽 겨울 산장·종이 컷아웃 크래프트) ---------- */
function logSvg() {   // 쌓인 통나무: 원형 단면 + 나이테 2줄 + 2겹 그림자 레이어
  return art('0 0 320 56', [
    ['ellipse', {X:160,Y:52,R:148,Q:4,f:'#2C2A25',o:.16}],
    ['rect', {x:24,y:12,W:280,H:42,R:21,f:'#D8CDBB',o:.95}],
    ['rect', {x:18,y:6,W:284,H:44,R:22,f:'#B5793F',s:'#7C4F26',w:3}],
    ['path', {d:'M27 42 Q160 50 293 42 L293 45 Q160 53 27 45 Z',f:'#7C4F26',o:.5}],
    ['path', {d:'M42 15 Q110 9 190 12 T290 17',f:'none',s:'#D9A063',w:3.6,o:.8,l:'round'}],
    ['path', {d:'M62 31 q10 -4 22 0 M120 36 q12 -4 24 0 M196 29 q10 -4 20 0 M244 37 q8 -3 16 0',f:'none',s:'#8A5A2B',w:2.4,o:.65,l:'round'}],
    ['circle', {X:152,Y:34,r:4.2,f:'#7C4F26',o:.75}],
    ['circle', {X:152,Y:34,r:1.6,f:'#5E3A1C'}],
    ['ellipse', {X:20,Y:28,R:11,Q:22,f:'#E9C58B',s:'#7C4F26',w:3}],
    ['ellipse', {X:20,Y:28,R:6.5,Q:13,f:'none',s:'#C99A5E',w:2}],
    ['ellipse', {X:20,Y:28,R:2.4,Q:5.2,f:'#B5793F'}],
    ['ellipse', {X:300,Y:28,R:11,Q:22,f:'#E9C58B',s:'#7C4F26',w:3}],
    ['ellipse', {X:300,Y:28,R:6.5,Q:13,f:'none',s:'#C99A5E',w:2}],
    ['ellipse', {X:300,Y:28,R:2.4,Q:5.2,f:'#B5793F'}]
  ], 'wdc-logsvg');
}
function branchSvg() {   // 굽은 나뭇가지 + 잎 2장(잎맥)
  return art('0 0 72 72', [
    ['path', {d:'M72 56 C58 52 46 48 34 40 C26 35 18 32 8 26',f:'none',s:'#7C4F26',w:6,l:'round'}],
    ['path', {d:'M72 56 C58 52 46 48 34 40',f:'none',s:'#9B6A42',w:2.4,l:'round',o:.8}],
    ['path', {d:'M36 40 C28 24 34 8 54 5 C56 22 50 34 36 40 Z',f:'#6FA85B',s:'#3E6B3E',w:2.4,j:'round'}],
    ['path', {d:'M38 36 C42 26 47 17 53 8',f:'none',s:'#CDE9B8',w:1.8,l:'round'}],
    ['path', {d:'M13 30 C2 22 0 8 14 2 C24 12 26 24 13 30 Z',f:'#8CC084',s:'#3E6B3E',w:2.4,j:'round'}],
    ['path', {d:'M14 26 C13 18 13 10 14 5',f:'none',s:'#CDE9B8',w:1.8,l:'round'}]
  ], 'wdc-branchsvg');
}
function pieceSvg() {   // 잘려 튕겨 나가는 통나무 조각(단면 나이테)
  return art('0 0 64 44', [
    ['path', {d:'M14 2 H46 Q62 2 62 22 Q62 42 46 42 H14 Z',f:'#B5793F',s:'#7C4F26',w:2.6,j:'round'}],
    ['path', {d:'M24 10 Q36 7 46 10',f:'none',s:'#D9A063',w:2.6,l:'round',o:.85}],
    ['path', {d:'M26 33 Q36 36 46 33',f:'none',s:'#7C4F26',w:2.6,l:'round',o:.5}],
    ['ellipse', {X:14,Y:22,R:9.5,Q:20,f:'#E9C58B',s:'#7C4F26',w:2.6}],
    ['ellipse', {X:14,Y:22,R:5,Q:10.5,f:'none',s:'#C99A5E',w:1.8}],
    ['ellipse', {X:14,Y:22,R:1.8,Q:4,f:'#B5793F'}]
  ], 'wdc-piecesvg');
}
function standSvg() {   // 장작 받침(나무 거치대)
  return art('0 0 320 36', [
    ['ellipse', {X:160,Y:33,R:132,Q:3,f:'#2C2A25',o:.18}],
    ['path', {d:'M46 18 L26 34 H42 L62 14 Z',f:'#8A5A2B',s:'#5E3A1C',w:2}],
    ['path', {d:'M86 20 L70 34 H86 L102 16 Z',f:'#9B6A42',s:'#5E3A1C',w:2}],
    ['path', {d:'M274 18 L294 34 H278 L258 14 Z',f:'#8A5A2B',s:'#5E3A1C',w:2}],
    ['path', {d:'M234 20 L250 34 H234 L218 16 Z',f:'#9B6A42',s:'#5E3A1C',w:2}],
    ['rect', {x:16,y:5,W:288,H:16,R:8,f:'#C9945A',s:'#7C4F26',w:2.6}],
    ['path', {d:'M30 9 Q160 5 290 9',f:'none',s:'#E9C58B',w:2.6,l:'round',o:.9}],
    ['path', {d:'M40 17 Q160 21 280 17',f:'none',s:'#7C4F26',w:2,l:'round',o:.45}]
  ], 'wdc-standsvg');
}
function malletSvg() {   // 나무 망치(폭력 없는 캠프 도구 톤)
  return art('0 0 80 80', [
    ['path', {d:'M12 72 L46 36',f:'none',s:'#9B6A42',w:10,l:'round'}],
    ['path', {d:'M14 70 L45 37',f:'none',s:'#C9945A',w:3.6,l:'round',o:.9}],
    ['ellipse', {X:57,Y:23,R:21,Q:15,f:'#C98A4B',s:'#7C4F26',w:3,t:'rotate(45 57 23)'}],
    ['ellipse', {X:57,Y:23,R:15,Q:10,f:'none',s:'#E9C58B',w:2,o:.85,t:'rotate(45 57 23)'}]
  ], 'wdc-malletsvg');
}
function addPine(parent, x, baseY, sc, color, op) {   // 2겹 소나무 실루엣 + 눈모자
  var g = svgEl('g', {t:'translate(' + x + ' ' + baseY + ') scale(' + sc + ')'}, parent);
  svgEl('rect', {x:-7,y:-22,W:14,H:26,f:'#5E4326'}, g);
  svgEl('path', {d:'M0 -174 L48 -104 L24 -104 L62 -48 L32 -48 L72 4 L-72 4 L-32 -48 L-62 -48 L-24 -104 L-48 -104 Z',f:color,o:op}, g);
  svgEl('path', {d:'M0 -174 L26 -132 L10 -140 L2 -120 L-8 -140 L-26 -132 Z',f:'#FBF4E4',o:.88}, g);
  svgEl('path', {d:'M-24 -104 L24 -104 L34 -90 Q0 -98 -34 -90 Z',f:'#FBF4E4',o:.5}, g);
  svgEl('path', {d:'M-32 -48 L32 -48 L44 -34 Q0 -42 -44 -34 Z',f:'#FBF4E4',o:.4}, g);
  return g;
}
function addCabin(parent, x, y, sc) {   // 굴뚝 연기 있는 산장 지붕
  var g = svgEl('g', {t:'translate(' + x + ' ' + y + ') scale(' + sc + ')'}, parent);
  var sm = svgEl('g', {c:'wdc-smoke'}, g);
  svgEl('circle', {X:124,Y:4,r:7,f:'#FFFFFF',o:.55}, sm);
  svgEl('circle', {X:133,Y:-14,r:9,f:'#FFFFFF',o:.5}, sm);
  svgEl('circle', {X:124,Y:-34,r:11,f:'#FFFFFF',o:.42}, sm);
  svgEl('rect', {x:104,y:20,W:24,H:46,f:'#9B6A42',s:'#7C4F26',w:2.5}, g);
  svgEl('rect', {x:99,y:14,W:34,H:12,R:5,f:'#FBF4E4',s:'#D8CDBB',w:2}, g);
  svgEl('path', {d:'M-8 80 L74 16 L156 80 Z',f:'#D8CDBB'}, g);
  svgEl('path', {d:'M-14 76 L70 8 L154 76 L154 86 L-14 86 Z',f:'#FBF4E4',s:'#D8CDBB',w:2.5,j:'round'}, g);
  svgEl('path', {d:'M-14 86 L154 86',f:'none',s:'#C9BBA1',w:2.5,l:'round'}, g);
  svgEl('rect', {x:4,y:86,W:132,H:62,f:'#8A5A2B',s:'#5E3A1C',w:2.5}, g);
  svgEl('path', {d:'M4 104 H136 M4 124 H136',f:'none',s:'#7A4E24',w:2,o:.7}, g);
  svgEl('rect', {x:20,y:94,W:30,H:26,R:3,f:'#F4A261',s:'#7C4F26',w:2.5}, g);
  svgEl('path', {d:'M35 94 V120 M20 107 H50',f:'none',s:'#7C4F26',w:2}, g);
  svgEl('rect', {x:78,y:104,W:30,H:44,R:5,f:'#5E3A1C',s:'#3E2713',w:2.5}, g);
  svgEl('circle', {X:101,Y:128,r:2.4,f:'#E9C58B'}, g);
  return g;
}
function addLantern(parent, x, y) {   // 주황 랜턴 + 빛 번짐
  var outer = svgEl('g', {t:'translate(' + x + ' ' + y + ')'}, parent);
  var g = svgEl('g', {c:'wdc-lantern'}, outer);
  svgEl('rect', {x:-2,y:0,W:4,H:34,f:'#7C4F26'}, g);
  var gl = svgEl('g', {c:'wdc-glow'}, g);
  svgEl('circle', {X:0,Y:62,r:42,f:'#F4A261',o:.16}, gl);
  svgEl('circle', {X:0,Y:62,r:26,f:'#F7C079',o:.26}, gl);
  svgEl('rect', {x:-15,y:34,W:30,H:8,R:3,f:'#7C4F26'}, g);
  svgEl('path', {d:'M-12 42 H12 V74 Q12 86 0 86 Q-12 86 -12 74 Z',f:'#F4A261',s:'#B8672F',w:2.5}, g);
  svgEl('path', {d:'M-12 44 H12',f:'none',s:'#FFD9A6',w:2}, g);
  svgEl('ellipse', {X:0,Y:64,R:5,Q:10,f:'#FFEAB5'}, g);
  svgEl('rect', {x:-14,y:82,W:28,H:7,R:3,f:'#7C4F26'}, g);
  svgEl('path', {d:'M-3 89 V96',f:'none',s:'#7C4F26',w:3,l:'round'}, g);
  return outer;
}
function sceneSvg() {   // 겹겹 크림 눈·소나무·산장·랜턴 (오리지널 도안)
  var s = svgRoot('0 0 400 480', 'wdc-scene', 'xMidYMax slice');
  addPine(s, 232, 330, 0.42, '#2F5D50', 0.16);
  addPine(s, 172, 328, 0.36, '#2F5D50', 0.14);
  addPine(s, 92, 344, 0.6, '#2F5D50', 0.22);
  addPine(s, 334, 340, 0.58, '#2F5D50', 0.2);
  svgEl('path', {d:'M0 346 Q70 318 140 338 T280 334 T400 342 V480 H0 Z',f:'#EDE4D3'}, s);
  addCabin(s, 96, 78, 0.95);
  addPine(s, 52, 344, 1.42, '#2F5D50', 0.5);
  addPine(s, 352, 340, 1.38, '#2F5D50', 0.5);
  addPine(s, 96, 352, 0.86, '#2F5D50', 0.4);
  addPine(s, 314, 350, 0.84, '#2F5D50', 0.42);
  svgEl('path', {d:'M0 392 Q80 364 160 384 T320 380 T400 388 V480 H0 Z',f:'#FBF4E4'}, s);
  svgEl('path', {d:'M0 396 Q80 368 160 388 T320 384 T400 392',f:'none',s:'#D8CDBB',w:4,o:.85,l:'round'}, s);
  svgEl('path', {d:'M0 438 Q100 420 200 432 T400 428 V480 H0 Z',f:'#FFFDF7',o:.9}, s);
  addLantern(s, 300, 4);
  return s;
}

/* ---------- 인라인 CSS (모든 클래스·키프레임 wdc- 접두사) ---------- */
var CSS_TEXT = `
.wdc,.wdc *,.wdc *::before,.wdc *::after{box-sizing:border-box}
.wdc{--ink:#2C2A25;--soft:#6E6558;--pshadow:#D8CDBB;--forest:#2F5D50;--lantern:#F4A261;
 position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:auto;
 padding:clamp(6px,1.2vh,14px);padding-bottom:calc(clamp(6px,1.2vh,14px) + env(safe-area-inset-bottom,0px));
 color:var(--ink);line-height:1.2;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;
 user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
 background:radial-gradient(90% 60% at 50% 0%,#FFFDF6,#F3EBDB 58%,#E3D9C6)}
.wdc-card{position:relative;margin:auto;display:flex;flex-direction:column;gap:clamp(5px,1vh,9px);width:min(100%,460px);height:min(100%,720px);max-height:100%;
 padding:clamp(7px,1.1vh,11px) clamp(6px,1.7vw,12px) clamp(8px,1.2vh,12px);border-radius:26px;border:2px solid #E2D3B8;
 background:linear-gradient(#FFFDF7,#F5EDDC);box-shadow:0 5px 0 #D8CDBB,0 14px 28px #6E65583A;overflow:hidden}
.wdc-hud{flex:0 0 auto;display:flex;align-items:center;gap:clamp(5px,1.5vw,8px);padding:5px 7px;border-radius:18px;background:#FFF8EA;border:1.5px solid #EADCC2}
.wdc-stat{display:flex;flex-direction:column;align-items:center;min-width:50px;padding:2px 7px 3px;border-radius:12px;background:#FFFEF9;font-weight:900;font-variant-numeric:tabular-nums}
.wdc-lab{font-size:clamp(9px,1.25vh,11px);font-weight:800;color:var(--soft);white-space:nowrap}
.wdc-score{font-size:clamp(18px,2.7vh,24px);color:#B5601F;line-height:1.1}
.wdc-combo{font-size:clamp(16px,2.3vh,20px);color:#2F5D50;line-height:1.1}
.wdc-combox.is-hot{background:linear-gradient(#FFE7B0,#FFCC72)}
.wdc-combox.is-hot .wdc-combo{color:#A84E08}
.wdc-time{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.wdc-time-top{display:flex;align-items:baseline;justify-content:space-between;gap:4px}
.wdc-time-val{font-size:clamp(14px,2.1vh,19px);font-weight:900;font-variant-numeric:tabular-nums}
.wdc-bar{height:clamp(8px,1.3vh,11px);border-radius:999px;background:#EBDFC8;box-shadow:inset 0 2px 3px #7C4F2633;overflow:hidden}
.wdc-bar-fill{width:100%;height:100%;border-radius:999px;transform-origin:left;background:linear-gradient(90deg,#F4A261,#E9C58B 52%,#8CC084)}
.wdc-time.is-low .wdc-time-val{color:#C0451F}
.wdc-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border:1.5px solid #DCC9A8;border-radius:50%;background:#FFFEF9;font:inherit;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.wdc-mute:focus-visible,.wdc-btn:focus-visible{outline:3px solid #2F5D50;outline-offset:2px}
.wdc-stage{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;isolation:isolate;border-radius:22px;
 background:linear-gradient(180deg,#FFFBF0 0%,#F8F1E2 42%,#EFE6D4 100%);
 box-shadow:inset 0 0 0 2px #FFFFFFB0,inset 0 -10px 22px #2F5D5014,0 2px 0 #E2D3B8}
.wdc-scene{position:absolute;inset:0;width:100%;height:100%;z-index:0;display:block;pointer-events:none}
.wdc-snow{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.wdc-flake{position:absolute;top:-12px;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:#FFFFFF;box-shadow:0 0 5px #FFF;opacity:0;animation:wdc-snow var(--t) linear infinite;animation-delay:var(--d)}
.wdc-flake.is-still{animation:none;top:var(--y);opacity:.8}
.wdc-play{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;width:100%;height:100%;padding:clamp(6px,1.4vh,12px) 0 clamp(3px,.8vh,8px)}
.wdc-tower{position:relative;width:min(76%,300px);display:flex;flex-direction:column-reverse;gap:clamp(3px,.7vh,6px);will-change:transform}
.wdc-log{position:relative;flex:0 0 auto;width:100%;aspect-ratio:320/56}
.wdc-logsvg{display:block;width:100%;height:100%;overflow:visible}
.wdc-log.is-active{z-index:3}
.wdc-log.is-shake{animation:wdc-shake 250ms ease both}
.wdc-log.is-cut .wdc-logsvg{animation:wdc-squash 180ms ease both}
.wdc-tower.wdc-slide{animation:wdc-slidein var(--slide,300ms) cubic-bezier(.2,.9,.3,1) both}
.wdc-branch{position:absolute;top:-20%;width:22%;height:120%;z-index:2;pointer-events:none}
.wdc-branch.is-left{left:-11%}
.wdc-branch.is-right{right:-11%;transform:scaleX(-1)}
.wdc-branchsvg{display:block;width:100%;height:100%;overflow:visible}
.wdc-chip{position:absolute;top:5%;z-index:3;padding:1px 8px 2px;border-radius:999px;background:#FFF9EC;border:2px solid #2F5D50;color:#2C2A25;font-size:clamp(10px,1.45vh,12px);font-weight:900;line-height:1.25;white-space:nowrap;box-shadow:0 2px 0 #D8CDBB;pointer-events:none}
.wdc-chip.is-left{left:13%}
.wdc-chip.is-right{right:13%}
.wdc-cutline{position:absolute;top:3%;bottom:3%;width:4px;margin-left:-2px;border-radius:3px;z-index:2;pointer-events:none;
 background:repeating-linear-gradient(180deg,#FFFFFF 0 7px,#FFFFFF00 7px 12px);
 filter:drop-shadow(0 0 4px #FFF) drop-shadow(0 0 9px #FFFFFFCC);animation:wdc-cutpulse 1s ease-in-out infinite}
.wdc-cutline.is-left{left:24%}
.wdc-cutline.is-right{left:76%}
.wdc-cutline::before{content:"";position:absolute;left:50%;top:-8px;margin-left:-6px;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #FFFFFF;filter:drop-shadow(0 1px 2px #7C4F2699)}
.wdc-stand{flex:0 0 auto;width:min(94%,360px);aspect-ratio:320/36;margin-top:-1px}
.wdc-standsvg{display:block;width:100%;height:100%;overflow:visible}
.wdc-mallet{position:absolute;bottom:22%;width:clamp(64px,16vw,80px);z-index:7;opacity:0;pointer-events:none}
.wdc-mallet.is-left{left:4%;--dir:1}
.wdc-mallet.is-right{right:4%;--dir:-1}
.wdc-mallet-art{transform-origin:28% 88%}
.wdc-mallet.is-swing{opacity:1}
.wdc-mallet.is-swing .wdc-mallet-art{animation:wdc-swing var(--swing,180ms) ease-out both}
.wdc-malletsvg{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 3px 2px #2C2A2540)}
.wdc-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.wdc-float{position:absolute;display:flex;flex-direction:column;align-items:center;gap:1px;white-space:nowrap;pointer-events:none;z-index:2;animation:wdc-float .8s ease-out both}
.wdc-float-main{font-size:clamp(21px,3.4vh,30px);font-weight:900;color:#B5601F;text-shadow:0 2px 0 #FFF,0 0 6px #FFF}
.wdc-float-sub{font-size:clamp(11px,1.7vh,14px);font-weight:900;color:#FFF;padding:1px 9px 2px;border-radius:999px;background:linear-gradient(#F4A261,#E4854A)}
.wdc-float.is-bad .wdc-float-main{color:#B23A2A;background:#FFFDF7EB;padding:1px 10px;border-radius:999px;border:1.5px solid #D46A57;box-shadow:0 2px 6px #2C2A2522}
.wdc-float.is-bad .wdc-float-sub{background:linear-gradient(#E9998A,#D46A57)}
.wdc-float.is-big .wdc-float-main{font-size:clamp(24px,4vh,34px);color:#2F5D50}
.wdc-float.is-big .wdc-float-sub{background:linear-gradient(#7FB69B,#2F5D50)}
.wdc-bit{position:absolute;width:var(--sz);height:calc(var(--sz)*.7);margin:calc(var(--sz)*-.35) 0 0 calc(var(--sz)*-.5);border-radius:3px;background:var(--c);animation:wdc-bit .44s cubic-bezier(.2,.7,.4,1) both}
.wdc-piece{position:absolute;width:var(--pw);margin-top:calc(var(--pw)*-.19);margin-left:calc(var(--pw)*-.5);animation:wdc-piece .42s cubic-bezier(.25,.6,.5,1) both;filter:drop-shadow(0 3px 2px #2C2A2544)}
.wdc-piecesvg{display:block;width:100%;height:auto;overflow:visible}
.wdc-ctrl{flex:0 0 auto;display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,2vw,12px)}
.wdc-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:88px;padding:8px 6px;border-radius:20px;font:inherit;font-weight:900;cursor:pointer;color:#3A2715;
 border:2.5px solid #7C4F26;background:linear-gradient(#E9C58B,#D6A263);box-shadow:0 5px 0 #7C4F26,0 8px 14px #2C2A2533;
 transition:transform .08s,box-shadow .08s,opacity .15s}
.wdc-btn:active{transform:translateY(3px);box-shadow:0 2px 0 #7C4F26}
.wdc-btn-arrow{font-size:clamp(24px,3.3vh,30px);line-height:1}
.wdc-btn-txt{font-size:clamp(17px,2.4vh,21px);letter-spacing:.01em;white-space:nowrap}
.wdc-ctrl.is-locked .wdc-btn{opacity:.6}
.wdc-hint{flex:0 0 auto;text-align:center;font-size:clamp(10px,1.35vh,12px);font-weight:700;color:#7A705F}
.wdc-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;border-radius:inherit;background:#FBF4E4D4;animation:wdc-fade .22s ease both}
.wdc-res{width:min(100%,340px);max-height:100%;overflow:auto;padding:16px 15px 16px;text-align:center;border-radius:24px;border:2.5px solid #B5793F;background:linear-gradient(#FFFDF7,#F6EDD8);box-shadow:0 7px 0 #D8CDBB,0 14px 26px #6E65583D;animation:wdc-pop .28s cubic-bezier(.2,1.25,.5,1) both}
.wdc-res-title{font-size:clamp(13px,1.9vh,16px);font-weight:800;color:var(--soft)}
.wdc-res-score{margin-top:2px;font-size:clamp(34px,5.8vh,46px);font-weight:900;color:#B5601F;line-height:1.08;font-variant-numeric:tabular-nums}
.wdc-res-score small{font-size:.42em;margin-left:3px;color:var(--soft)}
.wdc-res-boost{display:inline-block;margin-top:7px;padding:3px 13px 4px;border-radius:999px;background:linear-gradient(#FFE7A8,#FFC65E);border:1.5px solid #D59B36;color:#7A4A0A;font-size:clamp(11px,1.55vh,13px);font-weight:900}
.wdc-res-boost.is-none{background:#F1E7D2;border-color:#DDC9A5;color:var(--soft)}
.wdc-res-sum{margin-top:8px;font-size:clamp(13px,1.95vh,16px);font-weight:800}
.wdc-res-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:8px}
.wdc-res-cell{padding:4px 2px 5px;border-radius:12px;background:#FFF9EC;border:1.5px solid #E8D9BB}
.wdc-res-cell small{display:block;font-size:clamp(9px,1.15vh,10.5px);font-weight:800;color:var(--soft);white-space:nowrap}
.wdc-res-cell b{display:block;margin-top:1px;font-size:clamp(15px,2.1vh,19px);font-weight:900;color:#4A3A24}
.wdc-res-note{margin-top:7px;font-size:clamp(10px,1.4vh,12px);font-weight:700;color:var(--soft)}
.wdc-smoke{animation:wdc-smoke 4.2s ease-in-out infinite alternate}
.wdc-lantern{animation:wdc-sway 3.8s ease-in-out infinite alternate}
.wdc-glow{animation:wdc-glow 2.6s ease-in-out infinite}
@keyframes wdc-snow{0%{transform:translateY(0) translateX(0);opacity:0}10%{opacity:.9}90%{opacity:.75}100%{transform:translateY(100vh) translateX(var(--dx,12px));opacity:0}}
@keyframes wdc-cutpulse{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes wdc-shake{0%,100%{transform:translateX(0) rotate(0)}20%{transform:translateX(-6px) rotate(-1.4deg)}45%{transform:translateX(6px) rotate(1.2deg)}70%{transform:translateX(-4px) rotate(-.8deg)}}
@keyframes wdc-squash{0%{transform:scale(1,1)}45%{transform:scale(1.04,.86)}100%{transform:scale(1,1)}}
@keyframes wdc-slidein{0%{transform:translateY(-26px);opacity:0}100%{transform:translateY(0);opacity:1}}
@keyframes wdc-swing{0%{opacity:0;transform:rotate(calc(var(--dir,1) * -44deg))}25%{opacity:1}55%{transform:rotate(calc(var(--dir,1) * 14deg))}72%{transform:rotate(calc(var(--dir,1) * 5deg))}100%{opacity:0;transform:rotate(calc(var(--dir,1) * -16deg))}}
@keyframes wdc-float{0%{transform:translate(-50%,-30%) scale(.55);opacity:0}22%{transform:translate(-50%,-70%) scale(1.1);opacity:1}62%{transform:translate(-50%,-98%) scale(1);opacity:1}100%{transform:translate(-50%,-165%) scale(.94);opacity:0}}
@keyframes wdc-bit{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--dx),var(--dy)) rotate(var(--rot));opacity:0}}
@keyframes wdc-piece{0%{transform:translate(0,0) rotate(0);opacity:1}55%{transform:translate(calc(var(--dx) * .55),-24px) rotate(calc(var(--rot) * .45));opacity:1}100%{transform:translate(var(--dx),50px) rotate(var(--rot));opacity:0}}
@keyframes wdc-fade{0%{opacity:0}100%{opacity:1}}
@keyframes wdc-pop{0%{opacity:0;transform:translateY(16px) scale(.94)}100%{opacity:1;transform:none}}
@keyframes wdc-sway{0%{transform:rotate(-2.4deg)}100%{transform:rotate(2.4deg)}}
@keyframes wdc-glow{0%,100%{opacity:1}50%{opacity:.62}}
@keyframes wdc-smoke{0%{transform:translate(0,0);opacity:.9}100%{transform:translate(7px,-16px);opacity:.45}}
@media (max-height:620px){.wdc-card{height:min(100%,620px)}.wdc-btn{min-height:64px}.wdc-tower{width:min(60%,240px)}}
@media (prefers-reduced-motion:reduce){
 .wdc-cutline,.wdc-flake,.wdc-lantern,.wdc-glow,.wdc-smoke{animation:none}
 .wdc-log.is-shake,.wdc-log.is-cut .wdc-logsvg,.wdc-tower.wdc-slide,.wdc-over,.wdc-res{animation:none}
 .wdc-btn{transition:none}
 .wdc-float{animation:none;transform:translate(-50%,-110%)}
 .wdc-bit,.wdc-piece,.wdc-mallet{display:none}
}
`;

/* ---------- 속도·부스터 계산 ---------- */
function timingFor(dur) {
  if (dur >= 60000) return { cut: 140, slide: 180 };
  if (dur >= 30000) return { cut: 150, slide: 220 };
  return { cut: 180, slide: 300 };
}
function boosterOf(n, dur) {
  var f = dur / DEFAULT_MS;
  var hi = Math.max(1, Math.round(BOOST_HIGH * f));   // 10초 11 · 30초 33 · 60초 66
  var mid = Math.max(1, Math.round(BOOST_MID * f));   // 10초 6 · 30초 18 · 60초 36
  if (n >= hi) return { tier: 'high', rate: 0.06 };
  if (n >= mid) return { tier: 'mid', rate: 0.03 };
  return { tier: 'none', rate: 0 };
}

/* ---------- start(container, options) ---------- */
function start(container, options) {
  if (typeof document === 'undefined' || !container || container.nodeType !== 1 || typeof container.appendChild !== 'function') {
    if (root.console && root.console.warn) root.console.warn('[wood-chop] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopController();
  }
  options = options || {};
  var dur = (typeof options.durationMs === 'number' && isFinite(options.durationMs) && options.durationMs > 0) ? options.durationMs : DEFAULT_MS;
  var onFinish = typeof options.onFinish === 'function' ? options.onFinish : null;
  var timing = timingFor(dur);
  var reduce = false; try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { reduce = false; }
  var score = 0, finalScore = 0, combo = 0, maxCombo = 0, logs = 0, chopped = 0, errors = 0, stacksCleared = 0;
  var phase = 'intro', running = true, finished = false, stopped = false, destroyed = false, muted = false;
  var startedAt = nowMs(), rafId = 0, pending = new Set(), overlay = null, actx = null;
  var towerLogs = [], activeSide = null;

  function later(fn, ms) { var id = setTimeout(function () { pending.delete(id); if (!destroyed) fn(); }, ms); pending.add(id); return id; }
  function removeLater(node, ms) { later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms); }

  ensureStyle();

  /* ---------- DOM 구성 ---------- */
  var rootEl = makeEl('div', 'wdc');
  rootEl.setAttribute('data-qk-game', GAME_ID); rootEl.setAttribute('role', 'group'); rootEl.setAttribute('aria-label', GAME_NAME + ' 미니게임');
  if (reduce) rootEl.setAttribute('data-reduce', '1');
  var card = makeEl('div', 'wdc-card');

  var scoreV = makeEl('span', 'wdc-score', '0'), comboV = makeEl('span', 'wdc-combo', '0');
  var comboBox = add(makeEl('div', 'wdc-stat wdc-combox'), makeEl('span', 'wdc-lab', '콤보'), comboV);
  var timeV = makeEl('span', 'wdc-time-val', (dur / 1000).toFixed(1)), fill = makeEl('div', 'wdc-bar-fill');
  var timeWrap = add(makeEl('div', 'wdc-time'), add(makeEl('div', 'wdc-time-top'), makeEl('span', 'wdc-lab', '남은 시간'), timeV), add(makeEl('div', 'wdc-bar'), fill));
  var mute = makeEl('button', 'wdc-mute', '🔊');
  mute.type = 'button'; mute.setAttribute('aria-label', '소리 끄기'); mute.setAttribute('aria-pressed', 'false');
  var hud = add(makeEl('div', 'wdc-hud'), add(makeEl('div', 'wdc-stat wdc-scorebox'), makeEl('span', 'wdc-lab', '점수'), scoreV), timeWrap, comboBox, mute);

  var stage = makeEl('div', 'wdc-stage');
  stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', '통나무 탑 5개');
  var snowEl = makeEl('div', 'wdc-snow'); snowEl.setAttribute('aria-hidden', 'true');
  for (var i = 0; i < 9; i++) {
    var fl = makeEl('span', 'wdc-flake' + (reduce ? ' is-still' : ''));
    fl.style.setProperty('--x', (6 + ((i * 11) % 88)) + '%');
    fl.style.setProperty('--y', (8 + ((i * 17) % 70)) + '%');
    fl.style.setProperty('--s', (4 + (i % 4) * 1.3).toFixed(1) + 'px');
    fl.style.setProperty('--t', (7 + (i % 5) * 1.3).toFixed(1) + 's');
    fl.style.setProperty('--d', '-' + ((i * 1.7) % 9).toFixed(1) + 's');
    fl.style.setProperty('--dx', ((i % 2 ? 1 : -1) * (8 + i * 2)) + 'px');
    snowEl.appendChild(fl);
  }
  var play = makeEl('div', 'wdc-play');
  var towerEl = makeEl('div', 'wdc-tower');
  var standEl = makeEl('div', 'wdc-stand'); standEl.setAttribute('aria-hidden', 'true'); standEl.appendChild(standSvg());
  add(play, towerEl, standEl);
  var malletEl = makeEl('div', 'wdc-mallet'); malletEl.setAttribute('aria-hidden', 'true');
  var malletArt = makeEl('div', 'wdc-mallet-art'); malletArt.appendChild(malletSvg()); malletEl.appendChild(malletArt);
  var fxEl = makeEl('div', 'wdc-fx'); fxEl.setAttribute('aria-hidden', 'true');
  add(stage, sceneSvg(), snowEl, play, malletEl, fxEl);

  var btnL = makeEl('button', 'wdc-btn wdc-btn-l'); btnL.type = 'button'; btnL.setAttribute('aria-label', '왼쪽에서 톡 자르기');
  add(btnL, makeEl('span', 'wdc-btn-arrow', '←'), makeEl('span', 'wdc-btn-txt', '왼쪽 톡'));
  var btnR = makeEl('button', 'wdc-btn wdc-btn-r'); btnR.type = 'button'; btnR.setAttribute('aria-label', '오른쪽에서 톡 자르기');
  add(btnR, makeEl('span', 'wdc-btn-txt', '오른쪽 톡'), makeEl('span', 'wdc-btn-arrow', '→'));
  var ctrlEl = add(makeEl('div', 'wdc-ctrl'), btnL, btnR);
  var hint = makeEl('div', 'wdc-hint', '← / → 키로도 톡! · 무대 좌우를 탭해도 돼요');

  add(card, hud, stage, ctrlEl, hint);
  rootEl.appendChild(card);

  /* ---------- 탑·통나무 만들기 ---------- */
  function createLog() {
    var el = makeEl('div', 'wdc-log'); el.setAttribute('aria-hidden', 'true'); el.appendChild(logSvg());
    return { el: el, side: null };
  }
  function buildTower() {
    clear(towerEl); towerLogs = [];
    for (var k = 0; k < STACK; k++) { var lg = createLog(); towerLogs.push(lg); towerEl.appendChild(lg.el); }
  }
  function nextBranchSide() {   // 같은 방향 3연속 금지
    var n = dirHistory.length;
    if (n >= 2 && dirHistory[n - 1] === dirHistory[n - 2]) return dirHistory[n - 1] === 'left' ? 'right' : 'left';
    return Math.random() < 0.5 ? 'left' : 'right';
  }
  var dirHistory = [];
  function decorate(log, side) {
    log.side = side;
    var tapSide = side === 'left' ? 'right' : 'left';
    log.el.classList.add('is-active');
    var br = makeEl('div', 'wdc-branch is-' + side); br.appendChild(branchSvg());
    var chip = makeEl('span', 'wdc-chip is-' + side, '가지');
    var cut = makeEl('div', 'wdc-cutline is-' + tapSide);
    log.el.appendChild(br); log.el.appendChild(chip); log.el.appendChild(cut);
  }
  function updateAria() {
    var n = towerLogs.length;
    if (activeSide && n > 0) stage.setAttribute('aria-label', '통나무 탑 ' + n + '개, 맨 아래 통나무 가지: ' + (activeSide === 'left' ? '왼쪽' : '오른쪽'));
    else stage.setAttribute('aria-label', '통나무 탑 ' + n + '개');
  }
  function presentNext() {
    var log = towerLogs[0];
    if (!log) return;
    activeSide = nextBranchSide(); dirHistory.push(activeSide); if (dirHistory.length > 2) dirHistory.shift();
    logs += 1;
    decorate(log, activeSide);
    updateAria();
    phase = 'playing'; setLocked(false);
  }

  /* ---------- HUD·타이머 ---------- */
  function setHud() { scoreV.textContent = String(score); comboV.textContent = String(combo); comboBox.classList.toggle('is-hot', combo >= 2); }
  function remaining() { var r = dur - (nowMs() - startedAt); return r > 0 ? r : 0; }
  function setTimer(rem) {
    timeV.textContent = (Math.max(0, rem) / 1000).toFixed(1);
    fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, rem / dur)).toFixed(4) + ')';
    timeWrap.classList.toggle('is-low', running && rem <= LOW_MS);
  }
  function setLocked(locked) { ctrlEl.classList.toggle('is-locked', !!locked); }

  /* ---------- 사운드 (Web Audio 합성, 첫 입력 후 AudioContext 생성) ---------- */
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
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g); g.connect(c.destination); osc.start(t0); osc.stop(t0 + o.dur + 0.03);
    } catch (e) { /* 무음 */ }
  }
  function noiseBurst(d, vol) {
    if (muted || !actx) return;
    try {
      var c = actx, t0 = c.currentTime, len = Math.max(1, Math.floor(c.sampleRate * d)), buf = c.createBuffer(1, len, c.sampleRate), ch = buf.getChannelData(0);
      for (var n = 0; n < len; n++) ch[n] = (Math.random() * 2 - 1) * (1 - n / len);
      var src = c.createBufferSource(); src.buffer = buf;
      var g = c.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      src.connect(g); g.connect(c.destination); src.start(t0);
    } catch (e) { /* 무음 */ }
  }
  function sfxCut() { tone({ from: 640, to: 320, dur: 0.07, type: 'triangle', vol: 0.18 }); tone({ from: 180, dur: 0.09, type: 'sine', vol: 0.12 }); }
  function sfxSettle() { tone({ from: 120, dur: 0.1, type: 'sine', vol: 0.13 }); }
  function sfxWrong() { noiseBurst(0.09, 0.08); tone({ from: 220, dur: 0.15, type: 'triangle', vol: 0.15 }); }
  function sfxStack() { tone({ from: 523.25, dur: 0.16, type: 'triangle', vol: 0.11 }); tone({ from: 659.25, dur: 0.16, type: 'triangle', vol: 0.11, delay: 0.08 }); tone({ from: 783.99, dur: 0.2, type: 'triangle', vol: 0.11, delay: 0.16 }); }
  function sfxFinish() { tone({ from: 523.25, dur: 0.14, type: 'sine', vol: 0.08 }); tone({ from: 783.99, dur: 0.28, type: 'sine', vol: 0.07, delay: 0.12 }); }

  /* ---------- 연출(파티클·튕김·망치·떠오르는 글자) ---------- */
  function fxPoint(el) { var a = fxEl.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height }; }
  function floatAt(pt, main, sub, isBad, big) {
    var prev = fxEl.querySelectorAll('.wdc-float');
    for (var pi = 0; pi < prev.length; pi++) if (prev[pi].parentNode) prev[pi].parentNode.removeChild(prev[pi]);
    var w = makeEl('div', 'wdc-float' + (isBad ? ' is-bad' : '') + (big ? ' is-big' : ''));
    w.style.left = pt.x.toFixed(1) + 'px'; w.style.top = (pt.y - 10).toFixed(1) + 'px';
    w.appendChild(makeEl('span', 'wdc-float-main', main));
    if (sub) w.appendChild(makeEl('span', 'wdc-float-sub', sub));
    fxEl.appendChild(w); removeLater(w, big ? 1000 : 820);
  }
  function spawnBits(pt, n) {
    if (reduce) return;
    var count = 6 + Math.min(n, 5);
    for (var i = 0; i < count; i++) {
      var b = makeEl('span', 'wdc-bit');
      var ang = Math.random() * Math.PI * 2, d = 26 + Math.random() * 42;
      b.style.left = pt.x.toFixed(1) + 'px'; b.style.top = pt.y.toFixed(1) + 'px';
      b.style.setProperty('--dx', Math.round(Math.cos(ang) * d) + 'px');
      b.style.setProperty('--dy', Math.round(Math.sin(ang) * d - 20) + 'px');
      b.style.setProperty('--rot', Math.round(Math.random() * 320 - 160) + 'deg');
      b.style.setProperty('--sz', (5 + Math.random() * 6).toFixed(1) + 'px');
      b.style.setProperty('--c', BIT_COLORS[randInt(BIT_COLORS.length)]);
      fxEl.appendChild(b); removeLater(b, 500);
    }
  }
  function spawnPiece(logEl, side, pt) {
    if (reduce) return;
    var r = logEl.getBoundingClientRect();
    var pw = Math.max(46, Math.round(r.width * 0.34));
    var p = makeEl('div', 'wdc-piece');
    p.style.left = (pt.x + (side === 'left' ? -pw * 0.18 : pw * 0.18)).toFixed(1) + 'px';
    p.style.top = (pt.y - r.height * 0.08).toFixed(1) + 'px';
    p.style.setProperty('--pw', pw + 'px');
    p.style.setProperty('--dx', Math.round((side === 'left' ? -1 : 1) * Math.max(90, r.width * 0.55)) + 'px');
    p.style.setProperty('--rot', ((side === 'left' ? -1 : 1) * 220) + 'deg');
    p.appendChild(pieceSvg());
    fxEl.appendChild(p); removeLater(p, 460);
  }
  function showMallet(side, ms) {
    if (reduce) return;
    malletEl.classList.remove('is-left', 'is-right', 'is-swing');
    malletEl.classList.add(side === 'left' ? 'is-left' : 'is-right');
    malletEl.style.setProperty('--swing', Math.max(120, ms) + 'ms');
    void malletEl.offsetWidth;
    malletEl.classList.add('is-swing');
    later(function () { malletEl.classList.remove('is-swing'); }, Math.max(200, ms + 40));
  }
  function settleTower(pitch) {
    if (reduce || !(pitch > 0)) return;
    towerEl.style.transition = 'none';
    towerEl.style.transform = 'translateY(' + (-pitch) + 'px)';
    void towerEl.offsetHeight;
    towerEl.style.transition = 'transform ' + Math.max(60, Math.round(timing.cut * 0.55)) + 'ms cubic-bezier(.25,1.25,.45,1)';
    towerEl.style.transform = 'translateY(0)';
  }

  /* ---------- 판정 ---------- */
  function doChop(side) {   // side = 탭한 쪽(= 가지 반대쪽 = 정답)
    var active = towerLogs[0];
    if (!active) return;
    combo += 1; if (combo > maxCombo) maxCombo = combo;
    var gain = BASE_POINTS + Math.min(combo - 1, COMBO_CAP - 1) * COMBO_STEP;
    score += gain; chopped += 1;
    phase = 'cut'; setLocked(true); setHud();
    sfxCut();
    var pt = fxPoint(active.el);
    var pitch = active.el.getBoundingClientRect().height + (parseFloat((root.getComputedStyle ? root.getComputedStyle(towerEl).rowGap : 0)) || 0);
    spawnPiece(active.el, side, pt);
    spawnBits(pt, combo);
    showMallet(side, timing.cut);
    floatAt(pt, '✓ 톡!', '+' + gain + (combo >= 2 ? ' · ' + combo + '콤보!' : ''), false, false);
    active.el.classList.add('is-cut');
    later(function () {   // 조각이 튕겨 나가고 탑이 한 칸 내려앉음
      if (!running || destroyed) return;
      if (active.el.parentNode) active.el.parentNode.removeChild(active.el);
      towerLogs.shift();
      settleTower(pitch);
      sfxSettle();
    }, Math.round(timing.cut * 0.45));
    later(function () {   // 절단 완료 → 다음 통나무 또는 스택 클리어
      if (!running || destroyed || phase !== 'cut') return;
      if (towerLogs.length === 0) {
        stacksCleared += 1; score += STACK_BONUS; setHud();
        var spt = { x: fxEl.clientWidth / 2, y: Math.max(48, fxEl.clientHeight * 0.46) };
        floatAt(spt, '스택 완성! +' + STACK_BONUS, stacksCleared + '번째 탑!', false, true);
        sfxStack();
        phase = 'slide';
        startSlideIn();
      } else {
        presentNext();
      }
    }, timing.cut);
  }
  function startSlideIn() {   // 새 통나무 탑 슬라이드 인
    towerEl.classList.remove('wdc-slide');
    towerEl.style.transition = 'none'; towerEl.style.transform = '';
    activeSide = null;
    buildTower();
    updateAria();
    if (!reduce) {
      towerEl.style.setProperty('--slide', timing.slide + 'ms');
      void towerEl.offsetHeight;
      towerEl.classList.add('wdc-slide');
    }
    later(function () {
      if (!running || destroyed || phase !== 'slide') return;
      towerEl.classList.remove('wdc-slide');
      presentNext();
    }, timing.slide);
  }
  function doWrong(side) {   // side = 가지 쪽 오답
    errors += 1; combo = 0; phase = 'wrong'; setLocked(true); setHud();
    var active = towerLogs[0];
    if (active) {
      active.el.classList.remove('is-shake'); void active.el.offsetWidth; active.el.classList.add('is-shake');
    }
    showMallet(side, SHAKE_MS);
    if (active) floatAt(fxPoint(active.el), '✕ 앗, 가지!', '반대쪽을 톡!', true, false);
    sfxWrong();
    later(function () { if (active) active.el.classList.remove('is-shake'); }, SHAKE_MS);
    later(function () { if (running && !destroyed && phase === 'wrong') { phase = 'playing'; setLocked(false); } }, LOCK_MS);
  }
  function choose(side) {
    if (!running || destroyed || finished || stopped) return;
    if (remaining() <= 0) { finish(); return; }   // 종료 시각과 입력 동시 → 종료 우선
    if (phase !== 'playing') return;
    initAudio();
    if (side !== activeSide) doChop(side); else doWrong(side);
  }

  /* ---------- 종료·결과 ---------- */
  function cell(label, val) { var c = makeEl('div', 'wdc-res-cell'); c.appendChild(makeEl('small', null, label)); c.appendChild(makeEl('b', null, val)); return c; }
  function showResult(st) {
    if (overlay) return;
    overlay = makeEl('div', 'wdc-over');
    var box = makeEl('div', 'wdc-res'); box.setAttribute('role', 'status');
    box.appendChild(makeEl('div', 'wdc-res-title', GAME_EMOJI + ' 통나무 톡톡! 결과'));
    var big = makeEl('div', 'wdc-res-score', String(st.score)); big.appendChild(makeEl('small', null, '점')); box.appendChild(big);
    var pct = Math.round(st.boosterRate * 100);
    var midNeed = Math.max(1, Math.round(BOOST_MID * dur / DEFAULT_MS));
    var btxt = pct > 0 ? ('🚀 부스터 +' + pct + '% · ' + st.chopped + '통나무 자름!') : ('부스터 +0% · ' + midNeed + '통나무부터 +3%');
    box.appendChild(makeEl('div', 'wdc-res-boost' + (st.boosterTier === 'none' ? ' is-none' : ''), btxt));
    box.appendChild(makeEl('div', 'wdc-res-sum', st.chopped + '통나무 자름 · ' + st.stacksCleared + '스택 완성 · 최고 ' + st.maxCombo + '콤보'));
    var grid = makeEl('div', 'wdc-res-grid');
    grid.appendChild(cell('자른 통나무', st.chopped + '개'));
    grid.appendChild(cell('완성 스택', st.stacksCleared + '개'));
    grid.appendChild(cell('최고 콤보', st.maxCombo + '콤보'));
    grid.appendChild(cell('실수', st.errors + '번'));
    box.appendChild(grid);
    box.appendChild(makeEl('div', 'wdc-res-note', '제한시간 ' + Math.round(dur / 1000) + '초 · 가지 반대쪽을 톡!'));
    overlay.appendChild(box); card.appendChild(overlay);
  }
  function computeStats() {
    var b = boosterOf(chopped, dur);
    finalScore = score > 0 ? Math.round(score * (1 + b.rate)) : 0;
    return { score: finalScore, baseScore: score, boosterRate: b.rate, boosterTier: b.tier, logs: logs, chopped: chopped, errors: errors, stacksCleared: stacksCleared, maxCombo: maxCombo, durationMs: dur };
  }
  function teardown() {
    running = false;
    if (rafId) { root.cancelAnimationFrame(rafId); rafId = 0; }
    pending.forEach(function (id) { clearTimeout(id); });
    pending.clear();
    document.removeEventListener('keydown', onKeyDown, false);
    stage.removeEventListener('pointerdown', onStageDown, false);
  }
  function finish() {
    if (finished || stopped || destroyed) return;
    finished = true; phase = 'finished'; teardown();
    setLocked(true); setTimer(0);
    clear(fxEl); malletEl.classList.remove('is-swing', 'is-left', 'is-right');
    towerEl.classList.remove('wdc-slide');
    var st = computeStats();
    showResult(st); scoreV.textContent = String(st.score); sfxFinish();
    if (onFinish) {
      try { onFinish(st.score, st); }
      catch (err) { if (root.console && root.console.error) root.console.error('[wood-chop] onFinish error:', err); }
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
    try {   // 마지막 인스턴스가 사라졌을 때만 주입한 스타일 태그 제거(다중 인스턴스 보호)
      if (!document.querySelector('[data-qk-game="' + GAME_ID + '"]')) {
        var stEl = document.querySelector('style[' + STYLE_ATTR + '="' + STYLE_VALUE + '"]');
        if (stEl && stEl.parentNode) stEl.parentNode.removeChild(stEl);
      }
    } catch (e) {}
  }

  /* ---------- 입력 ---------- */
  function onKeyDown(e) {
    if (!running || finished || stopped || destroyed) return;
    if (e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTyping(e.target) || isTyping(document.activeElement)) return;
    var side = null, key = e.key;
    if (key === 'ArrowLeft') side = 'left';
    else if (key === 'ArrowRight') side = 'right';
    else { var k = String(key).toLowerCase(); if (k === 'a') side = 'left'; else if (k === 'd') side = 'right'; }
    if (!side) return;
    e.preventDefault();
    choose(side);
  }
  function onStageDown(e) {
    if (!running || destroyed || finished || stopped) return;
    if (e.button != null && e.button > 0) return;
    var r = stage.getBoundingClientRect();
    if (!r.width) return;
    if (e.preventDefault) e.preventDefault();
    choose((e.clientX - r.left) < r.width / 2 ? 'left' : 'right');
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
  btnL.addEventListener('click', function (e) { if (e) e.preventDefault(); choose('left'); });
  btnR.addEventListener('click', function (e) { if (e) e.preventDefault(); choose('right'); });

  function getState() {
    var b = boosterOf(chopped, dur);
    return { id: GAME_ID, running: running, finished: finished, stopped: stopped, destroyed: destroyed, phase: phase,
      score: finished ? finalScore : score, combo: combo, maxCombo: maxCombo, logs: logs, chopped: chopped, errors: errors, stacksCleared: stacksCleared,
      durationMs: dur, timeLeftMs: (running && !finished && !stopped && !destroyed) ? Math.max(0, Math.round(remaining())) : 0,
      muted: muted, locked: phase !== 'playing', branchSide: activeSide,
      answerSide: activeSide === 'left' ? 'right' : (activeSide === 'right' ? 'left' : null),
      stackLeft: towerLogs.length, boosterTier: b.tier, boosterRate: b.rate };
  }

  container.appendChild(rootEl);
  buildTower();
  document.addEventListener('keydown', onKeyDown, false);
  stage.addEventListener('pointerdown', onStageDown, false);
  /* 첫 통나무 활성(0.0초 표시, 0.2초부터 입력 가능) */
  (function initFirstLog() {
    var log = towerLogs[0];
    activeSide = nextBranchSide(); dirHistory.push(activeSide);
    logs += 1;
    decorate(log, activeSide);
    updateAria();
    phase = 'intro';
  })();
  startedAt = nowMs();
  setHud(); setTimer(dur); setLocked(true);
  rafId = root.requestAnimationFrame(tick);
  later(function () { if (running && !destroyed && phase === 'intro') { phase = 'playing'; setLocked(false); } }, INTRO_MS);
  later(finish, dur);

  return { stop: stop, destroy: destroy, getState: getState };
}

/* ---------- 전역 등록 ---------- */
var WoodChopGame = { id: GAME_ID, name: GAME_NAME, emoji: GAME_EMOJI, start: start };
if (root) root.WoodChopGame = WoodChopGame;
if (typeof module !== 'undefined' && module.exports) module.exports = WoodChopGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
