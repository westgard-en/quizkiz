'use strict';
/*!
 * 그림자 맞추기! (shadow-match) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.ShadowMatchGame = { id:'shadow-match', name:'🧩 그림자 맞추기!', emoji:'🧩', start } (+ CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op 컨트롤러 · durationMs 비유효 → 10000 (30000/60000 지원)
 * · 자연 종료 시 onFinish(score, stats) 정확히 1회 · stop()/destroy() 0회 · destroy()는 루트 DOM 제거
 * · stats = { score, baseScore, boosterRate, boosterTier, questions, correct, misses, flippedTraps, maxCombo, durationMs }
 *   - boosterRate 0 / 0.03 / 0.06 · boosterTier 'none'|'mid'|'high' · score = baseScore>0 ? round(baseScore×(1+boosterRate)) : 0
 *   - flippedTraps = 좌우 반전 함정 후보를 골라 틀린 횟수 (유사 도안 함정은 getState().similarTraps)
 * · 도안 12종(오리지널 인라인 SVG): 별·하트·고래·우산·로켓·공룡·왕관·사과·열쇠·나비·컵케이크·물뿌리개
 *   - 비대칭 7종(하트·고래·우산·공룡·사과·열쇠·물뿌리개): 좌우 반전 함정 (같은 path에 미러 transform)
 *   - 대칭 5종(별 5↔6각·로켓 창문 1↔2·왕관 뾰족 3↔5·나비 날개끝 뾰족 1↔2·컵케이크 체리 유무): 유사 도안 함정
 *   - 매 문제 후보 4개 = 정답 1 + 함정 1 + 일반 오답 2 · 직전 2문제와 같은 도안 금지 · 후보 4개 중복 금지
 * · 정답 +100 + min(콤보-1, 10)×20 (콤보 가산 상한 콤보 11 = 최대 +200) · 반짝임 120ms · 다음 문제 전환 150ms(30초 90·60초 70)
 * · 오답 흔들림 300ms + 실수+1 + 콤보 0 + 0.3초 잠금(오답 후보 비활성 표시, 같은 문제 유지)
 * · 부스터(10초): 7문제↑ +6% / 4~6 +3% / 3↓ +0% · 30·60초는 ×3·×6 반올림(최소 1)
 * · 조작: 후보 탭/클릭, PC 숫자키 1~4(1=좌상,2=우상,3=좌하,4=우하), Tab 포커스+Enter/Space
 * · 30/60초 확장: 티어1(1~6문제) 반전 함정 50% → 티어2(7문제~) 반전 70%·유사 30%, 전환 시간 단축, 부스터 기준 ×(durationMs/10000)
 */
(function(root){
'use strict';
var GAME_ID='shadow-match',GAME_NAME='🧩 그림자 맞추기!',GAME_EMOJI='🧩';
var STYLE_ATTR='data-qk-style',STYLE_VALUE='shadow-match';
var DEFAULT_MS=10000,LOW_MS=3000;
var BASE_POINTS=100,COMBO_STEP=20,COMBO_CAP=11;
var LOCK_MS=300,NEXT_MS=150,NEXT_30_MS=90,NEXT_60_MS=70;
var BOOST_HI=7,BOOST_MID=4,TIER1_MAX=6;
var SPARK=['#FFD166','#FFE08A','#FFF4D6','#8FD3FF','#FFB86B','#C9A7FF'];
function randInt(n){return Math.floor(Math.random()*n);}
function pick(a){return a[randInt(a.length)];}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=randInt(i+1),t=a[i];a[i]=a[j];a[j]=t;}return a;}

/* ==== DESIGNS:BEGIN ==== */
var SVG_NS='http://www.w3.org/2000/svg';
var SIL_COLOR='#060913',OUTLINE_COLOR='#FFF4D6',HOLE_LIGHT='#FFE08A';
var K=null;
function svN(tag,a,parent){
var n=document.createElementNS(SVG_NS,tag);
if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));
if(parent)parent.appendChild(n);
return n;
}
function ST(n,f,s,w,t){n.setAttribute('fill',f||'none');if(s===undefined)s=K.O;if(s&&s!=='none'){n.setAttribute('stroke',s);n.setAttribute('stroke-width',String(w===undefined?K.W:w));}if(t)n.setAttribute('transform',t);return n;}
function P(g,d,f,s,w,t){return ST(svN('path',{d:d},g),f,s,w,t);}
function E(g,cx,cy,rx,ry,f,s,w,t){return ST(svN('ellipse',{cx:cx,cy:cy,rx:rx,ry:ry},g),f,s,w,t);}
function C(g,cx,cy,r,f,s,w,t){return ST(svN('circle',{cx:cx,cy:cy,r:r},g),f,s,w,t);}
function R(g,x,y,w2,h,rx,f,s,sw){return ST(svN('rect',{x:x,y:y,width:w2,height:h,rx:rx},g),f,s,sw);}
function GX(g,t){return svN('g',{transform:t},g);}
function L(g,d,c,w){return ST(svN('path',{d:d},g),'none',c||K.O,w===undefined?3:w);}

