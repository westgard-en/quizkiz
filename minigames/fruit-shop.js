'use strict';
/*!
 * 과일가게 주문! (fruit-shop) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.FruitShopGame = { id:'fruit-shop', name:'과일가게 주문!', emoji:'🧺', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 1회
 *   (score, { orders, combo, maxCombo, hits, misses, durationMs, score }) · stop()/destroy() 는 onFinish 없음
 * · 6×6 4과일 각 9칸 · 주문(1종 1~3개 / 2종 각 1~3·합 2~4) 정확히 채우면 서빙 → 선택 칸만 리필 → 새 주문
 * · 오답·이미 채운 과일 탭: misses+1, combo=0 · 점수 = 100 + 과일수×20 + min(combo-1,10)×25 + (2종 보너스 30)
 */
(function(root){
'use strict';
var GAME_ID='fruit-shop',GAME_NAME='과일가게 주문!',GAME_EMOJI='🧺',STYLE_ATTR='data-qk-style',STYLE_VALUE='fruit-shop';
var SVG_NS='http://www.w3.org/2000/svg',DEFAULT_MS=10000,LOW_MS=3000,N=6,CELL_COUNT=36;
var BASE_POINTS=100,PER_FRUIT=20,COMBO_STEP=25,COMBO_CAP=10,MULTI_BONUS=30;
var FRUITS=[{id:'avocado',name:'아보카도'},{id:'cherry',name:'체리'},{id:'lemon',name:'레몬'},{id:'blueberry',name:'블루베리'}];
var FRUIT_BY_ID={};
for(var fi=0;fi<FRUITS.length;fi++)FRUIT_BY_ID[FRUITS[fi].id]=FRUITS[fi];
function fruitName(id){return FRUIT_BY_ID[id]?FRUIT_BY_ID[id].name:String(id);}
var PARTICLE_COLORS=['#ffd36b','#ffb07a','#9fe6bd','#ffe98a','#ffc7d1','#c9d8ff'];
function randInt(n){return Math.floor(Math.random()*n);}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=randInt(i+1),t=a[i];a[i]=a[j];a[j]=t;}return a;}

