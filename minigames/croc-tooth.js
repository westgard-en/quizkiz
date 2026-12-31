'use strict';
/*!
 * 🦷 악어 이빨 쏙! (croc-tooth) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.CrocToothGame = { id:'croc-tooth', name:'🦷 악어 이빨 쏙!', emoji:'🦷', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000
 * · onFinish(score, { score, baseScore, boosterRate, boosterTier, combo, maxCombo, pulled, clearedRounds, mistakes, rounds, durationMs })
 *   자연 종료 시 정확히 1회 · stop()/destroy() 는 0회 · destroy() 는 루트 DOM 제거
 * · v3.10.0 치킨게임 리메이크: 판마다 악어 입에 이빨 6~8개, 그중 충치(함정) 1~2개가 '숨겨져' 모두 멀쩡해 보여요.
 *   멀쩡한 이 탭 → 이번 판 판돈(pot) +2점 · 이빨 위 숫자 뱃지 완전 삭제 · 화면 줌 업(이빨 큼직)
 *   → [🛑 멈춰서 +N점 챙기기] vs [🦷 한 번 더 뽑기] 배짱 선택!
 *   충치 탭 → '콰앙!' 입 닫힘 + 화면 흔들림 + 쌓인 판돈의 절반만 확보(반감) + 콤보 0 + 0.52초 뒤 새 판
 *   판의 멀쩡한 이 모두 뽑으면 클리어 보너스 +2점과 함께 자동 확보 · 판돈은 제한시간 종료 시에도 확보
 * · 부스터(10초 기준): 24점↑ +6% / 12~23점 +3% / 11점↓ +0% (30초 ×3 · 60초 ×6 = 72/36 · 144/72)
 *   score = round(baseScore × (1 + boosterRate)), 0점 → 0
 * · 조작: 이빨 버튼 탭/클릭(히트박스 46×56px 이상) · 숫자키 1~8(이빨 번호 뱃지) · e.repeat·입력 중 키 무시
 * · Web Audio 합성(딱! · 판 클리어 · 콰앙!) + HUD 🔊/🔇(aria-pressed) · prefers-reduced-motion 대응
 * · 아트: 굵은 잉크 코믹 카툰/보드게임풍(에메랄드·머스터드·코랄, 하프톤 도트, 만화 효과선) · data-art 부착
 */
