'use strict';
/*!
 * 풍선 번호 톡! (balloon-order) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.BalloonOrderGame = { id:'balloon-order', name:'🎈 풍선 번호 톡!', emoji:'🎈', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 1회
 *   (score, { score, baseScore, boosterRate, boosterTier, popped, errors, boardsCleared, maxCombo, durationMs })
 *   · stop()/destroy() 는 onFinish 없음 · destroy() 는 루트 DOM 제거
 * · 판 5→6→7→8(최대 8) · 3×3 슬롯(칸 크기 ±6% 지터, 영역 %-좌표) → 겹침 0 · 다음 숫자 강조 안내 없음
 * · 0~0.6초 규칙 배너 잠금 → 터뜨리기 가능 · 정답: 100 + (콤보-1)×20(콤보 11 상한, 최대 300) · 팝 120ms + 종이 가루
 * · 오답: 흔들림 250ms + 실수+1 + 콤보 0 + 0.25초 입력 잠금(풍선 안 터짐) · 판 클리어: +200 + 축하 250ms → 새 판 즉시
 * · PC 숫자키 1~8 = 그 숫자 풍선 선택(오답 처리 동일) + 클릭 + Tab/Enter·Space
 * · 부스터(10초 기준): 터뜨림 12개↑ +6% / 7~11 +3% / 6개↓ +0%(30·60초는 기준값 ×3·×6)
 * · 30·60초: 판 3부터 ±4px 상하 부유(30초 2.8s, 60초 2.2s) · 10초는 부유 없음 · Web Audio 🔊/🔇
 */
(function(root){
'use strict';
var GID='balloon-order',GNAME='🎈 풍선 번호 톡!',GEMO='🎈';
var SATTR='data-qk-style',SVALUE='balloon-order',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,BANNER_MS=600,POP_MS=120,WRONG_MS=250,LOCK_MS=250,CLEAR_MS=250;
var START_N=5,MAX_N=8,STAGGER_MS=40,CONF_MS=620,RISE_MS=620;
var COLORS=['#FF6B6B','#2EC4B6','#FFD447','#3A86FF','#9B5DE5','#FF5DA2'];
var CONF=['#FF6B6B','#2EC4B6','#FFD447','#3A86FF','#9B5DE5','#FF5DA2','#FFE08A','#FFFFFF'];

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function randInt(n){return Math.floor(Math.random()*n);}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=randInt(i+1),t=a[i];a[i]=a[j];a[j]=t;}return a;}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}

function boostTh(dur){return{hi:Math.max(1,Math.round(12*dur/10000)),mid:Math.max(1,Math.round(7*dur/10000))};}
function boosterFor(p,dur){var t=boostTh(dur);return p>=t.hi?0.06:p>=t.mid?0.03:0;}
function tierFor(r){return r===0.06?'high':r===0.03?'mid':'none';}

