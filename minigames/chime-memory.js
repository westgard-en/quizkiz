'use strict';
/*!
 * 🔔 딩동 순서 기억! (chime-memory) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.ChimeMemoryGame = { id:'chime-memory', name:'🔔 딩동 순서 기억!', emoji:'🔔', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 정확히 1회
 *   (score, { score, baseScore, boosterRate, boosterTier, roundsCleared, misses, maxCombo, maxLength, durationMs })
 *   · stop()/destroy() 는 onFinish 0회 · destroy() 는 루트 DOM 제거
 * · 테마: 따뜻한 북유럽 목재 오르골/실로폰 — 2×2 파스텔 벨 패드(빨1·노2·초3·파4), 파형 링, 큰 숫자+모양 아이콘
 * · 흐름: 0.0초 패드 등장 → 0.2초 후 라운드 1 재생(길이 2) → "들어보세요!" → 재생 종료 0.15초 뒤 "따라 누르기!"
 *   · 재생: 패드당 ON 320ms + OFF 180ms(10초 간격 500ms) · ON 시 글로우+숫자 강조+파형 링 2겹(400ms)+음
 *   · 30초: 간격 420ms·최대 길이 6 · 60초: 간격 380ms·최대 길이 6·같은 패드 연속 2회 허용
 *   · 길이 2→3→4→5(최대 유지) · 한 판 완성: +200 + (콤보-1)×20(콤보 11 상한, 최대 +400) + 성공! 250ms
 *   · 틀림: 진동 300ms + 실수+1 + 콤보 0 + 0.3초 잠금 → 같은 길이 새 패턴 재생
 * · 조작: 패드 탭/클릭 + PC 키보드 1/2/3/4(좌상=1, 우상=2, 좌하=3, 우하=4) + Tab/Enter · 재생 중 입력 잠금 · 80ms 판정 락
 * · 부스터(10초 기준): 완성 3판↑ +6% / 2판 +3% / 1판↓ +0% (30·60초는 기준값 ×3·×6)
 * · 사운드: C 메이저 아르페지오 C4 261.63 / E4 329.63 / G4 392.00 / C5 523.25Hz, sine+2배음 triangle 0.25
 *   · attack 8ms · 지수 감쇠 0.35s · 음량 0.16 · OscillatorNode 합성(오디오 파일 0) · 🔊/🔇 토글(aria-pressed)
 * · 무음 배려: 숫자+반짝임 테두리+파형 링 3중 표현 · 색약 배려: 색+숫자+모양(●▲■★) 3중 부호화
 * · prefers-reduced-motion: 파형 링 확장 대신 테두리 플래시, 진동·성공 모션 최소화(판정·점수 동일)
 */
