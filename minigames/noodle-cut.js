'use strict';
/*!
 * 🍜 면발 쭉! 젓가락 컷 (noodle-cut) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
 * window.NoodleCutGame = { id:'noodle-cut', name:'🍜 면발 쭉! 젓가락 컷', emoji:'🍜', start } · module.exports 동일 객체
 * CSS 접두사 ndl- · start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * durationMs 기본 10000 · 30000/60000 대응 · 비유효(누락·0 이하·NaN·Infinity·비숫자) → 10000 · onFinish 자연 종료 시 1회(stop/destroy 0회)
 * 흐름: 김 나는 냄비에서 젓가락이 면발 끝을 위로 쭉 들어 올린다. 면발 끝이 빨간 눈금선 구간을 지나는 순간 탭/클릭/Space·Enter로 「톡!」
 *   판정(|면발 끝 − 눈금선|): ±46ms 환산 거리 이내 PERFECT(+3 + 콤보 보너스 min(3, floor(콤보/3))) · ±135ms 환산 거리 이내 GOOD(+1) · 밖/놓침 MISS(콤보 0)
 *   라운드마다 눈금 위치 gy(150~310)·도달 시간 T(10초 0.74~1.05초) 랜덤 → 상승 속도 = (시작 430 − gy)/T 로 랜덤
 *   컷 연출 10초 340ms · 30초 300ms · 60초 280ms / MISS 리셋 10초 480ms · 30초 440ms · 60초 420ms / 시작 0.2초 입력 잠금
 * 부스터(10초): 성공(perfect+good) 6↑ +6% / 3~5 +3% / 2↓ 0% · 30초 18/9 · 60초 36/18 · score = round(baseScore×(1+rate)), 원점수 0→0
 * stats = { score, baseScore, boosterRate, boosterTier, cuts, perfect, good, misses, combo, maxCombo, durationMs } (cuts = 성공 컷 수=perfect+good, misses = 이른 탭+놓침)
 * 조작: 하단 [🥢 톡! 끊기] 버튼·화면 탭/클릭, PC Space/Enter · Web Audio 합성(톡·PERFECT 화음·MISS 둔탁) + HUD 🔊/🔇 · prefers-reduced-motion 대응
 * 아트: 따뜻한 포장마차 목판·수묵 일러스트(등불·노렌·냄비·수증기·젓가락·면발·붉은 눈금선·도장 판정 배지), data-art 부착
 */
