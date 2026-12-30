'use strict';
/*!
 * 딱 맞게 자르기! (paper-slice) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.PaperSliceGame = { id:'paper-slice', name:'✂️ 딱 맞게 자르기!', emoji:'✂️', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 1회
 *   (score, { score, baseScore, boosterRate, boosterTier, cuts, perfect, good, misses, maxCombo, durationMs })
 *   · stop()/destroy() 는 onFinish 없음 · destroy() 는 루트 DOM 제거
 * · v3.6.0: 가위 마커가 리본 띠(파스텔 4색 랜덤) 위를 0↔100% 왕복. 기준 편도 1.15초(왕복 2.3초), 라운드마다 +8% (상한 10초 1.8 · 30초 2.4 · 60초 3.0)
 * · v3.6.0: 목표 구역 PERFECT/GOOD 중심이 왼쪽(26%)·가운데(50%)·오른쪽(74%) 중 매 판 랜덤 · 시작 위치(6~94%)와 방향(→/←)도 매 컷 랜덤(구역 근처는 피해 시작) · 0.2초 뒤 이동 시작
 * · v3.6.0: 리본 띠 높이 약 1.75배(76→132px · 모바일 120px) · 가위 약 1.8배(56→100px · 모바일 92px)
 * · 판정: |x−zoneX| ≤ 6%p PERFECT +3점 · 6 < |x−zoneX| ≤ 15%p GOOD +1점(30초+ 라운드 5부터 ±13%p) · 그 밖 MISS 0점+리본 구겨짐+0.3초 대기
 * · 컷 연출 200ms(가위 닫힘 + 리본 분리 + 잘린 단면) → 다음 라운드(새 리본 색, 속도 상승) · 입력 잠금: 컷 200ms · MISS 300ms
 * · 콤보는 점수 가산 없음(GOOD 이상 연속 성공 횟수 maxCombo만 stats에 기록) · cuts = 탭한 횟수(perfect+good+misses)
 * · 부스터(10초 기준): 10점↑ +6% / 5~9점 +3% / 4점↓ +0% (30·60초 기준값 ×3·×6) · score = round(baseScore×(1+rate)), 0점→0
 * · 조작: 화면/게이지/[자르기] 버튼 클릭·탭, PC Space(주)·Enter(보조), e.repeat·입력 중 키 무시
 * · Web Audio 합성(싹둑·PERFECT 핑·뿌욱) + HUD 🔊/🔇(aria-pressed) · prefers-reduced-motion 대응
 */
