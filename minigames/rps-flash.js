'use strict';
/*!
 * ⚡ 신호등 가위바위보! (rps-flash) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.RpsFlashGame = { id:'rps-flash', name:'⚡ 신호등 가위바위보!', emoji:'⚡', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효(누락·0 이하·NaN·Infinity·비숫자) → 10000
 *   (30000/60000ms 지원) · onFinish 자연 종료 시 정확히 1회 · stop()/destroy() 는 onFinish 0회
 *   · destroy() 는 루트 DOM 제거 · stop() 은 정지만 · (score, { score, baseScore, boosterRate, boosterTier,
 *   questions, correct, misses, maxCombo, durationMs })
 * · 테마: 경쾌한 만화 팝아트/네온 신호등 스튜디오 — 어두운 네온 스튜디오 배경, 크림 카드+볼드 아웃라인(#101014),
 *   신호등 배지(초록 "이겨라!" / 빨강 "져라!" / 노랑 "비겨라!" — 색+문구+신호등 3구 아이콘+활성 등 모양 표식),
 *   상대 손 대형 SVG + 하단 3개 대형 버튼 — v3.6.0: 스티커풍 실제 사람 손 3종(가위=V 두 손가락·노랑 / 바위=닫힌 주먹·파랑 / 보=다섯 손가락 활짝·초록)
 * · 규칙: 0.0초 첫 문제 즉시 등장·선택 가능 · 이겨라=상대를 이기는 손 / 져라=상대에게 지는 손 / 비겨라=상대와 같은 손
 *   · 정답=+100+(콤보-1)×20(콤보 11부터 +200 상한) + "정답!" 플래시 → 다음 문제로 전환(10초 160ms·30초 120ms·60초 100ms)
 *   · 지시(3종)와 상대 손(3종)은 독립 랜덤, 직전 문제와 같은 조합 금지(9종 균등)
 *   · 오답=흔들림 300ms(30·60초 250ms) + 실수+1 + 콤보 0 + 잠금 후 같은 문제 재시도
 *   · 종료: 남은 시간 0 → 즉시 입력 잠금 + 종료 오버레이("N점 · M문제 정답 · 최고 K콤보") → onFinish 1회
 * · 조작: 버튼 탭/클릭 + PC 키보드 1=가위, 2=바위, 3=보, Tab/Enter(네이티브 버튼)
 *   · 플래시·잠금 중 입력 무시, e.repeat·입력 요소 포커스 중 키 무시
 * · 부스터(10초 기준): 맞힌 문제 8개↑ +6% / 5~7개 +3% / 4개↓ +0% · 30·60초는 기준값 ×3·×6(반올림, 최소 1)
 *   · 최종 score = round(baseScore×(1+boosterRate)), baseScore 0이면 0
 * · 사운드: 정답=2음 벨(C5 523.25→G5 783.99Hz 140ms), 오답=부저(triangle 140Hz 180ms),
 *   배지 전환=삐(sine 880Hz 40ms), 종료 3음 차임 · OscillatorNode 합성(오디오 파일 0) · 🔊/🔇 토글(aria-pressed)
 *   · 첫 사용자 입력 후 AudioContext 생성
 * · 접근성: 문구 텍스트+신호등 아이콘(활성 등 모양 표식)+보조 문구 병기, 버튼 손 SVG+한글 라벨+키 힌트,
 *   prefers-reduced-motion:reduce 시 플래시·흔들림·팝·속도선/별 터짐 제거(판정·점수 로직 동일)
 * · 엣지: 정답 직후 종료 시각 도래 → 다음 문제 미생성 후 종료 · 플래시·잠금 중 종료 → 타이머 정리 후 종료
 *   · stop()/destroy() 반복 안전 · 스타일 태그 1개만 주입
 */
