/*!
 * 🧲 같은 색 모으기! (magnet-tilt) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
 * window.MarbleTrackGame = window.MagnetTiltGame = { id:'magnet-tilt', name:'🧲 같은 색 모으기!', emoji:'🧲', start }
 * module.exports 동일 객체 · 두 전역 객체는 같은 객체를 가리킴
 * start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *  · durationMs 기본 10000 · 30000/60000 지원 · 비유효(누락·0 이하·NaN·Infinity·비숫자) → 10000
 *  · onFinish(score, stats) 자연 종료 시 정확히 1회 · stop()/destroy() 0회 · destroy() 루트 DOM 제거
 * 판 흐름: 준비 300ms(트랙·휠) → 첫 구슬 등장(0.3초) → 중앙 통로 낙하(10초 1.1초·30초 0.95초·60초 0.8초)
 *          → 받이 라인 도달 순간 판정(정답 +100+콤보·반짝임 180ms / 오답 팅 튕김 200ms)
 *          → 남은 시간 0 → 낙하 중 구슬 미판정 정리 → 결과 오버레이 → onFinish 1회
 * 등장 간격: 10초 0.9초 · 30초 0.8초 · 60초 0.65초. 3종(빨강 별/노랑 동그라미/파랑 세모) 균등 랜덤,
 *          직전 2개와 같은 색이 연속 3회가 되지 않도록 같은 색 연속은 최대 2회로 제한.
 * 바구니 휠: 3칸(빨강 별·노랑 동그라미·파랑 세모)이 원형 순서로 도는 휠. 회전 120°=1칸(140ms).
 *          중앙 하단 '받이 칸'에 온 바구니 색이 구슬과 같으면 정답.
 *          ←/→ 1칸 회전 · 1/2/3 해당 바구니를 받이로 · 바구니 3칸 직접 탭·휠 좌우 스와이프.
 *          회전 중 추가 입력은 최대 1단계만 큐잉(연타로 건너뛰지 않음), e.repeat 무시.
 * 점수: 정답 +100 + (콤보-1)×20 (콤보 가산 상한 11, 최대 +200) · 오답 0점·콤보 0·실수+1
 * 부스터(10초 기준, ×(durationMs/10000) 반올림·최소 1): 받은 구슬 9개↑ +6% / 5~8 +3% / 4↓ +0%
 *  · 30초 27/15 · 60초 54/30 · score = baseScore>0 ? round(baseScore×(1+boosterRate)) : 0
 * stats = { score, baseScore, boosterRate, boosterTier, marbles, received, misses, maxCombo, durationMs }
 *  · marbles = 판정된 구슬 수(= received + misses) · received = 받은 구슬 · misses = 실수
 */
