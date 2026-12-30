'use strict';
/*!
 * 🐢 거북이 숨바꼭질! (shell-shuffle) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.ShellShuffleGame = { id:'shell-shuffle', name:'🐢 거북이 숨바꼭질!', emoji:'🐢', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 정확히 1회
 *   (score, { score, baseScore, boosterRate, boosterTier, rounds, correct, misses, maxCombo, durationMs })
 *   · stop()/destroy() 는 onFinish 0회 · destroy() 는 루트 DOM 제거
 * · 테마: 따뜻한 해변 모래사장 소풍 — 모래 톤 바닥, 초록 거북이 등껍질 3→4개, 황금 별 보물, 소라·조개 소품, 돗자리
 * · 흐름: 라운드 시작 → 0.0~0.6초 별 공개(별 등껍질 열림, "별을 기억해!") → 0.6~0.9초 덮임·정지
 *   → 0.9초부터 곡선 교차 이동(라운드1: 3회, 매 라운드 +1, 최대 5회 · 30/60초 최대 7회)
 *   · 1회 이동 420→360→320→300→280ms(30초 ×380/420 · 60초 ×340/420) · 4개일 때는 서로 겹치지 않는 두 쌍이 동시에 교차
 *   · 이동 종료 0.2초 후 "어디에 있을까?" + 선택 활성 · 정답=+100+콤보+별 팝업 300ms → 다음 라운드
 *   · 오답=빈 등껍질 공개+진짜 위치 별·"여기!" 라벨 0.45초 + 실수+1 + 콤보 0 → 다음 라운드
 *   · 등껍질 수: 라운드 1~3은 3개, 라운드 4(3판 완료 후)부터 4개 · 3개·4개용 고정 좌표 세트 각 6패턴(좌표 %)
 * · 조작: 등껍질 탭/클릭 + PC 키보드 1/2/3/4(등껍질 번호, 시작 시 무대 왼쪽부터) · 공개·이동·오답 공개 중 입력 잠금
 *   · 라운드당 1회 판정 · e.repeat·입력 중 키 무시
 * · 부스터(10초 기준): 완료한 판 3판↑ +6% / 2판 +3% / 1판↓ +0% (30·60초는 기준값 ×3·×6)
 *   · 최종 score = round(baseScore×(1+boosterRate)), baseScore 0이면 0
 * · 사운드: 별 공개 '반짝'(sine 1200→1600Hz 90ms), 이동 '스윽'(triangle 300→260Hz 70ms, 이동 1회당 1회),
 *   정답 2음 상승(C5 523.25→E5 659.25Hz), 오답 '뿅'(triangle 170Hz 150ms), 종료 3음 차임 · OscillatorNode 합성(오디오 파일 0)
 *   · 🔊/🔇 토글(aria-pressed) · 첫 사용자 입력 후 AudioContext 생성
 * · 접근성: 색약 배려(등껍질 무늬, 고명도 황금 별, 오답 시 별 아이콘+"여기!" 텍스트 라벨), aria-label·aria-disabled,
 *   prefers-reduced-motion:reduce 시 곡선 이동을 직선 크로스페이드(중간 시점 스냅)로 대체, 타이밍·횟수·판정 동일
 * · 엣지: 교차 이동 중/별 공개 중/오답 공개 0.45초 중 종료·stop·destroy → rAF·타이머 즉시 정리
 */
(function(root){
'use strict';
var GID='shell-shuffle',GNAME='🐢 거북이 숨바꼭질!',GEMO='🐢';
var SATTR='data-qk-style',SVALUE='shell-shuffle',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,REVEAL_MS=600,COVER_MS=300,SETTLE_MS=200,WIN_MS=300,MISS_MS=450,JUDGE_LOCK_MS=150;
var MOVE10=[280,240,213,200,187]; // v3.6.0: 이동 속도 +50% (420→280 · 360→240 · 320→213 · 300→200 · 280→187ms)
var PAT3=[
[[19,52],[50,52],[81,52]],
[[19,42],[50,61],[81,42]],
[[19,60],[50,41],[81,60]],
[[19,44],[50,47],[81,62]],
[[19,62],[50,45],[81,44]],
[[19,40],[50,55],[81,64]]
];
var PAT4=[
[[12,52],[37.3,52],[62.7,52],[88,52]],
[[12,42],[37.3,60],[62.7,42],[88,60]],
[[12,59],[37.3,41],[62.7,59],[88,41]],
[[12,44],[37.3,47],[62.7,56],[88,61]],
[[12,60],[37.3,46],[62.7,46],[88,60]],
[[12,57],[37.3,40],[62.7,59],[88,43]]
];
var PAIRS3=[[[0,1]],[[0,2]],[[1,2]]];
var MATCH4=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]];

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

function cfgFor(d){if(d>=60000)return{moveScale:340/420,maxCross:7};if(d>=30000)return{moveScale:380/420,maxCross:7};return{moveScale:1,maxCross:5};}
function moveMsFor(r,cfg){var i=r-1;if(i<0)i=0;if(i>MOVE10.length-1)i=MOVE10.length-1;return Math.round(MOVE10[i]*cfg.moveScale);}
function crossFor(r,cfg){return Math.min(cfg.maxCross,2+r);}
function boostTh(d){return{hi:Math.max(1,Math.round(3*d/10000)),mid:Math.max(1,Math.round(2*d/10000))};}
function boosterFor(r,d){var t=boostTh(d);return r>=t.hi?0.06:r>=t.mid?0.03:0;}
function tierFor(r){return r===0.06?'high':r===0.03?'mid':'none';}