(function(root){
'use strict';
var GID='chime-memory',GNAME='🔔 딩동 순서 기억!',GEMO='🔔';
var SATTR='data-qk-style',SVALUE='chime-memory',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,INTRO_MS=200,GAP_MS=150,JUDGE_LOCK_MS=80,MISS_MS=300,SUCCESS_MS=250;
var ON_PORTION=0.64,RISE_MS=620,CONF_MS=620;
var FREQS=[261.63,329.63,392.00,523.25];
var PADS=[
{name:'빨간',color:'#F28B82',deep:'#E0705F'},
{name:'노란',color:'#F7C948',deep:'#E0AC2A'},
{name:'초록',color:'#7BC67E',deep:'#57A45C'},
{name:'파란',color:'#6FA8DC',deep:'#4A85BE'}
];
var CONF=['#F28B82','#F7C948','#7BC67E','#6FA8DC','#FFE9A8','#FFF8EC'];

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

function cfgFor(d){if(d>=60000)return{interval:380,maxLen:6,repeat:true,onMs:240};if(d>=30000)return{interval:420,maxLen:6,repeat:false,onMs:270};return{interval:500,maxLen:5,repeat:false,onMs:320};}
function boostTh(d){return{hi:Math.max(1,Math.round(3*d/10000)),mid:Math.max(1,Math.round(2*d/10000))};}
function boosterFor(r,d){var t=boostTh(d);return r>=t.hi?0.06:r>=t.mid?0.03:0;}
function tierFor(r){return r===0.06?'high':r===0.03?'mid':'none';}

/* ── 배경: 나무결 무늬·모서리 장식·음표·별 (인라인 SVG) ── */
function bgNote(g,x,y,s,rot){
var n=sc(g,'g',{transform:'translate('+x+' '+y+') rotate('+rot+') scale('+s+')',opacity:'0.42'});
sc(n,'ellipse',{cx:0,cy:0,rx:9,ry:7,fill:'#B98B5E',transform:'rotate(-20)'});
sc(n,'path',{d:'M8 1 L8 -30 Q17 -28 18 -17',fill:'none',stroke:'#B98B5E','stroke-width':3.4,'stroke-linecap':'round'});
sc(n,'path',{d:'M8 -30 Q16 -31 19 -24',fill:'none',stroke:'#B98B5E','stroke-width':3.4,'stroke-linecap':'round'});
return n;
}
function bgStar(g,x,y,r,fill,op){
var q=(r*0.32).toFixed(1);
sc(g,'path',{d:'M'+x+' '+(y-r)+' L'+(x+ +q)+' '+(y- +q)+' L'+(x+r)+' '+y+' L'+(x+ +q)+' '+(y+ +q)+' L'+x+' '+(y+r)+' L'+(x- +q)+' '+(y+ +q)+' L'+(x-r)+' '+y+' L'+(x- +q)+' '+(y- +q)+' Z',fill:fill,opacity:op});
}
function buildBg(){
var g=sv('svg',{class:'cm-bgsvg',viewBox:'0 0 400 720',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
var gr=['M-10 44 Q90 24 200 46 T410 40','M-10 140 Q120 116 230 142 T410 130','M-10 262 Q100 240 210 264 T410 254','M-10 392 Q110 370 220 396 T410 384','M-10 532 Q100 510 215 536 T410 522','M-10 654 Q120 632 240 658 T410 646'];
for(var i=0;i<gr.length;i++)sc(g,'path',{d:gr[i],fill:'none',stroke:'#C9A678','stroke-width':3,'stroke-linecap':'round',opacity:'0.35'});
sc(g,'path',{d:'M0 0 H76 Q42 16 0 52 Z',fill:'#D9BC97',opacity:'0.45'});
sc(g,'path',{d:'M400 720 H324 Q358 704 400 668 Z',fill:'#D9BC97',opacity:'0.45'});
sc(g,'path',{d:'M400 0 H340 Q368 12 400 40 Z',fill:'#D9BC97',opacity:'0.3'});
sc(g,'path',{d:'M0 720 H60 Q32 708 0 680 Z',fill:'#D9BC97',opacity:'0.3'});
bgNote(g,40,104,1.35,-10);bgNote(g,360,168,1.15,10);bgNote(g,44,582,1.25,-8);bgNote(g,356,622,1.4,9);
bgStar(g,66,214,9,'#F7C948','0.5');bgStar(g,340,318,8,'#F28B82','0.45');bgStar(g,56,436,7,'#7BC67E','0.45');
bgStar(g,348,470,9,'#6FA8DC','0.45');bgStar(g,118,60,6,'#F7C948','0.5');bgStar(g,296,678,7,'#F28B82','0.4');
return g;
}

/* ── 벨 패드 아트: 나무 받침+둥근 사각 몸체+파스텔 면+모양 아이콘(●/▲/■/★) ── */
function starPts(cx,cy,ro,ri){
var p=[],i,a,r;
for(i=0;i<10;i++){a=-Math.PI/2+i*Math.PI/5;r=(i%2===0)?ro:ri;p.push((cx+Math.cos(a)*r).toFixed(1)+','+(cy+Math.sin(a)*r).toFixed(1));}
return p.join(' ');
}
function padShape(g,idx,cx,cy,r){
var ink='#3B2A1E',op='0.55';
if(idx===0)sc(g,'circle',{cx:cx,cy:cy,r:r,fill:ink,opacity:op});
else if(idx===1)sc(g,'polygon',{points:cx+','+(cy-r*1.15).toFixed(1)+' '+(cx+r*1.15).toFixed(1)+','+(cy+r*0.9).toFixed(1)+' '+(cx-r*1.15).toFixed(1)+','+(cy+r*0.9).toFixed(1),fill:ink,opacity:op});
else if(idx===2)sc(g,'rect',{x:cx-r,y:cy-r,width:r*2,height:r*2,rx:4,fill:ink,opacity:op});
else sc(g,'polygon',{points:starPts(cx,cy,r*1.3,r*0.62),fill:ink,opacity:op});
}
function buildPadArt(idx,p){
var g=sv('svg',{class:'cm-parsvg',viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
sc(g,'rect',{x:24,y:170,width:26,height:24,rx:8,fill:'#8E643E'});
sc(g,'rect',{x:150,y:170,width:26,height:24,rx:8,fill:'#8E643E'});
sc(g,'rect',{x:12,y:156,width:176,height:30,rx:14,fill:'#B98B5E'});
sc(g,'rect',{x:22,y:162,width:156,height:8,rx:4,fill:'#D3A97C',opacity:'0.8'});
sc(g,'rect',{x:8,y:6,width:184,height:166,rx:34,fill:'#FFF8EC',stroke:'#B98B5E','stroke-width':6});
sc(g,'path',{d:'M22 38 Q34 28 48 34',fill:'none',stroke:'#D9BC97','stroke-width':3,'stroke-linecap':'round'});
sc(g,'path',{d:'M152 34 Q166 28 178 38',fill:'none',stroke:'#D9BC97','stroke-width':3,'stroke-linecap':'round'});
sc(g,'rect',{x:22,y:20,width:156,height:138,rx:26,fill:p.color});
sc(g,'rect',{x:22,y:112,width:156,height:46,rx:26,fill:p.deep,opacity:'0.35'});
sc(g,'ellipse',{cx:100,cy:40,rx:58,ry:15,fill:'#FFFFFF',opacity:'0.3'});
sc(g,'circle',{cx:100,cy:66,r:21,fill:'none',stroke:'#FFFFFF','stroke-width':3,opacity:'0.55'});
padShape(g,idx,100,66,12);
return g;
}

var CSS_TEXT=`.cm-root,.cm-root *,.cm-root *::before,.cm-root *::after{box-sizing:border-box}
.cm-root{--cmf:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);color:#3B2A1E;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:var(--cmf);background:linear-gradient(180deg,#F6E7D3 0%,#EFDCC2 55%,#E8D2B5 100%)}
.cm-bgsvg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.cm-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(6px,1.2vh,10px);padding:clamp(10px,1.6vh,14px) clamp(10px,2vw,14px) clamp(10px,1.6vh,14px);border-radius:28px;border:3px solid #B98B5E;background:linear-gradient(180deg,#FFFDF7F0,#FFF3E0E6);box-shadow:0 12px 28px #8a5f3a40,inset 0 1px 0 #fff}
@media (min-width:900px) and (max-width:1100px) and (orientation:landscape){.cm-card{width:min(100%,520px)}}
.cm-hud{display:flex;flex-direction:column;gap:clamp(4px,.9vh,7px)}
.cm-hudrow{display:flex;align-items:center;gap:clamp(6px,1.6vw,10px)}
.cm-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.cm-lab{font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#8A6A48}
.cm-scorev{font-size:clamp(22px,3.4vh,30px);font-weight:900;color:#3B2A1E;font-variant-numeric:tabular-nums}
.cm-combo{flex:0 0 auto;display:flex;align-items:baseline;gap:4px;padding:3px 10px 4px;border-radius:999px;background:linear-gradient(180deg,#FFE9A8,#F7C948);border:2px solid #fff;box-shadow:0 2px 0 #c9971f}
.cm-combo .cm-lab{color:#6B4A06}
.cm-combov{font-size:clamp(15px,2.2vh,19px);font-weight:900;color:#4A3004;font-variant-numeric:tabular-nums}
.cm-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #fff;background:linear-gradient(180deg,#FFF8EC,#EBD9BF);box-shadow:0 2px 0 #B98B5E;font:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.cm-mute:focus-visible{outline:3px solid #3B2A1E;outline-offset:2px}
.cm-time{position:relative;height:12px;border-radius:999px;background:#EADBC6;box-shadow:inset 0 1px 2px #b98b5e66;overflow:hidden}
.cm-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#7BC67E,#F7C948 60%,#F28B82)}
.cm-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:clamp(38px,5vh,46px);padding:4px 10px 4px 14px;border-radius:999px;border:2px solid #D9A441;background:#FFF3D6;box-shadow:inset 0 1px 0 #fff}
.cm-banner[data-state="listen"]{background:linear-gradient(180deg,#FFF3D6,#FFE7B0);border-color:#D9A441}
.cm-banner[data-state="input"]{background:linear-gradient(180deg,#E7F6E2,#CDEBC6);border-color:#7BBF7E}
.cm-banner[data-state="success"]{background:linear-gradient(180deg,#FFF0B8,#FFD76A);border-color:#E0A51F;animation:cm-bpop .25s ease}
.cm-banner[data-state="miss"]{background:linear-gradient(180deg,#FFE0DC,#FFC7C0);border-color:#E0705F;animation:cm-bshake .3s ease}
.cm-btext{font-size:clamp(16px,2.5vh,21px);font-weight:900;letter-spacing:-.01em;white-space:nowrap}
.cm-banner[data-state="listen"] .cm-btext::before{content:"👂 "}
.cm-banner[data-state="input"] .cm-btext::before{content:"👆 "}
.cm-banner[data-state="success"] .cm-btext::before{content:"✨ "}
.cm-banner[data-state="miss"] .cm-btext::before{content:"💥 "}
.cm-lenchip{flex:0 0 auto;padding:3px 10px 4px;border-radius:999px;background:#fff;border:2px solid #B98B5E;font-size:clamp(11px,1.7vh,13px);font-weight:800;color:#6B4A2A;white-space:nowrap}
.cm-lenchip .cm-lenv{font-size:1.15em;font-variant-numeric:tabular-nums}
.cm-grid{display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,1.5vh,12px);width:100%;position:relative}
.cm-grid.cm-shake{animation:cm-shake .3s ease}
.cm-pad{position:relative;display:block;width:100%;aspect-ratio:1/1;padding:0;margin:0;border:0;background:none;cursor:pointer;font:inherit;font-family:var(--cmf);-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.cm-pad:focus-visible{outline:3px solid #3B2A1E;outline-offset:3px;border-radius:26px}
.cm-parsvg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 4px 6px #8a5f3a30);transition:filter .08s ease,transform .08s ease}
.cm-pad:active .cm-parsvg{transform:translateY(2px)}
.cm-pad.cm-on .cm-parsvg{filter:drop-shadow(0 0 16px #FFE9A8) drop-shadow(0 0 7px #FFD76A);transform:translateY(2px) scale(.985)}
.cm-num{position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);font-size:clamp(34px,5.6vh,50px);font-weight:900;color:#3B2A1E;pointer-events:none;line-height:1;text-shadow:0 1px 0 #fff8;transition:transform .08s ease}
.cm-pad.cm-on .cm-num{transform:translate(-50%,-50%) scale(1.16);color:#2B1C10;text-shadow:0 0 12px #fff,0 0 3px #fff}
.cm-glow{position:absolute;left:11%;right:11.5%;top:9.5%;bottom:19.5%;border-radius:22px;background:radial-gradient(circle at 50% 45%,#FFE9A8E6 0%,#FFE9A855 55%,#FFE9A800 78%);opacity:0;pointer-events:none;transition:opacity .07s ease}
.cm-pad.cm-on .cm-glow{opacity:1}
.cm-pad.cm-bad .cm-glow{opacity:1;background:radial-gradient(circle at 50% 45%,#FFC7C0F0 0%,#FFC7C055 55%,#FFC7C000 78%)}
.cm-wave{position:absolute;inset:0;pointer-events:none}
.cm-ring{position:absolute;left:50%;top:50%;width:52%;aspect-ratio:1/1;border-radius:50%;border:4px solid #FFF3C4;transform:translate(-50%,-50%) scale(.5);opacity:0;pointer-events:none}
.cm-ring2{border-color:#FFE9A8;border-width:3px}
.cm-pad.cm-on:not(.cm-tap) .cm-ring{animation:cm-ring .4s ease-out forwards}
.cm-pad.cm-on:not(.cm-tap) .cm-ring2{animation-delay:.07s}
.cm-keycap{position:absolute;right:10.5%;top:10%;min-width:22px;padding:2px 5px 3px;border-radius:6px;background:#FFF8EC;border:2px solid #B98B5E;box-shadow:0 2px 0 #B98B5E;font-size:12px;font-weight:900;color:#6B4A2A;line-height:1;display:none;pointer-events:none}
@media (hover:hover) and (pointer:fine){.cm-keycap{display:block}}
.cm-dots{display:flex;align-items:center;justify-content:center;gap:8px;min-height:22px;padding-bottom:env(safe-area-inset-bottom)}
.cm-dot{display:block;width:14px;height:14px;border-radius:50%;background:#E8D2B5;border:2px solid #B98B5E;box-shadow:inset 0 1px 0 #fff6;transition:transform .12s ease,background .12s ease}
.cm-dot.cm-on{background:#7BC67E;border-color:#4E9A55;transform:scale(1.12)}
.cm-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden;border-radius:28px}
.cm-conf{position:absolute;width:9px;height:14px;border-radius:2px;animation:cm-conf .62s cubic-bezier(.2,.7,.3,1) forwards}
.cm-float{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(18px,2.8vh,24px);color:#fff;white-space:nowrap;text-shadow:0 2px 0 #3B2A1ECC,1px 0 0 #3B2A1ECC,-1px 0 0 #3B2A1ECC;animation:cm-rise .62s ease-out forwards}
.cm-float.cm-big{font-size:clamp(22px,3.8vh,32px);color:#FFF3B0}
.cm-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;background:#3B2A1E66;animation:cm-fade .22s ease both}
.cm-res{width:min(100%,330px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,3.4vw,20px);border-radius:24px;border:3px solid #B98B5E;background:linear-gradient(180deg,#FFFDF7,#FFF0DA);box-shadow:0 14px 30px #3B2A1E55;text-align:center}
.cm-restitle{font-size:clamp(13px,2vh,16px);font-weight:800;color:#8A6A48}
.cm-resscore{margin-top:2px;font-size:clamp(36px,6.4vh,52px);font-weight:900;color:#3B2A1E;line-height:1.05;font-variant-numeric:tabular-nums}
.cm-resscore small{font-size:.45em;font-weight:900;color:#8A6A48;margin-left:2px}
.cm-ressum{margin-top:6px;font-size:clamp(12px,1.9vh,15px);font-weight:800;color:#3B2A1E}
.cm-resboost{display:inline-block;margin-top:8px;padding:4px 13px 5px;border-radius:999px;background:linear-gradient(180deg,#FFE9A8,#F7C948);color:#4A3004;font-weight:900;font-size:clamp(13px,2.1vh,17px);box-shadow:0 2px 0 #c9971f}
.cm-resboost.cm-none{background:#EFE2CF;color:#8A6A48;box-shadow:0 2px 0 #d3bd9e}
.cm-resnote{margin-top:5px;font-size:clamp(9.5px,1.4vh,11.5px);font-weight:700;color:#9A7B5A}
.cm-resbase{margin-top:9px;padding-top:8px;border-top:2px dashed #DCC7AC;font-size:clamp(10.5px,1.6vh,13px);font-weight:800;color:#8A6A48}
.cm-resetc{margin-top:4px;font-size:clamp(10px,1.5vh,12px);font-weight:700;color:#9A7B5A}
@keyframes cm-ring{0%{opacity:.95;transform:translate(-50%,-50%) scale(.5)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.85)}}
@keyframes cm-shake{0%,100%{transform:translateX(0)}15%{transform:translateX(-7px) rotate(-.8deg)}30%{transform:translateX(6px) rotate(.8deg)}45%{transform:translateX(-5px) rotate(-.5deg)}60%{transform:translateX(4px) rotate(.4deg)}75%{transform:translateX(-2px)}}
@keyframes cm-bpop{0%{transform:scale(.92)}55%{transform:scale(1.04)}100%{transform:scale(1)}}
@keyframes cm-bshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
@keyframes cm-conf{0%{transform:translate(-50%,-50%) rotate(0) scale(1);opacity:1}70%{opacity:1}100%{transform:translate(calc(-50% + var(--cm-dx)),calc(-50% + var(--cm-dy))) rotate(var(--cm-rt)) scale(.7);opacity:0}}
@keyframes cm-rise{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}20%{transform:translate(-50%,-62%) scale(1.12);opacity:1}100%{transform:translate(-50%,-135%) scale(1);opacity:0}}
@keyframes cm-fade{0%{opacity:0}100%{opacity:1}}
@media (prefers-reduced-motion:reduce){.cm-pad.cm-on:not(.cm-tap) .cm-ring{animation:none;opacity:0}.cm-pad.cm-on .cm-parsvg{transform:none;filter:drop-shadow(0 0 0 #FFE9A8) drop-shadow(0 0 10px #FFD76A)}.cm-grid.cm-shake{animation:none}.cm-banner[data-state="success"],.cm-banner[data-state="miss"]{animation:none}.cm-conf{display:none}.cm-float{animation:none;opacity:1}.cm-over{animation:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,roundsCleared:0,misses:0,maxLength:0,length:0,inputIndex:0,pattern:[],boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function genPattern(len,prev,allowRepeat){
var a=[],i,tries=0,prevKey=prev&&prev.length?prev.join(''):'';
do{
a=[];
for(i=0;i<len;i++){
var v=randInt(4);
if(!allowRepeat&&i>0&&v===a[i-1])v=(v+1+randInt(3))%4;
a.push(v);
}
tries++;
}while(prevKey&&a.join('')===prevKey&&tries<30);
if(prevKey&&a.join('')===prevKey){
a[len-1]=(a[len-1]+1)%4;
if(!allowRepeat&&len>1&&a[len-1]===a[len-2])a[len-1]=(a[len-1]+1)%4;
}
return a;
}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[chime-memory] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var cfg=cfgFor(dur),th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='intro';
var combo=0,maxCombo=0,roundsCleared=0,misses=0,maxLength=0,baseScore=0,finalScore=0;
var currentLength=2,inputIndex=0,pattern=null;
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,overEl=null,padSeq=[0,0,0,0],dots=[];
var startedAt=nowT(),lockUntil=0;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','cm-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','intro');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.appendChild(buildBg());
var card=mk('div','cm-card');

/* ── HUD ── */
var hud=mk('div','cm-hud');
var hudrow=mk('div','cm-hudrow');
var scoreBox=mk('div','cm-score');
scoreBox.appendChild(mk('span','cm-lab','점수'));
var scoreV=mk('b','cm-scorev','0');
scoreBox.appendChild(scoreV);
var comboBox=mk('div','cm-combo');
comboBox.appendChild(mk('span','cm-lab','콤보'));
var comboV=mk('b','cm-combov','×0');
comboBox.appendChild(comboV);
var muteBtn=mk('button','cm-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(comboBox);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','cm-time');
var timeFill=mk('i','cm-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
card.appendChild(hud);

/* ── 상태 배너 + 길이 표시 ── */
var bannerBox=mk('div','cm-banner');
bannerBox.setAttribute('data-state','listen');
var btext=mk('span','cm-btext','들어보세요!');
var lenChip=mk('span','cm-lenchip','길이 ');
var lenv=mk('b','cm-lenv','2');
lenChip.appendChild(lenv);
bannerBox.appendChild(btext);bannerBox.appendChild(lenChip);
card.appendChild(bannerBox);

/* ── 2×2 벨 패드 그리드 ── */
var grid=mk('div','cm-grid');
var pads=[];
for(var pi=0;pi<4;pi++){
var pdef=PADS[pi];
var btn=mk('button','cm-pad');
btn.type='button';
btn.setAttribute('data-pad',String(pi));
btn.setAttribute('data-shape',String(pi));
btn.setAttribute('aria-label',(pi+1)+'번 '+pdef.name+' 벨 패드 (키보드 '+(pi+1)+')');
btn.setAttribute('aria-keyshortcuts',String(pi+1));
btn.appendChild(buildPadArt(pi,pdef));
var glow=mk('span','cm-glow');glow.setAttribute('aria-hidden','true');btn.appendChild(glow);
var wave=mk('span','cm-wave');wave.setAttribute('aria-hidden','true');
wave.appendChild(mk('i','cm-ring'));wave.appendChild(mk('i','cm-ring cm-ring2'));
btn.appendChild(wave);
btn.appendChild(mk('span','cm-num',String(pi+1)));
var kc=mk('span','cm-keycap','키 '+(pi+1));kc.setAttribute('aria-hidden','true');btn.appendChild(kc);
grid.appendChild(btn);
pads.push({btn:btn,def:pdef});
}
card.appendChild(grid);

/* ── 입력 진행 점 ── */
var dotsWrap=mk('div','cm-dots');
dotsWrap.setAttribute('aria-hidden','true');
card.appendChild(dotsWrap);
var fxEl=mk('div','cm-fx');
fxEl.setAttribute('aria-hidden','true');
card.appendChild(fxEl);
rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function rmLater(node,ms){later(function(){if(node.parentNode)node.parentNode.removeChild(node);},ms);}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function updateHud(){scoreV.textContent=String(baseScore);comboV.textContent='×'+combo;}
function setBanner(state,text){bannerBox.setAttribute('data-state',state);btext.textContent=text;}
function buildDots(n){
clear(dotsWrap);dots=[];
for(var i=0;i<n;i++){var d=mk('i','cm-dot');dotsWrap.appendChild(d);dots.push(d);}
}
function resetDots(){for(var i=0;i<dots.length;i++)dots[i].classList.remove('cm-on');}
function flashPad(idx,ms,tap){
var btn=pads[idx].btn,seq=++padSeq[idx];
if(tap)btn.classList.add('cm-tap');else btn.classList.remove('cm-tap');
btn.classList.add('cm-on');
later(function(){if(padSeq[idx]!==seq)return;btn.classList.remove('cm-on');btn.classList.remove('cm-tap');},ms);
}
function clearOn(){
for(var i=0;i<4;i++){padSeq[i]++;pads[i].btn.classList.remove('cm-on');pads[i].btn.classList.remove('cm-tap');pads[i].btn.classList.remove('cm-bad');}
}

/* ── 사운드 (Web Audio 합성: sine 기본 + 2배음 triangle 0.25) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function osc(type,fr,t0,durS,v){if(muted||!actx)return;try{var c=actx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(fr,t0);g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(v,t0+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t0+durS);o.connect(g);g.connect(c.destination);o.start(t0);o.stop(t0+durS+0.03);}catch(e){}}
function bellPad(idx,durS,vol,delay){iA();if(muted||!actx)return;try{var t0=actx.currentTime+(delay||0),f=FREQS[idx];osc('sine',f,t0,durS,vol);osc('triangle',f*2,t0,durS,vol*0.25);}catch(e){}}
function sWrong(){iA();if(muted||!actx)return;try{var c=actx,t0=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(196,t0);o.frequency.exponentialRampToValueAtTime(110,t0+0.22);g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(0.15,t0+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.22);o.connect(g);g.connect(c.destination);o.start(t0);o.stop(t0+0.25);}catch(e){}}
function sSuccess(){bellPad(1,0.16,0.1,0);bellPad(2,0.16,0.1,0.06);bellPad(3,0.24,0.11,0.12);}
function sFin(){bellPad(0,0.16,0.1,0);bellPad(1,0.16,0.1,0.09);bellPad(2,0.16,0.1,0.18);bellPad(3,0.5,0.11,0.27);}

/* ── 연출 ── */
function floatText(text,x,y,big){
var el=mk('span','cm-float'+(big?' cm-big':''),text);
el.style.left=x+'%';el.style.top=y+'%';
fxEl.appendChild(el);
rmLater(el,RISE_MS);
}
function confetti(x,y,n){
if(reduceMotion)return;
for(var i=0;i<n;i++){
var c=mk('i','cm-conf');
c.style.left=x+'%';c.style.top=y+'%';
c.style.background=CONF[i%CONF.length];
var a=Math.random()*Math.PI*2,d=30+Math.random()*54;
c.style.setProperty('--cm-dx',Math.round(Math.cos(a)*d)+'px');
c.style.setProperty('--cm-dy',Math.round(Math.sin(a)*d-14)+'px');
c.style.setProperty('--cm-rt',Math.round(Math.random()*720-360)+'deg');
c.style.width=(6+randInt(5))+'px';c.style.height=(10+randInt(7))+'px';
fxEl.appendChild(c);
rmLater(c,CONF_MS+20);
}
}

/* ── 라운드 진행 ── */
function startRound(len){
if(!runningNow())return;
currentLength=len;
if(len>maxLength)maxLength=len;
pattern=genPattern(len,pattern,cfg.repeat);
inputIndex=0;
phase='playback';rootEl.setAttribute('data-phase','playback');
setBanner('listen','들어보세요!');
lenv.textContent=String(len);
buildDots(len);
var i;
for(i=0;i<len;i++){
(function(idx,delay){
later(function(){
if(!runningNow()||phase!=='playback')return;
flashPad(pattern[idx],cfg.onMs,false);
bellPad(pattern[idx],0.35,0.16,0);
},delay);
})(i,i*cfg.interval);
}
later(function(){if(!runningNow()||phase!=='playback')return;enterInput();},len*cfg.interval+GAP_MS);
}
function enterInput(){
inputIndex=0;lockUntil=0;
phase='input';rootEl.setAttribute('data-phase','input');
setBanner('input','따라 누르기!');
}
function correctTap(p){
var dot=dots[inputIndex];if(dot)dot.classList.add('cm-on');
inputIndex++;
flashPad(p,140,true);
bellPad(p,0.2,0.11,0);
if(inputIndex>=pattern.length)roundClear();
}
function roundClear(){
phase='success';rootEl.setAttribute('data-phase','success');
combo++;if(combo>maxCombo)maxCombo=combo;
roundsCleared++;
var gain=200+Math.min(combo-1,10)*20;
baseScore+=gain;updateHud();
setBanner('success','성공!');
sSuccess();
floatText('+'+gain,50,48,true);
confetti(50,48,16);
later(function(){if(runningNow()&&phase==='success')startRound(Math.min(cfg.maxLen,currentLength+1));},SUCCESS_MS);
}
function missTap(p){
phase='miss';rootEl.setAttribute('data-phase','miss');
misses++;combo=0;inputIndex=0;updateHud();
sWrong();
setBanner('miss','다시!');
resetDots();
var badBtn=pads[p].btn;
badBtn.classList.add('cm-bad');
later(function(){badBtn.classList.remove('cm-bad');},MISS_MS);
grid.classList.remove('cm-shake');void grid.offsetWidth;grid.classList.add('cm-shake');
lockUntil=nowT()+MISS_MS;
later(function(){if(runningNow()&&phase==='miss'){grid.classList.remove('cm-shake');startRound(currentLength);}},MISS_MS);
}
function handlePad(idx){
if(!runningNow())return;
if(nowT()-startedAt>=dur){finish();return;}
if(phase!=='input')return;
var t=nowT();
if(t<lockUntil)return;
lockUntil=t+JUDGE_LOCK_MS;
userActed=true;
if(idx===pattern[inputIndex])correctTap(idx);else missTap(idx);
}

/* ── 입력 ── */
function onGridClick(ev){
if(!runningNow())return;
var t=ev.target,padEl=null;
while(t&&t!==grid){if(t.nodeType===1&&t.classList&&t.classList.contains('cm-pad')){padEl=t;break;}t=t.parentNode;}
if(!padEl)return;
var idx=Number(padEl.getAttribute('data-pad'));
if(!isFinite(idx))return;
userActed=true;iA();
handlePad(idx);
}
function onKey(e){
if(!runningNow())return;
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
var k=e.key;
if(typeof k!=='string'||k.length!==1||k<'1'||k>'4')return;
if(isType(e.target)||isType(document.activeElement))return;
e.preventDefault();
userActed=true;iA();
handlePad(Number(k)-1);
}
function onUnlock(){if(destroyed)return;userActed=true;iA();}
function stopP(ev){ev.stopPropagation();}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted){iA();bellPad(1,0.12,0.08,0);}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
grid.removeEventListener('click',onGridClick,false);
rootEl.removeEventListener('pointerdown',onUnlock,false);
muteBtn.removeEventListener('click',onMute,false);
muteBtn.removeEventListener('pointerdown',stopP,false);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var left=dur-(nowT()-startedAt);
if(left<=0){timeFill.style.width='0%';finish();return;}
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
rafId=raf(tick);
}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),roundsCleared:roundsCleared,misses:misses,maxCombo:maxCombo,maxLength:maxLength,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','cm-over');
var rc=mk('div','cm-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','cm-restitle',GNAME+' 결과'));
var scEl=mk('div','cm-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','cm-ressum',roundsCleared+'판 완성 · 최고 '+maxCombo+'콤보'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','cm-resboost'+(rate?'':' cm-none'),'부스터 +'+pct+'%'));
var noteTxt=(th.mid>1&&th.hi>th.mid)?('완성 '+th.hi+'판 이상 +6% · '+th.mid+'~'+(th.hi-1)+'판 +3% · '+(th.mid-1)+'판 이하 +0%'):('완성 '+th.hi+'판 이상 +6% · 그 외 +0%');
rc.appendChild(mk('div','cm-resnote',noteTxt));
rc.appendChild(mk('div','cm-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','cm-resetc','최고 길이 '+maxLength+' · 실수 '+misses+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
clearOn();
grid.classList.remove('cm-shake');
phase='finished';
rootEl.setAttribute('data-phase','finished');
timeFill.style.width='0%';
var rate=boosterFor(roundsCleared,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
sFin();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[chime-memory] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
clearOn();
grid.classList.remove('cm-shake');
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
clearOn();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
cA();
phase='destroyed';
}
function getState(){
var live=runningNow(),rate=boosterFor(roundsCleared,dur);
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,roundsCleared:roundsCleared,misses:misses,maxLength:maxLength,length:currentLength,inputIndex:inputIndex,pattern:pattern?pattern.slice():[],boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted};
}

grid.addEventListener('click',onGridClick,false);
rootEl.addEventListener('pointerdown',onUnlock,false);
muteBtn.addEventListener('click',onMute,false);
muteBtn.addEventListener('pointerdown',stopP,false);
document.addEventListener('keydown',onKey,false);
updateHud();
setBanner('listen','들어보세요!');
buildDots(2);
rafId=raf(tick);
later(function(){if(runningNow()&&phase==='intro')startRound(2);},INTRO_MS);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var ChimeMemoryGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.ChimeMemoryGame=ChimeMemoryGame;
if(typeof module!=='undefined'&&module.exports)module.exports=ChimeMemoryGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
