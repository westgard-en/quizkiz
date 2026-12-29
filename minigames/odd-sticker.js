'use strict';
/*!
 * 하나만 다른 그림! (odd-sticker) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.OddStickerGame = { id:'odd-sticker', name:'하나만 다른 그림!', emoji:'🐾', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 1회
 *   (score, { cleared, combo, maxCombo, hits, misses, durationMs, score, booster, boosterPct }) · stop()/destroy() 는 onFinish 없음
 * · 1~3판 2×2(4장) / 4판~ 2×3(6장) · 15종 오리지널 스티커 도안 · 색이 아닌 모양·방향·개수 차이만
 * · 직전 판과 같은 도안·같은 정답 위치 연속 금지 · 기본/변형(A/B) 방향 랜덤
 * · 정답: 빨간 ✓ 도장 · combo++ · 100 + min(combo,5)*20점 → 0.18초 뒤 다음 판
 * · 오답: 그 카드만 흔들림 + 붉은 테두리 · 0.25초 입력 잠금 · misses++ · combo=0 (현재 판 유지)
 * · 부스터 기준: 6판↑ +6% / 3~5판 +3% / 2판↓ +0%
 */
(function(root){
'use strict';
var GAME_ID='odd-sticker',GAME_NAME='하나만 다른 그림!',GAME_EMOJI='🐾',STYLE_ATTR='data-qk-style',STYLE_VALUE='odd-sticker';
var DEFAULT_MS=10000,LOW_MS=3000,SMALL_ROUNDS=3,SMALL_COUNT=4,BIG_COUNT=6;
var NEXT_DELAY=180,GUARD_MS=250,WRONG_ANIM_MS=320;
var BASE_POINTS=100,COMBO_BONUS=20,COMBO_CAP=5;
var SPARK=['#ffd36b','#ff9c8a','#9fe6bd','#8fc7f0','#f6b0d0','#ffe98a'];
function randInt(n){return Math.floor(Math.random()*n);}

/* ==== DESIGNS:BEGIN ==== */
var SVG_NS='http://www.w3.org/2000/svg';
function svN(tag,a,parent){
var n=document.createElementNS(SVG_NS,tag);
if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));
if(parent)parent.appendChild(n);
return n;
}
function ST(n,f,s,w,t){n.setAttribute('fill',f||'none');if(s){n.setAttribute('stroke',s);n.setAttribute('stroke-width',String(w||3.5));}if(t)n.setAttribute('transform',t);return n;}
function P(g,d,f,s,w,t){return ST(svN('path',{d:d},g),f,s,w,t);}
function E(g,cx,cy,rx,ry,f,s,w,t){return ST(svN('ellipse',{cx:cx,cy:cy,rx:rx,ry:ry},g),f,s,w,t);}
function C(g,cx,cy,r,f,s,w,t){return ST(svN('circle',{cx:cx,cy:cy,r:r},g),f,s,w,t);}
function R(g,x,y,w,h,rx,f,s,sw){return ST(svN('rect',{x:x,y:y,width:w,height:h,rx:rx},g),f,s,sw);}
function GX(g,t){return svN('g',{transform:t},g);}