'use strict';(function(root){'use strict';
var GID='magnet-tilt',GNAME='🧲 같은 색 모으기!',GEMO='🧲',SATTR='data-qk-style',SVALUE='magnet-tilt',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,PREP_MS=300,ROT_MS=140,CAUGHT_MS=180,BOUNCE_MS=200;
var COLORS=['#E63946','#F4B400','#1D7FE0'];
var SHAPES=['star','circle','triangle'];
var LABELS=['별 빨강','동그라미 노랑','세모 파랑'];
var INK='#33291C';
var STAR_D='M32 17.5 L35.6 26.5 L45.3 27.2 L37.9 33.4 L40.2 42.8 L32 37.7 L23.8 42.8 L26.1 33.4 L18.7 27.2 L28.4 26.5 Z';
var TRI_D='M32 18.5 L45 42 L19 42 Z';

var CSS_TEXT=`.mt,.mt *,.mt *::before,.mt *::after{box-sizing:border-box}
.mt{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#33291C;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#3D556B,#2C3E50 58%,#1E2A36)}
.mt-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,720px);max-height:100%;overflow:hidden;border-radius:24px;border:4px solid #E4572E;background:linear-gradient(180deg,#FFF9E8 0%,#FFF4D8 55%,#F6E6C2 100%);box-shadow:0 12px 28px #00000066,inset 0 0 0 2px #ffffffb0,inset 0 0 0 7px #F0E2C4,inset 0 0 0 9px #C9A66B66}
@media (min-width:760px) and (max-width:1120px){.mt-card{width:min(100%,560px)}}
.mt-rivet{position:absolute;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFF3D6,#C9A66B 60%,#8A6E43);box-shadow:0 1px 1px #00000044;z-index:6;pointer-events:none}
.mt-rivet-0{top:9px;left:9px}.mt-rivet-1{top:9px;right:9px}.mt-rivet-2{bottom:9px;left:9px}.mt-rivet-3{bottom:9px;right:9px}
.mt-hud{position:relative;z-index:3;display:flex;align-items:center;gap:6px;padding:clamp(9px,1.5vh,13px) clamp(10px,3vw,14px) 0}
.mt-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:#fff8;border:2px solid #D9BF9F;box-shadow:0 2px 0 #D9BF9F80;white-space:nowrap}
.mt-lab{font-size:clamp(9.5px,1.4vh,12px);font-weight:800;color:#8A6E43}
.mt-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#33291C;font-variant-numeric:tabular-nums}
.mt-mute{margin-left:auto;flex:0 0 auto;width:40px;height:40px;padding:0;border-radius:50%;border:2px solid #C9A66B;background:radial-gradient(circle at 35% 28%,#FFFAF0,#F0E2C4 62%,#E2CFA8);box-shadow:0 3px 0 #A98650,0 5px 9px #00000044;font:inherit;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.mt-mute:focus-visible,.mt-slot:focus-visible,.mt-turn:focus-visible{outline:3px solid #3F8FA3;outline-offset:2px}
.mt-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#E9D6BD;box-shadow:inset 0 2px 3px #A88B6940;overflow:hidden}
.mt-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#E63946,#F4B400 52%,#1D7FE0);transition:width .08s linear}
.mt-stage{position:relative;flex:1 1 auto;min-height:0;margin:8px clamp(10px,3vw,14px) 0;border-radius:16px;overflow:hidden;background:linear-gradient(180deg,#1F2C3A 0%,#2C3E50 42%,#253545 100%);box-shadow:inset 0 4px 10px #00000066,inset 0 0 0 3px #C9A66B,0 3px 0 #C9A66B}
.mt-stage::before,.mt-stage::after{content:"";position:absolute;top:20px;bottom:24px;width:9px;border-radius:5px;background:linear-gradient(90deg,#F6EBD3,#C9A66B 60%,#9A7C4C);box-shadow:0 0 0 2px #6E552F,0 0 10px #FFE37A33;pointer-events:none;z-index:1}
.mt-stage::before{left:calc(50% - 66px)}
.mt-stage::after{right:calc(50% - 66px)}
.mt-gate{position:absolute;top:0;left:50%;transform:translateX(-50%);width:104px;height:18px;border-radius:0 0 13px 13px;background:linear-gradient(180deg,#F0814F,#E4572E 55%,#B63A18);box-shadow:0 3px 6px #00000055,inset 0 -2px 0 #FFD97A66;z-index:3;display:flex;align-items:center;justify-content:center;color:#FFF4D8;font-size:10px;font-weight:900;letter-spacing:.12em;pointer-events:none}
.mt-lane{position:absolute;left:50%;top:26px;bottom:30px;width:104px;transform:translateX(-50%);z-index:2;pointer-events:none}
.mt-catch{position:absolute;left:50%;bottom:32px;width:112px;height:0;transform:translateX(-50%);border-top:3px dashed #FFD97A;opacity:.85;pointer-events:none;z-index:2}
.mt-funnel{position:absolute;left:50%;bottom:0;width:112px;height:30px;transform:translateX(-50%);background:linear-gradient(180deg,#F0814F,#E4572E 50%,#B63A18);clip-path:polygon(0 0,100% 0,73% 100%,27% 100%);pointer-events:none;z-index:3}
.mt-bump{position:absolute;width:clamp(24px,7.4%,32px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffffffcc,var(--c) 48%,#00000044 140%);box-shadow:0 0 0 4px #F0E2C4,0 0 0 6px #8A6E43,0 3px 6px #00000066;pointer-events:none;z-index:1}
.mt-br{--c:#E63946}.mt-by{--c:#F4B400}.mt-bb{--c:#1D7FE0}
.mt-tw{position:absolute;color:#FFE37A;font-size:clamp(10px,2.4vh,15px);line-height:1;opacity:.7;pointer-events:none;animation:mt-twinkle 1.8s ease-in-out infinite;z-index:1}
.mt-tw2{animation-duration:2.4s;animation-delay:.5s;opacity:.5}
.mt-marble{position:absolute;left:50%;top:0;width:clamp(46px,8.6vh,56px);height:clamp(46px,8.6vh,56px);transform:translate(-50%,0);will-change:transform;z-index:4;pointer-events:none;filter:drop-shadow(0 3px 4px #00000066)}
.mt-ball{width:100%;height:100%}
.mt-msvg{display:block;width:100%;height:100%;overflow:visible}
.mt-marble.mt-caught .mt-ball{animation:mt-catchout 180ms ease-in both}
.mt-marble.mt-bounced .mt-ball{animation:mt-bounceout 200ms ease-out both}
.mt-marble.mt-bounced{filter:drop-shadow(0 4px 5px #00000088)}
.mt-popbox{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.mt-pop{position:absolute;left:50%;bottom:30%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none;white-space:nowrap;animation:mt-pop .78s cubic-bezier(.2,1.2,.4,1) both}
.mt-pop-main{font-size:clamp(24px,4.4vh,36px);font-weight:900;line-height:1.05;color:#FFE37A;text-shadow:0 2px 0 #7D2710,0 4px 10px #00000088}
.mt-pop-sub{padding:2px 10px 3px;border-radius:999px;background:linear-gradient(#FFE37A,#FFC23C);color:#5A3A05;font-weight:900;font-size:clamp(11px,1.9vh,15px);box-shadow:0 2px 0 #B9881E88}
.mt-pop.mt-bad .mt-pop-main{color:#FF9C8A}
.mt-pop.mt-bad .mt-pop-sub{background:linear-gradient(#FFE0D4,#FFB6A1);color:#7A2A1C;box-shadow:0 2px 0 #B9604A88}
.mt-sparks{position:absolute;left:50%;bottom:44px;width:0;height:0;z-index:5;pointer-events:none}
.mt-spark{position:absolute;left:0;top:0;font-size:15px;line-height:1;color:#FFE37A;text-shadow:0 0 6px #FFB13A;animation:mt-spark 180ms ease-out both}
.mt-wheel{position:relative;z-index:2;flex:0 0 auto;padding:26px clamp(8px,2.4vw,12px) 0}
.mt-win{position:relative;width:min(100%,322px);margin:0 auto}
.mt-dial{position:absolute;left:0;top:-22px;width:100%;height:24px;z-index:1;pointer-events:none}
.mt-recvtag{position:absolute;left:50%;top:-10px;transform:translateX(-50%);padding:1px 10px 2px;border-radius:999px;background:linear-gradient(#FFE37A,#FFC23C);border:2px solid #B9881E;color:#5A3A05;font-size:11px;font-weight:900;letter-spacing:.02em;white-space:nowrap;z-index:4;box-shadow:0 2px 0 #B9881E66;pointer-events:none}
.mt-slots{position:relative;height:92px;z-index:2;touch-action:none}
.mt-slot{position:absolute;top:0;left:0;width:calc((100% - 12px)/3);height:92px;padding:0;border-radius:16px;border:3px solid #B08D57;background:linear-gradient(180deg,#FBF0DA,#F0E2C4 55%,#E2CFA8);box-shadow:0 4px 0 #A98650,0 6px 10px #00000040;font:inherit;color:#33291C;cursor:pointer;transition:transform 140ms cubic-bezier(.3,1.25,.5,1),border-color .12s,box-shadow .12s,opacity .12s;z-index:1;overflow:hidden;-webkit-appearance:none;appearance:none}
.mt-slot.mt-snap{transition:none}
.mt-slot.mt-p0{transform:translateX(calc(100% + 6px));z-index:3;opacity:1;border-color:#E4572E;box-shadow:0 4px 0 #B63A18,0 0 0 3px #FFD97A88,0 8px 14px #00000055}
.mt-slot.mt-p1{transform:translateX(calc(200% + 12px)) translateY(7px) scale(.9);opacity:.82}
.mt-slot.mt-p2{transform:translateX(0) translateY(7px) scale(.9);opacity:.82}
.mt-sbody{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;height:100%;padding:4px 2px 10px}
.mt-skey{position:absolute;left:5px;top:4px;width:17px;height:17px;border-radius:5px;background:#E9D9BB;color:#7A5C3C;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1}
.mt-p0 .mt-skey{background:#FFE09A;color:#6B4508}
.mt-badge{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:var(--c,#E63946);border:2.5px solid #33291C;box-shadow:inset 0 -3px 0 #00000022,0 2px 3px #00000033;padding:5px}
.mt-c0{--c:#E63946}.mt-c1{--c:#F4B400}.mt-c2{--c:#1D7FE0}
.mt-shape{display:block;width:100%;height:100%}
.mt-slab{font-size:clamp(10px,1.5vh,12px);font-weight:900;color:#33291C;white-space:nowrap;letter-spacing:-.02em}
.mt-strip{position:absolute;left:0;right:0;bottom:0;height:7px;background:var(--c,#E63946)}
.mt-slot.mt-hit .mt-sbody{animation:mt-bump 180ms ease-out both}
.mt-slot.mt-miss .mt-sbody{animation:mt-shk 200ms ease both}
.mt-ctrl{position:relative;z-index:2;display:flex;align-items:center;justify-content:center;gap:clamp(10px,3vw,18px);padding:8px clamp(10px,3vw,14px) calc(10px + env(safe-area-inset-bottom,0px))}
.mt-turn{flex:0 0 auto;width:72px;height:72px;padding:0;border-radius:50%;border:3px solid #B63A18;background:radial-gradient(circle at 35% 30%,#FF8A5C,#E4572E 60%,#B63A18);color:#FFF7E8;font:inherit;font-size:30px;font-weight:900;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 5px 0 #8F2D12,0 7px 12px #00000055;transition:transform .08s,box-shadow .08s}
.mt-turn:active{transform:translateY(3px);box-shadow:0 2px 0 #8F2D12}
.mt-hint{display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;color:#8A6E43;min-width:0}
.mt-hkey{font-size:clamp(11px,1.8vh,13px);font-weight:900;white-space:nowrap;color:#6E552F}
.mt-hsub{font-size:clamp(9.5px,1.5vh,11.5px);font-weight:800;white-space:nowrap;color:#A98650}
.mt-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;background:radial-gradient(90% 70% at 50% 40%,#2C3E50aa,#101820cc);animation:mt-fadein .22s ease both}
.mt-res{width:min(100%,360px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,4vw,22px) clamp(14px,2.2vh,18px);border-radius:18px;border:3px solid #E4572E;background:linear-gradient(180deg,#FFF9E8,#FBEED8);box-shadow:0 6px 0 #B63A18,0 16px 30px #10182066;text-align:center}
.mt-rtitle{font-size:clamp(13px,2.1vh,17px);font-weight:800;color:#8A6E43}
.mt-rscore{margin-top:4px;font-size:clamp(34px,6.2vh,48px);font-weight:900;color:#33291C;line-height:1.05;font-variant-numeric:tabular-nums}
.mt-rbadge{display:inline-block;margin-top:6px;padding:3px 12px 4px;border-radius:999px;background:linear-gradient(#FFE37A,#FFC23C);color:#5A3A05;font-weight:900;font-size:clamp(12px,1.9vh,15px);box-shadow:0 2px 0 #B9881E88}
.mt-rbadge.mt-none{background:#EADBC6;color:#8A6E43;box-shadow:none}
.mt-rsum{margin-top:8px;font-size:clamp(13px,2.1vh,16px);font-weight:800;color:#33291C}
.mt-rnote{margin-top:3px;font-size:clamp(10px,1.5vh,12px);font-weight:700;color:#8A6E43}
.mt-rdet{margin-top:8px;padding-top:7px;border-top:2px dashed #DFC8A9;font-size:clamp(11px,1.7vh,13px);font-weight:700;color:#8A6E43}
@keyframes mt-fadein{0%{opacity:0}100%{opacity:1}}
@keyframes mt-twinkle{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:.95;transform:scale(1.1)}}
@keyframes mt-pop{0%{transform:translate(-50%,12%) scale(.5);opacity:0}18%{transform:translate(-50%,0) scale(1.12);opacity:1}60%{transform:translate(-50%,-10%) scale(1);opacity:1}100%{transform:translate(-50%,-62%) scale(.92);opacity:0}}
@keyframes mt-spark{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}35%{opacity:1}100%{transform:translate(calc(-50% + var(--dx,0px)),calc(-50% + var(--dy,-20px))) scale(1.15);opacity:0}}
@keyframes mt-catchout{0%{transform:translateY(0) scale(1);opacity:1}70%{opacity:1}100%{transform:translateY(38px) scale(.3);opacity:0}}
@keyframes mt-bounceout{0%{transform:translate(0,0) rotate(0);opacity:1}40%{transform:translate(calc(var(--bx,40px)*.6),-44px) rotate(16deg);opacity:1}100%{transform:translate(var(--bx,40px),-6px) rotate(44deg);opacity:0}}
@keyframes mt-bump{0%{transform:scale(1)}45%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes mt-shk{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}55%{transform:translateX(5px)}80%{transform:translateX(-3px)}}
.mt[data-reduce="1"] .mt-pop,.mt[data-reduce="1"] .mt-over{animation:mt-fadein .2s ease both}
.mt[data-reduce="1"] .mt-slot{transition:none}
.mt[data-reduce="1"] .mt-slot.mt-hit .mt-sbody,.mt[data-reduce="1"] .mt-slot.mt-miss .mt-sbody{animation:none}
.mt[data-reduce="1"] .mt-marble.mt-caught .mt-ball,.mt[data-reduce="1"] .mt-marble.mt-bounced .mt-ball{animation:mt-fadein .12s linear reverse both}
.mt[data-reduce="1"] .mt-tw{animation:none;opacity:.5}
@media (prefers-reduced-motion:reduce){.mt-pop,.mt-over{animation:mt-fadein .2s ease both}.mt-slot{transition:none}.mt-slot.mt-hit .mt-sbody,.mt-slot.mt-miss .mt-sbody{animation:none}.mt-marble.mt-caught .mt-ball,.mt-marble.mt-bounced .mt-ball{animation:mt-fadein .12s linear reverse both}.mt-tw{animation:none;opacity:.5}.mt-bar-fill{transition:none}}`;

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
function secLabel(ms){return (Math.round(ms/100)/10)+'초';}
function drawShape(s,ci,fill,stroke,sw){
  if(ci===0)sc(s,'path',{d:STAR_D,fill:fill,stroke:stroke,'stroke-width':sw,'stroke-linejoin':'round'});
  else if(ci===1)sc(s,'circle',{cx:32,cy:32,r:10.5,fill:fill,stroke:stroke,'stroke-width':sw});
  else sc(s,'path',{d:TRI_D,fill:fill,stroke:stroke,'stroke-width':sw,'stroke-linejoin':'round'});
}
function shapeSvg(ci,cls){var s=sv('svg',{viewBox:'0 0 64 64',class:cls||'mt-shape','aria-hidden':'true',focusable:'false'});drawShape(s,ci,'#FFFFFF',INK,3.2);return s;}
function marbleSvg(ci){
  var s=sv('svg',{viewBox:'0 0 64 64',class:'mt-msvg','aria-hidden':'true',focusable:'false'});
  sc(s,'circle',{cx:32,cy:32,r:27,fill:COLORS[ci],stroke:INK,'stroke-width':3});
  sc(s,'ellipse',{cx:21,cy:18,rx:9,ry:5.5,fill:'#FFFFFF',opacity:'0.65',transform:'rotate(-28 21 18)'});
  sc(s,'circle',{cx:45,cy:45,r:6,fill:'#FFFFFF',opacity:'0.25'});
  sc(s,'circle',{cx:32,cy:32,r:17,fill:'#FFFFFF',opacity:'0.16'});
  drawShape(s,ci,'#FFFFFF',INK,2.6);
  return s;
}
function buildDial(){
  var s=sv('svg',{viewBox:'0 -4 322 30',class:'mt-dial','aria-hidden':'true',focusable:'false',preserveAspectRatio:'none'});
  sc(s,'path',{d:'M8 24 Q161 -18 314 24',fill:'none',stroke:'#C9A66B','stroke-width':6,'stroke-linecap':'round'});
  sc(s,'path',{d:'M8 24 Q161 -18 314 24',fill:'none',stroke:'#FFF4D8','stroke-width':2,'stroke-linecap':'round',opacity:'0.85'});
  sc(s,'line',{x1:66,y1:12,x2:66,y2:24,stroke:'#8A6E43','stroke-width':4,'stroke-linecap':'round'});
  sc(s,'line',{x1:256,y1:12,x2:256,y2:24,stroke:'#8A6E43','stroke-width':4,'stroke-linecap':'round'});
  sc(s,'circle',{cx:161,cy:3,r:6,fill:'#F0E2C4',stroke:'#8A6E43','stroke-width':2.5});
  sc(s,'circle',{cx:161,cy:3,r:2,fill:'#E4572E'});
  return s;
}

function noopC(){
  var idle=function(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,marbles:0,received:0,misses:0,spawned:0,inFlight:0,recv:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none'};};
  return {stop:idle,destroy:idle,getState:idle};
}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[magnet-tilt] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000,boostHi=Math.max(1,Math.round(9*scale)),boostMid=Math.max(1,Math.round(5*scale));
  var spawnMs=dur>=60000?650:(dur>=30000?800:900);
  var fallMs=dur>=60000?800:(dur>=30000?950:1100);
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var ROT=reduceMotion?0:ROT_MS;
  var phase='prep',recv=0,rotBusy=false,rotTimer=0,queued=-1;
  var combo=0,maxCombo=0,baseScore=0,finalScore=0,marbles=0,received=0,misses=0,spawned=0;
  var muted=false,finished=false,stopped=false,destroyed=false,userActed=false;
  var timers=new Set(),rafId=0,actx=null,overEl=null;
  var inFlight=[],lastColors=[];
  var startedAt=0,endAt=0,nextSpawnAt=0,travelH=-1;
  var swActive=false,swX=0,swY=0,lastSwipe=0;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','mt');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','prep');
  rootEl.setAttribute('data-recv','0');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','mt-card');
  for(var rv=0;rv<4;rv++)card.appendChild(mk('span','mt-rivet mt-rivet-'+rv));

  var hud=mk('div','mt-hud');
  function chip(lab){var c=mk('div','mt-chip');c.appendChild(mk('span','mt-lab',lab));var v=mk('b','mt-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);
  var muteBtn=mk('button','mt-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','mt-bar');var barFill=mk('div','mt-bar-fill');barWrap.appendChild(barFill);

  var stage=mk('div','mt-stage');
  var bumps=[['mt-br','left','5%','14%'],['mt-by','left','4%','42%'],['mt-bb','left','5%','68%'],['mt-bb','right','5%','20%'],['mt-br','right','4%','48%'],['mt-by','right','5%','74%']];
  for(var bi=0;bi<bumps.length;bi++){var bp=mk('span','mt-bump '+bumps[bi][0]);bp.style[bumps[bi][1]]=bumps[bi][2];bp.style.top=bumps[bi][3];stage.appendChild(bp);}
  var tstars=[['left','11%','8%',''],['left','8%','28%','mt-tw2'],['right','10%','10%','mt-tw2'],['right','8%','36%',''],['left','10%','55%',''],['right','10%','62%','mt-tw2'],['left','7%','84%','mt-tw2'],['right','8%','86%','']];
  for(var si=0;si<tstars.length;si++){var tw=mk('span','mt-tw'+(tstars[si][3]?' '+tstars[si][3]:''),'✦');tw.style[tstars[si][0]]=tstars[si][1];tw.style.top=tstars[si][2];stage.appendChild(tw);}
  var gate=mk('div','mt-gate','슈터');
  var lane=mk('div','mt-lane');
  var catchEl=mk('div','mt-catch');
  var funnel=mk('div','mt-funnel');
  var sparkEl=mk('div','mt-sparks');
  var popEl=mk('div','mt-popbox');
  stage.appendChild(gate);stage.appendChild(lane);stage.appendChild(catchEl);stage.appendChild(funnel);stage.appendChild(sparkEl);stage.appendChild(popEl);

  var wheel=mk('div','mt-wheel');
  var win=mk('div','mt-win');
  win.appendChild(buildDial());
  win.appendChild(mk('span','mt-recvtag','받이'));
  var slots=mk('div','mt-slots');
  var slotBtns=[],slotHandlers=[];
  for(var ci=0;ci<3;ci++){(function(c){
    var b=mk('button','mt-slot mt-c'+c);b.type='button';b.setAttribute('data-color',String(c));b.setAttribute('data-shape',SHAPES[c]);b.setAttribute('aria-label',LABELS[c]+' 바구니 (키 '+(c+1)+')');
    var body=mk('span','mt-sbody');
    body.appendChild(mk('span','mt-skey',String(c+1)));
    var badge=mk('span','mt-badge');badge.appendChild(shapeSvg(c,'mt-shape'));body.appendChild(badge);
    body.appendChild(mk('span','mt-slab',LABELS[c]));
    body.appendChild(mk('span','mt-strip'));
    b.appendChild(body);
    var h=function(ev){ev.stopPropagation();if(nowT()-lastSwipe<280)return;userActed=true;iA();rotateTo(c);};
    b.addEventListener('click',h,false);
    slotBtns.push(b);slotHandlers.push(h);
    slots.appendChild(b);
  })(ci);}
  win.appendChild(slots);
  wheel.appendChild(win);

  var ctrl=mk('div','mt-ctrl');
  var btnL=mk('button','mt-turn','←');btnL.type='button';btnL.setAttribute('aria-label','바구니 왼쪽으로 돌리기');
  var btnR=mk('button','mt-turn','→');btnR.type='button';btnR.setAttribute('aria-label','바구니 오른쪽으로 돌리기');
  var hint=mk('div','mt-hint');
  hint.appendChild(mk('span','mt-hkey','← → / 1 2 3'));
  hint.appendChild(mk('span','mt-hsub','같은 색·모양 바구니로!'));
  ctrl.appendChild(btnL);ctrl.appendChild(hint);ctrl.appendChild(btnR);

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(wheel);card.appendChild(ctrl);
  rootEl.appendChild(card);

  function onTurnL(ev){ev.stopPropagation();userActed=true;iA();rotateStep(-1);}
  function onTurnR(ev){ev.stopPropagation();userActed=true;iA();rotateStep(1);}
  btnL.addEventListener('click',onTurnL,false);
  btnR.addEventListener('click',onTurnR,false);

  /* ── 레이아웃 ── */
  function measure(){
    var lh=lane.clientHeight;
    if(lh<=0)return;
    var mh=56;
    if(inFlight.length&&inFlight[0].el&&inFlight[0].el.offsetHeight)mh=inFlight[0].el.offsetHeight;
    else if(lane.firstChild&&lane.firstChild.offsetHeight)mh=lane.firstChild.offsetHeight;
    travelH=Math.max(30,lh-mh);
  }
  function layout(){if(destroyed)return;measure();}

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
  function sArrive(){tone({from:680,dur:0.04,type:'sine',vol:0.08});}
  function sCorrect(){tone({from:880,to:1320,dur:0.12,type:'triangle',vol:0.11});}
  function sWrong(){tone({from:240,to:150,dur:0.18,type:'triangle',vol:0.13});}
  function sRotate(){tone({from:300,dur:0.05,type:'triangle',vol:0.05});}
  function sFinish(){tone({from:659.25,dur:0.16,type:'sine',vol:0.11});tone({from:987.77,dur:0.34,type:'sine',vol:0.11,delay:0.14});}

  /* ── HUD·연출 ── */
  function updateHud(){chScore.val.textContent=String(baseScore);chCombo.val.textContent=String(combo);}
  function showPop(mainText,subText,good){
    clear(popEl);
    var box=mk('div','mt-pop'+(good?'':' mt-bad'));
    box.appendChild(mk('div','mt-pop-main',mainText));
    if(subText)box.appendChild(mk('div','mt-pop-sub',subText));
    popEl.appendChild(box);
    later(function(){if(box.parentNode)box.parentNode.removeChild(box);},820);
  }
  function sparkle(){
    if(reduceMotion)return;
    for(var i=0;i<6;i++){
      var sp=mk('span','mt-spark','✦');
      var ang=(Math.PI*2*i/6)+(Math.random()*0.6),dist=26+Math.random()*16;
      sp.style.setProperty('--dx',(Math.cos(ang)*dist).toFixed(1)+'px');
      sp.style.setProperty('--dy',(Math.sin(ang)*dist*0.8).toFixed(1)+'px');
      sparkEl.appendChild(sp);
      (function(node){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},230);})(sp);
    }
  }

  /* ── 바구니 휠 ── */
  function setSlotPositions(wrapColor){
    rootEl.setAttribute('data-recv',String(recv));
    for(var c=0;c<3;c++){
      var d=(c-recv+3)%3;
      var el=slotBtns[c],wrap=(wrapColor===c);
      if(wrap)el.classList.add('mt-snap');
      el.classList.remove('mt-p0','mt-p1','mt-p2');
      el.classList.add('mt-p'+d);
      el.setAttribute('aria-current',d===0?'true':'false');
      el.setAttribute('tabindex',d===0?'0':'-1');
      if(wrap){void el.offsetWidth;el.classList.remove('mt-snap');}
    }
  }
  function applyRotate(newRecv){
    if(newRecv===recv)return;
    var old=recv,wrapColor;
    if(newRecv===(old+2)%3)wrapColor=(old+1)%3;
    else wrapColor=(old+2)%3;
    recv=newRecv;
    setSlotPositions(wrapColor);
    sRotate();
    rotBusy=true;
    rotTimer=later(function(){
      rotTimer=0;rotBusy=false;
      if(queued>=0&&runningNow()){var q=queued;queued=-1;if(q!==recv)applyRotate(q);}
    },ROT);
  }
  function rotateStep(dir){
    if(!runningNow())return;
    var target=(recv+(dir>0?2:1))%3;
    if(rotBusy){if(queued<0)queued=target;return;}
    applyRotate(target);
  }
  function rotateTo(color){
    if(!runningNow()||color<0||color>2)return;
    if(rotBusy){if(queued<0)queued=color;return;}
    if(color===recv)return;
    applyRotate(color);
  }

  /* ── 입력 ── */
  function onRootDown(){userActed=true;iA();}
  function onMute(ev){
    if(ev){ev.preventDefault();ev.stopPropagation();}
    if(destroyed)return;
    userActed=true;muted=!muted;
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
    var k=e.key;
    if(k==='ArrowLeft'||k==='Left'||e.code==='ArrowLeft'){e.preventDefault();userActed=true;iA();rotateStep(-1);}
    else if(k==='ArrowRight'||k==='Right'||e.code==='ArrowRight'){e.preventDefault();userActed=true;iA();rotateStep(1);}
    else if(k==='1'||e.code==='Digit1'||e.code==='Numpad1'){e.preventDefault();userActed=true;iA();rotateTo(0);}
    else if(k==='2'||e.code==='Digit2'||e.code==='Numpad2'){e.preventDefault();userActed=true;iA();rotateTo(1);}
    else if(k==='3'||e.code==='Digit3'||e.code==='Numpad3'){e.preventDefault();userActed=true;iA();rotateTo(2);}
  }
  function onWheelDown(e){if(!runningNow())return;userActed=true;iA();swActive=true;swX=e.clientX;swY=e.clientY;}
  function onWheelMove(e){
    if(!swActive)return;
    var dx=e.clientX-swX,dy=e.clientY-swY;
    if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy)){swActive=false;lastSwipe=nowT();rotateStep(dx>0?1:-1);}
  }
  function onWheelUp(){swActive=false;}
  function detach(){
    document.removeEventListener('keydown',onKey,false);
    root.removeEventListener('resize',layout,false);
    rootEl.removeEventListener('pointerdown',onRootDown,false);
    muteBtn.removeEventListener('click',onMute,false);
    slots.removeEventListener('pointerdown',onWheelDown,false);
    slots.removeEventListener('pointermove',onWheelMove,false);
    slots.removeEventListener('pointerup',onWheelUp,false);
    slots.removeEventListener('pointercancel',onWheelUp,false);
    btnL.removeEventListener('click',onTurnL,false);
    btnR.removeEventListener('click',onTurnR,false);
    for(var i=0;i<3;i++)slotBtns[i].removeEventListener('click',slotHandlers[i],false);
  }

  /* ── 구슬 생성·판정 ── */
  function pickColor(){
    var c=randInt(0,2);
    if(lastColors.length>=2&&lastColors[0]===lastColors[1]&&c===lastColors[0])c=(c+1+randInt(0,1))%3;
    lastColors.push(c);if(lastColors.length>2)lastColors.shift();
    return c;
  }
  function spawnMarble(schedAt){
    var c=pickColor();
    var el=mk('div','mt-marble');el.setAttribute('data-color',String(c));el.setAttribute('data-shape',SHAPES[c]);
    var ball=mk('div','mt-ball');ball.appendChild(marbleSvg(c));el.appendChild(ball);
    el.style.transform='translate(-50%,0px)';
    lane.appendChild(el);
    inFlight.push({el:el,ball:ball,color:c,spawnAt:schedAt,dead:false});
    spawned++;
    if(travelH<0)measure();
  }
  function judge(m){
    if(m.dead||!runningNow())return;
    m.dead=true;
    marbles++;
    var gEl=slotBtns[recv],mEl=m.el;
    sArrive();
    if(m.color===recv){
      combo++;if(combo>maxCombo)maxCombo=combo;
      var gain=100+Math.min(combo-1,10)*20;
      baseScore+=gain;received++;
      m.el.classList.add('mt-caught');
      gEl.classList.add('mt-hit');
      sCorrect();sparkle();
      showPop('+'+gain,combo>1?combo+'콤보!':'정답!',true);
      later(function(){if(mEl.parentNode)mEl.parentNode.removeChild(mEl);},CAUGHT_MS+20);
      later(function(){gEl.classList.remove('mt-hit');},CAUGHT_MS+20);
    }else{
      combo=0;misses++;
      var side=(Math.random()<0.5?-1:1);
      m.el.style.setProperty('--bx',(side*46)+'px');
      m.el.classList.add('mt-bounced');
      gEl.classList.add('mt-miss');
      sWrong();
      showPop('팅!','다른 바구니야!',false);
      later(function(){if(mEl.parentNode)mEl.parentNode.removeChild(mEl);},BOUNCE_MS+30);
      later(function(){gEl.classList.remove('mt-miss');},BOUNCE_MS+30);
    }
    updateHud();
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(rate){return rate>=0.06?'gold':rate>=0.03?'silver':'none';}
  function statO(){
    var rate=boosterRateFor(received);
    return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),marbles:marbles,received:received,misses:misses,maxCombo:maxCombo,durationMs:dur};
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','mt-over');
    var res=mk('div','mt-res');res.setAttribute('role','status');
    res.appendChild(mk('div','mt-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','mt-rscore',finalScore+'점'));
    res.appendChild(mk('div','mt-rbadge'+(rate>0?'':' mt-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','mt-rsum',finalScore+'점 · '+received+'개 받음 · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','mt-rnote','부스터 기준('+secLabel(dur)+'): 받은 구슬 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','mt-rdet','판정 구슬 '+marbles+'개 · 실수 '+misses+'개'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();rotTimer=0;rotBusy=false;
    for(var i=0;i<inFlight.length;i++){var e=inFlight[i].el;if(e&&e.parentNode)e.parentNode.removeChild(e);}
    inFlight=[];
    detach();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterRateFor(received);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    sFinish();
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[magnet-tilt] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();rotTimer=0;rotBusy=false;
    detach();cA();
    phase='stopped';rootEl.setAttribute('data-phase','stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();rotTimer=0;rotBusy=false;
    detach();cA();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
  }
  function getState(){
    var live=runningNow(),rate=boosterRateFor(received);
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      marbles:marbles,received:received,misses:misses,spawned:spawned,inFlight:inFlight.length,
      recv:recv,muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-nowT()))):0,
      boosterRate:rate,boosterTier:boosterTierOf(rate)};
  }

  /* ── 시작 ── */
  rootEl.addEventListener('pointerdown',onRootDown,false);
  muteBtn.addEventListener('click',onMute,false);
  slots.addEventListener('pointerdown',onWheelDown,false);
  slots.addEventListener('pointermove',onWheelMove,false);
  slots.addEventListener('pointerup',onWheelUp,false);
  slots.addEventListener('pointercancel',onWheelUp,false);
  document.addEventListener('keydown',onKey,false);
  root.addEventListener('resize',layout,false);
  container.appendChild(rootEl);
  setSlotPositions(-1);
  updateHud();
  layout();
  startedAt=nowT();
  endAt=startedAt+dur;
  nextSpawnAt=startedAt+PREP_MS;
  rafId=raf(function tick(){
    rafId=0;
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(travelH<0)measure();
    if(phase==='prep'&&now>=startedAt+PREP_MS){phase='play';rootEl.setAttribute('data-phase','play');}
    var guardSpawn=0;
    while(now>=nextSpawnAt&&guardSpawn<4){spawnMarble(nextSpawnAt);nextSpawnAt+=spawnMs;guardSpawn++;}
    if(now>=nextSpawnAt)nextSpawnAt=now+spawnMs;
    for(var i=0;i<inFlight.length;i++){
      var m=inFlight[i];
      if(m.dead)continue;
      var p=(now-m.spawnAt)/fallMs;
      if(p>=1)judge(m);
      else{if(p<0)p=0;m.el.style.transform='translate(-50%,'+(p*travelH).toFixed(1)+'px)';}
    }
    for(var j=inFlight.length-1;j>=0;j--){if(inFlight[j].dead)inFlight.splice(j,1);}
    barFill.style.width=(Math.max(0,endAt-now)/dur*100).toFixed(2)+'%';
    rafId=raf(tick);
  });
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var MagnetTiltAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.MarbleTrackGame=MagnetTiltAPI;root.MagnetTiltGame=MagnetTiltAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=MagnetTiltAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