var PAL_SIL={F:SIL_COLOR,S:SIL_COLOR,A:SIL_COLOR,D:SIL_COLOR,O:SIL_COLOR,H:HOLE_LIGHT,W:3.4};
var PAL={
star:{F:'#FFC93C',S:'#FFE28A',A:'#FFF6D0',D:'#7A4E08',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
heart:{F:'#FF5C7A',S:'#FFB3C1',A:'#63D471',D:'#7A1F33',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
whale:{F:'#3B9CFF',S:'#9AD4FF',A:'#FFD166',D:'#14264A',O:OUTLINE_COLOR,H:'#BFE3FF',W:3.4},
umbrella:{F:'#A45CFF',S:'#D8B8FF',A:'#FFD166',D:'#2A1A4A',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
rocket:{F:'#FF6B5E',S:'#FFD9CF',A:'#FFC93C',D:'#5A1F18',O:OUTLINE_COLOR,H:'#BFE3FF',W:3.4},
dino:{F:'#5ECF5A',S:'#B9F2A8',A:'#FFD166',D:'#1E3A1A',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
crown:{F:'#FFC12E',S:'#FFE28A',A:'#FF5C7A',D:'#6B4A08',O:OUTLINE_COLOR,H:'#8FD3FF',W:3.4},
apple:{F:'#FF4D4D',S:'#FFB0B0',A:'#5ECF5A',D:'#5A2A1C',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
key:{F:'#F5B82E',S:'#FFE28A',A:'#FFD166',D:'#6A4A10',O:OUTLINE_COLOR,H:'#BFE3FF',W:3.4},
butterfly:{F:'#D06BFF',S:'#FF9CE0',A:'#FFD166',D:'#3A1B4A',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
cupcake:{F:'#FF8FB1',S:'#F2C46B',A:'#FF4D5E',D:'#7A4A2A',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4},
can:{F:'#2FC7A8',S:'#9BEFD9',A:'#FFD166',D:'#0F4A3E',O:OUTLINE_COLOR,H:'#FFE08A',W:3.4}
};

function dStar(g,v){
if(v)P(g,'M50 11 L61 33.9 L86.4 32 L72 53 L86.4 74 L61 72.1 L50 95 L39 72.1 L13.6 74 L28 53 L13.6 32 L39 33.9 Z',K.F);
else P(g,'M50 11 L60.6 38.4 L89.9 40 L67.1 58.6 L74.7 87 L50 71 L25.3 87 L32.9 58.6 L10.1 40 L39.4 38.4 Z',K.F);
C(g,50,53,6,K.S,'none',0);
}
function dHeart(g){
P(g,'M50 88 C20 68 12 46 24 32 C34 20 46 24 50 36 C54 24 66 20 76 32 C88 46 80 68 50 88 Z',K.F);
L(g,'M30 48 Q32 38 42 36',K.S,4.2);
L(g,'M50 34 Q50 26 53 20',K.D,3.6);
P(g,'M53 22 Q63 11 74 17 Q64 29 53 22 Z',K.A);
}
function dWhale(g){
P(g,'M12 58 C16 42 34 30 52 32 C66 34 76 44 80 54 C84 52 89 45 94 32 C97 46 92 60 82 68 C70 77 44 81 26 73 C18 69 12 64 12 58 Z',K.F);
P(g,'M80 54 Q92 55 97 69 Q85 67 76 61 Z',K.F);
E(g,54,64,14,6,K.S,'none',0);
C(g,27,52,3.6,K.D,'none',0);
L(g,'M18 63 Q26 69 36 65',K.D,2.8);
L(g,'M30 72 Q48 78 66 70',K.S,3);
L(g,'M33 27 Q33 16 24 11',K.S,3.6);
L(g,'M40 26 Q42 18 38 10',K.S,3.2);
}
function dUmbrella(g){
P(g,'M10 54 C10 26 30 10 50 10 C70 10 90 26 90 54 Q80 44 70 54 Q60 44 50 54 Q40 44 30 54 Q20 44 10 54 Z',K.F);
L(g,'M50 12 V50',K.S,3);
L(g,'M31 20 Q24 34 26 48',K.S,2.8);
L(g,'M69 20 Q76 34 74 48',K.S,2.8);
R(g,47.2,50,5.6,34,2.6,K.S);
L(g,'M50 82 Q50 93 39 93 Q30 93 30 85',K.D,6);
C(g,50,9,3.2,K.A);
}
function dRocket(g,v){
P(g,'M50 8 C60 18 66 34 66 50 L66 68 L34 68 L34 50 C34 34 40 18 50 8 Z',K.F);
P(g,'M34 52 L19 79 L34 70 Z',K.S);
P(g,'M66 52 L81 79 L66 70 Z',K.S);
P(g,'M42 68 Q50 92 58 68 Z',K.A);
L(g,'M40 62 H60',K.S,3);
if(v){C(g,50,30,7.5,K.H,'none',0);C(g,50,51,7.5,K.H,'none',0);}
else C(g,50,41,10.5,K.H,'none',0);
}
function dDino(g){
P(g,'M26 60 Q8 58 4 42 Q18 46 32 54 Z',K.F);
E(g,48,60,25,21,K.F);
P(g,'M58 52 L64 24 L84 34 L70 62 Z',K.F);
C(g,76,30,15,K.F);
P(g,'M32 44 L36 32 L42 41 Z',K.S);
P(g,'M42 40 L47 28 L53 39 Z',K.S);
C(g,81,27,3.2,K.D,'none',0);
L(g,'M82 36 Q78 40 72 39',K.D,2.6);
R(g,36,74,13,15,6,K.S);
R(g,55,74,13,15,6,K.S);
}
function dCrown(g,v){
if(v)P(g,'M16 78 L14 32 L23 52 L32 24 L41 52 L50 32 L59 52 L68 24 L77 52 L86 32 L84 78 Z',K.F);
else P(g,'M16 78 L16 32 L33 52 L50 22 L67 52 L84 32 L84 78 Z',K.F);
R(g,15,70,70,17,6,K.F);
C(g,30,79,4,K.A,'none',0);
C(g,50,79,4.5,K.A,'none',0);
C(g,70,79,4,K.A,'none',0);
if(v){C(g,14,31,3,K.S);C(g,32,23,3,K.S);C(g,50,31,3,K.S);C(g,68,23,3,K.S);C(g,86,31,3,K.S);}
else{C(g,16,31,3,K.S);C(g,50,21,3,K.S);C(g,84,31,3,K.S);}
}
function dApple(g){
P(g,'M50 32 C42 20 22 22 16 44 C10 66 28 88 50 84 C72 88 90 66 84 44 C78 22 58 20 50 32 Z',K.F);
L(g,'M46 30 Q46 20 52 12',K.D,4.6);
P(g,'M52 18 Q64 8 76 14 Q64 26 52 18 Z',K.A);
L(g,'M30 46 Q34 36 44 34',K.S,4.4);
}
function dKey(g){
C(g,24,50,20,K.F);
C(g,24,50,9,K.H,'none',0);
R(g,42,45,46,10,5,K.F);
R(g,72,54,9,15,2.5,K.F);
R(g,59,54,8,11,2.5,K.F);
L(g,'M48 50 H80',K.S,2.6);
}
function dButterfly(g,v){
var wg=GX(g,'translate(100 0) scale(-1 1)');
var sets=[g,wg];
for(var i=0;i<2;i++){
var gg=sets[i];
if(v)P(gg,'M46 42 L36 8 L26 22 L10 12 C6 28 22 50 46 54 Z',K.F);
else P(gg,'M46 42 C40 24 26 10 14 14 C8 16 6 24 10 30 C14 44 28 52 46 54 Z',K.F);
P(gg,'M46 56 C30 58 16 66 18 78 C22 88 38 82 46 66 Z',K.S);
C(gg,24,40,4,K.A,'none',0);
}
E(g,50,54,4.2,20,K.D);
C(g,50,29,5.5,K.D,'none',0);
L(g,'M47 25 Q42 14 37 11',K.D,2.6);
L(g,'M53 25 Q58 14 63 11',K.D,2.6);
}
function dCupcake(g,v){
P(g,'M26 52 L30 86 Q50 92 70 86 L74 52 Z',K.S);
L(g,'M37 55 L40 86',K.D,2.6);
L(g,'M50 55 V89',K.D,2.6);
L(g,'M63 55 L60 86',K.D,2.6);
P(g,'M24 54 C18 42 26 30 36 34 C38 20 50 16 54 26 C60 16 78 22 76 36 C84 40 82 50 76 54 Z',K.F);
C(g,36,46,3,K.A,'none',0);
C(g,52,42,3,K.A,'none',0);
C(g,66,46,3,K.A,'none',0);
if(!v){L(g,'M53 22 Q56 13 62 10',K.D,2.8);C(g,51,16,6.5,K.A);}
}
function dCan(g){
L(g,'M30 52 Q6 50 8 68 Q10 80 28 74',K.S,6);
R(g,26,44,38,34,7,K.F);
E(g,45,46,10,3.5,K.D,'none',0);
P(g,'M60 56 Q78 46 90 34 L96 40 Q84 54 64 70 Z',K.F);
C(g,93,30,3,K.S,'none',0);
C(g,96,18,2.5,K.S,'none',0);
L(g,'M34 56 Q34 70 38 76',K.S,3);
}

var DESIGNS=[
{id:'star',name:'별',asym:false,variant:true,diff:'5각 별 ↔ 6각 별'},
{id:'heart',name:'하트',asym:true,variant:false,diff:'잎 방향'},
{id:'whale',name:'고래',asym:true,variant:false,diff:'꼬리 방향'},
{id:'umbrella',name:'우산',asym:true,variant:false,diff:'손잡이 굽은 방향'},
{id:'rocket',name:'로켓',asym:false,variant:true,diff:'창문 1개 ↔ 2개'},
{id:'dino',name:'공룡',asym:true,variant:false,diff:'머리 방향'},
{id:'crown',name:'왕관',asym:false,variant:true,diff:'뾰족 3개 ↔ 5개'},
{id:'apple',name:'사과',asym:true,variant:false,diff:'잎 방향'},
{id:'key',name:'열쇠',asym:true,variant:false,diff:'날(이빨) 방향'},
{id:'butterfly',name:'나비',asym:false,variant:true,diff:'날개 끝 뾰족 1개 ↔ 2개'},
{id:'cupcake',name:'컵케이크',asym:false,variant:true,diff:'체리 있음 ↔ 없음'},
{id:'can',name:'물뿌리개',asym:true,variant:false,diff:'주둥이·손잡이 방향'}
];
var DESIGN_FN={star:dStar,heart:dHeart,whale:dWhale,umbrella:dUmbrella,rocket:dRocket,dino:dDino,crown:dCrown,apple:dApple,key:dKey,butterfly:dButterfly,cupcake:dCupcake,can:dCan};
function designSvg(id,variant,silhouette,mirror){
var svg=svN('svg',{viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});
svg.setAttribute('class','shm-svg');
var host=svg;
if(mirror)host=svN('g',{transform:'translate(100 0) scale(-1 1)'},svg);
var wrap=svN('g',{},host);
var prev=K;
K=silhouette?PAL_SIL:(PAL[id]||PAL_SIL);
var fn=DESIGN_FN[id];if(fn)fn(wrap,variant?1:0);
K=prev;
return svg;
}
/* ==== DESIGNS:END ==== */

/* ---------- CSS ---------- */
var CSS_TEXT=`
.shm,.shm *,.shm *::before,.shm *::after{box-sizing:border-box}
.shm{--cream:#FFF4D6;--gold:#FFD166;--soft:#9FB3DA;position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:hidden;padding:clamp(5px,1.2vh,12px) clamp(4px,1vw,12px);padding-bottom:calc(clamp(5px,1.2vh,12px) + env(safe-area-inset-bottom,0px));color:var(--cream);line-height:1.2;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;background-color:#14213D;background-image:radial-gradient(75% 50% at 50% 0%,#2B4074 0%,#1A2B52 45%,#14213D 100%)}
.shm-sky{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.shm-star{animation:shm-twinkle 2.8s ease-in-out infinite}
.shm-card{position:relative;z-index:1;margin:auto;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(5px,1.1vh,9px);padding:clamp(15px,2.3vh,19px) clamp(10px,2.6vw,22px) clamp(7px,1.3vh,11px);border-radius:24px;background:linear-gradient(180deg,#13203F 0%,#0E1830 100%);border:2px solid #2B4074;box-shadow:0 10px 26px #050A18AA,inset 0 0 0 1px #0A1228}
.shm-curtain{position:absolute;top:0;bottom:0;width:clamp(11px,3.2vw,20px);pointer-events:none;z-index:3}
.shm-curtain-l{left:0;border-radius:23px 0 0 23px;overflow:hidden}
.shm-curtain-r{right:0;border-radius:0 23px 23px 0;overflow:hidden}
.shm-curtain svg{display:block;width:100%;height:100%}
.shm-valance{position:absolute;left:0;top:0;width:100%;height:clamp(11px,1.9vh,17px);pointer-events:none;z-index:4;display:block}
.shm-hud{display:flex;flex-direction:column;gap:clamp(3px,.7vh,5px);flex:0 0 auto}
.shm-top{display:flex;align-items:center;gap:6px;min-width:0}
.shm-title{display:inline-flex;align-items:center;gap:3px;min-width:0;padding:2px 9px 3px;border-radius:99px;background:#1B2C55;border:1.5px solid #3A5794;color:var(--gold);font-size:clamp(11px,1.75vh,14px);font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shm-qno{flex:0 0 auto;padding:2px 8px 3px;border-radius:999px;background:#0E1830;border:1.5px solid #33508A;color:var(--soft);font-size:clamp(10px,1.5vh,12px);font-weight:800;white-space:nowrap}
.shm-qno b{color:var(--gold);font-size:1.12em}
.shm-mute{margin-left:auto;flex:0 0 auto;width:clamp(32px,4.2vh,40px);height:clamp(32px,4.2vh,40px);padding:0;border:1.5px solid #3A5794;border-radius:50%;background:#16264A;color:var(--cream);font:inherit;font-size:16px;cursor:pointer;box-shadow:0 2px 0 #0A1228}
.shm-mute:focus-visible,.shm-cell:focus-visible{outline:3px solid #FFD166;outline-offset:2px}
.shm-row{display:flex;align-items:center;gap:clamp(5px,1.4vw,9px)}
.shm-stat{display:flex;flex-direction:column;align-items:center;min-width:52px;padding:1px 8px 2px;border-radius:13px;background:#101D3A;border:1.5px solid #2C4478;font-weight:900;font-variant-numeric:tabular-nums}
.shm-label{font-size:max(9px,1.1vh);font-weight:800;color:var(--soft)}
.shm-score-val{font-size:max(17px,2.6vh);color:var(--gold)}
.shm-combo-val{font-size:max(15px,2.2vh);color:#FFB86B}
.shm-combo.shm-hot{background:linear-gradient(#3A2E61,#2A2148);border-color:#8C6BFF}
.shm-combo.shm-hot .shm-combo-val{color:#FFE08A}
.shm-time{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}
.shm-time-top{display:flex;align-items:baseline;justify-content:space-between}
.shm-time-val{font-size:max(14px,2vh);font-weight:900;font-variant-numeric:tabular-nums;color:var(--cream)}
.shm-bar{height:max(8px,1.3vh);margin-top:2px;border-radius:999px;background:#0B1430;box-shadow:inset 0 2px 3px #00000066;overflow:hidden}
.shm-bar-fill{width:100%;height:100%;border-radius:999px;transform-origin:left;background:linear-gradient(90deg,#FFE08A,#FFD166 55%,#FFA94D)}
.shm-time.shm-low .shm-time-val{color:#FF9A85}
.shm-time.shm-low .shm-bar-fill{background:linear-gradient(90deg,#FFB067,#FF6B5E)}
.shm-board{position:relative;flex:0 0 auto;margin:0 auto;width:min(100%,300px);height:clamp(128px,21vh,186px);display:flex;align-items:center;justify-content:center;border-radius:18px;background:#0B1020;border:2px solid #2C4478;box-shadow:inset 0 0 26px #03060F,0 4px 0 #070D1C;overflow:hidden}
.shm-spot{position:absolute;left:50%;top:50%;height:min(96%,280px);aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none;display:block}
.shm-sil{position:relative;z-index:1;height:84%;aspect-ratio:1;display:flex;align-items:center;justify-content:center;pointer-events:none}
.shm-sil .shm-svg{display:block;width:100%;height:100%}
.shm-reveal{position:absolute;bottom:5px;left:50%;transform:translateX(-50%) translateY(4px);z-index:2;padding:1px 10px 2px;border-radius:99px;background:#FFD166;color:#0B1020;font-size:clamp(10px,1.5vh,13px);font-weight:900;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .1s ease,transform .1s ease}
.shm-reveal.shm-on{opacity:1;transform:translateX(-50%)}
.shm-grid{flex:0 0 auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:clamp(96px,14vh,128px);gap:clamp(7px,1.4vh,11px)}
.shm-cell{position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;padding:0;margin:0;border:3px solid #E8D29A;border-radius:20px;background:linear-gradient(180deg,#FFF8E2,#FFF0C8);color:#3A2A12;font:inherit;cursor:pointer;touch-action:manipulation;box-shadow:0 4px 0 #C7A56A,0 8px 14px #03060F88;transition:transform .08s ease;overflow:hidden;animation:shm-pop .15s ease-out both}
.shm-cell:active{transform:translateY(2px) scale(.985)}
.shm-cell.shm-correct{border-color:#FFD166;background:linear-gradient(180deg,#FFFBE8,#FFEBA8);box-shadow:0 0 0 4px #FFD16688,0 0 20px #FFD16688,0 4px 0 #C7A56A;animation:shm-correct .12s ease}
.shm-cell.shm-wrong{border-color:#FF6B5E;background:linear-gradient(180deg,#FFE9E4,#FFD3C9);box-shadow:0 0 0 4px #FF6B5E66,0 4px 0 #C98A7A;animation:shm-shake .3s ease}
.shm-cell.shm-off{filter:grayscale(.55);opacity:.5;cursor:default}
.shm-num{position:absolute;top:7px;left:7px;z-index:2;width:clamp(24px,3.8vh,30px);height:clamp(24px,3.8vh,30px);display:flex;align-items:center;justify-content:center;border-radius:50%;background:#14213D;border:2px solid #FFD166;color:#FFF4D6;font-weight:900;font-size:clamp(13px,2.2vh,17px);font-variant-numeric:tabular-nums;line-height:1}
.shm-keyhint{position:absolute;top:9px;right:9px;z-index:2;padding:0 6px 1px;border-radius:6px;background:#E8D29A;color:#6B5126;font-size:clamp(9px,1.3vh,11px);font-weight:900;letter-spacing:.02em}
.shm-art{position:relative;z-index:1;display:block;width:88%;height:88%;pointer-events:none}
.shm-svg{display:block;width:100%;height:100%}
.shm-svg *{stroke-linejoin:round;stroke-linecap:round}
.shm-fx{position:absolute;inset:0;z-index:9;pointer-events:none;overflow:hidden;border-radius:24px}
.shm-spark{position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--c);animation:shm-spark .5s cubic-bezier(.2,.7,.3,1) both}
.shm-foot{flex:0 0 auto;text-align:center;font-size:max(10px,1.3vh);font-weight:800;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shm-overlay{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;border-radius:24px;background:#0B1226EB}
.shm-result{width:min(100%,330px);padding:clamp(14px,2.4vh,22px) 16px;text-align:center;border-radius:24px;border:2px solid #FFD16655;background:linear-gradient(180deg,#16264A,#101B38);box-shadow:0 8px 0 #060C1C99}
.shm-result-title{font-size:max(13px,1.9vh);font-weight:900;color:#FFD166}
.shm-result-score{margin-top:4px;font-size:max(30px,5.4vh);font-weight:900;color:#FFF4D6;font-variant-numeric:tabular-nums;line-height:1.1}
.shm-result-score small{font-size:.45em;margin-left:3px;color:#FFD166}
.shm-result-line{margin-top:4px;font-size:max(11px,1.5vh);font-weight:800;color:#FFE08A}
.shm-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:10px}
.shm-result-cell{padding:5px 4px 6px;border-radius:13px;background:#0E1830;border:1.5px solid #2C4478}
.shm-result-cell small{display:block;font-size:max(9px,1.2vh);color:var(--soft);font-weight:800}
.shm-result-cell b{display:block;margin-top:1px;font-size:max(16px,2.4vh);font-weight:900;font-variant-numeric:tabular-nums;color:#FFF4D6}
.shm-boost{margin-top:9px;padding:6px 8px 7px;border-radius:14px;background:#0C1A34;border:1.5px solid #35518C;display:flex;flex-direction:column;gap:1px}
.shm-boost-main{font-size:clamp(12px,1.9vh,17px);font-weight:900;color:#FFD166}
.shm-boost-sub{font-size:clamp(9px,1.35vh,12px);font-weight:800;color:var(--soft)}
.shm-result-foot{margin-top:8px;font-size:clamp(10px,1.4vh,12px);font-weight:800;color:#7E93BC}
@media (hover:none){.shm-keyhint,.shm-khint{display:none}}
@media (min-width:640px){.shm-board{width:min(100%,280px)}}
@media (min-width:900px) and (max-width:1100px) and (orientation:landscape){.shm-card{width:min(100%,600px)}.shm-board{width:min(100%,380px)}.shm-grid{grid-auto-rows:clamp(112px,15vh,140px)}}
@media (max-height:520px) and (orientation:landscape){.shm-card{gap:3px;padding-top:13px}.shm-board{height:clamp(70px,22vh,108px)}.shm-grid{grid-auto-rows:clamp(78px,20vh,96px)}.shm-foot{display:none}.shm-hud{gap:2px}}
@keyframes shm-pop{0%{opacity:.35;transform:scale(.9)}100%{opacity:1;transform:none}}
@keyframes shm-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
@keyframes shm-correct{0%{transform:scale(1)}50%{transform:scale(1.045)}100%{transform:scale(1)}}
@keyframes shm-spark{0%{transform:translate(0,0) scale(.5);opacity:1}70%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.3);opacity:0}}
@keyframes shm-twinkle{0%,100%{opacity:.25}50%{opacity:.95}}
@media (prefers-reduced-motion:reduce){.shm-cell,.shm-cell.shm-wrong,.shm-cell.shm-correct,.shm-star{animation:none}.shm-star{opacity:.7}.shm-spark{display:none}.shm-cell{transition:none}}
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
function boosterOf(c,d){
var scale=d/DEFAULT_MS;
var hi=Math.max(1,Math.round(BOOST_HI*scale));
var mid=Math.max(1,Math.round(BOOST_MID*scale));
if(c>=hi)return{rate:0.06,tier:'high',hi:hi,mid:mid};
if(c>=mid)return{rate:0.03,tier:'mid',hi:hi,mid:mid};
return{rate:0,tier:'none',hi:hi,mid:mid};
}
function idleState(){return{id:GAME_ID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,questions:0,correct:0,misses:0,flippedTraps:0,similarTraps:0,durationMs:DEFAULT_MS,timeLeftMs:0,muted:false,locked:true,transitioning:false,boosterRate:0,boosterTier:'none',question:null};}
function noopController(){var idle=function(){return idleState();};return{stop:idle,destroy:idle,getState:idle};}
function fmtNum(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');}

/* ---------- 배경 소품(인라인 SVG) ---------- */
function buildSky(){
var svg=svN('svg',{viewBox:'0 0 400 800',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true'});
svg.setAttribute('class','shm-sky');
svN('path',{d:'M200 -20 L118 470 L282 470 Z',fill:'#FFE08A',opacity:'0.06'},svg);
svN('path',{d:'M200 -20 L152 470 L248 470 Z',fill:'#FFF4D6',opacity:'0.05'},svg);
var pts=[[34,70,2.2],[96,44,1.6],[92,176,2.4],[150,120,1.5],[330,58,2.6],[366,150,1.8],[352,246,2.2],[300,120,1.5],[60,268,1.7],[40,388,2.3],[356,420,1.8],[70,520,2.1],[330,560,2.5],[120,640,1.6],[290,700,2.2],[46,730,1.5],[372,660,1.7],[200,690,1.4]];
for(var i=0;i<pts.length;i++){
var c=svN('circle',{cx:pts[i][0],cy:pts[i][1],r:pts[i][2],fill:i%3===0?'#FFF4D6':'#FFD166'},svg);
c.setAttribute('class','shm-star');
c.setAttribute('style','animation-delay:'+(i*0.37).toFixed(2)+'s');
}
var sp=[[58,120,7],[344,196,6],[102,430,8],[302,616,7]];
for(var j=0;j<sp.length;j++){
var n=svN('path',{d:'M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5 Z',fill:'#FFD166',opacity:'0.85',transform:'translate('+sp[j][0]+' '+sp[j][1]+') scale('+(sp[j][2]/7).toFixed(2)+')'},svg);
n.setAttribute('class','shm-star');
n.setAttribute('style','animation-delay:'+(j*0.6).toFixed(1)+'s');
}
return svg;
}
function curtainSvg(side){
var svg=svN('svg',{viewBox:'0 0 24 200',preserveAspectRatio:'none','aria-hidden':'true'});
var g=side==='r'?svN('g',{transform:'translate(24 0) scale(-1 1)'},svg):svg;
svN('path',{d:'M0 0 H24 V200 H0 Z',fill:'#0E1730'},g);
svN('path',{d:'M0 0 H20 Q15 34 17 68 Q19 104 13 140 Q10 170 15 200 H0 Z',fill:'#1E2D52'},g);
svN('path',{d:'M7 0 V200',fill:'none',stroke:'#0A1226','stroke-width':'2'},g);
svN('path',{d:'M13 0 V200',fill:'none',stroke:'#0A1226','stroke-width':'1.6'},g);
return svg;
}
function valanceSvg(){
var svg=svN('svg',{viewBox:'0 0 460 20',preserveAspectRatio:'none','aria-hidden':'true'});
svg.setAttribute('class','shm-valance');
var d='M0 0 H460 V6';
for(var k=8;k>=1;k--){var x0=k*57.5,x1=(k-1)*57.5;d+=' Q'+((x0+x1)/2).toFixed(1)+' 21 '+x1.toFixed(1)+' 6';}
d+=' Z';
svN('path',{d:d,fill:'#0E1730',stroke:'#1E2D52','stroke-width':'1.3'},svg);
return svg;
}
function buildSpot(){
var svg=svN('svg',{viewBox:'0 0 100 100','aria-hidden':'true'});
svg.setAttribute('class','shm-spot');
var rings=[];for(var rr=48;rr>=6;rr-=2.5)rings.push(rr);
for(var i=0;i<rings.length;i++)svN('circle',{cx:50,cy:50,r:rings[i].toFixed(1),fill:'#FFE08A','fill-opacity':'0.024'},svg);
svN('circle',{cx:50,cy:50,r:47,fill:'none',stroke:'#FFD166','stroke-opacity':'0.32','stroke-width':'1.2'},svg);
return svg;
}

/* ---------- start(container, options) ---------- */
function start(container,options){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[shadow-match] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopController();
}
options=options||{};
var dur=(typeof options.durationMs==='number'&&isFinite(options.durationMs)&&options.durationMs>0)?options.durationMs:DEFAULT_MS;
var finishCb=typeof options.onFinish==='function'?options.onFinish:null;
var longMode=dur>DEFAULT_MS;
var nextDelay=dur>=60000?NEXT_60_MS:(dur>=30000?NEXT_30_MS:NEXT_MS);
var doc=container.ownerDocument||document;
var baseScore=0,finalScore=0,score=0,combo=0,maxCombo=0,questions=0,correct=0,misses=0,flippedTraps=0,similarTraps=0;
var phase='playing',running=true,finished=false,stopped=false,destroyed=false,muted=false;
var startedAt=nowMs(),rafId=0,pending=new Set(),actx=null;
var transitioning=false,lockUntil=0,prevIds=[],cur=null,cells=[];
function later(fn,ms){var id=setTimeout(function(){pending.delete(id);if(!destroyed&&!stopped&&running)fn();},ms);pending.add(id);return id;}
function removeLater(node,ms){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},ms);}
ensureStyle();

/* DOM 구조 */
var rootEl=mk('div','shm');
rootEl.setAttribute('data-qk-game',GAME_ID);rootEl.setAttribute('role','group');rootEl.setAttribute('aria-label',GAME_NAME+' 미니게임');
rootEl.appendChild(buildSky());
var card=mk('div','shm-card');
var cl=mk('div','shm-curtain shm-curtain-l');cl.setAttribute('aria-hidden','true');cl.appendChild(curtainSvg('l'));
var cr=mk('div','shm-curtain shm-curtain-r');cr.setAttribute('aria-hidden','true');cr.appendChild(curtainSvg('r'));
add(card,cl,cr,valanceSvg());
var title=mk('span','shm-title',GAME_NAME);
var qnoV=mk('b',null,'1');
var qnoEl=add(mk('span','shm-qno'),mk('span',null,'문제 '),qnoV);
var mute=mk('button','shm-mute','🔊');mute.type='button';mute.setAttribute('aria-label','소리 끄기');mute.setAttribute('aria-pressed','false');
var topRow=add(mk('div','shm-top'),title,qnoEl,mute);
var scoreV=mk('span','shm-score-val','0');
var scoreBox=add(mk('div','shm-stat shm-score'),mk('span','shm-label','점수'),scoreV);
var comboV=mk('span','shm-combo-val','0');
var comboBox=add(mk('div','shm-stat shm-combo'),mk('span','shm-label','콤보'),comboV);
var timeV=mk('span','shm-time-val',(dur/1000).toFixed(1)),fill=mk('div','shm-bar-fill');
var timeWrap=add(mk('div','shm-time'),add(mk('div','shm-time-top'),mk('span','shm-label','남은 시간'),timeV),add(mk('div','shm-bar'),fill));
var hud=add(mk('div','shm-hud'),topRow,add(mk('div','shm-row'),scoreBox,comboBox,timeWrap));
var board=mk('div','shm-board');
board.appendChild(buildSpot());
var sil=mk('div','shm-sil');sil.setAttribute('aria-hidden','true');
var reveal=mk('div','shm-reveal');reveal.setAttribute('aria-hidden','true');
add(board,sil,reveal);
var grid=mk('div','shm-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','그림자와 똑같은 스티커 고르기');
var fx=mk('div','shm-fx');fx.setAttribute('aria-hidden','true');
var foot=add(mk('div','shm-foot'),mk('span',null,'👆 똑같은 스티커를 고르세요! '),mk('span','shm-khint','(숫자키 1~4)'));
add(card,hud,board,grid,foot,fx);rootEl.appendChild(card);

/* 문제 만들기 */
function ckey(c){return c.design+'|'+c.v+'|'+(c.mirror?1:0);}
function buildQuestion(qNo){
var i,d,pool=[];
for(i=0;i<DESIGNS.length;i++){d=DESIGNS[i];if(prevIds.indexOf(d.id)<0)pool.push(d);}
var answer;
if(longMode){
var tier=qNo<=TIER1_MAX?1:2;
var wantMirror=Math.random()<(tier===1?0.5:0.7);
var pref=[];
for(i=0;i<pool.length;i++)if(pool[i].asym===wantMirror)pref.push(pool[i]);
answer=pick(pref.length?pref:pool);
}else{
answer=pick(pool);
}
var ansV=answer.asym?0:randInt(2);
var others=[];
for(i=0;i<pool.length;i++)if(pool[i].id!==answer.id)others.push(pool[i]);
shuffle(others);
var cands=[];
cands.push({design:answer.id,name:answer.name,v:ansV,mirror:false,isCorrect:true,isTrap:false,trap:null});
if(answer.asym)cands.push({design:answer.id,name:answer.name,v:0,mirror:true,isCorrect:false,isTrap:true,trap:'mirror'});
else cands.push({design:answer.id,name:answer.name,v:1-ansV,mirror:false,isCorrect:false,isTrap:true,trap:'similar'});
cands.push({design:others[0].id,name:others[0].name,v:0,mirror:false,isCorrect:false,isTrap:false,trap:null});
cands.push({design:others[1].id,name:others[1].name,v:0,mirror:false,isCorrect:false,isTrap:false,trap:null});
shuffle(cands);
var seen={},correctSlot=-1,trapType=answer.asym?'mirror':'similar';
for(i=0;i<cands.length;i++){
cands[i].slot=i+1;
var key=ckey(cands[i]);
if(seen[key])return buildQuestion(qNo);
seen[key]=true;
if(cands[i].isCorrect)correctSlot=i;
}
if(correctSlot<0)return buildQuestion(qNo);
if(ckey(cands[correctSlot])===ckey(cands[(correctSlot+1)%4])||ckey(cands[correctSlot])===ckey(cands[(correctSlot+2)%4])||ckey(cands[correctSlot])===ckey(cands[(correctSlot+3)%4]))return buildQuestion(qNo);
return{no:qNo,design:answer.id,name:answer.name,v:ansV,correctSlot:correctSlot,trapType:trapType,candidates:cands};
}

/* 렌더 */
function renderQuestion(){
clear(sil);sil.appendChild(designSvg(cur.design,cur.v,true,false));
clear(grid);cells=[];
for(var i=0;i<4;i++){
var c=cur.candidates[i];
var btn=mk('button','shm-cell');btn.type='button';
btn.setAttribute('data-slot',String(i+1));btn.setAttribute('aria-label',(i+1)+'번 후보');btn.setAttribute('aria-keyshortcuts',String(i+1));
var num=mk('span','shm-num',String(i+1));num.setAttribute('aria-hidden','true');
var kh=mk('span','shm-keyhint',String(i+1)+'키');kh.setAttribute('aria-hidden','true');
var art=mk('span','shm-art');art.setAttribute('aria-hidden','true');art.appendChild(designSvg(c.design,c.v,false,c.mirror));
add(btn,num,kh,art);
btn.addEventListener('click',(function(idx){return function(){onPick(idx);};})(i));
cells.push(btn);grid.appendChild(btn);
}
}
function setAriaLocked(flag){
for(var i=0;i<cells.length;i++){if(flag)cells[i].setAttribute('aria-disabled','true');else cells[i].removeAttribute('aria-disabled');}
}
function updateHud(){
scoreV.textContent=String(score);
comboV.textContent=String(combo);
comboBox.classList.toggle('shm-hot',combo>=2);
qnoV.textContent=String(questions);
}
function remaining(){var r=dur-(nowMs()-startedAt);return r>0?r:0;}
function setTimer(rem){
timeV.textContent=(Math.max(0,rem)/1000).toFixed(1);
fill.style.transform='scaleX('+Math.max(0,Math.min(1,rem/dur))+')';
timeWrap.classList.toggle('shm-low',running&&!finished&&rem<=LOW_MS);
}

/* 오디오 (첫 입력 후 lazy 초기화, 실패 시 무음) */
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
g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(o.vol||0.15,t0+0.012);g.gain.exponentialRampToValueAt(t0+o.dur,0.0001);
osc.connect(g);g.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);
}catch(e){}
}
function sfxCorrect(n){
var b=520+Math.min(n-1,8)*18;
tone({from:b,to:b*1.12,dur:0.05,type:'triangle',vol:0.17});
tone({from:1040+Math.min(n-1,8)*40,to:1560,dur:0.07,type:'sine',vol:0.07,delay:0.03});
}
function sfxWrong(){tone({from:200,to:160,dur:0.09,type:'triangle',vol:0.16});}
function sfxSwipe(){tone({from:300,to:520,dur:0.06,type:'sine',vol:0.045});}
function sfxFinish(){
var notes=[523.25,659.25,783.99,1046.5];
for(var i=0;i<notes.length;i++)tone({from:notes[i],dur:0.16,type:'triangle',vol:0.1,delay:i*0.1});
tone({from:261.63,dur:0.5,type:'sine',vol:0.07,delay:0.05});
}

/* 연출 */
function showSpark(btn){
if(reducedMotion())return;
var cr=card.getBoundingClientRect(),br=btn.getBoundingClientRect();
var cx=br.left-cr.left+br.width/2,cy=br.top-cr.top+br.height/2;
for(var i=0;i<7;i++){
var ang=Math.random()*6.283,dist=br.width*0.3+Math.random()*br.width*0.3,p=mk('span','shm-spark');
p.style.left=cx.toFixed(1)+'px';p.style.top=cy.toFixed(1)+'px';
p.style.setProperty('--dx',Math.round(Math.cos(ang)*dist)+'px');
p.style.setProperty('--dy',Math.round(Math.sin(ang)*dist)+'px');
p.style.setProperty('--c',SPARK[i%SPARK.length]);
fx.appendChild(p);removeLater(p,520);
}
}

/* 게임 진행 */
function startQuestion(){
if(!running||phase!=='playing'||destroyed||stopped)return;
if(remaining()<=0){finish();return;}
questions++;
cur=buildQuestion(questions);
prevIds.push(cur.design);while(prevIds.length>2)prevIds.shift();
transitioning=false;lockUntil=0;
grid.classList.remove('shm-locked');
reveal.classList.remove('shm-on');reveal.textContent='';
renderQuestion();
updateHud();
}
function nextQuestionStep(){
if(!running||phase!=='playing'||destroyed||stopped)return;
if(!transitioning)return;
if(remaining()<=0){finish();return;}
startQuestion();
}
function unlock(){
if(destroyed||stopped||finished||!running)return;
lockUntil=0;grid.classList.remove('shm-locked');
for(var i=0;i<cells.length;i++){cells[i].classList.remove('shm-wrong','shm-off');cells[i].removeAttribute('aria-disabled');}
}
function onPick(slot){
if(!running||phase!=='playing'||destroyed||stopped||!cur)return;
if(transitioning||nowMs()<lockUntil)return;
var btn=cells[slot];if(!btn)return;
initAudio();
var cand=cur.candidates[slot];
if(cand.isCorrect){
transitioning=true;lockUntil=0;
correct++;combo++;if(combo>maxCombo)maxCombo=combo;
var gain=BASE_POINTS+Math.min(combo-1,COMBO_CAP-1)*COMBO_STEP;
baseScore+=gain;score=baseScore;updateHud();
btn.classList.add('shm-correct');
setAriaLocked(true);grid.classList.add('shm-locked');
reveal.textContent='✓ '+cur.name;reveal.classList.add('shm-on');
showSpark(btn);
sfxCorrect(combo);sfxSwipe();
later(nextQuestionStep,nextDelay);
}else{
misses++;combo=0;updateHud();
if(cand.trap==='mirror')flippedTraps++;else if(cand.trap==='similar')similarTraps++;
lockUntil=nowMs()+LOCK_MS;
btn.classList.remove('shm-wrong');void btn.offsetWidth;btn.classList.add('shm-wrong','shm-off');
grid.classList.add('shm-locked');setAriaLocked(true);
later(unlock,LOCK_MS);
sfxWrong();
}
}
function onKey(ev){
if(destroyed||!running||phase!=='playing')return;
if(ev.repeat)return;
if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
var t=ev.target;
if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.isContentEditable))return;
var k=ev.key||'';
if(k.length!==1||k<'1'||k>'4')return;
if(ev.preventDefault)ev.preventDefault();
onPick(k.charCodeAt(0)-49);
}
function toggleMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
muted=!muted;mute.textContent=muted?'🔇':'🔊';
mute.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');mute.setAttribute('aria-pressed',String(muted));
if(!muted){initAudio();tone({from:660,to:880,dur:0.09,type:'sine',vol:0.08});}
}

/* 종료 · 결과 */
function statsOf(b){
b=b||boosterOf(correct,dur);
return{score:finalScore,baseScore:baseScore,boosterRate:b.rate,boosterTier:b.tier,questions:questions,correct:correct,misses:misses,flippedTraps:flippedTraps,maxCombo:maxCombo,durationMs:dur};
}
function metric(label,value){var c=mk('div','shm-result-cell');c.appendChild(mk('small',null,label));c.appendChild(mk('b',null,value));return c;}
function showResult(b){
var overlay=mk('div','shm-overlay'),box=mk('div','shm-result');box.setAttribute('role','status');
box.appendChild(mk('div','shm-result-title',GAME_NAME+' 끝!'));
var sl=mk('div','shm-result-score',fmtNum(finalScore));sl.appendChild(mk('small',null,'점'));box.appendChild(sl);
box.appendChild(mk('div','shm-result-line',finalScore+'점 · '+correct+'문제 정답 · 최고 '+maxCombo+'콤보'));
var g=mk('div','shm-result-grid');
add(g,metric('나온 문제',questions+'문제'),metric('맞힌 문제',correct+'문제'),metric('실수',misses+'번'),metric('함정에 속음',(flippedTraps+similarTraps)+'번'));
box.appendChild(g);
var bb=mk('div','shm-boost');
var tierMsg=b.rate===0.06?' · 최고 등급!':(b.rate===0.03?' · 좋아요!':' · 아쉬워요!');
bb.appendChild(mk('div','shm-boost-main','추천 부스터 +'+Math.round(b.rate*100)+'%'+tierMsg));
bb.appendChild(mk('div','shm-boost-sub',b.hi+'↑ +6% · '+b.mid+'~'+(b.hi-1)+' +3% · '+(b.mid-1)+'↓ +0%'+(baseScore>0?' · 기본 '+baseScore+' + 부스터 '+Math.max(0,finalScore-baseScore):'')));
box.appendChild(bb);
box.appendChild(mk('div','shm-result-foot','제한시간 '+Math.round(dur/1000)+'초 · 정답 '+correct+'문제 · 최고 '+maxCombo+'콤보'));
overlay.appendChild(box);rootEl.appendChild(overlay);
}
function teardown(){
running=false;
if(rafId){root.cancelAnimationFrame(rafId);rafId=0;}
pending.forEach(function(id){clearTimeout(id);});pending.clear();
mute.removeEventListener('click',toggleMute);
doc.removeEventListener('keydown',onKey,false);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;phase='finished';teardown();
setTimer(0);timeWrap.classList.remove('shm-low');
var b=boosterOf(correct,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+b.rate));
score=finalScore;
showResult(b);sfxFinish();
var st=statsOf(b);
if(finishCb){try{finishCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[shadow-match] onFinish error:',err);}}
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
teardown();timeWrap.classList.remove('shm-low');
}
function destroy(){
if(destroyed)return;
if(!stopped){stopped=true;teardown();}
destroyed=true;phase='destroyed';
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}
}
function getState(){
var t=nowMs(),active=running&&!finished&&!stopped&&!destroyed,b=boosterOf(correct,dur);
var q=null;
if(cur){
var sl=[];
for(var i=0;i<cur.candidates.length;i++){var c=cur.candidates[i];sl.push({slot:c.slot,design:c.design,name:c.name,v:c.v,mirror:!!c.mirror,isCorrect:!!c.isCorrect,isTrap:!!c.isTrap,trap:c.trap});}
q={no:cur.no,design:cur.design,name:cur.name,variant:cur.v,answer:cur.correctSlot+1,trapType:cur.trapType,slots:sl};
}
return{id:GAME_ID,phase:phase,running:running,finished:finished,stopped:stopped,destroyed:destroyed,
score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
questions:questions,correct:correct,misses:misses,flippedTraps:flippedTraps,similarTraps:similarTraps,
durationMs:dur,timeLeftMs:active?Math.max(0,Math.round(remaining())):0,muted:muted,
locked:active&&(transitioning||t<lockUntil),lockLeftMs:(active&&t<lockUntil)?Math.round(lockUntil-t):0,
transitioning:transitioning,boosterRate:b.rate,boosterTier:b.tier,trapType:cur?cur.trapType:null,question:q};
}
mute.addEventListener('click',toggleMute);
doc.addEventListener('keydown',onKey,false);
container.appendChild(rootEl);
updateHud();startedAt=nowMs();setTimer(dur);
startQuestion();
rafId=root.requestAnimationFrame(tick);later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}

/* 전역 등록 */
var ShadowMatchGame={id:GAME_ID,name:GAME_NAME,emoji:GAME_EMOJI,start:start};
if(root)root.ShadowMatchGame=ShadowMatchGame;
if(typeof module!=='undefined'&&module.exports)module.exports=ShadowMatchGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
