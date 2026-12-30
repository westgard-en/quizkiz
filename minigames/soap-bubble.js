'use strict';
/*!
 * 🌬️ 비눗방울 불어 지키기! (soap-bubble) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.SoapBubbleGame = { id:'soap-bubble', name:'🌬️ 비눗방울 불어 지키기!', emoji:'🌬️', start } · module.exports
 * start(container,{durationMs,onFinish(score,stats)}) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 1회
 *   (score, {score, baseScore, boosterRate, boosterTier, stars, starsMissed, pops, maxStreakMs, streakMs, survivalMs, durationMs})
 *   · stop()/destroy() 는 onFinish 없음 · destroy() 는 루트 DOM·스타일 제거
 * · 아래쪽 바람(탭·꾹 누르기·Space·Enter·ArrowUp)으로 무지개 비눗방울을 통통 띄워 위·아래 가시 경계와
 *   지나가는 가시 나뭇가지를 피해 제한시간 생존: 생존 250ms마다 +1점 · 금빛 별 획득 +3점
 * · 가시·경계에 닿으면 '팡!' 터짐 → 0.5초 리셋 → 0.6초 무적(깜빡임) 후 중앙 재출발(연속 생존 리셋)
 * · 부스터(10초 기준): 55점↑ +6% · 40~54점 +3% · 39점↓ +0% (30·60초 ×3·×6) · score = round(baseScore×(1+rate)), 0점→0
 * · Web Audio 합성(보글보글 바람·별 딩동·방울 팡·종료 차임) + HUD 🔊/🔇(aria-pressed) · prefers-reduced-motion 대응
 */
