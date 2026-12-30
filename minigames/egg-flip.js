'use strict';
/*!
 * 🍳 계란 후라이 뒤집기! (egg-flip) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.EggFlipGame = { id:'egg-flip', name:'🍳 계란 후라이 뒤집기!', emoji:'🍳', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효(≤0·NaN·비숫자) → 10000 · onFinish 자연 종료 시 정확히 1회
 *   stats = { score, baseScore, boosterRate, boosterTier, attempts, flips, perfect, good, misses, drops, burns, combo, maxCombo, eggs, durationMs }
 *   · stop()/destroy() 는 onFinish 0회 · destroy() 는 루트 DOM·스타일 제거
 * · 프라이팬 위 계란의 익힘 링(도넛 게이지)이 0→360° 도는 동안 금색 PERFECT 존(±130ms)·민트 GOOD 존(±330ms)에 닿을 때 뒤집기
 *   PERFECT +3·콤보+1 · GOOD +1·콤보+1 · 너무 빠름=drop(SPLAT!) · 시간 초과=burn(BURNT! 자동 MISS) · MISS 콤보 0
 * · 부스터(10초 기준): 15점↑ +6% / 8~14점 +3% / 7점↓ +0% (30·60초 등은 ×3·×6 선형 스케일) · score = round(base×(1+rate)), 0점→0
 * · 라운드마다 목표 익힘 시간(800~1160ms)·계란 크기·회전 방향·노른자 위치·공중 회전 높이 랜덤 변주
 * · 조작: 화면/버튼 탭·클릭, 위로 스와이프, Space·Enter·ArrowUp (e.repeat·입력 중 키 무시)
 * · 아트: 레트로 1950s 아메리칸 다이너 팝아트(민트·체리·크림 체커 타일, 굵은 잉크 테두리, 하프톤 도트, 크롬, 코믹 버스트 배지) + data-art 부착
 * · Web Audio 합성(지글거림·휙·착지 팡·실패) + HUD 🔊/🔇(aria-pressed) · prefers-reduced-motion 대응
 */
