'use strict';
/*!
 * 🐱 비 오는 날 고양이 우산! (cat-umbrella) — Quizkiz 3~5초 초단타 미니게임 (단일 JS·인라인 CSS·SVG, 외부 요청 0)
 * window.CatUmbrellaGame = {id:'cat-umbrella', name:'비 오는 날 고양이 우산!', emoji:'🐱', keyPrefix:'cu', start, stop, destroy}
 * start(container,{durationMs,onFinish(score,stats)}) → {stop(), destroy(), getState()}
 * · durationMs 비유효/NaN/<=0 → 4500, 숫자 → clamp[3000,60000] · onFinish 자연 종료 1회 · stop()/destroy() 호출 0회
 * · 고양이 머리 위에 우산 씌우기: 하단 전용 슬라이더 트랙(76~92px, touch-action:none) + ←/→·A/D + 드래그 (손가락 가림 방지)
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

/* ── 인라인 SVG: 비 오는 밤 유리창 · 가로등 · 보케 · 물웅덩이 ── */
function sceneSvg(){
var s=sv('svg',{class:'cub-scene',viewBox:'0 0 400 600',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
var defs=sc(s,'defs',{});
var g1=sc(defs,'linearGradient',{id:'cub-g-sky',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(g1,'stop',{offset:'0','stop-color':'#1b2746'});
sc(g1,'stop',{offset:'0.5','stop-color':'#27395d'});
sc(g1,'stop',{offset:'1','stop-color':'#141e34'});
var g3=sc(defs,'radialGradient',{id:'cub-g-glow'});
sc(g3,'stop',{offset:'0','stop-color':'#ffe7ad','stop-opacity':'0.9'});
sc(g3,'stop',{offset:'1','stop-color':'#ffd98a','stop-opacity':'0'});
var bg=sc(s,'g',{'data-art':'bg-rain-night'});
sc(bg,'rect',{x:0,y:0,width:400,height:600,fill:'url(#cub-g-sky)'});
sc(bg,'ellipse',{cx:80,cy:110,rx:170,ry:100,fill:'#33487a',opacity:'0.38'});
sc(bg,'ellipse',{cx:330,cy:230,rx:150,ry:110,fill:'#2c2f5c',opacity:'0.36'});
sc(bg,'ellipse',{cx:190,cy:360,rx:190,ry:90,fill:'#24406a',opacity:'0.36'});
sc(bg,'path',{d:'M0 486 V420 h34 v-20 h30 v38 h32 v-28 h34 v22 h30 v-28 h36 v38 h30 v-28 h32 v22 h32 v28 h34 v18 h44 v70 Z',fill:'#17233c',opacity:'0.92'});
var wins=[[44,414,5,6],[70,418,5,6],[140,420,5,6],[206,424,5,6],[300,424,5,6]],i,j;
for(i=0;i<wins.length;i++){var w=wins[i];sc(bg,'rect',{x:w[0],y:w[1],width:w[2],height:w[3],rx:1,fill:'#ffd98a',opacity:(0.4+0.12*(i%3))});}
var gl=[40,150,270];
for(j=0;j<gl.length;j++)sc(bg,'line',{x1:gl[j],y1:0,x2:gl[j]-8,y2:600,stroke:'#bcd4ff','stroke-width':2,'stroke-opacity':'0.07'});
var bk=sc(s,'g',{'data-art':'bokeh-lights'});
var bokeh=[[54,120,20,'#ffd98a','0.2'],[112,74,9,'#ffe8b2','0.42'],[262,96,24,'#ffd98a','0.16'],[352,158,8,'#9fe3d0','0.45'],[36,250,12,'#f7b7c8','0.26'],[232,196,7,'#ffe9b0','0.5'],[300,36,6,'#ffe8b2','0.45']];
for(i=0;i<bokeh.length;i++){var b=bokeh[i];sc(bk,'circle',{cx:b[0],cy:b[1],r:b[2],fill:b[3],opacity:b[4]});}
var lp=sc(s,'g',{'data-art':'streetlamp'});
sc(lp,'polygon',{points:'296,132 306,132 400,486 226,486',fill:'#ffd98a',opacity:'0.15'});
sc(lp,'polygon',{points:'298,132 304,132 366,486 262,486',fill:'#ffd98a',opacity:'0.13'});
sc(lp,'rect',{x:330,y:126,width:6,height:360,fill:'#0d172a'});
sc(lp,'path',{d:'M333 130 C333 112 316 108 304 112',fill:'none',stroke:'#0d172a','stroke-width':6,'stroke-linecap':'round'});
sc(lp,'path',{d:'M284 116 Q300 96 316 116 Z',fill:'#243352'});
sc(lp,'ellipse',{cx:300,cy:118,rx:15,ry:7,fill:'#ffe2a2'});
sc(lp,'circle',{cx:300,cy:122,r:34,fill:'url(#cub-g-glow)'});
var pg=sc(s,'g',{'data-art':'puddle-ground'});
sc(pg,'rect',{x:0,y:482,width:400,height:118,fill:'#1b2a45'});
sc(pg,'line',{x1:0,y1:482,x2:400,y2:482,stroke:'#4a6b9c','stroke-width':1.5,opacity:'0.5'});
sc(pg,'ellipse',{cx:302,cy:540,rx:52,ry:12,fill:'#ffd98a',opacity:'0.22'});
sc(pg,'ellipse',{cx:96,cy:534,rx:74,ry:13,fill:'#2c486f',opacity:'0.85'});
sc(pg,'ellipse',{cx:300,cy:554,rx:86,ry:14,fill:'#2c486f',opacity:'0.85'});
var rp=[[96,534,30,6],[300,554,36,7]],k;
for(k=0;k<rp.length;k++)sc(pg,'ellipse',{cx:rp[k][0],cy:rp[k][1],rx:rp[k][2],ry:rp[k][3],fill:'none',stroke:'#cfe3ff','stroke-width':1.3,opacity:'0.35',class:'cub-ripple',style:'animation-delay:'+(k*0.9).toFixed(2)+'s'});
return s;
}
/* ── 인라인 SVG: 크림/삼색 아기 고양이 (방긋 / 시무룩 얼굴 2종) ── */
function catSvg(){
var s=sv('svg',{viewBox:'0 0 120 132','aria-hidden':'true',focusable:'false'});
sc(s,'ellipse',{cx:60,cy:127,rx:42,ry:6,fill:'#0a1224',opacity:'0.55'});
sc(s,'path',{d:'M92 108 C118 104 116 76 100 78',fill:'none',stroke:'#f3c17f','stroke-width':10,'stroke-linecap':'round'});
sc(s,'ellipse',{cx:60,cy:98,rx:33,ry:27,fill:'#fff3de'});
sc(s,'ellipse',{cx:80,cy:92,rx:11,ry:10,fill:'#f4ae63',opacity:'0.9'});
sc(s,'ellipse',{cx:40,cy:106,rx:10,ry:8,fill:'#a37c5c',opacity:'0.75'});
sc(s,'ellipse',{cx:47,cy:121,rx:9,ry:5,fill:'#fffaf0'});
sc(s,'ellipse',{cx:73,cy:121,rx:9,ry:5,fill:'#fffaf0'});
var eL=sc(s,'g',{class:'cub-ear cub-ear-l'});
sc(eL,'path',{d:'M33 34 L27 6 L55 21 Z',fill:'#fff3de',stroke:'#ecd5ae','stroke-width':1.2,'stroke-linejoin':'round'});
var eR=sc(s,'g',{class:'cub-ear cub-ear-r'});
sc(eR,'path',{d:'M87 34 L93 6 L65 21 Z',fill:'#fff3de',stroke:'#ecd5ae','stroke-width':1.2,'stroke-linejoin':'round'});
sc(s,'circle',{cx:60,cy:52,r:32,fill:'#fff6e6',stroke:'#ecd5ae','stroke-width':1.2});
sc(s,'path',{d:'M76 24 C90 30 93 46 84 58 C80 46 74 38 68 31 Z',fill:'#f4ae63',opacity:'0.88'});
sc(s,'circle',{cx:37,cy:56,r:6,fill:'#a37c5c',opacity:'0.7'});
sc(s,'path',{d:'M55 30 L57 37 M60 28 L60 36 M65 30 L63 37',fill:'none',stroke:'#e3a35c','stroke-width':2.4,'stroke-linecap':'round'});
sc(s,'path',{d:'M22 56 L37 54 M22 63 L37 61 M98 56 L83 54 M98 63 L83 61',fill:'none',stroke:'#d3bd9c','stroke-width':1.3,'stroke-linecap':'round'});
sc(s,'path',{d:'M56.5 57 L63.5 57 L60 61 Z',fill:'#f09aa2'});
var fh=sc(s,'g',{'data-art':'cat-face-happy',class:'cub-face-happy'});
sc(fh,'path',{d:'M43 51 Q50 44 57 51 M63 51 Q70 44 77 51',fill:'none',stroke:'#4a3524','stroke-width':3.2,'stroke-linecap':'round'});
sc(fh,'path',{d:'M54 63 Q57 67 60 63 Q63 67 66 63',fill:'none',stroke:'#4a3524','stroke-width':2.3,'stroke-linecap':'round'});
sc(fh,'ellipse',{cx:60,cy:59,rx:20,ry:5,fill:'#f9b3bd',opacity:'0.45'});
var fs=sc(s,'g',{'data-art':'cat-face-sad',class:'cub-face-sad'});
sc(fs,'ellipse',{cx:50,cy:53,rx:4.2,ry:4.8,fill:'#4a3524'});
sc(fs,'ellipse',{cx:70,cy:53,rx:4.2,ry:4.8,fill:'#4a3524'});
sc(fs,'path',{d:'M41 50 L55 44 M79 50 L65 44',fill:'none',stroke:'#4a3524','stroke-width':2.4,'stroke-linecap':'round'});
sc(fs,'path',{d:'M54 66 Q60 60 66 66',fill:'none',stroke:'#4a3524','stroke-width':2.4,'stroke-linecap':'round'});
sc(fs,'path',{d:'M74 60 C74 60 70 66 70 69 A4 4 0 0 0 78 69 C78 66 74 60 74 60 Z',fill:'#9fd4ff'});
return s;
}
/* ── 인라인 SVG: 노랑/민트 파스텔 우산 ── */
function umbrellaSvg(){
var s=sv('svg',{viewBox:'0 0 160 104','aria-hidden':'true',focusable:'false'});
var defs=sc(s,'defs',{});
var gy=sc(defs,'linearGradient',{id:'cub-g-canopy',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(gy,'stop',{offset:'0','stop-color':'#ffe08a'});
sc(gy,'stop',{offset:'1','stop-color':'#f2a73b'});
var gm=sc(defs,'linearGradient',{id:'cub-g-mint',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(gm,'stop',{offset:'0','stop-color':'#c4f0de'});
sc(gm,'stop',{offset:'1','stop-color':'#74cdb0'});
var cp=sc(defs,'clipPath',{id:'cub-cp-canopy'});
sc(cp,'path',{d:DOME_PATH});
sc(s,'path',{d:'M80 64 L80 86 Q80 96 90 94',fill:'none',stroke:'#8a5a2e','stroke-width':4.5,'stroke-linecap':'round'});
sc(s,'path',{d:DOME_PATH,fill:'url(#cub-g-canopy)'});
var cl=sc(s,'g',{'clip-path':'url(#cub-cp-canopy)'});
sc(cl,'polygon',{points:'80,4 36,90 0,90 0,4',fill:'url(#cub-g-mint)',opacity:'0.92'});
sc(cl,'polygon',{points:'80,4 124,90 160,90 160,4',fill:'url(#cub-g-mint)',opacity:'0.92'});
sc(s,'path',{d:'M80 8 L36 66 M80 8 L65 66 M80 8 L95 66 M80 8 L124 66',fill:'none',stroke:'#c8811f','stroke-width':1.5,opacity:'0.65'});
sc(s,'path',{d:DOME_PATH,fill:'none',stroke:'#b97a22','stroke-width':2.2,'stroke-linejoin':'round'});
sc(s,'path',{d:'M6 66 Q21 76 36 66 Q50.5 76 65 66 Q80 76 95 66 Q109.5 76 124 66 Q139 76 154 66',fill:'none',stroke:'#fff3c9','stroke-width':2.4,opacity:'0.85','stroke-linecap':'round'});
sc(s,'path',{d:'M80 2 L80 12',fill:'none',stroke:'#b97a22','stroke-width':3.4,'stroke-linecap':'round'});
sc(s,'circle',{cx:80,cy:2,r:4,fill:'#ffe08a',stroke:'#b97a22','stroke-width':1.4});
return s;
}

function heartSvg(){var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M12 21 C4 15 2 10 5.5 6.5 C8 4 11 5 12 7.5 C13 5 16 4 18.5 6.5 C22 10 20 15 12 21 Z',fill:'#ff9fb8',stroke:'#fff4f7','stroke-width':1.6});return s;}
function wetSvg(){var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M12 2 C12 2 5 11 5 15 A7 7 0 0 0 19 15 C19 11 12 2 12 2 Z',fill:'#8fd0ff',stroke:'#dff2ff','stroke-width':1.6});return s;}
function arrowSvg(){var s=sv('svg',{viewBox:'0 0 34 34','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M8 8 L18 17 L8 26 M17 8 L27 17 L17 26',fill:'none',stroke:'#ffe08a','stroke-width':3.6,'stroke-linecap':'round','stroke-linejoin':'round'});return s;}
function thumbSvg(){var s=sv('svg',{viewBox:'0 0 40 40','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M7 23 C7 13 13 7 20 7 C27 7 33 13 33 23 Q29.5 26.5 26 23 Q23 26.5 20 23 Q17 26.5 14 23 Q10.5 26.5 7 23 Z',fill:'#6b4418'});sc(s,'path',{d:'M20 23 V31 Q20 35 24.5 34',fill:'none',stroke:'#6b4418','stroke-width':3.2,'stroke-linecap':'round'});return s;}
function speakerSvg(){var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});sc(s,'path',{d:'M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z',fill:'#5a4326'});sc(s,'path',{class:'cub-spk-on',d:'M16 9.5 Q18.4 12 16 14.5 M18.6 7 Q22.6 12 18.6 17',fill:'none',stroke:'#5a4326','stroke-width':2,'stroke-linecap':'round'});sc(s,'path',{class:'cub-spk-off',d:'M16 9 L21 15 M21 9 L16 15',fill:'none',stroke:'#8a5a2e','stroke-width':2.2,'stroke-linecap':'round'});return s;}

var CSS_TEXT=`.cub-root,.cub-root *,.cub-root *::before,.cub-root *::after{box-sizing:border-box}
.cub-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.2vw,12px);padding-bottom:calc(clamp(6px,1.2vw,12px) + env(safe-area-inset-bottom,0px));line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:radial-gradient(120% 90% at 50% 0%,#243356 0%,#1b2742 55%,#121a2c 100%)}
.cub-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,820px);max-height:100%;overflow:hidden;border-radius:26px;border:3px solid #f4e6c8;background:linear-gradient(180deg,#1f2d4a,#16223a);box-shadow:0 14px 34px rgba(6,10,22,.55)}
.cub-hud{position:relative;z-index:6;display:flex;align-items:center;gap:6px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.cub-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:#fff6e4;border:1.5px solid #e0c79a;white-space:nowrap}
.cub-lab{font-size:clamp(9.5px,1.35vh,11.5px);font-weight:800;color:#8a6a45}
.cub-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#3b2c1a;font-variant-numeric:tabular-nums}
.cub-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #e0c79a;background:#f6e6c6;box-shadow:0 3px 0 #a98a5c;cursor:pointer;display:flex;align-items:center;justify-content:center}
.cub-mute svg{width:22px;height:22px;display:block}
.cub-spk-off,.cub-root[data-muted="1"] .cub-spk-on{display:none}
.cub-root[data-muted="1"] .cub-spk-off{display:block}
.cub-mute:focus-visible,.cub-track:focus-visible{outline:3px solid #ffd98a;outline-offset:2px}
.cub-bar{position:relative;z-index:5;height:9px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#2b3d5c;overflow:hidden}
.cub-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#ffd98a,#f7b678 55%,#a8e3cf 100%);transition:width .08s linear}
.cub-bar.cub-low .cub-bar-fill{background:linear-gradient(90deg,#f7a4a4,#ffd98a)}
.cub-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:20px;overflow:hidden;background:#1f2d4a;box-shadow:inset 0 0 0 1.5px rgba(255,235,200,.28),inset 0 0 26px rgba(4,8,20,.5);touch-action:none}
.cub-scene{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.cub-ripple{transform-box:fill-box;transform-origin:center;animation:cub-ripple 3.2s ease-out infinite}
@keyframes cub-ripple{0%{transform:scale(.45);opacity:.55}100%{transform:scale(1.25);opacity:0}}
.cub-rain{position:absolute;inset:-6% -10%;z-index:2;pointer-events:none;overflow:hidden;transform:skewX(-4deg);transition:transform .5s ease}
.cub-rain.cub-wind-r{transform:skewX(-9deg)}
.cub-rain.cub-wind-l{transform:skewX(1deg)}
.cub-rdrop{position:absolute;top:0;width:1.8px;height:clamp(12px,3.4vh,22px);border-radius:999px;background:linear-gradient(180deg,rgba(210,230,255,0),rgba(210,230,255,.85));opacity:.5;animation:cub-fall linear infinite}
.cub-rdrop-x{display:none;width:2.2px;opacity:.8}
.cub-rain.cub-shower .cub-rdrop-x{display:block}
@keyframes cub-fall{0%{transform:translate3d(0,-12%,0)}100%{transform:translate3d(0,calc(var(--cub-sh,600px) * 1.12),0)}}
.cub-cat{position:absolute;left:0;top:0;z-index:4;pointer-events:none;will-change:transform}
.cub-cat svg{display:block;width:100%;height:100%;overflow:visible}
.cub-root[data-cat="happy"] .cub-cat{filter:drop-shadow(0 0 10px rgba(255,220,150,.45))}
.cub-root[data-cat="happy"] .cub-face-sad,.cub-root[data-cat="sad"] .cub-face-happy{display:none}
.cub-ear{transform-box:fill-box;transform-origin:50% 100%;transition:transform .12s ease}
.cub-root[data-alert="1"] .cub-ear-l{transform:rotate(-8deg)}
.cub-root[data-alert="1"] .cub-ear-r{transform:rotate(8deg)}
.cub-umb{position:absolute;left:0;top:0;z-index:5;pointer-events:none;will-change:transform;transform-origin:50% 100%}
.cub-umb svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 4px 6px rgba(4,8,20,.4))}
.cub-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.cub-heart{position:absolute;width:var(--cub-hs,22px);height:var(--cub-hs,22px);margin:calc(var(--cub-hs,22px) * -0.5) 0 0 calc(var(--cub-hs,22px) * -0.5);animation:cub-rise .74s ease-out forwards}
.cub-heart svg,.cub-wet svg{display:block;width:100%;height:100%}
.cub-wet{position:absolute;width:19px;height:19px;margin:-9.5px 0 0 -9.5px;animation:cub-wet .66s ease-out forwards}
.cub-puff{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:radial-gradient(circle,rgba(226,236,255,.9),rgba(226,236,255,0) 70%);animation:cub-puff .5s ease-out forwards}
.cub-tick{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid rgba(255,236,180,.95);animation:cub-tick .46s ease-out forwards}
@keyframes cub-rise{0%{opacity:0;transform:translateY(6px) scale(.3)}22%{opacity:1;transform:translateY(-8px) scale(1.12)}100%{opacity:0;transform:translateY(-42px) scale(.86)}}
@keyframes cub-wet{0%{opacity:0;transform:translateY(0) scale(.4)}20%{opacity:1;transform:translateY(-6px) scale(1.1)}100%{opacity:0;transform:translateY(26px) scale(.8)}}
@keyframes cub-puff{0%{opacity:0;transform:scale(.4)}25%{opacity:.9}100%{opacity:0;transform:translate(var(--cub-pdx,0px),-10px) scale(1.5)}}
@keyframes cub-tick{0%{opacity:.95;transform:scale(.3)}100%{opacity:0;transform:scale(1.5)}}
.cub-toast{position:absolute;left:50%;top:26%;z-index:7;transform:translate(-50%,-50%);padding:4px 14px 5px;border-radius:999px;font-size:clamp(15px,2.6vh,20px);font-weight:900;white-space:nowrap;pointer-events:none;opacity:0;background:linear-gradient(180deg,#fff6d8,#f8dd92);border:2px solid #e0b354;color:#6a4a0e}
.cub-toast.cub-toast-sad{background:linear-gradient(180deg,#e3f0ff,#b8d8f5);border-color:#7aa8d6;color:#27496e}
.cub-toast.cub-toast-on{animation:cub-toast .5s ease-out both}
@keyframes cub-toast{0%{opacity:0;transform:translate(-50%,-30%) scale(.8)}20%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}70%{opacity:1;transform:translate(-50%,-56%) scale(1)}100%{opacity:0;transform:translate(-50%,-72%) scale(.98)}}
.cub-tele{position:absolute;z-index:5;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;opacity:0;transition:opacity .12s ease}
.cub-tele.cub-tele-on{opacity:1}
.cub-tele[data-dir="-1"] svg{transform:scaleX(-1)}
.cub-tele svg{display:block;width:100%;height:100%}
.cub-banner{position:absolute;left:50%;top:40%;z-index:10;width:min(78%,300px);aspect-ratio:220/130;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;opacity:0;transform:translate(-50%,-50%) rotate(-6deg) scale(.4);border-radius:46% 54% 48% 52%/56% 46% 54% 44%;background:radial-gradient(60% 70% at 22% 36%,rgba(255,214,120,.96),rgba(255,214,120,0) 72%),radial-gradient(70% 80% at 82% 62%,rgba(255,168,120,.92),rgba(255,168,120,0) 72%),radial-gradient(52% 62% at 55% 18%,rgba(168,227,207,.9),rgba(168,227,207,0) 72%),rgba(255,240,208,.94)}
.cub-banner[data-show="1"]{animation:cub-banner .98s cubic-bezier(.2,.9,.3,1.1) both}
.cub-banner-t{font-size:clamp(50px,11vh,84px);font-weight:900;letter-spacing:-.03em;line-height:1;color:#4a2b0e;text-shadow:0 3px 0 rgba(255,246,222,.95),0 6px 14px rgba(120,70,20,.35);white-space:nowrap}
.cub-banner-sub{margin-top:2px;font-size:clamp(12px,1.9vh,15px);font-weight:900;color:#6b4418;background:rgba(255,246,224,.86);padding:2px 10px 3px;border-radius:999px;white-space:nowrap}
@keyframes cub-banner{0%{opacity:0;transform:translate(-50%,-50%) rotate(-10deg) scale(.35)}16%{opacity:1;transform:translate(-50%,-50%) rotate(-6deg) scale(1.12)}28%,74%{opacity:1;transform:translate(-50%,-50%) rotate(-5deg) scale(1)}100%{opacity:0;transform:translate(-50%,-62%) rotate(-3deg) scale(1.04)}}
.cub-ctrl{position:relative;z-index:6;flex:0 0 auto;padding:8px clamp(10px,3vw,14px) clamp(8px,1.4vh,12px)}
.cub-hint{display:flex;align-items:center;justify-content:center;gap:6px;margin:0 2px 6px;font-size:clamp(10.5px,1.6vh,13px);font-weight:800;color:#d9c9a6;white-space:nowrap}
.cub-kbd{padding:1px 6px 2px;border-radius:7px;background:rgba(255,240,208,.14);border:1.5px solid rgba(255,240,208,.35);font-family:inherit;font-size:.86em;font-weight:800;color:#f4e2bc}
.cub-track{--cub-thumb:clamp(54px,8.6vh,64px);--cub-pad:calc(var(--cub-thumb) / 2 + 5px);position:relative;height:clamp(76px,11.5vh,92px);border-radius:22px;border:2.5px solid rgba(255,240,208,.9);background:linear-gradient(180deg,#2b3d5e 0%,#22314e 55%,#1a2640 100%);box-shadow:0 5px 0 #0f1729,0 9px 18px rgba(4,8,20,.45);touch-action:none;cursor:pointer;overflow:hidden;-webkit-tap-highlight-color:transparent}
.cub-rail{position:absolute;left:var(--cub-pad);right:var(--cub-pad);top:50%;height:6px;margin-top:-3px;border-radius:999px;background:rgba(255,240,208,.18)}
.cub-thumb{position:absolute;left:0;top:0;width:var(--cub-thumb);height:var(--cub-thumb);border-radius:50%;transform:translate(-50%,-50%);border:3px solid #fff3d6;background:radial-gradient(circle at 34% 28%,#fff8e6,#f6d98c 60%,#e9ab4e);box-shadow:0 4px 0 #a9762e,0 8px 14px rgba(4,8,20,.5);display:flex;align-items:center;justify-content:center;pointer-events:none;transition:transform .08s ease-out}
.cub-thumb svg{display:block;width:64%;height:64%}
.cub-thumb.cub-thumb-on{transform:translate(-50%,-50%) scale(1.07)}
.cub-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,16,32,.62);animation:cub-fade .22s ease-out both}
.cub-res{width:min(100%,340px);max-height:100%;overflow:auto;padding:18px 16px 16px;border-radius:24px;border:3px solid #fff3d6;background:linear-gradient(180deg,#2c3e61,#1f2d4a);box-shadow:0 14px 34px rgba(0,0,0,.5);text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px;color:#fff3d6}
.cub-rtitle{font-size:clamp(13px,2vh,15px);font-weight:900;color:#ffd98a}
.cub-rscore{font-size:clamp(42px,8.4vh,58px);font-weight:900;line-height:1;color:#fff6e0}
.cub-rscore small{font-size:.36em;margin-left:4px;color:#ffd98a}
.cub-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#ffe9a6,#f7c65a);border:2px solid #b9832a;color:#5a3c0c;font-weight:900;font-size:clamp(11.5px,1.9vh,14px)}
.cub-rbadge.cub-none{background:#2a3b59;border-color:#5d76a1;color:#c9d8f2}
.cub-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#fff3d6}
.cub-rnote,.cub-rdet{font-size:clamp(10px,1.6vh,12.5px);font-weight:700;color:#a9bcde}
@keyframes cub-fade{from{opacity:0}to{opacity:1}}
.cub-root[data-reduce="1"] .cub-ripple,.cub-root[data-reduce="1"] .cub-tele.cub-tele-on,.cub-root[data-reduce="1"] .cub-rdrop{display:none}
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
rootEl.setAttribute('data-alert','0');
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
var teleEl=mk('div','cub-tele');teleEl.setAttribute('data-art','telegraph-arrow');teleEl.setAttribute('data-dir','1');teleEl.setAttribute('aria-hidden','true');teleEl.appendChild(arrowSvg());
var catEl=mk('div','cub-cat');catEl.setAttribute('data-art','cat-body');catEl.setAttribute('aria-hidden','true');catEl.appendChild(catSvg());
var umbEl=mk('div','cub-umb');umbEl.setAttribute('data-art','umbrella-item');umbEl.setAttribute('aria-hidden','true');umbEl.appendChild(umbrellaSvg());
stage.appendChild(catEl);stage.appendChild(umbEl);stage.appendChild(teleEl);stage.appendChild(fxEl);stage.appendChild(toastEl);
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
catW=clamp(Math.min(W*0.32,H*0.27),72,132);
catH=catW*132/120;
umbW=clamp(Math.min(W*0.36,H*0.34),110,178);
umbH=umbW*0.65;
span=umbW*0.44;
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
teleEl.style.left=(cat.x+cat.dir*catW*0.46).toFixed(1)+'px';
teleEl.style.top=(catTop+catH*0.02).toFixed(1)+'px';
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
function beginTele(t,ramp){
var lo=W*0.12,hi=W*0.88,cur=cat.x,minD=W*0.20,maxD=W*0.52,tx=cur,i,dir0,d;
for(i=0;i<8;i++){
dir0=Math.random()<0.5?-1:1;
d=minD+Math.random()*(maxD-minD);
tx=clamp(cur+dir0*d,lo,hi);
if(Math.abs(tx-cur)>=minD*0.9)break;
}
cat.dir=tx>=cur?1:-1;
cat.pendingTo=tx;
cat.tele=true;
cat.teleUntil=t+(mode==='long'?(380-160*ramp):400);
teleEl.setAttribute('data-dir',String(cat.dir));
teleEl.classList.add('cub-tele-on');
rootEl.setAttribute('data-alert','1');
spawnPuff(cat.x+cat.dir*catW*0.10,groundY-3,-cat.dir*12);
spawnPuff(cat.x+cat.dir*catW*0.26,groundY-1,cat.dir*16);
}
function beginMove(t,ramp){
cat.tele=false;
teleEl.classList.remove('cub-tele-on');
rootEl.setAttribute('data-alert','0');
var to=cat.pendingTo,dist=Math.abs(to-cat.x);
var speed=W*(0.52+0.24*ramp);
var sec=clamp(dist/speed,0.22,0.85);
cat.fromX=cat.x;cat.toX=to;cat.moveStart=t;cat.moveEnd=t+sec*1000;cat.moving=true;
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
if(!cat.moving&&!cat.tele&&t>=cat.nextMoveAt)beginTele(t,ramp);
if(cat.tele&&t>=cat.teleUntil)beginMove(t,ramp);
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
teleEl.classList.remove('cub-tele-on');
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
catX:W?r3(cat.x/W):0,catDir:cat.dir,catMoving:cat.moving,catTele:cat.tele,catAlert:rootEl.getAttribute('data-alert')==='1',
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