(function(root){
'use strict';
var GID='croc-tooth',GNAME='🦷 악어 이빨 쏙!',GEMO='🦷';
var SATTR='data-qk-style',SVALUE='croc-tooth',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,SNAP_MS=520,BANK_MS=320,SFX_GOOD_MS=420,SFX_BIG_MS=520,CLEAR_BONUS=2,POT_PER_TOOTH=2;
var MIN_TEETH=6,MAX_TEETH=8,MIN_BAD=1,MAX_BAD=2;
var BOOST_HI10=24,BOOST_MID10=12;
var INK='#131313';
function boostTh(dur){var k=dur/10000;return{hi:Math.max(1,Math.round(BOOST_HI10*k)),mid:Math.max(1,Math.round(BOOST_MID10*k))};}
function boosterFor(base,dur){var t=boostTh(dur);return base>=t.hi?0.06:(base>=t.mid?0.03:0);}
function tierFor(r){return r===0.06?'high':(r===0.03?'mid':'none');}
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
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}

/* ── 인라인 SVG 뒤판: 만화 집중선 · 노란 버스트 · 하프톤 도트 · 붉은 입안 · 혀 ── */
function buildBack(){
var s=sv('svg',{class:'crt-svg crt-svg-back',viewBox:'0 0 400 340',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
var i,a;
for(i=0;i<18;i++){
a=(i/18)*Math.PI*2+0.17;
sc(s,'line',{x1:(200+Math.cos(a)*152).toFixed(1),y1:(172+Math.sin(a)*128).toFixed(1),x2:(200+Math.cos(a)*196).toFixed(1),y2:(172+Math.sin(a)*166).toFixed(1),stroke:INK,'stroke-width':(i%2?4:6),'stroke-linecap':'round','data-art':'comic-lines'});
}
sc(s,'circle',{cx:200,cy:172,r:150,fill:'#FFE27A',stroke:INK,'stroke-width':7,'data-art':'croc-burst'});
sc(s,'circle',{cx:200,cy:172,r:130,fill:'none',stroke:'#F2A900','stroke-width':5,'stroke-dasharray':'2 13','stroke-linecap':'round'});
var dots=[[34,44,5],[52,36,4],[42,60,4],[362,300,5],[344,312,4],[356,282,4],[26,300,4],[40,318,3.4],[372,52,4]];
for(i=0;i<dots.length;i++)sc(s,'circle',{cx:dots[i][0],cy:dots[i][1],r:dots[i][2],fill:'#E5A400',opacity:'0.6'});
var mg=sc(s,'g',{class:'crt-mouth-g','data-art':'croc-mouth'});
sc(mg,'ellipse',{cx:200,cy:200,rx:138,ry:68,fill:'#E63B2E',stroke:INK,'stroke-width':7});
sc(mg,'ellipse',{cx:200,cy:216,rx:88,ry:36,fill:'#8E1714'});
sc(mg,'path',{d:'M124 242 Q200 202 276 242 Q200 270 124 242 Z',fill:'#FF8C7E',stroke:INK,'stroke-width':6,'stroke-linejoin':'round','data-art':'croc-tongue'});
sc(mg,'path',{d:'M200 228 L200 252',fill:'none',stroke:INK,'stroke-width':4,'stroke-linecap':'round'});
return s;
}

/* ── 인라인 SVG 앞판: 아래턱(머스터드 배) + 위턱(콧구멍·볼·눈알 2개) ── */
function eyeSvg(p,cx,px){
var g=sc(p,'g',{class:'crt-eye','data-art':'croc-eye'});
sc(g,'circle',{cx:cx,cy:44,r:30,fill:'#FFF7E0',stroke:INK,'stroke-width':7});
sc(g,'circle',{cx:px,cy:48,r:13,fill:INK,class:'crt-pupil'});
sc(g,'circle',{cx:px-5,cy:43,r:4.5,fill:'#FFF7E0',class:'crt-glint'});
sc(g,'path',{d:'M'+(cx-27)+' 30 Q'+cx+' 12 '+(cx+27)+' 30',fill:'none',stroke:INK,'stroke-width':6,'stroke-linecap':'round'});
return g;
}
function buildFront(){
var s=sv('svg',{class:'crt-svg crt-svg-front',viewBox:'0 0 400 340',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false','data-art':'croc-head'});
var lj=sc(s,'g',{class:'crt-jaw-bot','data-art':'croc-jaw-bottom'});
sc(lj,'path',{d:'M74 252 Q200 240 326 252 Q350 255 352 282 Q352 316 314 320 L86 320 Q48 316 48 282 Q50 255 74 252 Z',fill:'#25C06C',stroke:INK,'stroke-width':8,'stroke-linejoin':'round'});
sc(lj,'path',{d:'M122 298 Q200 284 278 298 Q290 301 288 310 L112 310 Q110 301 122 298 Z',fill:'#FFC928',stroke:INK,'stroke-width':5,'stroke-linejoin':'round'});
sc(lj,'path',{d:'M92 274 Q100 266 108 274',fill:'none',stroke:INK,'stroke-width':4,'stroke-linecap':'round'});
sc(lj,'path',{d:'M292 274 Q300 266 308 274',fill:'none',stroke:INK,'stroke-width':4,'stroke-linecap':'round'});
var uj=sc(s,'g',{class:'crt-jaw-top','data-art':'croc-jaw-top'});
sc(uj,'path',{d:'M74 26 L326 26 Q360 30 362 68 L366 114 Q366 140 338 142 Q200 152 62 142 Q34 140 34 114 L38 68 Q40 30 74 26 Z',fill:'#3ED07E',stroke:INK,'stroke-width':8,'stroke-linejoin':'round'});
sc(uj,'path',{d:'M168 70 Q178 60 188 70',fill:'none',stroke:INK,'stroke-width':5,'stroke-linecap':'round'});
sc(uj,'path',{d:'M212 70 Q222 60 232 70',fill:'none',stroke:INK,'stroke-width':5,'stroke-linecap':'round'});
sc(uj,'ellipse',{cx:178,cy:88,rx:10,ry:7,fill:INK,'data-art':'croc-nostril'});
sc(uj,'ellipse',{cx:222,cy:88,rx:10,ry:7,fill:INK,'data-art':'croc-nostril'});
sc(uj,'path',{d:'M54 112 Q62 98 78 94',fill:'none',stroke:'#C8FFD9','stroke-width':6,'stroke-linecap':'round'});
sc(uj,'path',{d:'M104 126 Q116 116 128 126',fill:'none',stroke:INK,'stroke-width':4,'stroke-linecap':'round'});
sc(uj,'path',{d:'M272 126 Q284 116 296 126',fill:'none',stroke:INK,'stroke-width':4,'stroke-linecap':'round'});
sc(uj,'circle',{cx:92,cy:118,r:7,fill:'#FF5A4E',opacity:'0.75'});
sc(uj,'circle',{cx:308,cy:118,r:7,fill:'#FF5A4E',opacity:'0.75'});
eyeSvg(uj,122,130);
eyeSvg(uj,278,270);
return s;
}

/* ── 인라인 SVG: 이빨(멀쩡한 이 = 상아색 광택 / 썩은 이 = 누렇게 상한 얼룩·금) ── */
function toothSvg(bad){
var s=sv('svg',{class:'crt-tsvg',viewBox:'0 0 48 64','aria-hidden':'true',focusable:'false'});
sc(s,'path',{d:'M5 63 C3 47 7 32 13 21 C16 12 20 3 24 3 C28 3 32 12 35 21 C41 32 45 47 43 63 Z',fill:bad?'#D9C56A':'#FFF8E2',stroke:INK,'stroke-width':5,'stroke-linejoin':'round'});
if(bad){
sc(s,'circle',{cx:17,cy:48,r:4.4,fill:'#7C5A16'});
sc(s,'circle',{cx:31,cy:40,r:3.2,fill:'#7C5A16'});
sc(s,'circle',{cx:25,cy:22,r:2.6,fill:'#7C5A16'});
sc(s,'path',{d:'M24 8 L20 20 L27 29 L21 41 L26 53 L23 60',fill:'none',stroke:INK,'stroke-width':3.6,'stroke-linejoin':'round','stroke-linecap':'round'});
sc(s,'path',{d:'M20 20 L14 24 M27 29 L33 33',fill:'none',stroke:INK,'stroke-width':3,'stroke-linecap':'round'});
}else{
sc(s,'path',{d:'M26 58 C33 46 34 30 28 13 C34 27 38 45 36 58 Z',fill:'#EFDCA8'});
sc(s,'path',{d:'M14 48 C13 38 16 27 20 18',fill:'none',stroke:'#FFFFFF','stroke-width':3.6,'stroke-linecap':'round'});
sc(s,'circle',{cx:31,cy:48,r:1.8,fill:'#D9C28A'});
sc(s,'circle',{cx:29,cy:38,r:1.6,fill:'#D9C28A'});
}
return s;
}

var CSS_TEXT=`.crt-root,.crt-root *,.crt-root *::before,.crt-root *::after{box-sizing:border-box}
.crt-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.3vw,12px);padding-bottom:calc(clamp(6px,1.3vw,12px) + env(safe-area-inset-bottom,0px));color:#131313;font-family:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background-color:#FFD84D;background-image:radial-gradient(rgba(19,19,19,.17) 1.5px,transparent 1.8px),radial-gradient(rgba(255,255,255,.3) 1.5px,transparent 1.8px);background-size:18px 18px;background-position:0 0,9px 9px}
.crt-root.crt-shake{animation:crt-shake 380ms cubic-bezier(.36,.07,.19,.97) both}
.crt-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(5px,1.1vh,9px);padding:clamp(7px,1.3vh,11px) clamp(8px,2vw,12px) clamp(8px,1.4vh,12px);border-radius:24px;border:5px solid #131313;background:#FFF7DC;box-shadow:0 7px 0 #131313,0 14px 26px rgba(19,19,19,.32),inset 0 0 0 3px #FFFFFF}
.crt-hud{display:flex;align-items:center;gap:6px}
.crt-chip{display:flex;align-items:baseline;gap:4px;padding:3px 9px 4px;border-radius:999px;background:#FFF7DC;border:3px solid #131313;box-shadow:0 3px 0 #131313;white-space:nowrap}
.crt-chip-lab{font-size:clamp(10px,1.45vh,12px);font-weight:900;color:#0A7D52}
.crt-chip-val{font-size:clamp(15px,2.3vh,19px);font-weight:900;color:#131313;font-variant-numeric:tabular-nums}
.crt-chip-combo.crt-on{background:#FFE27A}
.crt-chip-combo.crt-on .crt-chip-val{color:#D93A30}
.crt-chip.crt-bump{animation:crt-bump 180ms ease-out}
.crt-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:3px solid #131313;background:#FFC928;box-shadow:0 3px 0 #131313;font:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.crt-mute:active{transform:translateY(2px);box-shadow:0 1px 0 #131313}
.crt-mute:focus-visible{outline:3px solid #0A7D52;outline-offset:2px}
.crt-bar{height:12px;border-radius:999px;border:3px solid #131313;background:#FFE9A8;overflow:hidden}
.crt-bar-fill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#10B981,#7BD84A 55%,#FFC928)}
.crt-bar.crt-low .crt-bar-fill{background:linear-gradient(90deg,#FF5A4E,#FF8C7E)}
.crt-stage{position:relative;width:min(100%,calc(52vh * 400 / 340));aspect-ratio:400 / 340;margin:0 auto;border-radius:18px;border:4px solid #131313;overflow:hidden;background:repeating-conic-gradient(from 0deg at 50% 51%,#FFE27A 0deg 11deg,#FFD24A 11deg 22deg);box-shadow:inset 0 0 0 3px #FFF7DC}
.crt-svg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.crt-svg-back{z-index:1}
.crt-svg-front{z-index:3}
.crt-teeth{position:absolute;inset:0;z-index:2;transition:transform 150ms ease-out,opacity 140ms ease-out;transform-origin:50% 57%}
.crt-mouth-g{transition:opacity 130ms ease-out}
.crt-jaw-top,.crt-jaw-bot{transform-box:view-box;transition:transform 150ms cubic-bezier(.34,1.5,.5,1)}
.crt-jaw-top{transform-origin:200px 44px}
.crt-jaw-bot{transform-origin:200px 318px}
.crt-pupil,.crt-eye{transform-box:fill-box;transform-origin:50% 50%;transition:transform 130ms ease-out}
.crt-root.crt-snap .crt-jaw-top{transform:translateY(96px) rotate(-1.2deg)}
.crt-root.crt-snap .crt-jaw-bot{transform:translateY(-86px) rotate(1.2deg)}
.crt-root.crt-snap .crt-teeth{transform:scaleY(.16);opacity:0;transition:transform 90ms ease-in,opacity 80ms ease-in}
.crt-root.crt-snap .crt-mouth-g{opacity:0;transition:opacity 80ms ease-in}
.crt-root.crt-snap .crt-eye{transform:scaleY(.62)}
.crt-root.crt-snap .crt-pupil{transform:scale(1.45)}
.crt-fx{position:absolute;inset:0;z-index:4;pointer-events:none}
.crt-tooth{position:absolute;transform:translate(-50%,-50%);width:clamp(60px,19%,88px);height:clamp(86px,34%,122px);padding:0;margin:0;border:0;border-radius:14px;background:transparent;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;z-index:2}
.crt-tooth:focus-visible{outline:3px solid #0A7D52;outline-offset:2px}
.crt-tflip{display:block;width:100%;height:100%}
.crt-t-up .crt-tflip{transform:scaleY(-1)}
.crt-tsvg{display:block;width:100%;height:100%;overflow:visible;transform-origin:50% 100%;filter:drop-shadow(0 3px 0 rgba(19,19,19,.28));transition:transform 130ms ease-out,opacity 130ms ease-out,filter 120ms ease-out}
.crt-tooth:not(:disabled):hover .crt-tsvg{transform:scale(1.07)}
.crt-tooth:not(:disabled):active .crt-tsvg{transform:scale(.93)}
.crt-tooth:disabled .crt-tsvg{animation:none}
.crt-tooth.crt-t-pressed{cursor:default;pointer-events:none}
.crt-tooth.crt-t-pressed .crt-tsvg{transform:translateY(19px) scaleY(.36);opacity:.5;filter:none}
.crt-sfx{position:absolute;z-index:5;transform:translate(-50%,-50%) rotate(-8deg);display:flex;flex-direction:column;align-items:center;pointer-events:none;white-space:nowrap;animation:crt-sfxpop 420ms ease-out both}
.crt-sfx-t{position:relative;z-index:1;display:block;font-weight:900;font-size:clamp(32px,5.6vh,44px);line-height:1;color:#FFE27A;text-shadow:-2px -2px 0 #131313,2px -2px 0 #131313,-2px 2px 0 #131313,2px 2px 0 #131313,-3px 0 0 #131313,3px 0 0 #131313,0 -3px 0 #131313,0 3px 0 #131313,3px 4px 0 #131313;letter-spacing:-.01em}
.crt-sfx-s{position:relative;z-index:1;display:block;margin-top:1px;font-weight:900;font-size:clamp(13px,2.1vh,17px);color:#FFE27A;text-shadow:-2px -2px 0 #131313,2px -2px 0 #131313,-2px 2px 0 #131313,2px 2px 0 #131313,-2.5px 0 0 #131313,2.5px 0 0 #131313,0 -2.5px 0 #131313,0 2.5px 0 #131313,2px 3px 0 #131313}
.crt-sfx-snap .crt-sfx-t{font-size:clamp(46px,8.6vh,64px);color:#FF5A4E;transform:rotate(3deg)}
.crt-sfx-snap{animation-duration:520ms}
.crt-sfx-snap::before{content:"";position:absolute;left:50%;top:50%;width:230%;height:230%;transform:translate(-50%,-50%) rotate(6deg);background:#FFE27A;clip-path:polygon(50% 0,58% 22%,78% 8%,74% 30%,100% 28%,82% 47%,100% 66%,74% 64%,80% 92%,58% 76%,50% 100%,42% 76%,20% 92%,26% 64%,0 66%,18% 47%,0 28%,26% 30%,22% 8%,42% 22%);z-index:0;filter:drop-shadow(2px 0 0 #131313) drop-shadow(-2px 0 0 #131313) drop-shadow(0 2px 0 #131313) drop-shadow(0 4px 0 #131313)}
.crt-sfx-clear .crt-sfx-t{font-size:clamp(28px,5vh,38px);color:#FFC928}
.crt-hint{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px 7px;padding:4px 6px 5px;border-radius:12px;background:#FFE9A8;border:3px solid #131313;font-size:clamp(10px,1.55vh,12.5px);font-weight:900;color:#131313;text-align:center;line-height:1.2}
.crt-hint em{font-style:normal;color:#D93A30}
.crt-hint-plain{color:inherit}
.crt-hint-key{padding:1px 7px 2px;border-radius:999px;background:#131313;color:#FFE27A;font-size:clamp(9.5px,1.4vh,11px);font-weight:900;white-space:nowrap}
.crt-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(19,19,19,.55);animation:crt-fade 200ms ease-out both}
.crt-res{width:min(100%,360px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:5px;padding:16px 14px 14px;border-radius:24px;border:5px solid #131313;background:#FFF7DC;box-shadow:0 8px 0 #131313;text-align:center;animation:crt-rise 220ms ease-out}
.crt-res-title{font-size:clamp(13px,2vh,16px);font-weight:900;color:#0A7D52}
.crt-res-score{font-size:clamp(44px,8.5vh,58px);font-weight:900;line-height:1;color:#131313}
.crt-res-score small{font-size:.36em;margin-left:3px;color:#0A7D52}
.crt-res-sum{font-size:clamp(12px,1.9vh,15px);font-weight:900;color:#131313}
.crt-res-boost{display:inline-block;padding:4px 14px 5px;border-radius:999px;border:3px solid #131313;background:#FFC928;color:#131313;font-size:clamp(13px,1.95vh,16px);font-weight:900;box-shadow:0 3px 0 #131313}
.crt-res-boost.crt-none{background:#E9DFC2;color:#6B6250}
.crt-res-note{font-size:clamp(10px,1.55vh,12.5px);font-weight:700;color:#5B5344}
.crt-res-base{font-size:clamp(11px,1.7vh,13.5px);font-weight:900;color:#0A7D52}
.crt-res-etc{font-size:clamp(10px,1.55vh,12.5px);font-weight:700;color:#5B5344}
@media (min-width:768px) and (max-width:1180px) and (orientation:landscape){.crt-card{width:min(100%,560px)}}
@media (max-width:560px){.crt-stage{width:min(100%,calc(52vh * 400 / 340))}}
@media (hover:none){.crt-hint-key{display:none}}
.crt-root[data-reduce="1"].crt-shake{animation:none}
.crt-root[data-reduce="1"] .crt-jaw-top,.crt-root[data-reduce="1"] .crt-jaw-bot{transition:none}
.crt-root[data-reduce="1"] .crt-teeth{transition:none}
.crt-root[data-reduce="1"] .crt-sfx{animation:crt-sfxpop-rm 420ms linear both}
.crt-root[data-reduce="1"] .crt-cbtn.crt-draw{animation:none}
.crt-root[data-reduce="1"] .crt-stage{animation:none!important}
.crt-root[data-reduce="1"] .crt-over{animation:none}
.crt-root[data-reduce="1"] .crt-res{animation:none}
.crt-chip-pot.crt-on{background:#FFE27A}
.crt-chip-pot.crt-on .crt-chip-val{color:#D93A30}
.crt-choice{display:flex;gap:8px;align-items:stretch;padding:2px 0 0}
.crt-choice[hidden]{display:none}
.crt-cbtn{flex:1 1 0;min-width:0;padding:clamp(7px,1.3vh,11px) 4px;border-radius:16px;border:4px solid #131313;font-family:inherit;font-weight:900;font-size:clamp(12.5px,1.85vh,15.5px);line-height:1.18;cursor:pointer;box-shadow:0 4px 0 #131313;touch-action:manipulation;-webkit-tap-highlight-color:transparent;white-space:normal;word-break:keep-all;text-align:center}
.crt-cbtn:active{transform:translateY(3px);box-shadow:0 1px 0 #131313}
.crt-cbtn:focus-visible{outline:3px solid #0A7D52;outline-offset:2px}
.crt-cbtn.crt-bank{background:linear-gradient(180deg,#9BEBA6,#25C06C);color:#08351F}
.crt-cbtn.crt-draw{background:linear-gradient(180deg,#FFE27A,#FFB13D);color:#5A2E00;animation:crt-pulse .85s ease-in-out infinite}
.crt-cbtn:disabled{opacity:.55;cursor:default;animation:none}
@keyframes crt-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
.crt-root[data-phase="choice"] .crt-tooth{pointer-events:none}
.crt-root[data-phase="choice"] .crt-eye{transform:scaleY(.68)}
.crt-root[data-phase="choice"] .crt-pupil{transform:scale(1.28)}
.crt-root[data-phase="choice"] .crt-stage{animation:crt-tension .9s ease-in-out infinite}
@keyframes crt-tension{0%,100%{box-shadow:inset 0 0 0 3px #FFF7DC}50%{box-shadow:inset 0 0 0 3px #FF5A4E}}
@keyframes crt-shake{0%,100%{transform:translate(0,0) rotate(0)}12%{transform:translate(-7px,4px) rotate(-1.4deg)}26%{transform:translate(7px,-4px) rotate(1.2deg)}40%{transform:translate(-6px,-3px) rotate(-1deg)}55%{transform:translate(5px,3px) rotate(.8deg)}70%{transform:translate(-3px,2px) rotate(-.5deg)}85%{transform:translate(2px,-1px) rotate(.3deg)}}
@keyframes crt-bump{0%{transform:scale(1)}40%{transform:scale(1.25) rotate(-3deg)}100%{transform:scale(1)}}
@keyframes crt-sfxpop{0%{opacity:0;transform:translate(-50%,-50%) rotate(-8deg) scale(.4)}18%{opacity:1;transform:translate(-50%,-50%) rotate(-8deg) scale(1.16)}30%{transform:translate(-50%,-50%) rotate(-8deg) scale(1)}78%{opacity:1}100%{opacity:0;transform:translate(-50%,-60%) rotate(-8deg) scale(.98)}}
@keyframes crt-sfxpop-rm{0%{opacity:0}15%{opacity:1}78%{opacity:1}100%{opacity:0}}
@keyframes crt-fade{from{opacity:0}to{opacity:1}}
@keyframes crt-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}`;

function noopState(){return{id:GID,phase:'noop',running:false,round:0,teethCount:0,badCount:0,goodLeft:0,teeth:[],score:0,baseScore:0,pot:0,combo:0,maxCombo:0,pulled:0,clearedRounds:0,mistakes:0,boosterRate:0,boosterTier:'none',boostHi:BOOST_HI10,boostMid:BOOST_MID10,timeLeftMs:0,durationMs:DEFMS,muted:false,finished:false,stopped:true,destroyed:false,locked:true,lastVerdict:null,lastIndex:-1};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[croc-tooth] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='play';
var round=0,teeth=[],teethButtons=[];
var baseScore=0,finalScore=0,pot=0,combo=0,maxCombo=0,pulled=0,clearedRounds=0,mistakes=0;
var muted=false,userActed=false,lastVerdict=null,lastIndex=-1;
var timers=new Set(),rafId=0,actx=null,noiseSeed=13579,overEl=null;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
var startedAt=nowT();

ensureStyle();
var rootEl=mk('div','crt-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','play');
rootEl.setAttribute('data-round','0');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
if(reduceMotion)rootEl.setAttribute('data-reduce','1');

var card=mk('div','crt-card');
var hud=mk('div','crt-hud');
function chip(cls,lab){var c=mk('div','crt-chip '+cls);c.appendChild(mk('span','crt-chip-lab',lab));var v=mk('b','crt-chip-val','0');c.appendChild(v);return{el:c,val:v};}
var cScore=chip('crt-chip-score','점수');
var cPot=chip('crt-chip-pot','이번 판');
var cCombo=chip('crt-chip-combo','콤보');
hud.appendChild(cScore.el);hud.appendChild(cPot.el);hud.appendChild(cCombo.el);
var muteBtn=mk('button','crt-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hud.appendChild(muteBtn);
card.appendChild(hud);

var bar=mk('div','crt-bar');
var barFill=mk('i','crt-bar-fill');
bar.appendChild(barFill);
card.appendChild(bar);

var stage=mk('div','crt-stage');
stage.appendChild(buildBack());
var teethEl=mk('div','crt-teeth');
var fxEl=mk('div','crt-fx');
stage.appendChild(teethEl);
stage.appendChild(buildFront());
stage.appendChild(fxEl);
card.appendChild(stage);

/* v3.10.0: 치킨게임 선택 바 — 멈춰서 챙기기 vs 한 번 더 뽑기 */
var choiceEl=mk('div','crt-choice');
choiceEl.hidden=true;
choiceEl.setAttribute('role','group');
choiceEl.setAttribute('aria-label','멈출까요? 한 번 더 뽑을까요?');
var bankBtn=mk('button','crt-cbtn crt-bank');
bankBtn.type='button';bankBtn.setAttribute('data-crt-choice','bank');bankBtn.innerHTML='🛑 멈춰서<br>챙기기';
var drawBtn=mk('button','crt-cbtn crt-draw');
drawBtn.type='button';drawBtn.setAttribute('data-crt-choice','draw');drawBtn.innerHTML='🦷 한 번 더<br>뽑기';
choiceEl.appendChild(bankBtn);choiceEl.appendChild(drawBtn);
card.appendChild(choiceEl);

var hint=mk('div','crt-hint');
var hintTxt=mk('span','crt-hint-txt');
hintTxt.appendChild(mk('span','crt-hint-plain','충치는 '));
hintTxt.appendChild(mk('em','','숨겨져 있어요'));
hintTxt.appendChild(mk('span','crt-hint-plain','! 멈추면 확보 · 더 뽑다 걸리면 절반만'));
hint.appendChild(hintTxt);
card.appendChild(hint);

rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function updateHud(){
cScore.val.textContent=String(finished?finalScore:baseScore);
cPot.val.textContent='+'+pot;
cPot.el.classList.toggle('crt-on',pot>0&&phase==='choice');
cCombo.val.textContent=String(combo);
cCombo.el.classList.toggle('crt-on',combo>=2);
bankBtn.innerHTML='🛑 멈춰서<br>+'+pot+'점 챙기기';
}
function showChoice(on){
if(on){choiceEl.hidden=false;bankBtn.disabled=false;drawBtn.disabled=false;bankBtn.innerHTML='🛑 멈춰서<br>+'+pot+'점 챙기기';}
else{choiceEl.hidden=true;bankBtn.disabled=true;drawBtn.disabled=true;}
}
function setPhase(ph){
phase=ph;
rootEl.setAttribute('data-phase',ph);
}
function bumpChip(el){el.classList.remove('crt-bump');void el.offsetWidth;el.classList.add('crt-bump');later(function(){el.classList.remove('crt-bump');},200);}

/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var nsrc=c.createBufferSource();nsrc.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);nsrc.connect(flt);flt.connect(gn);gn.connect(c.destination);nsrc.start(t0);nsrc.stop(t0+d+0.02);}catch(e){}}
function sGood(comboN){iA();var p=1+(((comboN-1)%5)*0.06);nz(0.022,0.16,2600,0);tone({from:1150*p,to:760*p,dur:0.07,type:'triangle',vol:0.16});tone({from:1560*p,dur:0.05,type:'sine',vol:0.07,delay:0.028});}
function sClear(){iA();var seq=[659.25,783.99,987.77,1318.51],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.3:0.1,type:i===3?'triangle':'sine',vol:0.12,delay:i*0.075});nz(0.05,0.08,3200,0.22);}
function sSnap(){iA();tone({from:250,to:62,dur:0.34,type:'sawtooth',vol:0.2});tone({from:120,to:44,dur:0.3,type:'square',vol:0.12,delay:0.01});nz(0.16,0.22,520,0);nz(0.05,0.18,2400,0.02);tone({from:900,to:300,dur:0.09,type:'square',vol:0.1});}
function sFin(){iA();var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}

/* ── 판·이빨 (충치 숨김 — 모든 이빨이 똑같이 멀쩡해 보여요) ── */
function buildTeeth(n,badFlag){
clear(teethEl);
teeth=[];teethButtons=[];
for(var i=0;i<n;i++){
var row=(i%2===0)?'low':'up';
var c=((n>1?i/(n-1):0.5)-0.5)*2;
var x=200+c*138;
var y=row==='low'?(252-5*c*c):(146+5*c*c);
var isBad=!!badFlag[i];
var btn=mk('button','crt-tooth crt-t-'+row);
btn.type='button';
btn.setAttribute('data-tooth-index',String(i));
btn.setAttribute('data-tooth-state','idle');
btn.setAttribute('data-art','tooth');
btn.setAttribute('aria-label','이빨 '+(i+1)+'번');
btn.style.left=(x/400*100).toFixed(2)+'%';
btn.style.top=(y/340*100).toFixed(2)+'%';
var flip=mk('span','crt-tflip');
flip.appendChild(toothSvg(false));
btn.appendChild(flip);
teethEl.appendChild(btn);
teeth.push({bad:isBad,pressed:false,row:row,x:x,y:y});
teethButtons.push(btn);
}
}
function newRound(){
round++;
rootEl.setAttribute('data-round',String(round));
var n=MIN_TEETH+randInt(MAX_TEETH-MIN_TEETH+1);
var badN=MIN_BAD+randInt(MAX_BAD-MIN_BAD+1);
var pool=[],i;for(i=0;i<n;i++)pool.push(i);
var badFlag={};
for(i=0;i<badN;i++){var j=i+randInt(pool.length-i);var tmp=pool[i];pool[i]=pool[j];pool[j]=tmp;badFlag[pool[i]]=true;}
buildTeeth(n,badFlag);
pot=0;
showChoice(false);
setPhase('play');
updateHud();
}
function spawnSfx(text,kind,x,y,sub){
if(!fxEl)return;
var el=mk('div','crt-sfx crt-sfx-'+kind);
el.setAttribute('data-art','comic-sfx');
el.style.left=(x/400*100).toFixed(2)+'%';
el.style.top=(y/340*100).toFixed(2)+'%';
el.appendChild(mk('span','crt-sfx-t',text));
if(sub)el.appendChild(mk('span','crt-sfx-s',sub));
fxEl.appendChild(el);
later(function(){if(el.parentNode)el.parentNode.removeChild(el);},kind==='snap'?SFX_BIG_MS:SFX_GOOD_MS);
}
function doSnap(i){
setPhase('snap');showChoice(false);
lastVerdict='snap';lastIndex=i;
mistakes++;combo=0;
teeth[i].pressed=true;
teethButtons[i].setAttribute('data-tooth-state','chomped');
for(var k=0;k<teethButtons.length;k++)teethButtons[k].disabled=true;
var keep=Math.floor(pot/2);baseScore+=keep;pot=0;
rootEl.classList.add('crt-snap');
if(!reduceMotion)rootEl.classList.add('crt-shake');
spawnSfx('콰앙!','snap',200,168,keep>0?('+'+keep+'점만 지켰다!'):'');
sSnap();
updateHud();
later(function(){
if(!runningNow())return;
rootEl.classList.remove('crt-snap','crt-shake');
newRound();
},SNAP_MS);
}
function doBank(auto){
if(!runningNow())return;
if(phase!=='choice'&&!auto)return;
var gain=pot+(auto?CLEAR_BONUS:0);
baseScore+=gain;
clearedRounds++;
lastVerdict=auto?'clear':'bank';
pot=0;
setPhase('bank');showChoice(false);
spawnSfx(auto?'판 클리어!':'챙겼다!','clear',200,112,'+'+gain+'점');
sClear();
updateHud();
later(function(){
if(!runningNow()||phase!=='bank')return;
newRound();
},BANK_MS);
}
function drawAgain(){
if(!runningNow()||phase!=='choice')return;
lastVerdict='draw';
showChoice(false);
setPhase('play');
iA();tone({from:620,to:880,dur:0.07,type:'triangle',vol:0.1});
}
function pressTooth(i){
if(!runningNow()||phase!=='play')return;
var t=teeth[i];if(!t||t.pressed)return;
if(t.bad){doSnap(i);return;}
t.pressed=true;
pulled++;combo++;if(combo>maxCombo)maxCombo=combo;pot+=POT_PER_TOOTH;
lastVerdict='hit';lastIndex=i;
var btn=teethButtons[i];
btn.classList.add('crt-t-pressed');
btn.setAttribute('data-art','tooth-pressed');
btn.setAttribute('data-tooth-state','pressed');
btn.disabled=true;
spawnSfx('딱!','good',t.x,t.row==='low'?(t.y-16):(t.y+16));
sGood(combo);
bumpChip(cPot.el);
var left=0,k;
for(k=0;k<teeth.length;k++)if(!teeth[k].bad&&!teeth[k].pressed)left++;
if(left===0){updateHud();doBank(true);return;}
showChoice(true);
setPhase('choice');
updateHud();
}

/* ── 입력 ── */
function toothFromEvent(ev){
var n=ev.target;
while(n&&n!==teethEl){if(n.getAttribute&&n.getAttribute('data-tooth-index')!=null)return parseInt(n.getAttribute('data-tooth-index'),10);n=n.parentNode;}
return -1;
}
function onTeethClick(ev){
if(ev.button!=null&&ev.button!==0)return;
if(!runningNow()||phase!=='play')return;
var i=toothFromEvent(ev);
if(i<0||i>=teeth.length)return;
userActed=true;
pressTooth(i);
}
function onChoiceClick(ev){
if(!runningNow())return;
var n=ev.target;
while(n&&n!==choiceEl){if(n.getAttribute&&n.getAttribute('data-crt-choice'))break;n=n.parentNode;}
if(!n||n===choiceEl)return;
userActed=true;
var act=n.getAttribute('data-crt-choice');
if(act==='bank')doBank(false);
else if(act==='draw')drawAgain();
}
function onKey(e){
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
if(isType(e.target)||isType(document.activeElement))return;
var k=e.key;
if(!runningNow())return;
if(phase==='choice'){
if(k==='s'||k==='S'||k==='Escape'){if(e.preventDefault)e.preventDefault();userActed=true;doBank(false);return;}
if(k===' '||k==='Enter'||k==='Spacebar'){if(e.preventDefault)e.preventDefault();userActed=true;drawAgain();return;}
return;
}
if(phase!=='play')return;
if(!k||k.length!==1||k<'1'||k>'8')return;
e.preventDefault();
userActed=true;
var i=k.charCodeAt(0)-49;
if(i>=0&&i<teeth.length)pressTooth(i);
}
function onMute(ev){if(ev){ev.preventDefault();ev.stopPropagation();}if(destroyed)return;userActed=true;muted=!muted;muteBtn.textContent=muted?'🔇':'🔊';muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');muteBtn.setAttribute('aria-pressed',String(muted));if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.08});}if(muteBtn.blur)muteBtn.blur();}
function detach(){
document.removeEventListener('keydown',onKey,false);
teethEl.removeEventListener('click',onTeethClick,false);
choiceEl.removeEventListener('click',onChoiceClick,false);
muteBtn.removeEventListener('click',onMute,false);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT();
var left=dur-(t-startedAt);if(left<0)left=0;
barFill.style.width=(left/dur*100).toFixed(2)+'%';
bar.classList.toggle('crt-low',left<=Math.min(3000,dur*0.2));
if(left<=0){finish();return;}
rafId=raf(tick);
}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),combo:combo,maxCombo:maxCombo,pulled:pulled,clearedRounds:clearedRounds,mistakes:mistakes,rounds:round,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','crt-over');
var rc=mk('div','crt-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','crt-res-title',GNAME+' 결과'));
var scEl=mk('div','crt-res-score',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','crt-res-sum','최고 '+maxCombo+'콤보 · 챙긴 판 '+clearedRounds+'판 · 물림 '+mistakes+'번'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','crt-res-boost'+(rate?'':' crt-none'),'부스터 +'+pct+'%'));
rc.appendChild(mk('div','crt-res-note',th.hi+'점 이상 +6% · '+th.mid+'~'+(th.hi-1)+'점 +3% · '+(th.mid-1)+'점 이하 +0%'));
rc.appendChild(mk('div','crt-res-base','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','crt-res-etc','이빨 '+pulled+'개 뽑음 · 물림 '+mistakes+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
rootEl.classList.remove('crt-shake');
showChoice(false);
if(pot>0){baseScore+=pot;pot=0;}
setPhase('finished');
for(var k=0;k<teethButtons.length;k++)teethButtons[k].disabled=true;
var rate=boosterFor(baseScore,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
updateHud();
barFill.style.width='0%';
sFin();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[croc-tooth] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
if(!finished){showChoice(false);setPhase('stopped');}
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
removeStyleIfUnused();
phase='destroyed';
}
function getState(){
var live=runningNow();
var rate=boosterFor(baseScore,dur);
var tl=[],i,badCount=0,goodLeft=0;
for(i=0;i<teeth.length;i++){tl.push({index:i,bad:teeth[i].bad,pressed:teeth[i].pressed,row:teeth[i].row});if(teeth[i].bad)badCount++;else if(!teeth[i].pressed)goodLeft++;}
return{id:GID,phase:phase,running:live,locked:!(live&&phase==='play'),round:round,teethCount:teeth.length,badCount:badCount,goodLeft:goodLeft,teeth:tl,score:finished?finalScore:baseScore,baseScore:baseScore,pot:pot,combo:combo,maxCombo:maxCombo,pulled:pulled,clearedRounds:clearedRounds,mistakes:mistakes,boosterRate:rate,boosterTier:tierFor(rate),boostHi:th.hi,boostMid:th.mid,timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted,finished:finished,stopped:stopped,destroyed:destroyed,lastVerdict:lastVerdict,lastIndex:lastIndex};
}

teethEl.addEventListener('click',onTeethClick,false);
choiceEl.addEventListener('click',onChoiceClick,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
newRound();
updateHud();
barFill.style.width='100%';
rafId=raf(tick);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var CrocToothGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.CrocToothGame=CrocToothGame;
if(typeof module!=='undefined'&&module.exports)module.exports=CrocToothGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
