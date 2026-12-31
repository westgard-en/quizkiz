'use strict';
/*!
 * 🐱 비 오는 날 고양이 우산! (cat-umbrella) — Quizkiz 3~5초 초단타 미니게임 (단일 JS·인라인 CSS·SVG, 외부 요청 0)
 * window.CatUmbrellaGame = {id:'cat-umbrella', name:'비 오는 날 고양이 우산!', emoji:'🐱', keyPrefix:'cu', start, stop, destroy}
 * start(container,{durationMs,onFinish(score,stats)}) → {stop(), destroy(), getState()}
 * · durationMs 비유효/NaN/<=0 → 4500, 숫자 → clamp[3000,60000] · onFinish 자연 종료 1회 · stop()/destroy() 호출 0회
 * · v3.10.1: ① 다음 이동 방향 예고 화살표 삭제(갑자기 이동) ② 고양이·우산 0.7배 축소(판정 span 도 비례) ③ 비 오는 밤 골목 전면 개편(가로등·물웅덩이 파문·창 불빛 반사·세련된 고양이/우산)
 * · 고양이 머리 위에 우산 씌우기: 하단 전용 슬라이더 트랙(64~78px, touch-action:none) + ←/→·A/D + 드래그 (손가락 가림 방지)
 * · 막은 시간 100ms당 +1점 · 뽀송함(100→0, 비맞으면 100ms당 -0.5) 보너스 최대 10 · 부스터 10초 기준 70/+6%·45/+3%
 * · 긴 모드(>=8000ms): 점점 빨라지는 고양이 + 42%·72% 소나기(빗줄기·바람 변화) · 이모지는 데이터 속성만
 */
