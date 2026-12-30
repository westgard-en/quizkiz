/*!
 * 🕰️ 시계 바늘 찰칵! (clock-read) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG)
 * window.ClockReadGame = { id:'clock-read', name:'🕰️ 시계 바늘 찰칵!', emoji:'🕰️', start } · module.exports 동일 객체
 * CSS 접두사 clk- · keyPrefix z · start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * durationMs 기본 10000 · 30000/60000 · 비유효 → 10000 · onFinish 자연 종료 시 1회(stop/destroy 0회)
 * 흐름: 0.0초 민트 에나멜 아날로그 시계(1~12 숫자·60눈금·로즈골드 시침/분침) · 0.2초 입력 활성
 *   문제 1 = 정각(:00) · 문제 2 = 30분(:30) 튜토리얼 · 이후 랜덤(최근 2문제와 같은 시각 금지)
 *   10초: 라운드 4부터 :15/:45, 전환 350ms · 30초: 라운드 3부터, 300ms · 60초: 라운드 3부터, 260ms
 *   시침 각도 = (h%12)×30 + m×0.5 · 분침 각도 = m×6
 *   정답: 카드 「찰칵」 뒤집힘 + 강조 + 100 + (콤보-1)×20(상한 콤보 11, 최대 +200) → 다음 문제
 *   오답: 카드 흔들림 300ms + 실수+1 + 콤보 0 + 0.35초 잠금 → 그 카드 ✕ 비활성 후 같은 문제 재시도(맞히면 +100, 콤보 1부터)
 * 부스터(10초): 정답 4↑ +6% / 2~3 +3% / 1↓ 0% · 30초 12/6 · 60초 24/12 · score=round(base×(1+rate))
 * stats={ score, baseScore, boosterRate, boosterTier, problems, correct, misses, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='clock-read',GNAME='🕰️ 시계 바늘 찰칵!',GEMO='🕰️',SATTR='data-qk-style',SVALUE='clock-read',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,INPUT_DELAY=200,LOCK_MS=350,WRONG_SHAKE_MS=300;
var INK='#2E3B36';
var SIMPLE_MINS=[0,30],QUARTER_MINS=[0,15,30,45];
var MIN_POINT={0:'12',15:'3',30:'6',45:'9'};

var CSS_TEXT=`.clk,.clk *,.clk *::before,.clk *::after{box-sizing:border-box}
.clk{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#2E3B36;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#EEF5F1,#DAE6DF 58%,#C2D2C9)}
.clk-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,720px);max-height:100%;overflow:hidden;border-radius:24px;border:4px solid #6B4226;background:linear-gradient(180deg,#FFFDF7 0%,#F8F3E8 46%,#EFE8D9 100%);box-shadow:0 12px 28px #00000066,inset 0 0 0 2px #ffffffb0,inset 0 0 0 7px #DCE8E1,inset 0 0 0 9px #8FBFB255}
.clk-hud{position:relative;z-index:6;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.clk-chip{display:flex;align-items:baseline;gap:3px;padding:5px 8px 6px;border-radius:999px;background:#ffffffcc;border:2px solid #C9DAD2;box-shadow:0 2px 0 #C9DAD280;white-space:nowrap}
.clk-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#5F7A71}
.clk-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#2E3B36;font-variant-numeric:tabular-nums}
.clk-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #6B4226;background:radial-gradient(circle at 35% 28%,#FFFDF7,#E9F2ED 62%,#CFE0D8);box-shadow:0 3px 0 #A9BDB4,0 5px 9px #00000040;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.clk-mute:focus-visible,.clk-opt:focus-visible{outline:3px solid #C98A6B;outline-offset:2px}
.clk-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#D8E4DE;box-shadow:inset 0 2px 3px #9FB5AB66;overflow:hidden}
.clk-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#C98A6B,#8FBFB2 48%,#4FA893);transition:width .08s linear}
.clk-stage{position:relative;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:18px;overflow:hidden;background:linear-gradient(180deg,#FCFAF3 0%,#F4EFE3 50%,#E9E2D2 100%);box-shadow:inset 0 0 0 2px #ffffff90,inset 0 -8px 14px #B9A98A33;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:clamp(4px,1vh,10px) 8px clamp(6px,1.2vh,10px)}
.clk-stage::before{content:"";position:absolute;inset:0;background:radial-gradient(#8FBFB240 1.1px,transparent 1.4px) 0 0/16px 16px;opacity:.7;pointer-events:none}
.clk-halo{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:80%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#FFFFFFcc 0 36%,#CFEFE366 56%,transparent 73%);pointer-events:none}
.clk-shelf{position:absolute;left:0;right:0;bottom:0;height:19%;pointer-events:none;z-index:1}
.clk-shelf svg{display:block;width:100%;height:100%}
.clk-gear{position:absolute;z-index:1;pointer-events:none;filter:drop-shadow(0 2px 2px #00000022)}
.clk-gear svg{display:block;width:100%;height:100%;animation:clk-spin 16s linear infinite}
.clk-gearA{left:-22px;top:-18px;width:clamp(74px,13vh,96px);aspect-ratio:1;opacity:.9}
.clk-gearB{right:-8px;top:10px;width:clamp(44px,8vh,58px);aspect-ratio:1;opacity:.85}
.clk-gearB svg{animation:clk-spin 11s linear infinite reverse}
.clk-pend{position:absolute;left:3%;top:30%;width:clamp(22px,4.6vh,30px);aspect-ratio:40/120;z-index:1;pointer-events:none;transform-origin:50% 3%;animation:clk-swing 1.9s ease-in-out infinite alternate}
.clk-pend svg{display:block;width:100%;height:100%}
.clk-clockwrap{position:relative;z-index:2;width:min(78%,clamp(190px,44vh,300px));max-height:100%;aspect-ratio:1;flex:0 1 auto}
.clk-clock{position:absolute;inset:0;width:100%;height:100%;display:block;filter:drop-shadow(0 8px 12px #3A2A1F40)}
.clk-hand-h,.clk-hand-m{pointer-events:none}
.clk-verdict{position:absolute;left:50%;top:clamp(4px,1.4vh,10px);transform:translateX(-50%);z-index:8;padding:3px 12px 4px;border-radius:999px;font-size:clamp(11px,1.9vh,14px);font-weight:900;white-space:nowrap;opacity:0;pointer-events:none}
.clk-verdict.clk-good{opacity:1;background:#EAF6E4;border:2px solid #3F9E58;color:#23603A;box-shadow:0 2px 0 #3F9E5866}
.clk-verdict.clk-bad{opacity:1;background:#FDECEA;border:2px solid #C8553D;color:#8E2A26;box-shadow:0 2px 0 #C8553D55}
.clk-legend{position:relative;z-index:3;display:flex;align-items:center;gap:6px;margin-top:clamp(2px,.8vh,6px);padding:4px 10px 5px;border-radius:999px;background:#FFFDF7ee;border:1.5px solid #8FBFB2;box-shadow:0 2px 0 #8FBFB255;font-size:clamp(10px,1.55vh,12.5px);font-weight:800;color:#2E3B36;white-space:nowrap}
.clk-lg-h{display:inline-block;width:16px;height:5px;border-radius:3px;background:#C98A6B;box-shadow:0 0 0 1px #8E5A45}
.clk-lg-m{display:inline-block;width:22px;height:2.5px;border-radius:2px;background:#C98A6B;box-shadow:0 0 0 1px #8E5A45}
.clk-lg-dot{display:inline-block;width:3px;height:3px;border-radius:50%;background:#8FBFB2}
.clk-opts{position:relative;z-index:5;display:flex;gap:clamp(6px,1.8vw,9px);padding:8px clamp(8px,2.6vw,12px) 0;perspective:600px}
.clk-opt{position:relative;flex:1 1 0;min-width:0;height:clamp(88px,12.5vh,104px);padding:0;border-radius:18px;border:2.5px solid #6B4226;background:linear-gradient(180deg,#FFFDF7,#EDF4F0);box-shadow:0 4px 0 #A9BDB4,0 6px 12px #0000002e;font:inherit;color:#2E3B36;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform 80ms ease-out;-webkit-tap-highlight-color:transparent;overflow:visible}
.clk-opt:active{transform:translateY(2px)}
.clk-opt.clk-on{border-color:#3F9E58;box-shadow:0 0 0 3px #3F9E5855,0 4px 0 #2F7A44,0 6px 12px #0000002e;animation:clk-flip var(--clk-tr,350ms) ease-in-out both}
.clk-opt.clk-bad{filter:grayscale(.85);opacity:.5;cursor:default}
.clk-opt.clk-shake{animation:clk-shake 300ms ease-in-out both}
.clk-opt-num{position:absolute;left:-5px;top:-8px;z-index:4;min-width:26px;height:26px;padding:0 7px;border-radius:999px;background:#2E3B36;color:#FFFDF7;font-size:clamp(12px,1.9vh,14px);font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 #00000055;line-height:1}
.clk-opt-time{font-size:clamp(26px,4.3vh,34px);font-weight:900;letter-spacing:.01em;font-variant-numeric:tabular-nums;line-height:1;pointer-events:none}
.clk-opt-x{position:absolute;right:-5px;top:-8px;z-index:5;width:26px;height:26px;border-radius:50%;background:#C8553D;color:#FFFDF7;font-size:15px;font-weight:900;display:none;align-items:center;justify-content:center;box-shadow:0 2px 0 #00000044;line-height:1}
.clk-opt.clk-bad .clk-opt-x{display:flex}
.clk-foot{position:relative;z-index:2;text-align:center;font-size:clamp(9.5px,1.45vh,11.5px);font-weight:700;color:#5F7A71;padding:5px 8px 8px;letter-spacing:.01em}
.clk-spark{position:absolute;width:8px;height:8px;border-radius:50%;z-index:7;pointer-events:none;animation:clk-spark var(--clk-tr,350ms) ease-out both}
.clk-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#2E3B3699;animation:clk-fade .22s ease-out both}
.clk-res{width:min(100%,360px);padding:18px 16px 16px;border-radius:22px;border:3px solid #6B4226;background:linear-gradient(180deg,#FFFDF7 0%,#F5F0E3 60%,#E9F1EC 100%);box-shadow:0 14px 30px #00000055,inset 0 0 0 2px #ffffffaa;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.clk-rtitle{font-size:clamp(13px,2.2vh,16px);font-weight:900;color:#5F7A71}
.clk-rscore{font-size:clamp(34px,7vh,46px);font-weight:900;color:#2E3B36;line-height:1.05;font-variant-numeric:tabular-nums}
.clk-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#FFE7C4,#E9B98F);border:2px solid #C98A6B;color:#5A2E1C;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #C98A6B88}
.clk-rbadge.clk-none{background:linear-gradient(180deg,#EFEBE0,#DDD8C9);border-color:#A9A48F;color:#6B6650;box-shadow:0 2px 0 #A9A48F88}
.clk-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#2E3B36}
.clk-rnote{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#5F7A71}
.clk-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#5A6B64}
@keyframes clk-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes clk-swing{from{transform:rotate(-11deg)}to{transform:rotate(11deg)}}
@keyframes clk-flip{0%{transform:rotateX(0) scale(1)}45%{transform:rotateX(86deg) scale(1.04)}100%{transform:rotateX(0) scale(1)}}
@keyframes clk-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-1deg)}40%{transform:translateX(7px) rotate(1deg)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes clk-spark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--clk-dx,0px),var(--clk-dy,-28px)) scale(.3);opacity:0}}
@keyframes clk-fade{from{opacity:0}to{opacity:1}}
.clk[data-reduce="1"] .clk-gear svg,.clk[data-reduce="1"] .clk-pend{animation:none}
.clk[data-reduce="1"] .clk-opt.clk-on{animation:none}
.clk[data-reduce="1"] .clk-opt.clk-shake{animation:none}
.clk[data-reduce="1"] .clk-spark{display:none}
.clk[data-reduce="1"] .clk-over{animation:none}
.clk[data-reduce="1"] .clk-opt{transition:none}
@media (max-width:400px){.clk-legend{font-size:9.5px;gap:4px;padding:3px 8px 4px}.clk-verdict{font-size:11px}}
@media (max-height:640px){.clk-opts{padding-top:4px}.clk-opt{height:84px}}
@media (max-height:560px){.clk-foot{display:none}}`;

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k))n.setAttribute(k,a[k]);return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function secLabel(ms){return (Math.round(ms/100)/10)+'초';}
function shuffleArr(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function fmtTime(h,m){return h+':'+(m<10?'0':'')+m;}

/* ── 인라인 오리지널 SVG (스위스 민트 에나멜 시계 공방: 시계·선반·기어·진자) ── */
function arcD(r,a0,a1){
  var x0=120+r*Math.cos(a0*Math.PI/180),y0=120+r*Math.sin(a0*Math.PI/180);
  var x1=120+r*Math.cos(a1*Math.PI/180),y1=120+r*Math.sin(a1*Math.PI/180);
  return 'M'+x0.toFixed(1)+' '+y0.toFixed(1)+' A'+r+' '+r+' 0 '+((a1-a0)>180?1:0)+' 1 '+x1.toFixed(1)+' '+y1.toFixed(1);
}
function buildClock(){
  var s=sv('svg',{viewBox:'0 0 240 240',class:'clk-clock',role:'img','aria-label':'아날로그 시계'});
  /* 월넛 원목 테두리 */
  sc(s,'circle',{cx:120,cy:120,r:114,fill:'#6B4226'});
  sc(s,'circle',{cx:120,cy:120,r:110,fill:'#8C5B35'});
  var grains=[[-172,-128],[-118,-66],[-56,-4],[6,58],[70,124],[136,170]];
  for(var g=0;g<grains.length;g++)sc(s,'path',{d:arcD(106,grains[g][0],grains[g][1]),fill:'none',stroke:'#6B4226','stroke-width':1.8,'stroke-linecap':'round',opacity:'0.55'});
  /* 놋쇠 나사 4개 */
  for(var k=0;k<4;k++){
    var sa=(45+k*90)*Math.PI/180,sx=120+106*Math.cos(sa),sy=120+106*Math.sin(sa);
    sc(s,'circle',{cx:sx.toFixed(1),cy:sy.toFixed(1),r:3.8,fill:'#E2BE79',stroke:'#A9823F','stroke-width':1.3});
    sc(s,'line',{x1:(sx-2).toFixed(1),y1:(sy-1.2).toFixed(1),x2:(sx+2).toFixed(1),y2:(sy+1.2).toFixed(1),stroke:'#A9823F','stroke-width':1.1,'stroke-linecap':'round'});
  }
  /* 놋쇠 안쪽 링 + 에나멜 화이트 링 + 민트 문자판 */
  sc(s,'circle',{cx:120,cy:120,r:100,fill:'none',stroke:'#D9B26A','stroke-width':4});
  sc(s,'circle',{cx:120,cy:120,r:96,fill:'#FFFDF7'});
  sc(s,'circle',{cx:120,cy:120,r:96,fill:'none',stroke:'#E4D2AE','stroke-width':1.5});
  sc(s,'circle',{cx:120,cy:120,r:91,fill:'#A9DCCB'});
  sc(s,'circle',{cx:117,cy:116,r:88,fill:'#CFEFE3'});
  sc(s,'ellipse',{cx:100,cy:94,rx:56,ry:46,fill:'#E9F9F2',opacity:'0.5'});
  /* 60 눈금 (5분마다 굵은 눈금) */
  for(var i=0;i<60;i++){
    var major=(i%5===0);
    sc(s,'line',{x1:120,y1:32,x2:120,y2:major?42:37.5,stroke:INK,'stroke-width':major?3:1.3,'stroke-linecap':'round',opacity:major?'0.95':'0.55',transform:'rotate('+(i*6)+' 120 120)'});
  }
  /* 1~12 숫자 */
  for(var n=1;n<=12;n++){
    var na=(n*30-90)*Math.PI/180,tx=120+64*Math.cos(na),ty=120+64*Math.sin(na);
    var tn=sc(s,'text',{x:tx.toFixed(1),y:ty.toFixed(1),'text-anchor':'middle','dominant-baseline':'central','font-size':'18.5','font-weight':'800',fill:INK});
    tn.textContent=String(n);
  }
  /* 시침(짧고 굵음) */
  var hourG=sv('g',{class:'clk-hand-h'});
  sc(hourG,'path',{d:'M114.7 132 L114.7 85 Q120 71 125.3 85 L125.3 132 Z',fill:'#C98A6B',stroke:'#8E5A45','stroke-width':1.8,'stroke-linejoin':'round'});
  /* 분침(길고 가늘게) */
  var minG=sv('g',{class:'clk-hand-m'});
  sc(minG,'path',{d:'M118.1 136 L118.1 48 Q120 39 121.9 48 L121.9 136 Z',fill:'#C98A6B',stroke:'#8E5A45','stroke-width':1.3,'stroke-linejoin':'round'});
  s.appendChild(hourG);s.appendChild(minG);
  /* 중심 캡 */
  sc(s,'circle',{cx:120,cy:120,r:8.5,fill:'#C98A6B',stroke:'#8E5A45','stroke-width':2});
  sc(s,'circle',{cx:120,cy:120,r:3,fill:'#FFFDF7'});
  /* 유리 하이라이트 */
  sc(s,'path',{d:'M50 92 C60 62 86 42 118 35 C90 46 70 66 61 95 Z',fill:'#FFFFFF',opacity:'0.32'});
  sc(s,'circle',{cx:64,cy:112,r:4.5,fill:'#FFFFFF',opacity:'0.22'});
  return {svg:s,hourG:hourG,minG:minG};
}
function gearSvg(teeth,body,tooth,hole){
  var s=sv('svg',{viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});
  sc(s,'circle',{cx:50,cy:50,r:26,fill:'none',stroke:hole,'stroke-width':3,opacity:'0.55'});
  sc(s,'circle',{cx:50,cy:50,r:30,fill:body});
  for(var i=0;i<teeth;i++)sc(s,'rect',{x:46,y:9,width:8,height:16,rx:2.5,fill:tooth,transform:'rotate('+(i*360/teeth).toFixed(1)+' 50 50)'});
  sc(s,'circle',{cx:50,cy:50,r:11,fill:hole});
  sc(s,'circle',{cx:50,cy:50,r:4.5,fill:body});
  return s;
}
function pendSvg(){
  var s=sv('svg',{viewBox:'0 0 40 120','aria-hidden':'true',focusable:'false'});
  sc(s,'rect',{x:6,y:0,width:28,height:7,rx:3,fill:'#C98A6B',stroke:'#8E5A45','stroke-width':1.6});
  sc(s,'line',{x1:20,y1:7,x2:20,y2:88,stroke:'#C98A6B','stroke-width':3,'stroke-linecap':'round'});
  sc(s,'circle',{cx:20,cy:95,r:12,fill:'#C98A6B',stroke:'#8E5A45','stroke-width':2});
  sc(s,'circle',{cx:16,cy:91,r:3.2,fill:'#FFFDF7',opacity:'0.55'});
  return s;
}
function shelfSvg(){
  var s=sv('svg',{viewBox:'0 0 400 90',preserveAspectRatio:'xMidYMax slice','aria-hidden':'true',focusable:'false'});
  /* 선반 널판 */
  sc(s,'rect',{x:0,y:56,width:400,height:12,rx:2,fill:'#8FBFB2'});
  sc(s,'rect',{x:0,y:56,width:400,height:3,fill:'#B8D6CC'});
  sc(s,'rect',{x:0,y:68,width:400,height:22,fill:'#7FAFA2'});
  sc(s,'rect',{x:0,y:68,width:400,height:4,fill:'#6A9A8D',opacity:'0.7'});
  /* 에나멜 통 1 */
  sc(s,'rect',{x:34,y:30,width:34,height:26,rx:5,fill:'#FFFDF7',stroke:'#8FBFB2','stroke-width':2});
  sc(s,'rect',{x:34,y:30,width:34,height:8,rx:4,fill:'#A9DCCB',stroke:'#8FBFB2','stroke-width':2});
  sc(s,'circle',{cx:51,cy:46,r:5,fill:'#C98A6B'});
  /* 에나멜 통 2 */
  sc(s,'rect',{x:82,y:36,width:26,height:20,rx:4,fill:'#FFFDF7',stroke:'#8FBFB2','stroke-width':2});
  sc(s,'rect',{x:82,y:36,width:26,height:6,rx:3,fill:'#C98A6B'});
  /* 시침·분침 보관 병 */
  sc(s,'path',{d:'M150 56 L150 30 Q163 21 176 30 L176 56 Z',fill:'#E4F4EE',stroke:'#8FBFB2','stroke-width':2});
  sc(s,'rect',{x:148,y:23,width:30,height:7,rx:3,fill:'#6B4226'});
  sc(s,'line',{x1:157,y1:52,x2:157,y2:36,stroke:'#C98A6B','stroke-width':3.2,'stroke-linecap':'round'});
  sc(s,'line',{x1:166,y1:52,x2:166,y2:31,stroke:'#C98A6B','stroke-width':1.6,'stroke-linecap':'round'});
  /* 태엽 용수철 */
  sc(s,'path',{d:'M214 56 L214 48 L232 48 L232 40 L214 40 L214 32 L232 32 L232 26 L214 26',fill:'none',stroke:'#A9823F','stroke-width':3,'stroke-linejoin':'round','stroke-linecap':'round'});
  /* 선반 위 작은 기어 */
  sc(s,'circle',{cx:286,cy:42,r:13,fill:'#8FBFB2'});
  for(var i=0;i<10;i++)sc(s,'rect',{x:284.4,y:25,width:3.2,height:7,rx:1.2,fill:'#8FBFB2',transform:'rotate('+(i*36)+' 286 42)'});
  sc(s,'circle',{cx:286,cy:42,r:5,fill:'#F5EFE2'});
  /* 에나멜 통 3 */
  sc(s,'rect',{x:326,y:33,width:38,height:23,rx:5,fill:'#CFEFE3',stroke:'#8FBFB2','stroke-width':2});
  sc(s,'rect',{x:326,y:33,width:38,height:7,rx:4,fill:'#FFFDF7'});
  sc(s,'circle',{cx:345,cy:47,r:4,fill:'#2E3B36',opacity:'0.6'});
  return s;
}

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,problems:0,correct:0,misses:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none',round:0,canInput:false,current:null,lastGain:0};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[clock-read] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000;
  var boostHi=Math.max(1,Math.round(4*scale)),boostMid=Math.max(1,Math.round(2*scale));
  var transMs=dur>=60000?260:(dur>=30000?300:350);
  var quartersFrom=dur>=30000?3:4;
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var phase='play';
  var problems=0,correct=0,misses=0,combo=0,maxCombo=0,baseScore=0,finalScore=0,lastGain=0;
  var muted=false,finished=false,stopped=false,destroyed=false;
  var cur=null,options=[],answerIndex=0,disabled=[false,false,false];
  var recent=[];
  var activeAt=0,lockUntil=0;
  var timers=new Set(),rafId=0,actx=null,overEl=null;
  var startedAt=0,endAt=0;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped&&!finished)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','clk');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','play');
  rootEl.style.setProperty('--clk-tr',transMs+'ms');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','clk-card');

  var hud=mk('div','clk-hud');
  function chip(lab){var c=mk('div','clk-chip');c.appendChild(mk('span','clk-lab',lab));var v=mk('b','clk-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chCorrect=chip('정답');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chCorrect.el);
  var muteBtn=mk('button','clk-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','clk-bar');var barFill=mk('div','clk-bar-fill');barWrap.appendChild(barFill);

  var stage=mk('div','clk-stage');
  stage.appendChild(mk('span','clk-halo'));
  var shelf=mk('div','clk-shelf');shelf.appendChild(shelfSvg());stage.appendChild(shelf);
  var gearA=mk('div','clk-gear clk-gearA');gearA.appendChild(gearSvg(12,'#8FBFB2','#8FBFB2','#F5EFE2'));stage.appendChild(gearA);
  var gearB=mk('div','clk-gear clk-gearB');gearB.appendChild(gearSvg(10,'#C98A6B','#C98A6B','#F5EFE2'));stage.appendChild(gearB);
  var pend=mk('div','clk-pend');pend.appendChild(pendSvg());stage.appendChild(pend);

  var clockwrap=mk('div','clk-clockwrap');
  var clkObj=buildClock();var clockSvg=clkObj.svg,hourG=clkObj.hourG,minG=clkObj.minG;
  clockwrap.appendChild(clockSvg);
  stage.appendChild(clockwrap);

  var verdictEl=mk('div','clk-verdict','');
  verdictEl.setAttribute('role','status');
  verdictEl.setAttribute('aria-live','polite');
  stage.appendChild(verdictEl);

  var legend=mk('div','clk-legend');
  legend.setAttribute('role','note');
  legend.setAttribute('aria-label','짧고 굵은 바늘은 시, 길고 가는 바늘은 분');
  legend.appendChild(mk('span','clk-lg-h'));
  legend.appendChild(mk('span',null,'짧고 굵은 바늘=시'));
  legend.appendChild(mk('span','clk-lg-dot'));
  legend.appendChild(mk('span','clk-lg-m'));
  legend.appendChild(mk('span',null,'길고 가는 바늘=분'));
  stage.appendChild(legend);

  var optsWrap=mk('div','clk-opts');
  var optEls=[],optTimes=[];
  for(var oi=0;oi<3;oi++){
    (function(i){
      var b=mk('button','clk-opt');b.type='button';b.setAttribute('data-idx',String(i));
      b.appendChild(mk('span','clk-opt-num',String(i+1)));
      var te=mk('span','clk-opt-time','');
      b.appendChild(te);
      b.appendChild(mk('span','clk-opt-x','✕'));
      b.addEventListener('click',function(){select(i);},false);
      optsWrap.appendChild(b);
      optEls.push(b);optTimes.push(te);
    })(oi);
  }

  var foot=mk('div','clk-foot','1~3 키 또는 카드를 눌러요');

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(optsWrap);card.appendChild(foot);
  rootEl.appendChild(card);
  container.appendChild(rootEl);

  /* ── 사운드(Web Audio 합성) ── */
  function ac(){
    if(muted)return null;
    if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;try{actx=new AC();}catch(e){actx=null;return null;}}
    if(actx.state==='suspended'&&actx.resume){try{actx.resume();}catch(e){}}
    return actx;
  }
  function closeAudio(){if(actx){try{actx.close();}catch(e){}actx=null;}}
  function tone(freq,durMs,type,vol,delayMs,endFreq){
    var c=ac();if(!c)return;
    try{
      var t0=c.currentTime+(delayMs||0)/1000;
      var d=durMs/1000;
      var o=c.createOscillator(),g=c.createGain();
      o.type=type||'sine';o.frequency.setValueAtTime(freq,t0);
      if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
      g.gain.setValueAtTime(0.0001,t0);
      g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.006);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
      o.connect(g);g.connect(c.destination);
      o.start(t0);o.stop(t0+d+0.02);
    }catch(e){}
  }
  function sTick(){if(!actx||muted)return;tone(800,25,'triangle',0.07,0);tone(800,25,'triangle',0.07,150);}
  function sCorrect(){if(!actx||muted)return;tone(1150,22,'triangle',0.07,0);tone(784,90,'sine',0.11,20,1046);tone(1046,150,'sine',0.10,115);}
  function sWrong(){if(!actx||muted)return;tone(190,140,'triangle',0.14,0,150);}
  function sFinish(){if(!actx||muted)return;tone(784,100,'sine',0.10,0);tone(1046,160,'sine',0.10,100);}

  /* ── HUD·표시 ── */
  function updateHud(){
    chScore.val.textContent=String(baseScore);
    chCombo.val.textContent=String(combo);
    chCorrect.val.textContent=String(correct);
  }
  function clockAria(h,m){
    var hd=(m===0)?('짧은 바늘은 '+h):('짧은 바늘은 '+h+'과 '+((h%12)+1)+' 사이');
    return '아날로그 시계, '+hd+', 긴 바늘은 '+(MIN_POINT[m]||'12');
  }
  function clearSparks(){var sp=card.querySelectorAll('.clk-spark');for(var i=sp.length-1;i>=0;i--)if(sp[i].parentNode)sp[i].parentNode.removeChild(sp[i]);}
  function spawnSparks(idx){
    if(reduceMotion)return;
    var cols=['#C98A6B','#8FBFB2','#E9C46A','#4FA893','#E07A5F','#A9DCCB'];
    var host=optEls[idx];
    for(var i=0;i<6;i++){
      var sp=mk('span','clk-spark');
      var ang=(-150+i*52)*Math.PI/180;
      sp.style.left=(50+Math.cos(ang)*24)+'%';
      sp.style.top=(50+Math.sin(ang)*22)+'%';
      sp.style.background=cols[i%cols.length];
      sp.style.setProperty('--clk-dx',Math.round(Math.cos(ang)*26)+'px');
      sp.style.setProperty('--clk-dy',Math.round(Math.sin(ang)*20-10)+'px');
      host.appendChild(sp);
      (function(el){later(function(){if(el.parentNode)el.parentNode.removeChild(el);},transMs+40);})(sp);
    }
  }

  /* ── 문제 선택 ── */
  function pickTarget(n){
    var h,m,key,guard=0;
    if(n===1){h=1+Math.floor(Math.random()*12);m=0;}
    else if(n===2){h=1+Math.floor(Math.random()*12);m=30;}
    else{
      var mins=(n>=quartersFrom)?QUARTER_MINS:SIMPLE_MINS;
      do{
        h=1+Math.floor(Math.random()*12);
        m=mins[Math.floor(Math.random()*mins.length)];
        key=h*60+m;guard++;
      }while(recent.indexOf(key)>=0&&guard<80);
    }
    recent.push(h*60+m);if(recent.length>2)recent.shift();
    return {h:h,m:m};
  }
  function buildOptions(h,m){
    var pairM=(m===0)?30:(m===30)?0:(m===15)?45:15;
    var dir=Math.random()<0.5?-1:1;
    var h2=((h-1+dir+12)%12)+1;
    var list=[{h:h,m:m,ok:true},{h:h,m:pairM,ok:false},{h:h2,m:m,ok:false}];
    var seen={},dup=false;
    for(var i=0;i<list.length;i++){var k=list[i].h*60+list[i].m;if(seen[k])dup=true;seen[k]=true;}
    if(dup)list[2]={h:((h-1-dir+12)%12)+1,m:m,ok:false};
    shuffleArr(list);
    return list;
  }

  function showProblem(){
    var n=problems+1;
    var t=pickTarget(n);
    problems++;
    var ha=((t.h%12)*30+t.m*0.5)%360;
    var ma=t.m*6;
    cur={h:t.h,m:t.m,hourAngle:ha,minuteAngle:ma};
    clockSvg.setAttribute('aria-label',clockAria(t.h,t.m));
    hourG.setAttribute('transform','rotate('+ha+' 120 120)');
    minG.setAttribute('transform','rotate('+ma+' 120 120)');
    hourG.setAttribute('data-angle',String(ha));
    minG.setAttribute('data-angle',String(ma));

    options=buildOptions(t.h,t.m);
    answerIndex=0;
    for(var i=0;i<3;i++)if(options[i].ok)answerIndex=i;
    disabled=[false,false,false];
    for(var j=0;j<3;j++){
      var o=options[j],b=optEls[j],lab=fmtTime(o.h,o.m);
      b.classList.remove('clk-on');b.classList.remove('clk-bad');b.classList.remove('clk-shake');
      b.disabled=false;b.removeAttribute('aria-disabled');
      optTimes[j].textContent=lab;
      b.setAttribute('data-time',lab);
      b.setAttribute('aria-label',(j+1)+'번 카드, '+o.h+'시 '+(o.m===0?'정각':o.m+'분'));
    }

    verdictEl.className='clk-verdict';verdictEl.textContent='';
    clearSparks();

    phase='play';
    rootEl.setAttribute('data-phase','play');
    activeAt=nowT()+INPUT_DELAY;
    updateHud();
    if(actx&&!muted)sTick();
  }

  /* ── 판정 ── */
  function select(idx){
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(phase!=='play')return;
    if(now<activeAt||now<lockUntil)return;
    if(idx<0||idx>2)return;
    if(disabled[idx])return;
    if(!muted)ac();
    if(idx===answerIndex)doCorrect(idx);else doWrong(idx,now);
  }
  function doCorrect(idx){
    combo++;if(combo>maxCombo)maxCombo=combo;
    var gain=100+Math.min(combo-1,10)*20;
    baseScore+=gain;correct++;lastGain=gain;
    phase='flip';
    rootEl.setAttribute('data-phase','flip');
    optEls[idx].classList.add('clk-on');
    verdictEl.textContent='✓ 찰칵!';
    verdictEl.className='clk-verdict clk-good';
    spawnSparks(idx);
    sCorrect();
    updateHud();
    later(function(){if(runningNow()&&phase==='flip')showProblem();},transMs);
  }
  function doWrong(idx,now){
    misses++;combo=0;
    disabled[idx]=true;
    optEls[idx].classList.add('clk-bad');
    optEls[idx].disabled=true;
    optEls[idx].setAttribute('aria-disabled','true');
    optEls[idx].classList.remove('clk-shake');void optEls[idx].offsetWidth;optEls[idx].classList.add('clk-shake');
    lockUntil=now+LOCK_MS;
    verdictEl.textContent='✕ 다시 골라요!';
    verdictEl.className='clk-verdict clk-bad';
    sWrong();
    updateHud();
    later(function(){
      optEls[idx].classList.remove('clk-shake');
      if(phase==='play'){verdictEl.className='clk-verdict';verdictEl.textContent='';}
    },WRONG_SHAKE_MS);
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(rate){return rate>=0.06?'gold':rate>=0.03?'silver':'none';}
  function statO(){
    var rate=boosterRateFor(correct);
    return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),problems:problems,correct:correct,misses:misses,maxCombo:maxCombo,durationMs:dur};
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','clk-over');
    var res=mk('div','clk-res');res.setAttribute('role','status');
    res.appendChild(mk('div','clk-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','clk-rscore',finalScore+'점'));
    res.appendChild(mk('div','clk-rbadge'+(rate>0?'':' clk-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','clk-rsum',finalScore+'점 · '+correct+'문제 정답 · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','clk-rnote','부스터 기준('+secLabel(dur)+'): 정답 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','clk-rdet','실수 '+misses+'번 · 도전 '+problems+'문제'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    sFinish();
    closeAudio();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterRateFor(correct);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    barFill.style.width='0%';
    clearSparks();
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[clock-read] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    closeAudio();
    phase='stopped';rootEl.setAttribute('data-phase','stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    closeAudio();
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow(),rate=boosterRateFor(correct),tnow=nowT();
    var curOut=null;
    if(cur){
      var optOut=[];for(var i=0;i<options.length;i++)optOut.push(fmtTime(options[i].h,options[i].m));
      curOut={hour:cur.h,minute:cur.m,hourAngle:cur.hourAngle,minuteAngle:cur.minuteAngle,target:fmtTime(cur.h,cur.m),options:optOut,answerIndex:answerIndex,disabled:disabled.slice(),aria:clockAria(cur.h,cur.m)};
    }
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      problems:problems,correct:correct,misses:misses,round:problems,
      muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-tnow))):0,
      boosterRate:rate,boosterTier:boosterTierOf(rate),transMs:transMs,lockMs:LOCK_MS,quartersFrom:quartersFrom,boostHi:boostHi,boostMid:boostMid,
      canInput:live&&phase==='play'&&tnow>=activeAt&&tnow>=lockUntil,
      current:curOut,lastGain:lastGain};
  }

  /* ── 입력 ── */
  function onMute(){
    muted=!muted;
    muteBtn.textContent=muted?'🔇':'🔊';
    muteBtn.setAttribute('aria-pressed',muted?'true':'false');
    muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
    if(!muted)ac();
  }
  function onKey(e){
    if(!runningNow())return;
    if(e.repeat)return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(isType(e.target))return;
    var idx=-1,k=e.key;
    if(typeof k==='string'&&k.length===1&&k>='1'&&k<='3')idx=k.charCodeAt(0)-49;
    else{var m=/^Numpad([1-3])$/.exec(e.code||'');if(m)idx=parseInt(m[1],10)-1;}
    if(idx<0)return;
    select(idx);
  }
  function detach(){document.removeEventListener('keydown',onKey,false);}

  /* ── 타이머 ── */
  function tick(){
    rafId=0;
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    barFill.style.width=(Math.max(0,Math.min(dur,endAt-now))/dur*100).toFixed(2)+'%';
    rafId=raf(tick);
  }

  /* ── 시작 ── */
  muteBtn.addEventListener('click',onMute,false);
  document.addEventListener('keydown',onKey,false);
  startedAt=nowT();endAt=startedAt+dur;
  showProblem();
  rafId=raf(tick);
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var ClockReadAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.ClockReadGame=ClockReadAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=ClockReadAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