function dCat(g,v){
var O='#8a5626',F='#f5b25c',W=3.6,D='#b96e20';
P(g,'M22 44 L16 10 L44 28 Z',F,O,W);
if(v)P(g,'M80 44 L56 28 L86 20 Q95 25 88 41 Z',F,O,W);
else P(g,'M78 44 L84 10 L56 28 Z',F,O,W);
P(g,'M26 38 L21 18 L38 27 Z','#f7c9a8');
if(v)P(g,'M79 39 L85 25 L68 30 Z','#f7c9a8');
else P(g,'M74 38 L79 18 L62 27 Z','#f7c9a8');
E(g,50,56,30,26,F,O,W);
P(g,'M41 37 L39 47 M50 35 L50 46 M59 37 L61 47',null,D,W);
P(g,'M24 53 L33 56 M26 63 L35 64',null,D,3.2);
P(g,'M76 53 L67 56 M74 63 L65 64',null,D,3.2);
C(g,39,55,3.6,'#3c2a1e');C(g,61,55,3.6,'#3c2a1e');
C(g,40.2,53.8,1.2,'#fff');C(g,62.2,53.8,1.2,'#fff');
P(g,'M46 61 L54 61 L50 65 Z','#e8837c',O,2);
P(g,'M50 65 Q50 71 44 70 M50 65 Q50 71 56 70',null,'#3c2a1e',2.8);
if(v){
P(g,'M22 60 L6 56 M22 66 L5 66 M22 72 L6 76',null,O,2.4);
P(g,'M78 60 L94 56 M78 66 L95 66 M78 72 L94 76',null,O,2.4);
}else{
P(g,'M22 63 L6 60 M22 69 L6 72',null,O,2.4);
P(g,'M78 63 L94 60 M78 69 L94 72',null,O,2.4);
}
}
function dBear(g,v){
var O='#5e3a1c',F='#b07a45',W=3.6;
C(g,25,24,10.5,F,O,W);C(g,75,24,10.5,F,O,W);
C(g,25,24,5.5,'#e0b487');C(g,75,24,5.5,'#e0b487');
C(g,50,47,27,F,O,W);
E(g,50,58,15,11,'#e8c79c');
C(g,39,46,3.6,'#3a2514');C(g,61,46,3.6,'#3a2514');
C(g,40.2,44.8,1.1,'#fff');C(g,62.2,44.8,1.1,'#fff');
E(g,50,54,4.4,3.2,'#3a2514');
P(g,'M50 57 Q50 63 45 63 M50 57 Q50 63 55 63',null,'#3a2514',2.6);
if(v){
P(g,'M50 83 L30 73 L30 93 Z','#e2574c','#8e2f28',3.2);
P(g,'M50 83 L70 73 L70 93 Z','#e2574c','#8e2f28',3.2);
C(g,50,83,5.2,'#e2574c','#8e2f28',3.2);
}
}
function dFrog(g,v){
var O='#3f7a2e',F='#7fc45e',W=3.6;
E(g,50,56,34,27,F,O,W);
C(g,32,30,13,F,O,W);C(g,68,30,13,F,O,W);
C(g,32,30,8,'#fff');C(g,68,30,8,'#fff');
C(g,32,31,3.6,'#241d12');C(g,68,31,3.6,'#241d12');
C(g,33.2,29.6,1.2,'#fff');C(g,69.2,29.6,1.2,'#fff');
C(g,44,49,1.9,O);C(g,56,49,1.9,O);
if(v){P(g,'M24 60 Q50 86 76 60 Z','#7a2f2a',O,W);E(g,50,68,8,3.6,'#f28b8b');}
else P(g,'M26 64 L74 64',null,O,4.6);
}
function dPenguin(g,v){
var O='#1c2732',F='#33414f',W=3.6;
E(g,26,58,9,19,F,O,W);E(g,74,58,9,19,F,O,W);
E(g,50,55,26,31,F,O,W);
E(g,50,62,18,21,'#fffdf5');
E(g,50,41,16,13,'#fffdf5');
C(g,43,39,2.9,'#1c2732');C(g,57,39,2.9,'#1c2732');
if(v)P(g,'M56 46 L80 51 L56 56 Z','#f6a23c','#a85d18',3);
else P(g,'M44 46 L20 51 L44 56 Z','#f6a23c','#a85d18',3);
E(g,38,85,8,4,'#f6a23c','#a85d18',3);E(g,62,85,8,4,'#f6a23c','#a85d18',3);
}
function dOwl(g,v){
var O='#5e3f22',F='#a97848',W=3.6;
P(g,'M29 34 L23 12 L43 24 Z',F,O,W);
P(g,'M71 34 L77 12 L57 24 Z',F,O,W);
E(g,50,54,27,31,F,O,W);
E(g,50,68,17,15,'#ecd3ac');
P(g,'M42 62 L50 68 L58 62 M42 70 L50 76 L58 70',null,'#b5875a',3.2);
C(g,38,44,9.5,'#fff',O,3.2);C(g,38,44,4.2,'#2f2216');
if(v)P(g,'M53 45 Q61 37 69 45',null,O,3.6);
else{C(g,62,44,9.5,'#fff',O,3.2);C(g,62,44,4.2,'#2f2216');}
P(g,'M50 49 L43 58 L57 58 Z','#f2a23c','#9a5a1c',2.8);
E(g,40,86,7,3.6,'#f2a23c','#9a5a1c',3);E(g,60,86,7,3.6,'#f2a23c','#9a5a1c',3);
}
function dHouse(g,v){
var O='#7a4526',W=3.6;
if(v)R(g,62,14,11,30,1,'#c25b44',O,3.4);
else R(g,27,14,11,30,1,'#c25b44',O,3.4);
R(g,26,50,48,36,3,'#f6dfc0',O,W);
P(g,'M16 53 L50 20 L84 53 Z','#d4684f','#7a3428',W);
P(g,'M43 86 L43 66 Q43 62 47 62 L53 62 Q57 62 57 66 L57 86 Z','#9a6a3d','#6b4424',3.2);
C(g,54,74,1.8,'#f2d38b');
R(g,31,58,10,10,2,'#cfe9f5',O,2.8);
P(g,'M36 58 L36 68 M31 63 L41 63',null,O,2.2);
P(g,'M60 60 L70 60 M62 70 L72 70 M60 78 L68 78 M30 80 L38 80',null,'#cfa678',2.6);
P(g,'M10 86 L90 86',null,O,3.4);
}
function dCupcake(g,v){
var O='#8f5450',W=3.6;
P(g,'M30 58 L70 58 L64 87 L36 87 Z','#f2b6a0',O,W);
P(g,'M40 58 L42 87 M50 58 L50 87 M60 58 L58 87',null,'#c47f76',2.8);
E(g,50,54,24,10,'#fde9d4','#b78d63',W);
E(g,50,44,18,9,'#fde9d4','#b78d63',W);
E(g,50,34,12,8,'#fde9d4','#b78d63',W);
if(!v){
P(g,'M50 9 C59 9 64 18 61 26 C58 32 53 34 50 34 C47 34 42 32 39 26 C36 18 41 9 50 9 Z','#e5565a','#932b31',3);
P(g,'M50 9 L42 5 M50 9 L50 3 M50 9 L58 5',null,'#3f8a3c',3.4);
C(g,45,18,1.4,'#ffe9a8');C(g,55,18,1.4,'#ffe9a8');C(g,50,25,1.4,'#ffe9a8');
}
}
function dUmbrella(g,v){
var O='#8a4f2a',W=3.6;
if(v)P(g,'M50 12 L50 78 C50 90 66 92 66 79',null,O,5.2);
else P(g,'M50 12 L50 78 C50 90 34 92 34 79',null,O,5.2);
P(g,'M10 54 Q18 60 26 54 Q34 60 42 54 Q50 60 58 54 Q66 60 74 54 Q82 60 90 54 C90 30 72 12 50 12 C28 12 10 30 10 54 Z','#f6b26b','#8a4f2a',W);
P(g,'M50 14 L50 55',null,'#fff6e2',6);
P(g,'M31 17 C22 29 19 42 19 55',null,'#fff6e2',6);
P(g,'M69 17 C78 29 81 42 81 55',null,'#fff6e2',6);
P(g,'M50 12 L50 5',null,O,4);
}
function dClock(g,v){
var O='#2f6f66',W=3.6,B='#f2b24c',BO='#8a5a1c';
P(g,'M34 80 L27 90 M66 80 L73 90',null,O,5);
C(g,29,26,11,B,BO,3.4);C(g,71,26,11,B,BO,3.4);
C(g,50,56,29,'#9fdccd',O,W);
C(g,50,56,21,'#fffdf4',O,2.8);
P(g,'M50 36 L50 41 M70 56 L65 56 M50 76 L50 71 M30 56 L35 56',null,O,3);
P(g,'M50 56 L50 39',null,O,4.2);
if(v)P(g,'M50 56 L36 56',null,O,5.6);
else P(g,'M50 56 L64 56',null,O,5.6);
C(g,50,56,3.6,O);
C(g,50,17,4.5,B,BO,3);
}
function dCactus(g,v){
var O='#2f6b2a',F='#7fbf6a',W=3.6,PW='#7a4527',PF='#e6965f';
R(g,41,26,18,42,9,F,O,W);
P(g,'M59 52 H67 V35',null,O,12.5);P(g,'M59 52 H67 V35',null,F,6.5);
if(v){P(g,'M41 60 H32 V42',null,O,12.5);P(g,'M41 60 H32 V42',null,F,6.5);}
P(g,'M41 32 L36 31 M41 40 L36 39 M59 32 L64 31 M59 46 L64 45',null,O,2.8);
C(g,50,21,6.5,'#f4a7c1','#a04b6b',2.8);C(g,50,21,2.2,'#ffe27a');
R(g,25,61,50,10,4,PF,PW,W);
P(g,'M31 71 L69 71 L64 92 L36 92 Z',PF,PW,W);
P(g,'M40 77 L43 88 M60 77 L57 88',null,'#b5673f',2.8);
}
function dCar(g,v){
var O='#8a3a2e',F='#ee7f6e',W=3.6;
E(g,50,84,36,3.5,'#00000012');
P(g,'M10 64 L10 52 Q10 45 19 45 L29 45 L37 31 Q40 26 46 26 L64 26 Q70 26 74 33 L80 45 Q90 47 90 58 L90 64 Q90 69 85 69 L15 69 Q10 69 10 64 Z',F,O,W);
if(v){
P(g,'M40 49 L45 34 Q46 32 49 32 L54 32 L54 49 Z','#cfeeff',O,3);
P(g,'M59 49 L59 32 L63 32 Q66 32 68 36 L73 49 Z','#cfeeff',O,3);
}else{
P(g,'M40 49 L45 34 Q46 32 49 32 L64 32 Q67 32 69 36 L74 49 Z','#cfeeff',O,3);
}
C(g,85,55,3.2,'#fff2b0',O,2.4);
P(g,'M12 60 L22 60',null,O,2.6);
C(g,30,69,11,'#45362e','#241b16',3.4);C(g,70,69,11,'#45362e','#241b16',3.4);
C(g,30,69,4.4,'#f6e7c8');C(g,70,69,4.4,'#f6e7c8');
}
function dBoat(g,v){
var O='#7a4522',F='#d98b52',W=3.6;
P(g,'M50 70 L50 16',null,O,4.6);
if(v)P(g,'M52 20 C66 34 74 50 78 64 L52 64 Z','#fff3df','#8a6034',3.6);
else P(g,'M48 20 C34 34 26 50 22 64 L48 64 Z','#fff3df','#8a6034',3.6);
if(v)P(g,'M50 16 L38 20 L50 24 Z','#ee7f6e',O,2.6);
else P(g,'M50 16 L62 20 L50 24 Z','#ee7f6e',O,2.6);
P(g,'M18 70 L82 70 L70 85 L30 85 Z',F,O,W);
P(g,'M8 93 Q18 87 28 93 T48 93 T68 93 T88 93',null,'#5aa7cf',4);
}
function dLeaf(g,v){
var O='#3d7029',F='#8fc66b',W=3.6;
if(v)P(g,'M50 82 C50 90 58 95 66 91',null,O,4.6);
else P(g,'M50 82 C50 90 42 95 34 91',null,O,4.6);
P(g,'M50 8 C70 22 78 44 70 64 C64 76 56 80 50 82 C44 80 36 76 30 64 C22 44 30 22 50 8 Z',F,O,W);
P(g,'M50 82 L50 16',null,O,3.4);
if(v)P(g,'M50 68 L39 60 M50 54 L37 46 M50 40 L39 32 M50 68 L61 60 M50 54 L63 46 M50 40 L61 32',null,O,3);
else P(g,'M50 58 L36 50 M50 42 L37 34 M50 58 L64 50 M50 42 L63 34',null,O,3);
}
function dCloud(g,v){
var O='#4a7fa6',F='#cfe6f7',W=3.6;
P(g,'M28 64 C14 64 12 48 24 44 C24 30 42 24 52 32 C60 20 80 24 82 40 C94 40 96 58 82 64 Z',F,O,W);
P(g,'M35 48 Q40 43 45 48 M55 48 Q60 43 65 48',null,O,3);
P(g,'M45 55 Q50 60 55 55',null,O,3);
if(!v){
P(g,'M36 70 C42 77 42 85 36 88 C30 85 30 77 36 70 Z','#5fa8d3','#2f6f96',2.8);
P(g,'M64 70 C70 77 70 85 64 88 C58 85 58 77 64 70 Z','#5fa8d3','#2f6f96',2.8);
}
}
function dPencil(g,v){
var O='#7a501c',F='#f3c35a',W=3.4;
var t=v?GX(g,'rotate(180 50 50)'):g;
R(t,38,4,24,11,4,'#f08a9a','#8a3a48',3.2);
R(t,38,15,24,9,1,'#c9ced6','#5f6773',3);
R(t,38,24,24,46,2,F,O,W);
P(t,'M44.5 24 L44.5 70 M55.5 24 L55.5 70',null,'#c9922a',2.8);
P(t,'M38 70 L62 70 L50 92 Z','#f0d3a2',O,W);
P(t,'M45.5 83 L54.5 83 L50 92 Z','#3f3f3f','#2b2b2b',2.4);
}
var DESIGNS=[
{id:'cat',name:'치즈 태비 고양이',diff:'귀 접힘 + 수염 2줄 ↔ 3줄'},
{id:'bear',name:'갈색 아기 곰',diff:'나비넥타이 없음 ↔ 있음'},
{id:'frog',name:'개구리',diff:'일자 입 ↔ 활짝 웃는 입'},
{id:'penguin',name:'펭귄',diff:'부리 왼쪽 ↔ 오른쪽'},
{id:'owl',name:'부엉이',diff:'두 눈 ↔ 한쪽 눈 감음'},
{id:'house',name:'작은 벽돌집',diff:'굴뚝 왼쪽 ↔ 오른쪽'},
{id:'cupcake',name:'딸기 컵케이크',diff:'딸기 있음 ↔ 없음'},
{id:'umbrella',name:'줄무늬 우산',diff:'손잡이 왼쪽 ↔ 오른쪽'},
{id:'clock',name:'탁상 알람시계',diff:'바늘 3시 ↔ 9시'},
{id:'cactus',name:'화분 선인장',diff:'옆 팔 1개 ↔ 2개'},
{id:'car',name:'꼬마 자동차',diff:'창문 1칸 ↔ 2칸'},
{id:'boat',name:'돛단배',diff:'돛 왼쪽 ↔ 오른쪽'},
{id:'leaf',name:'나뭇잎',diff:'잎맥 2쌍 ↔ 3쌍 + 줄기 굽음'},
{id:'cloud',name:'구름',diff:'빗방울 있음 ↔ 없음'},
{id:'pencil',name:'나무 연필',diff:'연필 끝 아래 ↔ 위'}
];
var DESIGN_FN={cat:dCat,bear:dBear,frog:dFrog,penguin:dPenguin,owl:dOwl,house:dHouse,cupcake:dCupcake,umbrella:dUmbrella,clock:dClock,cactus:dCactus,car:dCar,boat:dBoat,leaf:dLeaf,cloud:dCloud,pencil:dPencil};
function designSvg(id,variant){
var g=svN('svg',{viewBox:'0 0 100 100'});
g.setAttribute('class','os-svg');g.setAttribute('aria-hidden','true');g.setAttribute('focusable','false');
var fn=DESIGN_FN[id];if(fn)fn(g,variant?1:0);
return g;
}
/* ==== DESIGNS:END ==== */

