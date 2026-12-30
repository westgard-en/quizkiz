/*!
 * ⚖️ 시소 균형 잡기! (scale-balance) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG)
 * window.ScaleBalanceGame = { id:'scale-balance', name:'⚖️ 시소 균형 잡기!', emoji:'⚖️', start } · module.exports 동일 객체
 * CSS 접두사 scb- · keyPrefix v · start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * durationMs 기본 10000 · 30000/60000 · 비유효 → 10000 · onFinish 자연 종료 시 1회(stop/destroy 0회)
 * 흐름: 0.0초 문제(왼쪽 접시 아이템+숫자 칩, 오른쪽 ?·왼쪽 기울기) → 0.2초 입력 → 바구니 1/2/3 선택
 *   정답: 낙하·빔 수평 300ms+「수평!」+100+콤보 → 전환(400/350/300ms) → 다음 문제
 *   오답: 빔 흔들림 300ms+실수+1+콤보 0+0.35초 잠금 → 그 바구니 ✗ 비활성 후 같은 문제 재시도
 * 문제: 라운드 1~2 단일(1~5) · 3~5 두 합(3~8) · 6+ 두 합(6~10) · 60초 8+ 세 합(6~10) · 보기 3개 1~10·중복 0·오답 ±1·±2
 * 점수: 정답 +100+(콤보-1)×20(상한 콤보 11, 최대 +200) · 오답 0점·실수+1·콤보 0
 * 부스터(10초): 5↑ +6% / 3~4 +3% / 2↓ 0% · 30초 15/9 · 60초 30/18 · score=round(base×(1+rate))
 * stats={ score, baseScore, boosterRate, boosterTier, problems(제시 문제 수), correct, misses, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='scale-balance',GNAME='⚖️ 시소 균형 잡기!',GEMO='⚖️',SATTR='data-qk-style',SVALUE='scale-balance',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,ARM_MS=200,LEVEL_MS=300,LOCK_MS=350,TILT=-8;
var INK='#4A3524';
var ITEMS=[
  {key:'apple',name:'사과'},
  {key:'strawberry',name:'딸기'},
  {key:'bread',name:'빵'},
  {key:'biscuit',name:'쿠키'}
];

var CSS_TEXT=`.scb,.scb *,.scb *::before,.scb *::after{box-sizing:border-box}
.scb{--scb-bw:240px;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#4A3524;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#5C4634,#3E3025 58%,#2B2119)}
.scb-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,720px);max-height:100%;overflow:hidden;border-radius:24px;border:4px solid #B8633E;background:linear-gradient(180deg,#FDF6E7 0%,#F7EBD3 55%,#EFDDBC 100%);box-shadow:0 12px 28px #00000066,inset 0 0 0 2px #ffffffb0,inset 0 0 0 7px #F0E2C4,inset 0 0 0 9px #C9A22766}
.scb-hud{position:relative;z-index:3;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.scb-chip{display:flex;align-items:baseline;gap:3px;padding:5px 8px 6px;border-radius:999px;background:#fff8;border:2px solid #D9BF9F;box-shadow:0 2px 0 #D9BF9F80;white-space:nowrap}
.scb-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#8A6B1E}
.scb-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#4A3524;font-variant-numeric:tabular-nums}
.scb-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #C9A227;background:radial-gradient(circle at 35% 28%,#FFFAF0,#F0E2C4 62%,#E2CFA8);box-shadow:0 3px 0 #A98650,0 5px 9px #00000044;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.scb-mute:focus-visible,.scb-basket:focus-visible{outline:3px solid #3F8FA3;outline-offset:2px}
.scb-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#E9D6BD;box-shadow:inset 0 2px 3px #A88B6940;overflow:hidden}
.scb-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#B8633E,#C9A227 55%,#F2D06B);transition:width .08s linear}
.scb-hint{position:relative;z-index:2;margin:7px clamp(12px,3.4vw,16px) 0;padding:5px 10px 6px;border-radius:12px;background:linear-gradient(180deg,#FFF9EC,#F8EBD2);border:2px solid #D9BF9F;box-shadow:0 2px 0 #D9BF9F66;text-align:center;font-size:clamp(12px,1.9vh,14px);font-weight:900;color:#8A5632}
.scb-stage{position:relative;flex:1 1 auto;min-height:0;margin:8px clamp(10px,3vw,14px) 0;border-radius:16px;overflow:hidden;background:radial-gradient(#C9A2271f 1.5px,transparent 1.7px) 0 0/22px 22px,linear-gradient(180deg,#FCF4E4 0%,#F7EBD3 58%,#EEDCBA 100%);box-shadow:inset 0 4px 10px #9A6B4333,inset 0 0 0 3px #C9A227,0 3px 0 #A98650}
.scb-awning{position:absolute;left:0;top:0;width:100%;height:30px;z-index:5;display:block;pointer-events:none}
.scb-tw{position:absolute;color:#D9A62E;font-size:clamp(10px,2.2vh,14px);line-height:1;opacity:.6;pointer-events:none;animation:scb-twinkle 2s ease-in-out infinite;z-index:1}
.scb-tw2{opacity:.42;color:#B8633E}
.scb-floor{position:absolute;left:0;right:0;bottom:0;height:24px;z-index:2;background:linear-gradient(180deg,#C48D60 0%,#9A6B43 45%,#7A5232 100%);box-shadow:inset 0 3px 0 #FFFFFF40;pointer-events:none}
.scb-scale{position:absolute;left:0;right:0;top:30px;bottom:0;z-index:3}
.scb-pillar{position:absolute;left:50%;bottom:60px;transform:translateX(-50%);width:16px;height:calc(100% - 132px);background:linear-gradient(90deg,#9A7A20 0%,#E8C64C 35%,#C9A227 62%,#8A6B1E 100%);border:2px solid #4A3524;border-radius:6px;z-index:2;box-shadow:inset 0 0 0 1px #FFF3C455}
.scb-pillar::before{content:"";position:absolute;left:50%;top:-9px;width:26px;height:12px;margin-left:-13px;border-radius:4px;background:linear-gradient(180deg,#E8C64C,#C9A227);border:2px solid #4A3524}
.scb-pillar::after{content:"";position:absolute;left:50%;bottom:-7px;width:30px;height:12px;margin-left:-15px;border-radius:4px;background:linear-gradient(180deg,#E8C64C,#B8921F);border:2px solid #4A3524}
.scb-base{position:absolute;left:50%;bottom:14px;width:176px;height:58px;margin-left:-88px;z-index:3;pointer-events:none}
.scb-base svg{display:block;width:100%;height:100%}
.scb-beamwrap{position:absolute;left:50%;top:72px;width:0;height:0;z-index:4}
.scb-beam{position:absolute;left:0;top:0;width:var(--scb-bw,240px);height:14px;margin-left:calc(var(--scb-bw,240px)/-2);margin-top:-7px;border-radius:8px;background:linear-gradient(180deg,#E8C64C 0%,#C9A227 48%,#8A6B1E 100%);border:2px solid #4A3524;box-shadow:0 3px 5px #00000033,inset 0 2px 0 #FFF3C4aa;transform-origin:50% 50%;transition:transform 300ms cubic-bezier(.3,1.25,.45,1);z-index:4}
.scb-beam::before,.scb-beam::after{content:"";position:absolute;top:50%;width:9px;height:9px;margin-top:-4.5px;border-radius:50%;background:#DDB63B;border:2px solid #4A3524}
.scb-beam::before{left:2px}.scb-beam::after{right:2px}
.scb-hang{position:absolute;top:7px;width:0;height:0;transform-origin:0 0;transition:transform 300ms cubic-bezier(.3,1.25,.45,1);z-index:5}
.scb-hang-l{left:14px}.scb-hang-r{right:14px}
.scb-chain{position:absolute;left:0;top:0;width:120px;height:40px;margin-left:-60px;display:block;pointer-events:none}
.scb-pan{position:absolute;left:0;top:38px;width:120px;height:80px;margin-left:-60px;z-index:5}
.scb-pitems{position:absolute;left:0;right:0;bottom:30px;height:40px;display:flex;align-items:center;justify-content:center;gap:2px;z-index:2}
.scb-dish{position:absolute;left:0;bottom:0;width:120px;height:42px;display:block;pointer-events:none;z-index:1}
.scb-tok{position:relative;display:flex;align-items:center;justify-content:center;gap:1px;flex:0 0 auto;width:42px;height:32px;padding:0 2px;border-radius:9px;background:#FFF9EC;border:2px solid #C9A227;box-shadow:0 2px 4px #00000022}
.scb-ico{display:block;width:22px;height:22px}
.scb-tnum{min-width:14px;height:16px;padding:0 2px;border-radius:999px;background:#4A3524;color:#F7EBD3;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;border:1px solid #F2D06B}
.scb-plus{flex:0 0 auto;font-size:14px;font-weight:900;color:#4A3524;padding:0 1px;line-height:1}
.scb-pitems.scb-three .scb-tok{width:31px;height:27px;gap:0;padding:0 1px}
.scb-pitems.scb-three .scb-ico{width:17px;height:17px}
.scb-pitems.scb-three .scb-tnum{font-size:9.5px;min-width:12px;height:13px;padding:0 1px}
.scb-pitems.scb-three .scb-plus{font-size:11px;padding:0}
.scb-q{width:38px;height:38px;border-radius:50%;background:linear-gradient(180deg,#F2D06B,#E0B544);border:2.5px solid #8A6B1E;color:#4A3524;font-size:23px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;box-shadow:0 2px 0 #A98650,0 2px 5px #00000033}
.scb-tok.scb-fall{animation:scb-fall 280ms cubic-bezier(.25,1.2,.5,1) both}
.scb-pivot{position:absolute;left:50%;top:72px;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFF6D8,#DDB63B 55%,#9A7A20);border:2.5px solid #4A3524;box-shadow:0 3px 6px #00000033;z-index:6;display:flex;align-items:center;justify-content:center;pointer-events:none}
.scb-pivot::after{content:"";width:10px;height:10px;border-radius:50%;background:#B8633E;border:1.5px solid #4A3524}
.scb-level{position:absolute;left:50%;top:8px;transform:translate(-50%,0) scale(.6);opacity:0;pointer-events:none;z-index:8;padding:3px 14px 4px;border-radius:999px;background:linear-gradient(180deg,#F2D06B,#E0B544);border:2.5px solid #8A6B1E;color:#4A3524;font-weight:900;font-size:clamp(15px,2.5vh,20px);box-shadow:0 3px 0 #A98650,0 6px 12px #00000033;white-space:nowrap}
.scb-level.scb-on{animation:scb-level .32s cubic-bezier(.2,1.4,.4,1) both}
.scb-popbox{position:absolute;inset:0;z-index:9;pointer-events:none;overflow:hidden}
.scb-pop{position:absolute;left:50%;top:47%;transform:translate(-50%,0);display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none;white-space:nowrap;animation:scb-pop .8s cubic-bezier(.2,1.2,.4,1) both}
.scb-pop-main{font-size:clamp(24px,4.4vh,34px);font-weight:900;line-height:1.05;color:#B8633E;text-shadow:0 2px 0 #FFF6E0,0 3px 8px #00000022}
.scb-pop-sub{padding:2px 10px 3px;border-radius:999px;background:linear-gradient(#F2D06B,#E0B544);color:#4A3524;font-weight:900;font-size:clamp(11px,1.9vh,15px);box-shadow:0 2px 0 #B9881E88}
.scb-pop.scb-bad .scb-pop-main{color:#4A3524;text-shadow:0 2px 0 #FFF6E0}
.scb-pop.scb-bad .scb-pop-sub{background:linear-gradient(#EAD9C0,#DCC7A8);color:#6B4508;box-shadow:0 2px 0 #A9865088}
.scb-baskets{position:relative;z-index:3;display:flex;gap:8px;padding:8px clamp(10px,3vw,14px) 2px}
.scb-basket{position:relative;flex:1 1 0;min-width:0;height:110px;padding:5px 4px 6px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;border-radius:16px;border:3px solid #B08D57;background:linear-gradient(180deg,#FBF0DA,#F0E2C4 55%,#E2CFA8);box-shadow:0 4px 0 #A98650,0 6px 10px #00000040;font:inherit;color:#4A3524;-webkit-appearance:none;cursor:pointer;transition:transform .09s,box-shadow .09s,border-color .12s,opacity .12s;overflow:hidden}
.scb-basket:active{transform:translateY(2px);box-shadow:0 2px 0 #A98650}
.scb-basket.scb-out{opacity:.4;filter:grayscale(.75);box-shadow:none;transform:none;cursor:default;border-color:#B8A58A}
.scb-basket.scb-out .scb-bx{display:flex}
.scb-basket.scb-hit{animation:scb-hit 260ms ease-out both;border-color:#C9A227}
.scb-bkey{position:absolute;left:5px;top:5px;width:20px;height:20px;border-radius:6px;background:#EAD9C0;border:1.5px solid #C9A227;color:#7A5C3C;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;z-index:3}
.scb-bx{position:absolute;right:5px;top:5px;width:20px;height:20px;border-radius:50%;background:#B8633E;color:#FFF6E0;font-size:12px;font-weight:900;display:none;align-items:center;justify-content:center;line-height:1;border:1.5px solid #4A3524;z-index:3}
.scb-bart{position:relative;width:78px;height:66px;flex:0 0 auto;margin-top:4px}
.scb-bitem{position:absolute;left:50%;top:0;transform:translateX(-50%);width:30px;height:30px;z-index:1;display:block}
.scb-bitem svg{width:100%;height:100%}
.scb-bask{position:absolute;left:0;bottom:0;width:78px;height:48px;z-index:2;display:block}
.scb-bchip{position:absolute;left:50%;bottom:2px;transform:translateX(-50%);z-index:3;min-width:30px;height:30px;padding:0 6px;border-radius:999px;background:linear-gradient(180deg,#F2D06B,#E0B544);border:2.5px solid #4A3524;color:#4A3524;font-size:17px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;box-shadow:0 2px 0 #A98650}
.scb-blabel{font-size:clamp(10px,1.5vh,12px);font-weight:900;color:#4A3524;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.scb-foot{position:relative;z-index:3;padding:2px 10px calc(8px + env(safe-area-inset-bottom,0px));text-align:center;font-size:clamp(9.5px,1.4vh,11.5px);font-weight:800;color:#A98650;white-space:nowrap}
.scb-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;background:radial-gradient(90% 70% at 50% 40%,#5C463488,#2B2119cc);animation:scb-fadein .22s ease both}
.scb-res{width:min(100%,360px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,4vw,22px) clamp(14px,2.2vh,18px);border-radius:18px;border:3px solid #B8633E;background:linear-gradient(180deg,#FFF9EC,#F8EBD2);box-shadow:0 6px 0 #8A4A2E,0 16px 30px #2B211966;text-align:center}
.scb-rtitle{font-size:clamp(13px,2.1vh,17px);font-weight:800;color:#8A5632}
.scb-rscore{margin-top:4px;font-size:clamp(34px,6.2vh,48px);font-weight:900;color:#4A3524;line-height:1.05;font-variant-numeric:tabular-nums}
.scb-rbadge{display:inline-block;margin-top:6px;padding:3px 12px 4px;border-radius:999px;background:linear-gradient(#F2D06B,#E0B544);color:#4A3524;font-weight:900;font-size:clamp(12px,1.9vh,15px);box-shadow:0 2px 0 #B9881E88}
.scb-rbadge.scb-none{background:#EADBC6;color:#8A5632;box-shadow:none}
.scb-rsum{margin-top:8px;font-size:clamp(13px,2.1vh,16px);font-weight:800;color:#4A3524}
.scb-rnote{margin-top:3px;font-size:clamp(10px,1.5vh,12px);font-weight:700;color:#8A5632}
.scb-rdet{margin-top:8px;padding-top:7px;border-top:2px dashed #DFC8A9;font-size:clamp(11px,1.7vh,13px);font-weight:700;color:#8A5632}
.scb-beam.scb-wob-heavy{animation:scb-wob-heavy 300ms ease both}
.scb-beam.scb-wob-light{animation:scb-wob-light 300ms ease both}
@keyframes scb-fadein{0%{opacity:0}100%{opacity:1}}
@keyframes scb-twinkle{0%,100%{opacity:.3;transform:scale(.85)}50%{opacity:.9;transform:scale(1.1)}}
@keyframes scb-level{0%{opacity:0;transform:translate(-50%,6px) scale(.5)}60%{opacity:1;transform:translate(-50%,0) scale(1.12)}100%{opacity:1;transform:translate(-50%,0) scale(1)}}
@keyframes scb-pop{0%{opacity:0;transform:translate(-50%,14%) scale(.55)}18%{opacity:1;transform:translate(-50%,0) scale(1.1)}60%{opacity:1;transform:translate(-50%,-12%) scale(1)}100%{opacity:0;transform:translate(-50%,-64%) scale(.92)}}
@keyframes scb-fall{0%{opacity:0;transform:translateY(-34px) scale(1.28)}70%{opacity:1;transform:translateY(3px) scale(.96)}100%{opacity:1;transform:translateY(0) scale(1)}}
@keyframes scb-hit{0%{transform:scale(1)}45%{transform:scale(1.07)}100%{transform:scale(1)}}
@keyframes scb-wob-heavy{0%{transform:rotate(-8deg)}25%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}75%{transform:rotate(-6deg)}100%{transform:rotate(-8deg)}}
@keyframes scb-wob-light{0%{transform:rotate(-8deg)}25%{transform:rotate(-13deg)}50%{transform:rotate(-9deg)}75%{transform:rotate(-12deg)}100%{transform:rotate(-8deg)}}
.scb[data-reduce="1"] .scb-tw{animation:none;opacity:.45}
.scb[data-reduce="1"] .scb-beam,.scb[data-reduce="1"] .scb-hang{transition:none}
.scb[data-reduce="1"] .scb-beam.scb-wob-heavy,.scb[data-reduce="1"] .scb-beam.scb-wob-light{animation:none}
.scb[data-reduce="1"] .scb-level.scb-on{animation:none;opacity:1;transform:translate(-50%,0) scale(1)}
.scb[data-reduce="1"] .scb-pop{animation:scb-fadein .2s ease both}
.scb[data-reduce="1"] .scb-tok.scb-fall{animation:none}
.scb[data-reduce="1"] .scb-basket.scb-hit{animation:none}
.scb[data-reduce="1"] .scb-bar-fill{transition:none}
@media (prefers-reduced-motion:reduce){.scb-tw{animation:none;opacity:.45}.scb-beam,.scb-hang,.scb-bar-fill{transition:none}.scb-wob-heavy,.scb-wob-light,.scb-hit,.scb-fall{animation:none}.scb-level.scb-on{animation:none;opacity:1;transform:translate(-50%,0) scale(1)}.scb-pop,.scb-over{animation:scb-fadein .2s ease both}}`;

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
function randInt(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function secLabel(ms){return (Math.round(ms/100)/10)+'초';}

/* ── 오리지널 인라인 SVG ── */
function iconSvg(item,cls){
  var s=sv('svg',{viewBox:'0 0 64 64',class:cls||'scb-ico','aria-hidden':'true',focusable:'false'});
  if(item===0){
    sc(s,'path',{d:'M32 18 C24 10 10 16 11 32 C12 46 22 57 32 52 C42 57 52 46 53 32 C54 16 40 10 32 18 Z',fill:'#D86C7A',stroke:INK,'stroke-width':2.8,'stroke-linejoin':'round'});
    sc(s,'ellipse',{cx:22,cy:27,rx:5.5,ry:8,fill:'#FFFFFF',opacity:'0.35',transform:'rotate(-22 22 27)'});
    sc(s,'path',{d:'M32 17 C32 11 34 8 38 5',fill:'none',stroke:'#9A6B43','stroke-width':3.2,'stroke-linecap':'round'});
    sc(s,'path',{d:'M37 9 C42 3 51 4 54 9 C48 14 40 13 37 9 Z',fill:'#9AA96B',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
  }else if(item===1){
    sc(s,'path',{d:'M32 17 C42 13 52 19 50 31 C48 44 38 56 32 59 C26 56 16 44 14 31 C12 19 22 13 32 17 Z',fill:'#C94F60',stroke:INK,'stroke-width':2.8,'stroke-linejoin':'round'});
    var sd=[[24,29],[33,26],[41,31],[28,38],[37,37],[31,46],[39,44]];
    for(var i=0;i<sd.length;i++)sc(s,'ellipse',{cx:sd[i][0],cy:sd[i][1],rx:1.7,ry:2.5,fill:'#F2D06B'});
    sc(s,'path',{d:'M32 16 C27 8 18 7 13 11 C20 14 25 16 29 19 Z',fill:'#9AA96B',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M32 16 C37 8 46 7 51 11 C44 14 39 16 35 19 Z',fill:'#9AA96B',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M32 19 C32 12 32 9 32 5',fill:'none',stroke:'#8FA86B','stroke-width':3.4,'stroke-linecap':'round'});
  }else if(item===2){
    sc(s,'path',{d:'M8 42 C6 28 18 20 32 20 C46 20 58 28 56 42 C55 50 46 53 32 53 C18 53 9 50 8 42 Z',fill:'#F2D06B',stroke:INK,'stroke-width':2.8,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M11 34 C19 22 45 22 53 34',fill:'none',stroke:'#C9923E','stroke-width':4,'stroke-linecap':'round'});
    sc(s,'path',{d:'M21 27 L27 34 M31 25 L37 33 M41 27 L46 34',fill:'none',stroke:'#9A6B43','stroke-width':3,'stroke-linecap':'round'});
    sc(s,'ellipse',{cx:22,cy:38,rx:5,ry:2.5,fill:'#FFFFFF',opacity:'0.35',transform:'rotate(-18 22 38)'});
  }else{
    sc(s,'circle',{cx:32,cy:34,r:21,fill:'#E3B36B',stroke:INK,'stroke-width':2.8});
    var ch=[[24,27],[38,24],[43,37],[28,42],[34,33],[19,36]];
    for(var j=0;j<ch.length;j++)sc(s,'circle',{cx:ch[j][0],cy:ch[j][1],r:3.2,fill:'#7A4A2A'});
    sc(s,'ellipse',{cx:24,cy:20,rx:6,ry:3,fill:'#FFFFFF',opacity:'0.35',transform:'rotate(-24 24 20)'});
  }
  return s;
}
function basketSvg(){
  var s=sv('svg',{viewBox:'0 0 78 48',class:'scb-bsvg','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M18 22 C18 2 60 2 60 22',fill:'none',stroke:'#8A5632','stroke-width':4.5,'stroke-linecap':'round'});
  sc(s,'path',{d:'M6 20 L72 20 L65 44 Q39 49 13 44 Z',fill:'#B8774A',stroke:INK,'stroke-width':2.4,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M10 28 H69 M12 36 H67',fill:'none',stroke:'#8A5632','stroke-width':2,'stroke-linecap':'round',opacity:'0.85'});
  sc(s,'path',{d:'M24 23 L22 44 M39 23 V45 M54 23 L56 44',fill:'none',stroke:'#8A5632','stroke-width':2,'stroke-linecap':'round',opacity:'0.7'});
  sc(s,'rect',{x:3,y:15,width:72,height:9,rx:4.5,fill:'#C9923E',stroke:INK,'stroke-width':2.4});
  sc(s,'path',{d:'M10 19 H68',fill:'none',stroke:'#FFF3D6','stroke-width':1.6,'stroke-linecap':'round',opacity:'0.5'});
  return s;
}
function baseSvg(){
  var s=sv('svg',{viewBox:'0 0 176 58',class:'scb-basesvg','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:88,cy:53,rx:80,ry:5,fill:'#00000018'});
  sc(s,'rect',{x:5,y:42,width:166,height:14,rx:7,fill:'#C9A227',stroke:INK,'stroke-width':2.5});
  sc(s,'path',{d:'M24 42 L152 42 L138 22 L38 22 Z',fill:'#DDB63B',stroke:INK,'stroke-width':2.5,'stroke-linejoin':'round'});
  sc(s,'rect',{x:64,y:11,width:48,height:13,rx:4,fill:'#C9A227',stroke:INK,'stroke-width':2.5});
  sc(s,'path',{d:'M8 47 H168',fill:'none',stroke:'#FFF3D6','stroke-width':2,'stroke-linecap':'round',opacity:'0.5'});
  sc(s,'path',{d:'M30 38 L146 38',fill:'none',stroke:'#FFF3D6','stroke-width':2,'stroke-linecap':'round',opacity:'0.4'});
  sc(s,'circle',{cx:44,cy:49,r:2.6,fill:'#8A6B1E'});
  sc(s,'circle',{cx:88,cy:49,r:2.6,fill:'#8A6B1E'});
  sc(s,'circle',{cx:132,cy:49,r:2.6,fill:'#8A6B1E'});
  sc(s,'circle',{cx:88,cy:17.5,r:3.4,fill:'#B8633E',stroke:INK,'stroke-width':1.5});
  return s;
}
function chainSvg(){
  var s=sv('svg',{viewBox:'0 0 120 40',class:'scb-chain','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M60 2 L12 35 M60 2 L60 36 M60 2 L108 35',fill:'none',stroke:'#C9A227','stroke-width':2.4,'stroke-linecap':'round'});
  sc(s,'circle',{cx:60,cy:3,r:4,fill:'#DDB63B',stroke:INK,'stroke-width':2});
  sc(s,'circle',{cx:36,cy:19,r:2.2,fill:'#8A6B1E'});
  sc(s,'circle',{cx:84,cy:19,r:2.2,fill:'#8A6B1E'});
  sc(s,'circle',{cx:60,cy:20,r:2.2,fill:'#8A6B1E'});
  return s;
}
function dishSvg(){
  var s=sv('svg',{viewBox:'0 0 120 42',class:'scb-dish','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M3 10 C8 30 30 39 60 39 C90 39 112 30 117 10 Z',fill:'#C9A227',stroke:INK,'stroke-width':2.5,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M13 14 C20 26 38 32 60 32 C82 32 100 26 107 14 Z',fill:'#E8C64C',opacity:'0.85'});
  sc(s,'rect',{x:1,y:5,width:118,height:9,rx:4.5,fill:'#DDB63B',stroke:INK,'stroke-width':2.5});
  sc(s,'path',{d:'M8 9.5 H112',fill:'none',stroke:'#FFF3C4','stroke-width':1.5,'stroke-linecap':'round',opacity:'0.7'});
  return s;
}
function awningSvg(){
  var s=sv('svg',{viewBox:'0 0 400 34',class:'scb-awning','aria-hidden':'true',focusable:'false',preserveAspectRatio:'none'});
  for(var i=0;i<20;i++){
    var col=(i%2===0)?'#B8633E':'#F7EBD3';
    sc(s,'rect',{x:i*20,y:0,width:20,height:20,fill:col,opacity:'0.94'});
    sc(s,'circle',{cx:i*20+10,cy:20,r:10,fill:col,opacity:'0.94'});
  }
  sc(s,'rect',{x:0,y:30,width:400,height:4,fill:'#9A6B43',opacity:'0.85'});
  return s;
}

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,problems:0,correct:0,misses:0,round:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none'};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[scale-balance] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000;
  var boostHi=Math.max(1,Math.round(5*scale)),boostMid=Math.max(1,Math.round(3*scale));
  var transMs=dur>=60000?300:(dur>=30000?350:400);
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var phase='play',busy=false,lockUntil=0;
  var round=0,problems=0,correct=0,misses=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
  var muted=false,finished=false,stopped=false,destroyed=false;
  var cur=null,prevTotal=-1;
  var timers=new Set(),rafId=0,actx=null,overEl=null;
  var startedAt=0,endAt=0;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','scb');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','play');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','scb-card');

  var hud=mk('div','scb-hud');
  function chip(lab){var c=mk('div','scb-chip');c.appendChild(mk('span','scb-lab',lab));var v=mk('b','scb-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chRound=chip('문제');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chRound.el);
  var muteBtn=mk('button','scb-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','scb-bar');var barFill=mk('div','scb-bar-fill');barWrap.appendChild(barFill);
  var hint=mk('div','scb-hint','왼쪽 접시와 같게 만들어요!');

  var stage=mk('div','scb-stage');
  var twPos=[['left','8%','31%',''],['left','15%','14%','scb-tw2'],['right','12%','16%',''],['right','7%','40%','scb-tw2']];
  for(var ti=0;ti<twPos.length;ti++){var tw=mk('span','scb-tw'+(twPos[ti][3]?' '+twPos[ti][3]:''),ti%2?'✧':'✦');tw.style[twPos[ti][0]]=twPos[ti][1];tw.style.top=twPos[ti][2];stage.appendChild(tw);}
  stage.appendChild(mk('div','scb-floor'));

  var scaleEl=mk('div','scb-scale');scaleEl.setAttribute('role','group');scaleEl.setAttribute('aria-label','저울');
  var pillar=mk('div','scb-pillar');
  var beamwrap=mk('div','scb-beamwrap');
  var beam=mk('div','scb-beam');
  function hang(side){
    var h=mk('div','scb-hang scb-hang-'+side);
    h.appendChild(chainSvg());
    var p=mk('div','scb-pan');
    var items=mk('div','scb-pitems');
    p.appendChild(items);p.appendChild(dishSvg());
    h.appendChild(p);
    return {hang:h,items:items};
  }
  var hl=hang('l'),hr=hang('r');
  var panItemsL=hl.items,panItemsR=hr.items;
  var hangL=hl.hang,hangR=hr.hang;
  beam.appendChild(hangL);beam.appendChild(hangR);
  beamwrap.appendChild(beam);
  var pivot=mk('div','scb-pivot');
  var levelBadge=mk('div','scb-level','✓ 수평!');
  var base=mk('div','scb-base');base.appendChild(baseSvg());
  scaleEl.appendChild(pillar);scaleEl.appendChild(beamwrap);scaleEl.appendChild(pivot);scaleEl.appendChild(base);scaleEl.appendChild(levelBadge);
  stage.appendChild(scaleEl);
  stage.appendChild(awningSvg());
  var popbox=mk('div','scb-popbox');
  stage.appendChild(popbox);

  var basketsWrap=mk('div','scb-baskets');
  var baskets=[];
  for(var bk=0;bk<3;bk++){
    (function(idx){
      var b=mk('button','scb-basket');b.type='button';
      var key=mk('span','scb-bkey',String(idx+1));
      var bx=mk('span','scb-bx','✕');
      var art=mk('div','scb-bart');
      var itemBox=mk('span','scb-bitem');
      var bask=mk('span','scb-bask');bask.appendChild(basketSvg());
      var chipEl=mk('span','scb-bchip','0');
      art.appendChild(itemBox);art.appendChild(bask);art.appendChild(chipEl);
      var label=mk('span','scb-blabel','');
      b.appendChild(key);b.appendChild(bx);b.appendChild(art);b.appendChild(label);
      b.addEventListener('click',function(){onPick(idx);},false);
      basketsWrap.appendChild(b);
      baskets.push({btn:b,key:key,itemBox:itemBox,chip:chipEl,label:label,x:bx});
    })(bk);
  }
  var foot=mk('div','scb-foot','1·2·3 키 또는 바구니 탭');

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(hint);card.appendChild(stage);card.appendChild(basketsWrap);card.appendChild(foot);
  rootEl.appendChild(card);
  container.appendChild(rootEl);

  /* ── 사운드(Web Audio 합성) ── */
  function ac(){
    if(muted)return null;
    if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;try{actx=new AC();}catch(e){actx=null;return null;}}
    if(actx.state==='suspended'&&actx.resume){try{actx.resume();}catch(e){}}
    return actx;
  }
  function tone(freq,durMs,type,vol,delayMs,endFreq){
    var c=ac();if(!c)return;
    try{
      var t0=c.currentTime+(delayMs||0)/1000;
      var d=durMs/1000;
      var o=c.createOscillator(),g=c.createGain();
      o.type=type||'triangle';o.frequency.setValueAtTime(freq,t0);
      if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
      g.gain.setValueAtTime(0.0001,t0);
      g.gain.exponentialRampToValueAtTime(vol||0.12,t0+0.008);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
      o.connect(g);g.connect(c.destination);
      o.start(t0);o.stop(t0+d+0.02);
    }catch(e){}
  }
  function sPick(){tone(520,50,'triangle',0.1,0);}
  function sLevel(){tone(523.25,110,'triangle',0.13,0);tone(659.25,130,'triangle',0.12,90);tone(880,120,'sine',0.08,180);}
  function sWrong(){tone(180,150,'triangle',0.13,0,120);}
  function sFinish(){tone(523.25,120,'triangle',0.11,0);tone(659.25,120,'triangle',0.11,100);tone(783.99,180,'triangle',0.11,200);}
  function cA(){if(actx){try{actx.close();}catch(e){}actx=null;}}

  /* ── 문제 생성 ── */
  function split2(t){
    var lo=Math.max(1,t-5),hi=Math.min(5,t-1);
    if(hi<lo)hi=lo;
    var a=randInt(lo,hi);
    return [a,t-a];
  }
  function split3(t){
    var opts=[];
    for(var a=1;a<=5;a++)for(var b=1;b<=5;b++){var c=t-a-b;if(c>=1&&c<=5)opts.push([a,b,c]);}
    if(!opts.length)return [1,1,t-2];
    return opts[randInt(0,opts.length-1)];
  }
  function pickParts(rnd){
    var parts=[],total=0;
    if(rnd<=2){
      total=randInt(1,5);
      parts=[{item:randInt(0,ITEMS.length-1),count:total}];
    }else if(dur>=60000&&rnd>=8){
      total=randInt(6,10);
      var tri=split3(total);
      parts=[{item:randInt(0,3),count:tri[0]},{item:randInt(0,3),count:tri[1]},{item:randInt(0,3),count:tri[2]}];
    }else if(rnd>=6){
      total=randInt(6,10);
      var pr=split2(total);
      parts=[{item:randInt(0,3),count:pr[0]},{item:randInt(0,3),count:pr[1]}];
    }else{
      total=randInt(3,8);
      var pr2=split2(total);
      parts=[{item:randInt(0,3),count:pr2[0]},{item:randInt(0,3),count:pr2[1]}];
    }
    return {parts:parts,total:total};
  }
  function nearPool(t){
    var pool=[],offs=shuffle([1,-1,2,-2]);
    for(var i=0;i<offs.length;i++){var v=t+offs[i];if(v>=1&&v<=10&&v!==t&&pool.indexOf(v)<0)pool.push(v);}
    return pool;
  }
  function buildOptions(total){
    for(var tries=0;tries<12;tries++){
      var pool=nearPool(total),wrongs=[];
      for(var i=0;i<pool.length&&wrongs.length<2;i++){var v=pool[i];if(v>=1&&v<=10&&v!==total&&wrongs.indexOf(v)<0)wrongs.push(v);}
      if(wrongs.length<2)continue;
      var nums=shuffle([total,wrongs[0],wrongs[1]]);
      var ok=true;
      for(var a=0;a<3;a++){
        if(nums[a]<1||nums[a]>10)ok=false;
        for(var b=a+1;b<3;b++)if(nums[a]===nums[b])ok=false;
      }
      if(!ok||nums.indexOf(total)<0)continue;
      var its=shuffle([0,1,2,3]).slice(0,3);
      var options=[],ci=-1;
      for(var k=0;k<3;k++){options.push({num:nums[k],item:its[k]});if(nums[k]===total)ci=k;}
      if(ci>=0)return {options:options,correctIndex:ci};
    }
    /* 안전 폴백(정상 도달 안 함): 1~10에서 가까운 수 2개를 스캔해 채움 */
    var cand=[];
    for(var d=1;d<=9&&cand.length<2;d++){
      if(total-d>=1)cand.push(total-d);
      if(cand.length<2&&total+d<=10)cand.push(total+d);
    }
    var ns=shuffle([total,cand[0],cand[1]]);
    var it2=shuffle([0,1,2,3]).slice(0,3),opts2=[],ci2=-1;
    for(var q=0;q<3;q++){opts2.push({num:ns[q],item:it2[q]});if(ns[q]===total)ci2=q;}
    return {options:opts2,correctIndex:ci2};
  }

  /* ── 렌더 ── */
  function makeToken(item,count){
    var t=mk('span','scb-tok');
    t.appendChild(iconSvg(item,'scb-ico'));
    t.appendChild(mk('span','scb-tnum',count));
    return t;
  }
  function makeQ(){var q=mk('span','scb-q','?');return q;}
  function setTilt(deg){beam.style.transform='rotate('+deg+'deg)';hangL.style.transform='rotate('+(-deg)+'deg)';hangR.style.transform='rotate('+(-deg)+'deg)';}
  function partText(parts){var a=[];for(var i=0;i<parts.length;i++)a.push(ITEMS[parts[i].item].name+' '+parts[i].count);return a.join(' 더하기 ');}
  function updateScaleAria(leveled){
    var right='비어 있음';
    if(leveled&&cur)right=ITEMS[cur.options[cur.correctIndex].item].name+' '+cur.total+'개, 수평!';
    scaleEl.setAttribute('aria-label','왼쪽 접시: '+partText(cur.parts)+', 오른쪽 접시: '+right);
  }
  function updateHud(){
    chScore.val.textContent=String(baseScore);
    chCombo.val.textContent=String(combo);
    chRound.val.textContent=String(round);
  }
  function showPop(main,sub,good){
    var p=mk('div','scb-pop'+(good?'':' scb-bad'));
    p.appendChild(mk('div','scb-pop-main',main));
    p.appendChild(mk('div','scb-pop-sub',sub));
    popbox.appendChild(p);
    later(function(){if(p.parentNode)p.parentNode.removeChild(p);},820);
  }
  function renderBasket(k){
    var b=baskets[k],o=cur.options[k];
    clear(b.itemBox);b.itemBox.appendChild(iconSvg(o.item,'scb-bico'));
    b.chip.textContent=String(o.num);
    b.label.textContent=ITEMS[o.item].name+' '+o.num+'개';
    b.btn.setAttribute('aria-label',(k+1)+'번 바구니, '+ITEMS[o.item].name+' '+o.num+'개, 숫자 '+o.num);
    b.btn.classList.remove('scb-out','scb-hit');
    b.btn.disabled=false;
    b.btn.removeAttribute('aria-disabled');
  }
  function startRound(){
    round++;problems++;
    var gen,tries=0;
    do{gen=pickParts(round);tries++;}while(tries<12&&gen.total===prevTotal);
    prevTotal=gen.total;
    var opt=buildOptions(gen.total);
    cur={parts:gen.parts,total:gen.total,options:opt.options,correctIndex:opt.correctIndex,wrong:[false,false,false],roundNo:round};
    clear(panItemsL);
    panItemsL.classList.remove('scb-three');
    if(cur.parts.length>=3)panItemsL.classList.add('scb-three');
    for(var i=0;i<cur.parts.length;i++){
      if(i>0)panItemsL.appendChild(mk('span','scb-plus','+'));
      panItemsL.appendChild(makeToken(cur.parts[i].item,cur.parts[i].count));
    }
    clear(panItemsR);panItemsR.appendChild(makeQ());
    levelBadge.classList.remove('scb-on');
    beam.classList.remove('scb-wob-heavy','scb-wob-light');
    setTilt(TILT);
    for(var k=0;k<3;k++)renderBasket(k);
    updateScaleAria(false);
    updateHud();
    busy=false;
    lockUntil=nowT()+ARM_MS;
    rootEl.setAttribute('data-phase','play');
    rootEl.setAttribute('data-round',String(round));
  }

  /* ── 판정 ── */
  function onPick(k){
    if(!runningNow()||phase!=='play')return;
    if(nowT()>=endAt){finish();return;}
    if(busy||nowT()<lockUntil)return;
    if(!cur||cur.wrong[k])return;
    var o=cur.options[k];
    if(o.num===cur.total)correctPick(k);else wrongPick(k,o);
  }
  function correctPick(k){
    busy=true;
    combo++;if(combo>maxCombo)maxCombo=combo;
    var gain=100+Math.min(combo-1,10)*20;
    baseScore+=gain;correct++;
    sPick();sLevel();
    setTilt(0);
    var o=cur.options[k];
    clear(panItemsR);
    var drop=makeToken(o.item,o.num);
    if(!reduceMotion)drop.classList.add('scb-fall');
    panItemsR.appendChild(drop);
    baskets[k].btn.classList.add('scb-hit');
    levelBadge.classList.remove('scb-on');
    void levelBadge.offsetWidth;
    levelBadge.classList.add('scb-on');
    showPop('+'+gain,combo>1?combo+'콤보!':'정답!',true);
    updateScaleAria(true);
    updateHud();
    later(function(){
      if(!runningNow())return;
      startRound();
    },LEVEL_MS+transMs);
  }
  function wrongPick(k,o){
    busy=true;
    misses++;combo=0;
    sWrong();
    var heavy=o.num>cur.total;
    cur.wrong[k]=true;
    var b=baskets[k];
    b.btn.classList.add('scb-out');
    b.btn.disabled=true;
    b.btn.setAttribute('aria-disabled','true');
    b.btn.setAttribute('aria-label',b.btn.getAttribute('aria-label')+' · 틀림');
    beam.classList.remove('scb-wob-heavy','scb-wob-light');
    void beam.offsetWidth;
    beam.classList.add(heavy?'scb-wob-heavy':'scb-wob-light');
    later(function(){beam.classList.remove('scb-wob-heavy','scb-wob-light');},320);
    showPop(heavy?'무거워요':'가벼워요','✕ 다시 골라보자',false);
    updateHud();
    later(function(){
      if(!runningNow())return;
      busy=false;lockUntil=nowT();
    },LOCK_MS);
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
    overEl=mk('div','scb-over');
    var res=mk('div','scb-res');res.setAttribute('role','status');
    res.appendChild(mk('div','scb-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','scb-rscore',finalScore+'점'));
    res.appendChild(mk('div','scb-rbadge'+(rate>0?'':' scb-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','scb-rsum',finalScore+'점 · '+correct+'문제 정답 · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','scb-rnote','부스터 기준('+secLabel(dur)+'): 정답 '+boostHi+'문제 이상 +6% · '+boostMid+'문제 이상 +3%'));
    res.appendChild(mk('div','scb-rdet','실수 '+misses+'개'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();busy=true;
    detach();cA();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterRateFor(correct);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    barFill.style.width='0%';
    sFinish();
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[scale-balance] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();busy=true;
    detach();cA();
    phase='stopped';rootEl.setAttribute('data-phase','stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();busy=true;
    detach();cA();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow(),rate=boosterRateFor(correct);
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      problems:problems,correct:correct,misses:misses,round:round,
      muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-nowT()))):0,
      boosterRate:rate,boosterTier:boosterTierOf(rate)};
  }

  /* ── 입력·레이아웃 ── */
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
    var k=-1;
    if(e.key==='1'||e.key==='!')k=0;else if(e.key==='2'||e.key==='@')k=1;else if(e.key==='3'||e.key==='#')k=2;
    if(k<0)return;
    onPick(k);
  }
  function layout(){
    if(destroyed)return;
    var w=stage.clientWidth||360;
    var bw=Math.max(206,Math.min(284,Math.round(w*0.62)));
    rootEl.style.setProperty('--scb-bw',bw+'px');
  }
  function detach(){
    document.removeEventListener('keydown',onKey,false);
    root.removeEventListener('resize',layout,false);
  }

  /* ── 시작 ── */
  muteBtn.addEventListener('click',onMute,false);
  document.addEventListener('keydown',onKey,false);
  root.addEventListener('resize',layout,false);
  layout();
  startedAt=nowT();
  endAt=startedAt+dur;
  startRound();
  updateHud();
  rafId=raf(function tick(){
    rafId=0;
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    barFill.style.width=(Math.max(0,endAt-now)/dur*100).toFixed(2)+'%';
    rafId=raf(tick);
  });
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var ScaleBalanceAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.ScaleBalanceGame=ScaleBalanceAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=ScaleBalanceAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
