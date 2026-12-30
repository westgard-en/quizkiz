/*!
 * 🎂 케이크 촛불 톡! (cake-pin) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG)
 * window.CakePinGame = { id:'cake-pin', name:'🎂 케이크 촛불 톡!', emoji:'🎂', start } · module.exports 동일 객체
 * CSS 접두사 ckp- · keyPrefix ck · start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * durationMs 기본 10000 · 30000/60000 · 비유효 → 10000 · onFinish 자연 종료 시 1회(stop/destroy 0회)
 * 흐름: 0.0초 금박 접시 위 딸기 생크림 케이크 윗면(8등분 소켓, 4칸 촛불·4칸 점선 빈 칸) 등장·회전 시작 · 0.2초 입력 활성
 *   위 12시 고정 핀 암(촛불 모양 핀+가이드 점선 ±14° 게이트) 앞을 빈 칸이 지나는 순간 탭/버튼/Space·Enter로 「톡!」
 *   판정: 12시에 가장 가까운 슬롯 중심과 각도 차 ≤ 14°
 *     빈 칸 → 꽂힘 180ms + 칸 점유 + 100+(콤보-1)×20(상한 콤보 11, 최대 +200) + 주기 60ms 단축(최소 2.2/2.0/1.8초)
 *     기존 촛불 → 충돌(흔들림 200ms) + 실수+1 + 콤보 0 + 0.3초 잠금(계속 회전 → 재도전, 즉사 없음)
 *     14° 밖(슬롯 경계) → 「톡」 소리만, 페널티 없음
 *   빈 칸 모두 채우면 클리어: +200 + 촛불 끄기 400ms → 새 케이크(4칸 점유·기본 주기) 슬라이드 인 300ms
 *   회전 주기: 10초 3.2/2.2초 · 30초 3.0/2.0초 · 60초 2.8/1.8초 · 클리어 시 기본 주기로 리셋
 * 부스터(10초): 성공 6↑ +6% / 3~5 +3% / 2↓ 0% · 30초 18/9 · 60초 36/18 · score=round(base×(1+rate))
 * stats={ score, baseScore, boosterRate, boosterTier, placements, collisions, cakesCleared, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='cake-pin',GNAME='🎂 케이크 촛불 톡!',GEMO='🎂',SATTR='data-qk-style',SVALUE='cake-pin',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,INPUT_DELAY=200,PIN_MS=180,COLLIDE_MS=200,LOCK_MS=300,CLEAR_BLOW_MS=400,CLEAR_SLIDE_MS=300,SLOT_DEG=45,PIN_TOL=14,SHORTEN_MS=60;
var CX=160,CY=160,SLOT_R=86,SLOT_Y=CY-SLOT_R;
var INK='#5A3B40';
var CANDLE_COLORS=['#E5546A','#8ED0C0','#F2B84B','#9BB0E8','#E58FB0','#7FBF9E','#F09A5A','#A996E0'];

var CSS_TEXT=`.ckp-root,.ckp-root *,.ckp-root *::before,.ckp-root *::after{box-sizing:border-box}
.ckp-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#5A3B40;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#FFF3F5,#FBDDE4 58%,#F2C3D0)}
.ckp-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,720px);max-height:100%;overflow:hidden;border-radius:24px;border:4px solid #B76E84;background:linear-gradient(180deg,#FFF9F2 0%,#FDEEF0 46%,#F9E2E6 100%);box-shadow:0 12px 28px #5A3B4066,inset 0 0 0 2px #ffffffcc,inset 0 0 0 7px #F8D3DC,inset 0 0 0 9px #B9E3D266}
.ckp-hud{position:relative;z-index:6;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.ckp-chip{display:flex;align-items:baseline;gap:3px;padding:5px 8px 6px;border-radius:999px;background:#ffffffd9;border:2px solid #F1BFCC;box-shadow:0 2px 0 #F1BFCC80;white-space:nowrap}
.ckp-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#B76E84}
.ckp-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#5A3B40;font-variant-numeric:tabular-nums}
.ckp-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #B76E84;background:radial-gradient(circle at 35% 28%,#FFF9F2,#FDE7EC 62%,#F8D3DC);box-shadow:0 3px 0 #D9A0AE,0 5px 9px #5A3B4040;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.ckp-mute:focus-visible,.ckp-pinbtn:focus-visible{outline:3px solid #D9B25F;outline-offset:2px}
.ckp-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#F6DCE2;box-shadow:inset 0 2px 3px #C98A9A66;overflow:hidden}
.ckp-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#E5546A,#F09A5A 45%,#D9B25F 78%,#B9E3D2);transition:width .08s linear}
.ckp-stage{position:relative;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:18px;overflow:hidden;background-color:#FFEEF1;background-image:repeating-conic-gradient(#ffffff4d 0 25%,transparent 0 50%);background-size:30px 30px;box-shadow:inset 0 0 0 2px #ffffff99,inset 0 -8px 14px #C98A9A33;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;padding:clamp(2px,.6vh,6px) 6px}
.ckp-stage::before{content:"";position:absolute;inset:0;background:radial-gradient(72% 62% at 50% 48%,#ffffffb8 0 40%,transparent 72%);pointer-events:none}
.ckp-doily{position:absolute;z-index:1;left:50%;top:50%;transform:translate(-50%,-50%);width:90%;aspect-ratio:1;pointer-events:none;filter:drop-shadow(0 4px 7px #B76E8433)}
.ckp-doily svg,.ckp-bag svg,.ckp-stand svg{display:block;width:100%;height:100%}
.ckp-bag{position:absolute;z-index:1;left:2%;top:4%;width:clamp(40px,8vh,58px);aspect-ratio:1;opacity:.95;pointer-events:none;transform:rotate(-10deg)}
.ckp-stand{position:absolute;z-index:1;right:3%;bottom:3%;width:clamp(40px,8vh,58px);aspect-ratio:1;opacity:.95;pointer-events:none}
.ckp-cakewrap{position:relative;z-index:2;width:min(86%,clamp(200px,46vh,326px));aspect-ratio:1;flex:0 1 auto;display:flex;align-items:center;justify-content:center}
.ckp-cake{position:absolute;inset:0;width:100%;height:100%;display:block;filter:drop-shadow(0 8px 12px #5A3B4040)}
.ckp-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:visible}
.ckp-flame{transform-box:fill-box;transform-origin:50% 100%;animation:ckp-flick 1.1s ease-in-out infinite alternate}
.ckp-candle-new{transform-box:fill-box;transform-origin:50% 50%;animation:ckp-pop 180ms ease-out both}
.ckp-clearing .ckp-flame{animation:ckp-blow 400ms ease-in forwards}
.ckp-shake{animation:ckp-shake 200ms ease-in-out both}
.ckp-slide{animation:ckp-slide 300ms cubic-bezier(.2,.9,.3,1.2) both}
.ckp-verdict{position:absolute;left:50%;top:clamp(4px,1.6vh,10px);transform:translateX(-50%);z-index:8;padding:3px 13px 4px;border-radius:999px;font-size:clamp(11px,1.9vh,14px);font-weight:900;white-space:nowrap;opacity:0;pointer-events:none}
.ckp-verdict.ckp-good{opacity:1;background:#EAF6E4;border:2px solid #3F9E58;color:#23603A;box-shadow:0 2px 0 #3F9E5866}
.ckp-verdict.ckp-bad{opacity:1;background:#FDECEA;border:2px solid #C8553D;color:#8E2A26;box-shadow:0 2px 0 #C8553D55}
.ckp-verdict.ckp-clear{opacity:1;background:#FFF3C4;border:2px solid #D9B25F;color:#6B4A12;box-shadow:0 2px 0 #D9B25F66}
.ckp-verdict.ckp-off{opacity:1;background:#F6EEF0;border:2px solid #C9A9B2;color:#8A6B74}
.ckp-spark{position:absolute;width:9px;height:9px;border-radius:50%;z-index:7;pointer-events:none;animation:ckp-spark 380ms ease-out both}
.ckp-smoke{position:absolute;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle,#ffffffdd,#e9d6da55);z-index:7;pointer-events:none;animation:ckp-smoke 400ms ease-out both}
.ckp-btnrow{position:relative;z-index:5;padding:8px clamp(8px,2.6vw,12px) 0}
.ckp-pinbtn{position:relative;width:100%;height:clamp(80px,11vh,88px);border-radius:20px;border:2.5px solid #B76E84;background:linear-gradient(180deg,#FFD9E2 0%,#F8B9C9 55%,#E58FA6 100%);box-shadow:0 5px 0 #C2708A,0 8px 14px #5A3B4033;font:inherit;color:#5A2A38;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;transition:transform 70ms ease-out;-webkit-tap-highlight-color:transparent;padding:0}
.ckp-pinbtn:active{transform:translateY(3px)}
.ckp-pinbtn-main{font-size:clamp(19px,3.1vh,25px);font-weight:900;letter-spacing:.01em;line-height:1.1;pointer-events:none}
.ckp-pinbtn-k{font-size:clamp(9.5px,1.4vh,11.5px);font-weight:800;color:#9A5368;letter-spacing:.02em;pointer-events:none}
.ckp-foot{position:relative;z-index:2;text-align:center;font-size:clamp(9.5px,1.45vh,11.5px);font-weight:700;color:#A26B7B;padding:5px 8px 8px}
.ckp-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#5A3B4099;animation:ckp-fade .22s ease-out both}
.ckp-res{width:min(100%,360px);padding:18px 16px 16px;border-radius:22px;border:3px solid #B76E84;background:linear-gradient(180deg,#FFF9F2 0%,#FDEFF1 60%,#FBE3E8 100%);box-shadow:0 14px 30px #5A3B4055,inset 0 0 0 2px #ffffffaa;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.ckp-rtitle{font-size:clamp(13px,2.2vh,16px);font-weight:900;color:#B76E84}
.ckp-rscore{font-size:clamp(34px,7vh,46px);font-weight:900;color:#5A3B40;line-height:1.05;font-variant-numeric:tabular-nums}
.ckp-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#FFE9B8,#E9C878);border:2px solid #D9B25F;color:#6B4A12;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #D9B25F88}
.ckp-rbadge.ckp-none{background:linear-gradient(180deg,#F3EAE6,#E4D6D2);border-color:#B9A6A0;color:#6B5B56;box-shadow:0 2px 0 #B9A6A088}
.ckp-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#5A3B40}
.ckp-rnote{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#A26B7B}
.ckp-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#8A6B74}
@keyframes ckp-flick{from{transform:scaleY(1) scaleX(1)}to{transform:scaleY(1.1) scaleX(.94)}}
@keyframes ckp-pop{0%{opacity:0;transform:scale(1.6)}60%{opacity:1;transform:scale(.94)}100%{opacity:1;transform:scale(1)}}
@keyframes ckp-blow{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.2) translateY(-6px)}}
@keyframes ckp-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-1.2deg)}40%{transform:translateX(7px) rotate(1.2deg)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes ckp-slide{0%{opacity:0;transform:scale(.82) translateY(14px)}100%{opacity:1;transform:scale(1) translateY(0)}}
@keyframes ckp-spark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--ckp-dx,0px),var(--ckp-dy,-30px)) scale(.3);opacity:0}}
@keyframes ckp-smoke{0%{transform:translate(0,0) scale(.6);opacity:.9}100%{transform:translate(var(--ckp-dx,0px),var(--ckp-dy,-46px)) scale(1.7);opacity:0}}
@keyframes ckp-fade{from{opacity:0}to{opacity:1}}
.ckp-root[data-reduce="1"] .ckp-flame{animation:none}
.ckp-root[data-reduce="1"] .ckp-candle-new{animation:none}
.ckp-root[data-reduce="1"].ckp-clearing .ckp-flame{animation:none;opacity:0}
.ckp-root[data-reduce="1"] .ckp-shake{animation:none}
.ckp-root[data-reduce="1"] .ckp-slide{animation:none}
.ckp-root[data-reduce="1"] .ckp-spark,.ckp-root[data-reduce="1"] .ckp-smoke{display:none}
.ckp-root[data-reduce="1"] .ckp-over{animation:none}
.ckp-root[data-reduce="1"] .ckp-pinbtn{transition:none}
@media (max-width:400px){.ckp-verdict{font-size:11px}}
@media (max-height:640px){.ckp-btnrow{padding-top:4px}.ckp-pinbtn{height:80px}}
@media (max-height:560px){.ckp-foot{display:none}}`;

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

/* ── 인라인 오리지널 SVG (파티세리 딸기 생크림 스튜디오: 케이크 윗면·소켓·촛불·핀 암·도일리·짤주머니·스탠드) ── */
function pol(r,deg){var a=deg*Math.PI/180;return [CX+r*Math.sin(a),CY-r*Math.cos(a)];}
function arcD(r,d0,d1){var p0=pol(r,d0),p1=pol(r,d1);return 'M'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r+' '+r+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1);}
function gatePath(){
  var a=pol(134,-PIN_TOL),b=pol(134,PIN_TOL),c=pol(118,PIN_TOL),d=pol(118,-PIN_TOL);
  return 'M'+a[0].toFixed(1)+' '+a[1].toFixed(1)+' A134 134 0 0 1 '+b[0].toFixed(1)+' '+b[1].toFixed(1)+' L'+c[0].toFixed(1)+' '+c[1].toFixed(1)+' A118 118 0 0 0 '+d[0].toFixed(1)+' '+d[1].toFixed(1)+' Z';
}
function doilySvg(){
  var s=sv('svg',{viewBox:'0 0 300 300','aria-hidden':'true',focusable:'false'});
  var d='',bumps=18;
  for(var i=0;i<bumps;i++){
    var a0=(i*360/bumps-90)*Math.PI/180,a1=((i+1)*360/bumps-90)*Math.PI/180,am=(a0+a1)/2;
    var x0=150+128*Math.cos(a0),y0=150+128*Math.sin(a0),x1=150+128*Math.cos(a1),y1=150+128*Math.sin(a1);
    var xm=150+141*Math.cos(am),ym=150+141*Math.sin(am);
    if(i===0)d+='M'+x0.toFixed(1)+' '+y0.toFixed(1);
    d+=' Q'+xm.toFixed(1)+' '+ym.toFixed(1)+' '+x1.toFixed(1)+' '+y1.toFixed(1);
  }
  d+=' Z';
  sc(s,'path',{d:d,fill:'#FFFFFF',opacity:'0.94'});
  sc(s,'circle',{cx:150,cy:150,r:120,fill:'none',stroke:'#F3D6DC','stroke-width':2,'stroke-dasharray':'2 6'});
  sc(s,'circle',{cx:150,cy:150,r:113,fill:'none',stroke:'#F3D6DC','stroke-width':1.5});
  for(var k=0;k<36;k++){var a=k*10*Math.PI/180;sc(s,'circle',{cx:(150+124*Math.cos(a)).toFixed(1),cy:(150+124*Math.sin(a)).toFixed(1),r:2.8,fill:'#F8D3DC'});}
  for(var p2=0;p2<8;p2++){
    var ap=(p2*45+22.5)*Math.PI/180;
    sc(s,'path',{d:'M'+(150+95*Math.cos(ap-0.07)).toFixed(1)+' '+(150+95*Math.sin(ap-0.07)).toFixed(1)+' Q'+(150+104*Math.cos(ap)).toFixed(1)+' '+(150+104*Math.sin(ap)).toFixed(1)+' '+(150+95*Math.cos(ap+0.07)).toFixed(1)+' '+(150+95*Math.sin(ap+0.07)).toFixed(1),fill:'none',stroke:'#F8D3DC','stroke-width':2,'stroke-linecap':'round'});
  }
  return s;
}
function bagSvg(){
  var s=sv('svg',{viewBox:'0 0 80 80','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M10 44 L48 12 Q58 20 54 31 L24 62 Q10 62 10 44 Z',fill:'#FFF6E8',stroke:'#B76E84','stroke-width':2.6,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M48 12 L62 6 L67 17 L54 31 Q58 20 48 12 Z',fill:'#B9E3D2',stroke:'#5A3B40','stroke-width':2.4,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M24 62 L15 72 L29 68 Z',fill:'#D9B25F',stroke:'#5A3B40','stroke-width':2.2,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M26 44 Q38 34 48 44 Q38 54 26 44 Z',fill:'#F8D3DC',opacity:'0.95'});
  sc(s,'path',{d:'M14 41 L42 18',fill:'none',stroke:'#F1BFCC','stroke-width':2.4,'stroke-linecap':'round'});
  return s;
}
function standSvg(){
  var s=sv('svg',{viewBox:'0 0 80 80','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:40,cy:68,rx:26,ry:6,fill:'#D9B25F'});
  sc(s,'rect',{x:36,y:46,width:8,height:20,fill:'#E8C878',stroke:'#B28B3E','stroke-width':1.8});
  sc(s,'path',{d:'M14 42 Q40 54 66 42 Q40 48 14 42 Z',fill:'#E8C878',stroke:'#B28B3E','stroke-width':1.8});
  sc(s,'rect',{x:24,y:22,width:32,height:18,rx:5,fill:'#FFF6E8',stroke:'#B76E84','stroke-width':2.2});
  sc(s,'rect',{x:24,y:28,width:32,height:5,fill:'#F8D3DC'});
  sc(s,'circle',{cx:40,cy:19,r:4.5,fill:'#E5546A'});
  sc(s,'path',{d:'M40 15 L37 10 L40 12 L43 10 Z',fill:'#7FB89F'});
  return s;
}
function buildCake(){
  var s=sv('svg',{viewBox:'0 0 320 320',class:'ckp-cake','aria-hidden':'true',focusable:'false'});
  var rotG=sv('g',{class:'ckp-rot'});
  /* ① 금박 접시 */
  sc(rotG,'circle',{cx:CX,cy:CY,r:152,fill:'#D9B25F'});
  sc(rotG,'circle',{cx:CX,cy:CY,r:146,fill:'#E8C878'});
  sc(rotG,'circle',{cx:CX,cy:CY,r:141,fill:'none',stroke:'#B28B3E','stroke-width':1.6,'stroke-dasharray':'3 5',opacity:'0.85'});
  for(var pd=0;pd<36;pd++){var pp=pol(136,pd*10);sc(rotG,'circle',{cx:pp[0].toFixed(1),cy:pp[1].toFixed(1),r:1.7,fill:'#B28B3E',opacity:'0.55'});}
  /* 케이크 옆면 그림자 + 바닐라 크림 테두리 + 짤주머니 크림 구슬 16개 */
  sc(rotG,'circle',{cx:CX,cy:CY,r:130,fill:'#D98A9E'});
  sc(rotG,'circle',{cx:CX,cy:CY,r:127,fill:'#FFF6E8'});
  for(var bd=0;bd<16;bd++){var bp=pol(121,bd*22.5);sc(rotG,'circle',{cx:bp[0].toFixed(1),cy:bp[1].toFixed(1),r:5.4,fill:'#FFFFFF',stroke:'#F0D9C4','stroke-width':1.2});}
  /* 딸기 핑크 프로스팅 */
  sc(rotG,'circle',{cx:CX,cy:CY,r:114,fill:'#F8D3DC'});
  sc(rotG,'circle',{cx:CX,cy:CY,r:114,fill:'none',stroke:'#F1BFCC','stroke-width':1.5});
  /* 8조각 구분 점선 (슬롯 사이 22.5°+45°k) */
  for(var wd=0;wd<8;wd++){
    var wg=sv('g',{transform:'rotate('+(22.5+wd*45)+' '+CX+' '+CY+')'});
    sc(wg,'line',{x1:CX,y1:CY-112,x2:CX,y2:CY-74,stroke:'#FFFFFF','stroke-width':1.6,'stroke-dasharray':'3 4',opacity:'0.9'});
    rotG.appendChild(wg);
  }
  /* 딸기 반쪽 8개 (슬롯 사이 22.5°+45°k) */
  for(var sd=0;sd<8;sd++){
    var sg=sv('g',{transform:'rotate('+(22.5+sd*45)+' '+CX+' '+CY+')'});
    sc(sg,'path',{d:'M151 52 C154 43 157 44 160 47 C163 44 166 43 169 52 C164 55 156 55 151 52 Z',fill:'#7FB89F'});
    sc(sg,'path',{d:'M153 53 C151.5 60 156 66 160 69 C164 66 168.5 60 167 53 C162 56 158 56 153 53 Z',fill:'#E5546A',stroke:'#C73E55','stroke-width':1});
    sc(sg,'circle',{cx:157,cy:58,r:1.3,fill:'#FFF0B0'});
    sc(sg,'circle',{cx:163,cy:58,r:1.3,fill:'#FFF0B0'});
    sc(sg,'circle',{cx:160,cy:63,r:1.3,fill:'#FFF0B0'});
    sc(sg,'path',{d:'M155 57 C156 58 157 58 158 57',fill:'none',stroke:'#FFB6C4','stroke-width':1.4,'stroke-linecap':'round'});
    rotG.appendChild(sg);
  }
  /* 가운데 크림 메달리온 + 로제트 소용돌이 + 작은 꽃 */
  sc(rotG,'circle',{cx:CX,cy:CY,r:70,fill:'#FFF6E8'});
  for(var scb=0;scb<8;scb++){var sp=pol(68,scb*45+22.5);sc(rotG,'circle',{cx:sp[0].toFixed(1),cy:sp[1].toFixed(1),r:9,fill:'#FFF6E8'});}
  sc(rotG,'circle',{cx:CX,cy:CY,r:64,fill:'#FFF6E8',stroke:'#F0D9C4','stroke-width':2});
  var spd='';
  for(var si=0;si<=54;si++){var tt=si/54;var rad=4+tt*31;var p=pol(rad,tt*900);spd+=(si===0?'M':' L')+p[0].toFixed(1)+' '+p[1].toFixed(1);}
  sc(rotG,'path',{d:spd,fill:'none',stroke:'#F0C9B8','stroke-width':3.2,'stroke-linecap':'round'});
  for(var pt=0;pt<5;pt++){var fp=pol(12,pt*72);sc(rotG,'circle',{cx:fp[0].toFixed(1),cy:fp[1].toFixed(1),r:5.6,fill:'#F8D3DC',stroke:'#E8A9B8','stroke-width':1.2});}
  sc(rotG,'circle',{cx:CX,cy:CY,r:6.4,fill:'#F2B84B',stroke:'#D99A2E','stroke-width':1.2});
  s.appendChild(rotG);
  /* ④ 위쪽 고정 핀 암 + 가이드 점선(±14° 게이트) */
  var gate=sv('g',{class:'ckp-gate'});
  sc(gate,'path',{d:gatePath(),fill:'#B9E3D2',opacity:'0.5'});
  sc(gate,'path',{d:arcD(134,-PIN_TOL,PIN_TOL),fill:'none',stroke:INK,'stroke-width':1.8,'stroke-dasharray':'4 3',opacity:'0.65'});
  sc(gate,'path',{d:arcD(118,-PIN_TOL,PIN_TOL),fill:'none',stroke:INK,'stroke-width':1.8,'stroke-dasharray':'4 3',opacity:'0.65'});
  var g1=pol(118,-PIN_TOL),g2=pol(134,-PIN_TOL),g3=pol(118,PIN_TOL),g4=pol(134,PIN_TOL);
  sc(gate,'line',{x1:g1[0].toFixed(1),y1:g1[1].toFixed(1),x2:g2[0].toFixed(1),y2:g2[1].toFixed(1),stroke:INK,'stroke-width':1.8,'stroke-dasharray':'3 3',opacity:'0.65'});
  sc(gate,'line',{x1:g3[0].toFixed(1),y1:g3[1].toFixed(1),x2:g4[0].toFixed(1),y2:g4[1].toFixed(1),stroke:INK,'stroke-width':1.8,'stroke-dasharray':'3 3',opacity:'0.65'});
  s.appendChild(gate);
  var arm=sv('g',{class:'ckp-pinarm'});
  sc(arm,'rect',{x:139,y:0,width:42,height:10,rx:5,fill:'#B9E3D2',stroke:INK,'stroke-width':1.8});
  sc(arm,'circle',{cx:146,cy:5,r:2,fill:INK,opacity:'0.55'});
  sc(arm,'circle',{cx:174,cy:5,r:2,fill:INK,opacity:'0.55'});
  sc(arm,'rect',{x:153.5,y:10,width:13,height:18,rx:4,fill:'#FFF6E8',stroke:INK,'stroke-width':1.7});
  sc(arm,'rect',{x:154.4,y:14,width:11.2,height:3,fill:'#B9E3D2'});
  sc(arm,'rect',{x:154.4,y:20,width:11.2,height:3,fill:'#B9E3D2'});
  sc(arm,'path',{d:'M153.5 28 L166.5 28 L160 37 Z',fill:'#D9B25F',stroke:INK,'stroke-width':1.7,'stroke-linejoin':'round'});
  sc(arm,'line',{x1:160,y1:37,x2:160,y2:58,stroke:INK,'stroke-width':1.8,'stroke-dasharray':'3 3',opacity:'0.7'});
  s.appendChild(arm);
  return {svg:s,rotG:rotG};
}
function drawSocket(g){
  sc(g,'circle',{cx:CX,cy:SLOT_Y,r:13.5,fill:'#FFFFFF',opacity:'0.6'});
  sc(g,'circle',{cx:CX,cy:SLOT_Y,r:13.5,fill:'none',stroke:'#B9768A','stroke-width':2.2,'stroke-dasharray':'4 3'});
  sc(g,'line',{x1:CX-6,y1:SLOT_Y,x2:CX+6,y2:SLOT_Y,stroke:'#B9768A','stroke-width':2.8,'stroke-linecap':'round'});
  sc(g,'line',{x1:CX,y1:SLOT_Y-6,x2:CX,y2:SLOT_Y+6,stroke:'#B9768A','stroke-width':2.8,'stroke-linecap':'round'});
}
function drawCandle(g,color,isNew){
  var cg=sv('g',{class:'ckp-candle'+(isNew?' ckp-candle-new':'')});
  sc(cg,'rect',{x:CX-6,y:SLOT_Y-13,width:12,height:26,rx:4,fill:color,stroke:INK,'stroke-width':1.2});
  sc(cg,'rect',{x:CX-5.2,y:SLOT_Y-7,width:10.4,height:3,fill:'#FFF6E8',opacity:'0.9'});
  sc(cg,'rect',{x:CX-5.2,y:SLOT_Y+1,width:10.4,height:3,fill:'#FFF6E8',opacity:'0.9'});
  sc(cg,'ellipse',{cx:CX,cy:SLOT_Y-13,rx:6,ry:2.2,fill:'#FFF6E8',stroke:INK,'stroke-width':0.9});
  sc(cg,'line',{x1:CX,y1:SLOT_Y-13,x2:CX,y2:SLOT_Y-18,stroke:INK,'stroke-width':1.6,'stroke-linecap':'round'});
  var fl=sv('g',{class:'ckp-flame'});
  sc(fl,'circle',{cx:CX,cy:47,r:15,fill:'#FFE08A',opacity:'0.3'});
  sc(fl,'path',{d:'M160 36 C167 45 165.5 52 160 56 C154.5 52 153 45 160 36 Z',fill:'#FFB24A',stroke:'#E88A2C','stroke-width':1.2,'stroke-linejoin':'round'});
  sc(fl,'path',{d:'M160 43 C163.4 48 163 52 160 55 C157 52 156.6 48 160 43 Z',fill:'#FFF0A8'});
  cg.appendChild(fl);
  g.appendChild(cg);
}

function noopState(){return {id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,placements:0,collisions:0,cakesCleared:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none',canInput:false,locked:false,angle:0,periodMs:3200,periodBaseMs:3200,periodMinMs:2200,filled:[false,false,false,false,false,false,false,false],emptyCount:4,nearest:null,lastGain:0,lastResult:''};}
function noopC(){var idle=function(){return noopState();};return {stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[cake-pin] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var periodBaseMs=dur>=60000?2800:(dur>=30000?3000:3200);
  var periodMinMs=dur>=60000?1800:(dur>=30000?2000:2200);
  var boostHi=Math.max(1,Math.round(6*(dur/10000))),boostMid=Math.max(1,Math.round(3*(dur/10000)));
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var phase='play';
  var placements=0,collisions=0,cakesCleared=0,combo=0,maxCombo=0,baseScore=0,finalScore=0,lastGain=0,lastResult='';
  var muted=false,finished=false,stopped=false,destroyed=false;
  var filled=[false,false,false,false,false,false,false,false];
  var periodMs=periodBaseMs;
  var rotPaused=false,rotPausedAngle=0,rotStartAngle=0,rotStartAt=0;
  var activeAt=0,lockUntil=0,startedAt=0,endAt=0;
  var timers=new Set(),rafId=0,actx=null,overEl=null,verdictSeq=0;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped&&!finished)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','ckp-root');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','play');
  rootEl.setAttribute('data-angle','0');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','ckp-card');

  var hud=mk('div','ckp-hud');
  function chip(lab){var c=mk('div','ckp-chip');c.appendChild(mk('span','ckp-lab',lab));var v=mk('b','ckp-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chPlaced=chip('꽂음');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chPlaced.el);
  var muteBtn=mk('button','ckp-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','ckp-bar');var barFill=mk('div','ckp-bar-fill');barWrap.appendChild(barFill);

  var stage=mk('div','ckp-stage');
  stage.setAttribute('role','group');
  stage.setAttribute('aria-label','회전 케이크 판, 빈 칸 4개');
  var doily=mk('div','ckp-doily');doily.appendChild(doilySvg());stage.appendChild(doily);
  var bag=mk('div','ckp-bag');bag.appendChild(bagSvg());stage.appendChild(bag);
  var stand=mk('div','ckp-stand');stand.appendChild(standSvg());stage.appendChild(stand);

  var cakewrap=mk('div','ckp-cakewrap');
  var cakeObj=buildCake();var cakeSvg=cakeObj.svg,rotG=cakeObj.rotG;
  cakewrap.appendChild(cakeSvg);
  var slotIn=[],slotG=[];
  for(var si=0;si<8;si++){
    (function(i){
      var g=sv('g',{class:'ckp-slot','data-slot':String(i),'data-filled':'0',transform:'rotate('+(i*SLOT_DEG)+' '+CX+' '+CY+')'});
      var inner=sv('g',{class:'ckp-slotin'});
      g.appendChild(inner);rotG.appendChild(g);slotG.push(g);slotIn.push(inner);
    })(si);
  }
  var fxEl=mk('div','ckp-fx');cakewrap.appendChild(fxEl);
  stage.appendChild(cakewrap);

  var verdictEl=mk('div','ckp-verdict','');
  verdictEl.setAttribute('role','status');
  verdictEl.setAttribute('aria-live','polite');
  stage.appendChild(verdictEl);

  var btnRow=mk('div','ckp-btnrow');
  var pinBtn=mk('button','ckp-pinbtn');pinBtn.type='button';pinBtn.setAttribute('aria-label','촛불 꽂기');
  pinBtn.appendChild(mk('span','ckp-pinbtn-main','톡! 촛불 꽂기'));
  pinBtn.appendChild(mk('span','ckp-pinbtn-k','Space · Enter 또는 케이크를 눌러요'));
  btnRow.appendChild(pinBtn);

  var foot=mk('div','ckp-foot','빈 칸(점선 +)이 12시 핀 앞에 오면 「톡!」');

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(btnRow);card.appendChild(foot);
  rootEl.appendChild(card);
  container.appendChild(rootEl);

  /* ── 사운드(Web Audio 합성 · 첫 입력 후 AudioContext 생성) ── */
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
  function noiseBurst(durMs,vol){
    var c=ac();if(!c)return;
    try{
      var len=Math.max(1,Math.floor(c.sampleRate*(durMs/1000)));
      var buf=c.createBuffer(1,len,c.sampleRate);
      var d=buf.getChannelData(0),s=987654321;
      for(var i=0;i<len;i++){s=(s*1103515245+12345)&0x7fffffff;d[i]=((s/0x7fffffff)*2-1)*(1-i/len);}
      var noiseSrc=c.createBufferSource();noiseSrc.buffer=buf;
      var g=c.createGain();g.gain.setValueAtTime(vol||0.06,c.currentTime);g.gain.exponentialRampToValueAtTime(0.0001,c.currentTime+durMs/1000);
      if(c.createBiquadFilter){var f=c.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(1300,c.currentTime);noiseSrc.connect(f);f.connect(g);}
      else noiseSrc.connect(g);
      g.connect(c.destination);noiseSrc.start();
    }catch(e){}
  }
  function sPin(){if(!actx||muted)return;tone(700,60,'triangle',0.14,0,500);tone(1400,80,'sine',0.07,18);}
  function sBump(){if(!actx||muted)return;tone(300,120,'triangle',0.15,0,220);tone(300,60,'triangle',0.1,70);}
  function sOff(){if(!actx||muted)return;tone(480,25,'triangle',0.06,0,420);}
  function sClear(){if(!actx||muted)return;tone(523.25,150,'sine',0.11,0);tone(659.25,150,'sine',0.11,90);tone(783.99,190,'sine',0.11,180);noiseBurst(260,0.05);}
  function sFinish(){if(!actx||muted)return;tone(784,100,'sine',0.09,0);tone(1046,160,'sine',0.09,100);}

  /* ── 회전 수학 · 슬롯 판정 ── */
  function norm360(a){a=a%360;if(a<0)a+=360;return a;}
  function angleNow(t){if(rotPaused)return rotPausedAngle;return norm360(rotStartAngle+(t-rotStartAt)*360/periodMs);}
  function pauseRot(t){rotPausedAngle=angleNow(t);rotPaused=true;}
  function resumeRot(t){rotStartAngle=rotPausedAngle;rotStartAt=t;rotPaused=false;}
  function setPeriod(t,np){rotStartAngle=angleNow(t);rotStartAt=t;periodMs=np;}
  function nearSlot(ang){
    var best=0,bd=999;
    for(var i=0;i<8;i++){
      var a=i*SLOT_DEG+ang;
      var d=((a+180)%360+360)%360-180;
      if(Math.abs(d)<Math.abs(bd)){bd=d;best=i;}
    }
    return {index:best,diff:bd,absDiff:Math.abs(bd)};
  }
  function hasTriple(f){for(var i=0;i<8;i++)if(f[i]&&f[(i+1)%8]&&f[(i+2)%8])return true;return false;}
  function makeLayout(){
    var arr,i,guard=0;
    do{arr=[false,false,false,false,true,true,true,true];for(i=7;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=arr[i];arr[i]=arr[j];arr[j]=t;}guard++;}while(hasTriple(arr)&&guard<400);
    if(hasTriple(arr)){for(i=0;i<8;i++)arr[i]=(i%2===0);}
    return arr;
  }
  function emptyCount(){var n=0;for(var i=0;i<8;i++)if(!filled[i])n++;return n;}
  function updateAria(){stage.setAttribute('aria-label','회전 케이크 판, 빈 칸 '+emptyCount()+'개');}
  function renderSlot(i,isNew){
    var g=slotIn[i];clear(g);
    if(filled[i])drawCandle(g,CANDLE_COLORS[i],!!isNew);else drawSocket(g);
    slotG[i].setAttribute('data-filled',filled[i]?'1':'0');
  }
  function renderAll(){for(var i=0;i<8;i++)renderSlot(i,false);updateAria();}
  function updateHud(){
    chScore.val.textContent=String(finished?finalScore:baseScore);
    chCombo.val.textContent=String(combo);
    chPlaced.val.textContent=String(placements);
  }

  /* ── 연출 ── */
  function clearFx(){var el=cakewrap.querySelectorAll('.ckp-spark,.ckp-smoke');for(var i=el.length-1;i>=0;i--)if(el[i].parentNode)el[i].parentNode.removeChild(el[i]);}
  function spawnSparks(){
    if(reduceMotion)return;
    var cols=['#E5546A','#F2B84B','#B9E3D2','#F09A5A','#D9B25F','#E58FB0','#8ED0C0'];
    for(var i=0;i<7;i++){
      var sp=mk('span','ckp-spark');
      sp.style.left='50%';sp.style.top='14%';
      sp.style.background=cols[i%cols.length];
      var ang=(-160+i*54)*Math.PI/180;
      sp.style.setProperty('--ckp-dx',Math.round(Math.cos(ang)*30)+'px');
      sp.style.setProperty('--ckp-dy',Math.round(Math.sin(ang)*26+8)+'px');
      fxEl.appendChild(sp);
      (function(el){later(function(){if(el.parentNode)el.parentNode.removeChild(el);},420);})(sp);
    }
  }
  function spawnSmoke(){
    if(reduceMotion)return;
    for(var i=0;i<5;i++){
      var sm=mk('span','ckp-smoke');
      sm.style.left=(38+i*6)+'%';sm.style.top=(32+(i%3)*13)+'%';
      sm.style.setProperty('--ckp-dx',(i%2?12:-12)+'px');
      sm.style.setProperty('--ckp-dy',(-40-i*6)+'px');
      fxEl.appendChild(sm);
      (function(el){later(function(){if(el.parentNode)el.parentNode.removeChild(el);},440);})(sm);
    }
  }
  function showVerdict(text,cls,holdMs){
    verdictSeq++;
    var seq=verdictSeq;
    verdictEl.textContent=text;
    verdictEl.className='ckp-verdict '+cls;
    if(holdMs){later(function(){if(seq===verdictSeq&&phase==='play'){verdictEl.className='ckp-verdict';verdictEl.textContent='';}},holdMs);}
  }
  function clearVerdict(){verdictSeq++;verdictEl.className='ckp-verdict';verdictEl.textContent='';}

  /* ── 판정 ── */
  function attempt(){
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(phase!=='play')return;
    if(now<activeAt)return;
    if(now<lockUntil)return;
    if(!muted)ac();
    var ns=nearSlot(angleNow(now));
    if(ns.absDiff>PIN_TOL){
      lastResult='off';
      sOff();
      showVerdict('톡','ckp-off',140);
      return;
    }
    if(filled[ns.index])doCollision(now);else doPlace(ns.index,now);
  }
  function doPlace(idx,now){
    filled[idx]=true;
    placements++;
    combo++;if(combo>maxCombo)maxCombo=combo;
    var gain=100+Math.min(combo-1,10)*20;
    baseScore+=gain;lastGain=gain;lastResult='place';
    lockUntil=now+PIN_MS;
    setPeriod(now,Math.max(periodMinMs,periodMs-SHORTEN_MS));
    renderSlot(idx,true);
    showVerdict('✓ 톡!','ckp-good',420);
    spawnSparks();
    sPin();
    updateHud();updateAria();
    if(emptyCount()===0)startClear(now);
  }
  function doCollision(now){
    collisions++;combo=0;lastResult='collide';
    lockUntil=now+LOCK_MS;
    showVerdict('✕ 부딪혔어요!','ckp-bad',700);
    if(!reduceMotion){
      cakewrap.classList.remove('ckp-shake');void cakewrap.offsetWidth;cakewrap.classList.add('ckp-shake');
      later(function(){cakewrap.classList.remove('ckp-shake');},COLLIDE_MS+40);
    }
    sBump();
    updateHud();
  }
  function startClear(now){
    phase='clear';rootEl.setAttribute('data-phase','clear');
    pauseRot(now);
    baseScore+=200;cakesCleared++;lastGain=200;
    lockUntil=now+CLEAR_BLOW_MS+CLEAR_SLIDE_MS;
    rootEl.classList.add('ckp-clearing');
    showVerdict('🎉 완성!','ckp-clear',0);
    spawnSmoke();
    sClear();
    updateHud();
    later(function(){if(runningNow()&&phase==='clear')newCake(nowT());},CLEAR_BLOW_MS);
    later(function(){if(runningNow()&&phase==='clear'){phase='play';rootEl.setAttribute('data-phase','play');clearVerdict();}},CLEAR_BLOW_MS+CLEAR_SLIDE_MS);
  }
  function newCake(t){
    var lay=makeLayout();for(var i=0;i<8;i++)filled[i]=lay[i];
    renderAll();
    periodMs=periodBaseMs;
    rotStartAngle=rotPausedAngle;rotStartAt=t;rotPaused=false;
    rootEl.classList.remove('ckp-clearing');
    if(!reduceMotion){
      cakewrap.classList.remove('ckp-slide');void cakewrap.offsetWidth;cakewrap.classList.add('ckp-slide');
      later(function(){cakewrap.classList.remove('ckp-slide');},CLEAR_SLIDE_MS+60);
    }
    updateHud();
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(r){return r>=0.06?'gold':r>=0.03?'silver':'none';}
  function statO(){var rate=boosterRateFor(placements);return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),placements:placements,collisions:collisions,cakesCleared:cakesCleared,maxCombo:maxCombo,durationMs:dur};}
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','ckp-over');
    var res=mk('div','ckp-res');res.setAttribute('role','status');
    res.appendChild(mk('div','ckp-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','ckp-rscore',finalScore+'점'));
    res.appendChild(mk('div','ckp-rbadge'+(rate>0?'':' ckp-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','ckp-rsum',finalScore+'점 · '+placements+'촛불 꽂음 · '+cakesCleared+'케이크 완성 · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','ckp-rnote','부스터 기준('+secLabel(dur)+'): 성공 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','ckp-rdet','충돌 '+collisions+'번'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();detach();closeAudio();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    rotPausedAngle=angleNow(endAt);rotPaused=true;
    rotG.setAttribute('transform','rotate('+rotPausedAngle.toFixed(2)+' '+CX+' '+CY+')');
    cakeSvg.setAttribute('data-angle',rotPausedAngle.toFixed(2));
    var rate=boosterRateFor(placements);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    barFill.style.width='0%';
    clearFx();cakewrap.classList.remove('ckp-shake','ckp-slide');
    rootEl.classList.remove('ckp-clearing');
    sFinish();
    updateHud();
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[cake-pin] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    rotPausedAngle=angleNow(nowT());rotPaused=true;
    clearTimers();detach();closeAudio();
    phase='stopped';rootEl.setAttribute('data-phase','stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();detach();closeAudio();
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow();
    var tnow=nowT();
    var ang=angleNow(tnow);
    var ns=live?nearSlot(ang):null;
    var rate=boosterRateFor(placements);
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      placements:placements,collisions:collisions,cakesCleared:cakesCleared,
      muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-tnow))):0,
      boosterRate:rate,boosterTier:boosterTierOf(rate),boostHi:boostHi,boostMid:boostMid,
      canInput:live&&phase==='play'&&tnow>=activeAt&&tnow>=lockUntil&&tnow<endAt,
      locked:live&&(phase==='clear'||tnow<lockUntil),lockRemainMs:live?Math.max(0,Math.round(lockUntil-tnow)):0,
      angle:ang,periodMs:periodMs,periodBaseMs:periodBaseMs,periodMinMs:periodMinMs,
      pinToleranceDeg:PIN_TOL,slotDeg:SLOT_DEG,emptyCount:emptyCount(),filled:filled.slice(),nearest:ns,
      lastGain:lastGain,lastResult:lastResult,
      pinMs:PIN_MS,collideMs:COLLIDE_MS,lockMs:LOCK_MS,clearBlowMs:CLEAR_BLOW_MS,clearSlideMs:CLEAR_SLIDE_MS,
      inputDelayMs:INPUT_DELAY,activeAt:activeAt};
  }

  /* ── 입력 ── */
  function onMute(){
    muted=!muted;
    muteBtn.textContent=muted?'🔇':'🔊';
    muteBtn.setAttribute('aria-pressed',muted?'true':'false');
    muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
    if(!muted)ac();
  }
  function onStage(){attempt();}
  function onBtn(){attempt();}
  function onKey(e){
    if(!runningNow())return;
    if(e.repeat)return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    var k=e.key||'',cd=e.code||'';
    var isSpace=(k===' '||k==='Spacebar'||cd==='Space');
    var isEnter=(k==='Enter'||cd==='Enter'||cd==='NumpadEnter');
    if(!isSpace&&!isEnter)return;
    if(isType(e.target))return;
    if(e.target===muteBtn||e.target===pinBtn)return;
    if(e.target&&e.target.closest){var own=e.target.closest('[data-qk-game]');if(own&&own!==rootEl)return;}
    if(e.preventDefault)e.preventDefault();
    attempt();
  }
  function detach(){document.removeEventListener('keydown',onKey,false);}

  /* ── 타이머 ── */
  function tick(){
    rafId=0;
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    var ang=angleNow(now);
    rotG.setAttribute('transform','rotate('+ang.toFixed(2)+' '+CX+' '+CY+')');
    cakeSvg.setAttribute('data-angle',ang.toFixed(2));
    rootEl.setAttribute('data-angle',ang.toFixed(1));
    barFill.style.width=(Math.max(0,Math.min(dur,endAt-now))/dur*100).toFixed(2)+'%';
    rafId=raf(tick);
  }

  /* ── 시작 ── */
  muteBtn.addEventListener('click',onMute,false);
  pinBtn.addEventListener('click',onBtn,false);
  stage.addEventListener('click',onStage,false);
  document.addEventListener('keydown',onKey,false);
  startedAt=nowT();endAt=startedAt+dur;activeAt=startedAt+INPUT_DELAY;lockUntil=0;
  rotStartAngle=Math.random()*360;rotStartAt=startedAt;rotPaused=false;
  filled=makeLayout();
  renderAll();
  updateHud();
  rotG.setAttribute('transform','rotate('+angleNow(startedAt).toFixed(2)+' '+CX+' '+CY+')');
  cakeSvg.setAttribute('data-angle',angleNow(startedAt).toFixed(2));
  rafId=raf(tick);
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var CakePinAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.CakePinGame=CakePinAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=CakePinAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