/* ---------- CSS ---------- */
var CSS_TEXT=`
.os,.os *,.os *::before,.os *::after{box-sizing:border-box}
.os{--ink:#4b3a2a;--soft:#9a7b58;position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:hidden;padding:clamp(5px,1.3vh,13px);color:var(--ink);line-height:1.2;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;background-color:#fbf5e6;background-image:linear-gradient(#c6d8ea70 1.5px,#c6d8ea00 1.5px),linear-gradient(90deg,#c6d8ea70 1.5px,#c6d8ea00 1.5px),radial-gradient(80% 55% at 10% 0%,#fff4d9aa,#fff4d900 65%),radial-gradient(70% 50% at 96% 6%,#ffe6cf88,#ffe6cf00 60%);background-size:20px 20px,20px 20px,auto,auto}
.os-card{position:relative;margin:auto;width:min(100%,560px);height:100%;min-height:0;display:flex;flex-direction:column;gap:clamp(4px,1vh,8px);padding:clamp(7px,1.5vh,13px) clamp(7px,1.8vw,14px) clamp(5px,1vh,9px);border-radius:22px;background:#fffdf6;border:2px solid #e6d6b8;box-shadow:0 6px 16px #8a6a3a1f,0 2px 0 #e6d6b8}
.os-card::before,.os-card::after{content:"";position:absolute;top:-9px;width:56px;height:18px;border-radius:2px;background:#f6e3a5cc;border-left:1px dashed #cfb26c;border-right:1px dashed #cfb26c;box-shadow:0 1px 1px #8a6a3a22;pointer-events:none;z-index:3}
.os-card::before{left:8%;transform:rotate(-3deg)}
.os-card::after{right:8%;transform:rotate(2.5deg);background:#cfe3b4cc;border-color:#9fbd84}
.os-hud{display:flex;flex-direction:column;gap:clamp(3px,.8vh,6px);flex:0 0 auto}
.os-top{display:flex;align-items:center;gap:6px;min-width:0}
.os-tape{display:inline-flex;align-items:center;gap:3px;min-width:0;padding:3px 10px 4px;border-radius:3px;background:linear-gradient(#f9e7a5,#f1d782);border-left:1.5px dashed #c8a85c;border-right:1.5px dashed #c8a85c;font-size:clamp(11px,1.9vh,15px);font-weight:900;color:#6e4c1c;white-space:nowrap;transform:rotate(-1.5deg);box-shadow:0 2px 0 #c9a85a55}
.os-round{flex:0 0 auto;padding:2px 8px 3px;border-radius:999px;background:#fff3da;border:1.5px solid #e5c99a;font-size:clamp(10px,1.6vh,13px);font-weight:800;color:#9a7b58;white-space:nowrap}
.os-round b{color:#c25b2f;font-size:1.15em}
.os-mute{margin-left:auto;flex:0 0 auto;width:34px;height:34px;padding:0;border:1.5px solid #e2c99c;border-radius:50%;background:#fffdf8;font:inherit;font-size:15px;cursor:pointer;box-shadow:0 2px 0 #e2c99c88}
.os-mute:focus-visible,.os-cell:focus-visible{outline:none}
.os-row{display:flex;align-items:center;gap:clamp(5px,1.4vw,9px)}
.os-stat{display:flex;flex-direction:column;align-items:center;min-width:52px;padding:1px 8px 2px;border-radius:13px;background:#fff8ea;border:1.5px solid #eed9b4;box-shadow:0 2px 0 #e2bd8f66;font-weight:900;font-variant-numeric:tabular-nums}
.os-label{font-size:max(9px,1.15vh);font-weight:800;color:var(--soft)}
.os-score-val{font-size:max(17px,2.6vh);color:#d9552f}
.os-combo-val{font-size:max(15px,2.2vh);color:#8b6444}
.os-combo.is-hot{background:linear-gradient(#ffe9a8,#ffc56b);border-color:#eab75a}
.os-combo.is-hot .os-combo-val{color:#a8420d}
.os-time{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}
.os-time-top{display:flex;align-items:baseline;justify-content:space-between}
.os-time-val{font-size:max(14px,2vh);font-weight:900;font-variant-numeric:tabular-nums}
.os-bar{height:max(8px,1.3vh);margin-top:2px;border-radius:999px;background:#f0dfc4;box-shadow:inset 0 2px 3px #8c5c2e33;overflow:hidden}
.os-bar-fill{width:100%;height:100%;border-radius:999px;transform-origin:left;background:linear-gradient(90deg,#8fdcae,#f6d365 55%,#f7a35c)}
.os-time.is-low .os-time-val{color:#d63d22}
.os-time.is-low .os-bar-fill{background:linear-gradient(90deg,#ffb067,#f26d5b)}
.os-stage{position:relative;flex:1 1 auto;min-height:0;min-width:0;display:flex;align-items:center;justify-content:center}
.os-board{display:grid;justify-content:center;align-content:center;gap:12px}
.os-cell{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-width:0;min-height:0;padding:2px;margin:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
.os-stick{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:27%;background:radial-gradient(90% 80% at 32% 22%,#fffefb,#fff7e6);border:clamp(4px,1.1vw,7px) solid #fff;box-shadow:0 0 0 1.5px #e2d3b8,0 5px 0 #d3ba9466,0 10px 16px #8a6a3a2e;transform:rotate(var(--rot,0deg));transition:transform .12s ease,box-shadow .12s ease}
.os-cell:hover .os-stick{transform:rotate(var(--rot,0deg)) translateY(-2px)}
.os-cell:active .os-stick{transform:rotate(var(--rot,0deg)) scale(.96)}
.os-cell:focus-visible .os-stick{box-shadow:0 0 0 4px #f2a34a,0 0 0 1.5px #e2d3b8,0 8px 16px #8a6a3a33}
.os-num{position:absolute;left:-5%;top:-5%;z-index:2;width:clamp(22px,20%,32px);height:clamp(22px,20%,32px);display:flex;align-items:center;justify-content:center;border-radius:50%;background:#fff4d6;border:2.5px solid #c9a15f;color:#7a5a2a;font-weight:900;font-size:clamp(12px,2.3vh,17px);font-variant-numeric:tabular-nums;box-shadow:0 2px 0 #c9a15f66;transform:rotate(calc(var(--rot,0deg) * -1))}
.os-art{display:block;width:92%;height:92%;pointer-events:none}
.os-svg{display:block;width:100%;height:100%}
.os-svg *{stroke-linejoin:round;stroke-linecap:round}
.os-stamp{position:absolute;inset:3%;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:50%;border:clamp(4px,.65vw,6px) solid #e5382b;box-shadow:inset 0 0 0 clamp(2px,.3vw,3px) #fffdf7,inset 0 0 0 clamp(4px,.55vw,5.5px) #e5382b;background:#fffdf7e8;color:#e5382b;font-weight:900;line-height:1;pointer-events:none;animation:os-stamp .18s cubic-bezier(.2,1.4,.4,1) both}
.os-stamp-mark{font-size:clamp(36px,9.5vh,68px);font-weight:900;line-height:.86}
.os-stamp-gain{font-size:clamp(13px,2.1vh,19px);font-weight:900;letter-spacing:-.01em;margin-top:1px}
.os-cell.is-wrong .os-stick{animation:os-shake .28s ease;border-color:#ffd0c4;box-shadow:0 0 0 3.5px #ef5a44,0 6px 12px #ef5a4433;background:radial-gradient(90% 80% at 32% 22%,#fff7f4,#ffe7e0)}
.os-fx{position:absolute;inset:0;z-index:6;pointer-events:none}
.os-spark{position:absolute;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:var(--c);animation:os-burst .62s cubic-bezier(.2,.7,.3,1) both}
.os-foot{flex:0 0 auto;text-align:center;font-size:max(10px,1.35vh);font-weight:800;color:#a2855f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.os-overlay{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;border-radius:20px;background:#fbf5e6ec}
.os-result{width:min(100%,330px);padding:clamp(14px,2.4vh,22px) 16px;text-align:center;border-radius:24px;border:2px solid #e6c88f;background:#fffdf7;box-shadow:0 8px 0 #d9b47a66}
.os-result-title{font-size:max(13px,1.9vh);font-weight:900;color:#8a6a45}
.os-result-score{margin-top:4px;font-size:max(30px,5.4vh);font-weight:900;color:#d9552f;font-variant-numeric:tabular-nums;line-height:1.1}
.os-result-score small{font-size:.45em;margin-left:3px;color:#a9794f}
.os-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:10px}
.os-result-cell{padding:5px 4px 6px;border-radius:13px;background:#fff8ea;border:1.5px solid #ecd2a5}
.os-result-cell small{display:block;font-size:max(9px,1.2vh);color:var(--soft);font-weight:800}
.os-result-cell b{display:block;margin-top:1px;font-size:max(16px,2.4vh);font-weight:900;font-variant-numeric:tabular-nums;color:#6b4a2f}
.os-result-line{margin-top:9px;font-size:max(11px,1.5vh);font-weight:800;color:#9a7b58}
@media (hover:none){.os-khint{display:none}}
@keyframes os-stamp{0%{transform:rotate(-12deg) scale(1.8);opacity:0}60%{transform:rotate(-12deg) scale(.93);opacity:1}100%{transform:rotate(-12deg) scale(1);opacity:1}}
@keyframes os-shake{0%,100%{transform:rotate(var(--rot,0deg)) translateX(0)}20%{transform:rotate(var(--rot,0deg)) translateX(-5px)}40%{transform:rotate(var(--rot,0deg)) translateX(5px)}60%{transform:rotate(var(--rot,0deg)) translateX(-4px)}80%{transform:rotate(var(--rot,0deg)) translateX(3px)}}
@keyframes os-burst{0%{transform:translate(0,0) scale(.6);opacity:1}70%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.4);opacity:0}}
@media (prefers-reduced-motion:reduce){.os-cell.is-wrong .os-stick,.os-stamp{animation:none}.os-spark{display:none}.os-stick,.os-cell:hover .os-stick{transition:none}}
`;