/* ---------- 오일파스텔 과일 일러스트 (인라인 SVG, 외부 이미지 0) ---------- */
var ATTR={f:'fill',s:'stroke',w:'stroke-width',o:'opacity',t:'transform'};
function sv(tag,a){
var n=document.createElementNS(SVG_NS,tag);
if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k))n.setAttribute(ATTR[k]||k,a[k]);
return n;
}
function S(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function fruitSvg(kind){
var g=sv('svg',{viewBox:'0 0 48 48','aria-hidden':'true',focusable:'false'});
g.setAttribute('class','fs-svg fs-svg-'+kind);
if(kind==='avocado'){
S(g,'path',{d:'M24 9C25.4 5.6 29.4 4.2 33.4 5.2C30.6 8.2 27.4 9.4 24 9.6Z',f:'#95c270',s:'#527a3d',w:1.4});
S(g,'path',{d:'M24 8C29 8 32 13 32 18C35 21 37 26 37 31C37 38 31 43 24 43C17 43 11 38 11 31C11 26 13 21 16 18C16 13 19 8 24 8Z',f:'#9cc673',s:'#527a3d',w:2.2});
S(g,'path',{d:'M24 15C28 15 30 19 30 22C32.5 24.5 33.5 28.5 33.5 32C33.5 37 29 40.5 24 40.5C19 40.5 14.5 37 14.5 32C14.5 28.5 15.5 24.5 18 22C18 19 20 15 24 15Z',f:'#e5f0b7'});
S(g,'ellipse',{cx:19.5,cy:23.5,rx:2,ry:4.2,f:'#fff',o:.5});
S(g,'circle',{cx:24,cy:32.5,r:5.6,f:'#a96c3e',s:'#7c4c27',w:1.5});
S(g,'ellipse',{cx:22.2,cy:30.4,rx:1.9,ry:1.2,f:'#ffd9b0',o:.65});
}else if(kind==='cherry'){
S(g,'path',{d:'M17 27C18 19 22 13 26 9M30.5 29C30.5 21 28.5 13 26 9',f:'none',s:'#7a5638',w:2});
S(g,'path',{d:'M26 9C29 5.4 34 4.8 37 6.6C34 9.6 29.6 10.6 26 10.2Z',f:'#99c476',s:'#5c8646',w:1.4});
S(g,'circle',{cx:16.5,cy:30,r:8.6,f:'#e76a7c',s:'#98364b',w:2});
S(g,'circle',{cx:31,cy:32.5,r:8.6,f:'#f07f90',s:'#98364b',w:2});
S(g,'ellipse',{cx:13.2,cy:26.8,rx:2.5,ry:1.6,f:'#ffe2e2',o:.78,t:'rotate(-32 13.2 26.8)'});
S(g,'ellipse',{cx:27.9,cy:29.3,rx:2.5,ry:1.6,f:'#ffe2e2',o:.78,t:'rotate(-32 27.9 29.3)'});
}else if(kind==='lemon'){
S(g,'path',{d:'M33 13C36 9 41 8.6 44 10.4C40.6 13.4 36.4 14.4 33 14Z',f:'#99c476',s:'#5c8646',w:1.4});
S(g,'circle',{cx:8,cy:32,r:2.2,f:'#f8d657',s:'#b0892c',w:2});
S(g,'circle',{cx:39.2,cy:22.6,r:2.2,f:'#f8d657',s:'#b0892c',w:2});
S(g,'ellipse',{cx:23.5,cy:27.5,rx:16,ry:11.4,f:'#f8d657',s:'#b0892c',w:2.2,t:'rotate(-18 23.5 27.5)'});
S(g,'ellipse',{cx:16,cy:22,rx:5,ry:2.2,f:'#fff6c9',o:.85,t:'rotate(-18 16 22)'});
S(g,'ellipse',{cx:27,cy:34,rx:4,ry:1.7,f:'#d9a92e',o:.4,t:'rotate(-18 27 34)'});
S(g,'circle',{cx:30,cy:21.4,r:.9,f:'#cf9f27',o:.5});
}else{
S(g,'path',{d:'M24.5 13L24.5 17',f:'none',s:'#6d563c',w:2});
S(g,'path',{d:'M24.5 12.6C27 9.2 31.5 8.4 34 10C31 12.8 27.4 14 24.5 14Z',f:'#95c270',s:'#5c8646',w:1.4});
S(g,'circle',{cx:32,cy:25.5,r:8.4,f:'#8394da',s:'#46508f',w:2});
S(g,'circle',{cx:16.5,cy:27.5,r:8.2,f:'#7285ce',s:'#46508f',w:2});
S(g,'circle',{cx:24.5,cy:32.5,r:9.4,f:'#6275c1',s:'#3d4787',w:2});
S(g,'ellipse',{cx:29.4,cy:22.6,rx:2.4,ry:1.5,f:'#dfe7ff',o:.65,t:'rotate(-30 29.4 22.6)'});
S(g,'ellipse',{cx:13.6,cy:24.4,rx:2.2,ry:1.4,f:'#dfe7ff',o:.6,t:'rotate(-30 13.6 24.4)'});
S(g,'ellipse',{cx:21.2,cy:28.6,rx:2.8,ry:1.7,f:'#dfe7ff',o:.68,t:'rotate(-30 21.2 28.6)'});
S(g,'path',{d:'M24.5 25.4l.9 1.9 2.1.2-1.6 1.4.5 2.1-1.9-1.2-1.9 1.2.5-2.1-1.6-1.4 2.1-.2Z',f:'#3b4585',o:.85});
}
return g;
}

/* ---------- CSS ---------- */
var CSS_TEXT = `
.fs,.fs *,.fs *::before,.fs *::after{box-sizing:border-box}
.fs{--ink:#5f3f27;--soft:#9c7654;--cg:clamp(4px,1.15vw,7px);position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:hidden;padding:clamp(6px,1.6vh,16px);color:var(--ink);line-height:1.2;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;background:radial-gradient(70% 46% at 8% 0%,#ffe9c4,#ffe9c400 62%),radial-gradient(70% 46% at 96% 4%,#ffd9b8,#ffd9b800 58%),linear-gradient(#fbeed6,#f3d9ae)}
.fs-card{position:relative;margin:auto;display:flex;flex-direction:column;gap:clamp(6px,1.3vh,11px);width:min(100%,480px);padding:clamp(8px,1.5vh,14px) clamp(8px,2.4vw,14px);border-radius:30px;border:2px solid #dcb079;background:linear-gradient(#fffaf0,#fbe8ca);box-shadow:0 5px 0 #c58f5680,inset 0 2px 0 #fff}
.fs-hud{display:flex;align-items:center;gap:clamp(5px,1.5vw,9px);padding:6px 7px;border-radius:20px;background:#fff3dd;border:1.5px solid #e8c695}
.fs-stat{display:flex;flex-direction:column;align-items:center;min-width:54px;padding:2px 7px 3px;border-radius:14px;background:#fffdf8;box-shadow:0 2px 0 #e2bd8f99;font-weight:900;font-variant-numeric:tabular-nums}
.fs-label{font-size:max(9px,1.3vh);font-weight:800;color:var(--soft)}
.fs-score-val{font-size:max(18px,2.8vh);color:#d9552f}
.fs-combo-val{font-size:max(16px,2.4vh);color:#8b6444}
.fs-combo.is-hot{background:linear-gradient(#ffe9a8,#ffc56b)}
.fs-combo.is-hot .fs-combo-val{color:#a8420d}
.fs-time{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}
.fs-time-top{display:flex;align-items:baseline;justify-content:space-between}
.fs-time-val{font-size:max(15px,2.2vh);font-weight:900;font-variant-numeric:tabular-nums}
.fs-bar{height:max(8px,1.4vh);margin-top:2px;border-radius:999px;background:#f0dfc4;box-shadow:inset 0 2px 3px #8c5c2e33;overflow:hidden}
.fs-bar-fill{width:100%;height:100%;border-radius:999px;transform-origin:left;background:linear-gradient(90deg,#8fdcae,#f6d365 55%,#f7a35c)}
.fs-time.is-low .fs-time-val{color:#d63d22}
.fs-time.is-low .fs-bar-fill{background:linear-gradient(90deg,#ffb067,#f26d5b)}
.fs-mute{flex:0 0 auto;width:36px;height:36px;padding:0;border:1.5px solid #e2bb8a;border-radius:50%;background:#fffdf8;font:inherit;font-size:16px;cursor:pointer;box-shadow:0 2px 0 #e2bd8f88}
.fs-mute:focus-visible,.fs-cell:focus-visible{outline:3px solid #f59e42;outline-offset:2px}
.fs-order-wrap{position:relative}
.fs-order{position:relative;padding:clamp(6px,1.2vh,10px) clamp(8px,2vw,12px) clamp(7px,1.3vh,11px);border-radius:14px 14px 18px 18px;border:1.5px solid #e2cc9c;background:linear-gradient(#fffdf4,#fdf2d8);box-shadow:0 3px 0 #cfa77455}
.fs-tape{position:absolute;top:-7px;width:44px;height:14px;border-radius:2px;background:#f2d79c9e;border-left:1px dashed #d3b27388;border-right:1px dashed #d3b27388;pointer-events:none}
.fs-tape-l{left:13%;transform:rotate(-4deg)}
.fs-tape-r{right:13%;transform:rotate(3deg);background:#cfe3b49e;border-color:#9dbb7f88}
.fs-order-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:clamp(3px,.7vh,6px)}
.fs-order-title{font-size:max(10px,1.45vh);font-weight:900;color:#a1743f}
.fs-order-no{font-size:max(10px,1.4vh);font-weight:800;color:#b58b58}
.fs-order-items{display:flex;align-items:center;justify-content:center;flex-wrap:nowrap;gap:clamp(3px,1vw,8px)}
.fs-chip{display:inline-flex;align-items:center;min-width:0;gap:clamp(2px,.8vw,6px);padding:3px clamp(5px,1.5vw,8px) 3px clamp(3px,1vw,4px);border-radius:999px;background:#fff;border:1.5px solid #e4c28f;box-shadow:0 2px 0 #e2bd8f66}
.fs-chip-icon{flex:0 0 auto;width:clamp(22px,min(6vw,3.6vh),32px);aspect-ratio:1}
.fs-chip-text{font-size:clamp(11px,min(3.3vw,1.95vh),16px);font-weight:900;white-space:nowrap}
.fs-chip-prog{flex:0 0 auto;min-width:2.35em;padding:1px 4px 2px;border-radius:999px;text-align:center;font-size:clamp(10px,min(2.7vw,1.45vh),13px);font-weight:900;font-variant-numeric:tabular-nums;color:#8c643f;background:#f6e7cc}
.fs-chip.is-done{border-color:#7fcca3;background:#effcf4}
.fs-chip.is-done .fs-chip-prog{color:#fff;background:linear-gradient(#67c391,#3fa772)}
.fs-plus{font-size:max(13px,1.9vh);font-weight:900;color:#b38a59}
.fs-order.is-new .fs-chip{animation:fs-in .22s cubic-bezier(.2,1.2,.4,1) both}
.fs-stamp{position:absolute;right:6px;top:-9px;z-index:9;padding:2px 9px 3px;border-radius:999px;background:linear-gradient(#8fe0b4,#4cbb85);border:2px solid #fff;color:#0b4a30;font-size:max(11px,1.6vh);font-weight:900;box-shadow:0 2px 0 #2f8a60aa;animation:fs-stamp .65s ease-out both;pointer-events:none;white-space:nowrap}
.fs-board{position:relative;padding:clamp(7px,1.8vw,16px);border-radius:22px;background:repeating-linear-gradient(90deg,#00000008 0 2px,#0000 2px 13px),linear-gradient(165deg,#eec796,#d9a86e 55%,#c9905a);border:2.5px solid #b47a45;box-shadow:inset 0 2px 0 #fff5,inset 0 -5px 0 #a76b3a45,0 4px 0 #9f673699}
.fs-board::before{content:"";position:absolute;inset:5px;border-radius:17px;border:1.5px dashed #fff4d9aa;pointer-events:none}
.fs-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:var(--cg)}
.fs-cell{position:relative;aspect-ratio:1;min-width:0;padding:clamp(2px,.6vw,5px);border-radius:24%;border:2px solid #d5a66f;background:radial-gradient(80% 70% at 30% 20%,#fffdf6,#f9e6c5);box-shadow:inset 0 2px 0 #fff,0 3px 0 #9c673e55;cursor:pointer;display:flex;align-items:center;justify-content:center;font:inherit;color:inherit;touch-action:manipulation}
.fs-fruit{display:block;width:88%;height:88%;pointer-events:none}
.fs-svg{display:block;width:100%;height:100%}
.fs-svg *{stroke-linejoin:round;stroke-linecap:round}
.fs-cell.is-picked{background:radial-gradient(80% 70% at 30% 20%,#e9fff4,#c9f2dc);border-color:#5db991;box-shadow:inset 0 2px 0 #fff,0 0 0 2px #8ed8b6,0 2px 0 #3f9a73aa;cursor:default}
.fs-cell.is-picked .fs-fruit{transform:scale(.78) rotate(-5deg);opacity:.5}
.fs-check{position:absolute;right:-4px;top:-4px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:linear-gradient(#ffe38a,#ffbe4d);border:2px solid #fff;color:#7a3e00;font-size:11px;font-weight:900;box-shadow:0 2px 0 #c2842f88;pointer-events:none}
.fs-cell.is-newfruit .fs-fruit{animation:fs-pop .26s cubic-bezier(.2,1.35,.4,1) both}
.fs-cell.is-wrong{animation:fs-shake .26s ease;border-color:#f08b78;box-shadow:inset 0 0 0 2px #ffc2b6,0 0 0 3px #ff9c8a66;background:linear-gradient(#fff6f2,#ffe4dc)}
.fs-fx{position:absolute;inset:0;z-index:6;pointer-events:none}
.fs-particle{position:absolute;left:var(--x);top:var(--y);width:var(--sz);height:var(--sz);margin:calc(var(--sz) / -2) 0 0 calc(var(--sz) / -2);border-radius:50%;background:var(--pc);animation:fs-burst .62s cubic-bezier(.2,.7,.3,1) both}
.fs-float{position:absolute;display:flex;flex-direction:column;align-items:center;animation:fs-float .8s ease-out both;white-space:nowrap}
.fs-float-main{font-size:max(19px,3vh);font-weight:900;color:#e0602f;text-shadow:0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff}
.fs-float-combo{font-size:max(12px,1.9vh);font-weight:900;color:#fff;padding:2px 9px 3px;border-radius:999px;background:linear-gradient(#ffb35e,#f47d52)}
.fs-overlay{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;border-radius:30px;background:#fff6e6e8}
.fs-result{width:min(100%,330px);padding:clamp(14px,2.4vh,22px) 16px;text-align:center;border-radius:26px;border:2px solid #e8b877;background:linear-gradient(#fffdf8,#fff0d8);box-shadow:0 8px 0 #d9a76e80}
.fs-result-title{font-size:max(14px,2vh);font-weight:800;color:var(--soft)}
.fs-result-score{margin-top:6px;font-size:max(30px,5.4vh);font-weight:900;color:#d9552f;font-variant-numeric:tabular-nums;line-height:1.1}
.fs-result-score small{font-size:.45em;margin-left:3px;color:#a9794f}
.fs-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:12px}
.fs-result-cell{padding:6px 4px 7px;border-radius:14px;background:#fff8ea;border:1.5px solid #ecd2a5}
.fs-result-cell b{display:block;margin-top:1px;font-size:max(16px,2.5vh);font-weight:900;font-variant-numeric:tabular-nums;color:#6b4a2f}
.fs-result-line{margin-top:10px;font-size:max(11px,1.6vh);font-weight:700;color:#9c7654}
@keyframes fs-in{0%{opacity:0;transform:translateY(6px) scale(.94)}100%{opacity:1;transform:none}}
@keyframes fs-pop{0%{transform:scale(.3) rotate(-8deg);opacity:.3}70%{transform:scale(1.14) rotate(3deg);opacity:1}100%{transform:scale(1)}}
@keyframes fs-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-3px)}}
@keyframes fs-burst{0%{transform:translate(0,0) scale(.5);opacity:1}70%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.9) rotate(var(--rot));opacity:0}}
@keyframes fs-float{0%{transform:translate(-50%,-30%) scale(.5);opacity:0}25%{transform:translate(-50%,-55%) scale(1.1);opacity:1}55%{transform:translate(-50%,-65%);opacity:1}100%{transform:translate(-50%,-125%);opacity:0}}
@keyframes fs-stamp{0%{opacity:0;transform:scale(.5) rotate(-8deg)}25%{opacity:1;transform:scale(1.08) rotate(-4deg)}70%{opacity:1;transform:scale(1) rotate(-4deg)}100%{opacity:0;transform:scale(.96) translateY(-8px) rotate(-4deg)}}
@media (prefers-reduced-motion:reduce){.fs-particle{display:none}.fs-float{animation:none;transform:translate(-50%,-90%)}.fs-cell.is-wrong,.fs-cell.is-newfruit .fs-fruit,.fs-order.is-new .fs-chip,.fs-stamp{animation:none}.fs-stamp{opacity:1}}
`;/* ---------- DOM 헬퍼 ---------- */
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function add(parent){for(var i=1;i<arguments.length;i++)if(arguments[i])parent.appendChild(arguments[i]);return parent;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function ensureStyle(){
if(document.querySelector('style['+STYLE_ATTR+'="'+STYLE_VALUE+'"]'))return;
var st=mk('style');st.setAttribute(STYLE_ATTR,STYLE_VALUE);st.textContent=CSS_TEXT;
(document.head||document.documentElement).appendChild(st);
}
function nowMs(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function noopController(){
var idle=function(){return{id:GAME_ID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,orders:0,combo:0,maxCombo:0,hits:0,misses:0,durationMs:DEFAULT_MS,timeLeftMs:0,muted:false,orderNumber:0,order:null,board:[],counts:null};};
return{stop:idle,destroy:idle,getState:idle};
}

/* ---------- start(container, options) ---------- */
function start(container,options){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[fruit-shop] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopController();
}
options=options||{};
var dur=(typeof options.durationMs==='number'&&isFinite(options.durationMs)&&options.durationMs>0)?options.durationMs:DEFAULT_MS;
var onFinish=typeof options.onFinish==='function'?options.onFinish:null;
var score=0,orders=0,combo=0,maxCombo=0,hits=0,misses=0;
var phase='playing',running=true,finished=false,stopped=false,destroyed=false,muted=false;
var startedAt=nowMs(),rafId=0,pending=new Set(),actx=null;
var cells=[],kinds=[],order=null,orderNumber=0,prevOrderKey='';
function later(fn,ms){var id=setTimeout(function(){pending.delete(id);if(!destroyed&&!stopped)fn();},ms);pending.add(id);return id;}
function removeLater(node,ms){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},ms);}
ensureStyle();

  /* DOM 구조 */
var rootEl=mk('div','fs');
rootEl.setAttribute('data-qk-game',GAME_ID);rootEl.setAttribute('role','group');rootEl.setAttribute('aria-label',GAME_NAME+' 미니게임');
var card=mk('div','fs-card');
var scoreV=mk('span','fs-score-val','0'),timeV=mk('span','fs-time-val',(dur/1000).toFixed(1)),fill=mk('div','fs-bar-fill');
var timeWrap=add(mk('div','fs-time'),add(mk('div','fs-time-top'),mk('span','fs-label','남은 시간'),timeV),add(mk('div','fs-bar'),fill));
var comboV=mk('span','fs-combo-val','0'),comboBox=add(mk('div','fs-stat fs-combo'),mk('span','fs-label','콤보'),comboV);
var mute=mk('button','fs-mute','🔊');mute.type='button';mute.setAttribute('aria-label','소리 끄기');mute.setAttribute('aria-pressed','false');
var hud=add(mk('div','fs-hud'),add(mk('div','fs-stat fs-score'),mk('span','fs-label','점수'),scoreV),timeWrap,comboBox,mute);
var orderWrap=mk('div','fs-order-wrap'),orderEl=mk('div','fs-order is-new');
orderEl.setAttribute('role','status');orderEl.setAttribute('aria-live','polite');
var tapeL=mk('span','fs-tape fs-tape-l'),tapeR=mk('span','fs-tape fs-tape-r');
tapeL.setAttribute('aria-hidden','true');tapeR.setAttribute('aria-hidden','true');
var orderNoEl=mk('span','fs-order-no','#1'),orderHead=add(mk('div','fs-order-head'),mk('span','fs-order-title','주문표'),orderNoEl),itemsEl=mk('div','fs-order-items');
add(orderEl,tapeL,tapeR,orderHead,itemsEl);orderWrap.appendChild(orderEl);
var grid=mk('div','fs-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','6×6 과일 진열대');
var fx=mk('div','fs-fx');fx.setAttribute('aria-hidden','true');
var board=add(mk('div','fs-board'),grid,fx);
add(card,hud,orderWrap,board);rootEl.appendChild(card);

  /* 보드 */
function paintCell(cell){
clear(cell.art);cell.art.appendChild(fruitSvg(cell.kind));
cell.el.setAttribute('aria-label',fruitName(cell.kind)+' '+(Math.floor(cell.idx/N)+1)+'행 '+(cell.idx%N+1)+'열'+(cell.picked?' · 담김':''));
}
function initBoard(){
for(var f=0;f<FRUITS.length;f++)for(var n=0;n<9;n++)kinds.push(FRUITS[f].id);
shuffle(kinds);
for(var i=0;i<CELL_COUNT;i++){
var btn=mk('button','fs-cell');btn.type='button';btn.setAttribute('data-idx',String(i));
var art=mk('span','fs-fruit');btn.appendChild(art);
btn.addEventListener('click',(function(idx){return function(){onCell(idx);};})(i));
var cell={el:btn,art:art,idx:i,kind:kinds[i],picked:false};
cells.push(cell);grid.appendChild(btn);paintCell(cell);
}
}
function boardCounts(excludeMap){
var c={},f;for(f=0;f<FRUITS.length;f++)c[FRUITS[f].id]=0;
for(var i=0;i<CELL_COUNT;i++){if(excludeMap&&excludeMap[i])continue;c[cells[i].kind]+=1;}
return c;
}

  /* 주문 생성 */
function orderKey(items){var p=[];for(var i=0;i<items.length;i++)p.push(items[i].kind+':'+items[i].need);p.sort();return p.join('|');}
function buildOrderCandidates(countsObj,first){
var list=[],f,g,q1,q2,need;
for(f=0;f<FRUITS.length;f++){
var id=FRUITS[f].id;
for(need=first?2:1;need<=(first?2:3);need++)if(countsObj[id]>=need)list.push([{kind:id,need:need}]);
}
for(f=0;f<FRUITS.length;f++)for(g=0;g<FRUITS.length;g++){
if(f===g)continue;
var id1=FRUITS[f].id,id2=FRUITS[g].id;
for(q1=1;q1<=3;q1++)for(q2=1;q2<=3;q2++){
if(first?(q1+q2<2||q1+q2>3):(q1+q2>4))continue;
if(countsObj[id1]>=q1&&countsObj[id2]>=q2)list.push([{kind:id1,need:q1},{kind:id2,need:q2}]);
}
}
return list;
}
function createOrder(isFirst){
var countsObj=boardCounts(null),cands=buildOrderCandidates(countsObj,isFirst);
if(!cands.length)cands=buildOrderCandidates(countsObj,false);
if(!cands.length){var some=countsObj[FRUITS[0].id]>0?FRUITS[0].id:FRUITS[1].id;cands=[[{kind:some,need:1}]];}
var filtered=[],i;
for(i=0;i<cands.length;i++)if(orderKey(cands[i])!==prevOrderKey)filtered.push(cands[i]);
var pool=filtered.length?filtered:cands,chosen=pool[randInt(pool.length)].slice();
shuffle(chosen);
var total=0,items=[];
for(i=0;i<chosen.length;i++){total+=chosen[i].need;items.push({kind:chosen[i].kind,need:chosen[i].need,filled:0});}
prevOrderKey=orderKey(items);
return{items:items,total:total,picked:[]};
}

  /* 주문표 */
function renderOrder(){
orderNoEl.textContent='#'+orderNumber;clear(itemsEl);
for(var i=0;i<order.items.length;i++){
if(i>0)itemsEl.appendChild(mk('span','fs-plus','+'));
var it=order.items[i],chip=mk('span','fs-chip');chip.setAttribute('data-kind',it.kind);
var icon=mk('span','fs-chip-icon');icon.setAttribute('aria-hidden','true');icon.appendChild(fruitSvg(it.kind));
add(chip,icon,mk('span','fs-chip-text',fruitName(it.kind)+' '+it.need+'개'),mk('span','fs-chip-prog',it.filled+'/'+it.need));
itemsEl.appendChild(chip);
}
refreshProgress();
}
function refreshProgress(){
var chips=itemsEl.querySelectorAll('.fs-chip');
for(var i=0;i<order.items.length&&i<chips.length;i++){
var it=order.items[i],chip=chips[i],done=it.filled>=it.need;
chip.classList.toggle('is-done',done);
var prog=chip.querySelector('.fs-chip-prog');if(prog)prog.textContent=done?'✓':(it.filled+'/'+it.need);
chip.setAttribute('aria-label',fruitName(it.kind)+' '+it.need+'개'+(done?' 완료':' 중 '+it.filled+'개 담음'));
}
}
function showStamp(gain){
var st=mk('span','fs-stamp','✓ 주문 완료 +'+gain);st.setAttribute('aria-hidden','true');
orderWrap.appendChild(st);removeLater(st,700);
}

  /* 리필 (선택된 칸만 · 적은 종류 가중치 · 4종 항상 유지) */
function pickRefillKind(countsObj,oldKind){
var f;
for(f=0;f<FRUITS.length;f++)if(countsObj[FRUITS[f].id]<=0)return FRUITS[f].id;
var ids=[],ws=[],tot=0;
for(f=0;f<FRUITS.length;f++){var id=FRUITS[f].id;if(id===oldKind)continue;var w=1/(countsObj[id]+2);ids.push(id);ws.push(w);tot+=w;}
if(!ids.length)return oldKind;
var r=Math.random()*tot,acc=0;
for(var j=0;j<ids.length;j++){acc+=ws[j];if(r<acc)return ids[j];}
return ids[ids.length-1];
}
function refill(indices){
var ex={},i;for(i=0;i<indices.length;i++)ex[indices[i]]=true;
var countsObj=boardCounts(ex);
for(var j=0;j<indices.length;j++){
var idx=indices[j],cell=cells[idx],nk=pickRefillKind(countsObj,cell.kind);
countsObj[nk]+=1;cell.kind=nk;kinds[idx]=nk;cell.picked=false;cell.el.disabled=false;
cell.el.classList.remove('is-picked');
var badge=cell.el.querySelector('.fs-check');if(badge&&badge.parentNode)badge.parentNode.removeChild(badge);
paintCell(cell);
cell.el.classList.remove('is-newfruit');void cell.el.offsetWidth;cell.el.classList.add('is-newfruit');
later((function(c){return function(){c.el.classList.remove('is-newfruit');};})(cell),320);
}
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
}catch(e){ /* 무음 */}
}
function sfxPick(filled){var b=460+Math.min(filled,4)*70;tone({from:b,to:b*1.28,dur:0.08,type:'triangle',vol:0.13});tone({from:b*2,to:b*2.2,dur:0.06,type:'sine',vol:0.05,delay:0.04});}
function sfxSeq(notes,gap,dur,vol){for(var i=0;i<notes.length;i++)tone({from:notes[i],dur:dur,type:'triangle',vol:vol,delay:i*gap});}
function sfxComplete(n){
sfxSeq([523.25,653.1,784,1046.5],0.06,0.13,0.11);
tone({from:261.6,dur:0.25,type:'triangle',vol:0.08});
if(n>=3)tone({from:1307,dur:0.14,type:'sine',vol:0.07,delay:0.24});
}
function sfxMiss(){tone({from:190,to:120,dur:0.16,type:'triangle',vol:0.12});tone({from:140,to:105,dur:0.18,type:'square',vol:0.04,delay:0.03});}
function sfxFinish(){sfxSeq([523.25,659.25,783.99,1046.5],0.11,0.16,0.1);tone({from:261.6,dur:0.5,type:'sine',vol:0.08,delay:0.05});}

  /* 연출 */