(function(root){
'use strict';
var GID='paper-slice',GNAME='✂️ 딱 맞게 자르기!',GEMO='✂️';
var SATTR='data-qk-style',SVALUE='paper-slice',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,READY_MS=200,CUT_MS=200,MISS_MS=300,ONE_WAY_MS=1150;
var PERFECT_HALF=6,GOOD_HALF=15,GOOD_HALF_LONG=13,LONG_ROUND=5,SPEED_STEP=0.08;
var ZONE_POS=[26,50,74]; // v3.6.0: 자르기 목표 구역(왼쪽·가운데·오른쪽)을 매 판 랜덤
var RIBBON_COLORS=['#F7B7C8','#9FE0C8','#C9B8F0','#FFE08A'];
var TRACK_BG='#FFF6E5';
function capFor(dur){return dur>=60000?3.0:(dur>=30000?2.4:1.8);}
function goodHalfFor(dur,round){return(dur>=30000&&round>=LONG_ROUND)?GOOD_HALF_LONG:GOOD_HALF;}
function multFor(round,dur){var m=1+(round-1)*SPEED_STEP,c=capFor(dur);return m>c?c:m;}
function boostTh(dur){return{hi:Math.max(1,Math.round(10*dur/10000)),mid:Math.max(1,Math.round(5*dur/10000))};}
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

/* ── 인라인 SVG: 공예 가위(날 2개·손잡이 고리 2개·피벗 나사·열림/닫힘 2포즈) ── */
function buildScissors(){
var g=sv('svg',{class:'ps-scsv',viewBox:'0 0 64 72','aria-hidden':'true',focusable:'false'});
var a=sc(g,'g',{class:'ps-bl ps-bl-a'});
sc(a,'circle',{cx:44,cy:16,r:9,fill:'none',stroke:'#E8615A','stroke-width':6});
sc(a,'circle',{cx:44,cy:16,r:9,fill:'none',stroke:'#B8443E','stroke-width':1.5,opacity:'0.55'});
sc(a,'path',{d:'M32.5 40 L40 22',fill:'none',stroke:'#C9D1DA','stroke-width':6,'stroke-linecap':'round'});
sc(a,'path',{d:'M28.8 42 L35.2 42 L33.8 61 L32 70 L30.2 61 Z',fill:'#C9D1DA',stroke:'#8E9AA8','stroke-width':2,'stroke-linejoin':'round'});
sc(a,'line',{x1:31.3,y1:44,x2:31.5,y2:63,stroke:'#FFFFFF',opacity:'0.8','stroke-width':1.3,'stroke-linecap':'round'});
var b=sc(g,'g',{class:'ps-bl ps-bl-b'});
sc(b,'circle',{cx:20,cy:16,r:9,fill:'none',stroke:'#E8615A','stroke-width':6});
sc(b,'circle',{cx:20,cy:16,r:9,fill:'none',stroke:'#B8443E','stroke-width':1.5,opacity:'0.55'});
sc(b,'path',{d:'M31.5 40 L24 22',fill:'none',stroke:'#B4BEC9','stroke-width':6,'stroke-linecap':'round'});
sc(b,'path',{d:'M28.8 42 L35.2 42 L33.8 61 L32 70 L30.2 61 Z',fill:'#B4BEC9',stroke:'#8E9AA8','stroke-width':2,'stroke-linejoin':'round'});
sc(b,'line',{x1:31.3,y1:44,x2:31.5,y2:63,stroke:'#FFFFFF',opacity:'0.6','stroke-width':1.3,'stroke-linecap':'round'});
sc(g,'circle',{cx:32,cy:42,r:3.6,fill:'#8E9AA8',stroke:'#5A4633','stroke-width':1.3});
sc(g,'circle',{cx:31.2,cy:41.2,r:1.2,fill:'#FFFFFF',opacity:'0.8'});
return g;
}
/* ── 인라인 SVG: 리본 띠 물결(핑킹) 커트 노치 ── */
function buildNotch(top){
var g=sv('svg',{class:'ps-notch '+(top?'ps-notch-t':'ps-notch-b'),viewBox:'0 0 400 16',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
var d='M0 0 L400 0',i;
for(i=40;i>=0;i--)d+=' L'+(i*10)+' '+(i%2?13:3);
d+=' Z';
sc(g,'path',{d:d,fill:TRACK_BG});
return g;
}
/* ── 인라인 SVG: 리본 스풀 · 테이프 롤 (포장 작업대 소품) ── */
function buildSpool(){
var g=sv('svg',{class:'ps-prop ps-spool',viewBox:'0 0 120 110','aria-hidden':'true',focusable:'false'});
sc(g,'ellipse',{cx:60,cy:100,rx:44,ry:8,fill:'#5A4633',opacity:'0.16'});
sc(g,'rect',{x:28,y:38,width:64,height:48,rx:8,fill:'#C9B8F0'});
var i;for(i=0;i<4;i++)sc(g,'line',{x1:30,y1:46+i*11,x2:90,y2:46+i*11,stroke:'#FFFFFF',opacity:'0.55','stroke-width':3,'stroke-linecap':'round'});
sc(g,'ellipse',{cx:26,cy:62,rx:13,ry:29,fill:'#D9B384',stroke:'#A97B4F','stroke-width':3});
sc(g,'ellipse',{cx:94,cy:62,rx:13,ry:29,fill:'#C89B6A',stroke:'#8F653E','stroke-width':3});
sc(g,'ellipse',{cx:94,cy:62,rx:4.5,ry:11,fill:'#8F653E'});
sc(g,'path',{d:'M22 86 C42 102 74 102 96 86',fill:'none',stroke:'#C9B8F0','stroke-width':5,'stroke-linecap':'round'});
return g;
}
function buildTape(){
var g=sv('svg',{class:'ps-prop ps-tape',viewBox:'0 0 120 120','aria-hidden':'true',focusable:'false'});
sc(g,'ellipse',{cx:60,cy:110,rx:46,ry:8,fill:'#5A4633',opacity:'0.16'});
sc(g,'circle',{cx:60,cy:60,r:50,fill:'#FFF1DC',stroke:'#E4CBA5','stroke-width':3});
sc(g,'circle',{cx:60,cy:60,r:37,fill:'none',stroke:'#F7B7C8','stroke-width':11,'stroke-dasharray':'7 5'});
sc(g,'circle',{cx:60,cy:60,r:24,fill:'none',stroke:'#E4CBA5','stroke-width':2});
sc(g,'circle',{cx:60,cy:60,r:13,fill:'#C89B6A',stroke:'#A97B4F','stroke-width':3});
sc(g,'path',{d:'M108 52 C118 58 118 70 108 76 L112 64 Z',fill:'#FFF1DC',stroke:'#E4CBA5','stroke-width':2.4,'stroke-linejoin':'round'});
return g;
}

var CSS_TEXT=`.ps,.ps *,.ps *::before,.ps *::after{box-sizing:border-box}
.ps{--jf:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;--gh:132px;--sc:100px;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);padding-bottom:calc(clamp(6px,1.4vw,14px) + env(safe-area-inset-bottom,0px));color:#5A4633;font-family:var(--jf);line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:linear-gradient(180deg,#F9ECDA 0%,#F5E6CF 55%,#EED9BC 100%)}
.ps-mat{position:absolute;inset:clamp(3px,1.1vw,11px);z-index:0;border-radius:30px;background-color:#C89B6A;background-image:radial-gradient(rgba(169,123,79,.4) 1.1px,transparent 1.3px),repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 6px,transparent 6px 16px);background-size:22px 22px,auto;border:5px solid #A97B4F;box-shadow:inset 0 0 0 3px #D9B384,inset 0 8px 22px rgba(90,70,51,.28);pointer-events:none}
.ps-prop{position:absolute;display:block;height:auto;pointer-events:none;opacity:.96}
.ps-spool{left:clamp(8px,2.6vw,56px);bottom:clamp(8px,2.6vh,54px);width:clamp(50px,9vw,118px)}
.ps-tape{right:clamp(8px,2.6vw,56px);top:clamp(8px,2.6vh,54px);width:clamp(46px,8vw,100px)}
.ps-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(7px,1.5vh,13px);padding:clamp(9px,1.7vh,15px) clamp(9px,2.4vw,15px) clamp(11px,1.9vh,16px);border-radius:26px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#FFFBF3 0%,#FFF4E2 100%);box-shadow:0 12px 28px rgba(90,70,51,.3),inset 0 1px 0 #FFFFFF}
.ps-hud{display:flex;flex-direction:column;gap:clamp(4px,.9vh,7px)}
.ps-hudrow{display:flex;align-items:center;gap:8px}
.ps-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.ps-lab{font-size:clamp(12px,1.7vh,15px);font-weight:700;color:#8A6A48;letter-spacing:.02em}
.ps-scorev{font-size:clamp(24px,3.8vh,34px);font-weight:900;color:#5A4633;line-height:1}
.ps-mute{flex:0 0 auto;width:44px;height:44px;border-radius:50%;border:2px solid #E4CBA5;background:#FFF6E5;color:#5A4633;font-size:20px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 #E4CBA5}
.ps-mute:active{transform:translateY(1px)}
.ps-time{position:relative;height:12px;border-radius:999px;background:#EAD3AC;overflow:hidden;box-shadow:inset 0 1px 2px rgba(90,70,51,.25)}
.ps-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#F2B705,#F7C948)}
.ps-time.ps-low .ps-timefill{background:linear-gradient(90deg,#E8615A,#F08A6C)}
.ps-judge{height:clamp(40px,6.6vh,52px);display:flex;align-items:center;justify-content:center;gap:8px;font-size:clamp(18px,3.1vh,24px);font-weight:900;color:#8A6A48;letter-spacing:.01em;text-align:center;white-space:nowrap}
.ps-jpts{font-size:.62em;padding:2px 9px;border-radius:999px;background:rgba(90,70,51,.1);color:#5A4633;display:none}
.ps-judge.ps-judge-perfect{color:#B47900;font-size:clamp(26px,4.5vh,36px)}
.ps-judge.ps-judge-good{color:#2F7A46;font-size:clamp(24px,4vh,32px)}
.ps-judge.ps-judge-miss{color:#C2453C;font-size:clamp(24px,4vh,32px)}
.ps-judge.ps-judge-perfect .ps-jpts,.ps-judge.ps-judge-good .ps-jpts,.ps-judge.ps-judge-miss .ps-jpts{display:inline-block}
.ps-judge.ps-judge-perfect .ps-jpts{background:rgba(242,183,5,.35)}
.ps-judge.ps-judge-good .ps-jpts{background:rgba(76,154,94,.22)}
.ps-judge.ps-judge-miss .ps-jpts{background:rgba(232,97,90,.22)}
.ps-judge.ps-pop{animation:ps-pop 180ms ease-out}
@keyframes ps-pop{0%{transform:scale(.82)}60%{transform:scale(1.1)}100%{transform:scale(1)}}
.ps-gauge{--x:0%;position:relative;width:100%;max-width:420px;height:var(--gh);margin:8px auto 0;border-radius:16px;background:#FFF6E5;box-shadow:0 4px 0 #DCC19B,inset 0 2px 6px rgba(90,70,51,.2);cursor:pointer}
.ps-half{position:absolute;inset:0;border-radius:14px;overflow:hidden;transition:transform 90ms ease-out;will-change:transform}
.ps-rib{position:absolute;inset:0;background-color:var(--rb,#F7B7C8);background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.42) 0 4px,rgba(255,255,255,0) 4px 13px),repeating-linear-gradient(-45deg,rgba(90,70,51,.08) 0 2px,rgba(90,70,51,0) 2px 15px);transition:background-color .15s}
.ps-zone{position:absolute;top:0;bottom:0}
.ps-zgood{left:calc(var(--tx,50%) - var(--ghalf,15%));width:calc(var(--ghalf,15%) * 2);background:repeating-linear-gradient(45deg,rgba(255,255,255,.5) 0 2px,transparent 2px 9px),rgba(76,154,94,.86);box-shadow:inset 0 0 0 2px rgba(255,255,255,.72)}
.ps-zperf{left:calc(var(--tx,50%) - 6%);width:12%;background:repeating-linear-gradient(45deg,rgba(255,255,255,.85) 0 2px,transparent 2px 7px),repeating-linear-gradient(-45deg,rgba(90,70,51,.36) 0 2px,transparent 2px 7px),rgba(242,183,5,.94);box-shadow:inset 0 0 0 2px rgba(255,255,255,.88)}
.ps-notch{position:absolute;left:0;width:100%;height:clamp(5px,1vh,8px);display:block;pointer-events:none}
.ps-notch-t{top:0}
.ps-notch-b{bottom:0;transform:scaleY(-1)}
.ps-cutline{position:absolute;top:2px;bottom:2px;left:var(--x);width:5px;transform:translateX(-50%);border-radius:3px;background:repeating-linear-gradient(0deg,#FFFFFF 0 4px,rgba(90,70,51,.55) 4px 8px);box-shadow:0 0 10px rgba(255,255,255,.95);opacity:0;pointer-events:none;z-index:3}
.ps-gauge.ps-cut .ps-cutline{opacity:1}
.ps-gauge.ps-cut .ps-ha{transform:translateX(-9px)}
.ps-gauge.ps-cut .ps-hb{transform:translateX(9px)}
.ps-labels{position:absolute;inset:0;z-index:4;pointer-events:none}
.ps-zlab{position:absolute;top:74%;transform:translate(-50%,-50%);font-weight:900;white-space:nowrap}
.ps-zlab-perf{left:50%;top:48%;font-size:clamp(7.5px,2.1vw,9.5px);padding:1px 3px;border-radius:4px;background:rgba(255,255,255,.8);color:#5A4633;letter-spacing:0;text-shadow:none}
.ps-zlab-good{top:82%;font-size:clamp(7px,1.9vw,9px);color:#FFFFFF;letter-spacing:.01em;text-shadow:0 1px 2px rgba(31,77,46,.9)}
.ps-marker{position:absolute;left:var(--x);top:50%;width:var(--sc);height:calc(var(--sc) * 1.125);transform:translate(-50%,-82%);z-index:5;pointer-events:none;will-change:left}
.ps-scsv{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 3px rgba(90,70,51,.35))}
.ps-bl{transform-box:view-box;transform-origin:32px 42px;transition:transform 70ms ease-out}
.ps-bl-a{transform:rotate(12deg)}
.ps-bl-b{transform:rotate(-12deg)}
.ps-gauge.ps-cut .ps-bl-a{transform:rotate(0deg)}
.ps-gauge.ps-cut .ps-bl-b{transform:rotate(0deg)}
.ps-gauge.ps-cut .ps-scsv{animation:ps-snip 140ms ease-out}
@keyframes ps-snip{0%{transform:translateY(0) scale(1)}45%{transform:translateY(3px) scale(1.08,.95)}100%{transform:translateY(0) scale(1)}}
.ps-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:visible}
.ps-spk{position:absolute;left:var(--x);top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:#FFE58A;box-shadow:0 0 9px #F2B705,0 0 3px #FFFFFF;animation:ps-spark 520ms ease-out forwards;pointer-events:none}
.ps-spk.ps-spk-w{background:#FFFFFF;box-shadow:0 0 9px #FFFFFF}
@keyframes ps-spark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--dx,0px),var(--dy,0px)) scale(.3);opacity:0}}
.ps-gauge::after{content:"";position:absolute;inset:0;border-radius:14px;pointer-events:none;opacity:0;background:repeating-linear-gradient(115deg,rgba(90,70,51,.3) 0 3px,transparent 3px 12px),repeating-linear-gradient(-70deg,rgba(255,255,255,.35) 0 2px,transparent 2px 10px),rgba(90,70,51,.15);z-index:2}
.ps-gauge.ps-crumple::after{opacity:1}
.ps-gauge.ps-crumple .ps-ha{animation:ps-crumple 300ms ease-out}
.ps-gauge.ps-crumple .ps-hb{animation:ps-crumple 300ms ease-out reverse}
@keyframes ps-crumple{0%{transform:scale(1) rotate(0)}30%{transform:scale(.965,.82) rotate(-1deg) skewX(3deg)}65%{transform:scale(1.02,.93) rotate(.8deg) skewX(-2deg)}100%{transform:scale(1,.9) rotate(0) skewX(0)}}
.ps-actions{display:flex;justify-content:center}
.ps-cutbtn{position:relative;width:100%;max-width:420px;height:76px;border-radius:22px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#F7C633 0%,#F2B705 55%,#DDA200 100%);color:#4A3410;font-family:inherit;font-weight:900;font-size:clamp(22px,3.3vh,28px);letter-spacing:.02em;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;box-shadow:0 5px 0 #B98800,0 8px 16px rgba(90,70,51,.25);touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.ps-cutbtn:active{transform:translateY(3px);box-shadow:0 2px 0 #B98800}
.ps-cutbtn:focus-visible{outline:3px solid #5A4633;outline-offset:2px}
.ps-key{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-family:inherit;font-size:12px;font-weight:700;padding:4px 8px;border-radius:8px;background:rgba(255,255,255,.72);color:#7A5A12;border:1px solid rgba(122,90,18,.25);box-shadow:0 1px 0 rgba(122,90,18,.3)}
.ps-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(90,70,51,.42)}
.ps-res{width:min(100%,400px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:clamp(4px,1vh,8px);padding:clamp(14px,2.4vh,22px) clamp(12px,3vw,20px);border-radius:24px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#FFFBF3,#FFF1DC);box-shadow:0 14px 34px rgba(60,40,20,.35);text-align:center;animation:ps-rise 220ms ease-out}
@keyframes ps-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}
.ps-restitle{font-size:clamp(15px,2.2vh,18px);font-weight:900;color:#8A6A48}
.ps-resscore{font-size:clamp(46px,9vh,64px);font-weight:900;color:#5A4633;line-height:1}
.ps-resscore small{font-size:.36em;margin-left:4px;color:#8A6A48}
.ps-ressum{font-size:clamp(14px,2.1vh,17px);font-weight:800;color:#5A4633}
.ps-resboost{display:inline-block;padding:5px 14px;border-radius:999px;font-size:clamp(14px,2vh,17px);font-weight:900;background:#F2B705;color:#4A3410;box-shadow:0 2px 0 #C49100}
.ps-resboost.ps-none{background:#EAD3AC;color:#8A6A48;box-shadow:0 2px 0 #CDB490}
.ps-resnote{font-size:clamp(11px,1.6vh,13px);color:#8A6A48}
.ps-resbase{font-size:clamp(12px,1.8vh,14px);font-weight:700;color:#5A4633}
.ps-resetc{font-size:clamp(11px,1.6vh,13px);color:#8A6A48}
@media (min-width:768px) and (max-width:1180px) and (orientation:landscape){.ps-card{width:min(100%,600px)}.ps-gauge,.ps-cutbtn{max-width:560px}}
@media (max-width:560px){.ps{--gh:120px;--sc:92px}.ps-cutbtn{height:84px;min-height:80px}.ps-key{display:none}.ps-spool{width:clamp(44px,13vw,72px)}.ps-tape{width:clamp(40px,11vw,64px)}}
@media (hover:none){.ps-key{display:none}}
@media (prefers-reduced-motion:reduce){.ps-bl,.ps-half,.ps-rib{transition:none}.ps-gauge.ps-cut .ps-scsv{animation:none}.ps-gauge.ps-crumple .ps-ha{animation:none;transform:scaleY(.9)}.ps-gauge.ps-crumple .ps-hb{animation:none;transform:scaleY(.9)}.ps-spk{display:none}.ps-judge.ps-pop{animation:none}.ps-res{animation:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,round:0,roundMult:1,x:0,goodHalf:GOOD_HALF,score:0,baseScore:0,perfect:0,good:0,misses:0,cuts:0,combo:0,maxCombo:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false,finished:false,stopped:true,destroyed:false,locked:false,lastVerdict:null};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[paper-slice] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='ready';
var round=1,roundMult=multFor(1,dur),goodHalf=goodHalfFor(dur,1),ribbonIdx=0,prevRibbon=-1;
var zoneX=50,posStart=0,moveDir=1; // v3.6.0: 목표 구역 중심 · 매 판 시작 위치·방향 랜덤
var baseScore=0,finalScore=0,perfect=0,good=0,misses=0,cuts=0,combo=0,maxCombo=0;
var curX=0,cutX=0,lastVerdict=null;
var moveStart=0,startedAt=nowT();
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,noiseSeed=97531,overEl=null;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','ps');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','ready');
rootEl.setAttribute('data-round','1');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
var mat=mk('div','ps-mat');mat.setAttribute('aria-hidden','true');
mat.appendChild(buildSpool());mat.appendChild(buildTape());
rootEl.appendChild(mat);
var card=mk('div','ps-card');
var hud=mk('div','ps-hud');
var hudrow=mk('div','ps-hudrow');
var scoreBox=mk('div','ps-score');
scoreBox.appendChild(mk('span','ps-lab','점수'));
var scoreV=mk('b','ps-scorev','0');
scoreBox.appendChild(scoreV);
var muteBtn=mk('button','ps-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','ps-time');
var timeFill=mk('i','ps-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
card.appendChild(hud);
var judgeBox=mk('div','ps-judge');
judgeBox.setAttribute('role','status');judgeBox.setAttribute('aria-live','polite');
var judgeMain=mk('span','ps-jmain','딱 맞게 자르기!');
var judgePts=mk('span','ps-jpts','');
judgeBox.appendChild(judgeMain);judgeBox.appendChild(judgePts);
card.appendChild(judgeBox);
var gauge=mk('div','ps-gauge');
function buildHalf(cls){
var h=mk('div','ps-half '+cls);
h.appendChild(mk('div','ps-rib'));
h.appendChild(mk('div','ps-zone ps-zgood'));
h.appendChild(mk('div','ps-zone ps-zperf'));
h.appendChild(buildNotch(true));
h.appendChild(buildNotch(false));
return h;
}
var halfA=buildHalf('ps-ha'),halfB=buildHalf('ps-hb');
gauge.appendChild(halfA);gauge.appendChild(halfB);
gauge.appendChild(mk('div','ps-cutline'));
var labelsEl=mk('div','ps-labels');
var labL=mk('span','ps-zlab ps-zlab-good ps-gl','GOOD');
var labP=mk('span','ps-zlab ps-zlab-perf','PERFECT');
var labR=mk('span','ps-zlab ps-zlab-good ps-gr','GOOD');
labelsEl.appendChild(labL);labelsEl.appendChild(labP);labelsEl.appendChild(labR);
gauge.appendChild(labelsEl);
var fxEl=mk('div','ps-fx');
gauge.appendChild(fxEl);
var marker=mk('div','ps-marker');
marker.appendChild(buildScissors());
gauge.appendChild(marker);
card.appendChild(gauge);
var actions=mk('div','ps-actions');
var cutBtn=mk('button','ps-cutbtn');
cutBtn.type='button';
var btnTxt=mk('span','ps-btxt',GEMO+' 자르기');
cutBtn.appendChild(btnTxt);
cutBtn.appendChild(mk('kbd','ps-key','Space'));
actions.appendChild(cutBtn);
card.appendChild(actions);
rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function applyX(x){curX=x;gauge.style.setProperty('--x',x.toFixed(2)+'%');}
function applyRoundVars(){
gauge.style.setProperty('--rb',RIBBON_COLORS[ribbonIdx]);
gauge.style.setProperty('--ghalf',goodHalf+'%');
gauge.style.setProperty('--tx',zoneX+'%');
var l=(zoneX-(goodHalf+PERFECT_HALF)/2).toFixed(2)+'%',r=(zoneX+(goodHalf+PERFECT_HALF)/2).toFixed(2)+'%';
labL.style.left=l;labR.style.left=r;labP.style.left=zoneX+'%';
halfA.style.clipPath='none';halfB.style.clipPath='none';
}
function pickZone(){
var prev=zoneX,i=randInt(ZONE_POS.length),g=0;
while(ZONE_POS[i]===prev&&g++<6)i=(i+1+randInt(ZONE_POS.length-1))%ZONE_POS.length;
zoneX=ZONE_POS[i];
}
function pickStart(){
var g=0;
do{posStart=6+randInt(89);moveDir=Math.random()<0.5?1:-1;g++;}
while(g<12&&Math.abs(posStart-zoneX)<goodHalf+PERFECT_HALF+4);
}
function syncZoneAttrs(){
rootEl.setAttribute('data-zone',String(zoneX));
rootEl.setAttribute('data-start-x',String(posStart));
rootEl.setAttribute('data-dir',String(moveDir));
}
function pickRibbon(){
var i=randInt(RIBBON_COLORS.length);
if(i===prevRibbon)i=(i+1+randInt(RIBBON_COLORS.length-1))%RIBBON_COLORS.length;
prevRibbon=i;ribbonIdx=i;
}
function updateHud(){scoreV.textContent=String(baseScore);}
function posAt(t){
var el=t-moveStart;if(el<0)el=0;
var dist=el*(roundMult*100/ONE_WAY_MS);
var raw=posStart+moveDir*dist;
var p=((raw%200)+200)%200;
return p<=100?p:200-p;
}

/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var src=c.createBufferSource();src.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);src.connect(flt);flt.connect(gn);gn.connect(c.destination);src.start(t0);src.stop(t0+d+0.02);}catch(e){}}
function sCut(isPerfect){iA();nz(0.03,0.13,1900,0);tone({from:900,to:500,dur:0.08,type:'triangle',vol:0.14});if(isPerfect)tone({from:1046.5,dur:0.14,type:'triangle',vol:0.11,delay:0.03});}
function sMiss(){iA();tone({from:180,dur:0.15,type:'triangle',vol:0.14});}
function sFin(){iA();var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}

/* ── 판정·연출 ── */
function showVerdict(kind,main,pts){
judgeMain.textContent=main;
judgePts.textContent=pts;
judgeBox.className='ps-judge ps-judge-'+kind;
judgeBox.setAttribute('data-verdict',kind);
void judgeBox.offsetWidth;
judgeBox.classList.add('ps-pop');
}
function sparkles(x){
if(reduceMotion)return;
var n=9,i;
for(i=0;i<n;i++){
var a=(i/n)*Math.PI*2+Math.random()*0.5,d=26+Math.random()*34;
var sp=mk('span','ps-spk'+(i%2?' ps-spk-w':''));
sp.style.left=x.toFixed(2)+'%';
sp.style.setProperty('--dx',Math.round(Math.cos(a)*d)+'px');
sp.style.setProperty('--dy',Math.round(Math.sin(a)*d-8)+'px');
fxEl.appendChild(sp);
}
later(function(){clear(fxEl);},520);
}
function snipSplit(x){
halfA.style.clipPath='inset(0 '+(100-x).toFixed(2)+'% 0 0)';
halfB.style.clipPath='inset(0 0 0 '+x.toFixed(2)+'%)';
gauge.classList.remove('ps-crumple');
gauge.classList.add('ps-cut');
}
function judge(x,t){
var dx=Math.abs(x-zoneX);dx=Math.round(dx*1e6)/1e6;
cutX=x;applyX(x);
clear(fxEl);
var res;
if(dx<=PERFECT_HALF)res='perfect';else if(dx<=goodHalf)res='good';else res='miss';
cuts++;lastVerdict=res;
if(res==='perfect'){
perfect++;baseScore+=3;combo++;if(combo>maxCombo)maxCombo=combo;
showVerdict('perfect','PERFECT!','+3점');
sCut(true);snipSplit(x);sparkles(x);
phase='cutting';rootEl.setAttribute('data-phase','cutting');
later(function(){if(runningNow()&&phase==='cutting')nextRound();},CUT_MS);
}else if(res==='good'){
good++;baseScore+=1;combo++;if(combo>maxCombo)maxCombo=combo;
showVerdict('good','GOOD','+1점');
sCut(false);snipSplit(x);
phase='cutting';rootEl.setAttribute('data-phase','cutting');
later(function(){if(runningNow()&&phase==='cutting')nextRound();},CUT_MS);
}else{
misses++;combo=0;
showVerdict('miss','MISS!','+0점');
sMiss();
gauge.classList.remove('ps-cut');
gauge.classList.add('ps-crumple');
phase='mishap';rootEl.setAttribute('data-phase','mishap');
later(function(){if(runningNow()&&phase==='mishap')nextRound();},MISS_MS);
}
updateHud();
}
function nextRound(){
if(!runningNow())return;
gauge.classList.remove('ps-cut','ps-crumple');
clear(fxEl);
round++;
roundMult=multFor(round,dur);
goodHalf=goodHalfFor(dur,round);
pickRibbon();pickZone();pickStart();applyRoundVars();syncZoneAttrs();
applyX(posStart);
rootEl.setAttribute('data-round',String(round));
phase='moving';rootEl.setAttribute('data-phase','moving');
moveStart=nowT();
}
function doCut(){
if(!runningNow())return;
var t=nowT();
if(t-startedAt>=dur){finish();return;}
var gr=gauge&&gauge.getBoundingClientRect?gauge.getBoundingClientRect():null;
if(!gr||!(gr.width>0))return;
if(phase==='ready'){judge(posStart,t);return;}
if(phase!=='moving')return;
judge(posAt(t),t);
}

/* ── 입력 ── */
function onClick(ev){
if(ev.button!=null&&ev.button!==0)return;
if(ev.target===muteBtn||(muteBtn.contains&&muteBtn.contains(ev.target)))return;
userActed=true;
doCut();
}
function onKey(e){
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
var k=e.key;
var isSpace=(k===' '||k==='Spacebar'||e.code==='Space'),isEnter=(k==='Enter'||e.code==='Enter');
if(!isSpace&&!isEnter)return;
if(isType(e.target)||isType(document.activeElement))return;
if(!runningNow())return;
e.preventDefault();
userActed=true;
doCut();
}
function onMute(ev){if(ev){ev.preventDefault();ev.stopPropagation();}if(destroyed)return;userActed=true;muted=!muted;muteBtn.textContent=muted?'🔇':'🔊';muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');muteBtn.setAttribute('aria-pressed',String(muted));if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.08});}if(muteBtn.blur)muteBtn.blur();}
function detach(){
document.removeEventListener('keydown',onKey,false);
rootEl.removeEventListener('click',onClick,false);
muteBtn.removeEventListener('click',onMute,false);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT();
var left=dur-(t-startedAt);if(left<0)left=0;
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
timeEl.classList.toggle('ps-low',left<=Math.min(3000,dur*0.2));
if(left<=0){finish();return;}
if(phase==='moving')applyX(posAt(t));
rafId=raf(tick);
}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),cuts:cuts,perfect:perfect,good:good,misses:misses,maxCombo:maxCombo,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','ps-over');
var rc=mk('div','ps-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','ps-restitle',GNAME+' 결과'));
var scEl=mk('div','ps-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','ps-ressum',finalScore+'점 · PERFECT '+perfect+' · GOOD '+good+' · 최고 '+maxCombo+'연속'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','ps-resboost'+(rate?'':' ps-none'),'부스터 +'+pct+'%'));
rc.appendChild(mk('div','ps-resnote',th.hi+'점 이상 +6% · '+th.mid+'~'+(th.hi-1)+'점 +3% · '+(th.mid-1)+'점 이하 +0%'));
rc.appendChild(mk('div','ps-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','ps-resetc','자른 횟수 '+cuts+'번 · 실수 '+misses+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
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
var rate=boosterFor(baseScore,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
timeFill.style.width='0%';
sFin();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[paper-slice] onFinish error:',err);}}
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
var live=runningNow();
var rate=boosterFor(baseScore,dur);
var x=(live&&phase==='moving')?posAt(nowT()):curX;
return{id:GID,phase:phase,running:live,round:round,roundMult:roundMult,goodHalf:goodHalf,zoneX:zoneX,startX:posStart,dir:moveDir,x:Math.round(x*100)/100,score:finished?finalScore:baseScore,baseScore:baseScore,perfect:perfect,good:good,misses:misses,cuts:cuts,combo:combo,maxCombo:maxCombo,boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted,finished:finished,stopped:stopped,destroyed:destroyed,locked:!(live&&(phase==='moving'||phase==='ready')),lastVerdict:lastVerdict};
}

rootEl.addEventListener('click',onClick,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
pickRibbon();pickZone();pickStart();applyRoundVars();syncZoneAttrs();
applyX(posStart);
timeFill.style.width='100%';
updateHud();
rafId=raf(tick);
later(function(){if(runningNow()&&phase==='ready'){phase='moving';rootEl.setAttribute('data-phase','moving');moveStart=nowT();}},READY_MS);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var PaperSliceGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.PaperSliceGame=PaperSliceGame;
if(typeof module!=='undefined'&&module.exports)module.exports=PaperSliceGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