/* ── 배경 하늘: 깃발·관람차·솜사탕 구름·반짝 별 ── */
function cloudAt(g,cx,cy,s,fill,tone){
var gr=sc(g,'g',{transform:'translate('+cx+' '+cy+') scale('+s+')'});
sc(gr,'ellipse',{cx:-26,cy:6,rx:30,ry:17,fill:fill,opacity:'0.95'});
sc(gr,'ellipse',{cx:4,cy:-4,rx:32,ry:22,fill:fill,opacity:'0.95'});
sc(gr,'ellipse',{cx:34,cy:8,rx:26,ry:16,fill:fill,opacity:'0.95'});
sc(gr,'ellipse',{cx:2,cy:12,rx:24,ry:11,fill:tone,opacity:'0.9'});
}
function buildFlags(){
var g=sv('svg',{class:'bo-flagsq',viewBox:'0 0 600 28',preserveAspectRatio:'xMidYMin slice','aria-hidden':'true',focusable:'false'});
sc(g,'path',{d:'M0 3 L300 11 L600 3',fill:'none',stroke:'#fff',opacity:'0.92','stroke-width':2.4});
var fc=['#FFE08A','#FF9FB8','#9BE3D8','#FFC7DC'],i,x,y;
for(i=0;i<15;i++){x=20+i*40;y=3+8*(1-Math.abs(x-300)/300);sc(g,'polygon',{points:(x-10)+','+y+' '+(x+10)+','+y+' '+x+','+(y+15),fill:fc[i%4],opacity:'0.96'});}
return g;
}
function buildWheel(){
var g=sv('svg',{class:'bo-wheelq',viewBox:'0 0 200 260','aria-hidden':'true',focusable:'false'});
var wx=100,wy=88,wr=62,i,k,a;
sc(g,'line',{x1:wx-34,y1:wy+wr+4,x2:wx-56,y2:wy+wr+100,stroke:'#FFE08A','stroke-width':8,'stroke-linecap':'round'});
sc(g,'line',{x1:wx+34,y1:wy+wr+4,x2:wx+56,y2:wy+wr+100,stroke:'#FFE08A','stroke-width':8,'stroke-linecap':'round'});
sc(g,'line',{x1:wx-64,y1:wy+wr+100,x2:wx+64,y2:wy+wr+100,stroke:'#FFE08A','stroke-width':9,'stroke-linecap':'round'});
sc(g,'circle',{cx:wx,cy:wy,r:wr,fill:'none',stroke:'#FFE08A','stroke-width':7});
sc(g,'circle',{cx:wx,cy:wy,r:wr-14,fill:'none',stroke:'#fff',opacity:'0.88','stroke-width':3});
for(k=0;k<8;k++){a=k*Math.PI/4;sc(g,'line',{x1:wx,y1:wy,x2:(wx+Math.cos(a)*(wr-14)).toFixed(1),y2:(wy+Math.sin(a)*(wr-14)).toFixed(1),stroke:'#fff',opacity:'0.8','stroke-width':3});sc(g,'circle',{cx:(wx+Math.cos(a)*wr).toFixed(1),cy:(wy+Math.sin(a)*wr).toFixed(1),r:8.5,fill:k%2?'#FFE4F0':'#fff',stroke:'#FFE08A','stroke-width':3});}
sc(g,'circle',{cx:wx,cy:wy,r:7,fill:'#fff',stroke:'#FFE08A','stroke-width':4});
return g;
}
function buildFCloud(){
var g=sv('svg',{class:'bo-skycl',viewBox:'0 0 120 56','aria-hidden':'true',focusable:'false'});
sc(g,'ellipse',{cx:30,cy:36,rx:28,ry:17,fill:'#fff',opacity:'0.95'});
sc(g,'ellipse',{cx:62,cy:28,rx:32,ry:22,fill:'#fff',opacity:'0.95'});
sc(g,'ellipse',{cx:92,cy:38,rx:24,ry:15,fill:'#fff',opacity:'0.95'});
sc(g,'ellipse',{cx:58,cy:42,rx:26,ry:11,fill:'#FFE4F0',opacity:'0.9'});
return g;
}
function buildStar(fill){
var g=sv('svg',{class:'bo-star',viewBox:'-10 -10 20 20','aria-hidden':'true',focusable:'false'});
sc(g,'path',{d:'M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z',fill:fill});
return g;
}
function buildSky(){
var sky=mk('div','bo-sky');sky.setAttribute('aria-hidden','true');
sky.appendChild(buildFlags());
sky.appendChild(buildWheel());
var cls=['bo-cl-a','bo-cl-b','bo-cl-c','bo-cl-d','bo-cl-e'],i,cl;
for(i=0;i<cls.length;i++){cl=buildFCloud();cl.classList.add(cls[i]);sky.appendChild(cl);}
var sts=[[5,36,18,'#fff'],[92,34,14,'#FFE08A'],[9,68,12,'#fff'],[89,62,16,'#fff'],[4,20,10,'#FFE08A'],[95,80,12,'#fff']];
for(i=0;i<sts.length;i++){var st=buildStar(sts[i][3]);st.style.left=sts[i][0]+'%';st.style.top=sts[i][1]+'%';st.style.width='clamp(10px,'+(sts[i][2]/2)+'px,20px)';sky.appendChild(st);}
return sky;
}
/* ── 풍선: 타원 몸통+하이라이트+매듭+실 꼬리+흰 원 숫자 배지 ── */
function buildBalloon(color,num){
var g=sv('svg',{class:'bo-bsvg',viewBox:'7 0 86 112','aria-hidden':'true',focusable:'false'});
sc(g,'path',{d:'M50 84 C45 93 55 102 49 110',fill:'none',stroke:'#fff',opacity:'0.9','stroke-width':3,'stroke-linecap':'round'});
sc(g,'polygon',{points:'43,79 57,79 50,90',fill:color});
sc(g,'ellipse',{cx:50,cy:44,rx:40,ry:42,fill:color,stroke:'#fff','stroke-width':4});
sc(g,'ellipse',{cx:31,cy:24,rx:9,ry:14,fill:'#fff',opacity:'0.36',transform:'rotate(-22 31 24)'});
sc(g,'circle',{cx:50,cy:44,r:25,fill:'#fff'});
sc(g,'circle',{cx:50,cy:44,r:25,fill:'none',stroke:'#1b2a4a',opacity:'0.14','stroke-width':2});
var t=sc(g,'text',{x:50,y:54,'text-anchor':'middle','font-size':30,fill:'#1b2a4a'});t.textContent=String(num);
return g;
}