(function(root){
'use strict';
var GID='soap-bubble',GNAME='🌬️ 비눗방울 불어 지키기!',GEMO='🌬️';
var SATTR='data-qk-style',SVALUE='soap-bubble',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,POP_MS=500,INVULN_MS=600,RESPAWN_Y=0.46,TICK_MS=250,SURV_PTS=1,STAR_PTS=3,STAR_GAP=850;
var GRAV=1.9,UP_ACC=4.2,DRAG=3.4,KICK=0.32;
var BOOST10_HI=55,BOOST10_MID=40;

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clamp(v,lo,hi){return v<lo?lo:(v>hi?hi:v);}
function randInt(n){return Math.floor(Math.random()*n);}
function r3(v){return Math.round(v*1000)/1000;}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
function boosterTh(dur){return{hi:Math.max(1,Math.round(BOOST10_HI*dur/10000)),mid:Math.max(1,Math.round(BOOST10_MID*dur/10000))};}
function boosterFor(b,dur){var t=boosterTh(dur);return b>=t.hi?0.06:(b>=t.mid?0.03:0);}
function tierFor(r){return r===0.06?'high':(r===0.03?'mid':'none');}
function secLabel(ms){return(Math.round(ms/100)/10)+'초';}
function starPath(cx,cy,r){var d='',i,a,rr;for(i=0;i<10;i++){a=(-90+i*36)*Math.PI/180;rr=(i%2===0)?r:r*0.46;d+=(i?' L':'M')+(cx+Math.cos(a)*rr).toFixed(1)+' '+(cy+Math.sin(a)*rr).toFixed(1);}return d+' Z';}

/* ── 인라인 SVG: 몽환 수채화 하늘(번진 색 얼룩·종이 질감) ── */
function skySvg(){
var s=sv('svg',{class:'spb-sky',viewBox:'0 0 400 480',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
var defs=sc(s,'defs',{});
var lg=sc(defs,'linearGradient',{id:'spb-g-sky',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(lg,'stop',{offset:'0','stop-color':'#CDC3F2'});
sc(lg,'stop',{offset:'0.34','stop-color':'#EBD6F3'});
sc(lg,'stop',{offset:'0.6','stop-color':'#FCE3DC'});
sc(lg,'stop',{offset:'0.82','stop-color':'#D5ECF8'});
sc(lg,'stop',{offset:'1','stop-color':'#F2E6DC'});
var fw=sc(defs,'filter',{id:'spb-f-wc',x:'-25%',y:'-25%',width:'150%',height:'150%'});
sc(fw,'feTurbulence',{type:'fractalNoise',baseFrequency:'0.011 0.016',numOctaves:'2',seed:'7',result:'spb-a'});
sc(fw,'feDisplacementMap',{in:'SourceGraphic',in2:'spb-a',scale:'52',xChannelSelector:'R',yChannelSelector:'G',result:'spb-b'});
sc(fw,'feGaussianBlur',{in:'spb-b',stdDeviation:'7'});
var fp=sc(defs,'filter',{id:'spb-f-paper',x:'0',y:'0',width:'100%',height:'100%'});
sc(fp,'feTurbulence',{type:'fractalNoise',baseFrequency:'0.75',numOctaves:'2',seed:'4',result:'spb-p'});
sc(fp,'feColorMatrix',{in:'spb-p',type:'saturate',values:'0',result:'spb-q'});
var ft=sc(fp,'feComponentTransfer',{in:'spb-q'});
sc(ft,'feFuncA',{type:'table',tableValues:'0 0.5'});
sc(s,'rect',{x:0,y:0,width:400,height:480,fill:'url(#spb-g-sky)'});
var g=sc(s,'g',{filter:'url(#spb-f-wc)'});
sc(g,'ellipse',{cx:60,cy:60,rx:170,ry:95,fill:'#BFB2F0',opacity:'0.8'});
sc(g,'ellipse',{cx:340,cy:110,rx:150,ry:85,fill:'#F6BFD3',opacity:'0.62'});
sc(g,'ellipse',{cx:210,cy:255,rx:200,ry:100,fill:'#FCE0BC',opacity:'0.6'});
sc(g,'ellipse',{cx:70,cy:410,rx:160,ry:85,fill:'#A9D7EE',opacity:'0.72'});
sc(g,'ellipse',{cx:350,cy:415,rx:140,ry:75,fill:'#DFC7F2',opacity:'0.7'});
sc(g,'ellipse',{cx:250,cy:170,rx:90,ry:50,fill:'#FFFFFF',opacity:'0.35'});
sc(s,'rect',{x:0,y:0,width:400,height:480,filter:'url(#spb-f-paper)',opacity:'0.4',style:'mix-blend-mode:multiply'});
var dots=[[38,120,3],[120,38,2.4],[362,196,2.2],[312,300,2.6],[58,286,2.2],[160,430,2.4],[384,360,2],[226,64,2]],i;
for(i=0;i<dots.length;i++)sc(s,'circle',{cx:dots[i][0],cy:dots[i][1],r:dots[i][2],fill:'#FFFFFF',opacity:'0.45'});
return s;
}
/* ── 인라인 SVG: 몽글 동화 구름 ── */
function cloudSvg(){
var s=sv('svg',{viewBox:'0 0 160 70',class:'spb-cloudsvg','aria-hidden':'true',focusable:'false'});
sc(s,'ellipse',{cx:80,cy:56,rx:66,ry:11,fill:'#C9BCEB',opacity:'0.35'});
sc(s,'ellipse',{cx:44,cy:46,rx:30,ry:16,fill:'#FFFFFF',opacity:'0.86'});
sc(s,'ellipse',{cx:76,cy:36,rx:34,ry:22,fill:'#FFFFFF',opacity:'0.93'});
sc(s,'ellipse',{cx:112,cy:45,rx:30,ry:16,fill:'#FFFFFF',opacity:'0.86'});
sc(s,'ellipse',{cx:78,cy:52,rx:54,ry:13,fill:'#FFF4FA',opacity:'0.9'});
return s;
}
/* ── 인라인 SVG: 위·아래 가시 경계 ── */
function edgeSvg(bottom){
var s=sv('svg',{class:'spb-edge '+(bottom?'spb-edge-bot':'spb-edge-top'),'data-art':'edge-thorn',viewBox:'0 0 400 18',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
var d='M0 0 L400 0 L400 7',i,x;
for(i=24;i>=0;i--){x=i*16;d+=' L'+(x+11)+' 7 L'+(x+5.5)+' '+(i%2?16:12)+' L'+x+' 7';}
d+=' Z';
sc(s,'path',{d:d,fill:'#8A6CAE',opacity:'0.78'});
sc(s,'rect',{x:0,y:0,width:400,height:3.2,fill:'#B99BD9',opacity:'0.85'});
return s;
}
/* ── 인라인 SVG: 바람 결(하단에서 올라오는 바람줄) ── */
function gustSvg(){
var s=sv('svg',{viewBox:'0 0 120 60',class:'spb-gustsvg',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
var xs=[16,38,60,82,104],i,x;
for(i=0;i<xs.length;i++){
x=xs[i];
sc(s,'path',{d:'M'+x+' 58 C'+(x-6)+' 44 '+(x+6)+' 32 '+x+' 16',fill:'none',stroke:'#FFFFFF','stroke-width':3.4,'stroke-linecap':'round',opacity:(0.45+0.12*(i%3))});
sc(s,'path',{d:'M'+(x-5)+' 13 L'+x+' 6 L'+(x+5)+' 13',fill:'none',stroke:'#FFFFFF','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round',opacity:'0.8'});
}
return s;
}
/* ── 인라인 SVG: 바람꽃/입김 아이콘 ── */
function blowSvg(){
var s=sv('svg',{viewBox:'0 0 48 36',class:'spb-blowico','aria-hidden':'true',focusable:'false'});
sc(s,'path',{d:'M4 13 H27 a6 6 0 1 0 -6 -6',fill:'none',stroke:'#8FA7E8','stroke-width':3.2,'stroke-linecap':'round'});
sc(s,'path',{d:'M4 20 H37 a6.5 6.5 0 1 1 -6.5 6.5',fill:'none',stroke:'#B39BE8','stroke-width':3.2,'stroke-linecap':'round'});
sc(s,'path',{d:'M8 27 H22 a4.5 4.5 0 0 1 4.5 4.5',fill:'none',stroke:'#F0A9C6','stroke-width':3,'stroke-linecap':'round'});
return s;
}
/* ── 인라인 SVG: 수채풍 가시 나뭇가지 ── */
function branchSvg(){
var s=sv('svg',{viewBox:'0 0 120 48',class:'spb-branchsvg','aria-hidden':'true',focusable:'false'});
sc(s,'ellipse',{cx:60,cy:24,rx:56,ry:11,fill:'#E8D9F5',opacity:'0.5'});
sc(s,'ellipse',{cx:30,cy:16,rx:12,ry:5,fill:'#A9D3C2',opacity:'0.85',transform:'rotate(-18 30 16)'});
sc(s,'ellipse',{cx:86,cy:34,rx:12,ry:5,fill:'#A9D3C2',opacity:'0.85',transform:'rotate(16 86 34)'});
sc(s,'path',{d:'M3 23 C30 18 52 29 88 23 C98 21 108 22 117 24 C108 26 98 27 88 28 C52 34 30 30 3 27 Z',fill:'#8C6DAE',stroke:'#6C4E92','stroke-width':1.2,'stroke-linejoin':'round'});
sc(s,'path',{d:'M8 24.5 C34 21 56 27 96 24.5',fill:'none',stroke:'#C7AEE6','stroke-width':1.4,'stroke-linecap':'round',opacity:'0.8'});
var up=[18,48,78,104],dn=[33,63,92],i;
for(i=0;i<up.length;i++)sc(s,'path',{d:'M'+(up[i]-6)+' 22 L'+up[i]+' 4 L'+(up[i]+6)+' 21 Z',fill:'#7A5A9E',stroke:'#5D4082','stroke-width':1,'stroke-linejoin':'round'});
for(i=0;i<dn.length;i++)sc(s,'path',{d:'M'+(dn[i]-6)+' 26 L'+dn[i]+' 44 L'+(dn[i]+6)+' 27 Z',fill:'#7A5A9E',stroke:'#5D4082','stroke-width':1,'stroke-linejoin':'round'});
return s;
}
/* ── 인라인 SVG: 금빛 별 ── */
function starSvg(){
var s=sv('svg',{viewBox:'0 0 32 32',class:'spb-starsvg','aria-hidden':'true',focusable:'false'});
sc(s,'circle',{cx:16,cy:16,r:13,fill:'#FFE9A8',opacity:'0.45'});
sc(s,'path',{d:starPath(16,16.6,11.5),fill:'#F6C453',stroke:'#D99A2B','stroke-width':1.4,'stroke-linejoin':'round'});
sc(s,'path',{d:starPath(16,16.6,6.2),fill:'#FFF1BE',opacity:'0.95'});
sc(s,'circle',{cx:12.5,cy:12.5,r:1.5,fill:'#FFFFFF',opacity:'0.9'});
return s;
}
/* ── 인라인 SVG: 방울 '팡!' 터짐 ── */
function popSvg(){
var s=sv('svg',{viewBox:'0 0 96 96',class:'spb-popsvg','aria-hidden':'true',focusable:'false'});
sc(s,'circle',{cx:48,cy:48,r:34,fill:'#FFFFFF',opacity:'0.35'});
sc(s,'path',{d:starPath(48,48,42),fill:'#F7D9F0',opacity:'0.8'});
sc(s,'path',{d:starPath(48,48,30),fill:'#FDE7A9',opacity:'0.95'});
var drops=[[14,22,4],[82,20,3.4],[12,74,3.2],[86,72,4.2],[48,8,3],[48,90,3.4]],i;
for(i=0;i<drops.length;i++)sc(s,'circle',{cx:drops[i][0],cy:drops[i][1],r:drops[i][2],fill:(i%2?'#BFE3F7':'#F8C7DC')});
sc(s,'circle',{cx:30,cy:36,r:3.2,fill:'#FFFFFF',opacity:'0.9'});
return s;
}

var CSS_TEXT=`.spb-root,.spb-root *,.spb-root *::before,.spb-root *::after{box-sizing:border-box}
.spb-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);padding-bottom:calc(clamp(6px,1.4vw,14px) + env(safe-area-inset-bottom,0px));color:#4E4370;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;background:radial-gradient(120% 90% at 50% 0%,#E7E0FA 0%,#D9D2F3 42%,#C9C0EA 100%)}
.spb-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,780px);max-height:100%;overflow:hidden;border-radius:26px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#F6F0FC 0%,#EFE6FA 100%);box-shadow:0 14px 34px rgba(84,66,132,.34),inset 0 0 0 1px rgba(255,255,255,.6)}
.spb-hud{position:relative;z-index:6;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.spb-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:rgba(255,255,255,.78);border:1.5px solid rgba(160,140,215,.45);box-shadow:0 2px 0 rgba(146,125,200,.35);white-space:nowrap}
.spb-chiplab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#7C6DA8}
.spb-chipval{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#4E4370;font-variant-numeric:tabular-nums}
.spb-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #B9A8E4;background:radial-gradient(circle at 35% 28%,#FFFFFF,#EDE6FB 60%,#CFC2EE);box-shadow:0 3px 0 #9D8CD0;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.spb-mute:focus-visible,.spb-blow:focus-visible{outline:3px solid #7C64C8;outline-offset:2px}
.spb-bar{position:relative;z-index:5;height:9px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#DDD3F4;box-shadow:inset 0 2px 3px rgba(92,74,146,.25);overflow:hidden}
.spb-barfill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#F7B4CF 0%,#F8D98C 42%,#A8DCF0 74%,#B9A6F0 100%);transition:width .08s linear}
.spb-bar.spb-low .spb-barfill{background:linear-gradient(90deg,#F29BB5,#B9A6F0)}
.spb-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:20px;overflow:hidden;background:linear-gradient(180deg,#D2C9F3 0%,#EBD7F2 32%,#FCE4DC 58%,#D6ECF8 82%,#F1E5DC 100%);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.75),inset 0 0 26px rgba(146,120,205,.22)}
.spb-sky{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.spb-cloud{position:absolute;pointer-events:none;z-index:1;animation:spb-drift 56s ease-in-out infinite alternate}
.spb-cloudsvg{display:block;width:100%;height:auto;filter:blur(.5px)}
.spb-cloud-1{left:-8%;top:5%;width:48%;opacity:.92}
.spb-cloud-2{right:-10%;top:20%;width:42%;opacity:.72;animation-duration:70s;animation-direction:alternate-reverse}
.spb-cloud-3{left:12%;top:47%;width:30%;opacity:.5;animation-duration:48s}
.spb-cloud-4{right:2%;bottom:6%;width:46%;opacity:.68;animation-duration:62s;animation-direction:alternate-reverse}
@keyframes spb-drift{0%{transform:translateX(-6%)}100%{transform:translateX(6%)}}
.spb-edge{position:absolute;left:0;width:100%;height:clamp(14px,2.6vh,20px);display:block;pointer-events:none;z-index:4}
.spb-edge-top{top:0}
.spb-edge-bot{bottom:0;transform:scaleY(-1)}
.spb-gust{position:absolute;left:14%;right:14%;bottom:0;height:24%;z-index:3;pointer-events:none;opacity:0;transition:opacity .12s ease-out}
.spb-gust.spb-gust-on{opacity:1;animation:spb-gust .5s ease-out infinite}
.spb-gustsvg{display:block;width:100%;height:100%}
@keyframes spb-gust{0%{transform:translateY(10%);opacity:.55}70%{opacity:1}100%{transform:translateY(-16%);opacity:.25}}
.spb-hint{position:absolute;left:50%;top:7%;transform:translateX(-50%);z-index:3;padding:5px 12px 6px;border-radius:999px;background:rgba(255,255,255,.72);border:1.5px solid rgba(255,255,255,.9);color:#6A5A96;font-size:clamp(11px,1.7vh,13px);font-weight:800;white-space:nowrap;pointer-events:none;animation:spb-hint 2.8s ease-out forwards}
@keyframes spb-hint{0%{opacity:0;transform:translate(-50%,6px)}12%{opacity:1;transform:translate(-50%,0)}78%{opacity:1}100%{opacity:0}}
.spb-bubble{position:absolute;left:0;top:0;z-index:5;border-radius:50%;pointer-events:none;will-change:transform;background:radial-gradient(circle at 33% 27%,rgba(255,255,255,.98) 0 7%,rgba(255,255,255,0) 20%),radial-gradient(circle at 68% 78%,rgba(255,203,232,.55) 0,rgba(255,203,232,0) 46%),conic-gradient(from 200deg,rgba(255,168,208,.6),rgba(255,235,160,.55),rgba(150,232,198,.55),rgba(150,208,255,.6),rgba(198,168,255,.6),rgba(255,168,208,.6));border:1.5px solid rgba(255,255,255,.88);box-shadow:inset 0 0 12px rgba(255,255,255,.9),inset -4px -6px 12px rgba(176,146,255,.42),inset 3px 4px 8px rgba(255,180,220,.3),0 0 14px rgba(255,255,255,.7),0 0 26px rgba(196,170,255,.6),0 4px 10px rgba(110,90,170,.22)}
.spb-bubble::before{content:"";position:absolute;left:20%;top:16%;width:26%;height:18%;border-radius:50%;background:rgba(255,255,255,.95);transform:rotate(-28deg);box-shadow:0 0 6px #FFFFFF}
.spb-bubble::after{content:"";position:absolute;right:18%;bottom:20%;width:12%;height:9%;border-radius:50%;background:rgba(255,255,255,.75);transform:rotate(30deg)}
.spb-bubble-inv{animation:spb-blink .3s ease-in-out infinite alternate}
.spb-bubble-off{visibility:hidden}
@keyframes spb-blink{0%{opacity:.35}100%{opacity:1}}
.spb-star{position:absolute;left:0;top:0;z-index:4;pointer-events:none;will-change:transform;filter:drop-shadow(0 0 6px rgba(255,214,120,.95)) drop-shadow(0 2px 3px rgba(160,120,40,.35));animation:spb-twinkle 1.4s ease-in-out infinite alternate}
.spb-starsvg{display:block;width:100%;height:100%}
.spb-star-got .spb-starsvg{animation:spb-stargot .28s ease-out forwards}
@keyframes spb-twinkle{0%{filter:drop-shadow(0 0 4px rgba(255,214,120,.7)) drop-shadow(0 2px 3px rgba(160,120,40,.3))}100%{filter:drop-shadow(0 0 11px rgba(255,226,150,1)) drop-shadow(0 2px 3px rgba(160,120,40,.35))}}
@keyframes spb-stargot{0%{transform:scale(1);opacity:1}100%{transform:scale(1.9);opacity:0}}
.spb-branch{position:absolute;left:0;top:0;z-index:4;pointer-events:none;will-change:transform;filter:drop-shadow(0 3px 4px rgba(96,70,140,.28))}
.spb-branchsvg{display:block;width:100%;height:100%}
.spb-branch-r .spb-branchsvg{transform:scaleX(-1)}
.spb-pop{--spb-ps:clamp(96px,16vh,128px);position:absolute;z-index:6;width:var(--spb-ps);height:var(--spb-ps);margin:calc(var(--spb-ps) * -0.5) 0 0 calc(var(--spb-ps) * -0.5);pointer-events:none;animation:spb-popout .62s ease-out forwards}
.spb-popsvg{display:block;width:100%;height:100%}
.spb-poptxt{position:absolute;left:50%;top:50%;transform:translate(-50%,-54%) rotate(-6deg);font-size:clamp(24px,4.6vh,34px);font-weight:900;color:#7A45B5;letter-spacing:-.02em;text-shadow:0 0 6px #FFFFFF,0 0 12px #FFFFFF,0 2px 5px #FFFFFF;white-space:nowrap}
@keyframes spb-popout{0%{transform:scale(.35) rotate(-10deg);opacity:0}22%{transform:scale(1.18) rotate(0);opacity:1}58%{transform:scale(1) rotate(0);opacity:1}100%{transform:scale(1.22) rotate(4deg);opacity:0}}
.spb-toast{position:absolute;left:50%;top:33%;transform:translate(-50%,-50%);z-index:7;padding:4px 14px 5px;border-radius:999px;font-size:clamp(15px,2.6vh,20px);font-weight:900;white-space:nowrap;pointer-events:none;opacity:0;background:linear-gradient(180deg,#FFF6D8,#F8DD92);border:2px solid #E0B354;color:#6A4A0E;box-shadow:0 3px 10px rgba(200,150,60,.5)}
.spb-toast-on{animation:spb-toast .42s ease-out both}
@keyframes spb-toast{0%{opacity:0;transform:translate(-50%,-30%) scale(.8)}20%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}70%{opacity:1;transform:translate(-50%,-56%) scale(1)}100%{opacity:0;transform:translate(-50%,-72%) scale(.98)}}
.spb-wind{position:relative;z-index:5;padding:10px clamp(10px,3vw,14px) 0}
.spb-blow{position:relative;width:100%;height:clamp(94px,15.5vh,128px);min-height:86px;padding:0 12px;border-radius:22px;border:2.5px solid #FFFFFF;background:linear-gradient(180deg,#FFFFFF 0%,#E9E3FC 55%,#D2C8F4 100%);box-shadow:0 5px 0 #9C8FD2,0 9px 18px rgba(88,72,148,.28),inset 0 2px 0 #FFFFFF;color:#4E4370;font:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent;transition:transform 60ms ease-out,box-shadow 60ms ease-out,filter 60ms ease-out}
.spb-blow.spb-blow-on{transform:translateY(4px);box-shadow:0 1px 0 #9C8FD2,0 4px 10px rgba(88,72,148,.22),inset 0 2px 0 #FFFFFF,inset 0 -8px 16px rgba(176,158,236,.55);filter:brightness(1.04)}
.spb-blowico{width:clamp(30px,4.8vh,40px);height:auto;display:block;flex:0 0 auto}
.spb-blowtxt{font-size:clamp(17px,2.8vh,23px);font-weight:900;letter-spacing:-.01em}
.spb-blowkey{font-size:11px;font-weight:800;padding:4px 8px;border-radius:8px;background:rgba(255,255,255,.74);border:1px solid rgba(78,67,112,.25);color:#6A5E8E;white-space:nowrap}
.spb-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(70,54,118,.5);animation:spb-fade .22s ease-out both}
.spb-res{width:min(100%,360px);padding:18px 16px 16px;border-radius:24px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#FBF6FF 0%,#EFE7FC 100%);box-shadow:0 14px 34px rgba(60,44,110,.4);text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.spb-rtitle{font-size:clamp(13px,2vh,15px);font-weight:900;color:#7C6DA8}
.spb-rscore{font-size:clamp(40px,8vh,56px);font-weight:900;color:#4E4370;line-height:1}
.spb-rscore small{font-size:.36em;margin-left:4px;color:#7C6DA8}
.spb-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#FFF3C4,#F6D67A);border:2px solid #C29A2E;color:#5A4310;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 rgba(194,154,46,.55)}
.spb-rbadge.spb-none{background:linear-gradient(180deg,#EAE3FA,#D6CBEF);border-color:#A99CD0;color:#6A5E90;box-shadow:0 2px 0 rgba(150,135,200,.5)}
.spb-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#4E4370}
.spb-rnote{font-size:clamp(10px,1.65vh,12.5px);font-weight:700;color:#7C6DA8}
.spb-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#8B7FAE}
@keyframes spb-fade{from{opacity:0}to{opacity:1}}
.spb-root[data-reduce="1"] .spb-cloud{animation:none}
.spb-root[data-reduce="1"] .spb-gust.spb-gust-on{animation:none;opacity:1}
.spb-root[data-reduce="1"] .spb-bubble-inv{animation:none;opacity:.6}
.spb-root[data-reduce="1"] .spb-star{animation:none}
.spb-root[data-reduce="1"] .spb-pop{animation:spb-fade .5s linear both}
.spb-root[data-reduce="1"] .spb-toast-on{animation:spb-fade .42s linear both}
.spb-root[data-reduce="1"] .spb-blow,.spb-root[data-reduce="1"] .spb-barfill{transition:none}
.spb-root[data-reduce="1"] .spb-hint{animation:spb-fade 2.8s linear forwards}
.spb-root[data-reduce="1"] .spb-over{animation:none}
@media (max-width:560px){.spb-blow{height:100px;min-height:92px}}
@media (hover:none){.spb-blowkey{display:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,alive:false,resetting:false,invulnerable:false,score:0,baseScore:0,boosterRate:0,boosterTier:'none',stars:0,starsMissed:0,pops:0,maxStreakMs:0,streakMs:0,survivalMs:0,bubbleX:0,bubbleY:0,bubbleVy:0,bubbleR:0,hazards:[],starsPos:[],blowing:false,stageW:0,stageH:0,muted:false,durationMs:DEFMS,timeLeftMs:0};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[soap-bubble] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boosterTh(dur);
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
var finished=false,stopped=false,destroyed=false,phase='play';
var alive=true,popping=false,invuln=false,resetUntil=0,invulnUntil=0;
var keyHeld=false,ptrHeld=false,ptrId=null,blowing=false,lastBlow=null;
var muted=false,userActed=false;
var W=320,H=420,R=26,starR=12;
var bx=160,by=193,vy=0;
var baseScore=0,finalScore=0,stars=0,starsMissed=0,pops=0,survivalMs=0,streakMs=0,maxStreakMs=0,survAcc=0;
var startedAt=nowT(),lastT=startedAt,endAt=startedAt+dur;
var nextStarAt=420,nextBranchAt=780,lastBand=-1;
var hazards=[],starsArr=[],popEl=null,overEl=null,toastTimer=0,closeTimer=0;
var timers=new Set(),rafId=0,actx=null,noiseBuf=null,windNodes=null,seed=13579;
var lastScoreTxt='',lastStarTxt='',lastStreakTxt='';

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function cancelT(id){if(!id)return;clearTimeout(id);timers.delete(id);}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

/* ── 스타일·DOM ── */
ensureStyle();
var rootEl=mk('div','spb-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.setAttribute('data-phase','play');
rootEl.setAttribute('data-bubble','alive');
if(reduceMotion)rootEl.setAttribute('data-reduce','1');

var card=mk('div','spb-card');
var hud=mk('div','spb-hud');
function chip(lab){var c=mk('div','spb-chip');c.appendChild(mk('span','spb-chiplab',lab));var v=mk('b','spb-chipval','0');c.appendChild(v);return{el:c,val:v};}
var chScore=chip('점수'),chStar=chip('별'),chStreak=chip('연속');
hud.appendChild(chScore.el);hud.appendChild(chStar.el);hud.appendChild(chStreak.el);
var muteBtn=mk('button','spb-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hud.appendChild(muteBtn);
var barWrap=mk('div','spb-bar');var barFill=mk('div','spb-barfill');barWrap.appendChild(barFill);

var stage=mk('div','spb-stage');stage.setAttribute('data-art','sky-bg');
stage.appendChild(skySvg());
for(var ci=1;ci<=4;ci++){var cl=mk('div','spb-cloud spb-cloud-'+ci);cl.setAttribute('data-art','cloud');cl.setAttribute('aria-hidden','true');cl.appendChild(cloudSvg());stage.appendChild(cl);}
stage.appendChild(edgeSvg(false));
stage.appendChild(edgeSvg(true));
var gust=mk('div','spb-gust');gust.setAttribute('data-art','wind-stream');gust.setAttribute('aria-hidden','true');gust.appendChild(gustSvg());stage.appendChild(gust);
var toastEl=mk('div','spb-toast');toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');stage.appendChild(toastEl);
var bubbleEl=mk('div','spb-bubble');bubbleEl.setAttribute('data-art','bubble');bubbleEl.setAttribute('aria-hidden','true');stage.appendChild(bubbleEl);
var hintEl=mk('div','spb-hint','가시를 피해 금빛 별을 모아요!');hintEl.setAttribute('aria-hidden','true');stage.appendChild(hintEl);

var wind=mk('div','spb-wind');
var blowBtn=mk('button','spb-blow');blowBtn.type='button';blowBtn.setAttribute('data-art','wind-blower');blowBtn.setAttribute('aria-label','바람 불기 (꾹 누르기, Space, Enter, ArrowUp)');
blowBtn.appendChild(blowSvg());
blowBtn.appendChild(mk('span','spb-blowtxt','꾹 눌러 바람 불기'));
blowBtn.appendChild(mk('kbd','spb-blowkey','Space · Enter · ↑'));
wind.appendChild(blowBtn);

card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(wind);
rootEl.appendChild(card);
container.appendChild(rootEl);

function measure(){
var w=stage.clientWidth||320,h=stage.clientHeight||420;
if(!(w>10))w=320;if(!(h>10))h=420;
W=w;H=h;
R=clamp(H*0.072,18,30);
starR=clamp(H*0.031,11,15);
bubbleEl.style.width=(R*2)+'px';bubbleEl.style.height=(R*2)+'px';
}
function onResize(){measure();bx=clamp(bx,0,W);by=clamp(by,0,H);}

/* ── 사운드(Web Audio 합성) ── */
function ac(){
if(muted)return null;
try{
if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;actx=new AC();}
if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
return actx;
}catch(e){actx=null;return null;}
}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}windNodes=null;noiseBuf=null;}
function getNoise(c){
if(noiseBuf)return noiseBuf;
var sr=c.sampleRate||44100,len=Math.floor(sr*1.2),buf=c.createBuffer(1,len,sr),d=buf.getChannelData(0),i;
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
g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.01);
g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
o.connect(g);g.connect(c.destination);
o.start(t0);o.stop(t0+d+0.03);
}catch(e){}
}
function nz(durMs,vol,freq,q){
var c=muted?null:ac();if(!c)return;
try{
var t0=c.currentTime,d=durMs/1000;
var sn=c.createBufferSource();sn.buffer=getNoise(c);
var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=q||0.8;
var g=c.createGain();g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
sn.connect(flt);flt.connect(g);g.connect(c.destination);
sn.start(t0);sn.stop(t0+d+0.03);
}catch(e){}
}
function startWind(){
if(muted||windNodes)return;
var c=ac();if(!c)return;
try{
var sn=c.createBufferSource();sn.buffer=getNoise(c);sn.loop=true;
var bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=520;bp.Q.value=0.6;
var g=c.createGain();g.gain.setValueAtTime(0.0001,c.currentTime);g.gain.exponentialRampToValueAtTime(0.06,c.currentTime+0.08);
var lfo=c.createOscillator();lfo.type='sine';lfo.frequency.value=6.5;
var lg=c.createGain();lg.gain.value=180;
lfo.connect(lg);lg.connect(bp.frequency);
sn.connect(bp);bp.connect(g);g.connect(c.destination);
sn.start();lfo.start();
windNodes={sn:sn,lfo:lfo,g:g};
}catch(e){windNodes=null;}
}
function stopWind(){
var w=windNodes;if(!w)return;windNodes=null;
try{
if(actx){w.g.gain.cancelScheduledValues(actx.currentTime);w.g.gain.setTargetAtTime(0.0001,actx.currentTime,0.04);}
setTimeout(function(){try{w.sn.stop();w.lfo.stop();}catch(e){}},260);
}catch(e){}
}
function sStar(){tone(987.77,90,'sine',0.1,0);tone(1318.51,170,'sine',0.09,70);}
function sPop(){nz(140,0.2,900,0.7);tone(540,200,'triangle',0.16,0,150);tone(170,260,'sine',0.12,30,70);}
function sFinish(){var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone(seq[i],i===3?420:120,'sine',0.09,i*95);}

/* ── 표시 ── */
function updateHud(){
var t=String(baseScore);if(t!==lastScoreTxt){lastScoreTxt=t;chScore.val.textContent=t;}
t=String(stars);if(t!==lastStarTxt){lastStarTxt=t;chStar.val.textContent=t;}
t=alive?(streakMs/1000).toFixed(1):'0.0';if(t!==lastStreakTxt){lastStreakTxt=t;chStreak.val.textContent=t;}
}
function toast(txt){
if(toastTimer){cancelT(toastTimer);toastTimer=0;}
toastEl.textContent=txt;
toastEl.className='spb-toast';
void toastEl.offsetWidth;
toastEl.className='spb-toast spb-toast-on';
toastTimer=later(function(){toastEl.className='spb-toast';toastTimer=0;},420);
}
function updateBlowVisual(){
blowing=keyHeld||ptrHeld;
if(blowing===lastBlow)return;
lastBlow=blowing;
if(blowing){blowBtn.classList.add('spb-blow-on');gust.classList.add('spb-gust-on');startWind();}
else{blowBtn.classList.remove('spb-blow-on');gust.classList.remove('spb-gust-on');stopWind();}
}
function renderBubble(t,elapsed){
var sq=clamp(vy,-1.2,1.2)*0.09,wob=Math.sin(elapsed/1000*7)*0.025;
bubbleEl.style.transform='translate3d('+(bx-R).toFixed(1)+'px,'+(by-R).toFixed(1)+'px,0) scale('+(1-sq+wob).toFixed(3)+','+(1+sq-wob).toFixed(3)+')';
}
function showPop(cx,cy){
if(popEl&&popEl.parentNode)popEl.parentNode.removeChild(popEl);
var p=mk('div','spb-pop');p.setAttribute('data-art','bubble-pop');p.setAttribute('aria-hidden','true');
p.style.left=cx.toFixed(1)+'px';p.style.top=cy.toFixed(1)+'px';
p.appendChild(popSvg());
p.appendChild(mk('span','spb-poptxt','팡!'));
stage.appendChild(p);popEl=p;
var el=p;later(function(){if(el.parentNode)el.parentNode.removeChild(el);if(popEl===el)popEl=null;},640);
}

/* ── 별·나뭇가지 ── */
function spawnStar(){
var size=Math.round(starR*2.4);
var st={el:null,x:W+starR*2,y:H*(0.16+0.68*Math.random()),vx:-(W+starR*4)/(dur>=30000?3.0:3.3),ph:Math.random()*6.28,sz:size};
var e=mk('div','spb-star');e.setAttribute('data-art','star');e.setAttribute('aria-hidden','true');
e.style.width=size+'px';e.style.height=size+'px';
e.appendChild(starSvg());
stage.appendChild(e);
st.el=e;
e.style.transform='translate3d('+(st.x-size/2).toFixed(1)+'px,'+(st.y-size/2).toFixed(1)+'px,0)';
starsArr.push(st);
}
function removeStar(i){var st=starsArr[i];starsArr.splice(i,1);if(st.el&&st.el.parentNode)st.el.parentNode.removeChild(st.el);}
function collectStar(i){
var st=starsArr[i];starsArr.splice(i,1);
stars++;baseScore+=STAR_PTS;
sStar();toast('✦ +'+STAR_PTS);
st.el.classList.add('spb-star-got');
var e=st.el;later(function(){if(e.parentNode)e.parentNode.removeChild(e);},300);
}
function spawnBranch(){
var bands=[0.26,0.5,0.74],band,i;
for(i=0;i<6;i++){band=randInt(3);if(band!==lastBand||hazards.length===0)break;}
lastBand=band;
var bh=clamp(H*0.115,40,56),bw=bh*2.5;
var cy=clamp(H*(bands[band]+(Math.random()*0.1-0.05)),bh*0.5+H*0.06,H-bh*0.5-H*0.06);
var dir=Math.random()<0.24?1:-1;
var crossMs=dur>=60000?2100:(dur>=30000?2300:2500);
var vx=dir*(W+bw+60)/(crossMs/1000);
var x=dir===-1?(W+24):(-bw-24);
for(i=0;i<hazards.length;i++){var h2=hazards[i];if(Math.abs(h2.y+h2.h/2-cy)<bh*1.35&&Math.abs(h2.x-x)<bw*2.6){cy=clamp(cy+(cy<H/2?bh*1.6:-bh*1.6),bh*0.5+H*0.06,H-bh*0.5-H*0.06);}}
var e=mk('div','spb-branch'+(dir===1?' spb-branch-r':''));
e.setAttribute('data-art','branch-thorn');e.setAttribute('aria-hidden','true');
e.style.width=bw.toFixed(1)+'px';e.style.height=bh.toFixed(1)+'px';
e.appendChild(branchSvg());
stage.appendChild(e);
hazards.push({el:e,x:x,y:cy-bh/2,w:bw,h:bh,vx:vx});
e.style.transform='translate3d('+x.toFixed(1)+'px,'+(cy-bh/2).toFixed(1)+'px,0)';
}
function removeHazard(i){var hz=hazards[i];hazards.splice(i,1);if(hz.el&&hz.el.parentNode)hz.el.parentNode.removeChild(hz.el);}
function hitRect(cx,cy,cr,rx,ry,rw,rh){
var nx=cx<rx?rx:(cx>rx+rw?rx+rw:cx),ny=cy<ry?ry:(cy>ry+rh?ry+rh:cy);
var dx=cx-nx,dy=cy-ny;
return dx*dx+dy*dy<=cr*cr;
}

/* ── 터짐·재출발 ── */
function doPop(cx,cy,t){
if(!alive||!runningNow())return;
alive=false;popping=true;pops++;invuln=false;
streakMs=0;survAcc=0;
resetUntil=t+POP_MS;
bubbleEl.className='spb-bubble spb-bubble-off';
rootEl.setAttribute('data-bubble','pop');
showPop(cx,cy);
sPop();stopWind();
}
function respawn(t){
alive=true;popping=false;vy=0;bx=W*0.5;by=H*RESPAWN_Y;
invuln=true;invulnUntil=t+INVULN_MS;
bubbleEl.className='spb-bubble spb-bubble-inv';
rootEl.setAttribute('data-bubble','invuln');
renderBubble(t,t-startedAt);
}

/* ── 시뮬레이션 ── */
function simulate(dt,t){
var elapsed=t-startedAt,i,st,hz,dx,dy,cy,ms=dt*1000;
if(elapsed>=nextStarAt){
if(starsArr.length<4)spawnStar();
nextStarAt=elapsed+STAR_GAP*(0.88+0.24*Math.random());
}
if(elapsed>=nextBranchAt){
spawnBranch();
var gap=dur>=60000?1000:(dur>=30000?1150:1350);
nextBranchAt=elapsed+gap*(0.86+0.28*Math.random());
}
if(!alive&&t>=resetUntil)respawn(t);
updateBlowVisual();
for(i=starsArr.length-1;i>=0;i--){
st=starsArr[i];st.x+=st.vx*dt;
cy=st.y+Math.sin(t/1000*2.2+st.ph)*H*0.013;
st.el.style.transform='translate3d('+(st.x-st.sz/2).toFixed(1)+'px,'+(cy-st.sz/2).toFixed(1)+'px,0)';
if(st.x<-starR*3){removeStar(i);starsMissed++;continue;}
if(alive){
dx=st.x-bx;dy=cy-by;
if(dx*dx+dy*dy<=(R*0.92+starR)*(R*0.92+starR))collectStar(i);
}
}
for(i=hazards.length-1;i>=0;i--){
hz=hazards[i];hz.x+=hz.vx*dt;
hz.el.style.transform='translate3d('+hz.x.toFixed(1)+'px,'+hz.y.toFixed(1)+'px,0)';
if((hz.vx<0&&hz.x+hz.w<-24)||(hz.vx>0&&hz.x>W+24))removeHazard(i);
}
if(alive){
var acc=GRAV-(keyHeld||ptrHeld?UP_ACC:0);
vy+=acc*dt;
var drag=1-DRAG*dt;if(drag<0)drag=0;
vy*=drag;
if(vy>1.5)vy=1.5;if(vy<-1.5)vy=-1.5;
by+=vy*H*dt;
bx=W*(0.5+0.035*Math.sin(elapsed/1000*1.35));
survivalMs+=ms;streakMs+=ms;survAcc+=ms;
while(survAcc>=TICK_MS){survAcc-=TICK_MS;baseScore+=SURV_PTS;}
if(streakMs>maxStreakMs)maxStreakMs=streakMs;
if(invuln&&t>=invulnUntil){invuln=false;bubbleEl.classList.remove('spb-bubble-inv');rootEl.setAttribute('data-bubble','alive');}
if(!invuln){
for(i=0;i<hazards.length;i++){
hz=hazards[i];
if(hitRect(bx,by,R*0.84,hz.x+hz.w*0.05,hz.y+hz.h*0.1,hz.w*0.9,hz.h*0.8)){doPop(bx,by,t);break;}
}
if(alive&&(by-R*0.82<=0||by+R*0.82>=H))doPop(bx,clamp(by,R*0.4,H-R*0.4),t);
}
if(alive)renderBubble(t,elapsed);
}
var left=dur-(t-startedAt);if(left<0)left=0;
barFill.style.width=(left/dur*100).toFixed(2)+'%';
barWrap.classList.toggle('spb-low',left<=Math.min(3000,dur*0.2));
updateHud();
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

/* ── 입력 ── */
function setHold(who,on){
var was=keyHeld||ptrHeld;
if(who==='key')keyHeld=on;else ptrHeld=on;
var now=keyHeld||ptrHeld;
if(now&&!was){
userActed=true;
if(!muted)ac();
if(alive&&runningNow())vy=Math.min(vy,-KICK);
}
if(!runningNow())return;
updateBlowVisual();
}
function onDown(ev){
if(!runningNow())return;
if(ev.target===muteBtn||(muteBtn.contains&&muteBtn.contains(ev.target)))return;
if(ev.pointerType==='mouse'&&ev.button!==0)return;
if(ev.preventDefault)ev.preventDefault();
if(ptrHeld)return;
ptrId=ev.pointerId;
setHold('ptr',true);
}
function onUp(ev){
if(ev&&ptrId!=null&&ev.pointerId!=null&&ev.pointerId!==ptrId)return;
ptrId=null;ptrHeld=false;
setHold('ptr',false);
}
function onBlur(){keyHeld=false;ptrHeld=false;setHold('ptr',false);}
function isBlowKey(e){
var k=e.key,cd=e.code||'';
return k===' '||k==='Spacebar'||cd==='Space'||k==='Enter'||cd==='Enter'||k==='ArrowUp'||cd==='ArrowUp';
}
function onKey(e){
if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
if(!isBlowKey(e))return;
if(isType(e.target)||isType(document.activeElement))return;
if(!runningNow())return;
if(e.preventDefault)e.preventDefault();
if(e.repeat)return;
setHold('key',true);
}
function onKeyUp(e){
if(!isBlowKey(e))return;
setHold('key',false);
}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(muted)stopWind();
else{if(userActed){ac();if(blowing)startWind();tone(880,90,'sine',0.07);}}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
document.removeEventListener('keyup',onKeyUp,false);
document.removeEventListener('pointerup',onUp,false);
document.removeEventListener('pointercancel',onUp,false);
rootEl.removeEventListener('pointerdown',onDown,false);
muteBtn.removeEventListener('click',onMute,false);
if(root.removeEventListener)root.removeEventListener('resize',onResize,false);
if(root.removeEventListener)root.removeEventListener('blur',onBlur,false);
}

/* ── 결과·종료 ── */
function statO(){
var rate=boosterFor(baseScore,dur);
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),stars:stars,starsMissed:starsMissed,pops:pops,maxStreakMs:Math.round(maxStreakMs),streakMs:Math.round(streakMs),survivalMs:Math.round(survivalMs),durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','spb-over');
var res=mk('div','spb-res');res.setAttribute('role','status');
res.appendChild(mk('div','spb-rtitle',GNAME+' 결과'));
var rsc=mk('div','spb-rscore',String(finalScore));rsc.appendChild(mk('small','','점'));res.appendChild(rsc);
res.appendChild(mk('div','spb-rbadge'+(rate>0?'':' spb-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
res.appendChild(mk('div','spb-rsum','별 '+stars+'개 · 최고 연속 '+(maxStreakMs/1000).toFixed(1)+'초 · 터짐 '+pops+'번'));
res.appendChild(mk('div','spb-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점 이상 +6% · '+th.mid+'점 이상 +3%'));
res.appendChild(mk('div','spb-rdet','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점 · 놓친 별 '+starsMissed+'개 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(res);rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
keyHeld=false;ptrHeld=false;blowing=false;
blowBtn.classList.remove('spb-blow-on');gust.classList.remove('spb-gust-on');
stopWind();
var rate=boosterFor(baseScore,dur);
finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
chScore.val.textContent=String(finalScore);lastScoreTxt=String(finalScore);
barFill.style.width='0%';
toastEl.className='spb-toast';
phase='finished';rootEl.setAttribute('data-phase','finished');
sFinish();
if(!closeTimer)closeTimer=setTimeout(function(){closeTimer=0;cA();},900);
showResult(rate);
var st=statO();
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[soap-bubble] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
keyHeld=false;ptrHeld=false;
stopWind();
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
stopWind();cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
removeStyleIfUnused();
}
function getState(){
var live=runningNow(),rate=boosterFor(baseScore,dur);
var hz=[],sp=[],i,t=nowT();
for(i=0;i<hazards.length;i++){var h=hazards[i];hz.push({x0:r3(h.x/W),x1:r3((h.x+h.w)/W),y0:r3(h.y/H),y1:r3((h.y+h.h)/H),vx:r3(h.vx/W)});}
for(i=0;i<starsArr.length;i++){var s=starsArr[i];sp.push({x:r3(s.x/W),y:r3(s.y/H)});}
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
alive:alive,popping:popping,resetting:!alive&&live,invulnerable:invuln,
resetLeftMs:(!alive&&live)?Math.max(0,Math.round(resetUntil-t)):0,
invulnLeftMs:(alive&&invuln&&live)?Math.max(0,Math.round(invulnUntil-t)):0,
score:finished?finalScore:baseScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),
stars:stars,starsMissed:starsMissed,pops:pops,
maxStreakMs:Math.round(maxStreakMs),streakMs:Math.round(streakMs),survivalMs:Math.round(survivalMs),
bubbleX:W?r3(bx/W):0,bubbleY:H?r3(by/H):0,bubbleVy:Math.round(vy*100)/100,bubbleR:H?r3(R/H):0,
hazards:hz,starsPos:sp,blowing:blowing,stageW:W,stageH:H,muted:muted,durationMs:dur,
timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-t))):0};
}

/* ── 시작 ── */
rootEl.addEventListener('pointerdown',onDown,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
document.addEventListener('keyup',onKeyUp,false);
document.addEventListener('pointerup',onUp,false);
document.addEventListener('pointercancel',onUp,false);
if(root.addEventListener){root.addEventListener('resize',onResize,false);root.addEventListener('blur',onBlur,false);}
measure();
bx=W*0.5;by=H*RESPAWN_Y;vy=0;
bubbleEl.className='spb-bubble';
renderBubble(startedAt,0);
updateHud();
barFill.style.width='100%';
rafId=raf(tick);
later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var SoapBubbleAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.SoapBubbleGame=SoapBubbleAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=SoapBubbleAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
