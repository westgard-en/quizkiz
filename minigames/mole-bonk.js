/*!
 * 🐹 두더지 쏙! 도장 콕! (mole-bonk) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG)
 * window.MoleBonkGame = { id:'mole-bonk', name:'🐹 두더지 쏙! 도장 콕!', emoji:'🐹', start } · module.exports 동일 객체
 * CSS 접두사 mlb- · keyPrefix x · start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * durationMs 기본 10000 · 30000/60000 · 비유효 → 10000 · onFinish 자연 종료 시 1회(stop/destroy 0회)
 * 흐름: 0.0초 3×3 텃밭 구멍 판 → 0.25초 후 첫 친구(첫 1.0초는 잎 모자만) → 잎 모자 탭=하트 도장 「콕!」
 *   잎 정답: 도장 150ms + 100 + (콤보-1)×20(상한 콤보 11, 최대 +200) · 꽃 왕관 탭: 「앗!」 250ms + 실수+1 + 콤보 0 + 0.3초 잠금
 *   놓친 잎은 페널티 없음(내려가면 missedLeaves+1). 라운드 없음(연속 스폰, 동시 최대 3마리, 같은 구멍 연속 금지)
 * 스폰: 10초 간격 650ms·체류 950ms·꽃 25% / 30초 560ms·850ms·25% / 60초 480ms·720ms·30%
 * 부스터(10초): 콕 성공 8↑ +6% / 5~7 +3% / 4↓ 0% · 30초 24/15 · 60초 48/30 · score=round(base×(1+rate))
 * stats={ score, baseScore, boosterRate, boosterTier, spawned, bonks, flowerTaps, missedLeaves, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='mole-bonk',GNAME='🐹 두더지 쏙! 도장 콕!',GEMO='🐹',SATTR='data-qk-style',SVALUE='mole-bonk',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,SPAWN_DELAY=250,LEAF_ONLY_MS=1000,POP_MS=150,LOCK_MS=300,STAMP_MS=150,FLOWER_WARN_MS=250;
var INK='#3F3326';

var CSS_TEXT=`.mlb,.mlb *,.mlb *::before,.mlb *::after{box-sizing:border-box}
.mlb{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#3F3326;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#4F5F3A,#38482C 58%,#26331F)}
.mlb-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,720px);max-height:100%;overflow:hidden;border-radius:24px;border:4px solid #8B6B4F;background:linear-gradient(180deg,#E8F4EC 0%,#DEF0D4 40%,#CFE3A8 100%);box-shadow:0 12px 28px #00000066,inset 0 0 0 2px #ffffffb0,inset 0 0 0 7px #F2E2C4,inset 0 0 0 9px #8B6B4F55}
.mlb-hud{position:relative;z-index:4;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.mlb-chip{display:flex;align-items:baseline;gap:3px;padding:5px 8px 6px;border-radius:999px;background:#fff9;border:2px solid #B9D29A;box-shadow:0 2px 0 #B9D29A80;white-space:nowrap}
.mlb-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#4E7A43}
.mlb-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#3F3326;font-variant-numeric:tabular-nums}
.mlb-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #8B6B4F;background:radial-gradient(circle at 35% 28%,#FFFDF4,#F2E2C4 62%,#E0CBA6);box-shadow:0 3px 0 #A98F6E,0 5px 9px #00000044;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.mlb-mute:focus-visible,.mlb-hole:focus-visible{outline:3px solid #3F7A4E;outline-offset:2px}
.mlb-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#BCD69C;box-shadow:inset 0 2px 3px #6F8B4A55;overflow:hidden}
.mlb-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#6FA85B,#9CCB6E 55%,#F7D774);transition:width .08s linear}
.mlb-hint{position:relative;z-index:2;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:5px 7px;margin:7px clamp(10px,3vw,14px) 0;padding:5px 8px 6px;border-radius:14px;background:linear-gradient(180deg,#FFFDF4,#F4F8E4);border:2px solid #B9D29A;box-shadow:0 2px 0 #B9D29A66}
.mlb-hint-txt{font-size:clamp(10.5px,1.65vh,13px);font-weight:900;color:#3F3326;letter-spacing:-.01em;text-align:center}
.mlb-prev{display:inline-flex;align-items:center;gap:2px;padding:2px 6px 2px 3px;border-radius:999px;font-size:clamp(9.5px,1.45vh,11.5px);font-weight:900;line-height:1;white-space:nowrap}
.mlb-prev-k{background:#E3F1D5;border:1.5px solid #6FA85B;color:#3E6B33}
.mlb-prev-n{background:#FDEAF0;border:1.5px solid #E38FA9;color:#9C3F5C}
.mlb-pico{width:clamp(20px,3.2vh,26px);height:clamp(20px,3.2vh,26px);display:block;flex:0 0 auto}
.mlb-stage{position:relative;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:16px;overflow:hidden;background:linear-gradient(180deg,#E8F4EC 0%,#DDEFD0 34%,#CFE3A8 70%,#C2D996 100%);box-shadow:inset 0 0 0 2px #ffffff80,inset 0 -6px 12px #7E9C5240}
.mlb-stage::before{content:"";position:absolute;inset:0;background:radial-gradient(#9DBE7266 1.2px,transparent 1.5px) 0 0/18px 18px;opacity:.5;pointer-events:none}
.mlb-cloud{position:absolute;width:clamp(64px,16vw,104px);top:6px;left:6px;opacity:.85;pointer-events:none;animation:mlb-float 5s ease-in-out infinite}
.mlb-cloud2{left:auto;right:6px;top:14px;width:clamp(50px,12vw,80px);opacity:.7;animation-delay:-2.4s}
.mlb-fence{position:absolute;left:0;right:0;bottom:0;width:100%;height:clamp(24px,4.4vh,34px);display:block;pointer-events:none;opacity:.95}
.mlb-daisy{position:absolute;width:clamp(22px,4vh,32px);height:clamp(22px,4vh,32px);bottom:8px;left:5%;animation:mlb-sway 3.4s ease-in-out infinite;transform-origin:50% 100%;pointer-events:none}
.mlb-daisy2{left:auto;right:5%;bottom:12px;animation-delay:-1.2s}
.mlb-daisy3{left:50%;bottom:2px;width:18px;height:18px;margin-left:-9px;opacity:.8;animation-delay:-2.1s}
.mlb-grid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94%,404px);aspect-ratio:1/1;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:clamp(4px,1.4vw,10px)}
.mlb-hole{position:relative;aspect-ratio:1/1;min-width:64px;min-height:64px;padding:0;border:0;border-radius:18px;background:transparent;cursor:pointer;font:inherit;overflow:visible;-webkit-tap-highlight-color:transparent;transition:transform 80ms ease-out}
.mlb-hole:active{transform:scale(.96)}
.mlb-pit{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.mlb-clip{position:absolute;left:12%;right:12%;top:-32%;bottom:30%;overflow:hidden;z-index:2;pointer-events:none} /* v3.8.0: scale(1.3) 두더지 머리띠·머리 위까지 100% 보이게 위쪽 클리핑 확장 */
.mlb-mole{position:absolute;left:0;right:0;bottom:0;height:100%;transform:translateY(128%);transition:transform 150ms cubic-bezier(.2,1.25,.4,1);z-index:2;will-change:transform}
.mlb-mole.mlb-up{transform:translateY(0)}
.mlb-mole.mlb-down{transform:translateY(128%);transition:transform 150ms ease-in}
/* v3.7.0: 두더지 그래픽 +30% 확대(아래 중심 기준 — 머리가 구멍 밖으로 넘치지 않게) */
.mlb-mole svg{display:block;width:100%;height:100%;transform:scale(1.3);transform-origin:50% 100%}
.mlb-mole.mlb-shake{animation:mlb-shake 250ms ease-in-out both}
.mlb-lip{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:3;pointer-events:none;clip-path:inset(70% 0 0 0)}
.mlb-stamp{position:absolute;left:50%;top:46%;width:78%;height:78%;transform:translate(-50%,-50%) scale(1.4);opacity:0;pointer-events:none;z-index:5;display:flex;align-items:center;justify-content:center}
.mlb-stamp svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.mlb-stamp-txt{position:relative;z-index:2;font-size:clamp(13px,2.6vh,20px);font-weight:900;color:#7A2438;text-shadow:0 1px 0 #FFF3F6,0 2px 4px #00000022;transform:rotate(-8deg);white-space:nowrap}
.mlb-stamp-sub{position:absolute;z-index:2;left:50%;bottom:2%;transform:translateX(-50%) rotate(-4deg);padding:1px 7px 2px;border-radius:999px;background:#7A2438;color:#FFF3F6;font-size:clamp(9.5px,1.6vh,12px);font-weight:900;white-space:nowrap}
.mlb-stamp.mlb-stamp-on{animation:mlb-stamp 160ms ease-out both}
.mlb-warn{position:absolute;left:50%;top:86%;transform:translate(-50%,-50%);z-index:6;display:flex;align-items:center;gap:3px;padding:2px 7px 3px;border-radius:999px;background:#FFF1F5;border:2px solid #E38FA9;box-shadow:0 2px 0 #E38FA988;pointer-events:none;white-space:nowrap;opacity:0}
.mlb-warn-x{font-weight:900;color:#C2456A;font-size:clamp(11px,2vh,15px)}
.mlb-warn-txt{font-weight:900;color:#9C3F5C;font-size:clamp(9.5px,1.7vh,12.5px)}
.mlb-warn.mlb-warn-on{animation:mlb-warn 250ms ease-out both}
.mlb-par{position:absolute;width:7px;height:7px;border-radius:50%;pointer-events:none;z-index:4;animation:mlb-par 420ms ease-out both}
.mlb-foot{position:relative;z-index:2;text-align:center;font-size:clamp(9.5px,1.45vh,11.5px);font-weight:700;color:#5E7247;padding:5px 8px 8px;letter-spacing:.01em}
.mlb-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#2B332199;animation:mlb-fade .22s ease-out both}
.mlb-res{width:min(100%,360px);padding:18px 16px 16px;border-radius:22px;border:3px solid #8B6B4F;background:linear-gradient(180deg,#FFFDF4 0%,#F4F8E4 60%,#E7F1D3 100%);box-shadow:0 14px 30px #00000055,inset 0 0 0 2px #ffffffaa;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.mlb-rtitle{font-size:clamp(13px,2.2vh,16px);font-weight:900;color:#4E7A43}
.mlb-rscore{font-size:clamp(34px,7vh,46px);font-weight:900;color:#3F3326;line-height:1.05;font-variant-numeric:tabular-nums}
.mlb-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#F7D774,#EFC24C);border:2px solid #C29A2E;color:#5A4310;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #C29A2E88}
.mlb-rbadge.mlb-none{background:linear-gradient(180deg,#E9E4D2,#D8D0B8);border-color:#A9A188;color:#6B6450;box-shadow:0 2px 0 #A9A18888}
.mlb-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#3F3326}
.mlb-rnote{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#5E7247}
.mlb-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#6B5A45}
.mlb[data-reduce="1"] .mlb-cloud,.mlb[data-reduce="1"] .mlb-daisy{animation:none}
.mlb[data-reduce="1"] .mlb-hole{transition:none}
.mlb[data-reduce="1"] .mlb-bar-fill{transition:none}
.mlb[data-reduce="1"] .mlb-mole{transform:none;opacity:0;transition:opacity 140ms linear}
.mlb[data-reduce="1"] .mlb-mole.mlb-up{opacity:1}
.mlb[data-reduce="1"] .mlb-mole.mlb-down{transform:none;opacity:0}
.mlb[data-reduce="1"] .mlb-mole.mlb-shake{animation:none}
.mlb[data-reduce="1"] .mlb-par{display:none}
.mlb[data-reduce="1"] .mlb-stamp.mlb-stamp-on{animation:mlb-fade 160ms linear both}
.mlb[data-reduce="1"] .mlb-warn.mlb-warn-on{animation:mlb-fade 250ms linear both}
.mlb[data-reduce="1"] .mlb-over{animation:none}
@keyframes mlb-float{0%,100%{transform:translateX(0)}50%{transform:translateX(10px)}}
@keyframes mlb-sway{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@keyframes mlb-shake{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-2%) rotate(-7deg)}50%{transform:translateY(0) rotate(7deg)}75%{transform:translateY(-1%) rotate(-4deg)}}
@keyframes mlb-stamp{0%{opacity:0;transform:translate(-50%,-50%) scale(1.5) rotate(-6deg)}18%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-6deg)}78%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-6deg)}100%{opacity:0;transform:translate(-50%,-50%) scale(.94) rotate(-6deg)}}
@keyframes mlb-warn{0%{opacity:0;transform:translate(-50%,-20%) scale(.85)}15%{opacity:1;transform:translate(-50%,-50%) scale(1)}75%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-70%) scale(.96)}}
@keyframes mlb-par{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--mlb-dx,0px),var(--mlb-dy,-24px)) scale(.35);opacity:0}}
@keyframes mlb-fade{from{opacity:0}to{opacity:1}}`;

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

/* ── 인라인 오리지널 SVG (텃밭 클레이 미니어처) ── */
function pitSvg(){
  var s=sv('svg',{viewBox:'0 0 100 100',class:'mlb-pit','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:50,cy:71,rx:47,ry:25,fill:'#A98462'});
  sc(s,'ellipse',{cx:50,cy:71,rx:43,ry:22,fill:'none',stroke:'#F5E6D3','stroke-width':1.8,'stroke-dasharray':'3.2 3.8',opacity:'0.9'});
  sc(s,'ellipse',{cx:50,cy:70,rx:37,ry:17,fill:'#5C4632',stroke:'#3F3326','stroke-width':2.2});
  sc(s,'ellipse',{cx:50,cy:73,rx:28,ry:10,fill:'#46362A',opacity:'0.9'});
  sc(s,'circle',{cx:13,cy:86,r:2.4,fill:'#8B6B4F',opacity:'0.8'});
  sc(s,'circle',{cx:88,cy:84,r:2.2,fill:'#8B6B4F',opacity:'0.8'});
  sc(s,'circle',{cx:26,cy:94,r:1.8,fill:'#8B6B4F',opacity:'0.7'});
  return s;
}
function lipSvg(){
  var s=sv('svg',{viewBox:'0 0 100 100',class:'mlb-lip','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:50,cy:70,rx:37,ry:17,fill:'#5C4632'});
  sc(s,'path',{d:'M18 77 Q50 89 82 77',fill:'none',stroke:'#7A5B44','stroke-width':1.8,'stroke-linecap':'round',opacity:'0.8'});
  sc(s,'ellipse',{cx:50,cy:70,rx:37,ry:17,fill:'none',stroke:'#3F3326','stroke-width':2.2});
  return s;
}
function cloudSvg(cls){
  var s=sv('svg',{viewBox:'0 0 120 44',class:cls,'aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:36,cy:28,rx:26,ry:14,fill:'#FFFFFF'});
  sc(s,'ellipse',{cx:62,cy:22,rx:24,ry:17,fill:'#FFFFFF'});
  sc(s,'ellipse',{cx:88,cy:29,rx:22,ry:13,fill:'#FFFFFF'});
  sc(s,'rect',{x:12,y:28,width:96,height:14,rx:7,fill:'#FFFFFF'});
  return s;
}
function fenceSvg(){
  var s=sv('svg',{viewBox:'0 0 400 40',class:'mlb-fence','aria-hidden':'true',focusable:'false',preserveAspectRatio:'none'});
  sc(s,'rect',{x:0,y:14,width:400,height:5,rx:2.5,fill:'#E9D6B3'});
  sc(s,'rect',{x:0,y:27,width:400,height:5,rx:2.5,fill:'#E9D6B3'});
  for(var i=0;i<13;i++){
    var x=8+i*31;
    sc(s,'path',{d:'M'+x+' 38 L'+x+' 12 L'+(x+11)+' 4 L'+(x+22)+' 12 L'+(x+22)+' 38 Z',fill:'#F2E2C4',stroke:'#D2BC96','stroke-width':1.6,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M'+(x+6)+' 38 L'+(x+6)+' 18',fill:'none',stroke:'#FFFFFF',opacity:'0.5','stroke-width':1.4});
  }
  return s;
}
function daisySvg(){
  var s=sv('svg',{viewBox:'0 0 30 30','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M15 28 L15 18',fill:'none',stroke:'#6FA85B','stroke-width':2,'stroke-linecap':'round'});
  var pts=[[15,9],[20,13],[18,19],[12,19],[10,13]];
  for(var i=0;i<pts.length;i++)sc(s,'ellipse',{cx:pts[i][0],cy:pts[i][1],rx:4.2,ry:5,fill:'#FFFFFF',stroke:'#D9E6C8','stroke-width':1});
  sc(s,'circle',{cx:15,cy:14,r:3.4,fill:'#F7D774',stroke:'#C9A24B','stroke-width':1});
  return s;
}
function moleSvg(type,cls){
  var s=sv('svg',{viewBox:'0 0 100 100',class:cls||'mlb-moleart','aria-hidden':'true',focusable:'false',preserveAspectRatio:'xMidYMax meet'});
  sc(s,'ellipse',{cx:36,cy:92,rx:9,ry:5,fill:'#C9936A',stroke:INK,'stroke-width':2.2});
  sc(s,'ellipse',{cx:64,cy:92,rx:9,ry:5,fill:'#C9936A',stroke:INK,'stroke-width':2.2});
  sc(s,'circle',{cx:29,cy:40,r:8,fill:'#C9936A',stroke:INK,'stroke-width':2.4});
  sc(s,'circle',{cx:71,cy:40,r:8,fill:'#C9936A',stroke:INK,'stroke-width':2.4});
  sc(s,'circle',{cx:29,cy:40,r:3.6,fill:'#F5C9B0'});
  sc(s,'circle',{cx:71,cy:40,r:3.6,fill:'#F5C9B0'});
  sc(s,'path',{d:'M50 26 C70 26 83 41 83 60 C83 80 69 93 50 93 C31 93 17 80 17 60 C17 41 30 26 50 26 Z',fill:'#D9A77C',stroke:INK,'stroke-width':2.6,'stroke-linejoin':'round'});
  sc(s,'ellipse',{cx:50,cy:75,rx:19,ry:14,fill:'#F5E6D3'});
  sc(s,'ellipse',{cx:26,cy:72,rx:5.5,ry:7,fill:'#D9A77C',stroke:INK,'stroke-width':2});
  sc(s,'ellipse',{cx:74,cy:72,rx:5.5,ry:7,fill:'#D9A77C',stroke:INK,'stroke-width':2});
  sc(s,'ellipse',{cx:31,cy:65,rx:4.6,ry:2.8,fill:'#F4B7B0',opacity:'0.75'});
  sc(s,'ellipse',{cx:69,cy:65,rx:4.6,ry:2.8,fill:'#F4B7B0',opacity:'0.75'});
  sc(s,'circle',{cx:39,cy:56,r:3.4,fill:INK});
  sc(s,'circle',{cx:61,cy:56,r:3.4,fill:INK});
  sc(s,'circle',{cx:40.2,cy:54.8,r:1.2,fill:'#FFFFFF'});
  sc(s,'circle',{cx:62.2,cy:54.8,r:1.2,fill:'#FFFFFF'});
  sc(s,'ellipse',{cx:50,cy:62,rx:5.2,ry:4,fill:'#E8919A',stroke:INK,'stroke-width':1.8});
  sc(s,'ellipse',{cx:48.6,cy:60.8,rx:1.7,ry:1,fill:'#FFFFFF',opacity:'0.55'});
  sc(s,'path',{d:'M50 66 Q45 71 41 68 M50 66 Q55 71 59 68',fill:'none',stroke:INK,'stroke-width':2,'stroke-linecap':'round'});
  sc(s,'path',{d:'M35 63 L24 60 M35 67 L24 69 M65 63 L76 60 M65 67 L76 69',fill:'none',stroke:INK,'stroke-width':1.5,'stroke-linecap':'round',opacity:'0.5'});
  if(type==='flower'){
    sc(s,'path',{d:'M28 27 L33 16 L40 24 L46 12 L50 21 L54 12 L60 24 L67 16 L72 27 Z',fill:'#F7D774',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M27 26 Q50 16 73 26 L73 33 Q50 23 27 33 Z',fill:'#F7D774',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
    var pet=[[50,5],[56,9.4],[53.6,16],[46.4,16],[44,9.4]];
    for(var i=0;i<pet.length;i++)sc(s,'circle',{cx:pet[i][0],cy:pet[i][1],r:4.4,fill:'#F6B6C8',stroke:INK,'stroke-width':1.8});
    sc(s,'circle',{cx:50,cy:11,r:3.4,fill:'#F7D774',stroke:INK,'stroke-width':1.6});
  }else{
    sc(s,'path',{d:'M50 27 C50 21 50 17 50 12',fill:'none',stroke:'#4E7A43','stroke-width':3.2,'stroke-linecap':'round'});
    sc(s,'path',{d:'M50 25 C40 25 29 19 24 9 C37 6 48 13 50 22 Z',fill:'#6FA85B',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M50 25 C60 25 71 19 76 9 C63 6 52 13 50 22 Z',fill:'#6FA85B',stroke:INK,'stroke-width':2.2,'stroke-linejoin':'round'});
    sc(s,'path',{d:'M49 21 C42 17 35 13 28 11',fill:'none',stroke:'#3E6B33','stroke-width':1.6,'stroke-linecap':'round'});
    sc(s,'path',{d:'M51 21 C58 17 65 13 72 11',fill:'none',stroke:'#3E6B33','stroke-width':1.6,'stroke-linecap':'round'});
  }
  return s;
}
function stampSvg(){
  var s=sv('svg',{viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});
  var dots=[[14,30,4],[86,24,3.4],[20,78,3],[82,80,3.6],[50,8,2.6],[8,58,2.4],[92,56,2.8]];
  for(var i=0;i<dots.length;i++)sc(s,'circle',{cx:dots[i][0],cy:dots[i][1],r:dots[i][2],fill:'#E86A7C',opacity:'0.4'});
  sc(s,'path',{d:'M50 84 C22 63 11 47 17 34 C23 22 40 22 50 36 C60 22 77 22 83 34 C89 47 78 63 50 84 Z',fill:'#E86A7C',opacity:'0.92',stroke:'#8E3D4C','stroke-width':3.2,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M30 36 C34 30 42 30 46 36',fill:'none',stroke:'#FFD3DB','stroke-width':3.2,'stroke-linecap':'round',opacity:'0.8'});
  return s;
}

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,spawned:0,bonks:0,flowerTaps:0,missedLeaves:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none'};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[mole-bonk] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000;
  var boostHi=Math.max(1,Math.round(8*scale)),boostMid=Math.max(1,Math.round(5*scale));
  var intervalMs=dur>=60000?480:(dur>=30000?560:650);
  var stayMs=dur>=60000?720:(dur>=30000?850:950);
  var flowerP=dur>=60000?0.30:0.25;
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var phase='play',lockUntil=0,lastHole=-1;
  var spawned=0,bonks=0,flowerTaps=0,missedLeaves=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
  var muted=false,finished=false,stopped=false,destroyed=false;
  var actives={};
  var timers=new Set(),rafId=0,actx=null,overEl=null;
  var startedAt=0,endAt=0;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
  function cancelT(id){if(!id)return;clearTimeout(id);timers.delete(id);}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','mlb');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','play');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','mlb-card');

  var hud=mk('div','mlb-hud');
  function chip(lab){var c=mk('div','mlb-chip');c.appendChild(mk('span','mlb-lab',lab));var v=mk('b','mlb-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chBonk=chip('콕');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chBonk.el);
  var muteBtn=mk('button','mlb-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','mlb-bar');var barFill=mk('div','mlb-bar-fill');barWrap.appendChild(barFill);

  var hint=mk('div','mlb-hint');
  var prevK=mk('span','mlb-prev mlb-prev-k');prevK.appendChild(moleSvg('leaf','mlb-pico'));prevK.appendChild(mk('span',null,'콕!'));
  var hintTxt=mk('span','mlb-hint-txt','잎 모자 친구만 콕! 꽃 왕관은 참아요!');
  var prevN=mk('span','mlb-prev mlb-prev-n');prevN.appendChild(moleSvg('flower','mlb-pico'));prevN.appendChild(mk('span',null,'참기'));
  hint.appendChild(prevK);hint.appendChild(hintTxt);hint.appendChild(prevN);

  var stage=mk('div','mlb-stage');
  stage.appendChild(cloudSvg('mlb-cloud'));
  stage.appendChild(cloudSvg('mlb-cloud mlb-cloud2'));
  var daisy1=mk('span','mlb-daisy');daisy1.appendChild(daisySvg());stage.appendChild(daisy1);
  var daisy2=mk('span','mlb-daisy mlb-daisy2');daisy2.appendChild(daisySvg());stage.appendChild(daisy2);
  var daisy3=mk('span','mlb-daisy mlb-daisy3');daisy3.appendChild(daisySvg());stage.appendChild(daisy3);
  stage.appendChild(fenceSvg());

  var grid=mk('div','mlb-grid');
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label','두더지 구멍 판 3행 3열');
  var holeEls=[];
  for(var hi=0;hi<9;hi++){
    (function(idx){
      var b=mk('button','mlb-hole');b.type='button';
      b.setAttribute('data-state','empty');
      b.setAttribute('aria-label',(idx+1)+'번 구멍, 비어 있음');
      b.appendChild(pitSvg());
      var clip=mk('div','mlb-clip');
      b.appendChild(clip);
      b.appendChild(lipSvg());
      b.addEventListener('click',function(){onTap(idx);},false);
      grid.appendChild(b);
      holeEls.push({btn:b,clip:clip});
    })(hi);
  }
  stage.appendChild(grid);

  var foot=mk('div','mlb-foot','1~9 키(키패드) 또는 구멍 탭');

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(hint);card.appendChild(stage);card.appendChild(foot);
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
      o.type=type||'sine';o.frequency.setValueAtTime(freq,t0);
      if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
      g.gain.setValueAtTime(0.0001,t0);
      g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.006);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
      o.connect(g);g.connect(c.destination);
      o.start(t0);o.stop(t0+d+0.02);
    }catch(e){}
  }
  function sSpawn(){if(!actx||muted)return;tone(500,25,'sine',0.06,0);}
  function sBonk(){tone(700,60,'sine',0.13,0,1100);tone(160,30,'sine',0.15,0);}
  function sFlower(){tone(220,150,'triangle',0.13,0,170);}
  function sFinish(){tone(523.25,110,'sine',0.11,0);tone(659.25,120,'sine',0.11,95);tone(783.99,170,'sine',0.11,190);}
  function cA(){if(actx){try{actx.close();}catch(e){}actx=null;}}

  /* ── HUD·표시 ── */
  function updateHud(){
    chScore.val.textContent=String(baseScore);
    chCombo.val.textContent=String(combo);
    chBonk.val.textContent=String(bonks);
  }
  function setHoleAria(i,state){
    var h=holeEls[i];
    h.btn.setAttribute('data-state',state);
    h.btn.setAttribute('aria-label',(i+1)+'번 구멍, '+(state==='leaf'?'초록 잎 모자 친구':(state==='flower'?'꽃 왕관 친구':'비어 있음')));
  }
  function showStamp(h,gain){
    var st=mk('div','mlb-stamp');
    st.appendChild(stampSvg());
    st.appendChild(mk('span','mlb-stamp-txt','✓ 콕!'));
    st.appendChild(mk('span','mlb-stamp-sub','+'+gain));
    h.btn.appendChild(st);
    void st.offsetWidth;
    st.classList.add('mlb-stamp-on');
    later(function(){if(st.parentNode)st.parentNode.removeChild(st);},STAMP_MS+20);
  }
  function showWarn(h){
    var w=mk('div','mlb-warn');
    w.appendChild(mk('span','mlb-warn-x','✕'));
    w.appendChild(mk('span','mlb-warn-txt','앗, 꽃왕관!'));
    h.btn.appendChild(w);
    void w.offsetWidth;
    w.classList.add('mlb-warn-on');
    later(function(){if(w.parentNode)w.parentNode.removeChild(w);},FLOWER_WARN_MS+20);
  }
  function spawnParticles(h,seed){
    var cols=['#6FA85B','#F7D774','#E86A7C','#9CCB6E'];
    for(var n=0;n<5;n++){
      var p=mk('span','mlb-par');
      var ang=(seed*47+n*72)*Math.PI/180;
      var dist=15+n*3;
      p.style.left=(50+Math.cos(ang)*11)+'%';
      p.style.top=(46+Math.sin(ang)*11)+'%';
      p.style.background=cols[(seed+n)%cols.length];
      p.style.setProperty('--mlb-dx',Math.round(Math.cos(ang)*dist)+'px');
      p.style.setProperty('--mlb-dy',Math.round(Math.sin(ang)*dist)+'px');
      h.btn.appendChild(p);
      (function(el){later(function(){if(el.parentNode)el.parentNode.removeChild(el);},450);})(p);
    }
  }

  /* ── 스폰·판정 ── */
  function activeCount(){var c=0;for(var k in actives)if(Object.prototype.hasOwnProperty.call(actives,k))c++;return c;}
  function dropFriend(f,delayMs){
    if(f.tmRetract){cancelT(f.tmRetract);f.tmRetract=0;}
    if(actives[f.i]===f)delete actives[f.i];
    f.el.classList.remove('mlb-up');
    f.el.classList.add('mlb-down');
    f.tmClean=later(function(){
      if(f.el.parentNode)f.el.parentNode.removeChild(f.el);
      if(!actives[f.i])setHoleAria(f.i,'empty');
    },delayMs);
  }
  function spawn(){
    if(!runningNow())return;
    if(activeCount()>=3)return;
    var elapsed=nowT()-startedAt;
    var type;
    if(elapsed<LEAF_ONLY_MS)type='leaf';
    else type=(Math.random()<flowerP)?'flower':'leaf';
    var cands=[];
    for(var i=0;i<9;i++){
      if(actives[i])continue;
      if(i===lastHole)continue;
      cands.push(i);
    }
    if(!cands.length){
      for(var j=0;j<9;j++){if(!actives[j])cands.push(j);}
    }
    if(!cands.length)return;
    var idx=cands[Math.floor(Math.random()*cands.length)];
    lastHole=idx;
    spawned++;
    var h=holeEls[idx];
    clear(h.clip);
    var el=mk('div','mlb-mole mlb-'+type);
    el.setAttribute('data-type',type);
    el.appendChild(moleSvg(type));
    h.clip.appendChild(el);
    void el.offsetWidth;
    el.classList.add('mlb-up');
    setHoleAria(idx,type);
    var f={i:idx,type:type,el:el,dead:false,tmRetract:0,tmClean:0};
    actives[idx]=f;
    f.tmRetract=later(function(){
      if(f.dead)return;
      f.dead=true;
      if(f.type==='leaf')missedLeaves++;
      dropFriend(f,POP_MS);
    },stayMs-POP_MS);
    sSpawn();
  }
  function spawnTick(){
    if(!runningNow())return;
    spawn();
    later(spawnTick,intervalMs);
  }
  function onTap(i){
    if(!runningNow())return;
    if(nowT()>=endAt){finish();return;}
    if(!muted)ac();
    if(nowT()<lockUntil)return;
    var f=actives[i];
    if(!f||f.dead)return;
    if(f.type==='leaf')bonk(f);else flowerHit(f);
  }
  function bonk(f){
    f.dead=true;
    combo++;if(combo>maxCombo)maxCombo=combo;
    var gain=100+Math.min(combo-1,10)*20;
    baseScore+=gain;bonks++;
    sBonk();
    var h=holeEls[f.i];
    showStamp(h,gain);
    if(!reduceMotion)spawnParticles(h,f.i);
    dropFriend(f,POP_MS);
    updateHud();
  }
  function flowerHit(f){
    f.dead=true;
    flowerTaps++;combo=0;
    lockUntil=nowT()+LOCK_MS;
    sFlower();
    var h=holeEls[f.i];
    showWarn(h);
    f.el.classList.add('mlb-shake');
    dropFriend(f,FLOWER_WARN_MS);
    updateHud();
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(rate){return rate>=0.06?'gold':rate>=0.03?'silver':'none';}
  function statO(){
    var rate=boosterRateFor(bonks);
    return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),spawned:spawned,bonks:bonks,flowerTaps:flowerTaps,missedLeaves:missedLeaves,maxCombo:maxCombo,durationMs:dur};
  }
  function clearBoard(){
    var k;
    for(k in actives){
      if(Object.prototype.hasOwnProperty.call(actives,k)){
        var f=actives[k];
        if(f.tmRetract)cancelT(f.tmRetract);
        if(f.tmClean)cancelT(f.tmClean);
        if(f.el.parentNode)f.el.parentNode.removeChild(f.el);
      }
    }
    actives={};
    for(var i=0;i<9;i++){
      var h=holeEls[i];
      clear(h.clip);
      var extra=h.btn.querySelectorAll('.mlb-stamp,.mlb-warn,.mlb-par');
      for(var q=extra.length-1;q>=0;q--)if(extra[q].parentNode)extra[q].parentNode.removeChild(extra[q]);
      setHoleAria(i,'empty');
    }
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','mlb-over');
    var res=mk('div','mlb-res');res.setAttribute('role','status');
    res.appendChild(mk('div','mlb-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','mlb-rscore',finalScore+'점'));
    res.appendChild(mk('div','mlb-rbadge'+(rate>0?'':' mlb-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','mlb-rsum',finalScore+'점 · '+bonks+'콕 성공 · 실수 '+flowerTaps+' · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','mlb-rnote','부스터 기준('+secLabel(dur)+'): 콕 성공 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','mlb-rdet','놓친 잎 '+missedLeaves+'개 · 꽃 왕관 탭 '+flowerTaps+'개'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();cA();
    clearBoard();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterRateFor(bonks);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    barFill.style.width='0%';
    sFinish();
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[mole-bonk] onFinish error:',err);}}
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
    clearTimers();
    detach();cA();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow(),rate=boosterRateFor(bonks);
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      spawned:spawned,bonks:bonks,flowerTaps:flowerTaps,missedLeaves:missedLeaves,
      muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-nowT()))):0,
      boosterRate:rate,boosterTier:boosterTierOf(rate)};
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
    if(typeof k==='string'&&k.length===1&&k>='1'&&k<='9')idx=k.charCodeAt(0)-49;
    else{
      var m=/^Numpad([1-9])$/.exec(e.code||'');
      if(m)idx=parseInt(m[1],10)-1;
    }
    if(idx<0)return;
    onTap(idx);
  }
  function detach(){
    document.removeEventListener('keydown',onKey,false);
  }

  /* ── 시작 ── */
  muteBtn.addEventListener('click',onMute,false);
  document.addEventListener('keydown',onKey,false);
  startedAt=nowT();
  endAt=startedAt+dur;
  updateHud();
  later(spawnTick,SPAWN_DELAY);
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

var MoleBonkAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.MoleBonkGame=MoleBonkAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=MoleBonkAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