(function(root){
'use strict';
var GID='cat-umbrella',GNAME='비 오는 날 고양이 우산!',GEMO='🐱',KPREFIX='cu';
var SATTR='data-qk-style',SVALUE='cat-umbrella',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=4500,MINMS=3000,MAXMS=60000,LONGMS=8000;
var TICK_MS=100,COVER_PTS=1,DRY0=100,WET_STEP=0.5,DRY_BONUS_MAX=10;
var BOOST10_HI=70,BOOST10_MID=45;
var U_MIN=0.06,U_SPAN=0.88,KEY_SPEED=1.15;
var HEART_GAP=340,TICK_GAP=320,WET_GAP=300;
var SPLASH_MS=1000,RAIN_N=34,RAIN_SHOWER_N=16;
var DOME_PATH='M6 66 C10 28 38 8 80 8 C122 8 150 28 154 66 Q139 76 124 66 Q109.5 76 95 66 Q80 76 65 66 Q50.5 76 36 66 Q21 76 6 66 Z';

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clamp(v,lo,hi){return v<lo?lo:(v>hi?hi:v);}
function r3(v){return Math.round(v*1000)/1000;}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
function normDur(v){if(typeof v!=='number'||!isFinite(v)||v<=0)return DEFMS;if(v<MINMS)return MINMS;if(v>MAXMS)return MAXMS;return v;}
function boosterTh(dur){return{hi:Math.max(1,Math.round(BOOST10_HI*dur/10000)),mid:Math.max(1,Math.round(BOOST10_MID*dur/10000))};}
function boosterFor(base,dur){var t=boosterTh(dur);return base>=t.hi?0.06:(base>=t.mid?0.03:0);}
function tierFor(r){return r>=0.06?'high':(r>=0.03?'mid':'none');}
function secLabel(ms){return(Math.round(ms/100)/10)+'초';}

/* ── 인라인 SVG: 비 오는 밤 골목 (v3.10.1) — 밤하늘·달빛·멀리 도시·창 불빛·전선·가로등·젖은 바닥·물웅덩이 파문 ── */
function sceneSvg(){
var s=sv('svg',{class:'cub-scene',viewBox:'0 0 400 600',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
var defs=sc(s,'defs',{}),i;
var sky=sc(defs,'linearGradient',{id:'cub-g-sky',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(sky,'stop',{offset:'0','stop-color':'#081020'});sc(sky,'stop',{offset:'0.45','stop-color':'#12213c'});sc(sky,'stop',{offset:'0.8','stop-color':'#1a2c49'});sc(sky,'stop',{offset:'1','stop-color':'#0f1b30'});
var glow=sc(defs,'radialGradient',{id:'cub-g-glow'});
sc(glow,'stop',{offset:'0','stop-color':'#ffe0a6','stop-opacity':'0.85'});sc(glow,'stop',{offset:'0.45','stop-color':'#ffc978','stop-opacity':'0.26'});sc(glow,'stop',{offset:'1','stop-color':'#ffc978','stop-opacity':'0'});
var mglow=sc(defs,'radialGradient',{id:'cub-g-moon'});
sc(mglow,'stop',{offset:'0','stop-color':'#dfe9ff','stop-opacity':'0.45'});sc(mglow,'stop',{offset:'1','stop-color':'#dfe9ff','stop-opacity':'0'});
var road=sc(defs,'linearGradient',{id:'cub-g-road',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(road,'stop',{offset:'0','stop-color':'#1b2c48'});sc(road,'stop',{offset:'1','stop-color':'#0d172b'});
var g=sc(s,'g',{'data-art':'bg-rain-alley'});
sc(g,'rect',{x:0,y:0,width:400,height:600,fill:'url(#cub-g-sky)'});
/* 달빛·구름 */
sc(g,'circle',{cx:96,cy:70,r:120,fill:'url(#cub-g-moon)',opacity:'0.5'});
sc(g,'circle',{cx:96,cy:70,r:24,fill:'#e9f0ff',opacity:'0.82'});
sc(g,'ellipse',{cx:122,cy:76,rx:58,ry:13,fill:'#1a2b48',opacity:'0.9'});
sc(g,'ellipse',{cx:64,cy:90,rx:42,ry:9,fill:'#162744',opacity:'0.85'});
/* 멀리 도시 실루엣 + 불빛 */
var far=sc(g,'g',{'data-art':'far-city'});
sc(far,'path',{d:'M0 360 V300 h26 v-24 h22 v40 h20 v-52 h26 v36 h24 v-20 h30 v44 h26 v-34 h24 v54 h28 v-44 h26 v30 h26 v-22 h26 v52 h28 v-30 h26 v30 h22 v60 H0 Z',fill:'#0e1a2f',opacity:'0.9'});
var lights=[[12,318],[40,300],[78,286],[112,282],[160,322],[190,306],[228,296],[262,304],[300,326],[336,308],[372,318]];
for(i=0;i<lights.length;i++)sc(far,'rect',{x:lights[i][0],y:lights[i][1],width:3,height:4,fill:'#ffd48c',opacity:(0.3+0.18*(i%3)).toFixed(2)});
/* 골목 건물 */
var mid=sc(g,'g',{'data-art':'alley-buildings'});
sc(mid,'path',{d:'M0 470 V214 h74 v-26 h58 V470 Z',fill:'#0b1628'});
sc(mid,'path',{d:'M0 470 V250 h44 v46 h40 V470 Z',fill:'#0a1424'});
sc(mid,'path',{d:'M292 470 V250 h42 v-34 h66 V470 Z',fill:'#0b1628'});
sc(mid,'path',{d:'M306 470 V292 h34 v34 h60 V470 Z',fill:'#0a1424'});
/* 창문 불빛 */
var wn=[[16,244,16,20,'#ffcf85',0.78],[42,244,16,20,'#ffcf85',0.6],[16,278,16,20,'#ffd899',0.46],[66,244,14,18,'#ffe0a6',0.32],[16,352,18,22,'#ffcf85',0.62],[44,352,18,22,'#ffcf85',0.38],[352,226,18,22,'#ffcf85',0.62],[380,226,14,20,'#ffc978',0.38],[352,262,18,22,'#ffd899',0.34],[322,312,16,20,'#ffcf85',0.5]];
for(i=0;i<wn.length;i++){var w=wn[i];sc(mid,'rect',{x:w[0],y:w[1],width:w[2],height:w[3],rx:1.5,fill:w[4],opacity:w[5]});sc(mid,'line',{x1:w[0]+w[2]/2,y1:w[1],x2:w[0]+w[2]/2,y2:w[1]+w[3],stroke:'#0b1628','stroke-width':1.4,opacity:'0.8'});}
/* 처마·간판 */
sc(mid,'rect',{x:0,y:202,width:132,height:12,fill:'#12223a'});
sc(mid,'rect',{x:292,y:240,width:108,height:10,fill:'#12223a'});
sc(mid,'rect',{x:344,y:330,width:44,height:16,rx:3,fill:'#1c2f4d'});
sc(mid,'rect',{x:350,y:335,width:32,height:5,rx:2.5,fill:'#ffcf85',opacity:'0.55'});
/* 전선 */
sc(g,'path',{d:'M0 150 Q120 184 260 144 T400 158',fill:'none',stroke:'#0b1424','stroke-width':1.6,opacity:'0.85'});
sc(g,'path',{d:'M0 176 Q150 210 300 170 T400 186',fill:'none',stroke:'#0b1424','stroke-width':1.2,opacity:'0.65'});
/* 가로등 */
var lp=sc(g,'g',{'data-art':'streetlamp'});
sc(lp,'polygon',{points:'318,196 332,196 398,470 232,470',fill:'#ffd28a',opacity:'0.06'});
sc(lp,'polygon',{points:'321,196 329,196 372,470 270,470',fill:'#ffd28a',opacity:'0.08'});
sc(lp,'rect',{x:336,y:200,width:4,height:270,fill:'#060c18'});
sc(lp,'path',{d:'M338 206 C338 184 324 178 308 184',fill:'none',stroke:'#060c18','stroke-width':5,'stroke-linecap':'round'});
sc(lp,'path',{d:'M286 190 Q308 168 330 190 Z',fill:'#16243c'});
sc(lp,'ellipse',{cx:308,cy:192,rx:13,ry:5.5,fill:'#ffe6b4'});
sc(lp,'circle',{cx:308,cy:198,r:64,fill:'url(#cub-g-glow)'});
sc(lp,'circle',{cx:308,cy:196,r:24,fill:'url(#cub-g-glow)',opacity:'0.9'});
/* 젖은 바닥 */
var rd=sc(g,'g',{'data-art':'wet-road'});
sc(rd,'rect',{x:0,y:470,width:400,height:130,fill:'url(#cub-g-road)'});
sc(rd,'line',{x1:0,y1:470,x2:400,y2:470,stroke:'#3c5a86','stroke-width':1.2,opacity:'0.5'});
for(i=0;i<5;i++)sc(rd,'line',{x1:0,y1:486+i*24,x2:400,y2:486+i*24,stroke:'#2a4266','stroke-width':1,opacity:'0.45'});
for(i=0;i<8;i++){var bx=(i*67+23)%380+6;sc(rd,'line',{x1:bx,y1:476+((i%3)*24),x2:bx+14,y2:476+((i%3)*24),stroke:'#22385a','stroke-width':1,opacity:'0.5'});}
sc(rd,'ellipse',{cx:304,cy:516,rx:66,ry:15,fill:'#ffcf85',opacity:'0.16'});
sc(rd,'ellipse',{cx:304,cy:532,rx:38,ry:8,fill:'#ffcf85',opacity:'0.12'});
sc(rd,'ellipse',{cx:70,cy:520,rx:52,ry:11,fill:'#ffcf85',opacity:'0.07'});
/* 물웅덩이 + 파문 */
var pd=sc(g,'g',{'data-art':'puddles'});
sc(pd,'ellipse',{cx:96,cy:536,rx:78,ry:15,fill:'#1c3350',opacity:'0.9'});
sc(pd,'ellipse',{cx:300,cy:552,rx:86,ry:15,fill:'#1c3350',opacity:'0.9'});
sc(pd,'path',{d:'M24 534 Q96 522 168 534',fill:'none',stroke:'#6d92c4','stroke-width':1.2,opacity:'0.4'});
sc(pd,'path',{d:'M226 550 Q300 538 374 550',fill:'none',stroke:'#6d92c4','stroke-width':1.2,opacity:'0.4'});
var rp=[[96,536,30,6],[300,552,36,7],[300,552,18,4]],k;
for(k=0;k<rp.length;k++)sc(pd,'ellipse',{cx:rp[k][0],cy:rp[k][1],rx:rp[k][2],ry:rp[k][3],fill:'none',stroke:'#bcd6f5','stroke-width':1,opacity:'0.3',class:'cub-ripple',style:'animation-delay:'+(k*0.9).toFixed(2)+'s'});
for(i=0;i<9;i++)sc(pd,'ellipse',{cx:(i*47+18)%370+14,cy:512+((i*13)%34),rx:5,ry:1.4,fill:'none',stroke:'#9fbfe6','stroke-width':0.8,opacity:'0.22',class:'cub-ripple',style:'animation-delay:'+(i*0.37).toFixed(2)+'s'});
return s;
}
/* ── 인라인 SVG: 깔끔한 회청 아기 고양이 (v3.10.1) — 웃는 얼굴 / 시무룩 얼굴 2종 ── */
function catSvg(){
var s=sv('svg',{viewBox:'0 0 120 132','aria-hidden':'true',focusable:'false'});
sc(s,'ellipse',{cx:60,cy:126,rx:36,ry:5,fill:'#040812',opacity:'0.55'});
/* 꼬리 (앞발 앞으로 감김) */
sc(s,'path',{d:'M92 112 C112 106 108 86 94 88',fill:'none',stroke:'#9db1c6','stroke-width':9,'stroke-linecap':'round'});
sc(s,'path',{d:'M95 89 C102 87 105 94 101 100',fill:'none',stroke:'#eef4fa','stroke-width':3.6,'stroke-linecap':'round',opacity:'0.85'});
/* 몸통 (앉은 자세) */
sc(s,'path',{d:'M60 62 C86 62 96 92 94 114 C93 122 86 124 60 124 C34 124 27 122 26 114 C24 92 34 62 60 62 Z',fill:'#dbe5ef',stroke:'#8ea4ba','stroke-width':1.4,'stroke-linejoin':'round'});
sc(s,'ellipse',{cx:60,cy:100,rx:19,ry:22,fill:'#f6f9fc',opacity:'0.92'});
sc(s,'path',{d:'M84 76 C92 86 95 98 94 110',fill:'none',stroke:'#a9bdd0','stroke-width':4,'stroke-linecap':'round',opacity:'0.7'});
sc(s,'path',{d:'M34 82 C30 92 28 102 29 112',fill:'none',stroke:'#a9bdd0','stroke-width':4,'stroke-linecap':'round',opacity:'0.55'});
/* 앞발 */
sc(s,'ellipse',{cx:47,cy:121,rx:9,ry:5,fill:'#f6f9fc',stroke:'#8ea4ba','stroke-width':1.2});
sc(s,'ellipse',{cx:73,cy:121,rx:9,ry:5,fill:'#f6f9fc',stroke:'#8ea4ba','stroke-width':1.2});
/* 귀 */
var eL=sc(s,'g',{class:'cub-ear cub-ear-l'});
sc(eL,'path',{d:'M35 34 L29 8 L56 22 Z',fill:'#dbe5ef',stroke:'#8ea4ba','stroke-width':1.4,'stroke-linejoin':'round'});
sc(eL,'path',{d:'M37 29 L34 15 L49 22 Z',fill:'#e9a7ad',opacity:'0.85'});
var eR=sc(s,'g',{class:'cub-ear cub-ear-r'});
sc(eR,'path',{d:'M85 34 L91 8 L64 22 Z',fill:'#dbe5ef',stroke:'#8ea4ba','stroke-width':1.4,'stroke-linejoin':'round'});
sc(eR,'path',{d:'M83 29 L86 15 L71 22 Z',fill:'#e9a7ad',opacity:'0.85'});
/* 머리 */
sc(s,'path',{d:'M60 22 C78 22 90 36 89 52 C88 66 76 74 60 74 C44 74 32 66 31 52 C30 36 42 22 60 22 Z',fill:'#e4ecf4',stroke:'#8ea4ba','stroke-width':1.4});
sc(s,'path',{d:'M54 28 L56 38 M60 26 L60 37 M66 28 L64 38',fill:'none',stroke:'#9fb4c9','stroke-width':2.4,'stroke-linecap':'round',opacity:'0.85'});
sc(s,'ellipse',{cx:41,cy:58,rx:4.6,ry:3,fill:'#e9a7ad',opacity:'0.45'});
sc(s,'ellipse',{cx:79,cy:58,rx:4.6,ry:3,fill:'#e9a7ad',opacity:'0.45'});
sc(s,'path',{d:'M28 54 L12 50 M28 60 L12 62 M92 54 L108 50 M92 60 L108 62',fill:'none',stroke:'#b9c9da','stroke-width':1.1,'stroke-linecap':'round',opacity:'0.9'});
sc(s,'path',{d:'M57 50 L63 50 L60 54 Z',fill:'#e39aa2'});
/* 웃는 얼굴 */
var fh=sc(s,'g',{'data-art':'cat-face-happy',class:'cub-face-happy'});
sc(fh,'path',{d:'M44 48 Q50 42 56 48 M64 48 Q70 42 76 48',fill:'none',stroke:'#3c4a5c','stroke-width':2.6,'stroke-linecap':'round'});
sc(fh,'path',{d:'M55 58 Q57.5 61 60 58 Q62.5 61 65 58',fill:'none',stroke:'#3c4a5c','stroke-width':1.9,'stroke-linecap':'round'});
/* 시무룩한 얼굴 (호박색 눈 + 빗방울) */
var fs=sc(s,'g',{'data-art':'cat-face-sad',class:'cub-face-sad'});
sc(fs,'ellipse',{cx:50,cy:49,rx:4.6,ry:5.2,fill:'#ffc76b',stroke:'#3c4a5c','stroke-width':1.3});
sc(fs,'ellipse',{cx:70,cy:49,rx:4.6,ry:5.2,fill:'#ffc76b',stroke:'#3c4a5c','stroke-width':1.3});
sc(fs,'ellipse',{cx:50,cy:49.6,rx:1.5,ry:3.9,fill:'#26303e'});
sc(fs,'ellipse',{cx:70,cy:49.6,rx:1.5,ry:3.9,fill:'#26303e'});
sc(fs,'path',{d:'M42 42 L56 45 M78 42 L64 45',fill:'none',stroke:'#3c4a5c','stroke-width':1.8,'stroke-linecap':'round'});
sc(fs,'path',{d:'M54 62 Q60 57 66 62',fill:'none',stroke:'#3c4a5c','stroke-width':1.9,'stroke-linecap':'round'});
sc(fs,'path',{d:'M76 56 C76 56 72 62 72 65 A4 4 0 0 0 80 65 C80 62 76 56 76 56 Z',fill:'#9fd4ff',opacity:'0.9'});
return s;
}
/* ── 인라인 SVG: 깊은 청록 우산 (v3.10.1) — 은은한 윤슬·살대·나무 손잡이 ── */
function umbrellaSvg(){
var s=sv('svg',{viewBox:'0 0 160 104','aria-hidden':'true',focusable:'false'});
var defs=sc(s,'defs',{});
var gd=sc(defs,'linearGradient',{id:'cub-g-canopy',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(gd,'stop',{offset:'0','stop-color':'#3f8a97'});sc(gd,'stop',{offset:'0.6','stop-color':'#27606f'});sc(gd,'stop',{offset:'1','stop-color':'#1a4453'});
var cl=sc(defs,'clipPath',{id:'cub-cp-canopy'});sc(cl,'path',{d:DOME_PATH});
sc(s,'path',{d:'M80 64 L80 88 Q80 99 91 97',fill:'none',stroke:'#a97b4e','stroke-width':4.2,'stroke-linecap':'round'});
sc(s,'path',{d:'M80 64 L80 88 Q80 99 91 97',fill:'none',stroke:'#e0b280','stroke-width':1.4,'stroke-linecap':'round',opacity:'0.6'});
sc(s,'path',{d:DOME_PATH,fill:'url(#cub-g-canopy)'});
var cg=sc(s,'g',{'clip-path':'url(#cub-cp-canopy)'});
sc(cg,'polygon',{points:'80,4 36,90 0,90 0,4',fill:'#16404f',opacity:'0.35'});
sc(cg,'polygon',{points:'80,4 124,90 160,90 160,4',fill:'#122f3c',opacity:'0.4'});
sc(cg,'path',{d:'M28 46 C40 22 60 14 82 13',fill:'none',stroke:'#eaf7fb','stroke-width':5,'stroke-linecap':'round',opacity:'0.22'});
sc(cg,'path',{d:'M104 16 C122 22 136 36 142 52',fill:'none',stroke:'#eaf7fb','stroke-width':3,'stroke-linecap':'round',opacity:'0.14'});
sc(s,'path',{d:'M80 7 L36 66 M80 7 L65 66 M80 7 L95 66 M80 7 L124 66',fill:'none',stroke:'#9fd0da','stroke-width':1.2,opacity:'0.4'});
sc(s,'path',{d:DOME_PATH,fill:'none',stroke:'#bfe6ee','stroke-width':1.8,'stroke-linejoin':'round',opacity:'0.85'});
sc(s,'path',{d:'M6 66 Q21 76 36 66 Q50.5 76 65 66 Q80 76 95 66 Q109.5 76 124 66 Q139 76 154 66',fill:'none',stroke:'#d6f2f6','stroke-width':1.8,opacity:'0.65','stroke-linecap':'round'});
sc(s,'path',{d:'M80 2 L80 9',fill:'none',stroke:'#a97b4e','stroke-width':3,'stroke-linecap':'round'});
sc(s,'circle',{cx:80,cy:2,r:3.4,fill:'#ffd28a',stroke:'#a97b4e','stroke-width':1.2});
sc(s,'ellipse',{cx:46,cy:50,rx:2.4,ry:3.4,fill:'#d6f2f6',opacity:'0.55'});
sc(s,'ellipse',{cx:112,cy:44,rx:2,ry:2.8,fill:'#d6f2f6',opacity:'0.45'});
return s;
}
function heartSvg(){var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M12 21 C4 15 2 10 5.5 6.5 C8 4 11 5 12 7.5 C13 5 16 4 18.5 6.5 C22 10 20 15 12 21 Z',fill:'#ff9fb8',stroke:'#fff4f7','stroke-width':1.4});return s;}
function wetSvg(){var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M12 2 C12 2 5 11 5 15 A7 7 0 0 0 19 15 C19 11 12 2 12 2 Z',fill:'#8fd0ff',stroke:'#dff2ff','stroke-width':1.4});return s;}
function thumbSvg(){var s=sv('svg',{viewBox:'0 0 40 40','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M7 23 C7 13 13 7 20 7 C27 7 33 13 33 23 Q29.5 26.5 26 23 Q23 26.5 20 23 Q17 26.5 14 23 Q10.5 26.5 7 23 Z',fill:'#5a3a18'});sc(s,'path',{d:'M20 23 V31 Q20 35 24.5 34',fill:'none',stroke:'#5a3a18','stroke-width':3.2,'stroke-linecap':'round'});return s;}
function speakerSvg(){var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z',fill:'#f0dcb4'});sc(s,'path',{class:'cub-spk-on',d:'M16 9.5 Q18.4 12 16 14.5 M18.6 7 Q22.6 12 18.6 17',fill:'none',stroke:'#f0dcb4','stroke-width':2,'stroke-linecap':'round'});sc(s,'path',{class:'cub-spk-off',d:'M16 9 L21 15 M21 9 L16 15',fill:'none',stroke:'#c8b48c','stroke-width':2.2,'stroke-linecap':'round'});return s;}

var CSS_TEXT=`.cub-root,.cub-root *,.cub-root *::before,.cub-root *::after{box-sizing:border-box}
.cub-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.2vw,12px);padding-bottom:calc(clamp(6px,1.2vw,12px) + env(safe-area-inset-bottom,0px));line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:radial-gradient(120% 90% at 50% 0%,#13223c 0%,#0b1424 55%,#070d18 100%)}
.cub-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,820px);max-height:100%;overflow:hidden;border-radius:24px;border:1.5px solid rgba(255,214,150,.34);background:linear-gradient(180deg,#101c32,#0a1322);box-shadow:0 18px 40px rgba(2,6,14,.6),inset 0 1px 0 rgba(255,235,200,.08)}
.cub-hud{position:relative;z-index:6;display:flex;align-items:center;gap:7px;padding:clamp(10px,1.6vh,14px) clamp(12px,3.2vw,16px) 0}
.cub-chip{display:flex;align-items:baseline;gap:5px;padding:5px 11px 6px;border-radius:999px;background:rgba(22,36,60,.78);border:1px solid rgba(255,214,150,.26);white-space:nowrap}
.cub-lab{font-size:clamp(9.5px,1.35vh,11.5px);font-weight:700;letter-spacing:.03em;color:#94a9c8}
.cub-val{font-size:clamp(14px,2.3vh,18px);font-weight:800;color:#ffe3b0;font-variant-numeric:tabular-nums}
.cub-mute{margin-left:auto;flex:0 0 auto;width:42px;height:42px;padding:0;border-radius:50%;border:1px solid rgba(255,214,150,.3);background:rgba(22,36,60,.78);cursor:pointer;display:flex;align-items:center;justify-content:center}
.cub-mute svg{width:20px;height:20px;display:block}
.cub-spk-off,.cub-root[data-muted="1"] .cub-spk-on{display:none}
.cub-root[data-muted="1"] .cub-spk-off{display:block}
.cub-mute:focus-visible,.cub-track:focus-visible{outline:2px solid #ffd28a;outline-offset:2px}
.cub-bar{position:relative;z-index:5;height:5px;margin:9px clamp(14px,3.6vw,18px) 0;border-radius:999px;background:rgba(255,255,255,.09);overflow:hidden}
.cub-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#ffd28a,#ff9f6e 55%,#7fd0c0 100%);transition:width .08s linear}
.cub-bar.cub-low .cub-bar-fill{background:linear-gradient(90deg,#ff9f6e,#ff7a7a)}
.cub-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;margin:10px clamp(10px,2.8vw,14px) 0;border-radius:18px;overflow:hidden;background:#0d1729;box-shadow:inset 0 0 0 1px rgba(255,235,200,.14),inset 0 0 40px rgba(2,6,16,.55);touch-action:none}
.cub-scene{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.cub-ripple{transform-box:fill-box;transform-origin:center;animation:cub-ripple 3.6s ease-out infinite}
@keyframes cub-ripple{0%{transform:scale(.4);opacity:.5}100%{transform:scale(1.3);opacity:0}}
.cub-rain{position:absolute;inset:-6% -10%;z-index:2;pointer-events:none;overflow:hidden;transform:skewX(-6deg);transition:transform .5s ease}
.cub-rain.cub-wind-r{transform:skewX(-11deg)}
.cub-rain.cub-wind-l{transform:skewX(-1deg)}
.cub-rdrop{position:absolute;top:0;width:1.3px;height:clamp(14px,3.8vh,24px);border-radius:999px;background:linear-gradient(180deg,rgba(200,224,255,0),rgba(200,224,255,.7));opacity:.45;animation:cub-fall linear infinite}
.cub-rdrop-x{display:none;width:1.6px;opacity:.75}
.cub-rain.cub-shower .cub-rdrop-x{display:block}
@keyframes cub-fall{0%{transform:translate3d(0,-12%,0)}100%{transform:translate3d(0,calc(var(--cub-sh,600px) * 1.12),0)}}
.cub-cat{position:absolute;left:0;top:0;z-index:4;pointer-events:none;will-change:transform}
.cub-cat svg{display:block;width:100%;height:100%;overflow:visible}
.cub-root[data-cat="happy"] .cub-cat{filter:drop-shadow(0 0 12px rgba(255,208,138,.4))}
.cub-root[data-cat="happy"] .cub-face-sad,.cub-root[data-cat="sad"] .cub-face-happy{display:none}
.cub-ear{transform-box:fill-box;transform-origin:50% 100%;transition:transform .14s ease}
.cub-umb{position:absolute;left:0;top:0;z-index:5;pointer-events:none;will-change:transform;transform-origin:50% 100%}
.cub-umb svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 5px 8px rgba(2,6,16,.5))}
.cub-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.cub-heart{position:absolute;width:var(--cub-hs,22px);height:var(--cub-hs,22px);margin:calc(var(--cub-hs,22px) * -0.5) 0 0 calc(var(--cub-hs,22px) * -0.5);animation:cub-rise .78s ease-out forwards}
.cub-heart svg,.cub-wet svg{display:block;width:100%;height:100%}
.cub-wet{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;animation:cub-wet .66s ease-out forwards}
.cub-puff{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:radial-gradient(circle,rgba(200,220,250,.8),rgba(200,220,250,0) 70%);animation:cub-puff .5s ease-out forwards}
.cub-tick{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:1.5px solid rgba(255,226,174,.9);animation:cub-tick .5s ease-out forwards}
@keyframes cub-rise{0%{opacity:0;transform:translateY(6px) scale(.3)}22%{opacity:1;transform:translateY(-8px) scale(1.1)}100%{opacity:0;transform:translateY(-40px) scale(.85)}}
@keyframes cub-wet{0%{opacity:0;transform:translateY(0) scale(.4)}20%{opacity:1;transform:translateY(-6px) scale(1.05)}100%{opacity:0;transform:translateY(26px) scale(.8)}}
@keyframes cub-puff{0%{opacity:0;transform:scale(.4)}25%{opacity:.8}100%{opacity:0;transform:translate(var(--cub-pdx,0px),-10px) scale(1.5)}}
@keyframes cub-tick{0%{opacity:.9;transform:scale(.3)}100%{opacity:0;transform:scale(1.5)}}
.cub-toast{position:absolute;left:50%;top:24%;z-index:7;transform:translate(-50%,-50%);padding:5px 15px 6px;border-radius:999px;font-size:clamp(14px,2.4vh,18px);font-weight:800;letter-spacing:.01em;white-space:nowrap;pointer-events:none;opacity:0;background:rgba(14,24,42,.86);border:1px solid rgba(255,214,150,.55);color:#ffe2ae;box-shadow:0 6px 16px rgba(2,6,16,.45)}
.cub-toast.cub-toast-sad{background:rgba(14,26,46,.86);border-color:rgba(140,190,230,.5);color:#a8d4f2}
.cub-toast.cub-toast-on{animation:cub-toast .55s ease-out both}
@keyframes cub-toast{0%{opacity:0;transform:translate(-50%,-30%) scale(.85)}20%{opacity:1;transform:translate(-50%,-50%) scale(1.05)}70%{opacity:1;transform:translate(-50%,-56%) scale(1)}100%{opacity:0;transform:translate(-50%,-72%) scale(.98)}}
.cub-banner{position:absolute;left:50%;top:38%;z-index:10;width:min(72%,280px);padding:14px 10px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;opacity:0;transform:translate(-50%,-50%) scale(.5);border-radius:26px;background:rgba(12,22,40,.72);border:1.5px solid rgba(255,224,160,.55);box-shadow:0 14px 34px rgba(2,6,16,.5),inset 0 0 30px rgba(255,200,120,.08)}
.cub-banner[data-show="1"]{animation:cub-banner 1s cubic-bezier(.2,.9,.3,1.1) both}
.cub-banner-t{font-size:clamp(40px,9vh,68px);font-weight:800;letter-spacing:-.02em;line-height:1;color:#ffe0a4;text-shadow:0 2px 0 rgba(120,70,20,.5),0 0 18px rgba(255,190,110,.35);white-space:nowrap}
.cub-banner-sub{margin-top:4px;font-size:clamp(11px,1.7vh,13px);font-weight:700;letter-spacing:.06em;color:#b9c8e0;white-space:nowrap}
@keyframes cub-banner{0%{opacity:0;transform:translate(-50%,-50%) scale(.5)}18%{opacity:1;transform:translate(-50%,-50%) scale(1.06)}30%,74%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-60%) scale(1.03)}}
.cub-ctrl{position:relative;z-index:6;flex:0 0 auto;padding:8px clamp(12px,3.4vw,16px) clamp(10px,1.6vh,14px)}
.cub-hint{display:flex;align-items:center;justify-content:center;gap:6px;margin:0 2px 8px;font-size:clamp(10.5px,1.6vh,12.5px);font-weight:600;letter-spacing:.01em;color:#9db1cf;white-space:nowrap}
.cub-kbd{padding:1px 6px 2px;border-radius:6px;background:rgba(255,235,200,.1);border:1px solid rgba(255,235,200,.28);font-family:inherit;font-size:.88em;font-weight:700;color:#f0dcb4}
.cub-track{--cub-thumb:clamp(48px,7.6vh,56px);--cub-pad:calc(var(--cub-thumb) / 2 + 5px);position:relative;height:clamp(64px,9.6vh,78px);border-radius:20px;border:1px solid rgba(255,220,170,.32);background:linear-gradient(180deg,#1a2a45 0%,#12203a 100%);box-shadow:inset 0 1px 0 rgba(255,235,200,.1),0 8px 18px rgba(2,6,16,.45);touch-action:none;cursor:pointer;overflow:hidden;-webkit-tap-highlight-color:transparent}
.cub-rail{position:absolute;left:var(--cub-pad);right:var(--cub-pad);top:50%;height:4px;margin-top:-2px;border-radius:999px;background:rgba(255,235,200,.14)}
.cub-thumb{position:absolute;left:0;top:0;width:var(--cub-thumb);height:var(--cub-thumb);border-radius:50%;transform:translate(-50%,-50%);border:2px solid #fff1d2;background:radial-gradient(circle at 34% 28%,#fff6e0,#ffd18c 58%,#e9a254);box-shadow:0 3px 0 #8a5a26,0 8px 16px rgba(2,6,16,.5);display:flex;align-items:center;justify-content:center;pointer-events:none;transition:transform .08s ease-out}
.cub-thumb svg{display:block;width:62%;height:62%}
.cub-thumb.cub-thumb-on{transform:translate(-50%,-50%) scale(1.07)}
.cub-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,8,18,.68);animation:cub-fade .22s ease-out both}
.cub-res{width:min(100%,340px);max-height:100%;overflow:auto;padding:20px 16px 18px;border-radius:22px;border:1px solid rgba(255,214,150,.45);background:linear-gradient(180deg,#15243f,#0d182c);box-shadow:0 16px 38px rgba(0,0,0,.55);text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px;color:#f3ead8}
.cub-rtitle{font-size:clamp(13px,2vh,15px);font-weight:700;letter-spacing:.04em;color:#ffd28a}
.cub-rscore{font-size:clamp(42px,8.4vh,58px);font-weight:800;line-height:1;color:#fff2d8}
.cub-rscore small{font-size:.36em;margin-left:4px;color:#ffd28a}
.cub-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#ffe3a6,#f5bf6a);border:1px solid #a6742a;color:#4a2f08;font-weight:800;font-size:clamp(11.5px,1.9vh,14px)}
.cub-rbadge.cub-none{background:rgba(255,235,200,.1);border-color:rgba(255,235,200,.25);color:#a9bcda}
.cub-rsum{font-size:clamp(12px,2vh,15px);font-weight:700;color:#f3e6d0}
.cub-rnote,.cub-rdet{font-size:clamp(10px,1.6vh,12.5px);font-weight:500;color:#8ea3c4}
@keyframes cub-fade{from{opacity:0}to{opacity:1}}
.cub-root[data-reduce="1"] .cub-ripple,.cub-root[data-reduce="1"] .cub-rdrop{display:none}
.cub-root[data-reduce="1"] .cub-heart,.cub-root[data-reduce="1"] .cub-wet,.cub-root[data-reduce="1"] .cub-puff,.cub-root[data-reduce="1"] .cub-tick,.cub-root[data-reduce="1"] .cub-toast.cub-toast-on,.cub-root[data-reduce="1"] .cub-banner[data-show="1"]{animation:cub-fade .5s linear both}
@media (hover:none){.cub-kbd{display:none}}`;

function noopState(){return{id:GID,keyPrefix:KPREFIX,phase:'noop',mode:'short',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,boosterRate:0,boosterTier:'none',covered:false,mood:'sad',coveredMs:0,wetMs:0,coverRatio:0,dryness:DRY0,dryRatio:1,showers:0,catX:0,umbrellaU:0,muted:false,durationMs:DEFMS,timeLeftMs:0,stageW:0,stageH:0};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

var activeCtl=null;

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[cat-umbrella] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=normDur(opts.durationMs);
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var mode=dur>=LONGMS?'long':'short';
var th=boosterTh(dur);
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
var finished=false,stopped=false,destroyed=false,phase='play';
var muted=false,userActed=false;
var W=320,H=420,groundY=350,catW=90,catH=99,umbW=130,umbH=85,span=57,catTop=250,catInit=false;
var cat={x:0,dir:1,tele:false,teleUntil:0,moving:false,moveStart:0,moveEnd:0,fromX:0,toX:0,nextMoveAt:0,pendingTo:0,hopY:0};
var u=0.30,umbX=0,tilt=0,lastU=0.30;
var covered=false,coverAcc=0,wetAcc=0,coveredMs=0,wetMs=0,baseScore=0,dryness=DRY0,dryBonus=0,finalScore=0,showers=0,wetCount=0;
var nextHeartAt=0,nextTickAt=0,nextWetAt=0,nextShowerAt=0,showerUntil=0;
var startedAt=nowT(),lastT=startedAt,endAt=startedAt+dur;
var keyL=false,keyR=false,ptrId=null,dragging=false;
var timers=new Set(),rafId=0,closeTimer=0;
var actx=null,noiseBuf=null,rainNodes=null,seed=987654321;
var lastScoreTxt='',lastDryTxt='';

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

/* ── 스타일·DOM ── */
ensureStyle();
var rootEl=mk('div','cub-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-qk-keyprefix',KPREFIX);
rootEl.setAttribute('data-emoji',GEMO);
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.setAttribute('data-phase','play');
rootEl.setAttribute('data-cat','sad');
rootEl.setAttribute('data-muted','0');
if(reduceMotion)rootEl.setAttribute('data-reduce','1');

var card=mk('div','cub-card');
var hud=mk('div','cub-hud');
function chip(lab){var c=mk('div','cub-chip');c.appendChild(mk('span','cub-lab',lab));var v=mk('b','cub-val','0');c.appendChild(v);return{el:c,val:v};}
var chScore=chip('점수');chScore.el.setAttribute('data-art','score-chip');
var chDry=chip('뽀송함');chDry.el.setAttribute('data-art','dry-chip');chDry.val.textContent='100%';
hud.appendChild(chScore.el);hud.appendChild(chDry.el);
var muteBtn=mk('button','cub-mute');muteBtn.type='button';muteBtn.setAttribute('data-art','mute-button');
muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
muteBtn.appendChild(speakerSvg());
hud.appendChild(muteBtn);
var barWrap=mk('div','cub-bar');barWrap.setAttribute('data-art','time-bar');
var barFill=mk('i','cub-bar-fill');barWrap.appendChild(barFill);

var stage=mk('div','cub-stage');stage.setAttribute('data-art','stage');
stage.appendChild(sceneSvg());
var rainEl=mk('div','cub-rain');rainEl.setAttribute('data-art','rain-layer');rainEl.setAttribute('aria-hidden','true');
var ri,rd;
for(ri=0;ri<RAIN_N;ri++){
rd=mk('i','cub-rdrop');
rd.style.left=(Math.random()*112-6).toFixed(1)+'%';
rd.style.opacity=(0.36+Math.random()*0.42).toFixed(2);
rd.style.animationDuration=(0.78+Math.random()*0.75).toFixed(2)+'s';
rd.style.animationDelay=(-Math.random()*1.6).toFixed(2)+'s';
rainEl.appendChild(rd);
}
for(ri=0;ri<RAIN_SHOWER_N;ri++){
rd=mk('i','cub-rdrop cub-rdrop-x');
rd.style.left=(Math.random()*112-6).toFixed(1)+'%';
rd.style.animationDuration=(0.55+Math.random()*0.4).toFixed(2)+'s';
rd.style.animationDelay=(-Math.random()*1.1).toFixed(2)+'s';
rainEl.appendChild(rd);
}
stage.appendChild(rainEl);
var fxEl=mk('div','cub-fx');fxEl.setAttribute('data-art','heart-fx');fxEl.setAttribute('aria-hidden','true');
var toastEl=mk('div','cub-toast');toastEl.setAttribute('data-art','sfx-text');toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');
var catEl=mk('div','cub-cat');catEl.setAttribute('data-art','cat-body');catEl.setAttribute('aria-hidden','true');catEl.appendChild(catSvg());
var umbEl=mk('div','cub-umb');umbEl.setAttribute('data-art','umbrella-item');umbEl.setAttribute('aria-hidden','true');umbEl.appendChild(umbrellaSvg());
stage.appendChild(catEl);stage.appendChild(umbEl);stage.appendChild(fxEl);stage.appendChild(toastEl);
var bannerEl=mk('div','cub-banner');bannerEl.setAttribute('data-art','command-banner');bannerEl.setAttribute('aria-hidden','true');bannerEl.setAttribute('data-show','0');
bannerEl.appendChild(mk('span','cub-banner-t','씌워!'));
bannerEl.appendChild(mk('span','cub-banner-sub','고양이에게!'));
stage.appendChild(bannerEl);

var ctrl=mk('div','cub-ctrl');
var hintEl=mk('div','cub-hint');hintEl.setAttribute('data-art','hint-card');
hintEl.appendChild(mk('span','cub-hint-t','우산을 좌우로 움직여!'));
hintEl.appendChild(mk('kbd','cub-kbd','← →'));
var trackEl=mk('div','cub-track');trackEl.setAttribute('data-art','control-track');trackEl.setAttribute('tabindex','-1');trackEl.setAttribute('aria-label','우산 위치 슬라이더 (좌우로 드래그)');
var railEl=mk('div','cub-rail');
var thumbEl=mk('div','cub-thumb');thumbEl.setAttribute('data-art','control-thumb');thumbEl.setAttribute('aria-hidden','true');thumbEl.appendChild(thumbSvg());
railEl.appendChild(thumbEl);trackEl.appendChild(railEl);ctrl.appendChild(hintEl);ctrl.appendChild(trackEl);

card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(ctrl);
rootEl.appendChild(card);
container.appendChild(rootEl);

/* ── 측정·배치 ── */
function measure(){
var w=stage.clientWidth||320,h=stage.clientHeight||420;
if(!(w>10))w=320;if(!(h>10))h=420;
W=w;H=h;
groundY=H*0.82;
catW=clamp(Math.min(W*0.224,H*0.189),50,92); /* v3.10.1: 0.7× */
catH=catW*132/120;
umbW=clamp(Math.min(W*0.252,H*0.238),77,125); /* v3.10.1: 0.7× */
umbH=umbW*0.65;
span=umbW*0.44; /* 판정 박스도 우산 크기에 비례해 0.7× */
catTop=groundY+H*0.012-catH;
rootEl.style.setProperty('--cub-sh',H.toFixed(1)+'px');
catEl.style.width=catW.toFixed(1)+'px';catEl.style.height=catH.toFixed(1)+'px';
umbEl.style.width=umbW.toFixed(1)+'px';umbEl.style.height=umbH.toFixed(1)+'px';
if(!catInit){cat.x=W*0.62;catInit=true;}
cat.x=clamp(cat.x,W*0.12,W*0.88);
layout();
}
function layout(){
umbX=W*(U_MIN+U_SPAN*u);
thumbEl.style.left=(u*100).toFixed(2)+'%';
catEl.style.transform='translate3d('+(cat.x-catW/2).toFixed(1)+'px,'+(catTop+cat.hopY).toFixed(1)+'px,0)';
var ut=catTop+catH*0.05-umbH;
umbEl.style.transform='translate3d('+(umbX-umbW/2).toFixed(1)+'px,'+ut.toFixed(1)+'px,0) rotate('+tilt.toFixed(1)+'deg)';
}
function onResize(){measure();}

/* ── 사운드(Web Audio 합성) ── */
function ac(){
if(muted)return null;
try{
if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;actx=new AC();}
if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
return actx;
}catch(e){actx=null;return null;}
}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}rainNodes=null;noiseBuf=null;}
function getNoise(c){
if(noiseBuf)return noiseBuf;
var sr=c.sampleRate||44100,len=Math.floor(sr*1.5),buf=c.createBuffer(1,len,sr),d=buf.getChannelData(0),i;
for(i=0;i<len;i++){seed=(seed*1664525+1013904223)>>>0;d[i]=seed/2147483648-1;}
noiseBuf=buf;return buf;
}
function tone(freq,durMs,type,vol,delayMs,endFreq){
var c=muted?null:ac();if(!c)return;
try{
var t0=c.currentTime+(delayMs||0)/1000,d=durMs/1000;
var o=c.createOscillator(),g=c.createGain();
o.type=type||'sine';o.frequency.setValueAtTime(freq,t0);
if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
g.gain.setValueAtTime(0.0001,t0);
g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.012);
g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
o.connect(g);g.connect(c.destination);
o.start(t0);o.stop(t0+d+0.03);
}catch(e){}
}
function nz(durMs,vol,freq,q,delayMs){
var c=muted?null:ac();if(!c)return;
try{
var t0=c.currentTime+(delayMs||0)/1000,d=durMs/1000;
var sn=c.createBufferSource();sn.buffer=getNoise(c);
var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=q||0.8;
var g=c.createGain();g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
sn.connect(flt);flt.connect(g);g.connect(c.destination);
sn.start(t0);sn.stop(t0+d+0.03);
}catch(e){}
}
function startRain(){
if(muted||rainNodes)return;
var c=ac();if(!c)return;
try{
var sn=c.createBufferSource();sn.buffer=getNoise(c);sn.loop=true;
var lp2=c.createBiquadFilter();lp2.type='lowpass';lp2.frequency.value=820;lp2.Q.value=0.4;
var g=c.createGain();g.gain.setValueAtTime(0.0001,c.currentTime);g.gain.exponentialRampToValueAtTime(0.055,c.currentTime+0.3);
sn.connect(lp2);lp2.connect(g);g.connect(c.destination);
sn.start();
rainNodes={sn:sn,g:g};
}catch(e){rainNodes=null;}
}
function stopRain(){
var r=rainNodes;if(!r)return;rainNodes=null;
try{
if(actx){r.g.gain.cancelScheduledValues(actx.currentTime);r.g.gain.setTargetAtTime(0.0001,actx.currentTime,0.05);}
setTimeout(function(){try{r.sn.stop();}catch(e){}},320);
}catch(e){}
}
function sTick(){nz(34,0.06,2400,1.1);nz(30,0.04,3600,1.4,30);}
function sHappy(){tone(587.33,120,'triangle',0.07,0,740);tone(880,150,'sine',0.07,105,988);tone(987.77,210,'sine',0.05,225,784);}
function sWet(){tone(300,210,'triangle',0.08,0,170);tone(214,240,'sine',0.06,60,140);}
function sShower(){nz(420,0.11,1200,0.5);tone(440,120,'sine',0.05,0,392);}
function sFinish(){var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone(seq[i],i===3?420:120,'sine',0.09,i*95);}

function userGesture(){
if(!userActed){userActed=true;startRain();}
else{var c=ac();if(c&&c.state==='suspended'&&c.resume){try{c.resume();}catch(e){}}}
}

/* ── 표시 ── */
function dryBonusNow(){return baseScore>0?Math.round(dryness*DRY_BONUS_MAX/DRY0):0;}
function liveScore(){return baseScore>0?baseScore+dryBonusNow():0;}
function updateHud(){
var t=String(finished?finalScore:liveScore());if(t!==lastScoreTxt){lastScoreTxt=t;chScore.val.textContent=t;}
t=Math.round(dryness)+'%';if(t!==lastDryTxt){lastDryTxt=t;chDry.val.textContent=t;}
}
function toast(txt,extra){
toastEl.textContent=txt;
toastEl.className='cub-toast'+(extra||'');
void toastEl.offsetWidth;
toastEl.className='cub-toast'+(extra||'')+' cub-toast-on';
}
function setCovered(on,t){
rootEl.setAttribute('data-cat',on?'happy':'sad');
if(on){
toast('뽀송!','');
sHappy();
nextHeartAt=t;nextTickAt=t;
}else{
toast((wetCount%2)?'빗방울!':'어푸!',' cub-toast-sad');
wetCount++;
sWet();
nextWetAt=t;
}
}
function spawnHeart(t){
var el=mk('div','cub-heart');el.setAttribute('data-art','heart');el.setAttribute('aria-hidden','true');
el.style.left=(cat.x+(Math.random()*16-8)).toFixed(1)+'px';
el.style.top=(catTop+cat.hopY+catH*0.05).toFixed(1)+'px';
el.style.setProperty('--cub-hs',clamp(catH*0.2,16,26).toFixed(0)+'px');
el.appendChild(heartSvg());
fxEl.appendChild(el);
later(function(){if(el.parentNode)el.parentNode.removeChild(el);},780);
}
function spawnWet(t){
var el=mk('div','cub-wet');el.setAttribute('data-art','wet-drop');el.setAttribute('aria-hidden','true');
el.style.left=(cat.x+(Math.random()*24-12)).toFixed(1)+'px';
el.style.top=(catTop+cat.hopY+catH*0.16).toFixed(1)+'px';
el.appendChild(wetSvg());
fxEl.appendChild(el);
later(function(){if(el.parentNode)el.parentNode.removeChild(el);},700);
}
function spawnTick(){
var el=mk('div','cub-tick');el.setAttribute('data-art','umbrella-splash');el.setAttribute('aria-hidden','true');
el.style.left=(umbX+(Math.random()*span*1.5-span*0.75)).toFixed(1)+'px';
el.style.top=(catTop+catH*0.05-umbH*0.62).toFixed(1)+'px';
fxEl.appendChild(el);
later(function(){if(el.parentNode)el.parentNode.removeChild(el);},500);
}
function spawnPuff(x,y,dx){
var el=mk('div','cub-puff');el.setAttribute('data-art','paw-dust');el.setAttribute('aria-hidden','true');
el.style.left=x.toFixed(1)+'px';el.style.top=y.toFixed(1)+'px';
el.style.setProperty('--cub-pdx',dx.toFixed(0)+'px');
fxEl.appendChild(el);
later(function(){if(el.parentNode)el.parentNode.removeChild(el);},560);
}

/* ── 고양이 이동 ── */
function beginMove(t,ramp){
/* v3.10.1: 예고 화살표 없이 바로 이동 — 다음 위치를 뽑아 곧장 옮겨요 */
var lo=W*0.12,hi=W*0.88,cur=cat.x,minD=W*0.20,maxD=W*0.52,to=cur,i,dir0,d;
for(i=0;i<8;i++){
dir0=Math.random()<0.5?-1:1;
d=minD+Math.random()*(maxD-minD);
to=clamp(cur+dir0*d,lo,hi);
if(Math.abs(to-cur)>=minD*0.9)break;
}
cat.dir=to>=cur?1:-1;
var dist=Math.abs(to-cat.x);
var speed=W*(0.52+0.24*ramp);
var sec=clamp(dist/speed,0.22,0.85);
cat.fromX=cat.x;cat.toX=to;cat.moveStart=t;cat.moveEnd=t+sec*1000;cat.moving=true;cat.tele=false;
spawnPuff(cat.x+cat.dir*catW*0.10,groundY-3,-cat.dir*12);
spawnPuff(cat.x+cat.dir*catW*0.26,groundY-1,cat.dir*16);
}
function startShower(t){
showers++;
showerUntil=t+1100;
rainEl.classList.add('cub-shower');
rainEl.classList.remove('cub-wind-l','cub-wind-r');
rainEl.classList.add((showers%2)?'cub-wind-l':'cub-wind-r');
toast('소나기!','');
sShower();
}

/* ── 시뮬레이션 ── */
function simulate(dt,t){
var ms=dt*1000,elapsed=t-startedAt;
var ramp=mode==='long'?clamp(elapsed/dur,0,1):0;
var kd=(keyR?1:0)-(keyL?1:0);
if(kd!==0){u=clamp(u+kd*KEY_SPEED*dt,0,1);}
if(mode==='long'&&nextShowerAt>0&&elapsed>=nextShowerAt){
startShower(t);
nextShowerAt=(showers===1)?dur*0.72:0;
}
if(showerUntil&&t>=showerUntil){showerUntil=0;rainEl.classList.remove('cub-shower','cub-wind-l','cub-wind-r');}
if(!cat.moving&&t>=cat.nextMoveAt)beginMove(t,ramp);
if(cat.moving){
var p=(t-cat.moveStart)/(cat.moveEnd-cat.moveStart);
if(p>=1){
p=1;cat.moving=false;cat.x=cat.toX;cat.hopY=0;
var pause=(mode==='long'?(300-120*ramp+Math.random()*160):(360+Math.random()*260));
cat.nextMoveAt=t+pause;
}else{
cat.x=cat.fromX+(cat.toX-cat.fromX)*p;
cat.hopY=-Math.abs(Math.sin(p*Math.PI*3))*catH*0.085;
}
}
var nowCov=Math.abs(cat.x-umbX)<=span;
if(nowCov!==covered)setCovered(nowCov,t);
covered=nowCov;
if(covered){
coveredMs+=ms;coverAcc+=ms;
while(coverAcc>=TICK_MS){coverAcc-=TICK_MS;baseScore+=COVER_PTS;}
if(t>=nextHeartAt){spawnHeart(t);nextHeartAt=t+HEART_GAP;}
if(t>=nextTickAt){spawnTick();sTick();nextTickAt=t+TICK_GAP;}
}else{
wetMs+=ms;wetAcc+=ms;
while(wetAcc>=TICK_MS){wetAcc-=TICK_MS;dryness=Math.max(0,dryness-WET_STEP);}
if(t>=nextWetAt){spawnWet(t);nextWetAt=t+WET_GAP;}
}
var tv=clamp((u-lastU)/Math.max(dt,0.001)*12,-14,14);
tilt+=(tv-tilt)*Math.min(1,dt*10);
lastU=u;
layout();
updateHud();
var left=dur-(t-startedAt);if(left<0)left=0;
barFill.style.width=(left/dur*100).toFixed(2)+'%';
barWrap.classList.toggle('cub-low',left<=Math.min(3000,dur*0.2));
}
function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT();
if(t>=endAt){finish();return;}
var dt=(t-lastT)/1000;
if(!(dt>0))dt=0;if(dt>0.05)dt=0.05;
lastT=t;
simulate(dt,t);
rafId=raf(tick);
}

/* ── 입력 (하단 전용 트랙 · 키보드) ── */
function setUFromClient(cx){
var r=railEl.getBoundingClientRect();if(!(r.width>1))return;
u=clamp((cx-r.left)/r.width,0,1);
layout();
}
function onTrackDown(ev){
if(!runningNow())return;
if(ev.pointerType==='mouse'&&ev.button!==0)return;
if(ev.preventDefault)ev.preventDefault();
userGesture();
dragging=true;ptrId=ev.pointerId;
if(trackEl.setPointerCapture){try{trackEl.setPointerCapture(ev.pointerId);}catch(e){}}
thumbEl.classList.add('cub-thumb-on');
setUFromClient(ev.clientX);
}
function onTrackMove(ev){
if(!dragging)return;
if(ptrId!=null&&ev.pointerId!=null&&ev.pointerId!==ptrId)return;
if(ev.preventDefault)ev.preventDefault();
setUFromClient(ev.clientX);
}
function onTrackUp(ev){
if(!dragging)return;
if(ptrId!=null&&ev.pointerId!=null&&ev.pointerId!==ptrId)return;
dragging=false;ptrId=null;
thumbEl.classList.remove('cub-thumb-on');
}
function isLeftKey(e){var k=e.key,cd=e.code||'';return k==='ArrowLeft'||cd==='ArrowLeft'||k==='a'||k==='A'||cd==='KeyA';}
function isRightKey(e){var k=e.key,cd=e.code||'';return k==='ArrowRight'||cd==='ArrowRight'||k==='d'||k==='D'||cd==='KeyD';}
function onKey(e){
if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
var L=isLeftKey(e),R=isRightKey(e);
if(!L&&!R)return;
if(isType(e.target)||isType(document.activeElement))return;
if(!runningNow())return;
if(e.preventDefault)e.preventDefault();
userGesture();
if(L)keyL=true;else keyR=true;
}
function onKeyUp(e){
if(isLeftKey(e))keyL=false;
if(isRightKey(e))keyR=false;
}
function onBlur(){keyL=false;keyR=false;dragging=false;ptrId=null;if(thumbEl)thumbEl.classList.remove('cub-thumb-on');}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
muted=!muted;
rootEl.setAttribute('data-muted',muted?'1':'0');
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(muted)stopRain();
else if(userActed){ac();startRain();tone(880,90,'sine',0.06);}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
document.removeEventListener('keyup',onKeyUp,false);
document.removeEventListener('pointermove',onTrackMove,false);
document.removeEventListener('pointerup',onTrackUp,false);
document.removeEventListener('pointercancel',onTrackUp,false);
trackEl.removeEventListener('pointerdown',onTrackDown,false);
muteBtn.removeEventListener('click',onMute,false);
if(root.removeEventListener)root.removeEventListener('resize',onResize,false);
if(root.removeEventListener)root.removeEventListener('blur',onBlur,false);
if(typeof ResizeObserver!=='undefined'&&ro){try{ro.disconnect();}catch(e){}ro=null;}
}

/* ── 결과·종료 ── */
function coverRatio(){return dur>0?clamp(coveredMs/dur,0,1):0;}
function statO(){
var rate=boosterFor(baseScore,dur);
return{score:finalScore,baseScore:baseScore,dryBonus:dryBonus,boosterRate:rate,boosterTier:tierFor(rate),
coveredMs:Math.round(coveredMs),wetMs:Math.round(wetMs),coverRatio:r3(coverRatio()),dryness:r3(dryness),dryRatio:r3(dryness/DRY0),
showers:showers,durationMs:dur,mode:mode};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','cub-over');overEl.setAttribute('data-art','result-card');
var res=mk('div','cub-res');res.setAttribute('role','status');
res.appendChild(mk('div','cub-rtitle',GNAME+' 결과'));
var rsc=mk('div','cub-rscore',String(finalScore));rsc.appendChild(mk('small','','점'));res.appendChild(rsc);
res.appendChild(mk('div','cub-rbadge'+(rate>0?'':' cub-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
res.appendChild(mk('div','cub-rsum','막은 시간 '+Math.round(coverRatio()*100)+'% · 뽀송함 '+Math.round(dryness)+'%'+(showers>0?(' · 소나기 '+showers+'번'):'')));
res.appendChild(mk('div','cub-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점 이상 +6% · '+th.mid+'점 이상 +3%'));
res.appendChild(mk('div','cub-rdet','기본 '+baseScore+'점 + 뽀송 보너스 '+dryBonus+'점 + 부스터 '+(finalScore-baseScore-dryBonus)+'점 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(res);rootEl.appendChild(overEl);
}
var overEl=null;
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
keyL=false;keyR=false;dragging=false;
rainEl.classList.remove('cub-shower','cub-wind-l','cub-wind-r');
bannerEl.setAttribute('data-show','0');
stopRain();
var rate=boosterFor(baseScore,dur);
dryBonus=baseScore>0?Math.round(dryness*DRY_BONUS_MAX/DRY0):0;
finalScore=(baseScore+dryBonus)>0?Math.round((baseScore+dryBonus)*(1+rate)):0;
chScore.val.textContent=String(finalScore);lastScoreTxt=String(finalScore);
barFill.style.width='0%';
toastEl.className='cub-toast';
phase='finished';rootEl.setAttribute('data-phase','finished');
sFinish();
if(!closeTimer)closeTimer=setTimeout(function(){closeTimer=0;cA();},900);
showResult(rate);
var st=statO();
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[cat-umbrella] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
keyL=false;keyR=false;dragging=false;
rainEl.classList.remove('cub-shower','cub-wind-l','cub-wind-r');
stopRain();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(closeTimer){clearTimeout(closeTimer);closeTimer=0;}
clearTimers();
detach();
stopRain();cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
removeStyleIfUnused();
}
function getState(){
var live=runningNow(),rate=boosterFor(baseScore,dur),t=nowT();
return{id:GID,keyPrefix:KPREFIX,phase:phase,mode:mode,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
score:finished?finalScore:liveScore(),baseScore:baseScore,dryBonus:finished?dryBonus:dryBonusNow(),boosterRate:rate,boosterTier:tierFor(rate),
covered:covered,mood:(rootEl.getAttribute('data-cat')||'sad'),coveredMs:Math.round(coveredMs),wetMs:Math.round(wetMs),
coverRatio:r3(coverRatio()),dryness:r3(dryness),dryRatio:r3(dryness/DRY0),showers:showers,
catX:W?r3(cat.x/W):0,catDir:cat.dir,catMoving:cat.moving,catTele:false,catAlert:false,
umbrellaU:r3(u),umbrellaX:W?r3(umbX/W):0,umbrellaSpan:W?r3(span/W):0,catSpan:W?r3(catW/W):0,
bannerShown:bannerEl.getAttribute('data-show')==='1',muted:muted,
durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-t))):0,stageW:W,stageH:H};
}

/* ── 시작 ── */
var ro=null;
trackEl.addEventListener('pointerdown',onTrackDown,false);
document.addEventListener('pointermove',onTrackMove,false);
document.addEventListener('pointerup',onTrackUp,false);
document.addEventListener('pointercancel',onTrackUp,false);
document.addEventListener('keydown',onKey,false);
document.addEventListener('keyup',onKeyUp,false);
muteBtn.addEventListener('click',onMute,false);
if(root.addEventListener){root.addEventListener('resize',onResize,false);root.addEventListener('blur',onBlur,false);}
if(typeof ResizeObserver!=='undefined'){try{ro=new ResizeObserver(function(){measure();});ro.observe(stage);}catch(e){ro=null;}}
cat.nextMoveAt=startedAt+720;
if(mode==='long')nextShowerAt=dur*0.42;
nextWetAt=startedAt+520;
measure();
updateHud();
barFill.style.width='100%';
bannerEl.setAttribute('data-show','1');
later(function(){bannerEl.setAttribute('data-show','0');},SPLASH_MS);
rafId=raf(tick);
later(finish,dur);
var ctl={stop:stop,destroy:destroy,getState:getState};
activeCtl=ctl;
return ctl;
}
function topStop(){if(activeCtl)activeCtl.stop();}
function topDestroy(){if(activeCtl)activeCtl.destroy();activeCtl=null;}

var CatUmbrellaAPI={id:GID,name:GNAME,emoji:GEMO,keyPrefix:KPREFIX,start:start,stop:topStop,destroy:topDestroy};
if(root)root.CatUmbrellaGame=CatUmbrellaAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=CatUmbrellaAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