(function(root){
'use strict';
var GID='egg-flip',GNAME='🍳 계란 후라이 뒤집기!',GEMO='🍳';
var SATTR='data-qk-style',SVALUE='egg-flip',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000;
var FLIGHT_MS=430,SETTLE_MS=300,DROP_FLIGHT_MS=480,DROP_RESET_MS=520,BURN_MS=720;
var FRY_MIN=800,FRY_MAX=1160;
var PERFECT_MS=130,GOOD_MS=330;
var BOOST_HI10=15,BOOST_MID10=8;
var EGG_WHITE='M50 9 C64 8 77 14 84 25 C90 35 92 46 89 57 C86 69 77 79 65 86 C54 92 42 92 31 88 C19 84 10 74 7 62 C4 50 8 37 16 27 C24 16 36 10 50 9 Z';
var SPARK_COLORS=['#FFC81F','#35C4A0','#E63946','#FFF6DC'];
function boostTh(dur){return{hi:Math.max(1,Math.round(BOOST_HI10*dur/10000)),mid:Math.max(1,Math.round(BOOST_MID10*dur/10000))};}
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
function removeStyleIfUnused(){var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode&&!document.querySelector('.egf'))st.parentNode.removeChild(st);}
function ptOn(r,f){var a=f*Math.PI*2-Math.PI/2;return[100+r*Math.cos(a),100+r*Math.sin(a)];}
function arcD(r,f0,f1){
if(f0<0)f0=0;if(f1>1)f1=1;
var span=f1-f0;if(span<=0.0008)return '';
if(span>0.998){f1=f0+0.998;span=0.998;}
var a=ptOn(r,f0),b=ptOn(r,f1);
return 'M'+a[0].toFixed(2)+' '+a[1].toFixed(2)+' A'+r+' '+r+' 0 '+(span>0.5?1:0)+' 1 '+b[0].toFixed(2)+' '+b[1].toFixed(2);
}
function burstPts(r1,r2,n){var p=[],i,t,rr;for(i=0;i<n*2;i++){t=(i/(n*2))*Math.PI*2-Math.PI/2;rr=(i%2===0)?r1:r2;p.push((50+rr*Math.cos(t)).toFixed(1)+','+(50+rr*Math.sin(t)).toFixed(1));}return p.join(' ');}

/* ── 인라인 SVG: 프라이팬(체리 레드 림·크롬 핸들) ── */
function buildPan(){
var g=sv('svg',{class:'egf-pan',viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
g.setAttribute('data-art','pan');
var defs=sc(g,'defs',null);
var rg=sc(defs,'radialGradient',{id:'egf-g-pansurf',cx:'42%',cy:'36%',r:'74%'});
sc(rg,'stop',{offset:'0','stop-color':'#5A5A62'});
sc(rg,'stop',{offset:'.6','stop-color':'#2C2C32'});
sc(rg,'stop',{offset:'1','stop-color':'#15151A'});
var lg=sc(defs,'linearGradient',{id:'egf-g-chrome',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(lg,'stop',{offset:'0','stop-color':'#FFFFFF'});
sc(lg,'stop',{offset:'.45','stop-color':'#D7E0E8'});
sc(lg,'stop',{offset:'.56','stop-color':'#93A3B0'});
sc(lg,'stop',{offset:'1','stop-color':'#EEF3F7'});
var hg=sc(g,'g',{transform:'rotate(24 100 100)'});
sc(hg,'rect',{x:156,y:92,width:42,height:16,rx:8,fill:'url(#egf-g-chrome)',stroke:'#141414','stroke-width':4});
sc(hg,'line',{x1:164,y1:96.5,x2:190,y2:96.5,stroke:'#FFFFFF','stroke-width':2.2,opacity:'.9','stroke-linecap':'round'});
sc(hg,'circle',{cx:162,cy:100,r:2.4,fill:'#141414'});
sc(g,'circle',{cx:100,cy:100,r:60,fill:'#E63946',stroke:'#141414','stroke-width':4.5});
sc(g,'path',{d:arcD(56,0.06,0.2),fill:'none',stroke:'#FFFFFF',opacity:'.55','stroke-width':3.2,'stroke-linecap':'round'});
sc(g,'circle',{cx:100,cy:100,r:53,fill:'url(#egf-g-pansurf)',stroke:'#141414','stroke-width':3.5});
sc(g,'path',{d:arcD(47,0.55,0.72),fill:'none',stroke:'#FFFFFF',opacity:'.18','stroke-width':4,'stroke-linecap':'round'});
return g;
}
/* ── 인라인 SVG: 익힘 링(바깥 타이밍 존 밴드 + 안쪽 진행 링·노브) ── */
var ringRefs=null;
function buildRing(){
var s=sv('svg',{class:'egf-ring',viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','doneness-ring');
sc(s,'circle',{cx:100,cy:100,r:88,fill:'none',stroke:'#141414','stroke-width':13});
sc(s,'circle',{cx:100,cy:100,r:88,fill:'none',stroke:'#FFF6DC','stroke-width':7.4});
var zb=sc(s,'path',{class:'egf-zone egf-zone-burn',d:'',fill:'none',stroke:'#E63946','stroke-width':7.4});
var zg=sc(s,'path',{class:'egf-zone egf-zone-good',d:'',fill:'none',stroke:'#35C4A0','stroke-width':7.4});
var zp=sc(s,'path',{class:'egf-zone egf-zone-perf',d:'',fill:'none',stroke:'#FFC81F','stroke-width':7.4});
sc(s,'circle',{cx:100,cy:100,r:74,fill:'none',stroke:'#141414','stroke-width':9});
sc(s,'circle',{cx:100,cy:100,r:74,fill:'none',stroke:'#F1E2C0','stroke-width':4.4});
var pp=sc(s,'path',{class:'egf-prog',d:'',fill:'none',stroke:'#141414','stroke-width':4.4,'stroke-linecap':'round'});
var kg=sc(s,'g',{class:'egf-knob',transform:'rotate(0 100 100)'});
sc(kg,'circle',{cx:100,cy:26,r:6.4,fill:'#FFFDF5',stroke:'#141414','stroke-width':3.4});
sc(kg,'circle',{cx:100,cy:26,r:2.1,fill:'#E63946'});
ringRefs={burn:zb,good:zg,perf:zp,prog:pp,knob:kg};
return s;
}
/* ── 인라인 SVG: 뒤집개(주걱) ── */
function buildSpatula(){
var s=sv('svg',{class:'egf-spat',viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','spatula');
var g=sc(s,'g',{transform:'rotate(30 100 100)'});
sc(g,'rect',{x:64,y:86,width:58,height:28,rx:9,fill:'#E3EAF0',stroke:'#141414','stroke-width':4});
sc(g,'line',{x1:76,y1:95,x2:110,y2:95,stroke:'#141414','stroke-width':3,'stroke-linecap':'round'});
sc(g,'line',{x1:76,y1:105,x2:110,y2:105,stroke:'#141414','stroke-width':3,'stroke-linecap':'round'});
sc(g,'rect',{x:120,y:95,width:30,height:10,rx:5,fill:'#E3EAF0',stroke:'#141414','stroke-width':3.5});
sc(g,'rect',{x:148,y:89,width:48,height:22,rx:11,fill:'#E63946',stroke:'#141414','stroke-width':4});
sc(g,'line',{x1:156,y1:95,x2:188,y2:95,stroke:'#FFFFFF',opacity:'.6','stroke-width':2.6,'stroke-linecap':'round'});
sc(g,'circle',{cx:154,cy:100,r:2.4,fill:'#141414'});
return s;
}
/* ── 인라인 SVG: 탄 연기 ── */
function buildSmoke(){
var s=sv('svg',{class:'egf-smoke',viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','smoke');
sc(s,'path',{d:'M82 88 C74 74 90 64 82 48 C76 36 88 26 90 14',fill:'none',stroke:'#3B2A1C','stroke-width':4.5,'stroke-linecap':'round',opacity:'.85'});
sc(s,'path',{d:'M104 84 C96 68 112 58 104 42 C98 30 110 22 112 10',fill:'none',stroke:'#3B2A1C','stroke-width':4,'stroke-linecap':'round',opacity:'.7'});
sc(s,'path',{d:'M122 90 C116 78 128 70 122 56 C118 46 126 40 128 30',fill:'none',stroke:'#3B2A1C','stroke-width':3.5,'stroke-linecap':'round',opacity:'.6'});
return s;
}
/* ── 인라인 SVG: 쥬크박스 소품 ── */
function buildJukebox(){
var s=sv('svg',{class:'egf-juke',viewBox:'0 0 60 86','aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','jukebox');
sc(s,'path',{d:'M5 84 L5 30 A25 25 0 0 1 55 30 L55 84 Z',fill:'#E63946',stroke:'#141414','stroke-width':3.5,'stroke-linejoin':'round'});
sc(s,'path',{d:'M13 78 L13 33 A17 17 0 0 1 47 33 L47 78 Z',fill:'#FFF6DC',stroke:'#141414','stroke-width':2.5,'stroke-linejoin':'round'});
sc(s,'circle',{cx:30,cy:40,r:8.5,fill:'#141414'});
sc(s,'circle',{cx:30,cy:40,r:3,fill:'#FFC81F'});
sc(s,'line',{x1:19,y1:57,x2:41,y2:57,stroke:'#141414','stroke-width':2.4,'stroke-linecap':'round'});
sc(s,'line',{x1:19,y1:63,x2:41,y2:63,stroke:'#141414','stroke-width':2.4,'stroke-linecap':'round'});
sc(s,'line',{x1:19,y1:69,x2:41,y2:69,stroke:'#141414','stroke-width':2.4,'stroke-linecap':'round'});
sc(s,'circle',{cx:13,cy:30,r:2.3,fill:'#FFC81F',stroke:'#141414','stroke-width':1.2});
sc(s,'circle',{cx:21,cy:14,r:2.3,fill:'#35C4A0',stroke:'#141414','stroke-width':1.2});
sc(s,'circle',{cx:30,cy:8.5,r:2.3,fill:'#FFC81F',stroke:'#141414','stroke-width':1.2});
sc(s,'circle',{cx:39,cy:14,r:2.3,fill:'#35C4A0',stroke:'#141414','stroke-width':1.2});
sc(s,'circle',{cx:47,cy:30,r:2.3,fill:'#FFC81F',stroke:'#141414','stroke-width':1.2});
sc(s,'rect',{x:2,y:80,width:56,height:5,rx:2,fill:'#141414'});
return s;
}
/* ── 인라인 SVG: 계란 후라이(흰자 블롭 + 노른자 + 하이라이트) ── */
function buildEgg(){
var e=mk('div','egf-egg');
e.setAttribute('data-art','egg-raw');
e.setAttribute('aria-hidden','true');
var s=sv('svg',{class:'egf-eggsvg',viewBox:'0 0 100 100'});
var defs=sc(s,'defs',null);
var rg=sc(defs,'radialGradient',{id:'egf-g-yolk',cx:'38%',cy:'34%',r:'72%'});
sc(rg,'stop',{offset:'0','stop-color':'#FFF0A8'});
sc(rg,'stop',{offset:'.5','stop-color':'#FFC01E'});
sc(rg,'stop',{offset:'1','stop-color':'#F08A00'});
var rot=sc(s,'g',{class:'egf-eggrot'});
sc(rot,'path',{class:'egf-egwhite',d:EGG_WHITE});
var yg=sc(rot,'g',{class:'egf-yolkg'});
sc(yg,'circle',{class:'egf-yolk',cx:50,cy:50,r:18});
sc(yg,'ellipse',{class:'egf-glint',cx:44,cy:43.5,r:5.6,ry:3.6,fill:'#FFFFFF',opacity:'0.7'});
e.appendChild(s);
return e;
}

var CSS_TEXT=`.egf,.egf *,.egf *::before,.egf *::after{box-sizing:border-box}
.egf{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.6vw,16px);padding-bottom:calc(clamp(6px,1.6vw,16px) + env(safe-area-inset-bottom,0px));color:#141414;font-family:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;line-height:1.12;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;background:#8FE0CC}
.egf-wall{position:absolute;inset:0;z-index:0;background-color:#FFF6DC;background-image:conic-gradient(#FFF6DC 25%,#7FD8C4 0 50%,#FFF6DC 0 75%,#7FD8C4 0);background-size:64px 64px;background-position:center}
.egf-dots{position:absolute;inset:0;z-index:0;pointer-events:none;background-image:radial-gradient(rgba(20,20,20,.22) 1.5px,transparent 1.7px);background-size:10px 10px;-webkit-mask-image:radial-gradient(115% 95% at 50% 50%,transparent 48%,#000 100%);mask-image:radial-gradient(115% 95% at 50% 50%,transparent 48%,#000 100%)}
.egf-card{position:relative;z-index:2;display:flex;flex-direction:column;width:min(100%,470px);height:min(100%,760px);max-height:100%;gap:clamp(5px,.9vh,8px);padding:clamp(8px,1.5vh,13px) clamp(9px,2.4vw,14px) clamp(10px,1.7vh,14px);border-radius:28px;border:4px solid #141414;background:#FFFBF0;box-shadow:0 7px 0 #141414,0 16px 28px rgba(20,20,20,.3)}
.egf-hud{display:flex;align-items:center;gap:7px}
.egf-chip{display:flex;align-items:center;gap:6px;padding:4px 11px 5px;border:3px solid #141414;border-radius:999px;background:#FFC81F;box-shadow:2px 2px 0 #141414;white-space:nowrap}
.egf-chiplab{font-size:clamp(9.5px,1.4vh,11.5px);font-weight:900;letter-spacing:.07em;color:#141414}
.egf-scorev{font-size:clamp(19px,3vh,25px);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.egf-combochip{background:#35C4A0}
.egf-combochip.egf-hot{background:#E63946;color:#FFF6DC}
.egf-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:3px solid #141414;background:radial-gradient(circle at 35% 28%,#FFFFFF,#DCE5EC 55%,#9FB0BD);box-shadow:2px 3px 0 #141414;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation}
.egf-mute:active{transform:translateY(1px)}
.egf-mute:focus-visible,.egf-flipbtn:focus-visible{outline:3px solid #2FB89A;outline-offset:2px}
.egf-timebar{position:relative;height:15px;border-radius:999px;border:3px solid #141414;background:#FFF6DC;overflow:hidden;box-shadow:2px 2px 0 #141414}
.egf-timefill{display:block;height:100%;width:100%;background:linear-gradient(180deg,#FFDC5E 0%,#FFC81F 55%,#F0A800 100%)}
.egf-timebar.egf-low .egf-timefill{background:linear-gradient(180deg,#FF6A75,#E63946);animation:egf-blink .45s steps(2,end) infinite}
@keyframes egf-blink{0%,100%{opacity:1}50%{opacity:.55}}
.egf-legend{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}
.egf-lg{display:inline-flex;align-items:center;gap:5px;padding:2px 9px 3px;border:2.5px solid #141414;border-radius:999px;background:#FFF6DC;font-size:clamp(10.5px,1.65vh,13px);font-weight:900;letter-spacing:.01em;white-space:nowrap}
.egf-dot{display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid #141414}
.egf-dot-y{background:#FFC81F}
.egf-dot-m{background:#35C4A0}
.egf-stage{position:relative;flex:1 1 auto;min-height:0;border-radius:20px;border:3.5px solid #141414;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#FFF6DC;box-shadow:inset 0 0 0 2px #FFF6DC}
.egf-stagewall{position:absolute;left:0;right:0;top:0;height:70%;background-color:#FFF6DC;background-image:conic-gradient(#FFF6DC 25%,#8FE0CC 0 50%,#FFF6DC 0 75%,#8FE0CC 0);background-size:44px 44px;background-position:center top}
.egf-stagewall::after{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(20,20,20,.16) 1.25px,transparent 1.45px);background-size:9px 9px;-webkit-mask-image:linear-gradient(180deg,rgba(0,0,0,.9),transparent 62%);mask-image:linear-gradient(180deg,rgba(0,0,0,.9),transparent 62%)}
.egf-counter{position:absolute;left:0;right:0;bottom:0;height:30%;border-top:4px solid #141414;background:#E63946;background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.13) 0 16px,transparent 16px 48px),linear-gradient(180deg,#F45B66 0%,#E63946 45%,#BE1F2D 100%)}
.egf-counter::before{content:"";position:absolute;left:0;right:0;top:0;height:11px;background:linear-gradient(180deg,#FFFFFF 0%,#D7E0E8 42%,#8E9DA9 58%,#F2F6F9 100%);border-bottom:3.5px solid #141414}
.egf-dinerbadge{position:absolute;left:8px;top:8px;z-index:5;display:flex;align-items:center;gap:4px;padding:3px 9px 4px;border:3px solid #141414;border-radius:10px;background:#FFC81F;box-shadow:2px 2px 0 #141414;transform:rotate(-4deg);font-size:clamp(10px,1.7vh,13px);font-weight:900;letter-spacing:.08em;line-height:1;pointer-events:none}
.egf-dbst{color:#E63946;font-size:.95em}
.egf-juke{position:absolute;left:8px;bottom:8px;z-index:5;width:clamp(38px,7.6vh,56px);height:auto;display:block;pointer-events:none;filter:drop-shadow(2px 2px 0 rgba(20,20,20,.55))}
.egf-panwrap{position:relative;z-index:4;width:min(90%,360px);aspect-ratio:1/1;flex:0 0 auto}
.egf-pan,.egf-ring,.egf-spat,.egf-smoke{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.egf-ring{z-index:1;transition:opacity .15s}
.egf-pan{z-index:2}
.egf-panwrap.egf-flipping .egf-ring{opacity:.35}
.egf-spat{z-index:3;opacity:0}
.egf-panwrap.egf-flipping .egf-spat{animation:egf-spat 430ms ease-out both}
.egf-egg{z-index:4;position:absolute;left:50%;top:50%;width:54%;aspect-ratio:1/1;pointer-events:none;will-change:transform;transform:translate(-50%,-50%) scale(var(--egf-sz,1))}
.egf-eggsvg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 0 rgba(20,20,20,.35))}
.egf-egwhite{stroke:#141414;stroke-width:2.6;stroke-linejoin:round;fill:#FFF3CE}
.egf-yolk{fill:#F7B733;stroke:#141414;stroke-width:2.2}
.egf-egg-hot .egf-egwhite{fill:#FFFBF0}
.egf-egg-hot .egf-yolk{fill:#FFB300}
.egf-egg-good .egf-egwhite{fill:#FFFEF7}
.egf-egg-good .egf-yolk{fill:#F9A825}
.egf-egg-perfect .egf-egwhite{fill:#FFFEF2;stroke:#E8A200}
.egf-egg-perfect .egf-yolk{fill:url(#egf-g-yolk);stroke:#B36B00}
.egf-egg-perfect{filter:drop-shadow(0 0 12px rgba(255,200,31,.95))}
.egf-egg-burnt .egf-egwhite{fill:#6B4423}
.egf-egg-burnt .egf-yolk{fill:#2F1B0B}
.egf-egg-burnt .egf-glint{display:none}
.egf-egg-flight{animation:egf-flip 430ms linear both}
@keyframes egf-flip{0%{transform:translate(-50%,-50%) translate(0,0) rotate(0deg) scale(var(--egf-sz,1))}50%{transform:translate(-50%,-50%) translate(0,calc(var(--egf-h,110px) * -1)) rotate(calc(var(--egf-dir,1) * 180deg)) scale(var(--egf-sz,1))}100%{transform:translate(-50%,-50%) translate(0,0) rotate(calc(var(--egf-dir,1) * 360deg)) scale(var(--egf-sz,1))}}
.egf-egg-land{animation:egf-land 200ms ease-out}
@keyframes egf-land{0%{transform:translate(-50%,-50%) scale(calc(var(--egf-sz,1) * 1.12),calc(var(--egf-sz,1) * .84))}55%{transform:translate(-50%,-50%) scale(calc(var(--egf-sz,1) * .94),calc(var(--egf-sz,1) * 1.07))}100%{transform:translate(-50%,-50%) scale(var(--egf-sz,1))}}
.egf-egg-drop{animation:egf-drop 480ms cubic-bezier(.3,.1,.6,1) forwards}
@keyframes egf-drop{0%{transform:translate(-50%,-50%) translate(0,0) rotate(0deg) scale(var(--egf-sz,1))}35%{transform:translate(-50%,-50%) translate(calc(var(--egf-dx,-110px) * .45),calc(var(--egf-dy,130px) * -.75)) rotate(calc(var(--egf-dir,1) * 170deg)) scale(var(--egf-sz,1))}70%{transform:translate(-50%,-50%) translate(calc(var(--egf-dx,-110px) * .85),calc(var(--egf-dy,130px) * -.25)) rotate(calc(var(--egf-dir,1) * 300deg)) scale(var(--egf-sz,1))}100%{transform:translate(-50%,-50%) translate(var(--egf-dx,-110px),var(--egf-dy,130px)) rotate(calc(var(--egf-dir,1) * 400deg)) scale(calc(var(--egf-sz,1) * 1.15),calc(var(--egf-sz,1) * .5))}}
.egf-smoke{z-index:6;opacity:0}
.egf-panwrap.egf-burnt .egf-smoke{opacity:1;animation:egf-smokeup 650ms ease-out infinite}
@keyframes egf-smokeup{0%{transform:translateY(6px);opacity:.35}60%{transform:translateY(-4px);opacity:.95}100%{transform:translateY(-12px);opacity:0}}
.egf-sparks{position:absolute;inset:0;z-index:7;pointer-events:none}
.egf-spark{position:absolute;left:50%;top:50%;width:clamp(8px,1.6vh,12px);height:clamp(8px,1.6vh,12px);border-radius:50%;border:2px solid #141414;animation:egf-spk 600ms ease-out forwards}
@keyframes egf-spk{0%{transform:translate(-50%,-50%) translate(var(--egf-sx,0px),var(--egf-sy,0px)) scale(1.1);opacity:1}100%{transform:translate(-50%,-50%) translate(var(--egf-dx,0px),var(--egf-dy,0px)) scale(.2);opacity:0}}
.egf-vbadge{position:absolute;left:50%;top:clamp(4px,1.3vh,10px);z-index:8;width:clamp(92px,17vh,128px);aspect-ratio:1/1;transform:translateX(-50%) scale(.5) rotate(-6deg);opacity:0;pointer-events:none;display:flex;align-items:center;justify-content:center}
.egf-vbadge.egf-vb-on{animation:egf-vbpop 300ms cubic-bezier(.2,1.5,.4,1) forwards}
@keyframes egf-vbpop{0%{transform:translateX(-50%) scale(.4) rotate(-14deg);opacity:0}60%{transform:translateX(-50%) scale(1.12) rotate(2deg);opacity:1}100%{transform:translateX(-50%) scale(1) rotate(-3deg);opacity:1}}
.egf-vbadge.egf-vb-flip{width:clamp(70px,12vh,92px)}
.egf-vb-burst{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible}
.egf-vb-poly{stroke:#141414;stroke-width:3.6;stroke-linejoin:round;fill:#FFC81F}
.egf-vb-in{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;text-align:center;line-height:1;padding:0 10%}
.egf-vb-main{font-size:clamp(13px,2.35vh,19px);font-weight:900;letter-spacing:.02em;white-space:nowrap}
.egf-vb-pts{font-size:clamp(9.5px,1.7vh,12.5px);font-weight:900;white-space:nowrap}
.egf-vbadge.egf-vb-perfect .egf-vb-poly{fill:#FFC81F}
.egf-vbadge.egf-vb-good .egf-vb-poly{fill:#35C4A0}
.egf-vbadge.egf-vb-flip .egf-vb-poly{fill:#FFF6DC}
.egf-vbadge.egf-vb-drop .egf-vb-poly{fill:#E63946}
.egf-vbadge.egf-vb-drop .egf-vb-main,.egf-vbadge.egf-vb-drop .egf-vb-pts{color:#FFF6DC}
.egf-vbadge.egf-vb-burn .egf-vb-poly{fill:#2E2014}
.egf-vbadge.egf-vb-burn .egf-vb-main{color:#FF9B3D}
.egf-vbadge.egf-vb-burn .egf-vb-pts{color:#FFE0B8}
.egf-guide{position:absolute;left:50%;bottom:clamp(5px,1.2vh,10px);transform:translateX(-50%);z-index:5;padding:3px 10px 4px;border:2.5px solid #141414;border-radius:999px;background:rgba(255,246,220,.94);font-size:clamp(9.5px,1.55vh,12px);font-weight:900;white-space:nowrap;pointer-events:none;color:#141414}
.egf-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.egf-actions{display:flex;justify-content:center}
.egf-flipbtn{position:relative;width:100%;height:clamp(72px,10.6vh,90px);border-radius:22px;border:4px solid #141414;background:linear-gradient(180deg,#FF6A75 0%,#E63946 52%,#C01F2D 100%);color:#FFF6DC;font-family:inherit;font-weight:900;font-size:clamp(22px,3.3vh,30px);letter-spacing:.02em;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 14px;box-shadow:0 6px 0 #141414,inset 0 3px 0 rgba(255,255,255,.35);text-shadow:2px 2px 0 #141414;touch-action:manipulation}
.egf-flipbtn:active{transform:translateY(4px);box-shadow:0 2px 0 #141414,inset 0 3px 0 rgba(255,255,255,.25)}
.egf-key{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-family:inherit;font-size:clamp(10px,1.5vh,12px);font-weight:900;padding:4px 8px;border-radius:8px;background:linear-gradient(180deg,#FFFFFF,#CBD6DF);color:#141414;border:2px solid #141414;text-shadow:none;box-shadow:1px 2px 0 #141414}
.egf-over{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:14px;border-radius:0;background:rgba(20,20,20,.5)}
.egf-res{position:relative;width:min(100%,380px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:clamp(4px,.9vh,8px);padding:clamp(14px,2.4vh,22px) clamp(12px,3vw,20px);border-radius:22px;border:4px solid #141414;background:#FFFBF0;box-shadow:0 6px 0 #141414,0 14px 30px rgba(0,0,0,.4);text-align:center;animation:egf-rise 240ms ease-out}
.egf-res::before{content:"";position:absolute;inset:0;border-radius:18px;pointer-events:none;background-image:radial-gradient(rgba(230,57,70,.22) 1.4px,transparent 1.6px);background-size:9px 9px;-webkit-mask-image:radial-gradient(70% 55% at 100% 0,#000,transparent 78%);mask-image:radial-gradient(70% 55% at 100% 0,#000,transparent 78%)}
@keyframes egf-rise{0%{transform:translateY(16px) scale(.95);opacity:0}100%{transform:none;opacity:1}}
.egf-res-title{position:relative;font-size:clamp(14px,2.2vh,18px);font-weight:900;letter-spacing:.02em}
.egf-res-score{position:relative;font-size:clamp(48px,9.5vh,68px);font-weight:900;line-height:1;color:#141414;text-shadow:3px 3px 0 #FFC81F}
.egf-res-score small{font-size:.34em;margin-left:4px;text-shadow:none;color:#444}
.egf-res-boost{position:relative;display:inline-block;padding:5px 15px 6px;border-radius:999px;border:3px solid #141414;font-size:clamp(14px,2.1vh,17px);font-weight:900;background:#FFC81F;box-shadow:2px 2px 0 #141414}
.egf-res-boost.egf-high{background:#FFC81F}
.egf-res-boost.egf-mid{background:#35C4A0}
.egf-res-boost.egf-none{background:#EBDFC8;color:#6f6350}
.egf-res-sum{position:relative;font-size:clamp(13px,2vh,16px);font-weight:900}
.egf-res-note{position:relative;font-size:clamp(10.5px,1.6vh,12.5px);font-weight:700;color:#5c5245}
.egf-res-base{position:relative;font-size:clamp(11.5px,1.8vh,14px);font-weight:900;color:#141414}
.egf-res-etc{position:relative;font-size:clamp(10.5px,1.6vh,12.5px);font-weight:700;color:#5c5245}
@media (min-width:768px) and (max-width:1180px) and (orientation:landscape){.egf-card{width:min(100%,520px)}}
@media (max-width:560px){.egf-flipbtn{height:82px}.egf-key{display:none}}
@media (max-height:640px){.egf-panwrap{width:min(62%,265px)}.egf-flipbtn{height:66px}}
@media (hover:none){.egf-key{display:none}}
@media (prefers-reduced-motion:reduce){.egf-timebar.egf-low .egf-timefill{animation:none}.egf-egg-flight,.egf-egg-land{animation:none}.egf-egg-drop{animation:none;opacity:.4}.egf-panwrap.egf-flipping .egf-spat{animation:none;opacity:0}.egf-panwrap.egf-burnt .egf-smoke{animation:none;opacity:.85}.egf-spark{display:none}.egf-vbadge.egf-vb-on{animation:none;opacity:1;transform:translateX(-50%) scale(1) rotate(-3deg)}.egf-res{animation:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,round:0,eggs:0,score:0,baseScore:0,combo:0,maxCombo:0,perfect:0,good:0,misses:0,drops:0,burns:0,attempts:0,flips:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false,finished:false,stopped:true,destroyed:false,locked:true,lastVerdict:null,lastOffsetMs:null,doneness:0,timeToTargetMs:null,targetFryMs:0};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[egg-flip] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur);
var perfectMs=PERFECT_MS,goodMs=GOOD_MS;
var finished=false,stopped=false,destroyed=false,phase='idle';
var round=0,eggs=0,attempts=0,flips=0,perfect=0,good=0,misses=0,drops=0,burns=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
var lastVerdict=null,lastOffsetMs=null;
var fryMs=1000,viewSpan=1500,eggStart=0,hotOn=false;
var startedAt=nowT(),endAt=startedAt+dur;
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,sizzleMaster=null,noiseSeed=97531,overEl=null,eggEl=null,closeTimerId=0;
var ptrId=null,ptrX=0,ptrY=0;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','egf');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','idle');
rootEl.setAttribute('data-round','0');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
var wall=mk('div','egf-wall');wall.setAttribute('aria-hidden','true');wall.setAttribute('data-art','diner-wall');
var dots=mk('div','egf-dots');dots.setAttribute('aria-hidden','true');dots.setAttribute('data-art','halftone-dots');
rootEl.appendChild(wall);rootEl.appendChild(dots);
var card=mk('div','egf-card');
var hud=mk('div','egf-hud');
var scoreChip=mk('div','egf-chip egf-scorechip');
scoreChip.appendChild(mk('span','egf-chiplab','SCORE'));
var scoreV=mk('b','egf-scorev','0');
scoreChip.appendChild(scoreV);
var comboChip=mk('div','egf-chip egf-combochip');
comboChip.appendChild(mk('span','egf-chiplab','COMBO'));
var comboV=mk('b','egf-scorev','×0');
comboChip.appendChild(comboV);
var muteBtn=mk('button','egf-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hud.appendChild(scoreChip);hud.appendChild(comboChip);hud.appendChild(muteBtn);
card.appendChild(hud);
var timeEl=mk('div','egf-timebar');
var timeFill=mk('i','egf-timefill');
timeEl.appendChild(timeFill);
card.appendChild(timeEl);
var legend=mk('div','egf-legend');
var lgP=mk('span','egf-lg');lgP.appendChild(mk('i','egf-dot egf-dot-y'));lgP.appendChild(mk('span','','PERFECT +3'));
var lgG=mk('span','egf-lg');lgG.appendChild(mk('i','egf-dot egf-dot-m'));lgG.appendChild(mk('span','','GOOD +1'));
legend.appendChild(lgP);legend.appendChild(lgG);
card.appendChild(legend);
var stage=mk('div','egf-stage');
var stageWall=mk('div','egf-stagewall');stageWall.setAttribute('aria-hidden','true');stageWall.setAttribute('data-art','diner-checker');
var counter=mk('div','egf-counter');counter.setAttribute('aria-hidden','true');counter.setAttribute('data-art','counter');
var db=mk('div','egf-dinerbadge');db.setAttribute('data-art','diner-badge');db.setAttribute('aria-hidden','true');
db.appendChild(mk('span','egf-dbst','★'));db.appendChild(mk('span','egf-dbtx','DINER'));db.appendChild(mk('span','egf-dbst','★'));
stage.appendChild(stageWall);stage.appendChild(counter);stage.appendChild(db);
stage.appendChild(buildJukebox());
var panwrap=mk('div','egf-panwrap');
var ringSvg=buildRing();
panwrap.appendChild(ringSvg);
panwrap.appendChild(buildPan());
panwrap.appendChild(buildSpatula());
var smokeEl=buildSmoke();
panwrap.appendChild(smokeEl);
var sparksEl=mk('div','egf-sparks');sparksEl.setAttribute('aria-hidden','true');
panwrap.appendChild(sparksEl);
stage.appendChild(panwrap);
var badgeEl=mk('div','egf-vbadge');
badgeEl.setAttribute('data-art','verdict-badge');badgeEl.setAttribute('aria-hidden','true');
var vbBurst=sv('svg',{class:'egf-vb-burst',viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});
sc(vbBurst,'polygon',{class:'egf-vb-poly',points:burstPts(49,39,13)});
badgeEl.appendChild(vbBurst);
var vbIn=mk('div','egf-vb-in');
var vbMain=mk('span','egf-vb-main','');
var vbPts=mk('span','egf-vb-pts','');
vbIn.appendChild(vbMain);vbIn.appendChild(vbPts);
badgeEl.appendChild(vbIn);
stage.appendChild(badgeEl);
var guide=mk('div','egf-guide','⬆ 위로 스와이프 · 탭 · Space');
guide.setAttribute('aria-hidden','true');
stage.appendChild(guide);
var srEl=mk('div','egf-sr','');
srEl.setAttribute('role','status');srEl.setAttribute('aria-live','polite');
stage.appendChild(srEl);
card.appendChild(stage);
var actions=mk('div','egf-actions');
var flipBtn=mk('button','egf-flipbtn');
flipBtn.type='button';flipBtn.setAttribute('data-art','flip-button');flipBtn.setAttribute('aria-label','계란 뒤집기');
flipBtn.appendChild(mk('span','egf-btxt',GEMO+' 뒤집기!'));
flipBtn.appendChild(mk('kbd','egf-key','Space ↑'));
actions.appendChild(flipBtn);
card.appendChild(actions);
rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function updateHud(){
scoreV.textContent=String(baseScore);
comboV.textContent='×'+combo;
comboChip.classList.toggle('egf-hot',combo>=3);
}

/* ── 사운드 (Web Audio 합성) ── */
function startSizzle(){
if(!actx||sizzleMaster)return;
try{
var sr=actx.sampleRate||44100,len=Math.max(1,Math.floor(sr*1.5));
var buf=actx.createBuffer(1,len,sr),d=buf.getChannelData(0),i;
for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;d[i]=(noiseSeed/2147483648-1)*0.75;}
var src=actx.createBufferSource();src.buffer=buf;src.loop=true;
var hp=actx.createBiquadFilter();hp.type='highpass';hp.frequency.value=2400;
var lp=actx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=7600;
var modG=actx.createGain();modG.gain.value=0.042;
var lfo=actx.createOscillator();lfo.type='sine';lfo.frequency.value=11;
var lfoG=actx.createGain();lfoG.gain.value=0.012;
lfo.connect(lfoG);lfoG.connect(modG.gain);
var master=actx.createGain();master.gain.value=0.0001;
src.connect(hp);hp.connect(lp);lp.connect(modG);modG.connect(master);master.connect(actx.destination);
src.start(0);lfo.start(0);
sizzleMaster=master;
}catch(e){}
}
function sizzle(on){
if(!actx||!sizzleMaster)return;
try{var t=actx.currentTime;sizzleMaster.gain.cancelScheduledValues(t);sizzleMaster.gain.setTargetAtTime((on&&!muted)?1:0.0001,t,0.05);}catch(e){}
}
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();startSizzle();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;sizzleMaster=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var src=c.createBufferSource();src.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);src.connect(flt);flt.connect(gn);gn.connect(c.destination);src.start(t0);src.stop(t0+d+0.02);}catch(e){}}
function sWhoosh(){nz(0.15,0.09,1850,0);tone({from:360,to:820,dur:0.15,type:'triangle',vol:0.09});tone({from:600,to:1200,dur:0.12,type:'sine',vol:0.05,delay:0.04});}
function sLandPerfect(){nz(0.05,0.16,950,0);tone({from:880,to:1318,dur:0.12,type:'triangle',vol:0.13});tone({from:1318,dur:0.22,type:'triangle',vol:0.12,delay:0.06});tone({from:1760,dur:0.26,type:'sine',vol:0.08,delay:0.12});}
function sLandGood(){nz(0.05,0.1,700,0);tone({from:420,to:300,dur:0.12,type:'triangle',vol:0.11});}
function sSplat(){nz(0.2,0.17,300,0);tone({from:240,to:85,dur:0.24,type:'triangle',vol:0.13});}
function sBurn(){nz(0.34,0.09,520,0);tone({from:160,to:95,dur:0.3,type:'sawtooth',vol:0.08});}
function sFin(){var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}

/* ── 표시·연출 ── */
function showBadge(kind,main,pts){
vbMain.textContent=main;vbPts.textContent=pts;
badgeEl.className='egf-vbadge egf-vb-'+kind;
void badgeEl.offsetWidth;
badgeEl.classList.add('egf-vb-on');
if(main)srEl.textContent=main+(pts?' '+pts:'');
}
function applyProgress(p){
var d=arcD(74,0,p);
ringRefs.prog.setAttribute('d',d);
ringRefs.knob.setAttribute('transform','rotate('+(p*360).toFixed(2)+' 100 100)');
}
function clearSparks(){clear(sparksEl);}
function spawnSparks(){
if(reduceMotion)return;
var n=10,i;
for(i=0;i<n;i++){
var a=(i/n)*Math.PI*2+Math.random()*0.5,r0=34+Math.random()*22,d=r0+26+Math.random()*30;
var sp=mk('i','egf-spark');
sp.style.background=SPARK_COLORS[i%SPARK_COLORS.length];
sp.style.setProperty('--egf-sx',Math.round(Math.cos(a)*r0)+'px');
sp.style.setProperty('--egf-sy',Math.round(Math.sin(a)*r0-6)+'px');
sp.style.setProperty('--egf-dx',Math.round(Math.cos(a)*d)+'px');
sp.style.setProperty('--egf-dy',Math.round(Math.sin(a)*d-12)+'px');
sparksEl.appendChild(sp);
}
later(function(){clearSparks();},620);
}

/* ── 라운드 ── */
function spawnRound(){
clearSparks();
badgeEl.className='egf-vbadge';
panwrap.classList.remove('egf-flipping','egf-burnt');
if(eggEl&&eggEl.parentNode)eggEl.parentNode.removeChild(eggEl);
var pw=0;try{pw=panwrap.getBoundingClientRect().width||0;}catch(e){}
if(!(pw>0))pw=300;
var size=0.86+Math.random()*0.26;
var rot=randInt(360);
var yx=(Math.random()*2-1)*6.5,yy=(Math.random()*2-1)*6.5;
var dir=Math.random()<0.5?-1:1;
var fry=Math.round(FRY_MIN+Math.random()*(FRY_MAX-FRY_MIN));
var span=fry+goodMs+Math.round(goodMs*0.45);
var h=pw*(0.34+Math.random()*0.14);
var jx=(Math.random()*2-1)*pw*0.018,jy=(Math.random()*2-1)*pw*0.018;
var ddx=-pw*(0.34+Math.random()*0.1),ddy=pw*(0.40+Math.random()*0.08);
eggEl=buildEgg();
eggEl.style.setProperty('--egf-sz',size.toFixed(3));
eggEl.style.setProperty('--egf-dir',String(dir));
eggEl.style.setProperty('--egf-h',h.toFixed(1)+'px');
eggEl.style.setProperty('--egf-dx',ddx.toFixed(1)+'px');
eggEl.style.setProperty('--egf-dy',ddy.toFixed(1)+'px');
eggEl.style.left='calc(50% + '+jx.toFixed(1)+'px)';
eggEl.style.top='calc(50% + '+jy.toFixed(1)+'px)';
var rotG=eggEl.querySelector('.egf-eggrot');if(rotG)rotG.setAttribute('transform','rotate('+rot+' 50 50)');
var yolkG=eggEl.querySelector('.egf-yolkg');if(yolkG)yolkG.setAttribute('transform','translate('+yx.toFixed(2)+' '+yy.toFixed(2)+')');
panwrap.insertBefore(eggEl,smokeEl);
var c=fry/span,ph=perfectMs/span,gh=goodMs/span,pb=(fry+goodMs)/span;
ringRefs.good.setAttribute('d',arcD(88,c-gh,pb));
ringRefs.perf.setAttribute('d',arcD(88,c-ph,c+ph));
ringRefs.burn.setAttribute('d',arcD(88,pb,Math.min(1,pb+0.055)));
ringRefs.prog.setAttribute('d','');
ringRefs.knob.setAttribute('transform','rotate(0 100 100)');
fryMs=fry;viewSpan=span;eggStart=nowT();hotOn=false;eggs++;
rootEl.setAttribute('data-round',String(round));
phase='frying';rootEl.setAttribute('data-phase','frying');
sizzle(true);
}
function nextRound(){
if(!runningNow())return;
round++;
spawnRound();
}

/* ── 판정 ── */
function landEgg(kind){
if(!runningNow()||phase!=='flipping')return;
panwrap.classList.remove('egf-flipping');
eggEl.className='egf-egg egf-egg-land egf-egg-'+kind;
eggEl.setAttribute('data-art','egg-'+kind);
if(kind==='perfect'){showBadge('perfect','PERFECT!','+3점');sLandPerfect();spawnSparks();}
else{showBadge('good','GOOD!','+1점');sLandGood();}
phase='settle';rootEl.setAttribute('data-phase','settle');
later(function(){if(runningNow()&&phase==='settle')nextRound();},SETTLE_MS);
}
function flipSuccess(kind){
var gain=kind==='perfect'?3:1;
if(kind==='perfect')perfect++;else good++;
flips++;baseScore+=gain;combo++;if(combo>maxCombo)maxCombo=combo;
lastVerdict=kind;
updateHud();
sizzle(false);
panwrap.classList.add('egf-flipping');
eggEl.className='egf-egg egf-egg-flight';
eggEl.setAttribute('data-art','egg-flying');
showBadge('flip','FLIP!','');
sWhoosh();
phase='flipping';rootEl.setAttribute('data-phase','flipping');
later(function(){landEgg(kind);},FLIGHT_MS);
}
function missDrop(){
misses++;drops++;combo=0;lastVerdict='drop';
updateHud();
sizzle(false);
panwrap.classList.add('egf-flipping');
eggEl.className='egf-egg egf-egg-drop';
eggEl.setAttribute('data-art','egg-drop');
showBadge('flip','FLIP!','');
sWhoosh();
phase='flipping';rootEl.setAttribute('data-phase','flipping');
later(function(){
if(!runningNow()||phase!=='flipping')return;
panwrap.classList.remove('egf-flipping');
showBadge('drop','SPLAT!','너무 빨라!');
sSplat();
phase='reset';rootEl.setAttribute('data-phase','reset');
later(function(){if(runningNow()&&phase==='reset')nextRound();},DROP_RESET_MS);
},DROP_FLIGHT_MS);
}
function missBurn(){
misses++;burns++;combo=0;lastVerdict='burn';
updateHud();
sizzle(false);
panwrap.classList.add('egf-burnt');
eggEl.className='egf-egg egf-egg-burnt';
eggEl.setAttribute('data-art','egg-burnt');
showBadge('burn','BURNT!','타 버렸어!');
sBurn();
phase='burned';rootEl.setAttribute('data-phase','burned');
later(function(){if(runningNow()&&phase==='burned')nextRound();},BURN_MS);
}
function doFlip(){
if(!runningNow())return;
var t=nowT();
if(t>=endAt){finish();return;}
if(phase!=='frying')return;
iA();
var el=t-eggStart;
var dt=el-fryMs;
attempts++;
lastOffsetMs=Math.round(dt);
var ad=Math.abs(dt);
if(ad<=PERFECT_MS){flipSuccess('perfect');}
else if(ad<=GOOD_MS){flipSuccess('good');}
else if(dt<-GOOD_MS){missDrop();}
else{missBurn();}
}

/* ── 입력 ── */
function onClick(ev){
if(ev.button!=null&&ev.button!==0)return;
var tg=ev.target;
if(tg===muteBtn||(muteBtn.contains&&muteBtn.contains(tg)))return;
userActed=true;
doFlip();
}
function onPD(e){
if(!runningNow())return;
var tg=e.target;
if(tg===muteBtn||(muteBtn.contains&&muteBtn.contains(tg)))return;
if(e.pointerType==='mouse'&&e.button!==0)return;
ptrId=e.pointerId;ptrX=e.clientX;ptrY=e.clientY;
}
function onPU(e){
if(ptrId===null||e.pointerId!==ptrId)return;
var dx=e.clientX-ptrX,dy=e.clientY-ptrY;
ptrId=null;
if(dy<=-26&&Math.abs(dy)>Math.abs(dx)*1.15){userActed=true;doFlip();}
}
function onPC(){ptrId=null;}
function onKey(e){
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
var k=e.key,cd=e.code||'';
var isFlip=(k==='ArrowUp'||cd==='ArrowUp'||k===' '||k==='Spacebar'||cd==='Space'||k==='Enter'||cd==='Enter'||cd==='NumpadEnter');
if(!isFlip)return;
if(isType(e.target)||isType(document.activeElement))return;
if(!runningNow())return;
if(e.preventDefault)e.preventDefault();
userActed=true;
doFlip();
}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted){iA();sizzle(phase==='frying');tone({from:660,to:880,dur:0.09,vol:0.08});}else sizzle(false);
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
rootEl.removeEventListener('click',onClick,false);
rootEl.removeEventListener('pointerdown',onPD,false);
rootEl.removeEventListener('pointerup',onPU,false);
rootEl.removeEventListener('pointercancel',onPC,false);
muteBtn.removeEventListener('click',onMute,false);
}

/* ── 시간 바·종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT();
var left=endAt-t;if(left<0)left=0;
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
timeEl.classList.toggle('egf-low',left<=Math.min(2500,dur*0.2));
if(phase==='frying'){
var el=t-eggStart;
if(el>fryMs+goodMs){missBurn();}
else{
var p=el/viewSpan;if(p>1)p=1;
applyProgress(p);
if(!hotOn&&el/fryMs>=0.5){hotOn=true;eggEl.classList.add('egf-egg-hot');}
}
}
if(left<=0){finish();return;}
rafId=raf(tick);
}
function statsObj(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),attempts:attempts,flips:flips,perfect:perfect,good:good,misses:misses,drops:drops,burns:burns,combo:combo,maxCombo:maxCombo,eggs:eggs,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','egf-over');
var rc=mk('div','egf-res');
rc.setAttribute('data-art','result-card');
rc.setAttribute('role','status');
rc.appendChild(mk('div','egf-res-title',GNAME+' 결과'));
var scEl=mk('div','egf-res-score',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
var bcls='egf-res-boost'+(rate===0.06?' egf-high':(rate===0.03?' egf-mid':' egf-none'));
rc.appendChild(mk('div',bcls,'부스터 +'+Math.round(rate*100)+'%'));
rc.appendChild(mk('div','egf-res-sum','PERFECT '+perfect+' · GOOD '+good+' · 최고 '+maxCombo+'콤보'));
rc.appendChild(mk('div','egf-res-note','부스터 기준('+Math.round(dur/1000)+'초): '+th.hi+'점 이상 +6% · '+th.mid+'~'+(th.hi-1)+'점 +3% · '+(th.mid-1)+'점 이하 +0%'));
rc.appendChild(mk('div','egf-res-base','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','egf-res-etc','뒤집기 성공 '+flips+'번 · 너무 빠름 '+drops+'번 · 탄 계란 '+burns+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
sizzle(false);
phase='finished';rootEl.setAttribute('data-phase','finished');
var rate=boosterFor(baseScore,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
timeFill.style.width='0%';
timeEl.classList.remove('egf-low');
sFin();
showResult(rate);
var st=statsObj(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[egg-flip] onFinish error:',err);}}
closeTimerId=setTimeout(function(){closeTimerId=0;cA();},1200);
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(closeTimerId){clearTimeout(closeTimerId);closeTimerId=0;}
clearTimers();
detach();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(closeTimerId){clearTimeout(closeTimerId);closeTimerId=0;}
clearTimers();
detach();
cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
removeStyleIfUnused();
}
function getState(){
var live=runningNow();
var rate=boosterFor(baseScore,dur);
var t=nowT();
var frying=live&&phase==='frying';
var done=frying?Math.min(1.3,(t-eggStart)/fryMs):0;
return{id:GID,phase:phase,running:live,round:round,eggs:eggs,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,perfect:perfect,good:good,misses:misses,drops:drops,burns:burns,attempts:attempts,flips:flips,boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(endAt-t)):0,durationMs:dur,muted:muted,finished:finished,stopped:stopped,destroyed:destroyed,locked:!(live&&phase==='frying'),lastVerdict:lastVerdict,lastOffsetMs:lastOffsetMs,doneness:Math.round(done*1000)/1000,timeToTargetMs:frying?Math.round(fryMs-(t-eggStart)):null,targetFryMs:fryMs};
}

rootEl.addEventListener('click',onClick,false);
muteBtn.addEventListener('click',onMute,false);
rootEl.addEventListener('pointerdown',onPD,false);
rootEl.addEventListener('pointerup',onPU,false);
rootEl.addEventListener('pointercancel',onPC,false);
document.addEventListener('keydown',onKey,false);
updateHud();
timeFill.style.width='100%';
nextRound();
rafId=raf(tick);
later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var EggFlipAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.EggFlipGame=EggFlipAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=EggFlipAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