/* ---------- DOM helpers ---------- */
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function add(parent){for(var i=1;i<arguments.length;i++)if(arguments[i])parent.appendChild(arguments[i]);return parent;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function ensureStyle(){
if(document.querySelector('style['+STYLE_ATTR+'="'+STYLE_VALUE+'"]'))return;
var st=mk('style');st.setAttribute(STYLE_ATTR,STYLE_VALUE);st.textContent=CSS_TEXT;
(document.head||document.documentElement).appendChild(st);
}
function nowMs(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function reducedMotion(){try{return !!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion:reduce)').matches);}catch(e){return false;}}
function boosterOf(cleared){if(cleared>=6)return{booster:'super',boosterPct:6};if(cleared>=3)return{booster:'normal',boosterPct:3};return{booster:'none',boosterPct:0};}
function noopController(){
var idle=function(){return{id:GAME_ID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,cleared:0,combo:0,maxCombo:0,hits:0,misses:0,durationMs:DEFAULT_MS,timeLeftMs:0,muted:false,round:0,cardCount:0,rows:0,design:null,designName:null,baseVariant:null,oddVariant:null,oddIndex:-1,variants:[],locked:false};};
return{stop:idle,destroy:idle,getState:idle};
}

/* ---------- start(container, options) ---------- */
function start(container,options){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[odd-sticker] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopController();
}
options=options||{};
var dur=(typeof options.durationMs==='number'&&isFinite(options.durationMs)&&options.durationMs>0)?options.durationMs:DEFAULT_MS;
var finishCb=typeof options.onFinish==='function'?options.onFinish:null;
var score=0,cleared=0,combo=0,maxCombo=0,hits=0,misses=0;
var phase='playing',running=true,finished=false,stopped=false,destroyed=false,muted=false;
var startedAt=nowMs(),rafId=0,pending=new Set(),actx=null,ro=null;
var cells=[],roundData=null,round=0,prevDesign=null,prevOdd=-1,locked=false,guardUntil=0;
function later(fn,ms){var id=setTimeout(function(){pending.delete(id);if(!destroyed&&!stopped&&running)fn();},ms);pending.add(id);return id;}
function removeLater(node,ms){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},ms);}
ensureStyle();

/* DOM 구조 */
var rootEl=mk('div','os');
rootEl.setAttribute('data-qk-game',GAME_ID);rootEl.setAttribute('role','group');rootEl.setAttribute('aria-label',GAME_NAME+' 미니게임');
var card=mk('div','os-card');
var tape=mk('span','os-tape',GAME_EMOJI+' 하나만 다른 그림!');
var roundV=mk('b',null,'1');
var roundEl=add(mk('span','os-round'),roundV,mk('span',null,'판'));
var mute=mk('button','os-mute','🔊');mute.type='button';mute.setAttribute('aria-label','소리 끄기');mute.setAttribute('aria-pressed','false');
var topRow=add(mk('div','os-top'),tape,roundEl,mute);
var scoreV=mk('span','os-score-val','0');
var scoreBox=add(mk('div','os-stat os-score'),mk('span','os-label','점수'),scoreV);
var comboV=mk('span','os-combo-val','0');
var comboBox=add(mk('div','os-stat os-combo'),mk('span','os-label','콤보'),comboV);
var timeV=mk('span','os-time-val',(dur/1000).toFixed(1)),fill=mk('div','os-bar-fill');
var timeWrap=add(mk('div','os-time'),add(mk('div','os-time-top'),mk('span','os-label','남은 시간'),timeV),add(mk('div','os-bar'),fill));
var hud=add(mk('div','os-hud'),topRow,add(mk('div','os-row'),scoreBox,comboBox,timeWrap));
var board=mk('div','os-board');board.setAttribute('role','group');board.setAttribute('aria-label','스티커 판');
var fx=mk('div','os-fx');fx.setAttribute('aria-hidden','true');
var stage=add(mk('div','os-stage'),board,fx);
var foot=add(mk('div','os-foot'),mk('span',null,'👆 다른 스티커 1장을 누르세요! '),mk('span','os-khint','(숫자키 1~6)'));
add(card,hud,stage,foot);rootEl.appendChild(card);

/* 판 크기 계산 */
function layout(){
if(!roundData)return;
var sw=stage.clientWidth,sh=stage.clientHeight;
if(sw<20||sh<20)return;
var gap=Math.max(8,Math.min(16,Math.round(sw*0.032)));
var cell=Math.floor(Math.min((sw-gap)/2,(sh-gap*(roundData.rows-1))/roundData.rows));
if(cell<40)cell=40;
board.style.gap=gap+'px';
board.style.gridTemplateColumns='repeat(2,'+cell+'px)';
board.style.gridAutoRows=cell+'px';
}

/* 판 구성 */
function pickDesign(excludeId){
var pool=[],i;
for(i=0;i<DESIGNS.length;i++)if(DESIGNS[i].id!==excludeId)pool.push(DESIGNS[i]);
return pool[randInt(pool.length)];
}
function buildRoundData(roundNo){
var small=roundNo<=SMALL_ROUNDS,count=small?SMALL_COUNT:BIG_COUNT,rows=small?2:3;
var design=pickDesign(prevDesign);
var odd=randInt(count);
if(count>1&&odd===prevOdd)odd=(odd+1+randInt(count-1))%count;
var base=randInt(2),oddVar=1-base,variants=[],i;
for(i=0;i<count;i++)variants.push(i===odd?oddVar:base);
return{round:roundNo,design:design.id,name:design.name,count:count,rows:rows,base:base,oddIndex:odd,oddVariant:oddVar,variants:variants};
}
function buildBoard(){
clear(board);cells=[];
var n=roundData.count,rots=[-2,-1,1.5,0.5,2.2,-1.6];
for(var i=0;i<n;i++){
var btn=mk('button','os-cell');btn.type='button';btn.setAttribute('data-idx',String(i));
btn.setAttribute('aria-label',(i+1)+'번 스티커 · '+roundData.name);
var stick=mk('span','os-stick');stick.style.setProperty('--rot',rots[(i+roundData.round)%rots.length].toFixed(1)+'deg');
var num=mk('span','os-num',String(i+1));num.setAttribute('aria-hidden','true');
var art=mk('span','os-art');art.setAttribute('aria-hidden','true');art.appendChild(designSvg(roundData.design,roundData.variants[i]));
add(stick,num,art);btn.appendChild(stick);
btn.addEventListener('click',(function(idx){return function(){onPick(idx);};})(i));
cells.push(btn);board.appendChild(btn);
}
board.setAttribute('data-count',String(n));
layout();
}
function startRound(roundNo){
roundData=buildRoundData(roundNo);
prevDesign=roundData.design;prevOdd=roundData.oddIndex;
roundV.textContent=String(roundNo);
buildBoard();
locked=false;guardUntil=0;
}

/* HUD · 타이머 */
function updateHud(){scoreV.textContent=String(score);comboV.textContent=String(combo);comboBox.classList.toggle('is-hot',combo>=2);}
function remaining(){var r=dur-(nowMs()-startedAt);return r>0?r:0;}
function setTimer(rem){
timeV.textContent=(Math.max(0,rem)/1000).toFixed(1);
fill.style.transform='scaleX('+Math.max(0,Math.min(1,rem/dur))+')';
timeWrap.classList.toggle('is-low',running&&rem<=LOW_MS);
}

/* 오디오 (첫 제스처 후 lazy 초기화, 실패 시 무음) */
function initAudio(){
if(muted)return;
try{
if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}
if(actx.state==='suspended'&&actx.resume){var p=actx.resume();if(p&&p.catch)p.catch(function(){});}
}catch(e){actx=null;}
}
function tone(o){
if(muted||!actx)return;
try{
var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),g=c.createGain();
osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);
if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);
g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(o.vol||0.15,t0+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);
osc.connect(g);g.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);
}catch(e){}
}
function sfxStamp(n){
var b=740+Math.min(n,5)*60;
tone({from:230,to:95,dur:0.12,type:'sine',vol:0.2});
tone({from:b,to:b*1.5,dur:0.09,type:'triangle',vol:0.13,delay:0.025});
tone({from:b*2,dur:0.08,type:'sine',vol:0.06,delay:0.06});
}
function sfxMiss(){tone({from:210,to:150,dur:0.1,type:'square',vol:0.05});tone({from:140,to:110,dur:0.14,type:'triangle',vol:0.1});}
function sfxFinish(){
var notes=[523.25,659.25,783.99,1046.5];
for(var i=0;i<notes.length;i++)tone({from:notes[i],dur:0.16,type:'triangle',vol:0.1,delay:i*0.1});
tone({from:261.63,dur:0.5,type:'sine',vol:0.07,delay:0.05});
}