var CSS_TEXT=`.bo,.bo *,.bo *::before,.bo *::after{box-sizing:border-box}
.bo{--jf:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;--bal:88px;--fl:2.8s;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);color:#1b2a4a;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:var(--jf);background:linear-gradient(180deg,#bfe6ff 0%,#d9f0ff 44%,#fff1c9 100%)}
.bo-sky{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.bo-flagsq{position:absolute;left:0;top:0;width:100%;height:clamp(40px,7vh,64px);display:block;opacity:.96}
.bo-wheelq{position:absolute;right:clamp(-24px,-1.5vw,0px);top:clamp(44px,11vh,140px);width:clamp(120px,22vw,230px);height:auto;display:block;opacity:.92}
.bo-skycl{position:absolute;display:block;height:auto;opacity:.95}
.bo-cl-a{left:2%;top:12%;width:clamp(90px,16vw,190px)}
.bo-cl-b{right:16%;top:6%;width:clamp(70px,12vw,140px)}
.bo-cl-c{left:5%;bottom:14%;width:clamp(110px,19vw,210px)}
.bo-cl-d{right:3%;bottom:6%;width:clamp(120px,21vw,220px)}
.bo-cl-e{left:24%;bottom:2%;width:clamp(80px,13vw,150px)}
.bo-star{position:absolute;height:auto;display:block;opacity:.9}
.bo-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(5px,1.1vh,9px);padding:clamp(8px,1.5vh,12px) clamp(8px,2vw,12px) clamp(10px,1.8vh,14px);border-radius:26px;border:3px solid #fff;background:linear-gradient(180deg,#ffffffd9,#ffffffa6);box-shadow:0 10px 26px #3a6ea53d,inset 0 1px 0 #fff}
@media (min-width:900px) and (max-width:1100px) and (orientation:landscape){.bo-card{width:min(100%,600px)}}
.bo-hud{display:flex;flex-direction:column;gap:clamp(4px,.9vh,7px)}
.bo-hudrow{display:flex;align-items:center;gap:clamp(6px,1.6vw,10px)}
.bo-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.bo-lab{font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#4a6a94}
.bo-scorev{font-size:clamp(22px,3.4vh,30px);font-weight:900;color:#1b2a4a;font-variant-numeric:tabular-nums}
.bo-combo{flex:0 0 auto;display:flex;align-items:baseline;gap:4px;padding:3px 10px 4px;border-radius:999px;background:linear-gradient(180deg,#ffe08a,#ffc94d);border:2px solid #fff;box-shadow:0 2px 0 #e0a51f}
.bo-combo .bo-lab{color:#6b4a06}
.bo-combov{font-size:clamp(15px,2.2vh,19px);font-weight:900;color:#4a3004;font-variant-numeric:tabular-nums}
.bo-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #fff;background:linear-gradient(180deg,#e8f6ff,#bfe2ff);box-shadow:0 2px 0 #8fb8de;font:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.bo-mute:focus-visible{outline:3px solid #3a86ff;outline-offset:2px}
.bo-time{position:relative;height:12px;border-radius:999px;background:#d9eaf7;box-shadow:inset 0 1px 2px #8fb8de66;overflow:hidden}
.bo-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#3a86ff,#2ec4b6 70%,#ffd447)}
.bo-field{position:relative;width:100%;aspect-ratio:21/22;flex:0 1 auto;min-height:0;border-radius:22px;overflow:hidden;background:linear-gradient(180deg,#c7e9ff 0%,#e6f5ff 55%,#fff7dd 100%);box-shadow:inset 0 0 0 3px #ffffffb3,inset 0 8px 22px #6fb4e52e}
.bo-fcl{position:absolute;pointer-events:none;opacity:.95}
.bo-fcl svg{display:block;width:100%;height:auto}
.bo-fcl-a{left:-7%;top:5%;width:36%}
.bo-fcl-b{right:-9%;bottom:3%;width:44%}
.bo-bals{position:absolute;inset:0;z-index:2}
.bo-bal{position:absolute;width:calc(var(--bal) + 8px);height:calc(var(--bal) + 8px);padding:4px;margin:0;border:0;background:none;cursor:pointer;transform:translate(-50%,-50%);-webkit-tap-highlight-color:transparent}
.bo-bal:focus-visible{outline:3px solid #1b2a4a;outline-offset:2px;border-radius:50%}
.bo-fl{display:block;width:100%;height:100%}
.bo-bsvg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 4px 5px #2f63943b)}
.bo-bsvg text{font-family:var(--jf);font-weight:900}
.bo-bal.bo-in{animation:bo-popin .17s cubic-bezier(.2,1.3,.4,1) backwards}
.bo-field.bo-floating .bo-fl{animation:bo-bob var(--fl) ease-in-out infinite alternate}
.bo-bal.bo-wrong{animation:bo-shake .25s ease}
.bo-bal.bo-pop{pointer-events:none;animation:bo-popout .12s ease-out forwards}
.bo-fx{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden}
.bo-conf{position:absolute;width:9px;height:14px;border-radius:2px;animation:bo-conf .62s cubic-bezier(.2,.7,.3,1) forwards}
.bo-float{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(18px,2.8vh,24px);color:#fff;white-space:nowrap;text-shadow:0 2px 0 #1b2a4acc,1px 0 0 #1b2a4acc,-1px 0 0 #1b2a4acc;animation:bo-rise .62s ease-out forwards}
.bo-float.bo-big{font-size:clamp(22px,3.8vh,32px);color:#fff3b0}
.bo-banner{position:absolute;z-index:5;left:50%;top:50%;transform:translate(-50%,-50%);padding:10px 18px;border-radius:999px;background:#ffffffe8;border:3px solid #ffd447;box-shadow:0 4px 14px #3a6ea52e;font-weight:900;font-size:clamp(15px,2.4vh,20px);color:#1b2a4a;white-space:nowrap;pointer-events:none;animation:bo-banner .6s ease both}
.bo-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;background:#1b2a4a66;animation:bo-fade .22s ease both}
.bo-res{width:min(100%,330px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,3.4vw,20px);border-radius:24px;border:3px solid #fff;background:linear-gradient(180deg,#ffffff,#eaf6ff);box-shadow:0 14px 30px #1b2a4a55;text-align:center}
.bo-restitle{font-size:clamp(13px,2vh,16px);font-weight:800;color:#4a6a94}
.bo-resscore{margin-top:2px;font-size:clamp(36px,6.4vh,52px);font-weight:900;color:#1b2a4a;line-height:1.05;font-variant-numeric:tabular-nums}
.bo-resscore small{font-size:.45em;font-weight:900;color:#4a6a94;margin-left:2px}
.bo-ressum{margin-top:6px;font-size:clamp(12px,1.9vh,15px);font-weight:800;color:#1b2a4a}
.bo-resboost{display:inline-block;margin-top:8px;padding:4px 13px 5px;border-radius:999px;background:linear-gradient(180deg,#ffe08a,#ffc94d);color:#4a3004;font-weight:900;font-size:clamp(13px,2.1vh,17px);box-shadow:0 2px 0 #e0a51f}
.bo-resboost.bo-none{background:#e3eef8;color:#4a6a94;box-shadow:0 2px 0 #c2d6e8}
.bo-resnote{margin-top:5px;font-size:clamp(9.5px,1.4vh,11.5px);font-weight:700;color:#6b86a6}
.bo-resbase{margin-top:9px;padding-top:8px;border-top:2px dashed #cfe0ee;font-size:clamp(10.5px,1.6vh,13px);font-weight:800;color:#4a6a94}
.bo-resetc{margin-top:4px;font-size:clamp(10px,1.5vh,12px);font-weight:700;color:#6b86a6}
@keyframes bo-bob{from{transform:translateY(-4px)}to{transform:translateY(4px)}}
@keyframes bo-popin{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}70%{transform:translate(-50%,-50%) scale(1.12);opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}
@keyframes bo-popout{0%{transform:translate(-50%,-50%) scale(1);opacity:1}45%{transform:translate(-50%,-50%) scale(1.22);opacity:1}100%{transform:translate(-50%,-50%) scale(.15);opacity:0}}
@keyframes bo-shake{0%,100%{transform:translate(-50%,-50%) rotate(0)}18%{transform:translate(calc(-50% - 7px),-50%) rotate(-7deg)}36%{transform:translate(calc(-50% + 6px),-50%) rotate(7deg)}54%{transform:translate(calc(-50% - 4px),-50%) rotate(-5deg)}72%{transform:translate(calc(-50% + 3px),-50%) rotate(4deg)}}
@keyframes bo-conf{0%{transform:translate(-50%,-50%) rotate(0) scale(1);opacity:1}70%{opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--rt)) scale(.7);opacity:0}}
@keyframes bo-rise{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}20%{transform:translate(-50%,-62%) scale(1.12);opacity:1}100%{transform:translate(-50%,-135%) scale(1);opacity:0}}
@keyframes bo-banner{0%{opacity:0;transform:translate(-50%,-50%) scale(.8)}14%{opacity:1;transform:translate(-50%,-50%) scale(1)}80%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(.96)}}
@keyframes bo-banner-rm{0%,99%{opacity:1}100%{opacity:0}}
@keyframes bo-fade{0%{opacity:0}100%{opacity:1}}
@media (prefers-reduced-motion:reduce){.bo-field.bo-floating .bo-fl{animation:none}.bo-bal.bo-in{animation:none}.bo-bal.bo-wrong{animation:none}.bo-bal.bo-pop{animation:none}.bo-conf{display:none}.bo-float{animation:none;opacity:1}.bo-banner{animation-name:bo-banner-rm}.bo-over{animation:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,board:0,boardSize:0,next:0,score:0,baseScore:0,combo:0,maxCombo:0,popped:0,errors:0,boardsCleared:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[balloon-order] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='banner';
var boardNum=0,boardSize=START_N,nextNum=1,combo=0,maxCombo=0,popped=0,errors=0,boardsCleared=0,baseScore=0,finalScore=0;
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,noiseSeed=24680,overEl=null,balloons=[];
var startedAt=nowT(),lockUntil=startedAt+BANNER_MS;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','bo');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','banner');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.style.setProperty('--fl',dur>=60000?'2.2s':'2.8s');
rootEl.appendChild(buildSky());
var card=mk('div','bo-card');
var hud=mk('div','bo-hud');
var hudrow=mk('div','bo-hudrow');
var scoreBox=mk('div','bo-score');
scoreBox.appendChild(mk('span','bo-lab','점수'));
var scoreV=mk('b','bo-scorev','0');
scoreBox.appendChild(scoreV);
var comboBox=mk('div','bo-combo');
comboBox.appendChild(mk('span','bo-lab','콤보'));
var comboV=mk('b','bo-combov','×0');
comboBox.appendChild(comboV);
var muteBtn=mk('button','bo-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(comboBox);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','bo-time');
var timeFill=mk('i','bo-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
card.appendChild(hud);
var field=mk('div','bo-field');
var fclA=mk('div','bo-fcl bo-fcl-a');fclA.appendChild(buildFCloud());
var fclB=mk('div','bo-fcl bo-fcl-b');fclB.appendChild(buildFCloud());
field.appendChild(fclA);field.appendChild(fclB);
var banner=mk('div','bo-banner','작은 숫자부터 차례대로 톡!');
field.appendChild(banner);
var balLayer=mk('div','bo-bals');
field.appendChild(balLayer);
var fxEl=mk('div','bo-fx');
field.appendChild(fxEl);
card.appendChild(field);
rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function rmLater(node,ms){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},ms);}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function resetTimeBar(){timeFill.style.width='100%';}

function layout(){
if(destroyed)return;
var w=field.clientWidth,h=field.clientHeight;
if(!w||!h)return;
var vw=root.innerWidth||w,b;
if(vw<=560)b=Math.max(68,Math.min(84,vw*0.19));
else b=Math.max(64,Math.min(88,vw*0.16));
var cell=Math.min(w/3,h/3);
var cap=Math.max(44,Math.floor(cell*0.88-8));
b=Math.round(Math.min(b,cap));
rootEl.style.setProperty('--bal',b+'px');
}
function updateHud(){
scoreV.textContent=String(baseScore);
comboV.textContent='×'+combo;
}

/* ── 판 만들기: 3×3 슬롯 N칸 무작위 + 칸 크기 ±6% 지터(영역 ±2%) ── */
function startBoard(size,isFirst){
boardNum++;boardSize=size;nextNum=1;balloons=[];
clear(balLayer);
var slots=shuffle([0,1,2,3,4,5,6,7,8]).slice(0,size);
var nums=[],i;for(i=1;i<=size;i++)nums.push(i);shuffle(nums);
var off=randInt(6);
for(i=0;i<size;i++){
var slot=slots[i],col=slot%3,row=(slot-col)/3;
var bx=(col+0.5)/3*100,by=(row+0.5)/3*100;
var x=Math.round((bx+(Math.random()*4-2))*100)/100;
var y=Math.round((by+(Math.random()*4-2))*100)/100;
var num=nums[i],color=COLORS[(i+off)%6];
var btn=mk('button','bo-bal bo-in');
btn.type='button';
btn.setAttribute('data-n',String(num));
btn.setAttribute('aria-label',num+'번 풍선');
btn.style.left=x+'%';btn.style.top=y+'%';
btn.style.animationDelay=(i*STAGGER_MS)+'ms';
var fl=mk('span','bo-fl');fl.appendChild(buildBalloon(color,num));
btn.appendChild(fl);
balLayer.appendChild(btn);
balloons.push({num:num,x:x,y:y,color:color,btn:btn,popped:false});
}
field.classList.toggle('bo-floating',dur>10000&&boardNum>=3);
rootEl.setAttribute('data-board',String(boardNum));
if(isFirst){phase='banner';rootEl.setAttribute('data-phase','banner');lockUntil=startedAt+BANNER_MS;later(function(){if(runningNow()&&phase==='banner'){phase='play';rootEl.setAttribute('data-phase','play');}},BANNER_MS);}
else{phase='play';rootEl.setAttribute('data-phase','play');}
}

/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var src=c.createBufferSource();src.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);src.connect(flt);flt.connect(gn);gn.connect(c.destination);src.start(t0);src.stop(t0+d+0.02);}catch(e){}}
function sPop(){iA();tone({from:720,to:1250,dur:0.06,type:'sine',vol:0.16});nz(0.03,0.1,2100,0);}
function sWrong(){iA();tone({from:220,dur:0.12,type:'triangle',vol:0.14});}
function sClear(){iA();var ns=[523.25,659.25,783.99],i;for(i=0;i<3;i++)tone({from:ns[i],dur:0.14,type:'sine',vol:0.12,delay:i*0.07});}
function sFin(){iA();var ns=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:ns[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}

/* ── 연출 ── */
function floatText(text,x,y,big){
var el=mk('span','bo-float'+(big?' bo-big':''),text);
el.style.left=x+'%';el.style.top=y+'%';
fxEl.appendChild(el);
rmLater(el,RISE_MS);
}
function confetti(x,y,n){
if(reduceMotion)return;
for(var i=0;i<n;i++){
var c=mk('i','bo-conf');
c.style.left=x+'%';c.style.top=y+'%';
c.style.background=CONF[i%CONF.length];
var a=Math.random()*Math.PI*2,d=30+Math.random()*54;
c.style.setProperty('--dx',Math.round(Math.cos(a)*d)+'px');
c.style.setProperty('--dy',Math.round(Math.sin(a)*d-14)+'px');
c.style.setProperty('--rt',Math.round(Math.random()*720-360)+'deg');
c.style.width=(6+randInt(5))+'px';c.style.height=(10+randInt(7))+'px';
fxEl.appendChild(c);
rmLater(c,CONF_MS+20);
}
}

function findBalloon(num){for(var i=0;i<balloons.length;i++)if(balloons[i].num===num)return balloons[i];return null;}
function floatY(b){return b.y>=34?b.y-18:b.y+18;}
function wrongTap(b){
errors++;combo=0;updateHud();
lockUntil=nowT()+LOCK_MS;
sWrong();
b.btn.classList.remove('bo-wrong');void b.btn.offsetWidth;b.btn.classList.add('bo-wrong');
later(function(){if(b.btn)b.btn.classList.remove('bo-wrong');},WRONG_MS);
floatText('아직!',b.x,floatY(b),false);
}
function popBalloon(b){
b.popped=true;popped++;combo++;
if(combo>maxCombo)maxCombo=combo;
var gain=100+Math.min(combo-1,10)*20;
baseScore+=gain;
updateHud();
b.btn.classList.remove('bo-wrong');
b.btn.classList.add('bo-pop');
rmLater(b.btn,POP_MS+20);
sPop();
confetti(b.x,b.y,10);
floatText('+'+gain,b.x,floatY(b),false);
nextNum++;
if(nextNum>boardSize){
boardsCleared++;baseScore+=200;updateHud();
phase='clear';rootEl.setAttribute('data-phase','clear');
sClear();
floatText('한 판 클리어! +200',50,50,true);
confetti(50,50,20);
var nextSize=Math.min(MAX_N,boardSize+1);
later(function(){if(runningNow()&&phase==='clear')startBoard(nextSize,false);},CLEAR_MS);
}
}
function tryNumber(num){
if(!runningNow())return;
if(nowT()-startedAt>=dur){finish();return;}
if(phase!=='play')return;
if(nowT()<lockUntil)return;
var b=findBalloon(num);
if(!b||b.popped)return;
if(num===nextNum)popBalloon(b);else wrongTap(b);
}

/* ── 입력 ── */
function onFieldClick(ev){
if(!runningNow())return;
var t=ev.target,num=null;
while(t&&t!==field){if(t.nodeType===1&&t.classList&&t.classList.contains('bo-bal')){num=Number(t.getAttribute('data-n'));break;}t=t.parentNode;}
if(num===null||!isFinite(num))return;
userActed=true;
tryNumber(num);
}
function onKey(e){
if(!runningNow())return;
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
var k=e.key;
if(typeof k!=='string'||k.length!==1||k<'1'||k>'8')return;
if(isType(e.target)||isType(document.activeElement))return;
e.preventDefault();
userActed=true;
tryNumber(Number(k));
}
function stopP(ev){ev.stopPropagation();}
function onMute(ev){if(ev){ev.preventDefault();ev.stopPropagation();}if(destroyed)return;userActed=true;muted=!muted;muteBtn.textContent=muted?'🔇':'🔊';muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');muteBtn.setAttribute('aria-pressed',String(muted));if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.08});}if(muteBtn.blur)muteBtn.blur();}
function detach(){
document.removeEventListener('keydown',onKey,false);
root.removeEventListener('resize',layout,false);
field.removeEventListener('click',onFieldClick,false);
muteBtn.removeEventListener('click',onMute,false);
muteBtn.removeEventListener('pointerdown',stopP,false);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var left=dur-(nowT()-startedAt);if(left<0)left=0;
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
if(left>0)rafId=raf(tick);
}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),popped:popped,errors:errors,boardsCleared:boardsCleared,maxCombo:maxCombo,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','bo-over');
var rc=mk('div','bo-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','bo-restitle',GNAME+' 결과'));
var scEl=mk('div','bo-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','bo-ressum',popped+'개 터뜨림 · '+boardsCleared+'판 클리어 · 최고 '+maxCombo+'콤보'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','bo-resboost'+(rate?'':' bo-none'),'부스터 +'+pct+'%'));
var noteTxt=(th.mid>1&&th.hi>th.mid)?('터뜨린 풍선 '+th.hi+'개 이상 +6% · '+th.mid+'~'+(th.hi-1)+'개 +3% · '+(th.mid-1)+'개 이하 +0%'):('터뜨린 풍선 '+th.hi+'개 이상 +6% · 그 외 +0%');
rc.appendChild(mk('div','bo-resnote',noteTxt));
rc.appendChild(mk('div','bo-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','bo-resetc','실수 '+errors+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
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
var rate=boosterFor(popped,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
sFin();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[balloon-order] onFinish error:',err);}}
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
cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
}
function getState(){
var live=runningNow(),rate=boosterFor(popped,dur);
return{id:GID,phase:phase,running:live,board:boardNum,boardSize:boardSize,next:nextNum,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,popped:popped,errors:errors,boardsCleared:boardsCleared,boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted,finished:finished,stopped:stopped,destroyed:destroyed};
}

field.addEventListener('click',onFieldClick,false);
muteBtn.addEventListener('click',onMute,false);
muteBtn.addEventListener('pointerdown',stopP,false);
document.addEventListener('keydown',onKey,false);
root.addEventListener('resize',layout,false);
layout();updateHud();resetTimeBar();
startBoard(START_N,true);
rafId=raf(tick);
later(function(){finish();},dur);
later(function(){if(banner&&banner.parentNode)banner.parentNode.removeChild(banner);},BANNER_MS+60);
return{stop:stop,destroy:destroy,getState:getState};
}

var BalloonOrderGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.BalloonOrderGame=BalloonOrderGame;
if(typeof module!=='undefined'&&module.exports)module.exports=BalloonOrderGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