function ptOf(cell){var a=fx.getBoundingClientRect(),b=cell.el.getBoundingClientRect();return{x:b.left-a.left+b.width/2,y:b.top-a.top+b.height/2};}
function addCompleteFx(indices,gain,n){
var i,k,count=8+Math.min(n,5)*2;
for(i=0;i<indices.length;i++){
var pt=ptOf(cells[indices[i]]);
for(k=0;k<count;k++){
var ang=Math.random()*Math.PI*2,d=22+Math.random()*40,p=mk('span','fs-particle');
p.style.setProperty('--x',pt.x.toFixed(1)+'px');p.style.setProperty('--y',pt.y.toFixed(1)+'px');
p.style.setProperty('--dx',Math.round(Math.cos(ang)*d)+'px');p.style.setProperty('--dy',Math.round(Math.sin(ang)*d-16)+'px');
p.style.setProperty('--rot',Math.round(Math.random()*240-120)+'deg');p.style.setProperty('--sz',(4+Math.random()*6).toFixed(1)+'px');
p.style.setProperty('--pc',PARTICLE_COLORS[randInt(PARTICLE_COLORS.length)]);
fx.appendChild(p);removeLater(p,680);
}
}
var cx=0,cy=0;
for(i=0;i<indices.length;i++){var q=ptOf(cells[indices[i]]);cx+=q.x;cy+=q.y;}
cx/=indices.length;cy/=indices.length;
var w=mk('span','fs-float');w.style.left=cx.toFixed(1)+'px';w.style.top=cy.toFixed(1)+'px';
w.appendChild(mk('span','fs-float-main','+'+gain));
if(n>=2)w.appendChild(mk('span','fs-float-combo',n+' 콤보!'));
fx.appendChild(w);removeLater(w,860);
}

  /* 게임 진행 */