/* 연출 */
function showStamp(btn,gain){
var stick=btn.querySelector('.os-stick');
if(!stick)return;
var s=mk('span','os-stamp');s.setAttribute('aria-hidden','true');
add(s,mk('span','os-stamp-mark','✓'),mk('span','os-stamp-gain','+'+gain));
stick.appendChild(s);
}
function showBurst(btn){
if(reducedMotion())return;
var sr=stage.getBoundingClientRect(),br=btn.getBoundingClientRect();
var cx=br.left-sr.left+br.width/2,cy=br.top-sr.top+br.height/2;
for(var i=0;i<7;i++){
var ang=Math.random()*6.283,d=br.width*0.34+Math.random()*br.width*0.34,p=mk('span','os-spark');
p.style.left=cx.toFixed(1)+'px';p.style.top=cy.toFixed(1)+'px';
p.style.setProperty('--dx',Math.round(Math.cos(ang)*d)+'px');
p.style.setProperty('--dy',Math.round(Math.sin(ang)*d)+'px');
p.style.setProperty('--c',SPARK[i%SPARK.length]);
fx.appendChild(p);removeLater(p,660);
}
}

/* 게임 진행 */
function onPick(idx){
if(!running||phase!=='playing'||!roundData)return;
if(locked||nowMs()<guardUntil)return;
var btn=cells[idx];if(!btn)return;
initAudio();
if(idx===roundData.oddIndex){
locked=true;
cleared++;combo++;if(combo>maxCombo)maxCombo=combo;hits++;
var gain=BASE_POINTS+Math.min(combo,COMBO_CAP)*COMBO_BONUS;
score+=gain;updateHud();
showStamp(btn,gain);showBurst(btn);sfxStamp(combo);
later(nextRound,NEXT_DELAY);
}else{
misses++;combo=0;updateHud();
guardUntil=nowMs()+GUARD_MS;
btn.classList.remove('is-wrong');void btn.offsetWidth;btn.classList.add('is-wrong');
later(function(){btn.classList.remove('is-wrong');},WRONG_ANIM_MS);
sfxMiss();
}
}
function nextRound(){
if(!running||phase!=='playing'||!locked)return;
round++;startRound(round);
}
function onKey(ev){
if(!running||phase!=='playing'||!roundData)return;
if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
var k=ev.key||'';
if(k.length!==1||k<'1'||k>'6')return;
var d=k.charCodeAt(0)-49;
if(d<0||d>=roundData.count)return;
if(ev.preventDefault)ev.preventDefault();
onPick(d);
}