(function(root){
'use strict';
var GID='rps-flash',GNAME='⚡ 신호등 가위바위보!',GEMO='⚡';
var SATTR='data-qk-style',SVALUE='rps-flash',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,INK='#101014',CREAM='#FFFDF5',SKIN='#FFD7B5';
var HNAMES=['가위','바위','보'];
var INSTRS=[
 {id:'win',ko:'이겨라!',sub:'상대를 이기는 손'},
 {id:'lose',ko:'져라!',sub:'상대에게 지는 손'},
 {id:'tie',ko:'비겨라!',sub:'상대와 같은 손'}
];

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function randInt(n){return Math.floor(Math.random()*n);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}

function transMsFor(d){return d>=60000?100:d>=30000?120:160;}
function flashMsFor(t){return Math.round(t*0.75);}
function lockMsFor(d){return d>=30000?250:300;}
function boostTh(d){return{hi:Math.max(1,Math.round(8*d/10000)),mid:Math.max(1,Math.round(5*d/10000))};}
function boosterFor(c,d){var t=boostTh(d);return c>=t.hi?0.06:c>=t.mid?0.03:0;}
function tierFor(r){return r===0.06?'high':r===0.03?'mid':'none';}

/* ── v3.6.0: 스티커풍 실제 사람 손 3종 (0=가위 V 두 손가락 · 1=바위 닫힌 주먹 · 2=보 다섯 손가락 활짝) ──
   굵은 잉크 외곽선 + 흰 스티커 테두리 + 옅은 음영 + 색깔 원형 배경(노랑=가위 · 파랑=바위 · 초록=보) */
var HAND_SKIN = '#FFD7B5', HAND_SHADE = '#F0B48F', HAND_THUMB = '#FFC9A3', HAND_INK = '#101014';
var HAND_BG = [
  { main: '#FBBF24', hi: '#FEF08A', cuff: '#FFFBEB' }, // 0 가위 — 노랑/호박
  { main: '#3B82F6', hi: '#BFDBFE', cuff: '#EFF6FF' }, // 1 바위 — 파랑
  { main: '#22C55E', hi: '#BBF7D0', cuff: '#F0FDF4' }  // 2 보 — 초록
];
function handShapes(idx) {
  var S = [];
  function add(tag, attrs, fill, deco) {
    var a = {};
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) a[k] = attrs[k];
    S.push({ tag: tag, attrs: a, fill: fill || HAND_SKIN, deco: !!deco });
  }
  function finger(x, y, w, h, rot) {
    var a = { x: x, y: y, width: w, height: h, rx: Math.min(w / 2, h * 0.42) };
    if (rot) a.transform = 'rotate(' + rot + ' ' + (x + w / 2) + ' 78)';
    add('rect', a, HAND_SKIN);
  }
  if (idx === 1) { // 바위 — 닫힌 주먹
    add('rect', { x: 39, y: 86, width: 42, height: 18, rx: 9 }, HAND_BG[1].cuff);
    add('rect', { x: 31, y: 34, width: 16, height: 34, rx: 8 }, HAND_SKIN);
    add('rect', { x: 47, y: 29, width: 17, height: 39, rx: 8.5 }, HAND_SKIN);
    add('rect', { x: 65, y: 30, width: 17, height: 38, rx: 8.5 }, HAND_SKIN);
    add('rect', { x: 82, y: 36, width: 15, height: 32, rx: 7.5 }, HAND_SKIN);
    add('rect', { x: 26, y: 44, width: 68, height: 48, rx: 22 }, HAND_SKIN);
    add('ellipse', { cx: 60, cy: 82, rx: 24, ry: 7 }, HAND_SHADE, true);
    add('rect', { x: 22, y: 60, width: 46, height: 19, rx: 9.5, transform: 'rotate(-11 45 69)' }, HAND_THUMB);
    add('path', { d: 'M48 44 V54 M65 43 V54 M82 46 V54', stroke: HAND_INK }, null, true);
  } else if (idx === 0) { // 가위 — V 두 손가락
    add('rect', { x: 40, y: 88, width: 40, height: 17, rx: 8.5 }, HAND_BG[0].cuff);
    finger(36, 22, 16, 50, -18);
    finger(68, 22, 16, 50, 18);
    add('ellipse', { cx: 60, cy: 72, rx: 27, ry: 23 }, HAND_SKIN);
    add('ellipse', { cx: 60, cy: 83, rx: 20, ry: 7 }, HAND_SHADE, true);
    add('path', { d: 'M64 68 Q72 76 67 86', stroke: HAND_INK }, null, true);
    add('rect', { x: 18, y: 58, width: 40, height: 17, rx: 8.5, transform: 'rotate(-28 42 66)' }, HAND_THUMB);
  } else { // 보 — 다섯 손가락 활짝
    add('rect', { x: 42, y: 90, width: 36, height: 15, rx: 7.5 }, HAND_BG[2].cuff);
    add('rect', { x: 6, y: 54, width: 38, height: 15, rx: 7.5, transform: 'rotate(-40 36 70)' }, HAND_THUMB);
    finger(22, 38, 12, 42, -34);
    finger(38, 26, 13, 54, -17);
    finger(54, 16, 13, 64, 0);
    finger(70, 26, 13, 54, 16);
    add('ellipse', { cx: 60, cy: 74, rx: 29, ry: 23 }, HAND_SKIN);
    add('ellipse', { cx: 60, cy: 86, rx: 22, ry: 7 }, HAND_SHADE, true);
    add('path', { d: 'M46 70 Q60 80 74 70', stroke: HAND_INK }, null, true);
  }
  return S;
}
function copyAttrs(src, extra) {
  var a = {};
  for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) a[k] = src[k];
  if (extra) for (var k2 in extra) if (Object.prototype.hasOwnProperty.call(extra, k2)) a[k2] = extra[k2];
  return a;
}
function buildHand(idx, cls) {
  var svg = sv('svg', { viewBox: '0 0 120 120', 'class': cls || 'rf-hand' });
  var bg = HAND_BG[idx] || HAND_BG[1];
  svg.appendChild(sv('circle', { cx: 60, cy: 60, r: 57, fill: '#FFFFFF', stroke: HAND_INK, 'stroke-width': 4 }));
  svg.appendChild(sv('circle', { cx: 60, cy: 60, r: 50.5, fill: bg.main }));
  svg.appendChild(sv('ellipse', { cx: 45, cy: 33, rx: 26, ry: 13, fill: bg.hi, opacity: '0.5', transform: 'rotate(-24 45 33)' }));
  var shapes = handShapes(idx);
  /* 1) 흰 스티커 테두리 — 모든 손 조각을 흰색으로 한 번 더 그려 실루엣 테두리 만들기 */
  shapes.forEach(function (sh) {
    if (sh.deco) return;
    svg.appendChild(sv(sh.tag, copyAttrs(sh.attrs, { fill: '#FFFFFF', stroke: '#FFFFFF', 'stroke-width': 13 })));
  });
  /* 2) 실제 손 — 굵은 잉크 외곽선 · 피부색 채움 · 옅은 음영 · 손금 */
  shapes.forEach(function (sh) {
    if (sh.deco) {
      var a = copyAttrs(sh.attrs, { fill: 'none', stroke: HAND_INK, 'stroke-width': 3.4, 'stroke-linecap': 'round', opacity: sh.tag === 'ellipse' ? 0.55 : 0.45 });
      if (sh.tag === 'ellipse') a.stroke = 'none';
      svg.appendChild(sv(sh.tag, a));
      return;
    }
    svg.appendChild(sv(sh.tag, copyAttrs(sh.attrs, { fill: sh.fill, stroke: HAND_INK, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })));
  });
  return svg;
}

