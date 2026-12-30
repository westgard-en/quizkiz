/*!
 * 🫙 구슬 몇 개? (marble-count) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
 * window.MarbleCountGame = { id:'marble-count', name:'🫙 구슬 몇 개?', emoji:'🫙', start } / module.exports 동일 객체
 * start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *  · durationMs 기본 10000 · 30000/60000 지원 · 비유효(누락·0 이하·NaN·Infinity·비숫자) → 10000
 *  · onFinish(score, stats) 자연 종료 시 정확히 1회 · stop()/destroy() 0회 · destroy() 루트 DOM 제거
 * 판 흐름: 준비 200ms(빈 병·질문) → 구슬 낙하 시작과 동시에 노출 시작(스태거 40ms), 정확히 1100ms 노출
 *          → 리넨 커튼 260ms 하강 → 보기 3개 활성(PC 1/2/3 키) → 판정(정답 300ms · 오답 0.45초 정답 공개)
 *          → 판 전환 250ms(커튼 올림) → 다음 판. 노출·커튼·판정 중 종료 시 이 판은 미채점.
 *  · 10초(durationMs<=15000): 기본 전체 수 세기만(구슬 3~9개, 변형 없음) — 승인 메모 반영
 *  · 30/60초: 판 4부터 25% 확률로 빨간+파랑 2색 변형("빨간 구슬은 몇 개?", 전체 4~8개, 빨간 2~5)
 *    · 30초: 판 5부터 노출 0.9초·3~10개 · 60초: 판 5부터 0.9초·3~10개, 판 9부터 0.75초·4~12개(빨간 2~6)
 * 점수: 정답 +100 + (콤보-1)×20(콤보 상한 11, 최대 +200) + 보너스 토큰(+50)
 *  · 보너스 토큰: 정답 시 1개 적립(최대 1개) · 다음 정답 때 +50 추가 후 소모하고 다시 1개 적립
 *  · 오답: 0점 · 실수+1 · 콤보 0 · 0.45초 정답 보기 공개(선택 오답 붉게, 정답 초록)
 * 부스터(10초 기준, ×(durationMs/10000) 반올림·최소 1): 맞힌 문제 4개↑ +6% / 2~3 +3% / 1↓ +0%
 *  · score = baseScore>0 ? round(baseScore×(1+boosterRate)) : 0
 * stats = { score, baseScore, boosterRate, boosterTier, problems, correct, misses, variantCount, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='marble-count',GNAME='🫙 구슬 몇 개?',GEMO='🫙',SATTR='data-qk-style',SVALUE='marble-count',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,PREP_MS=200,CURTAIN_MS=260,TRANS_MS=250,CORRECT_MS=300,WRONG_MS=450,STAGGER=40;
var COLORS=['#FF7A7A','#52B7F2','#FFD24A','#B38CFF','#4FD1B0','#FF9F45'],REDC='#EE4E4E',BLUEC='#52B7F2';
var BODY='M132 20 Q132 10 142 10 L178 10 Q188 10 188 20 L188 58 Q188 78 210 90 Q276 120 276 196 L276 306 Q276 342 240 342 L80 342 Q44 342 44 306 L44 196 Q44 120 110 90 Q132 78 132 58 Z';
var STAR='M0 -10 Q1.8 -1.8 10 0 Q1.8 1.8 0 10 Q-1.8 1.8 -10 0 Q-1.8 -1.8 0 -10 Z';
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k))n.setAttribute(k,a[k]);return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function randInt(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function shuffle(arr){for(var i=arr.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=arr[i];arr[i]=arr[j];arr[j]=t;}return arr;}
function expLabel(ms){return ms===1100?'1.1초':ms===900?'0.9초':'0.75초';}
function secLabel(ms){return (Math.round(ms/100)/10)+'초';}

var CSS_TEXT=`.mc,.mc *,.mc *::before,.mc *::after{box-sizing:border-box}
.mc{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#4A3B2C;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#FFF8EB,#FBEBD3 60%,#F1DCC0)}
.mc-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,680px);max-height:100%;overflow:hidden;border-radius:22px;background:linear-gradient(180deg,#FFF3E0 0%,#FFEFD8 56%,#F8E4C8 100%);box-shadow:0 12px 28px #6b4a2a33,inset 0 0 0 2px #ffffffb0}
@media (min-width:760px) and (max-width:1120px){.mc-card{width:min(100%,560px)}}
.mc-room{position:absolute;inset:0;z-index:0;pointer-events:none}
.mc-room svg{display:block;width:100%;height:100%}
.mc-hud{position:relative;z-index:2;display:flex;align-items:center;gap:6px;padding:clamp(8px,1.5vh,14px) clamp(10px,3vw,14px) 0}
.mc-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:#fff8;border:2px solid #d9bf9f;box-shadow:0 2px 0 #d9bf9f80;white-space:nowrap}
.mc-lab{font-size:clamp(9.5px,1.4vh,12px);font-weight:800;color:#8a6a4c}
.mc-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#4A3B2C;font-variant-numeric:tabular-nums}
.mc-chip.mc-tok .mc-val{color:#a8862f}
.mc-chip.mc-tok.mc-on{background:linear-gradient(#fff3c4,#ffe37a);border-color:#e0b23c;box-shadow:0 2px 0 #c9922b80}
.mc-chip.mc-tok.mc-on .mc-val{color:#7a5310}
.mc-mute{margin-left:auto;flex:0 0 auto;width:40px;height:40px;padding:0;border-radius:50%;border:2px solid #cfae8a;background:radial-gradient(circle at 35% 28%,#fffaf0,#f4dfc4 62%,#e6cbab);box-shadow:0 3px 0 #b8906a,0 5px 9px #5a432733;font:inherit;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.mc-mute:focus-visible,.mc-opt:focus-visible{outline:3px solid #3f8fa3;outline-offset:2px}
.mc-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#e9d6bd;box-shadow:inset 0 2px 3px #a88b6940;overflow:hidden}
.mc-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#4FD1B0,#FFD24A 70%,#FF9F45);transition:width .08s linear}
.mc-qw{position:relative;z-index:2;padding:6px clamp(10px,3vw,14px) 0;text-align:center}
.mc-q{margin:0;font-size:clamp(18px,2.9vh,22px);font-weight:900;letter-spacing:-.01em;color:#4A3B2C}
.mc-sub{margin-top:2px;font-size:clamp(11px,1.7vh,13px);font-weight:700;color:#9a7a58}
.mc-stage{position:relative;z-index:1;flex:1 1 auto;min-height:0;overflow:hidden}
.mc-shelf{position:absolute;left:0;right:0;bottom:0;height:clamp(22px,4.4vh,34px);background:linear-gradient(180deg,#D9B38A 0 18%,#C89B6D 18% 62%,#9A6F4A 62% 100%);box-shadow:inset 0 2px 0 #f3d7b5,0 -2px 6px #6b4a2a22,0 4px 10px #6b4a2a33;z-index:1}
.mc-shelf::after{content:"";position:absolute;left:0;right:0;top:18%;height:26%;background:repeating-linear-gradient(90deg,#b98a5c 0 46px,#c89b6d 46px 112px,#b68759 112px 154px);opacity:.6}
.mc-prop{position:absolute;bottom:clamp(22px,4.4vh,34px);z-index:1;pointer-events:none;width:clamp(30px,9%,52px)}
.mc-prop svg{display:block;width:100%;height:auto;filter:drop-shadow(0 2px 2px #6b4a2a44)}
.mc-prop-l{left:clamp(4px,1.6%,10px)}
.mc-prop-r{right:clamp(4px,1.6%,10px)}
.mc-bottle{position:absolute;left:50%;transform:translateX(-50%);bottom:0;width:320px;height:348px;z-index:2}
.mc-bsvg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 8px 10px #4a3b2c33)}
.mc-rod{position:absolute;left:2%;right:2%;top:-12px;height:10px;border-radius:6px;background:linear-gradient(#c99a68,#8f6238);box-shadow:0 2px 3px #4a3b2c55;z-index:4}
.mc-rod::before,.mc-rod::after{content:"";position:absolute;top:-3px;width:12px;height:16px;border-radius:5px;background:linear-gradient(#e3b98a,#a97948);box-shadow:0 1px 2px #4a3b2c66}
.mc-rod::before{left:-4px}
.mc-rod::after{right:-4px}
.mc-curtain-clip{position:absolute;inset:0;z-index:3;overflow:hidden;pointer-events:none}
.mc-curtain{position:absolute;left:-2%;right:-2%;top:0;height:103%;border-radius:10px 10px 14px 14px;transform:translateY(-106%);transition:transform 260ms cubic-bezier(.35,.1,.25,1);pointer-events:none;background:repeating-linear-gradient(90deg,#E7D7C2 0 13px,#DCCAB2 13px 19px,#E7D7C2 19px 33px,#CBB79C 33px 39px);box-shadow:inset 0 -14px 16px #a8906f66,inset 0 8px 8px #fff8e955,0 8px 12px #4a3b2c44}
.mc[data-curtain="closed"] .mc-curtain{transform:translateY(0)}
.mc[data-reduce="1"] .mc-curtain{transition:none}
.mc-mb{animation:mc-drop 240ms cubic-bezier(.25,1.25,.45,1) both}
.mc[data-reduce="1"] .mc-mb{animation:mc-fadein 140ms ease both}
.mc-popbox{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.mc-pop{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none;animation:mc-pop .8s cubic-bezier(.2,1.2,.4,1) both}
.mc-pop-main{font-size:clamp(26px,5vh,40px);font-weight:900;line-height:1.05;color:#2f8a5b;text-shadow:-2px 0 0 #fff,2px 0 0 #fff,0 -2px 0 #fff,0 2px 0 #fff,0 5px 10px #4a3b2c55;white-space:nowrap}
.mc-pop-sub{padding:2px 10px 3px;border-radius:999px;background:linear-gradient(#ffe37a,#ffc23c);color:#5a3a05;font-weight:900;font-size:clamp(12px,2vh,16px);box-shadow:0 2px 0 #b9881e88;white-space:nowrap}
.mc-pop-bad .mc-pop-main{color:#c8483f}
.mc-pop-bad .mc-pop-sub{background:linear-gradient(#ffe0d4,#ffb6a1);color:#7a2a1c;box-shadow:0 2px 0 #b9604a88}
.mc-options{position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(6px,1.6vw,10px);padding:clamp(6px,1.4vh,10px) clamp(10px,3vw,14px) calc(clamp(8px,1.6vh,14px) + env(safe-area-inset-bottom,0px))}
.mc-opt{position:relative;height:clamp(76px,10.2vh,84px);padding:0;border-radius:16px;border:3px solid #b98e63;background:linear-gradient(180deg,#fffaf1,#f6e7d0);box-shadow:0 4px 0 #b98e63,0 7px 12px #5a432733;color:#4A3B2C;font:inherit;font-size:clamp(30px,4.6vh,32px);font-weight:900;font-variant-numeric:tabular-nums;cursor:pointer;transition:transform .08s,box-shadow .08s,background .12s,border-color .12s,opacity .15s}
.mc-opt:active:not(.mc-locked){transform:translateY(3px);box-shadow:0 1px 0 #b98e63}
.mc-key{position:absolute;left:7px;top:6px;width:20px;height:20px;border-radius:6px;background:#e9d6bd;color:#7a5c3c;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1}
.mc-num{pointer-events:none}
.mc-opt.mc-locked{opacity:.5;filter:saturate(.55);cursor:default;pointer-events:none}
.mc-opt.mc-wrong{border-color:#d35b4e;background:linear-gradient(180deg,#ffdcd5,#ffb4a6);box-shadow:0 4px 0 #b9493d,0 7px 12px #5a432733;opacity:1;filter:none}
.mc-opt.mc-correct{border-color:#3f9b6b;background:linear-gradient(180deg,#d9f5e1,#9fdfb4);box-shadow:0 4px 0 #2f7a52,0 7px 12px #5a432733;opacity:1;filter:none}
.mc-opt.mc-correct .mc-key{background:#bdeccb;color:#256243}
.mc-opt.mc-wrong .mc-key{background:#ffc7bc;color:#8a3326}
.mc-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;background:radial-gradient(90% 70% at 50% 40%,#4a3b2c66,#2a1d1055);animation:mc-fadein .22s ease both}
.mc-res{width:min(100%,360px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,4vw,22px) clamp(14px,2.2vh,18px);border-radius:18px;border:3px solid #c89b6d;background:linear-gradient(180deg,#fffaf0,#fbeed8);box-shadow:0 6px 0 #a97948,0 16px 30px #2a1d1066;text-align:center}
.mc-rtitle{font-size:clamp(13px,2.1vh,17px);font-weight:800;color:#8a6a4c}
.mc-rscore{margin-top:4px;font-size:clamp(34px,6.2vh,48px);font-weight:900;color:#4A3B2C;line-height:1.05;font-variant-numeric:tabular-nums}
.mc-rbadge{display:inline-block;margin-top:6px;padding:3px 12px 4px;border-radius:999px;background:linear-gradient(#ffe37a,#ffc23c);color:#5a3a05;font-weight:900;font-size:clamp(12px,1.9vh,15px);box-shadow:0 2px 0 #b9881e88}
.mc-rbadge.mc-none{background:#eadbc6;color:#8a6a4c;box-shadow:none}
.mc-rsum{margin-top:8px;font-size:clamp(13px,2.1vh,16px);font-weight:800;color:#4A3B2C}
.mc-rnote{margin-top:3px;font-size:clamp(10px,1.5vh,12px);font-weight:700;color:#9a7a58}
.mc-rdet{margin-top:8px;padding-top:7px;border-top:2px dashed #dfc8a9;font-size:clamp(11px,1.7vh,13px);font-weight:700;color:#8a6a4c}
@keyframes mc-drop{0%{transform:translateY(-170px) scale(.88);opacity:0}55%{opacity:1}82%{transform:translateY(4px) scale(1.02)}100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes mc-fadein{0%{opacity:0}100%{opacity:1}}
@keyframes mc-pop{0%{transform:translate(-50%,-30%) scale(.5);opacity:0}16%{transform:translate(-50%,-50%) scale(1.12);opacity:1}55%{transform:translate(-50%,-54%) scale(1);opacity:1}100%{transform:translate(-50%,-86%) scale(.96);opacity:0}}
@media (prefers-reduced-motion:reduce){.mc-pop{animation:mc-fadein .2s ease both}}`;

function buildRoom(){
  var g=sv('svg',{viewBox:'0 0 460 700',preserveAspectRatio:'xMidYMin slice','aria-hidden':'true',focusable:'false'});
  sc(g,'polygon',{points:'-20,-10 120,-10 330,430 150,430',fill:'#FFE9A8',opacity:'0.42'});
  sc(g,'polygon',{points:'150,-10 215,-10 430,360 355,360',fill:'#FFE9A8',opacity:'0.3'});
  sc(g,'polygon',{points:'250,-10 290,-10 470,300 440,300',fill:'#FFE9A8',opacity:'0.22'});
  var stars=[[70,120,1.1],[390,92,0.9],[352,252,0.7],[42,302,0.8],[418,468,0.65],[122,62,0.6],[300,44,0.5]];
  for(var i=0;i<stars.length;i++){
    sc(g,'path',{d:STAR,transform:'translate('+stars[i][0]+' '+stars[i][1]+') scale('+stars[i][2]+')',fill:'#FFF7D2',stroke:'#FFD97A','stroke-width':'1.5'});
  }
  var wrap=mk('div','mc-room'); wrap.appendChild(g); return wrap;
}
function buildPropL(){
  var g=sv('svg',{viewBox:'0 0 60 78','aria-hidden':'true',focusable:'false'});
  sc(g,'path',{d:'M24 12 L36 12 L36 21 Q36 25 42 29 Q52 35 52 47 L52 67 Q52 75 44 75 L16 75 Q8 75 8 67 L8 47 Q8 35 18 29 Q24 25 24 21 Z',fill:'#DDF3F5',opacity:'0.85',stroke:'#7FB8C4','stroke-width':3.5,'stroke-linejoin':'round'});
  sc(g,'rect',{x:20,y:3,width:20,height:9,rx:3,fill:'#E8B77F',stroke:'#b08a58','stroke-width':3});
  sc(g,'path',{d:'M30 40 Q31.5 46 37 47.5 Q31.5 49 30 55 Q28.5 49 23 47.5 Q28.5 46 30 40 Z',fill:'#FFD24A'});
  sc(g,'line',{x1:14,y1:45,x2:14,y2:61,stroke:'#FFFFFF',opacity:'0.8','stroke-width':3,'stroke-linecap':'round'});
  return g;
}
function buildPropR(){
  var g=sv('svg',{viewBox:'0 0 60 78','aria-hidden':'true',focusable:'false'});
  sc(g,'circle',{cx:30,cy:48,r:21,fill:'#CFF0F4',opacity:'0.85',stroke:'#7FB8C4','stroke-width':3.5});
  sc(g,'circle',{cx:30,cy:48,r:11,fill:'#B38CFF',opacity:'0.5'});
  sc(g,'ellipse',{cx:21,cy:38,rx:6,ry:4,fill:'#FFFFFF',opacity:'0.85',transform:'rotate(-30 21 38)'});
  sc(g,'rect',{x:10,y:68,width:40,height:9,rx:4,fill:'#C89B6D',stroke:'#9A6F4A','stroke-width':3});
  return g;
}

function noopC(){
  var idle=function(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,problems:0,problemNo:0,correct:0,misses:0,variantCount:0,token:false,muted:false,durationMs:DEFMS,timeLeftMs:0,optionCount:0,options:[],answer:null,variant:false,exposureMs:0,locked:true};};
  return {stop:idle,destroy:idle,getState:idle};
}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[marble-count] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000,boostHi=Math.max(1,Math.round(4*scale)),boostMid=Math.max(1,Math.round(2*scale));
  var variantAllowed=dur>15000;
  var phase='prep',problemNo=0,cur=null,lockedNow=true;
  var combo=0,maxCombo=0,baseScore=0,finalScore=0,problems=0,correct=0,misses=0,variantCount=0,token=false;
  var muted=false,finished=false,stopped=false,destroyed=false,userActed=false;
  var timers=new Set(),rafId=0,actx=null,overEl=null;
  var startedAt=nowT();
  var reduceMotion=false; try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','mc');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','prep');
  rootEl.setAttribute('data-curtain','open');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');
  var card=mk('div','mc-card');
  card.appendChild(buildRoom());

  var hud=mk('div','mc-hud');
  function chip(lab){var c=mk('div','mc-chip');c.appendChild(mk('span','mc-lab',lab));var v=mk('b','mc-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chTok=chip('보너스');
  chTok.el.classList.add('mc-tok'); chTok.val.textContent='–';
  hud.appendChild(chScore.el); hud.appendChild(chCombo.el); hud.appendChild(chTok.el);
  var muteBtn=mk('button','mc-mute','🔊'); muteBtn.type='button'; muteBtn.setAttribute('aria-label','소리 끄기'); muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','mc-bar'); var barFill=mk('div','mc-bar-fill'); barWrap.appendChild(barFill);
  var qw=mk('div','mc-qw'); var qEl=mk('h2','mc-q','구슬이 몇 개일까?'); var subEl=mk('div','mc-sub',''); qw.appendChild(qEl); qw.appendChild(subEl);

  var stage=mk('div','mc-stage');
  var shelf=mk('div','mc-shelf');
  var propL=mk('div','mc-prop mc-prop-l'); propL.appendChild(buildPropL());
  var propR=mk('div','mc-prop mc-prop-r'); propR.appendChild(buildPropR());
  var bottle=mk('div','mc-bottle');
  var bsvg=sv('svg',{viewBox:'0 0 320 348',class:'mc-bsvg','aria-hidden':'true',focusable:'false'});
  sc(bsvg,'path',{d:BODY,fill:'#DDF3F5',opacity:'0.62'});
  var marbleG=sc(bsvg,'g',{});
  sc(bsvg,'path',{d:BODY,fill:'none',stroke:'#7FB8C4','stroke-width':6,'stroke-linejoin':'round'});
  sc(bsvg,'path',{d:'M66 208 Q62 152 110 112',fill:'none',stroke:'#FFFFFF','stroke-width':8,'stroke-linecap':'round',opacity:'0.8'});
  sc(bsvg,'path',{d:'M252 190 Q255 158 238 132',fill:'none',stroke:'#FFFFFF','stroke-width':6,'stroke-linecap':'round',opacity:'0.55'});
  sc(bsvg,'rect',{x:122,y:2,width:76,height:18,rx:8,fill:'#EAF8F9',stroke:'#7FB8C4','stroke-width':5});
  sc(bsvg,'path',{d:STAR,transform:'translate(238 108) scale(0.7)',fill:'#FFF7D2',stroke:'#FFD97A','stroke-width':'1.5'});
  var rodEl=mk('div','mc-rod');
  var curtainEl=mk('div','mc-curtain');
  var curtainClip=mk('div','mc-curtain-clip'); curtainClip.appendChild(curtainEl);
  bottle.appendChild(bsvg); bottle.appendChild(curtainClip); bottle.appendChild(rodEl);
  var popEl=mk('div','mc-popbox');
  stage.appendChild(shelf); stage.appendChild(propL); stage.appendChild(propR); stage.appendChild(bottle); stage.appendChild(popEl);

  var optsWrap=mk('div','mc-options');
  var optBtns=[],optNums=[],optHandlers=[];
  for(var oi=0;oi<3;oi++){
    (function(idx){
      var b=mk('button','mc-opt mc-locked'); b.type='button'; b.setAttribute('data-idx',String(idx)); b.setAttribute('aria-disabled','true');
      b.appendChild(mk('span','mc-key',String(idx+1)));
      var num=mk('span','mc-num','?'); b.appendChild(num);
      var h=function(ev){ev.stopPropagation();userActed=true;iA();choose(idx);};
      b.addEventListener('click',h,false);
      optBtns.push(b); optNums.push(num); optHandlers.push(h);
      optsWrap.appendChild(b);
    })(oi);
  }
  card.appendChild(hud); card.appendChild(barWrap); card.appendChild(qw); card.appendChild(stage); card.appendChild(optsWrap);
  rootEl.appendChild(card);

  /* ── 레이아웃 ── */
  function layout(){
    if(destroyed)return;
    var sw=stage.clientWidth,sh=stage.clientHeight;
    if(!sw||!sh)return;
    var shh=shelf.offsetHeight||28;
    var avail=Math.max(120,sh-shh+4);
    var cap=sw>=470?360:(sw<400?300:320);
    var bw=Math.min(cap,sw*0.92,avail*0.97*320/348);
    if(bw<140)bw=140;
    var bh=bw*348/320;
    bottle.style.width=bw.toFixed(1)+'px';
    bottle.style.height=bh.toFixed(1)+'px';
    bottle.style.bottom=(shh-6)+'px';
  }

  /* ── 사운드 ── */
  function iA(){
    if(!userActed)return;
    try{
      if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}
      if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
    }catch(e){actx=null;}
  }
  function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
  function tone(o){
    if(muted||!actx)return;
    try{
      var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();
      osc.type=o.type||'sine';
      osc.frequency.setValueAtTime(o.from,t0);
      if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);
      gn.gain.setValueAtTime(0.0001,t0);
      gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);
      osc.connect(gn);gn.connect(c.destination);
      osc.start(t0);osc.stop(t0+o.dur+0.03);
    }catch(e){}
  }
  function sPour(n){iA();for(var i=0;i<n;i++)tone({from:1400,dur:0.03,type:'sine',vol:0.055,delay:i*0.04});}
  function sCurtain(){iA();tone({from:300,to:200,dur:0.2,type:'triangle',vol:0.09});}
  function sCorrect(){iA();tone({from:523.25,dur:0.12,type:'sine',vol:0.12});tone({from:659.25,dur:0.22,type:'sine',vol:0.12,delay:0.1});}
  function sWrong(){iA();tone({from:180,dur:0.15,type:'triangle',vol:0.13});}
  function sFinish(){iA();tone({from:659.25,dur:0.16,type:'sine',vol:0.11});tone({from:880,dur:0.4,type:'sine',vol:0.11,delay:0.14});}

  /* ── HUD·연출 ── */
  function updateHud(){
    chScore.val.textContent=String(baseScore);
    chCombo.val.textContent=String(combo);
    chTok.el.classList.toggle('mc-on',token);
    chTok.val.textContent=token?'🪙':'–';
    chTok.el.setAttribute('aria-label','보너스 토큰: '+(token?'있음':'없음'));
  }
  function setCurtain(closed){rootEl.setAttribute('data-curtain',closed?'closed':'open');}
  function setOptsLocked(locked){
    lockedNow=locked;
    for(var i=0;i<3;i++){
      if(locked)optBtns[i].classList.add('mc-locked');else optBtns[i].classList.remove('mc-locked');
      optBtns[i].setAttribute('aria-disabled',locked?'true':'false');
    }
  }
  function resetOptMarks(){for(var i=0;i<3;i++)optBtns[i].classList.remove('mc-correct','mc-wrong');}
  function showPop(mainText,subText,good){
    clear(popEl);
    var box=mk('div','mc-pop'+(good?'':' mc-pop-bad'));
    box.appendChild(mk('div','mc-pop-main',mainText));
    if(subText)box.appendChild(mk('div','mc-pop-sub',subText));
    popEl.appendChild(box);
    later(function(){if(box.parentNode)box.parentNode.removeChild(box);},840);
  }

  /* ── 문제 생성 ── */
  function makeOptions(correctV,lo,hi){
    var pool=[],off=[-2,-1,1,2],i,v;
    for(i=0;i<off.length;i++){v=correctV+off[i];if(v>=lo&&v<=hi&&v!==correctV)pool.push(v);}
    shuffle(pool);
    var list=[correctV];
    for(i=0;i<pool.length&&list.length<3;i++)if(list.indexOf(pool[i])<0)list.push(pool[i]);
    var guard=0;
    while(list.length<3&&guard<20){v=randInt(lo,hi);if(list.indexOf(v)<0)list.push(v);guard++;}
    for(v=lo;v<=hi&&list.length<3;v++)if(list.indexOf(v)<0)list.push(v);
    shuffle(list);
    return list;
  }
  function makeProblem(){
    // v3.7.0: 최소 구슬 4개 — 어떤 난이도·변형에서도 3개 이하가 나오지 않아요
    var p=problemNo,exp=1100,mn=4,mx=9;
    if(dur>=60000){
      if(p>=9){exp=750;mn=4;mx=12;}
      else if(p>=5){exp=900;mn=4;mx=10;}
    }else if(dur>=30000){
      if(p>=5){exp=900;mn=4;mx=10;}
    }
    var variant=variantAllowed&&p>=4&&Math.random()<0.25;
    var rightV,total,lo=0,hi=10;
    if(variant){
      hi=8;
      var rmax=(dur>=60000&&p>=9)?6:5;
      rightV=randInt(2,rmax);
      total=randInt(Math.max(4,rightV+1),8);
    }else{
      total=randInt(mn,mx);
      rightV=total;
      hi=Math.max(10,mx);
    }
    if(total<4)total=4; // v3.7.0: 안전 가드 — 최소 4개 보장
    var list=makeOptions(rightV,lo,hi);
    return {variant:variant,total:total,correct:rightV,options:list,correctIdx:list.indexOf(rightV),exposureMs:exp};
  }
  function marblePoints(n,R){
    var x0=52+R,x1=268-R,y0=146,y1=338-R-4;
    var pts=[],i,t,j,x=0,y=0;
    for(i=0;i<n;i++){
      var d=2*R+3,pl=null;
      for(t=0;t<420;t++){
        if(t===140)d=2*R-1;
        if(t===290)d=2*R-8;
        x=x0+Math.random()*(x1-x0);y=y0+Math.random()*(y1-y0);
        var ok=true;
        for(j=0;j<pts.length;j++){var dx=pts[j].x-x,dy=pts[j].y-y;if(dx*dx+dy*dy<d*d){ok=false;break;}}
        if(ok){pl={x:x,y:y};break;}
        if(t===419)pl={x:x,y:y};
      }
      pts.push(pl);
    }
    return pts;
  }
  function renderMarbles(){
    clear(marbleG);
    if(!cur)return;
    var n=cur.total,R=n>9?19:21;
    var pts=marblePoints(n,R),cols=[],reds=[],i;
    if(cur.variant){
      for(i=0;i<n;i++){if(i<cur.correct){cols.push(REDC);reds.push(true);}else{cols.push(BLUEC);reds.push(false);}}
      for(i=n-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),tc=cols[i],tr=reds[i];cols[i]=cols[j];cols[j]=tc;reds[i]=reds[j];reds[j]=tr;}
    }else{
      for(i=0;i<n;i++){cols.push(COLORS[Math.floor(Math.random()*COLORS.length)]);reds.push(false);}
    }
    for(i=0;i<n;i++){
      var pt=pts[i];
      var g=sv('g',{transform:'translate('+pt.x.toFixed(1)+' '+pt.y.toFixed(1)+')'});
      var mb=sv('g',{class:'mc-mb'});
      mb.style.animationDelay=(i*STAGGER)+'ms';
      sc(mb,'circle',{r:R,fill:cols[i],stroke:'#00000033','stroke-width':2.5});
      sc(mb,'ellipse',{cx:(-R*0.34).toFixed(1),cy:(-R*0.4).toFixed(1),rx:(R*0.32).toFixed(1),ry:(R*0.2).toFixed(1),fill:'#FFFFFF',opacity:'0.9',transform:'rotate(-28 '+(-R*0.34).toFixed(1)+' '+(-R*0.4).toFixed(1)+')'});
      sc(mb,'circle',{cx:(R*0.36).toFixed(1),cy:(R*0.42).toFixed(1),r:(R*0.15).toFixed(1),fill:'#FFFFFF',opacity:'0.32'});
      if(reds[i]){
        sc(mb,'circle',{cx:'0',cy:(-R*0.22).toFixed(1),r:(R*0.19).toFixed(1),fill:'#FFFFFF',opacity:'0.95'});
        sc(mb,'circle',{cx:(-R*0.42).toFixed(1),cy:(R*0.32).toFixed(1),r:(R*0.19).toFixed(1),fill:'#FFFFFF',opacity:'0.95'});
        sc(mb,'circle',{cx:(R*0.42).toFixed(1),cy:(R*0.3).toFixed(1),r:(R*0.19).toFixed(1),fill:'#FFFFFF',opacity:'0.95'});
      }
      g.appendChild(mb);marbleG.appendChild(g);
    }
  }

  /* ── 판 진행 ── */
  function startRound(){
    if(!runningNow())return;
    problemNo++;
    cur=makeProblem();
    clear(marbleG); clear(popEl);
    setCurtain(false);
    resetOptMarks(); setOptsLocked(true);
    qEl.textContent=cur.variant?'빨간 구슬은 몇 개?':'구슬이 몇 개일까?';
    subEl.textContent=cur.variant?'흰 점 무늬 빨간 구슬만 세어 봐요':'노출 '+expLabel(cur.exposureMs)+' 동안 세어 봐요';
    for(var i=0;i<3;i++){
      optNums[i].textContent=String(cur.options[i]);
      optBtns[i].setAttribute('aria-label','보기 '+(i+1)+': '+cur.options[i]+'개');
    }
    phase='prep'; rootEl.setAttribute('data-phase','prep');
    var p=problemNo;
    later(function(){if(runningNow()&&phase==='prep'&&problemNo===p)beginShow();},PREP_MS);
  }
  function beginShow(){
    phase='show'; rootEl.setAttribute('data-phase','show');
    renderMarbles();
    sPour(cur.total);
    var p=problemNo;
    later(function(){if(runningNow()&&phase==='show'&&problemNo===p)beginCurtain();},cur.exposureMs);
  }
  function beginCurtain(){
    phase='curtain'; rootEl.setAttribute('data-phase','curtain');
    setCurtain(true);
    sCurtain();
    var p=problemNo;
    later(function(){if(runningNow()&&phase==='curtain'&&problemNo===p)beginAnswer();},CURTAIN_MS);
  }
  function beginAnswer(){
    phase='answer'; rootEl.setAttribute('data-phase','answer');
    setOptsLocked(false);
  }
  function choose(idx){
    if(!runningNow()||phase!=='answer'||!cur)return;
    if(idx<0||idx>2)return;
    phase='verdict'; rootEl.setAttribute('data-phase','verdict');
    setOptsLocked(true);
    var right=idx===cur.correctIdx;
    optBtns[idx].classList.add(right?'mc-correct':'mc-wrong');
    if(!right)optBtns[cur.correctIdx].classList.add('mc-correct');
    problems++;
    if(cur.variant)variantCount++;
    if(right){
      combo++; if(combo>maxCombo)maxCombo=combo;
      var bonus=token?50:0;
      var gain=100+Math.min(combo-1,10)*20+bonus;
      baseScore+=gain;
      token=true;
      correct++;
      sCorrect();
      var sub=combo>1?combo+'콤보!':'정답!';
      if(bonus)sub+=' · 보너스 +50';
      showPop('+'+gain,sub,true);
    }else{
      combo=0; misses++;
      sWrong();
      showPop('정답은 '+cur.correct+'개','아쉬워요!',false);
    }
    updateHud();
    var p=problemNo,hold=right?CORRECT_MS:WRONG_MS;
    later(function(){if(runningNow()&&phase==='verdict'&&problemNo===p)beginTrans();},hold);
  }
  function beginTrans(){
    phase='trans'; rootEl.setAttribute('data-phase','trans');
    setCurtain(false);
    var p=problemNo;
    later(function(){if(runningNow()&&phase==='trans'&&problemNo===p)startRound();},TRANS_MS);
  }

  /* ── 입력 ── */
  function onRootDown(){userActed=true;iA();}
  function onMute(ev){
    if(ev){ev.preventDefault();ev.stopPropagation();}
    if(destroyed)return;
    userActed=true; muted=!muted;
    muteBtn.textContent=muted?'🔇':'🔊';
    muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
    muteBtn.setAttribute('aria-pressed',String(muted));
    if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.07});}
    if(muteBtn.blur)muteBtn.blur();
  }
  function onKey(e){
    if(!runningNow())return;
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(isType(e.target)||isType(document.activeElement))return;
    var idx=-1,k=e.key;
    if(k==='1'||e.code==='Digit1'||e.code==='Numpad1')idx=0;
    else if(k==='2'||e.code==='Digit2'||e.code==='Numpad2')idx=1;
    else if(k==='3'||e.code==='Digit3'||e.code==='Numpad3')idx=2;
    if(idx<0)return;
    e.preventDefault();
    userActed=true; iA();
    choose(idx);
  }
  function detach(){
    document.removeEventListener('keydown',onKey,false);
    root.removeEventListener('resize',layout,false);
    rootEl.removeEventListener('pointerdown',onRootDown,false);
    muteBtn.removeEventListener('click',onMute,false);
    for(var i=0;i<3;i++)optBtns[i].removeEventListener('click',optHandlers[i],false);
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(rate){return rate>=0.06?'gold':rate>=0.03?'silver':'none';}
  function statO(){
    var rate=boosterRateFor(correct);
    return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),problems:problems,correct:correct,misses:misses,variantCount:variantCount,maxCombo:maxCombo,durationMs:dur};
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','mc-over');
    var res=mk('div','mc-res'); res.setAttribute('role','status');
    res.appendChild(mk('div','mc-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','mc-rscore',finalScore+'점'));
    res.appendChild(mk('div','mc-rbadge'+(rate>0?'':' mc-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','mc-rsum',finalScore+'점 · '+correct+'문제 정답 · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','mc-rnote','부스터 기준('+secLabel(dur)+'): 맞힌 문제 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','mc-rdet','문제 '+problems+' · 실수 '+misses+' · 색 구슬 변형 '+variantCount+'판'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res); rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers(); detach();
    phase='finished'; rootEl.setAttribute('data-phase','finished');
    setCurtain(false); setOptsLocked(true); resetOptMarks();
    var rate=boosterRateFor(correct);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    sFinish();
    showResult(rate);
    var st=statO();
    if(finCb){
      try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[marble-count] onFinish error:',err);}
    }
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers(); detach(); cA();
    phase='stopped'; rootEl.setAttribute('data-phase','stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true; stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers(); detach(); cA();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
  }
  function getState(){
    var live=runningNow();
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      problems:problems,problemNo:problemNo,correct:correct,misses:misses,variantCount:variantCount,
      token:token,muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,
      variant:cur?!!cur.variant:false,answer:cur?cur.correct:null,marbleCount:cur?cur.total:null,options:cur?cur.options.slice():[],
      exposureMs:cur?cur.exposureMs:0,locked:lockedNow,boosterRate:boosterRateFor(correct),optionCount:3};
  }

  /* ── 시작 ── */
  rootEl.addEventListener('pointerdown',onRootDown,false);
  muteBtn.addEventListener('click',onMute,false);
  document.addEventListener('keydown',onKey,false);
  root.addEventListener('resize',layout,false);
  container.appendChild(rootEl);
  layout();
  updateHud();
  startRound();
  rafId=raf(function tick(){rafId=0;if(!runningNow())return;var left=Math.max(0,dur-(nowT()-startedAt));barFill.style.width=(left/dur*100).toFixed(2)+'%';rafId=raf(tick);});
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var MarbleCountGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.MarbleCountGame=MarbleCountGame;
if(typeof module!=='undefined'&&module.exports)module.exports=MarbleCountGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