(function(root){
'use strict';
var GID='noodle-cut',GNAME='🍜 면발 쭉! 젓가락 컷',GEMO='🍜',SATTR='data-qk-style',SVALUE='noodle-cut',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,INPUT_DELAY=200;
var VBW=360,VBH=520,START_Y=430,POT_Y=462,TIP_R=6.5;
var WAVE_AMP=12,WAVE_K=0.085,WAVE_STEP=9;
var PERFECT_MS=46,GOOD_MS=135,GY_MIN=150,GY_MAX=310;
var INK='#2B1B12';

/* ── duration별 설정 ── */
function cfgFor(dur){
if(dur>=60000)return{tMin:0.66,tMax:0.95,cutMs:280,missMs:420};
if(dur>=30000)return{tMin:0.70,tMax:1.00,cutMs:300,missMs:440};
return{tMin:0.74,tMax:1.05,cutMs:340,missMs:480};
}
function boostTh(dur){var k=dur/10000;return{hi:Math.max(1,Math.round(6*k)),mid:Math.max(1,Math.round(3*k))};}
function tierFor(r){return r>=0.06?'gold':(r>=0.03?'silver':'none');}

/* ── 공용 헬퍼 ── */
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}

/* ── 인라인 SVG: 수묵 배경(달·먹 언덕·풀 잎) ── */
function buildBackdrop(){
var g=sv('g',{class:'ndl-backdrop','data-art':'backdrop'});
sc(g,'circle',{cx:290,cy:102,r:48,fill:'#FFF3C4',opacity:'0.42'});
sc(g,'circle',{cx:290,cy:102,r:35,fill:'#FFF9DD',opacity:'0.5'});
sc(g,'path',{d:'M0 238 C 60 214 130 238 196 224 C 252 212 316 230 360 216 L360 296 L0 296 Z',fill:'#3A291A',opacity:'0.10'});
sc(g,'path',{d:'M0 270 C 70 254 150 272 224 260 C 284 250 330 264 360 256 L360 334 L0 334 Z',fill:'#3A291A',opacity:'0.08'});
sc(g,'path',{d:'M22 356 C 60 344 96 364 140 352',fill:'none',stroke:'#3A291A','stroke-width':5,'stroke-linecap':'round',opacity:'0.10'});
sc(g,'path',{d:'M236 374 C 276 362 310 380 344 368',fill:'none',stroke:'#3A291A','stroke-width':5,'stroke-linecap':'round',opacity:'0.10'});
sc(g,'path',{d:'M34 396 l 12 -22 l 10 22 Z M52 396 l 11 -26 l 10 26 Z M302 404 l 11 -24 l 9 24 Z',fill:'#2F4A2A',opacity:'0.16'});
return g;
}

/* ── 인라인 SVG: 노렌(포장마차 천막) ── */
function buildNoren(){
var g=sv('g',{'data-art':'noren'});
sc(g,'line',{x1:10,y1:12,x2:350,y2:12,stroke:'#3B2517','stroke-width':7,'stroke-linecap':'round'});
sc(g,'rect',{x:24,y:14,width:104,height:44,rx:4,fill:'#34495F',stroke:'#22303D','stroke-width':2});
sc(g,'path',{d:'M32 40 q 11 -10 22 0 t 22 0 t 22 0 t 22 0',fill:'none',stroke:'#E9D6AE','stroke-width':3,'stroke-linecap':'round',opacity:'0.75'});
sc(g,'rect',{x:136,y:14,width:100,height:44,rx:4,fill:'#3E5670',stroke:'#22303D','stroke-width':2});
sc(g,'circle',{cx:186,cy:30,r:11,fill:'none',stroke:'#F6E3B4','stroke-width':2.5});
sc(g,'path',{d:'M178 31 q 8 9 16 0',fill:'none',stroke:'#F6E3B4','stroke-width':2.5,'stroke-linecap':'round'});
sc(g,'path',{d:'M182 25 q 3 -5 0 -9 M190 25 q 3 -5 0 -9',fill:'none',stroke:'#F6E3B4','stroke-width':2,'stroke-linecap':'round',opacity:'0.8'});
sc(g,'rect',{x:244,y:14,width:106,height:44,rx:4,fill:'#34495F',stroke:'#22303D','stroke-width':2});
sc(g,'path',{d:'M252 40 q 11 -10 22 0 t 22 0 t 22 0 t 22 0',fill:'none',stroke:'#E9D6AE','stroke-width':3,'stroke-linecap':'round',opacity:'0.75'});
return g;
}

/* ── 인라인 SVG: 등불(따뜻한 주황/노랑 빛) ── */
function buildLantern(){
var g=sv('g',{class:'ndl-lantern','data-art':'lantern'});
sc(g,'line',{x1:56,y1:12,x2:56,y2:72,stroke:INK,'stroke-width':2.5});
sc(g,'circle',{class:'ndl-glow',cx:56,cy:118,r:76,fill:'#FFB347',opacity:'0.16'});
sc(g,'circle',{class:'ndl-glow2',cx:56,cy:118,r:48,fill:'#FFC56B',opacity:'0.2'});
sc(g,'rect',{x:40,y:72,width:32,height:9,rx:3,fill:'#3B2517'});
sc(g,'rect',{x:40,y:155,width:32,height:9,rx:3,fill:'#3B2517'});
sc(g,'ellipse',{cx:56,cy:118,rx:33,ry:39,fill:'#E5782C',stroke:'#7A3A12','stroke-width':3});
sc(g,'path',{d:'M24 104 q 32 10 64 0',fill:'none',stroke:'#FFD08A','stroke-width':2,opacity:'0.65'});
sc(g,'path',{d:'M24 132 q 32 10 64 0',fill:'none',stroke:'#C25A1B','stroke-width':2,opacity:'0.65'});
sc(g,'ellipse',{cx:56,cy:118,rx:13,ry:17,fill:'#FFE7A8',opacity:'0.6'});
sc(g,'line',{x1:56,y1:164,x2:56,y2:182,stroke:'#B3261E','stroke-width':3,'stroke-linecap':'round'});
return g;
}

/* ── 인라인 SVG: 나무 패찰(면·국수) ── */
function buildPlaque(){
var g=sv('g',{'data-art':'plaque'});
sc(g,'line',{x1:318,y1:12,x2:318,y2:58,stroke:INK,'stroke-width':2.5});
sc(g,'rect',{x:296,y:58,width:44,height:54,rx:6,fill:'#6B4426',stroke:INK,'stroke-width':2.5});
sc(g,'rect',{x:301,y:63,width:34,height:44,rx:4,fill:'none',stroke:'#D9A05B','stroke-width':1.5,opacity:'0.6'});
var t=sc(g,'text',{x:318,y:88,'text-anchor':'middle',class:'ndl-plaque-txt'});
t.textContent='면';
var s=sc(g,'text',{x:318,y:101,'text-anchor':'middle',class:'ndl-plaque-sub'});
s.textContent='국수';
return g;
}

/* ── 인라인 SVG: 냄비(뚝배기·육수·파·거품) ── */
function buildPot(){
var g=sv('g',{'data-art':'pot'});
sc(g,'ellipse',{cx:180,cy:513,rx:128,ry:5,fill:INK,opacity:'0.3'});
sc(g,'path',{d:'M66 466 C 38 466 34 500 64 504',fill:'none',stroke:'#3B2A22','stroke-width':8,'stroke-linecap':'round'});
sc(g,'path',{d:'M294 466 C 322 466 326 500 296 504',fill:'none',stroke:'#3B2A22','stroke-width':8,'stroke-linecap':'round'});
sc(g,'path',{d:'M60 458 C 62 498 104 518 180 518 C 256 518 298 498 300 458 Z',fill:'#3B2A22',stroke:'#1E120B','stroke-width':3,'stroke-linejoin':'round'});
sc(g,'path',{d:'M78 472 q 12 26 34 34',fill:'none',stroke:'#6A5240','stroke-width':4,'stroke-linecap':'round',opacity:'0.55'});
sc(g,'ellipse',{cx:180,cy:458,rx:122,ry:24,fill:'#5A4130',stroke:'#1E120B','stroke-width':3});
sc(g,'ellipse',{cx:180,cy:461,rx:104,ry:16,fill:'#C9762F',stroke:'#8B4A1C','stroke-width':2});
sc(g,'ellipse',{cx:158,cy:457,rx:40,ry:5,fill:'#E29A4E',opacity:'0.5'});
var gs=[[112,463,3.2],[238,465,3],[268,458,2.6],[92,459,2.4],[204,468,2.4]],i;
for(i=0;i<gs.length;i++)sc(g,'circle',{cx:gs[i][0],cy:gs[i][1],r:gs[i][2],fill:'#6FA84B'});
sc(g,'circle',{cx:146,cy:465,r:4,fill:'none',stroke:'#F4D08C','stroke-width':1.5,opacity:'0.7'});
sc(g,'circle',{cx:220,cy:460,r:3,fill:'none',stroke:'#F4D08C','stroke-width':1.5,opacity:'0.7'});
return g;
}

/* ── 인라인 SVG: 피어오르는 수증기(3줄기, CSS 애니메이션) ── */
function buildSteam(){
var g=sv('g',{class:'ndl-steam','data-art':'steam'});
var ds=['M150 442 C 140 422 160 410 150 390 C 144 378 150 366 156 356',
'M182 436 C 172 414 194 402 184 380 C 178 366 186 354 192 344',
'M214 442 C 204 424 224 412 214 392 C 208 380 214 370 220 360'];
for(var i=0;i<3;i++)sc(g,'path',{class:'ndl-st ndl-st'+(i+1),d:ds[i],fill:'none',stroke:'#FFF6E2','stroke-width':8,'stroke-linecap':'round'});
return g;
}

/* ── 인라인 SVG: 젓가락(오른쪽에서 비스듬히, 안쪽 그룹이 애니메이션 담당) ── */
function buildChopsticks(){
var g=sv('g',{class:'ndl-chop','data-art':'chopsticks'});
var gi=sv('g',{class:'ndl-chop-in'});
g.appendChild(gi);
sc(gi,'path',{d:'M358 -100 L188 -11 L192 -3 L360 -82 Z',fill:'#D08A45',stroke:'#4A2C14','stroke-width':2.4,'stroke-linejoin':'round'});
sc(gi,'path',{d:'M358 100 L188 11 L192 3 L360 82 Z',fill:'#C57E3B',stroke:'#4A2C14','stroke-width':2.4,'stroke-linejoin':'round'});
sc(gi,'line',{x1:330,y1:-82,x2:330,y2:-66,stroke:'#B3261E','stroke-width':4});
sc(gi,'line',{x1:330,y1:66,x2:330,y2:82,stroke:'#B3261E','stroke-width':4});
sc(gi,'line',{x1:348,y1:-86,x2:212,y2:-18,stroke:'#F2C48B','stroke-width':1.6,opacity:'0.8'});
sc(gi,'line',{x1:348,y1:86,x2:212,y2:18,stroke:'#F2C48B','stroke-width':1.6,opacity:'0.8'});
sc(gi,'path',{class:'ndl-nub',d:'M180 -2 q 7 10 0 20',fill:'none',stroke:'#6B4A1E','stroke-width':16,'stroke-linecap':'round'});
sc(gi,'path',{class:'ndl-nub',d:'M180 -2 q 7 10 0 20',fill:'none',stroke:'#F8E7AE','stroke-width':11.5,'stroke-linecap':'round'});
return g;
}

var CSS_TEXT=`.ndl-root,.ndl-root *,.ndl-root *::before,.ndl-root *::after{box-sizing:border-box}
.ndl-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);padding-bottom:calc(clamp(6px,1.4vw,14px) + env(safe-area-inset-bottom,0px));font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;line-height:1.15;color:#FFF1D6;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 80% at 50% 0%,#4A2E1B 0%,#2E1B0F 55%,#1E110A 100%)}
.ndl-frame{position:relative;display:flex;flex-direction:column;width:min(100%,480px);height:min(100%,800px);max-height:100%;overflow:hidden;border-radius:22px;border:4px solid #5C3A1E;background:repeating-linear-gradient(90deg,#B97C43 0 30px,#AD7039 30px 33px,#C08449 33px 62px);box-shadow:0 14px 34px rgba(0,0,0,.5),inset 0 0 0 2px rgba(255,226,168,.35),inset 0 0 60px rgba(92,58,30,.55)}
.ndl-hud{position:relative;display:flex;flex-direction:column;gap:5px;padding:clamp(8px,1.3vh,12px) clamp(10px,3vw,14px) 0}
.ndl-hudrow{display:flex;align-items:center;gap:6px}
.ndl-chip{display:flex;align-items:baseline;gap:4px;padding:5px 10px 6px;border-radius:999px;background:rgba(46,27,15,.74);border:2px solid rgba(255,214,140,.55);box-shadow:0 2px 0 rgba(30,17,10,.8);white-space:nowrap}
.ndl-chip.ndl-on{border-color:#FFD98A;background:#7A3A12}
.ndl-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#FFD98A}
.ndl-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#FFF6E2;font-variant-numeric:tabular-nums}
.ndl-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #FFD98A;background:#3A2415;color:#FFF1D6;font-family:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #1E110A}
.ndl-mute:active{transform:translateY(1px)}
.ndl-mute:focus-visible,.ndl-hitbtn:focus-visible{outline:3px solid #FFD98A;outline-offset:2px}
.ndl-time{position:relative;height:10px;border-radius:999px;background:rgba(30,17,10,.75);overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.5)}
.ndl-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#FFB347,#FFD98A)}
.ndl-time.ndl-low .ndl-timefill{background:linear-gradient(90deg,#E2574C,#F08A6C)}
.ndl-stagewrap{position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:flex-end;justify-content:center;padding:clamp(6px,1.2vh,10px) clamp(8px,2.2vw,12px) 0}
.ndl-stage{position:relative;width:100%;height:100%;min-height:0;border-radius:14px;overflow:hidden;background:radial-gradient(120% 95% at 50% 92%,#FFE9B8 0%,#F8DFA9 26%,#EDCE92 55%,#DDB06B 82%,#C99A58 100%);box-shadow:inset 0 0 0 3px #6E4726,inset 0 0 34px rgba(80,45,18,.45)}
.ndl-svg{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.ndl-lantern{transform-box:fill-box;transform-origin:50% 10%;animation:ndl-sway 3.4s ease-in-out infinite}
.ndl-glow{animation:ndl-flicker 2.2s ease-in-out infinite}
.ndl-glow2{animation:ndl-flicker 2.2s ease-in-out -0.7s infinite}
@keyframes ndl-sway{0%,100%{transform:rotate(-2.4deg)}50%{transform:rotate(2.4deg)}}
@keyframes ndl-flicker{0%,100%{opacity:.16}50%{opacity:.28}}
.ndl-plaque-txt{font-family:inherit;font-size:24px;font-weight:900;fill:#FFE9B8}
.ndl-plaque-sub{font-family:inherit;font-size:10px;font-weight:800;fill:#E0B26A;letter-spacing:.06em}
.ndl-st{transform-box:fill-box;transform-origin:50% 100%;animation:ndl-steam 2600ms ease-in-out infinite}
.ndl-st2{animation-delay:-900ms}
.ndl-st3{animation-delay:-1700ms}
@keyframes ndl-steam{0%{transform:translateY(12px) scale(.9);opacity:0}30%{opacity:.62}100%{transform:translateY(-60px) scale(1.28);opacity:0}}
.ndl-gband{fill:#D32F2F;fill-opacity:.15}
.ndl-pband{fill:#D32F2F;fill-opacity:.27}
.ndl-gedge{stroke:#B3261E;stroke-width:1.5;stroke-dasharray:6 5;stroke-opacity:.6}
.ndl-cline{fill:#C62828}
.ndl-gptr{fill:#C62828}
.ndl-glab{font-family:inherit;font-size:12px;font-weight:900;letter-spacing:.04em;fill:#9E1B16}
.ndl-glab-good{fill:#7E2A22;font-size:11px}
.ndl-gauge.ndl-gpulse{animation:ndl-gpulse 260ms ease-out}
@keyframes ndl-gpulse{0%{opacity:.3}100%{opacity:1}}
.ndl-n-ink{fill:none;stroke:#6B4A1E;stroke-width:16;stroke-linecap:round;stroke-linejoin:round}
.ndl-n-body{fill:none;stroke:#F8E7AE;stroke-width:11.5;stroke-linecap:round;stroke-linejoin:round}
.ndl-n-hi{fill:none;stroke:#FFFBEA;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
.ndl-tip{fill:#F8E7AE;stroke:#6B4A1E;stroke-width:2.5}
.ndl-nub{opacity:0}
.ndl-root.ndl-cut .ndl-nub{opacity:1}
.ndl-root.ndl-cut .ndl-noodle{animation:ndl-fall 320ms ease-in forwards}
.ndl-root.ndl-cut .ndl-chop-in{animation:ndl-jerk 280ms ease-out}
.ndl-root.ndl-missed .ndl-noodle{animation:ndl-slip 460ms ease-in forwards}
.ndl-root.ndl-missed .ndl-chop-in{animation:ndl-shake 300ms ease-in-out}
@keyframes ndl-fall{0%{transform:translateY(0);opacity:1}100%{transform:translateY(46px);opacity:0}}
@keyframes ndl-jerk{0%{transform:translateY(0)}30%{transform:translateY(-10px)}100%{transform:translateY(0)}}
@keyframes ndl-slip{0%{transform:translateY(0);opacity:1}60%{transform:translateY(34px);opacity:.7}100%{transform:translateY(52px);opacity:0}}
@keyframes ndl-shake{0%,100%{transform:translate(0,0)}25%{transform:translate(-5px,2px)}50%{transform:translate(4px,-2px)}75%{transform:translate(-3px,1px)}}
.ndl-crumb{animation:ndl-crumb 420ms ease-out forwards}
@keyframes ndl-crumb{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--ndl-dx,0px),var(--ndl-dy,0px)) scale(.4);opacity:0}}
.ndl-stamp{position:absolute;left:50%;top:6%;z-index:8;display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 16px 8px;border:4px solid #B3261E;border-radius:12px;background:rgba(255,246,228,.92);color:#B3261E;transform:translateX(-50%) rotate(-5deg);opacity:0;pointer-events:none;box-shadow:0 4px 0 rgba(120,20,14,.35);white-space:nowrap}
.ndl-stamp.ndl-stamp-on{opacity:1;animation:ndl-stamp 200ms ease-out}
@keyframes ndl-stamp{0%{transform:translateX(-50%) rotate(-5deg) scale(1.45);opacity:0}60%{transform:translateX(-50%) rotate(-5deg) scale(.94);opacity:1}100%{transform:translateX(-50%) rotate(-5deg) scale(1);opacity:1}}
.ndl-stamp-main{font-size:clamp(22px,3.6vh,30px);font-weight:900;letter-spacing:.04em;line-height:1}
.ndl-stamp-sub{font-size:clamp(12px,1.8vh,14px);font-weight:800;letter-spacing:.02em}
.ndl-stamp-perfect{border-style:double;border-width:6px;border-color:#C62828;color:#B3261E}
.ndl-stamp-good{border-color:#2E6B38;color:#1F5E2C}
.ndl-stamp-miss{border-color:#3E2C1E;color:#3E2C1E;background:rgba(222,204,174,.94)}
.ndl-controls{display:flex;flex-direction:column;align-items:center;gap:4px;padding:clamp(6px,1.1vh,10px) clamp(8px,2.2vw,12px) clamp(16px,2.6vh,24px)}
.ndl-hitbtn{position:relative;width:100%;max-width:420px;height:74px;border-radius:20px;border:3px solid #FFE9B8;background:linear-gradient(180deg,#F2933A 0%,#E0772C 55%,#C45F1E 100%);color:#FFF6E2;font-family:inherit;font-weight:900;font-size:clamp(22px,3.3vh,28px);letter-spacing:.02em;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;box-shadow:0 5px 0 #8E3F12,0 8px 16px rgba(0,0,0,.35);touch-action:manipulation;-webkit-tap-highlight-color:transparent;text-shadow:0 1px 0 rgba(110,45,10,.5)}
.ndl-hitbtn:active{transform:translateY(3px);box-shadow:0 2px 0 #8E3F12}
.ndl-key{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-family:inherit;font-size:12px;font-weight:700;padding:4px 8px;border-radius:8px;background:rgba(255,246,226,.82);color:#7A3A12;border:1px solid rgba(122,58,18,.3);box-shadow:0 1px 0 rgba(122,58,18,.35);text-shadow:none}
.ndl-hint{font-size:clamp(11px,1.6vh,13px);font-weight:700;color:#FFE6B0;text-shadow:0 1px 0 rgba(30,17,10,.6);text-align:center}
.ndl-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(30,17,10,.58)}
.ndl-res{width:min(100%,380px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:clamp(4px,0.9vh,8px);padding:clamp(14px,2.4vh,22px) clamp(12px,3vw,20px);border-radius:22px;border:3px solid #FFE9B8;background:linear-gradient(180deg,#FFF6E2,#F6E0B8);box-shadow:0 14px 34px rgba(0,0,0,.5);text-align:center;color:#3B2517;animation:ndl-rise 220ms ease-out}
@keyframes ndl-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}
.ndl-rtitle{font-size:clamp(15px,2.2vh,18px);font-weight:900;color:#7A5633}
.ndl-rscore{font-size:clamp(44px,8.4vh,62px);font-weight:900;line-height:1;color:#3B2517}
.ndl-rscore small{font-size:.36em;margin-left:4px;color:#7A5633}
.ndl-rbadge{display:inline-block;padding:5px 14px;border-radius:999px;font-size:clamp(14px,2vh,17px);font-weight:900;background:#E0772C;color:#FFF6E2;box-shadow:0 2px 0 #8E3F12}
.ndl-rbadge.ndl-none{background:#DCC5A0;color:#7A5633;box-shadow:0 2px 0 #BFA47C}
.ndl-rsum{font-weight:800;font-size:clamp(13px,2vh,16px);color:#3B2517}
.ndl-rnote{font-size:clamp(11px,1.6vh,13px);color:#7A5633}
.ndl-rdet{font-size:clamp(11px,1.6vh,13px);color:#7A5633}
@media (min-width:768px) and (max-width:1180px) and (orientation:landscape){.ndl-frame{width:min(100%,560px)}.ndl-hitbtn{max-width:500px}}
@media (max-width:560px){.ndl-hitbtn{height:84px;min-height:80px}.ndl-key{display:none}}
@media (hover:none){.ndl-key{display:none}}
@media (prefers-reduced-motion:reduce){.ndl-lantern,.ndl-glow,.ndl-glow2,.ndl-st,.ndl-gauge.ndl-gpulse,.ndl-stamp.ndl-stamp-on,.ndl-res{animation:none}.ndl-root.ndl-cut .ndl-noodle,.ndl-root.ndl-missed .ndl-noodle{animation:none;opacity:0}.ndl-root.ndl-cut .ndl-chop-in,.ndl-root.ndl-missed .ndl-chop-in{animation:none}.ndl-crumb{display:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,muted:false,round:0,gy:0,speed:0,tipY:0,dist:0,perfectHalf:0,goodHalf:0,score:0,baseScore:0,combo:0,maxCombo:0,cuts:0,perfect:0,good:0,misses:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,locked:true,lastVerdict:null};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[noodle-cut] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var cfg=cfgFor(dur),th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='rising';
var startedAt=nowT(),inputAt=startedAt+INPUT_DELAY,roundStartAt=startedAt;
var round=1,gy=200,speed=200,targetT=0.9,prevGy=-999,perfectHalf=10,goodHalf=30;
var lastTipY=START_Y,lastVerdict=null;
var baseScore=0,finalScore=0,perfect=0,good=0,misses=0,cuts=0,combo=0,maxCombo=0;
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,noiseSeed=97531,overEl=null,closeTimer=0;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','ndl-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','rising');
rootEl.setAttribute('data-round','1');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
var frame=mk('div','ndl-frame');

/* HUD */
var hud=mk('div','ndl-hud');
var hudrow=mk('div','ndl-hudrow');
var scoreChip=mk('div','ndl-chip');
scoreChip.appendChild(mk('span','ndl-lab','점수'));
var scoreV=mk('b','ndl-val','0');
scoreChip.appendChild(scoreV);
var comboChip=mk('div','ndl-chip ndl-combo');
comboChip.appendChild(mk('span','ndl-lab','콤보'));
var comboV=mk('b','ndl-val','0');
comboChip.appendChild(comboV);
var muteBtn=mk('button','ndl-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreChip);hudrow.appendChild(comboChip);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','ndl-time');
var timeFill=mk('i','ndl-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
frame.appendChild(hud);

/* 무대 */
var stageWrap=mk('div','ndl-stagewrap');
var stage=mk('div','ndl-stage');
var svgE=sv('svg',{class:'ndl-svg',viewBox:'0 0 '+VBW+' '+VBH,preserveAspectRatio:'xMidYMax meet','aria-hidden':'true',focusable:'false'});
svgE.appendChild(buildBackdrop());
svgE.appendChild(buildNoren());
svgE.appendChild(buildLantern());
svgE.appendChild(buildPlaque());
svgE.appendChild(buildPot());
svgE.appendChild(buildSteam());
/* 눈금선(빨간 선) 그룹 */
var gaugeG=sv('g',{class:'ndl-gauge','data-art':'cut-line'});
var gBand=sc(gaugeG,'rect',{class:'ndl-gband',x:12,width:336,y:0,height:0,rx:6});
var pBand=sc(gaugeG,'rect',{class:'ndl-pband',x:12,width:336,y:0,height:0,rx:4});
var gEdgeT=sc(gaugeG,'line',{class:'ndl-gedge',x1:4,x2:356,y1:0,y2:0});
var gEdgeB=sc(gaugeG,'line',{class:'ndl-gedge',x1:4,x2:356,y1:0,y2:0});
var cLine=sc(gaugeG,'rect',{class:'ndl-cline',x:0,width:360,y:0,height:5,rx:2.5});
var lPtr=sc(gaugeG,'path',{class:'ndl-gptr',d:''});
var rPtr=sc(gaugeG,'path',{class:'ndl-gptr',d:''});
var labPerf=sc(gaugeG,'text',{class:'ndl-glab ndl-glab-perf',x:24,y:0});
labPerf.textContent='PERFECT';
var labGood=sc(gaugeG,'text',{class:'ndl-glab ndl-glab-good',x:24,y:0});
labGood.textContent='GOOD';
svgE.appendChild(gaugeG);
/* 면발 */
var noodleG=sv('g',{class:'ndl-noodle','data-art':'noodle'});
var inkPath=sc(noodleG,'path',{class:'ndl-n-ink',d:''});
var bodyPath=sc(noodleG,'path',{class:'ndl-n-body',d:''});
var hiPath=sc(noodleG,'path',{class:'ndl-n-hi',d:''});
var tipDot=sc(noodleG,'circle',{class:'ndl-tip',cx:180,cy:START_Y,r:TIP_R});
svgE.appendChild(noodleG);
/* 젓가락 */
var chopG=buildChopsticks();
svgE.appendChild(chopG);
/* 파편 */
var fxG=sv('g',{class:'ndl-fx'});
svgE.appendChild(fxG);
stage.appendChild(svgE);
/* 도장 판정 배지 */
var stamp=mk('div','ndl-stamp');
stamp.setAttribute('data-art','cut-stamp');
stamp.setAttribute('role','status');
stamp.setAttribute('aria-live','polite');
var stampMain=mk('span','ndl-stamp-main','');
var stampSub=mk('span','ndl-stamp-sub','');
stamp.appendChild(stampMain);stamp.appendChild(stampSub);
stage.appendChild(stamp);
stageWrap.appendChild(stage);
frame.appendChild(stageWrap);

/* 조작부 */
var controls=mk('div','ndl-controls');
var hitBtn=mk('button','ndl-hitbtn');
hitBtn.type='button';
hitBtn.setAttribute('data-art','cut-button');
hitBtn.setAttribute('aria-label','톡! 면발 끊기');
hitBtn.appendChild(mk('span','ndl-btxt','🥢 톡! 끊기'));
var keyChip=mk('kbd','ndl-key','Space');keyChip.setAttribute('aria-hidden','true');hitBtn.appendChild(keyChip);
controls.appendChild(hitBtn);
controls.appendChild(mk('div','ndl-hint','면발 끝이 빨간 선 가운데에 올 때 톡!'));
frame.appendChild(controls);
rootEl.appendChild(frame);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

function buildNoodleD(tipY){
var parts='M180 '+tipY.toFixed(1),y=tipY;
while(y<POT_Y){
y+=WAVE_STEP;if(y>POT_Y)y=POT_Y;
parts+=' L'+(180+WAVE_AMP*Math.sin(WAVE_K*(y-tipY))).toFixed(1)+' '+y.toFixed(1);
}
return parts;
}
function applyTip(y){
lastTipY=y;
var d=buildNoodleD(y);
inkPath.setAttribute('d',d);bodyPath.setAttribute('d',d);hiPath.setAttribute('d',d);
tipDot.setAttribute('cy',y.toFixed(1));
chopG.setAttribute('transform','translate(0 '+y.toFixed(1)+')');
}
function layoutGauge(){
var ph=Math.max(perfectHalf,2.5),gh=Math.max(goodHalf,ph+1.5);
gBand.setAttribute('y',(gy-gh).toFixed(1));gBand.setAttribute('height',(2*gh).toFixed(1));
pBand.setAttribute('y',(gy-ph).toFixed(1));pBand.setAttribute('height',(2*ph).toFixed(1));
gEdgeT.setAttribute('y1',(gy-gh).toFixed(1));gEdgeT.setAttribute('y2',(gy-gh).toFixed(1));
gEdgeB.setAttribute('y1',(gy+gh).toFixed(1));gEdgeB.setAttribute('y2',(gy+gh).toFixed(1));
cLine.setAttribute('y',(gy-2.5).toFixed(1));
lPtr.setAttribute('d','M0 '+(gy-10).toFixed(1)+' L16 '+gy.toFixed(1)+' L0 '+(gy+10).toFixed(1)+' Z');
rPtr.setAttribute('d','M360 '+(gy-10).toFixed(1)+' L344 '+gy.toFixed(1)+' L360 '+(gy+10).toFixed(1)+' Z');
labPerf.setAttribute('y',(gy-ph-6).toFixed(1));
labGood.setAttribute('y',(gy+gh+14).toFixed(1));
}
function pickRound(){
var i;
for(i=0;i<6;i++){gy=GY_MIN+Math.random()*(GY_MAX-GY_MIN);if(Math.abs(gy-prevGy)>=28)break;}
prevGy=gy;
targetT=cfg.tMin+Math.random()*(cfg.tMax-cfg.tMin);
var dist=START_Y-gy;
speed=dist/targetT;
perfectHalf=speed*PERFECT_MS/1000;
goodHalf=speed*GOOD_MS/1000;
}
function tipAt(t){var el=(t-roundStartAt)/1000;if(el<0)el=0;var y=START_Y-speed*el;return y<0?0:y;}

function updateHud(){
scoreV.textContent=String(baseScore);
comboV.textContent=String(combo);
if(combo>=2)comboChip.classList.add('ndl-on');else comboChip.classList.remove('ndl-on');
}

/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var bs=c.createBufferSource();bs.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);bs.connect(flt);flt.connect(gn);gn.connect(c.destination);bs.start(t0);bs.stop(t0+d+0.02);}catch(e){}}
function sCut(isPerfect){iA();nz(0.035,0.14,2100,0);tone({from:980,to:420,dur:0.085,type:'triangle',vol:0.15});if(isPerfect){tone({from:1318.5,dur:0.16,type:'triangle',vol:0.12,delay:0.02});tone({from:1568,dur:0.16,type:'triangle',vol:0.1,delay:0.055});tone({from:2093,dur:0.2,type:'sine',vol:0.09,delay:0.09});}}
function sMiss(){iA();tone({from:160,to:70,dur:0.22,type:'sine',vol:0.18});nz(0.09,0.1,240,0.01);}
function sFin(){iA();var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}

/* ── 판정·연출 ── */
function showStamp(kind,main,sub){
stampMain.textContent=main;
stampSub.textContent=sub;
stamp.className='ndl-stamp ndl-stamp-'+kind;
stamp.setAttribute('data-verdict',kind);
void stamp.offsetWidth;
stamp.classList.add('ndl-stamp-on');
}
function cutFx(y){
rootEl.classList.remove('ndl-missed');
rootEl.classList.add('ndl-cut');
clear(fxG);
if(reduceMotion)return;
for(var i=0;i<8;i++){
var c=sc(fxG,'circle',{class:'ndl-crumb',cx:180,cy:y.toFixed(1),r:(1.8+Math.random()*2.8).toFixed(1),fill:i%2?'#F8E7AE':'#FFD98A',stroke:'#C9963C','stroke-width':'0.8'});
c.style.setProperty('--ndl-dx',Math.round((Math.random()-0.5)*130)+'px');
c.style.setProperty('--ndl-dy',Math.round(-16-Math.random()*76)+'px');
}
}
function missFx(){
rootEl.classList.remove('ndl-cut');
rootEl.classList.add('ndl-missed');
clear(fxG);
}
function missCore(d){
misses++;combo=0;lastVerdict='miss';
showStamp('miss','MISS',d<0?'놓쳤어요':'너무 빨라요');
sMiss();
missFx();
phase='missed';rootEl.setAttribute('data-phase','missed');
later(function(){if(runningNow()&&phase==='missed')nextRound();},cfg.missMs);
}
function judge(t){
var y=tipAt(t);
applyTip(y);
var d=y-gy,ad=Math.abs(d);
if(ad<=perfectHalf){
cuts++;perfect++;combo++;if(combo>maxCombo)maxCombo=combo;
var bonus=Math.min(3,Math.floor(combo/3)),gain=3+bonus;
baseScore+=gain;lastVerdict='perfect';
showStamp('perfect','PERFECT!','+'+gain);
sCut(true);cutFx(y);
phase='cutting';rootEl.setAttribute('data-phase','cutting');
later(function(){if(runningNow()&&phase==='cutting')nextRound();},cfg.cutMs);
}else if(ad<=goodHalf){
cuts++;good++;combo++;if(combo>maxCombo)maxCombo=combo;
baseScore+=1;lastVerdict='good';
showStamp('good','GOOD','+1');
sCut(false);cutFx(y);
phase='cutting';rootEl.setAttribute('data-phase','cutting');
later(function(){if(runningNow()&&phase==='cutting')nextRound();},cfg.cutMs);
}else{
missCore(d);
}
updateHud();
}
function nextRound(){
if(!runningNow())return;
rootEl.classList.remove('ndl-cut','ndl-missed');
stamp.classList.remove('ndl-stamp-on');
clear(fxG);
round++;
pickRound();
layoutGauge();
applyTip(START_Y);
rootEl.setAttribute('data-round',String(round));
roundStartAt=nowT();
phase='rising';rootEl.setAttribute('data-phase','rising');
gaugeG.classList.add('ndl-gpulse');
later(function(){if(gaugeG)gaugeG.classList.remove('ndl-gpulse');},280);
}
function doCut(){
if(!runningNow())return;
var t=nowT();
if(t-startedAt>=dur){finish();return;}
if(phase!=='rising')return;
if(t<inputAt)return;
judge(t);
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
var k=e.key,isSpace=(k===' '||k==='Spacebar'||e.code==='Space'),isEnter=(k==='Enter'||e.code==='Enter');
if(!isSpace&&!isEnter)return;
if(isType(e.target)||isType(document.activeElement))return;
if(e.target===hitBtn||e.target===muteBtn)return;
if(!runningNow())return;
if(e.preventDefault)e.preventDefault();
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
if(left<=Math.min(3000,dur*0.2))timeEl.classList.add('ndl-low');else timeEl.classList.remove('ndl-low');
if(left<=0){finish();return;}
if(phase==='rising'){
var y=tipAt(t);
if(y<gy-goodHalf){applyTip(y);missCore(y-gy);updateHud();}
else applyTip(y);
}
rafId=raf(tick);
}
function boosterFor(hits){return hits>=th.hi?0.06:(hits>=th.mid?0.03:0);}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),cuts:perfect+good,perfect:perfect,good:good,misses:misses,combo:combo,maxCombo:maxCombo,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','ndl-over');
var rc=mk('div','ndl-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','ndl-rtitle',GNAME+' 결과'));
var scEl=mk('div','ndl-rscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
var pct=Math.round(rate*100);
rc.appendChild(mk('div','ndl-rbadge'+(rate>0?'':' ndl-none'),'부스터 +'+pct+'%'));
rc.appendChild(mk('div','ndl-rsum',finalScore+'점 · PERFECT '+perfect+' · GOOD '+good+' · MISS '+misses+' · 최고 '+maxCombo+'콤보'));
rc.appendChild(mk('div','ndl-rnote','부스터 기준('+secLabel(dur)+'): 성공 '+th.hi+'개 이상 +6% · '+th.mid+'개 이상 +3%'));
rc.appendChild(mk('div','ndl-rdet','면발 성공 컷 '+cuts+'번 · 원점수 '+baseScore+'점'+(finalScore>baseScore?' · 부스터 +'+(finalScore-baseScore)+'점':'')));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function secLabel(ms){return Math.round(ms/1000)+'초';}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
phase='finished';rootEl.setAttribute('data-phase','finished');
var rate=boosterFor(perfect+good);
finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
scoreV.textContent=String(finalScore);
timeFill.style.width='0%';
sFin();
if(!closeTimer)closeTimer=setTimeout(function(){closeTimer=0;cA();},900);
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[noodle-cut] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed||finished)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();cA();
phase='stopped';rootEl.setAttribute('data-phase','stopped');
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(closeTimer){clearTimeout(closeTimer);closeTimer=0;}
clearTimers();
detach();cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
removeStyleIfUnused();
}
function getState(){
var live=runningNow(),t=nowT();
var tip=(live&&phase==='rising')?tipAt(t):lastTipY;
var hits=perfect+good,rate=boosterFor(hits);
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,muted:muted,
round:round,gy:Math.round(gy*100)/100,speed:Math.round(speed*100)/100,tipY:Math.round(tip*100)/100,dist:Math.round((tip-gy)*100)/100,
perfectHalf:Math.round(perfectHalf*100)/100,goodHalf:Math.round(goodHalf*100)/100,targetTMs:Math.round(targetT*1000),
score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,cuts:perfect+good,perfect:perfect,good:good,misses:misses,
boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(t-startedAt))):0,durationMs:dur,
locked:!(live&&phase==='rising'&&t>=inputAt),lastVerdict:lastVerdict};
}

/* ── 시작 ── */
rootEl.addEventListener('click',onClick,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
pickRound();
layoutGauge();
applyTip(START_Y);
timeFill.style.width='100%';
updateHud();
rafId=raf(tick);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var NoodleCutAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.NoodleCutGame=NoodleCutAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=NoodleCutAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