/* 종료 · 결과 */
function statsOf(){
var b=boosterOf(cleared);
return{cleared:cleared,combo:combo,maxCombo:maxCombo,hits:hits,misses:misses,durationMs:dur,score:score,booster:b.booster,boosterPct:b.boosterPct};
}
function fmtNum(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');}
function metric(label,value){var c=mk('div','os-result-cell');c.appendChild(mk('small',null,label));c.appendChild(mk('b',null,value));return c;}
function showResult(){
var overlay=mk('div','os-overlay'),box=mk('div','os-result');box.setAttribute('role','status');
add(box,mk('div','os-result-title',GAME_EMOJI+' '+GAME_NAME+' 끝!'));
var sl=mk('div','os-result-score',fmtNum(score));sl.appendChild(mk('small',null,'점'));box.appendChild(sl);
var b=boosterOf(cleared),g=mk('div','os-result-grid');
add(g,metric('맞힌 판',cleared+'판'),metric('최대 콤보',maxCombo+'콤보'),metric('명중',hits+'번'),metric('실수',misses+'번'));
box.appendChild(g);
box.appendChild(mk('div','os-result-line','제한시간 '+Math.round(dur/1000)+'초 · 부스터 +'+b.boosterPct+'%'));
overlay.appendChild(box);rootEl.appendChild(overlay);
}
function teardown(){
running=false;
if(rafId){root.cancelAnimationFrame(rafId);rafId=0;}
pending.forEach(function(id){clearTimeout(id);});pending.clear();
mute.removeEventListener('click',toggleMute);
document.removeEventListener('keydown',onKey,false);
root.removeEventListener('resize',layout);
if(ro&&ro.disconnect){try{ro.disconnect();}catch(e){}ro=null;}
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;phase='finished';teardown();
setTimer(0);timeWrap.classList.remove('is-low');showResult();sfxFinish();
var st=statsOf();
if(finishCb){try{finishCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[odd-sticker] onFinish error:',err);}}
}
function tick(){
if(!running)return;
var rem=remaining();
if(rem<=0){setTimer(0);finish();return;}
setTimer(rem);rafId=root.requestAnimationFrame(tick);
}
function stop(){
if(stopped||destroyed)return;
stopped=true;if(phase==='playing')phase='stopped';
teardown();timeWrap.classList.remove('is-low');
}
function destroy(){
if(destroyed)return;
if(!stopped){stopped=true;if(phase==='playing')phase='stopped';}
teardown();destroyed=true;phase='destroyed';
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}
}
function toggleMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
muted=!muted;mute.textContent=muted?'🔇':'🔊';
mute.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');mute.setAttribute('aria-pressed',String(muted));
if(!muted){initAudio();tone({from:660,to:880,dur:0.09,type:'sine',vol:0.08});}
}
function getState(){
return{id:GAME_ID,phase:phase,running:running,finished:finished,stopped:stopped,destroyed:destroyed,
score:score,cleared:cleared,combo:combo,maxCombo:maxCombo,hits:hits,misses:misses,durationMs:dur,
timeLeftMs:(running&&!finished&&!stopped&&!destroyed)?Math.max(0,Math.round(remaining())):0,
muted:muted,round:round,cardCount:roundData?roundData.count:0,rows:roundData?roundData.rows:0,
design:roundData?roundData.design:null,designName:roundData?roundData.name:null,
baseVariant:roundData?roundData.base:null,oddVariant:roundData?roundData.oddVariant:null,
oddIndex:roundData?roundData.oddIndex:-1,variants:roundData?roundData.variants.slice():[],
locked:locked};
}
mute.addEventListener('click',toggleMute);
document.addEventListener('keydown',onKey,false);
root.addEventListener('resize',layout);
if(typeof root.ResizeObserver==='function'){ro=new root.ResizeObserver(function(){if(running&&roundData)layout();});ro.observe(stage);}
container.appendChild(rootEl);
round=1;startRound(1);updateHud();
startedAt=nowMs();setTimer(dur);
rafId=root.requestAnimationFrame(tick);later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}

/* 전역 등록 */
var OddStickerGame={id:GAME_ID,name:GAME_NAME,emoji:GAME_EMOJI,start:start};
if(root)root.OddStickerGame=OddStickerGame;
if(typeof module!=='undefined'&&module.exports)module.exports=OddStickerGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