/* ── 배경: 해변 모래사장 — 물가·파도 거품·모래 결·소라·조개·돗자리·모래 알갱이·별 반짝임 ── */
function bgStar4(g,x,y,r,fill,op){
var q=(r*0.3).toFixed(1);
sc(g,'path',{d:'M'+x+' '+(y-r)+' Q'+(x+ +q)+' '+(y- +q)+' '+(x+r)+' '+y+' Q'+(x+ +q)+' '+(y+ +q)+' '+x+' '+(y+r)+' Q'+(x- +q)+' '+(y+ +q)+' '+(x-r)+' '+y+' Q'+(x- +q)+' '+(y- +q)+' '+x+' '+(y-r)+' Z',fill:fill,opacity:op});
}
function bgClam(g,x,y,s,rot){
var n=sc(g,'g',{transform:'translate('+x+' '+y+') rotate('+rot+') scale('+s+')'});
sc(n,'path',{d:'M-26 6 Q-28 -18 0 -28 Q28 -18 26 6 Q0 16 -26 6 Z',fill:'#FFF3D6',stroke:'#D9B982','stroke-width':3});
var tips=[[-21,-8],[-11,-21],[0,-26],[11,-21],[21,-8]];
for(var i=0;i<tips.length;i++)sc(n,'path',{d:'M0 4 L'+tips[i][0]+' '+tips[i][1],fill:'none',stroke:'#D9B982','stroke-width':2.4,'stroke-linecap':'round'});
sc(n,'ellipse',{cx:-9,cy:-12,rx:7,ry:3,fill:'#FFFFFF',opacity:'0.7',transform:'rotate(-30 -9 -12)'});
return n;
}
function bgConch(g,x,y,s,rot){
var n=sc(g,'g',{transform:'translate('+x+' '+y+') rotate('+rot+') scale('+s+')'});
sc(n,'path',{d:'M-30 16 Q-34 -6 -14 -12 Q-20 -26 -4 -30 Q8 -34 10 -20 Q22 -26 30 -12 Q40 4 26 18 Q8 30 -30 16 Z',fill:'#FFE9CC',stroke:'#D9A96C','stroke-width':3});
sc(n,'path',{d:'M-14 -12 Q-2 -6 6 -18 Q14 -10 26 4',fill:'none',stroke:'#D9A96C','stroke-width':3,'stroke-linecap':'round'});
sc(n,'path',{d:'M-4 -30 Q4 -18 14 -22',fill:'none',stroke:'#D9A96C','stroke-width':3,'stroke-linecap':'round'});
sc(n,'ellipse',{cx:14,cy:6,rx:10,ry:7,fill:'#E76F51',opacity:'0.28'});
return n;
}
function bgMat(g,x,y,s,rot){
var n=sc(g,'g',{transform:'translate('+x+' '+y+') rotate('+rot+') scale('+s+')'});
sc(n,'rect',{x:0,y:0,width:190,height:120,rx:10,fill:'#FFF3D6',stroke:'#E7B98F','stroke-width':3});
for(var r=0;r<3;r++)for(var c=0;c<5;c++){if((r+c)%2===0)sc(n,'rect',{x:6+c*36,y:6+r*36,width:36,height:36,fill:'#E76F51',opacity:'0.85'});}
for(var i=0;i<12;i++)sc(n,'path',{d:'M'+(8+i*16)+' 120 l-4 9',fill:'none',stroke:'#E7B98F','stroke-width':3,'stroke-linecap':'round'});
return n;
}
function buildBg(){
var g=sv('svg',{class:'ss-bgsvg',viewBox:'0 0 400 720',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
sc(g,'path',{d:'M0 0 H400 V62 Q340 84 270 68 T120 72 Q60 74 0 58 Z',fill:'#A8DADC',opacity:'0.92'});
sc(g,'path',{d:'M0 58 Q60 74 120 70 T270 66 Q340 82 400 60',fill:'none',stroke:'#FFFFFF','stroke-width':5,'stroke-linecap':'round',opacity:'0.9'});
sc(g,'path',{d:'M0 78 Q80 94 160 84 T320 88 Q360 90 400 80',fill:'none',stroke:'#8CC9CC','stroke-width':3,'stroke-linecap':'round',opacity:'0.7'});
var rp=['M-10 150 Q90 136 190 152 T410 146','M-10 258 Q100 242 200 260 T410 250','M-10 384 Q90 368 195 386 T410 378','M-10 512 Q100 496 205 514 T410 504','M-10 636 Q90 620 190 638 T410 630'];
for(var i=0;i<rp.length;i++)sc(g,'path',{d:rp[i],fill:'none',stroke:'#DDBE86','stroke-width':3,'stroke-linecap':'round',opacity:'0.5'});
var gr=[[36,112],[74,196],[330,140],[362,232],[52,320],[348,362],[98,442],[300,472],[40,560],[356,588],[140,624],[250,668],[112,88],[290,96],[24,452],[382,196],[150,66],[230,700]];
for(i=0;i<gr.length;i++)sc(g,'circle',{cx:gr[i][0],cy:gr[i][1],r:2.6,fill:'#D8B678',opacity:'0.6'});
bgClam(g,332,156,1.05,14);bgConch(g,60,222,0.95,-18);
bgClam(g,62,300,1.1,-12);bgConch(g,344,268,1.0,14);
bgClam(g,336,420,0.95,10);bgConch(g,58,470,0.9,-10);
bgClam(g,344,548,0.9,-8);bgConch(g,56,646,1.0,8);
bgMat(g,18,584,1,-7);
bgStar4(g,120,44,8,'#FFFFFF','0.85');bgStar4(g,320,36,6,'#FFFFFF','0.7');
bgStar4(g,36,238,7,'#FFE9A8','0.8');bgStar4(g,372,360,8,'#FFE9A8','0.75');
bgStar4(g,44,392,6,'#FFF6D0','0.7');bgStar4(g,356,486,7,'#FFE9A8','0.7');
bgStar4(g,88,286,5,'#FFFFFF','0.6');bgStar4(g,312,344,6,'#FFFFFF','0.55');
return g;
}

/* ── 등껍질·별 아트 (인라인 SVG) ── */
function starPts(cx,cy,ro,ri){var p=[],i,a,r;for(i=0;i<10;i++){a=-Math.PI/2+i*Math.PI/5;r=(i%2===0)?ro:ri;p.push((cx+Math.cos(a)*r).toFixed(1)+','+(cy+Math.sin(a)*r).toFixed(1));}return p.join(' ');}
function buildShellSvg(){
var g=sv('svg',{class:'ss-artsvg',viewBox:'0 0 120 120','aria-hidden':'true',focusable:'false'});
sc(g,'ellipse',{cx:60,cy:84,rx:54,ry:17,fill:'#3E7D52',stroke:'#2F6240','stroke-width':4});
sc(g,'path',{d:'M8 81 C8 37 32 12 60 12 C88 12 112 37 112 81 C112 90 88 96 60 96 C32 96 8 90 8 81 Z',fill:'#5DA271',stroke:'#3E7D52','stroke-width':4});
var cx=60,cy=47,r1=13,r2=31,pts=[],i,a;
for(i=0;i<6;i++){a=-Math.PI/2+i*Math.PI/3;pts.push([cx+Math.cos(a)*r1,cy+Math.sin(a)*r1]);}
var ptxt=[];for(i=0;i<6;i++)ptxt.push(pts[i][0].toFixed(1)+','+pts[i][1].toFixed(1));
sc(g,'polygon',{points:ptxt.join(' '),fill:'#6CB180',stroke:'#2F6240','stroke-width':3.4,'stroke-linejoin':'round'});
for(i=0;i<6;i++){a=-Math.PI/2+i*Math.PI/3;sc(g,'path',{d:'M'+(cx+Math.cos(a)*r1).toFixed(1)+' '+(cy+Math.sin(a)*r1).toFixed(1)+' L'+(cx+Math.cos(a)*r2).toFixed(1)+' '+(cy+Math.sin(a)*r2).toFixed(1),fill:'none',stroke:'#2F6240','stroke-width':3.4,'stroke-linecap':'round'});}
sc(g,'ellipse',{cx:39,cy:32,rx:16,ry:7,fill:'#FFFFFF',opacity:'0.3',transform:'rotate(-24 39 32)'});
sc(g,'circle',{cx:92,cy:41,r:3.4,fill:'#FFFFFF',opacity:'0.35'});
sc(g,'circle',{cx:24,cy:58,r:2.8,fill:'#FFFFFF',opacity:'0.28'});
return g;
}
function buildHoleSvg(){
var g=sv('svg',{class:'ss-holesvg',viewBox:'0 0 120 120','aria-hidden':'true',focusable:'false'});
sc(g,'ellipse',{cx:60,cy:104,rx:48,ry:7,fill:'#8A6B3F',opacity:'0.25'});
sc(g,'ellipse',{cx:60,cy:84,rx:46,ry:17,fill:'#C9A66B',opacity:'0.5'});
sc(g,'ellipse',{cx:60,cy:80,rx:35,ry:11,fill:'#9C7A48',opacity:'0.45'});
return g;
}
function buildStarSvg(){
var g=sv('svg',{class:'ss-starsvg',viewBox:'0 0 120 120','aria-hidden':'true',focusable:'false'});
sc(g,'polygon',{points:starPts(60,66,37,16),fill:'#FFC93C',stroke:'#E09A17','stroke-width':4.4,'stroke-linejoin':'round'});
sc(g,'polygon',{points:starPts(60,66,23,10),fill:'#FFE08A',opacity:'0.85'});
sc(g,'ellipse',{cx:48,cy:52,rx:8.5,ry:4,fill:'#FFFFFF',opacity:'0.7',transform:'rotate(-28 48 52)'});
sc(g,'path',{d:'M104 30 l0 -11 M98.5 24.5 l11 0',fill:'none',stroke:'#FFE08A','stroke-width':3.2,'stroke-linecap':'round'});
sc(g,'path',{d:'M16 36 l0 -8 M12 32 l8 0',fill:'none',stroke:'#FFE08A','stroke-width':2.8,'stroke-linecap':'round'});
return g;
}

var CSS_TEXT=`.ss-root,.ss-root *,.ss-root *::before,.ss-root *::after{box-sizing:border-box}
.ss-root{--ss-font:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;--ss-d:96px;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);color:#5B4630;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:var(--ss-font);background:linear-gradient(180deg,#F4E1B5 0%,#EFD49F 55%,#E9CE94 100%)}
.ss-root[data-count="4"]{--ss-d:80px}
.ss-bgsvg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.ss-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(6px,1.2vh,10px);padding:clamp(10px,1.6vh,14px) clamp(10px,2vw,14px);border-radius:28px;border:3px solid #D2A96A;background:linear-gradient(180deg,#FFFDF4F2,#FFF3DCEC);box-shadow:0 12px 28px #8a5f3a40,inset 0 1px 0 #fff}
.ss-hud{display:flex;flex-direction:column;gap:clamp(4px,.9vh,7px)}
.ss-hudrow{display:flex;align-items:center;gap:clamp(6px,1.6vw,10px)}
.ss-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.ss-lab{font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#9A7B4A}
.ss-scorev{font-size:clamp(22px,3.4vh,30px);font-weight:900;color:#5B4630;font-variant-numeric:tabular-nums}
.ss-combo{flex:0 0 auto;display:flex;align-items:baseline;gap:4px;padding:3px 10px 4px;border-radius:999px;background:linear-gradient(180deg,#FFE9A8,#FFC93C);border:2px solid #fff;box-shadow:0 2px 0 #c9971f}
.ss-combo .ss-lab{color:#7A5206}
.ss-combov{font-size:clamp(15px,2.2vh,19px);font-weight:900;color:#5B3A04;font-variant-numeric:tabular-nums}
.ss-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #fff;background:linear-gradient(180deg,#FFF9EC,#ECDCBF);box-shadow:0 2px 0 #C99A5B;font:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.ss-mute:focus-visible{outline:3px solid #5B4630;outline-offset:2px}
.ss-time{position:relative;height:12px;border-radius:999px;background:#EFDDBC;box-shadow:inset 0 1px 2px #b98b5e66;overflow:hidden}
.ss-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#5DA271,#A8DADC 55%,#FFC93C)}
.ss-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:clamp(38px,5vh,46px);padding:4px 10px 4px 14px;border-radius:999px;border:2px solid #E0A93B;background:#FFF3D6;box-shadow:inset 0 1px 0 #fff}
.ss-banner[data-state="reveal"]{background:linear-gradient(180deg,#FFF6D6,#FFE7B0);border-color:#E0A93B}
.ss-banner[data-state="shuffle"]{background:linear-gradient(180deg,#E8F6F8,#CFEDF1);border-color:#7FBCCB}
.ss-banner[data-state="choose"]{background:linear-gradient(180deg,#EAF7E4,#CDEBC6);border-color:#7BBF7E}
.ss-banner[data-state="win"]{background:linear-gradient(180deg,#FFF0B8,#FFD76A);border-color:#E0A51F;animation:ss-bpop .25s ease}
.ss-banner[data-state="miss"]{background:linear-gradient(180deg,#FFE4D6,#FFC9B8);border-color:#E76F51;animation:ss-bshake .3s ease}
.ss-btext{font-size:clamp(16px,2.5vh,21px);font-weight:900;letter-spacing:-.01em;white-space:nowrap}
.ss-banner[data-state="reveal"] .ss-btext::before{content:"⭐ "}
.ss-banner[data-state="shuffle"] .ss-btext::before{content:"🔀 "}
.ss-banner[data-state="choose"] .ss-btext::before{content:"👆 "}
.ss-banner[data-state="win"] .ss-btext::before{content:"✨ "}
.ss-banner[data-state="miss"] .ss-btext::before{content:"💦 "}
.ss-roundchip{flex:0 0 auto;padding:3px 10px 4px;border-radius:999px;background:#fff;border:2px solid #D2A96A;font-size:clamp(11px,1.7vh,13px);font-weight:800;color:#7A5A30;white-space:nowrap}
.ss-roundv{font-size:1.15em;font-variant-numeric:tabular-nums}
.ss-shells{position:absolute;inset:0}
.ss-touchhint{display:inline}
.ss-stage{position:relative;width:100%;aspect-ratio:7/5;border-radius:24px;border:2px solid #D9B97E;background:radial-gradient(ellipse at 50% 54%,#FAEDCB 0%,#F2DDAE 58%,#E9CE94 100%);box-shadow:inset 0 2px 10px #b9924d33;overflow:hidden}
.ss-stage::before{content:"";position:absolute;left:0;right:0;top:0;height:13%;background:linear-gradient(180deg,#A8DADC99,#A8DADC00);border-radius:24px 24px 0 0;pointer-events:none}
.ss-shell{position:absolute;left:50%;top:50%;width:calc(var(--ss-d) + 16px);height:calc(var(--ss-d) + 16px);padding:8px;margin:0;border:0;background:none;cursor:pointer;font:inherit;font-family:var(--ss-font);-webkit-tap-highlight-color:transparent;touch-action:manipulation;transform:translate(-50%,-50%);animation:ss-fadein .18s ease backwards}
.ss-shell:focus-visible{outline:3px solid #5B4630;outline-offset:2px;border-radius:50%}
.ss-stage[data-locked="true"] .ss-shell{cursor:default}
.ss-under{position:absolute;inset:8px;z-index:1;display:block;pointer-events:none}
.ss-body{position:absolute;inset:8px;z-index:2;display:block;pointer-events:none;transition:transform .16s ease;filter:drop-shadow(0 4px 5px #7a5a3040)}
.ss-holesvg{position:absolute;inset:0;width:100%;height:100%;display:block}
.ss-starsvg{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transform:scale(.6);transition:opacity .12s ease,transform .16s ease}
.ss-artsvg{position:absolute;inset:0;width:100%;height:100%;display:block}
.ss-shell.ss-star.ss-open .ss-starsvg{opacity:1;transform:scale(1)}
.ss-shell.ss-open .ss-body{transform:translateY(-55%) rotate(-6deg)}
.ss-shell.ss-win .ss-body{filter:drop-shadow(0 0 14px #FFD76A) drop-shadow(0 4px 5px #7a5a3040)}
.ss-num{position:absolute;left:50%;top:0;z-index:4;transform:translateX(-50%);min-width:30px;height:30px;padding:0 7px;border-radius:999px;background:#FFFDF4;border:2px solid #B98B5E;box-shadow:0 2px 0 #B98B5E;font-size:clamp(15px,2.2vh,19px);font-weight:900;color:#5B4630;line-height:26px;text-align:center;pointer-events:none}
.ss-shell.ss-bad .ss-num{background:#FFE4D6;border-color:#E76F51;color:#B2472C;box-shadow:0 2px 0 #E76F51}
.ss-herelabel{position:absolute;left:50%;bottom:-6px;z-index:5;transform:translate(-50%,4px) scale(.7);padding:2px 9px 3px;border-radius:999px;background:#E76F51;border:2px solid #fff;box-shadow:0 2px 0 #b2472c;font-size:clamp(12px,1.8vh,15px);font-weight:900;color:#fff;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s ease,transform .16s ease}
.ss-shell.ss-show .ss-herelabel{opacity:1;transform:translate(-50%,0) scale(1)}
.ss-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden;border-radius:22px}
.ss-float{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(18px,2.8vh,24px);color:#fff;white-space:nowrap;text-shadow:0 2px 0 #5B4630CC,1px 0 0 #5B4630CC,-1px 0 0 #5B4630CC;animation:ss-rise .6s ease-out forwards}
.ss-float.ss-big{font-size:clamp(22px,3.8vh,32px);color:#FFF3B0}
.ss-spark{position:absolute;width:9px;height:9px;border-radius:2px;background:#FFC93C;box-shadow:0 0 6px #FFE08A;transform:translate(-50%,-50%);animation:ss-spark .5s ease-out forwards}
.ss-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;background:#5B463066;animation:ss-fade .22s ease both}
.ss-res{width:min(100%,330px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,3.4vw,20px);border-radius:24px;border:3px solid #D2A96A;background:linear-gradient(180deg,#FFFDF4,#FFF0D6);box-shadow:0 14px 30px #5B463055;text-align:center}
.ss-restitle{font-size:clamp(13px,2vh,16px);font-weight:800;color:#9A7B4A}
.ss-resscore{margin-top:2px;font-size:clamp(36px,6.4vh,52px);font-weight:900;color:#5B4630;line-height:1.05;font-variant-numeric:tabular-nums}
.ss-resscore small{font-size:.45em;font-weight:900;color:#9A7B4A;margin-left:2px}
.ss-ressum{margin-top:6px;font-size:clamp(12px,1.9vh,15px);font-weight:800;color:#5B4630}
.ss-resboost{display:inline-block;margin-top:8px;padding:4px 13px 5px;border-radius:999px;background:linear-gradient(180deg,#FFE9A8,#FFC93C);color:#5B3A04;font-weight:900;font-size:clamp(13px,2.1vh,17px);box-shadow:0 2px 0 #c9971f}
.ss-resboost.ss-none{background:#EFE2CF;color:#9A7B4A;box-shadow:0 2px 0 #d3bd9e}
.ss-resnote{margin-top:5px;font-size:clamp(9.5px,1.4vh,11.5px);font-weight:700;color:#9A7B4A}
.ss-resbase{margin-top:9px;padding-top:8px;border-top:2px dashed #E0CBA8;font-size:clamp(10.5px,1.6vh,13px);font-weight:800;color:#9A7B4A}
.ss-resetc{margin-top:4px;font-size:clamp(10px,1.5vh,12px);font-weight:700;color:#9A7B4A}
.ss-foot{display:flex;align-items:center;justify-content:center;gap:2px;min-height:20px;padding-bottom:env(safe-area-inset-bottom);font-size:clamp(10.5px,1.6vh,13px);font-weight:800;color:#9A7B4A;text-align:center}
.ss-foot .ss-keyhint{display:none}
@keyframes ss-fadein{0%{opacity:0}100%{opacity:1}}
@keyframes ss-bpop{0%{transform:scale(.92)}55%{transform:scale(1.04)}100%{transform:scale(1)}}
@keyframes ss-bshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
@keyframes ss-rise{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}20%{transform:translate(-50%,-62%) scale(1.12);opacity:1}100%{transform:translate(-50%,-135%) scale(1);opacity:0}}
@keyframes ss-spark{0%{transform:translate(-50%,-50%) scale(1) rotate(0);opacity:1}100%{transform:translate(calc(-50% + var(--ss-dx)),calc(-50% + var(--ss-dy))) scale(.4) rotate(var(--ss-rt));opacity:0}}
@keyframes ss-fade{0%{opacity:0}100%{opacity:1}}
@media (hover:hover) and (pointer:fine){.ss-foot .ss-keyhint{display:inline}}
@media (min-width:760px) and (max-width:1100px){.ss-card{width:min(100%,560px)}.ss-root{--ss-d:104px}.ss-root[data-count="4"]{--ss-d:86px}}
@media (max-width:480px){.ss-root{--ss-d:84px}.ss-root[data-count="4"]{--ss-d:70px}.ss-stage{aspect-ratio:5/4}}
@media (prefers-reduced-motion:reduce){.ss-shell{animation:none}.ss-shell .ss-body,.ss-starsvg,.ss-herelabel{transition:none}.ss-banner[data-state="win"],.ss-banner[data-state="miss"],.ss-over{animation:none}.ss-float,.ss-spark{animation:none;opacity:1}.ss-spark{display:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,rounds:0,round:0,correct:0,misses:0,shellCount:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[shell-shuffle] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var cfg=cfgFor(dur),th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='reveal';
var combo=0,maxCombo=0,rounds=0,correct=0,misses=0,baseScore=0,finalScore=0;
var round=1,shellCount=3,starIdx=0,lastPat=-1,lastMoveKey='';
var muted=false,userActed=false;
var timers=new Set(),rafId=0,moveRaf=0,actx=null,overEl=null;
var shells=[],slots=[];
var startedAt=nowT(),lockUntil=0;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','ss-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','reveal');
rootEl.setAttribute('data-count','3');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.appendChild(buildBg());
var card=mk('div','ss-card');

/* ── HUD ── */
var hud=mk('div','ss-hud');
var hudrow=mk('div','ss-hudrow');
var scoreBox=mk('div','ss-score');
scoreBox.appendChild(mk('span','ss-lab','점수'));
var scoreV=mk('b','ss-scorev','0');
scoreBox.appendChild(scoreV);
var comboBox=mk('div','ss-combo');
comboBox.appendChild(mk('span','ss-lab','콤보'));
var comboV=mk('b','ss-combov','×0');
comboBox.appendChild(comboV);
var muteBtn=mk('button','ss-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(comboBox);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','ss-time');
var timeFill=mk('i','ss-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
card.appendChild(hud);

/* ── 상태 배너 + 판 표시 ── */
var bannerBox=mk('div','ss-banner');
bannerBox.setAttribute('data-state','reveal');
var btext=mk('span','ss-btext','별을 기억해!');
var roundChip=mk('span','ss-roundchip','판 ');
var roundv=mk('b','ss-roundv','1');
roundChip.appendChild(roundv);
bannerBox.appendChild(btext);bannerBox.appendChild(roundChip);
card.appendChild(bannerBox);

/* ── 무대 + 등껍질 + FX ── */
var stageEl=mk('div','ss-stage');
stageEl.setAttribute('data-locked','true');
var shellsWrap=mk('div','ss-shells');
stageEl.appendChild(shellsWrap);
var fxEl=mk('div','ss-fx');
fxEl.setAttribute('aria-hidden','true');
stageEl.appendChild(fxEl);
card.appendChild(stageEl);

var foot=mk('div','ss-foot');
foot.appendChild(mk('span','ss-touchhint','등껍질을 눌러 별 찾기!'));
foot.appendChild(mk('span','ss-keyhint',' · 키보드 1~4'));
card.appendChild(foot);
rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function rmLater(node,ms){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},ms);}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function updateHud(){scoreV.textContent=String(baseScore);comboV.textContent='×'+combo;}
function setBanner(state,text){bannerBox.setAttribute('data-state',state);btext.textContent=text;}
function place(sh,x,y){sh.x=x;sh.y=y;sh.el.style.left=x+'%';sh.el.style.top=y+'%';}
function lockShells(lock){
stageEl.setAttribute('data-locked',lock?'true':'false');
for(var i=0;i<shells.length;i++){
if(lock)shells[i].el.setAttribute('aria-disabled','true');
else shells[i].el.removeAttribute('aria-disabled');
}
}
function pickPattern(n){
var pats=n===3?PAT3:PAT4;
var i=randInt(pats.length);
if(pats.length>1&&i===lastPat)i=(i+1+randInt(pats.length-1))%pats.length;
lastPat=i;
return pats[i];
}
function makeShell(idx){
var btn=mk('button','ss-shell');
btn.type='button';
btn.setAttribute('data-idx',String(idx));
btn.setAttribute('data-slot',String(idx));
btn.setAttribute('aria-label',(idx+1)+'번 등껍질 (키보드 '+(idx+1)+')');
btn.setAttribute('aria-keyshortcuts',String(idx+1));
btn.setAttribute('aria-disabled','true');
var under=mk('span','ss-under');under.setAttribute('aria-hidden','true');
under.appendChild(buildHoleSvg());
under.appendChild(buildStarSvg());
btn.appendChild(under);
var body=mk('span','ss-body');body.setAttribute('aria-hidden','true');
body.appendChild(buildShellSvg());
btn.appendChild(body);
btn.appendChild(mk('span','ss-num',String(idx+1)));
var here=mk('span','ss-herelabel','여기!');here.setAttribute('aria-hidden','true');
btn.appendChild(here);
return {idx:idx,el:btn,x:0,y:0,slot:idx,hasStar:false};
}
function pickPairs(n){
var list=n===3?PAIRS3:MATCH4;
var cand=[];
for(var i=0;i<list.length;i++){if(list[i].join('|')!==lastMoveKey)cand.push(list[i]);}
var pick=cand.length?cand[randInt(cand.length)]:list[randInt(list.length)];
lastMoveKey=pick.join('|');
return pick;
}
function ctrlPts(ax,ay,bx,by,W,H){
var px=(bx-ax)*W/100,py=(by-ay)*H/100;
var L=Math.sqrt(px*px+py*py)||1;
var nx=-py/L,ny=px/L;
if(ny>0){nx=-nx;ny=-ny;}
var c=L*0.34;
var mx=(ax+bx)/2,my=(ay+by)/2;
var ox=nx*c/(W/100),oy=ny*c/(H/100);
return{ax:mx+ox,ay:my+oy,bx:mx-ox,by:my-oy};
}

/* ── 사운드 (Web Audio 합성) ── */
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
function sReveal(){iA();sweep('sine',1200,1600,0.09,0.12,0);}
function sMove(){iA();sweep('triangle',300,260,0.07,0.08,0);}
function sGood(){iA();sweep('sine',523.25,523.25,0.1,0.14,0);sweep('sine',659.25,659.25,0.14,0.14,0.09);}
function sMiss(){iA();sweep('triangle',170,170,0.15,0.16,0);}
function sFin(){iA();sweep('sine',523.25,523.25,0.12,0.12,0);sweep('sine',659.25,659.25,0.16,0.12,0.1);sweep('sine',783.99,783.99,0.24,0.12,0.2);}

/* ── 연출 ── */
function floatText(text,x,y,big){
var el=mk('span','ss-float'+(big?' ss-big':''),text);
el.style.left=x+'%';el.style.top=y+'%';
fxEl.appendChild(el);
rmLater(el,620);
}
function sparkle(x,y){
if(reduceMotion)return;
for(var i=0;i<10;i++){
var s=mk('i','ss-spark');
s.style.left=x+'%';s.style.top=y+'%';
var a=Math.random()*Math.PI*2,d=24+Math.random()*44;
s.style.setProperty('--ss-dx',Math.round(Math.cos(a)*d)+'px');
s.style.setProperty('--ss-dy',Math.round(Math.sin(a)*d-8)+'px');
s.style.setProperty('--ss-rt',Math.round(Math.random()*540-270)+'deg');
if(i%3===0)s.style.background='#FFF3B0';
fxEl.appendChild(s);
rmLater(s,540);
}
}

/* ── 라운드 진행 ── */
function startRound(){
if(!runningNow())return;
round=rounds+1;
var n=round>=4?4:3;
shellCount=n;
rootEl.setAttribute('data-count',String(n));
var pat=pickPattern(n);
slots=[];
var i;
for(i=0;i<n;i++)slots.push([pat[i][0],pat[i][1]]);
clear(shellsWrap);
shells=[];
lastMoveKey='';
starIdx=randInt(n);
for(i=0;i<n;i++){
var sh=makeShell(i);
if(i===starIdx){sh.hasStar=true;sh.el.classList.add('ss-star');}
sh.slot=i;
place(sh,slots[i][0],slots[i][1]);
shellsWrap.appendChild(sh.el);
shells.push(sh);
}
roundv.textContent=String(round);
lockUntil=0;
phase='reveal';rootEl.setAttribute('data-phase','reveal');
setBanner('reveal','별을 기억해!');
lockShells(true);
var starSh=shells[starIdx];
starSh.el.classList.add('ss-open');
sReveal();
later(function(){
if(!runningNow()||phase!=='reveal')return;
starSh.el.classList.remove('ss-open');
phase='cover';rootEl.setAttribute('data-phase','cover');
later(beginShuffle,COVER_MS);
},REVEAL_MS);
}
function beginShuffle(){
if(!runningNow()||phase!=='cover')return;
phase='shuffle';rootEl.setAttribute('data-phase','shuffle');
setBanner('shuffle','섞는 중...');
var total=crossFor(round,cfg);
var moveMs=moveMsFor(round,cfg);
var step=0;
function nextMove(){
if(!runningNow()||phase!=='shuffle')return;
if(step>=total){endShuffle();return;}
step++;
runMove(moveMs,nextMove);
}
nextMove();
}
function runMove(moveMs,onDone){
if(!runningNow()||phase!=='shuffle')return;
var pairs=pickPairs(shellCount);
var W=stageEl.clientWidth||420,H=stageEl.clientHeight||300;
var movers=[];
for(var i=0;i<pairs.length;i++){
var a=shells[pairs[i][0]],b=shells[pairs[i][1]];
var c=ctrlPts(a.x,a.y,b.x,b.y,W,H);
movers.push({a:a,b:b,ax:a.x,ay:a.y,bx:b.x,by:b.y,cax:c.ax,cay:c.ay,cbx:c.bx,cby:c.by});
}
sMove();
var t0=nowT(),done=false;
function applyEnd(){
for(var k=0;k<movers.length;k++){
var m=movers[k],ta=m.b.slot,tb=m.a.slot;
m.a.slot=ta;m.b.slot=tb;
place(m.a,slots[ta][0],slots[ta][1]);
place(m.b,slots[tb][0],slots[tb][1]);
m.a.el.setAttribute('data-slot',String(ta));
m.b.el.setAttribute('data-slot',String(tb));
}
}
function frame(){
moveRaf=0;
if(!runningNow()||phase!=='shuffle')return;
var f=(nowT()-t0)/moveMs;if(f>1)f=1;
if(reduceMotion){
if(f>=0.5&&!done){done=true;applyEnd();}
}else{
var u=f*f*(3-2*f),w=1-u;
for(var k=0;k<movers.length;k++){
var m=movers[k];
place(m.a,w*w*m.ax+2*w*u*m.cax+u*u*m.bx,w*w*m.ay+2*w*u*m.cay+u*u*m.by);
place(m.b,w*w*m.bx+2*w*u*m.cbx+u*u*m.ax,w*w*m.by+2*w*u*m.cby+u*u*m.ay);
}
}
if(f<1){moveRaf=raf(frame);}
else{
if(!done){done=true;applyEnd();}
onDone();
}
}
moveRaf=raf(frame);
}
function endShuffle(){
if(!runningNow())return;
phase='settle';rootEl.setAttribute('data-phase','settle');
later(function(){
if(!runningNow()||phase!=='settle')return;
phase='choose';rootEl.setAttribute('data-phase','choose');
setBanner('choose','어디에 있을까?');
lockShells(false);
},SETTLE_MS);
}
function handlePick(idx){
if(!runningNow())return;
if(nowT()-startedAt>=dur){finish();return;}
if(phase!=='choose')return;
var t=nowT();
if(t<lockUntil)return;
var chosen=null;
for(var i=0;i<shells.length;i++)if(shells[i].idx===idx)chosen=shells[i];
if(!chosen)return;
lockUntil=t+JUDGE_LOCK_MS;
userActed=true;iA();
lockShells(true);
var starSh=shells[starIdx];
if(chosen.hasStar){
phase='win';rootEl.setAttribute('data-phase','win');
combo++;if(combo>maxCombo)maxCombo=combo;
correct++;rounds++;
var gain=100+Math.min(combo-1,10)*20;
baseScore+=gain;updateHud();
chosen.el.classList.add('ss-open','ss-win');
setBanner('win','정답! 별을 찾았어!');
sGood();
floatText('+'+gain,chosen.x,chosen.y-10,true);
sparkle(chosen.x,chosen.y-4);
later(function(){if(runningNow()&&phase==='win')startRound();},WIN_MS);
}else{
phase='miss';rootEl.setAttribute('data-phase','miss');
misses++;combo=0;rounds++;
chosen.el.classList.add('ss-open','ss-bad');
starSh.el.classList.add('ss-open','ss-show');
setBanner('miss','앗! 여기 있었어!');
sMiss();
updateHud();
later(function(){if(runningNow()&&phase==='miss')startRound();},MISS_MS);
}
}

/* ── 입력 ── */
function onStageClick(ev){
if(!runningNow())return;
var t=ev.target;
while(t&&t!==stageEl){
if(t.nodeType===1&&t.classList&&t.classList.contains('ss-shell')){
var idx=Number(t.getAttribute('data-idx'));
if(isFinite(idx))handlePick(idx);
return;
}
t=t.parentNode;
}
}
function onKey(e){
if(!runningNow())return;
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
var k=e.key;
if(typeof k!=='string'||k.length!==1||k<'1'||k>'4')return;
if(isType(e.target)||isType(document.activeElement))return;
e.preventDefault();
userActed=true;iA();
handlePick(Number(k)-1);
}
function onUnlock(){if(destroyed)return;userActed=true;iA();}
function stopP(ev){ev.stopPropagation();}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted){iA();sweep('sine',783.99,783.99,0.1,0.1,0);}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
stageEl.removeEventListener('click',onStageClick,false);
rootEl.removeEventListener('pointerdown',onUnlock,false);
muteBtn.removeEventListener('click',onMute,false);
muteBtn.removeEventListener('pointerdown',stopP,false);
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
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),rounds:rounds,correct:correct,misses:misses,maxCombo:maxCombo,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','ss-over');
var rc=mk('div','ss-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','ss-restitle',GNAME+' 결과'));
var scEl=mk('div','ss-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','ss-ressum',correct+'판 정답 · 최고 '+maxCombo+'콤보'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','ss-resboost'+(rate?'':' ss-none'),'부스터 +'+pct+'%'));
var noteTxt=(th.mid>1&&th.hi>th.mid)?('완료 '+th.hi+'판 이상 +6% · '+th.mid+'~'+(th.hi-1)+'판 +3% · '+(th.mid-1)+'판 이하 +0%'):('완료 '+th.hi+'판 이상 +6% · 그 외 +0%');
rc.appendChild(mk('div','ss-resnote',noteTxt));
rc.appendChild(mk('div','ss-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','ss-resetc','완료 '+rounds+'판 · 실수 '+misses+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
if(moveRaf){caf(moveRaf);moveRaf=0;}
clearTimers();
detach();
phase='finished';
rootEl.setAttribute('data-phase','finished');
timeFill.style.width='0%';
var rate=boosterFor(rounds,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
sFin();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[shell-shuffle] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(moveRaf){caf(moveRaf);moveRaf=0;}
clearTimers();
detach();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(moveRaf){caf(moveRaf);moveRaf=0;}
clearTimers();
detach();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
cA();
phase='destroyed';
}
function getState(){
var live=runningNow(),rate=boosterFor(rounds,dur);
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,rounds:rounds,round:round,correct:correct,misses:misses,shellCount:shellCount,boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted};
}

stageEl.addEventListener('click',onStageClick,false);
rootEl.addEventListener('pointerdown',onUnlock,false);
muteBtn.addEventListener('click',onMute,false);
muteBtn.addEventListener('pointerdown',stopP,false);
document.addEventListener('keydown',onKey,false);
updateHud();
setBanner('reveal','별을 기억해!');
rafId=raf(tick);
startRound();
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var ShellShuffleGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.ShellShuffleGame=ShellShuffleGame;
if(typeof module!=='undefined'&&module.exports)module.exports=ShellShuffleGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