function onCell(idx){
if(!running||phase!=='playing')return;
var cell=cells[idx];
if(!cell||cell.picked||cell.el.disabled)return;
initAudio();
var item=null,i;
for(i=0;i<order.items.length;i++)if(order.items[i].kind===cell.kind){item=order.items[i];break;}
if(item&&item.filled<item.need){
cell.picked=true;cell.el.disabled=true;cell.el.classList.add('is-picked');
var badge=mk('span','fs-check','✓');badge.setAttribute('aria-hidden','true');cell.el.appendChild(badge);
item.filled+=1;hits+=1;order.picked.push(idx);
paintCell(cell);refreshProgress();sfxPick(item.filled);
var done=true;
for(i=0;i<order.items.length;i++)if(order.items[i].filled<order.items[i].need)done=false;
if(done)completeOrder();
}else{
misses+=1;combo=0;updateHud();
cell.el.classList.remove('is-wrong');void cell.el.offsetWidth;cell.el.classList.add('is-wrong');
later((function(c){return function(){c.el.classList.remove('is-wrong');};})(cell),320);
sfxMiss();
}
}
function completeOrder(){
orders+=1;combo+=1;if(combo>maxCombo)maxCombo=combo;
var gain=BASE_POINTS+order.total*PER_FRUIT+Math.min(combo-1,COMBO_CAP)*COMBO_STEP+(order.items.length>1?MULTI_BONUS:0);
score+=gain;
var pickedIdx=order.picked.slice();
addCompleteFx(pickedIdx,gain,combo);showStamp(gain);sfxComplete(combo);
refill(pickedIdx);
orderNumber+=1;order=createOrder(false);renderOrder();updateHud();
}

  /* 종료 · 결과 */