/* ── 신호등 3구 아이콘 (위=빨강 져라 ▼, 가운데=노랑 비겨라 ●, 아래=초록 이겨라 ▲) ── */
function buildTL(instrIdx){
var svg=sv('svg',{viewBox:'0 0 40 64','class':'rf-tl'});
svg.appendChild(sv('rect',{x:5,y:3,width:30,height:58,rx:11,fill:'#26263B',stroke:INK,'stroke-width':4}));
var ys=[15,32,49],neon=['#FF3B5C','#FFD23F','#39FF88'],dim=['#4A2833','#4A4226','#24473A'];
var activeByInstr=[2,0,1];
for(var i=0;i<3;i++){
var isA=(activeByInstr[instrIdx]===i);
if(isA)svg.appendChild(sv('circle',{cx:20,cy:ys[i],r:11,fill:neon[i],opacity:'0.4'}));
svg.appendChild(sv('circle',{cx:20,cy:ys[i],r:7.5,fill:isA?neon[i]:dim[i],stroke:INK,'stroke-width':2.5}));
if(isA){
if(i===0)svg.appendChild(sv('path',{d:'M15.5 '+(ys[i]-4)+' H24.5 L20 '+(ys[i]+3.6)+' Z',fill:INK}));
else if(i===1)svg.appendChild(sv('circle',{cx:20,cy:ys[i],r:3,fill:INK}));
else svg.appendChild(sv('path',{d:'M20 '+(ys[i]-4)+' L24.5 '+(ys[i]+3.6)+' H15.5 Z',fill:INK}));
}
}
return svg;
}

/* ── 배경: 네온 스튜디오 — 네온 링·할프톤 도트·속도선·별 ── */
function starPath(x,y,r){
var q=(r*0.32).toFixed(1);
return 'M'+x+' '+(y-r)+' Q'+(x+ +q)+' '+(y- +q)+' '+(x+r)+' '+y+' Q'+(x+ +q)+' '+(y+ +q)+' '+x+' '+(y+r)+' Q'+(x- +q)+' '+(y+ +q)+' '+(x-r)+' '+y+' Q'+(x- +q)+' '+(y- +q)+' '+x+' '+(y-r)+' Z';
}
function buildBg(){
var svg=sv('svg',{'class':'rf-bgsvg',viewBox:'0 0 400 400',preserveAspectRatio:'xMidYMid slice'});
svg.appendChild(sv('circle',{cx:24,cy:26,r:118,fill:'none',stroke:'#39FF88',opacity:'0.14','stroke-width':10}));
svg.appendChild(sv('circle',{cx:386,cy:382,r:138,fill:'none',stroke:'#FF3B5C',opacity:'0.13','stroke-width':10}));
svg.appendChild(sv('circle',{cx:386,cy:24,r:78,fill:'none',stroke:'#FFD23F',opacity:'0.12','stroke-width':8}));
var i,j;
for(i=0;i<7;i++)for(j=0;j<6;j++){
svg.appendChild(sv('circle',{cx:292+i*14,cy:66+j*14,r:2.6,fill:'#FFD23F',opacity:'0.24'}));
svg.appendChild(sv('circle',{cx:26+i*14,cy:284+j*14,r:2.6,fill:'#39FF88',opacity:'0.2'}));
}
var lines=[[14,122,52,98],[8,142,58,110],[80,22,122,54],[340,296,384,340],[330,328,380,366],[274,388,320,352],[18,220,42,214],[358,150,386,142]];
for(i=0;i<lines.length;i++)svg.appendChild(sv('line',{x1:lines[i][0],y1:lines[i][1],x2:lines[i][2],y2:lines[i][3],stroke:'#FFD23F','stroke-width':4,'stroke-linecap':'round',opacity:'0.55'}));
svg.appendChild(sv('path',{d:starPath(360,58,14),fill:'#FFD23F',opacity:'0.9'}));
svg.appendChild(sv('path',{d:starPath(44,340,12),fill:'#39FF88',opacity:'0.75'}));
svg.appendChild(sv('path',{d:starPath(214,26,7),fill:'#FF3B5C',opacity:'0.85'}));
svg.appendChild(sv('path',{d:starPath(126,372,6),fill:'#FFD23F',opacity:'0.7'}));
return svg;
}