function orderInfo(){
if(!order)return null;
var items=[],done=true;
for(var i=0;i<order.items.length;i++){
var it=order.items[i];items.push({kind:it.kind,name:fruitName(it.kind),need:it.need,filled:it.filled});
if(it.filled<it.need)done=false;
}
return{number:orderNumber,total:order.total,items:items,done:done};
}
function statsOf(){return{orders:orders,combo:combo,maxCombo:maxCombo,hits:hits,misses:misses,durationMs:dur,score:score};}
function metric(label,value){var c=mk('div','fs-result-cell');c.appendChild(mk('small','fs-label',label));c.appendChild(mk('b',null,value));return c;}
function showResult(){
var overlay=mk('div','fs-overlay'),box=mk('div','fs-result');box.setAttribute('role','status');
add(box,mk('div','fs-result-title',GAME_EMOJI+' '+GAME_NAME+' 끝!'));
var scoreLine=mk('div','fs-result-score',String(score));scoreLine.appendChild(mk('small',null,'점'));box.appendChild(scoreLine);
var g=mk('div','fs-result-grid');
add(g,metric('완료 주문',orders+'개'),metric('최대 콤보',maxCombo+'콤보'),metric('명중',hits+'번'),metric('실수',misses+'번'));
box.appendChild(g);
box.appendChild(mk('div','fs-result-line','제한시간 '+Math.round(dur/1000)+'초 · 주문 '+orderNumber+'번째'));
overlay.appendChild(box);card.appendChild(overlay);
}
function teardown(){
running=false;
if(rafId){root.cancelAnimationFrame(rafId);rafId=0;}
pending.forEach(function(id){clearTimeout(id);});pending.clear();
mute.removeEventListener('click',toggleMute);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;phase='finished';teardown();
setTimer(0);timeWrap.classList.remove('is-low');showResult();sfxFinish();
var st=statsOf();
if(onFinish){try{onFinish(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[fruit-shop] onFinish error:',err);}}
}
function tick(){
if(!running)return;
var rem=remaining();
if(rem<=0){setTimer(0);finish();return;}
setTimer(rem);rafId=root.requestAnimationFrame(tick);
}
function stop(){if(stopped||destroyed)return;stopped=true;phase='stopped';teardown();timeWrap.classList.remove('is-low');}
function destroy(){
if(destroyed)return;
if(!stopped){stopped=true;teardown();}
destroyed=true;phase='destroyed';
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}
}
function toggleMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
muted=!muted;mute.textContent=muted?'🔇':'🔊';
mute.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');mute.setAttribute('aria-pressed',String(muted));
if(!muted){initAudio();tone({from:660,to:880,dur:0.09,type:'sine',vol:0.08});}
}
mute.addEventListener('click',toggleMute);
function getState(){
return{id:GAME_ID,phase:phase,running:running,finished:finished,stopped:stopped,destroyed:destroyed,
score:score,orders:orders,combo:combo,maxCombo:maxCombo,hits:hits,misses:misses,durationMs:dur,
timeLeftMs:(running&&!finished&&!stopped&&!destroyed)?Math.max(0,Math.round(remaining())):0,
muted:muted,orderNumber:orderNumber,order:orderInfo(),board:kinds.slice(),counts:boardCounts(null)};
}
container.appendChild(rootEl);
initBoard();
orderNumber=1;order=createOrder(true);renderOrder();updateHud();
startedAt=nowMs();setTimer(dur);
rafId=root.requestAnimationFrame(tick);later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}

/* 전역 등록 */
var FruitShopGame={id:GAME_ID,name:GAME_NAME,emoji:GAME_EMOJI,start:start};
if(root)root.FruitShopGame=FruitShopGame;
if(typeof module!=='undefined'&&module.exports)module.exports=FruitShopGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