/* ── 정답 별 터짐(버스트) ── */
function buildBurst(){
var svg=sv('svg',{'class':'rf-burst',viewBox:'0 0 100 100'});
var pts=[],i,n=12;
for(i=0;i<n*2;i++){
var ang=Math.PI*i/n-Math.PI/2,rad=(i%2===0)?46:30;
pts.push((50+Math.cos(ang)*rad).toFixed(1)+','+(50+Math.sin(ang)*rad).toFixed(1));
}
svg.appendChild(sv('polygon',{points:pts.join(' '),fill:'#FFD23F',stroke:INK,'stroke-width':3,'stroke-linejoin':'round'}));
return svg;
}

var CSS_TEXT=`.rf-root,.rf-root *,.rf-root *::before,.rf-root *::after{box-sizing:border-box}
.rf-root{--rff:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(8px,1.4vw,14px);color:#101014;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:var(--rff);background:linear-gradient(180deg,#1A1A2E 0%,#16213E 100%)}
.rf-bgsvg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.rf-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(8px,1.3vh,12px);padding:clamp(12px,1.8vh,16px) clamp(10px,2.4vw,16px);border-radius:26px;border:4px solid #101014;background:#FFFDF5;box-shadow:7px 7px 0 #00000099,0 0 28px #FFD23F30}
.rf-hud{display:flex;flex-direction:column;gap:clamp(4px,.8vh,7px)}
.rf-hudrow{display:flex;align-items:center;gap:clamp(6px,1.6vw,10px)}
.rf-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.rf-lab{font-size:clamp(10px,1.5vh,12px);font-weight:900;color:#5A5A70}
.rf-scorev{font-size:clamp(22px,3.4vh,30px);font-weight:900;color:#101014;font-variant-numeric:tabular-nums}
.rf-combo{flex:0 0 auto;display:flex;align-items:baseline;gap:4px;padding:3px 10px 4px;border-radius:999px;background:#FFD23F;border:2.5px solid #101014;box-shadow:0 2px 0 #101014}
.rf-combo .rf-lab{color:#101014}
.rf-combov{font-size:clamp(15px,2.2vh,19px);font-weight:900;color:#101014;font-variant-numeric:tabular-nums}
.rf-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2.5px solid #101014;background:#FFFDF5;box-shadow:0 3px 0 #101014;font:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.rf-mute:focus-visible{outline:3px solid #FFD23F;outline-offset:2px}
.rf-time{position:relative;height:12px;border-radius:999px;background:#101014;overflow:hidden}
.rf-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#39FF88,#FFD23F)}
.rf-arena{position:relative;display:flex;flex-direction:column;align-items:center;gap:clamp(8px,1.3vh,12px)}
.rf-badge{position:relative;display:flex;align-items:center;gap:clamp(7px,1.8vw,11px);width:100%;height:clamp(72px,8.6vh,84px);padding:0 clamp(9px,2.2vw,14px);border-radius:18px;border:4px solid #101014;background:#19A85A;box-shadow:4px 4px 0 #101014,0 0 18px #39FF8877;transition:background-color .12s ease,box-shadow .12s ease}
.rf-badge[data-instr="lose"]{background:#D9203F;box-shadow:4px 4px 0 #101014,0 0 18px #FF3B5C88}
.rf-badge[data-instr="tie"]{background:#D9A400;box-shadow:4px 4px 0 #101014,0 0 18px #FFD23F88}
.rf-tlwrap{flex:0 0 auto;display:flex;align-items:center}
.rf-tl{width:clamp(34px,5.4vh,40px);height:auto;display:block}
.rf-btext{flex:0 0 auto;font-size:clamp(28px,4.4vh,32px);font-weight:900;color:#101014;letter-spacing:-.02em;text-shadow:2px 2px 0 #FFFDF5;white-space:nowrap;line-height:1}
.rf-bsub{flex:0 1 auto;min-width:0;margin-left:auto;padding:4px 9px 5px;border-radius:999px;background:#FFFDF5;border:2px solid #101014;font-size:clamp(10.5px,1.65vh,13px);font-weight:900;color:#101014;white-space:nowrap}
.rf-oppcard{position:relative;width:min(62%,208px);aspect-ratio:4/3;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px 8px 6px;border-radius:20px;border:4px solid #101014;background:linear-gradient(180deg,#FFFDF5 0%,#FFEFB8 100%);box-shadow:5px 5px 0 #101014}
.rf-opptag{position:absolute;top:6px;left:8px;padding:2px 8px 3px;border-radius:999px;background:#101014;color:#FFD23F;font-size:clamp(10px,1.5vh,12px);font-weight:900;line-height:1.1}
.rf-oppwrap{flex:1 1 auto;min-height:0;width:100%;display:flex;align-items:center;justify-content:center;padding-top:8px}
.rf-oppsvg{width:auto;height:100%;max-width:82%;max-height:126px;display:block}
.rf-oppname{position:absolute;right:8px;bottom:6px;padding:2px 9px 3px;border-radius:999px;background:#101014;color:#FFFDF5;font-size:clamp(11px,1.7vh,14px);font-weight:900;line-height:1.1}
.rf-answers{display:flex;gap:clamp(8px,2vw,14px);width:100%}
.rf-ans{position:relative;flex:1 1 0;min-width:0;height:clamp(104px,15.4vh,122px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px 4px 8px;border-radius:18px;border:4px solid #101014;background:#FFFDF5;box-shadow:0 6px 0 #101014;font:inherit;font-family:var(--rff);color:#101014;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:background-color .1s ease,transform .05s ease}
.rf-ans:active{transform:translateY(3px);box-shadow:0 3px 0 #101014}
.rf-ans:focus-visible{outline:3px solid #FFD23F;outline-offset:2px}
.rf-answers[data-locked="true"] .rf-ans{opacity:.5;cursor:default}
.rf-answers[data-locked="true"] .rf-ans:active{transform:none;box-shadow:0 6px 0 #101014}
.rf-answers[data-locked="true"] .rf-ans.rf-good,.rf-answers[data-locked="true"] .rf-ans.rf-bad{opacity:1}
.rf-ans.rf-good{background:linear-gradient(180deg,#EFFFF5,#A9FFCB);box-shadow:0 6px 0 #19A85A,0 0 18px #39FF88}
.rf-ans.rf-bad{background:linear-gradient(180deg,#FFE8EC,#FFB3C2);box-shadow:0 6px 0 #D9203F}
.rf-hand{width:clamp(44px,6.5vh,60px);height:clamp(44px,6.5vh,60px);display:block;pointer-events:none}
.rf-anlab{font-size:clamp(16px,2.4vh,20px);font-weight:900;line-height:1;pointer-events:none}
.rf-key{position:absolute;top:5px;left:6px;min-width:22px;height:22px;padding:0 5px;border-radius:7px;background:#101014;color:#FFD23F;font-size:12px;font-weight:900;line-height:22px;text-align:center;pointer-events:none;display:none}
.rf-foot{display:flex;align-items:center;justify-content:center;gap:2px;min-height:18px;padding-bottom:env(safe-area-inset-bottom);font-size:clamp(10px,1.55vh,12.5px);font-weight:800;color:#5A5A70;text-align:center}
.rf-foot .rf-keyhint{display:none}
.rf-fx{position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden;border-radius:20px}
.rf-flash{position:absolute;left:50%;top:64%;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;white-space:nowrap;opacity:0}
.rf-flash.rf-on{opacity:1;animation:rf-pop .16s ease}
.rf-burst{position:absolute;left:50%;top:50%;width:116px;height:116px;transform:translate(-50%,-50%);filter:drop-shadow(0 0 10px #FFD23Faa)}
.rf-flashtxt{position:relative;font-size:clamp(26px,4.1vh,32px);font-weight:900;color:#FFFDF5;text-shadow:2px 2px 0 #101014,-2px 2px 0 #101014,2px -2px 0 #101014,-2px -2px 0 #101014}
.rf-flashpts{position:relative;margin-left:4px;font-size:clamp(17px,2.7vh,21px);font-weight:900;color:#FFD23F;text-shadow:2px 2px 0 #101014,-2px 2px 0 #101014,2px -2px 0 #101014,-2px -2px 0 #101014}
.rf-flash.rf-badflash .rf-burst{display:none}
.rf-flash.rf-badflash .rf-flashtxt{color:#FF3B5C}
.rf-over{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto;background:#10101499;animation:rf-fade .22s ease both}
.rf-res{width:min(100%,330px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,3.4vw,20px);border-radius:24px;border:4px solid #101014;background:linear-gradient(180deg,#FFFDF5,#FFF0B8);box-shadow:7px 7px 0 #101014,0 0 30px #FFD23F66;text-align:center}
.rf-restitle{font-size:clamp(13px,2vh,16px);font-weight:900;color:#5A5A70}
.rf-resscore{margin-top:2px;font-size:clamp(36px,6.4vh,52px);font-weight:900;color:#101014;line-height:1.05;font-variant-numeric:tabular-nums}
.rf-resscore small{font-size:.45em;font-weight:900;color:#5A5A70;margin-left:2px}
.rf-ressum{margin-top:6px;font-size:clamp(12px,1.9vh,15px);font-weight:900;color:#101014}
.rf-resboost{display:inline-block;margin-top:8px;padding:4px 13px 5px;border-radius:999px;border:2.5px solid #101014;background:#FFD23F;color:#101014;font-weight:900;font-size:clamp(13px,2.1vh,17px)}
.rf-resboost.rf-none{background:#E4E4EC;color:#5A5A70}
.rf-resnote{margin-top:5px;font-size:clamp(9.5px,1.4vh,11.5px);font-weight:800;color:#5A5A70}
.rf-resbase{margin-top:9px;padding-top:8px;border-top:2px dashed #C9B77E;font-size:clamp(10.5px,1.6vh,13px);font-weight:900;color:#5A5A70}
.rf-resetc{margin-top:4px;font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#5A5A70}
.rf-badge.rf-bpop{animation:rf-bpop .18s ease}
.rf-oppcard.rf-qpop{animation:rf-qpop .16s ease}
.rf-oppcard.rf-shake{animation:rf-shake .3s ease}
@keyframes rf-bpop{0%{transform:scale(.94)}60%{transform:scale(1.03)}100%{transform:scale(1)}}
@keyframes rf-qpop{0%{transform:scale(.9)}100%{transform:scale(1)}}
@keyframes rf-shake{0%,100%{transform:translateX(0) rotate(0)}20%{transform:translateX(-7px) rotate(-2deg)}40%{transform:translateX(7px) rotate(2deg)}60%{transform:translateX(-5px) rotate(-1deg)}80%{transform:translateX(4px) rotate(1deg)}}
@keyframes rf-pop{0%{transform:translate(-50%,-50%) scale(.5);opacity:0}55%{transform:translate(-50%,-50%) scale(1.14);opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}
@keyframes rf-fade{0%{opacity:0}100%{opacity:1}}
@media (hover:hover) and (pointer:fine){.rf-key{display:block}.rf-foot .rf-keyhint{display:inline}}
@media (min-width:760px) and (max-width:1100px){.rf-card{width:min(100%,560px)}.rf-oppcard{width:min(56%,230px)}}
@media (max-width:480px){.rf-oppcard{width:min(62%,182px)}.rf-oppsvg{max-height:104px}.rf-bsub{font-size:10.5px;padding:3px 7px 4px}}
@media (prefers-reduced-motion:reduce){.rf-badge,.rf-oppcard,.rf-flash,.rf-over{animation:none}.rf-badge.rf-bpop,.rf-oppcard.rf-qpop,.rf-oppcard.rf-shake,.rf-flash.rf-on{animation:none}.rf-burst{display:none}.rf-ans{transition:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,questions:0,correct:0,misses:0,instr:null,opp:null,need:null,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[rps-flash] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur),transMs=transMsFor(dur),flashMs=flashMsFor(transMs),lockMs=lockMsFor(dur);
var finished=false,stopped=false,destroyed=false,phase='play';
var combo=0,maxCombo=0,questions=1,correct=0,misses=0,baseScore=0,finalScore=0;
var curInstr=0,curOpp=0,lastKey=-1;
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,overEl=null,lockUntil=0,startedAt=nowT();
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','rf-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','play');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.appendChild(buildBg());
var card=mk('div','rf-card');

/* ── HUD ── */
var hud=mk('div','rf-hud');
var hudrow=mk('div','rf-hudrow');
var scoreBox=mk('div','rf-score');
scoreBox.appendChild(mk('span','rf-lab','점수'));
var scoreV=mk('b','rf-scorev','0');
scoreBox.appendChild(scoreV);
var comboBox=mk('div','rf-combo');
comboBox.appendChild(mk('span','rf-lab','콤보'));
var comboV=mk('b','rf-combov','×0');
comboBox.appendChild(comboV);
var muteBtn=mk('button','rf-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(comboBox);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','rf-time');
var timeFill=mk('i','rf-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
card.appendChild(hud);

/* ── 아레나: 지시 배지 + 상대 손 카드 + FX ── */
var arena=mk('div','rf-arena');
var badgeEl=mk('div','rf-badge');
badgeEl.setAttribute('role','status');
badgeEl.setAttribute('aria-live','polite');
badgeEl.setAttribute('aria-atomic','true');
badgeEl.setAttribute('data-instr','win');
var tlWrap=mk('span','rf-tlwrap');
tlWrap.setAttribute('aria-hidden','true');
var btext=mk('span','rf-btext','이겨라!');
var bsub=mk('span','rf-bsub','상대를 이기는 손');
badgeEl.appendChild(tlWrap);badgeEl.appendChild(btext);badgeEl.appendChild(bsub);
arena.appendChild(badgeEl);

var oppCard=mk('div','rf-oppcard');
oppCard.setAttribute('role','img');
oppCard.setAttribute('aria-label','상대의 손');
oppCard.appendChild(mk('span','rf-opptag','상대'));
var oppWrap=mk('span','rf-oppwrap');
var oppName=mk('span','rf-oppname','가위');
oppCard.appendChild(oppWrap);oppCard.appendChild(oppName);
arena.appendChild(oppCard);
card.appendChild(arena);

/* ── 하단 3버튼 ── */
var ansWrap=mk('div','rf-answers');
ansWrap.setAttribute('role','group');
ansWrap.setAttribute('aria-label','손 선택');
ansWrap.setAttribute('data-locked','false');
var ansBtns=[];
var hi;
for(hi=0;hi<3;hi++){
var hb=mk('button','rf-ans');
hb.type='button';
hb.setAttribute('data-hand',String(hi));
hb.setAttribute('aria-label',HNAMES[hi]+' (키보드 '+(hi+1)+')');
hb.setAttribute('aria-keyshortcuts',String(hi+1));
var hsvg=buildHand(hi,'rf-hand');
hsvg.setAttribute('aria-hidden','true');
hb.appendChild(hsvg);
hb.appendChild(mk('span','rf-anlab',HNAMES[hi]));
hb.appendChild(mk('span','rf-key',String(hi+1)));
ansBtns.push(hb);
ansWrap.appendChild(hb);
}
card.appendChild(ansWrap);

var foot=mk('div','rf-foot');
foot.appendChild(mk('span','rf-touch','지시에 맞는 손을 눌러요!'));
foot.appendChild(mk('span','rf-keyhint',' · 키보드 1 / 2 / 3'));
card.appendChild(foot);

var fxEl=mk('div','rf-fx');
fxEl.setAttribute('aria-hidden','true');
var flashEl=mk('div','rf-flash');
flashEl.appendChild(buildBurst());
var flashTxt=mk('span','rf-flashtxt','정답!');
var flashPts=mk('span','rf-flashpts','');
flashEl.appendChild(flashTxt);flashEl.appendChild(flashPts);
fxEl.appendChild(flashEl);
arena.appendChild(fxEl);

rootEl.appendChild(card);
container.appendChild(rootEl);

/* ── 상태 도우미 ── */
function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function updateHud(){scoreV.textContent=String(baseScore);comboV.textContent='×'+combo;}
function lockAnswers(lock){
ansWrap.setAttribute('data-locked',lock?'true':'false');
for(var i=0;i<ansBtns.length;i++){
if(lock)ansBtns[i].setAttribute('aria-disabled','true');
else ansBtns[i].removeAttribute('aria-disabled');
}
}
function restartAnim(el,cls){
if(reduceMotion)return;
el.classList.remove(cls);
void el.offsetWidth;
el.classList.add(cls);
}
function showFlash(txt,pts,bad){
flashTxt.textContent=txt;
flashPts.textContent=pts||'';
flashEl.classList.toggle('rf-badflash',!!bad);
flashEl.classList.add('rf-on');
}
function hideFlash(){flashEl.classList.remove('rf-on','rf-badflash');}

/* ── 문제 생성·표시 ── */
function needHand(){return curInstr===0?(curOpp+1)%3:curInstr===1?(curOpp+2)%3:curOpp;}
function pickQuestion(){
var instr,opp,key,guard=0;
do{instr=randInt(3);opp=randInt(3);key=instr*3+opp;guard++;}while(key===lastKey&&guard<30);
lastKey=key;curInstr=instr;curOpp=opp;
}
function renderQuestion(pop){
var ins=INSTRS[curInstr];
badgeEl.setAttribute('data-instr',ins.id);
btext.textContent=ins.ko;
bsub.textContent=ins.sub;
badgeEl.setAttribute('aria-label','지시: '+ins.ko+' ('+ins.sub+')');
clear(tlWrap);tlWrap.appendChild(buildTL(curInstr));
clear(oppWrap);
var osvg=buildHand(curOpp,'rf-oppsvg');
osvg.setAttribute('aria-hidden','true');
oppWrap.appendChild(osvg);
oppName.textContent=HNAMES[curOpp];
oppCard.setAttribute('aria-label','상대의 손: '+HNAMES[curOpp]);
oppCard.classList.remove('rf-shake');
if(pop){restartAnim(badgeEl,'rf-bpop');restartAnim(oppCard,'rf-qpop');}
}

/* ── 사운드 (Web Audio) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function sweep(type,f0,f1,durS,v,delay){
if(muted||!actx)return;
try{
var c=actx,t0=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();
o.type=type;
o.frequency.setValueAtTime(Math.max(1,f0),t0);
o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t0+durS);
g.gain.setValueAtTime(0.0001,t0);
g.gain.exponentialRampToValueAtTime(v,t0+0.01);
g.gain.exponentialRampToValueAtTime(0.0001,t0+durS);
o.connect(g);g.connect(c.destination);
o.start(t0);o.stop(t0+durS+0.03);
}catch(e){}
}
function sBadge(){iA();sweep('sine',880,880,0.04,0.07,0);}
function sGood(){iA();sweep('sine',523.25,523.25,0.065,0.14,0);sweep('sine',783.99,783.99,0.075,0.14,0.065);}
function sMiss(){iA();sweep('triangle',140,140,0.18,0.16,0);}
function sFin(){iA();sweep('sine',523.25,523.25,0.1,0.12,0);sweep('sine',659.25,659.25,0.12,0.12,0.09);sweep('sine',783.99,783.99,0.2,0.12,0.18);}

/* ── 판정 ── */
function onCorrect(h){
combo+=1;
if(combo>maxCombo)maxCombo=combo;
var gain=100+Math.min(combo-1,10)*20;
baseScore+=gain;correct+=1;
updateHud();
phase='flash';
rootEl.setAttribute('data-phase','flash');
lockAnswers(true);
for(var i=0;i<3;i++)ansBtns[i].classList.remove('rf-bad');
ansBtns[h].classList.add('rf-good');
showFlash('정답!','+'+gain,false);
sGood();
later(function(){hideFlash();},flashMs);
later(function(){afterTrans();},transMs);
}
function afterTrans(){
if(!runningNow())return;
hideFlash();
for(var i=0;i<3;i++)ansBtns[i].classList.remove('rf-good','rf-bad');
if((nowT()-startedAt)>=dur){finish();return;}
questions+=1;
pickQuestion();
phase='play';
rootEl.setAttribute('data-phase','play');
renderQuestion(true);
lockAnswers(false);
sBadge();
}
function onWrong(h){
misses+=1;combo=0;
updateHud();
phase='lock';
rootEl.setAttribute('data-phase','lock');
lockAnswers(true);
for(var i=0;i<3;i++)ansBtns[i].classList.remove('rf-good');
ansBtns[h].classList.add('rf-bad');
showFlash('땡!','',true);
sMiss();
restartAnim(oppCard,'rf-shake');
lockUntil=nowT()+lockMs;
later(function(){
if(!runningNow())return;
hideFlash();
for(var j=0;j<3;j++)ansBtns[j].classList.remove('rf-bad','rf-good');
phase='play';
rootEl.setAttribute('data-phase','play');
lockAnswers(false);
},lockMs);
}
function handlePick(h){
if(!runningNow()||phase!=='play'||nowT()<lockUntil)return;
userActed=true;iA();
if(h===needHand())onCorrect(h);else onWrong(h);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var left=dur-(nowT()-startedAt);
if(left<=0){timeFill.style.width='0%';finish();return;}
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
rafId=raf(tick);
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','rf-over');
var rc=mk('div','rf-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','rf-restitle',GNAME+' 결과'));
var scEl=mk('div','rf-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','rf-ressum',correct+'문제 정답 · 최고 '+maxCombo+'콤보'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','rf-resboost'+(rate?'':' rf-none'),'부스터 +'+pct+'%'));
var noteTxt='맞힌 문제 '+th.hi+'개 이상 +6%';
if(th.mid>1)noteTxt+=' · '+th.mid+'~'+(th.hi-1)+'개 +3%';
noteTxt+=' · '+(th.mid>1?(th.mid-1):0)+'개 이하 +0%';
rc.appendChild(mk('div','rf-resnote',noteTxt));
rc.appendChild(mk('div','rf-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','rf-resetc','문제 '+questions+'개 · 실수 '+misses+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
phase='finished';
rootEl.setAttribute('data-phase','finished');
lockAnswers(true);
hideFlash();
timeFill.style.width='0%';
var rate=boosterFor(correct,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
updateHud();
scoreV.textContent=String(finalScore);
sFin();
showResult(rate);
var st={score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),questions:questions,correct:correct,misses:misses,maxCombo:maxCombo,durationMs:dur};
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[rps-flash] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
cA();
phase='destroyed';
}
function getState(){
var live=runningNow(),rate=boosterFor(correct,dur);
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,questions:questions,correct:correct,misses:misses,instr:INSTRS[curInstr].id,opp:HNAMES[curOpp],need:HNAMES[needHand()],boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted};
}

/* ── 이벤트 ── */
function onAnsClick(e){
var t=e.target;
while(t&&t!==ansWrap&&!(t.getAttribute&&t.getAttribute('data-hand')))t=t.parentNode;
if(!t||t===ansWrap)return;
var idx=Number(t.getAttribute('data-hand'));
if(isFinite(idx))handlePick(idx);
}
function onKey(e){
if(!runningNow())return;
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
var idx=-1,k=e.key;
if(typeof k==='string'&&k.length===1&&k>='1'&&k<='3')idx=k.charCodeAt(0)-49;
else if(e.code==='Digit1'||e.code==='Numpad1')idx=0;
else if(e.code==='Digit2'||e.code==='Numpad2')idx=1;
else if(e.code==='Digit3'||e.code==='Numpad3')idx=2;
if(idx<0)return;
if(isType(e.target)||isType(document.activeElement))return;
e.preventDefault();
userActed=true;iA();
handlePick(idx);
}
function onUnlock(){if(destroyed)return;userActed=true;iA();}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;iA();
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted)sBadge();
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
rootEl.removeEventListener('pointerdown',onUnlock,false);
ansWrap.removeEventListener('click',onAnsClick,false);
muteBtn.removeEventListener('click',onMute,false);
}

ansWrap.addEventListener('click',onAnsClick,false);
rootEl.addEventListener('pointerdown',onUnlock,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
updateHud();
pickQuestion();
renderQuestion(false);
lockAnswers(false);
startedAt=nowT();
rafId=raf(tick);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var RpsFlashGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.RpsFlashGame=RpsFlashGame;
if(typeof module!=='undefined'&&module.exports)module.exports=RpsFlashGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
