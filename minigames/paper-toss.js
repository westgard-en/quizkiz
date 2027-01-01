'use strict';
/*!
* 🗑️ 교실 휴지통 골인! (paper-toss) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
* window.PaperTossGame = { id:'paper-toss', name:'🗑️ 교실 휴지통 골인!', emoji:'🗑️', start } · module.exports
* start(container,{durationMs,onFinish(score,stats)}) → {stop(),destroy(),getState()} · 비DOM → 경고+no-op · 비유효 durationMs → 10000
* v3.10.1: ① 하단 파워 게이지(골인 sweet 바) 삭제 ② 도착지점 동그라미 삭제 ③ 벽시계를 상단 빈 벽 중앙으로 ④ 포물선 각도 68°→74°(더 높게) ⑤ 휴지 든 손 백스윙→스냅 모션 + 교실 디자인 보강
* stats={score,baseScore,boosterRate,boosterTier,clean,bank,misses,shots,combo,maxCombo,goals,durationMs} · 자연 종료 onFinish 1회(stop/destroy 0회)
* 조작: 화면/슛 버튼 꾹 누르기 · Space/Enter 홀드(파워 0→100→0% 왕복, 편도 800ms) → 떼면 포물선 슛(74°, 중력 2.5su/s²)
* 판정: 입구 높이 통과 x가 중심 ±0.065su 클린 +3 / ±0.125su 튕김 +2 / 그 외 0 · 골인마다 휴지통 이동 · 2골부터 창가 미풍
* 부스터(10초): 15점↑ +6% / 9~14점 +3% / 그 외 0 (30초 45/27 · 60초 90/54) · 아트: 크래프트 종이 콜라주 교실(data-art)
* v3.10.0: ① 포물선 궤적 점선은 올라가는 구간(상향)만 표시 — 꼭짓점 이후 하향은 숨김 ② 칠판의 '골인!'·'슛!'·화살표 낙서 제거 → 현재 점수만 크게 기록(.ppt-chalk-score)
* v3.10.2: 휴지 든 손을 투명 WebP 스프라이트(./assets/minigames/paper-toss/hand-toss.webp · 512×512)로 교체 — 손 안의 종이 뭉치 위치를 공 중심(12%·77.5%)에 맞추고, 날아가는 동안 손은 스냅 후 숨김 · 로드 실패 시 기존 SVG 폴백
* v3.10.4: 연속 투척 — 판정(골인/실패)을 기다리지 않고 바로 다음 휴지 뭉치를 연속으로 던질 수 있어요(다중 공 배열 flies[] · 던진 직후 손/새 공 즉시 복귀 · 공마다 자기 궤적·결과)
* v3.10.3: 던지는 스냅 모션(ppt-handsnap 250→230ms)을 오른쪽 수평이 아니라 발사 각도(74°)를 따라 오른쪽 위 대각선으로 이동(최대 +23px·-80px · 42%에서 +12px·-42px로 공 초기 궤적과 동행) + 스냅 회전(최대 +26°)으로 변경
*/
(function(root){
'use strict';
var GID='paper-toss',GNAME='🗑️ 교실 휴지통 골인!',GEMO='🗑️';
var SATTR='data-qk-style',SVALUE='paper-toss',SVGNS='http://www.w3.org/2000/svg';
var FF='"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
var DEFMS=10000,CHARGE_MS=800,G_ACC=2.5,THETA=74*Math.PI/180,RESET_MS=330,MISS_MS=230,PULL_MS=260;
var SIN=Math.sin(THETA),COS=Math.cos(THETA);
var X0=0.12,V_FLOOR=0.60,V_DESK=0.76,V_BALL=0.775,BIN_H=0.21;
var BIN_MIN=0.50,BIN_MAX=0.82,BIN_INIT=0.63;
var CLEAN_HALF=0.065,BANK_HALF=0.125;
var WIND_A=[0,0.11,0.22,0.33],WIND_LAB=['','미풍','바람','센바람'];
var HAND_IMG='./assets/minigames/paper-toss/hand-toss.webp';
function boostTh(dur){return{hi:Math.max(1,Math.round(15*dur/10000)),mid:Math.max(1,Math.round(9*dur/10000))};}
function boosterFor(base,dur){var t=boostTh(dur);return base>=t.hi?0.06:(base>=t.mid?0.03:0);}
function tierFor(r){return r>=0.06?'high':(r>=0.03?'mid':'none');}
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function mkImg(cls,src){var im=document.createElement('img');im.className=cls;im.alt='';im.setAttribute('aria-hidden','true');im.setAttribute('draggable','false');im.decoding='async';im.src=src;return im;}
function guardImg(list,onFail){
var failed=false;
function fail(){if(failed)return;failed=true;onFail();}
for(var i=0;i<list.length;i++)(function(im){
function chk(){if(!(im.complete&&im.naturalWidth>0))fail();}
im.addEventListener('load',chk);
im.addEventListener('error',function(){fail();});
if(im.complete)chk();
})(list[i]);
}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function clamp01(v){return v<0?0:(v>1?1:v);}
function randInt(n){return Math.floor(Math.random()*n);}
function secLabel(ms){return(Math.round(ms/100)/10)+'초';}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
/* ── 인라인 SVG: 크래프트 콜라주 교실 배경 (무대 비율에 맞춰 재생성, 등방 su 좌표) ── */
function buildScene(ar){
var Hv=+(400*ar).toFixed(1),i,y;
function Y(v){return +(v*Hv).toFixed(1);}
function d1(v){return +v.toFixed(1);}
function ln(p,x1,y1,x2,y2,c,w,o){return sc(p,'line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:c,'stroke-width':w,opacity:o});}
function gr(p,a){var g=sc(p,'g',{});g.setAttribute('data-art',a);return g;}
var s=sv('svg',{class:'ppt-scene',viewBox:'0 0 400 '+Hv,preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','classroom-bg');
// 벽 · 걸레받이
sc(s,'rect',{x:0,y:0,width:400,height:Y(V_FLOOR),fill:'#F3E4CC'});
for(i=1;i<8;i++)ln(s,i*50,0,i*50,Y(V_FLOOR),'#E6D4B6',1.5,.8);
sc(s,'rect',{x:0,y:Y(V_FLOOR)-12,width:400,height:12,fill:'#B9895A'});
ln(s,0,Y(V_FLOOR)-12,400,Y(V_FLOOR)-12,'#8F653E',2,.7);
// 마루(나무 바닥)
var fg=gr(s,'floor');
sc(fg,'rect',{x:0,y:Y(V_FLOOR),width:400,height:d1(Hv-Y(V_FLOOR)),fill:'#C99A62'});
for(y=Y(V_FLOOR)+26;y<Hv;y+=26){
ln(fg,0,y,400,y,'#9D7146',2,.55);ln(fg,0,y+2,400,y+2,'#E0B37D',1.4,.35);
for(i=0;i<2;i++){var sx=((i+((y/26|0)%2))*200+((y*7)%53))%400;ln(fg,sx,y,sx,y+26,'#9D7146',1.5,.45);}
}
// 책상(앞쪽 나무 상판)
var dg=gr(s,'desk');
sc(dg,'rect',{x:0,y:Y(V_DESK),width:400,height:d1(Hv-Y(V_DESK)),fill:'#D9A56B'});
sc(dg,'rect',{x:0,y:Y(V_DESK),width:400,height:9,fill:'#EBC08A'});
sc(dg,'rect',{x:0,y:Y(V_DESK)+9,width:400,height:6,fill:'#7A4F2A',opacity:'0.14'});
ln(dg,0,Y(V_DESK),400,Y(V_DESK),'#8F653E',2.5);
sc(dg,'path',{d:'M28 '+Y(0.86)+' q64 -8 136 -2 M210 '+Y(0.92)+' q70 -9 150 0',fill:'none',stroke:'#B9885A','stroke-width':1.6,opacity:'0.55'});
// 창문(하늘·해·구름·커튼)
var wy0=Y(0.10),wy1=Y(0.325),wh=d1(wy1-wy0-18);
var wg=gr(s,'window');
sc(wg,'rect',{x:18,y:wy0,width:126,height:d1(wy1-wy0),fill:'#FFF9EC',stroke:'#D9C3A0','stroke-width':3});
sc(wg,'rect',{x:27,y:wy0+9,width:108,height:wh,fill:'#BFE4F1'});
sc(wg,'circle',{cx:116,cy:wy0+30,r:11,fill:'#F8D66B'});
sc(wg,'ellipse',{cx:52,cy:wy0+40,rx:14,ry:7,fill:'#FFF',opacity:'0.9'});
sc(wg,'ellipse',{cx:64,cy:wy0+36,rx:10,ry:6,fill:'#FFF',opacity:'0.9'});
sc(wg,'ellipse',{cx:88,cy:wy1-24,rx:13,ry:5.5,fill:'#FFF',opacity:'0.8'});
sc(wg,'rect',{x:78,y:wy0+9,width:6,height:wh,fill:'#FFF9EC'});
sc(wg,'rect',{x:27,y:d1(wy0+(wy1-wy0)*0.5-3),width:108,height:6,fill:'#FFF9EC'});
sc(wg,'path',{d:'M18 '+wy0+' L44 '+wy0+' Q38 '+Y(0.20)+' 46 '+wy1+' L18 '+wy1+' Z',fill:'#E8B4A6',stroke:'#C98B7B','stroke-width':2});
sc(wg,'rect',{x:12,y:wy1,width:138,height:9,rx:2,fill:'#D9C3A0'});
sc(wg,'rect',{x:30,y:wy0-9,width:34,height:12,fill:'#F2E2B0',opacity:'0.85',transform:'rotate(-14 47 '+d1(wy0-3)+')'});
sc(wg,'rect',{x:98,y:wy1+2,width:34,height:12,fill:'#F2E2B0',opacity:'0.85',transform:'rotate(9 115 '+d1(wy1+8)+')'});
// 칠판(분필 글씨·분필통·테이프)
var by0=Y(0.105),by1=Y(0.315);
var bg=gr(s,'chalkboard');
sc(bg,'rect',{x:158,y:by0,width:228,height:d1(by1-by0),rx:4,fill:'#C89B6A',stroke:'#8F653E','stroke-width':3});
sc(bg,'rect',{x:167,y:by0+9,width:210,height:d1(by1-by0-22),fill:'#3E6B58'});
/* v3.10.0: 칠판 낙서 제거 — 현재 점수만 크게 기록 */
var cyMid=(by0+9+(by1-13))/2;
var t1=sv('text',{x:272,y:+(cyMid+15).toFixed(1),fill:'#F7F3E6','font-size':'44','font-weight':'900','font-family':FF,'text-anchor':'middle',class:'ppt-chalk-score','data-art':'chalk-score'});t1.textContent='0점';bg.appendChild(t1);
sc(bg,'rect',{x:162,y:by1,width:220,height:9,rx:2,fill:'#A97B4F'});
sc(bg,'rect',{x:190,y:by1-5,width:24,height:6,rx:3,fill:'#FFFDF5'});
sc(bg,'rect',{x:302,y:by1-5,width:18,height:6,rx:3,fill:'#F7B7C8'});
sc(bg,'rect',{x:246,y:by0-7,width:38,height:12,fill:'#F2E2B0',opacity:'0.85',transform:'rotate(5 265 '+d1(by0-1)+')'});
// 벽시계 (v3.10.1: 상단 빈 벽 중앙 · 교실 앞벽 한가운데 매단 둥근 시계)
var ck=gr(s,'wall-clock');
sc(ck,'line',{x1:200,y1:0,x2:200,y2:d1(Y(0.047)-19),stroke:'#A97B4F','stroke-width':2.4,opacity:'0.8'});
sc(ck,'circle',{cx:200,cy:Y(0.047),r:23,fill:'#8F653E',opacity:'0.28'});
sc(ck,'circle',{cx:199,cy:d1(Y(0.047)-1.5),r:21,fill:'#C89B6A'});
sc(ck,'circle',{cx:199,cy:d1(Y(0.047)-1.5),r:17.5,fill:'#FFF9EC'});
for(i=0;i<12;i++){var ca=i*Math.PI/6,cx1=199+Math.sin(ca)*13.2,cy1=d1(Y(0.047)-1.5)-Math.cos(ca)*13.2,cx2=199+Math.sin(ca)*15.2,cy2=d1(Y(0.047)-1.5)-Math.cos(ca)*15.2;ln(ck,d1(cx1),d1(cy1),d1(cx2),d1(cy2),'#B08D63',i%3===0?1.8:1,i%3===0?0.9:0.55);}
ln(ck,199,d1(Y(0.047)-1.5),199,d1(Y(0.047)-1.5-9.5),'#5A4633',2.6);ln(ck,199,d1(Y(0.047)-1.5),207,d1(Y(0.047)-1.5+5),'#5A4633',2.2);
sc(ck,'circle',{cx:199,cy:d1(Y(0.047)-1.5),r:2.4,fill:'#5A4633'});
// 창턱 화분 (디자인 보강)
var pl=gr(s,'windowsill-plant');
sc(pl,'rect',{x:32,y:d1(wy1-2),width:22,height:17,rx:3,fill:'#C9744F',stroke:'#8F4E32','stroke-width':2});
sc(pl,'rect',{x:29,y:d1(wy1-6),width:28,height:7,rx:2.5,fill:'#DE8A61',stroke:'#8F4E32','stroke-width':1.8});
sc(pl,'path',{d:'M43 '+(wy1-6)+' C43 '+(wy1-6-10)+' 38 '+(wy1-6-15)+' 34 '+(wy1-6-18)+' C42 '+(wy1-6-16)+' 45 '+(wy1-6-12)+' 43 '+(wy1-6-6)+' Z',fill:'#6FA878',stroke:'#4F7F58','stroke-width':1.6});
sc(pl,'path',{d:'M43 '+(wy1-6)+' C43 '+(wy1-6-12)+' 50 '+(wy1-6-17)+' 54 '+(wy1-6-14)+' C49 '+(wy1-6-12)+' 46 '+(wy1-6-9)+' 43 '+(wy1-6-4)+' Z',fill:'#7FBF88',stroke:'#4F7F58','stroke-width':1.6});
sc(pl,'path',{d:'M43 '+(wy1-6)+' C40 '+(wy1-6-13)+' 43 '+(wy1-6-20)+' 47 '+(wy1-6-22)+' C48 '+(wy1-6-15)+' 46 '+(wy1-6-9)+' 43 '+(wy1-6-4)+' Z',fill:'#5E9A6C',stroke:'#4F7F58','stroke-width':1.6});
return s;
}
/* ── 인라인 SVG: 구겨진 종이 뭉치 ── */
function buildBall(){
var s=sv('svg',{class:'ppt-ball-svg',viewBox:'0 0 60 60','aria-hidden':'true',focusable:'false'});
sc(s,'polygon',{points:'30,3 44,8 54,20 57,34 50,48 38,56 24,57 11,50 4,37 4,23 12,12 20,6',fill:'#FBF6EA',stroke:'#C9BCA2','stroke-width':2,'stroke-linejoin':'round'});
sc(s,'polygon',{points:'30,3 44,8 36,22 22,20 20,6',fill:'#EFE7D6'});
sc(s,'polygon',{points:'44,8 54,20 57,34 42,36 36,22',fill:'#E3D9C3'});
sc(s,'polygon',{points:'4,23 12,12 20,6 22,20 16,34 4,37',fill:'#E9E0CC'});
sc(s,'polygon',{points:'30,44 42,36 57,34 50,48 38,56 24,57',fill:'#EFE5D1'});
sc(s,'path',{d:'M22 20 L36 22 L42 36 M30 44 L36 22 M16 34 L22 20',fill:'none',stroke:'#B9AB90','stroke-width':1.6,'stroke-linecap':'round',opacity:'0.8'});
return s;
}
/* ── 인라인 SVG 폴백: 휴지를 든 깔끔한 만화 손 (v3.10.2: 스프라이트 로드 실패 시에만 표시 · 공 중심 70,70) ── */
function buildHandFallback(){
var s=sv('svg',{class:'ppt-handsvg',viewBox:'0 0 140 140','aria-hidden':'true',focusable:'false'});
function cap(d,w,col,edge){sc(s,'path',{d:d,fill:'none',stroke:edge||'#C98F6B','stroke-width':w+5,'stroke-linecap':'round'});sc(s,'path',{d:d,fill:'none',stroke:col||'#F6CBA8','stroke-width':w,'stroke-linecap':'round'});}
/* 소매 → 팔 → 손바닥 */
sc(s,'path',{d:'M0 140 L30 110',fill:'none',stroke:'#3F6E95','stroke-width':42,'stroke-linecap':'round'});
sc(s,'path',{d:'M0 140 L30 110',fill:'none',stroke:'#86B7DB','stroke-width':35,'stroke-linecap':'round'});
cap('M32 108 L56 86',26,'#F6CBA8','#C98F6B');
sc(s,'ellipse',{cx:55,cy:84,rx:26,ry:21,fill:'#F6CBA8',stroke:'#C98F6B','stroke-width':3,transform:'rotate(-40 55 84)'});
/* 손가락 3개 (공 아래쪽을 감쌈) */
cap('M66 95 Q82 98 92 91',10,'#F6CBA8','#C98F6B');
cap('M64 85 Q84 87 96 82',10,'#F8D2B2','#C98F6B');
cap('M62 75 Q80 76 90 71',10,'#F6CBA8','#C98F6B');
/* 엄지 (공 왼쪽 위로) */
cap('M42 72 Q46 60 56 54',11,'#F8D2B2','#C98F6B');
return s;
}
/* ── 인라인 SVG: 오리지널 철망 교실 휴지통 (입구 중심 = 상단 16/106 지점) ── */
function buildBin(){
var s=sv('svg',{class:'ppt-binsvg',viewBox:'0 0 120 106','aria-hidden':'true',focusable:'false'});
sc(s,'ellipse',{cx:60,cy:100,rx:36,ry:6,fill:'#5A4633',opacity:'0.25'});
sc(s,'path',{d:'M18 20 L102 20 L88 94 Q60 102 32 94 Z',fill:'#C9D2D8',stroke:'#7E8C99','stroke-width':3,'stroke-linejoin':'round'});
sc(s,'path',{d:'M62 20 L102 20 L88 94 Q74 98 62 99 Z',fill:'#A9B6C0',opacity:'0.5'});
var i;
for(i=1;i<6;i++)sc(s,'line',{x1:+(18+84*i/6).toFixed(1),y1:20,x2:+(32+56*i/6).toFixed(1),y2:95,stroke:'#7E8C99','stroke-width':1.6,opacity:'0.65'});
var rings=[[38,44,4],[54,41,5],[70,38,4],[84,35,3]];
for(i=0;i<rings.length;i++)sc(s,'path',{d:'M'+(60-rings[i][1])+' '+rings[i][0]+' Q60 '+(rings[i][0]+rings[i][2])+' '+(60+rings[i][1])+' '+rings[i][0],fill:'none',stroke:'#7E8C99','stroke-width':1.6,opacity:'0.6'});
sc(s,'ellipse',{cx:60,cy:95,rx:28,ry:6,fill:'none',stroke:'#5F6D7A','stroke-width':3});
sc(s,'ellipse',{cx:60,cy:16,rx:46,ry:15,fill:'#B8C4CC',stroke:'#5F6D7A','stroke-width':4});
sc(s,'ellipse',{cx:60,cy:16,rx:41,ry:12,fill:'#44505A',stroke:'#7E8C99','stroke-width':2});
sc(s,'rect',{x:43,y:52,width:34,height:17,rx:3,fill:'#FFF9EC',stroke:'#CFC3AA','stroke-width':1.6,transform:'rotate(-4 60 60)'});
var t=sv('text',{x:60,y:64.5,fill:'#6B5B45','font-size':'9.5','font-weight':'900','text-anchor':'middle','font-family':FF,transform:'rotate(-4 60 60)'});
t.textContent='휴지통';s.appendChild(t);
sc(s,'rect',{x:53,y:47,width:14,height:5,rx:1.5,fill:'#F2E2B0',opacity:'0.9',transform:'rotate(-12 60 49)'});
return s;
}
var CSS_TEXT=`.ppt,.ppt *,.ppt *::before,.ppt *::after{box-sizing:border-box}
.ppt{--ppt-jf:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.2vw,14px);padding-bottom:calc(clamp(6px,1.2vw,14px) + env(safe-area-inset-bottom,0px));color:#5A4633;font-family:var(--ppt-jf);line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background-color:#C89B6A;background-image:radial-gradient(rgba(169,123,79,.42) 1.1px,transparent 1.3px),linear-gradient(180deg,#D2A878 0%,#C89B6A 55%,#BB8C5A 100%);background-size:22px 22px,auto}
.ppt-card{position:relative;z-index:2;width:min(100%,460px);height:100%;display:flex;flex-direction:column;gap:clamp(5px,1vh,9px);padding:clamp(8px,1.4vh,12px) clamp(8px,2.2vw,12px);border-radius:26px;border:3px solid #FFFDF7;background:linear-gradient(180deg,#FFFBF2,#FBF1DF);box-shadow:0 14px 30px rgba(60,40,20,.35)}
.ppt-tape{position:absolute;width:clamp(44px,8vw,70px);height:17px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.4) 0 3px,#F2E2B0 3px 9px);opacity:.85;box-shadow:0 1px 2px rgba(90,70,51,.25);z-index:9;pointer-events:none}
.ppt-tl{left:-16px;top:12px;transform:rotate(-38deg)}
.ppt-tr{right:-16px;top:12px;transform:rotate(38deg)}
.ppt-bl{left:-16px;bottom:16px;transform:rotate(38deg)}
.ppt-br{right:-16px;bottom:16px;transform:rotate(-38deg)}
.ppt-hud{display:flex;align-items:center;gap:6px}
.ppt-chip{display:flex;align-items:baseline;gap:4px;padding:4px 10px 5px;border-radius:12px;background:#FFF8EA;border:2px solid #E3CFAA;box-shadow:0 2px 0 #D8BF98;white-space:nowrap}
.ppt-chip.ppt-bump{animation:ppt-bump 220ms ease-out}
@keyframes ppt-bump{0%{transform:scale(1)}45%{transform:scale(1.13)}100%{transform:scale(1)}}
.ppt-lab{font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#8A6A48}
.ppt-val{font-size:clamp(16px,2.4vh,20px);font-weight:900;color:#5A4633;font-variant-numeric:tabular-nums}
.ppt-mute{margin-left:auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #E3CFAA;background:#FFF6E5;color:#5A4633;font:inherit;font-size:19px;cursor:pointer;box-shadow:0 2px 0 #D8BF98}
.ppt-mute:active{transform:translateY(1px)}
.ppt-mute:focus-visible,.ppt-shoot:focus-visible{outline:3px solid #5A4633;outline-offset:2px}
.ppt-bar{position:relative;height:9px;margin:0 2px;border-radius:999px;background:#E8D5B5;overflow:hidden;box-shadow:inset 0 1px 2px rgba(90,70,51,.25)}
.ppt-bar-fill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#F2B705,#F7C948)}
.ppt-bar.ppt-low .ppt-bar-fill{background:linear-gradient(90deg,#E8615A,#F08A6C)}
.ppt-stage{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;border-radius:16px;border:3px solid #FFFDF7;background:#F3E4CC;box-shadow:inset 0 2px 8px rgba(90,70,51,.28);cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}
.ppt-scene{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.ppt-wind{position:absolute;left:3%;top:32%;z-index:3;display:flex;align-items:center;gap:5px;padding:3px 9px 4px;border-radius:10px;background:rgba(255,248,234,.94);border:2px solid #E3CFAA;box-shadow:0 2px 0 #D8BF98;opacity:0;transition:opacity .2s;pointer-events:none}
.ppt-wind.ppt-wind-on{opacity:1}
.ppt-wind-lab{font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#8A6A48}
.ppt-wind-arr{font-size:clamp(15px,2.3vh,19px);font-weight:900;color:#2E7D8A;letter-spacing:1px;animation:ppt-wind 1.1s ease-in-out infinite}
.ppt-wind[data-dir="-1"] .ppt-wind-arr{animation-direction:reverse}
@keyframes ppt-wind{0%,100%{transform:translateX(-3px)}50%{transform:translateX(3px)}}
.ppt-bin{position:absolute;left:63%;top:40%;width:30%;aspect-ratio:120/106;z-index:2;pointer-events:none;transform:translate(-50%,-15.1%);transition:left .28s ease-out}
.ppt-binsvg{display:block;width:100%;height:100%;transform-origin:50% 85%}
.ppt-bin.ppt-wob .ppt-binsvg{animation:ppt-wob 320ms ease-out}
@keyframes ppt-wob{25%{transform:rotate(-4deg)}55%{transform:rotate(3.5deg)}80%{transform:rotate(-1.5deg)}}
.ppt-arc{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;opacity:0;transition:opacity .12s}
.ppt-arc.ppt-arc-on{opacity:1}
.ppt-arc-p{fill:none;stroke:#7A5A3A;stroke-width:3;stroke-linecap:round;stroke-dasharray:5 6;vector-effect:non-scaling-stroke;opacity:.6}
.ppt-hand{position:absolute;left:12%;top:77.5%;width:56%;aspect-ratio:1;z-index:3;pointer-events:none;transform-origin:20% 86%;transform:translate(-50%,-50%) translate(calc(var(--ppt-pull,0) * -12px),calc(var(--ppt-pull,0) * 9px)) rotate(calc(var(--ppt-pull,0) * -7deg));will-change:transform;filter:drop-shadow(0 3px 4px rgba(60,40,20,.25))}
.ppt-handimg{position:absolute;left:-23.2%;top:20.3%;width:100%;height:100%;display:block;pointer-events:none}
.ppt-handfb{display:none;position:absolute;left:0;top:0;width:100%;height:100%}
.ppt[data-hand-img="fail"] .ppt-handimg{display:none}
.ppt[data-hand-img="fail"] .ppt-handfb{display:block}
.ppt[data-hand-img="fail"] .ppt-hand{width:34%}
.ppt-charging .ppt-hand{transition:transform 70ms ease-out}
.ppt-hand.ppt-throw{animation:ppt-handsnap 230ms cubic-bezier(.2,.85,.3,1) both}
.ppt-handsvg{display:block;width:100%;height:100%;overflow:visible}
@keyframes ppt-handsnap{0%{transform:translate(-50%,-50%) translate(-12px,9px) rotate(-7deg);opacity:1}16%{transform:translate(-50%,-50%) translate(3px,-13px) rotate(4deg) scale(1.02);opacity:1}42%{transform:translate(-50%,-50%) translate(12px,-42px) rotate(15deg) scale(1.05);opacity:.92}64%{transform:translate(-50%,-50%) translate(19px,-66px) rotate(22deg) scale(1.04);opacity:.5}80%{transform:translate(-50%,-50%) translate(23px,-80px) rotate(26deg) scale(1.02);opacity:0}100%{transform:translate(-50%,-50%) translate(23px,-80px) rotate(26deg);opacity:0}}
.ppt-ball{position:absolute;left:12%;top:77.5%;width:9.5%;aspect-ratio:1;z-index:4;pointer-events:none;opacity:0;transform:translate(-50%,-50%) translate(calc(var(--ppt-pull,0) * -9px),calc(var(--ppt-pull,0) * 7px)) rotate(var(--ppt-rot,0deg));filter:drop-shadow(0 3px 3px rgba(60,40,20,.4))}
.ppt-charging .ppt-ball{transition:transform 70ms ease-out}
.ppt-ball-svg{display:block;width:100%;height:100%}
.ppt-ball.ppt-ball-in{animation:ppt-ballin 260ms ease-out}
@keyframes ppt-ballin{0%{opacity:.4;transform:translate(-50%,-50%) scale(.55)}70%{transform:translate(-50%,-50%) scale(1.08)}100%{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.ppt-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}
.ppt-pop{position:absolute;transform:translate(-50%,-50%);font-size:clamp(15px,2.5vh,21px);font-weight:900;padding:2px 10px 3px;border-radius:999px;background:#FFFDF5;border:2px solid currentColor;white-space:nowrap;animation:ppt-pop 680ms ease-out forwards}
.ppt-pop-clean{color:#2F7A46}
.ppt-pop-bank{color:#B47900}
.ppt-pop-miss{color:#C2453C}
@keyframes ppt-pop{0%{transform:translate(-50%,-30%) scale(.7);opacity:0}16%{transform:translate(-50%,-60%) scale(1.08);opacity:1}70%{opacity:1}100%{transform:translate(-50%,-150%);opacity:0}}
.ppt-spk{position:absolute;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;box-shadow:0 0 6px #FFF;animation:ppt-spark 520ms ease-out forwards}
@keyframes ppt-spark{0%{transform:translate(0,0);opacity:1}100%{transform:translate(var(--ppt-dx,0),var(--ppt-dy,0)) scale(.3);opacity:0}}
.ppt-prompt{display:flex;align-items:center;justify-content:center;gap:6px;height:clamp(22px,3.2vh,28px);font-size:clamp(11px,1.7vh,14px);font-weight:900;color:#7A5A3A;white-space:nowrap}
.ppt-kbd{padding:2px 7px;border-radius:8px;background:#FFF8EA;border:1.5px solid #D8BF98;font-family:inherit;font-size:.82em;font-weight:800;color:#7A5A3A}
.ppt-ctrl{display:flex;flex-direction:column;gap:5px}





.ppt-shoot{position:relative;width:100%;height:clamp(60px,10vh,84px);min-height:56px;border-radius:20px;border:3px solid #FFFDF7;background:linear-gradient(180deg,#F7C633,#EFA232 58%,#DD8526);color:#4A3410;font-family:inherit;font-weight:900;font-size:clamp(19px,2.9vh,25px);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 5px 0 #AE6A1B;touch-action:none;-webkit-tap-highlight-color:transparent;transition:transform 60ms,box-shadow 60ms}
.ppt-shoot.ppt-shoot-on{transform:translateY(4px);box-shadow:0 1px 0 #AE6A1B;background:linear-gradient(180deg,#F2B333,#E2922B 60%,#C9741F)}
.ppt-key{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-family:inherit;font-size:12px;font-weight:800;padding:4px 8px;border-radius:8px;background:rgba(255,255,255,.72);color:#7A5A12;border:1px solid rgba(122,90,18,.25)}
.ppt-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(90,70,51,.45);animation:ppt-fade .2s ease-out}
@keyframes ppt-fade{from{opacity:0}to{opacity:1}}
.ppt-res{width:min(100%,360px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 14px;border-radius:24px;border:3px solid #FFFDF7;background:linear-gradient(180deg,#FFFBF2,#FBF1DF);box-shadow:0 14px 34px rgba(60,40,20,.4);text-align:center;animation:ppt-rise 220ms ease-out}
@keyframes ppt-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}
.ppt-rtitle{font-size:clamp(14px,2.1vh,17px);font-weight:900;color:#8A6A48}
.ppt-rscore{font-size:clamp(44px,8.5vh,60px);font-weight:900;color:#5A4633;line-height:1}
.ppt-rscore small{font-size:.36em;margin-left:4px;color:#8A6A48}
.ppt-rbadge{display:inline-block;padding:4px 13px 5px;border-radius:999px;font-size:clamp(13px,1.9vh,16px);font-weight:900;background:#F2B705;color:#4A3410;box-shadow:0 2px 0 #C49100}
.ppt-rbadge.ppt-none{background:#EAD3AC;color:#8A6A48;box-shadow:0 2px 0 #CDB490}
.ppt-rsum{font-size:clamp(13px,2vh,16px);font-weight:900;color:#5A4633}
.ppt-rnote,.ppt-rdet{font-size:clamp(10.5px,1.6vh,13px);font-weight:700;color:#8A6A48}
.ppt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.ppt-chalk-score{letter-spacing:1px;filter:drop-shadow(0 1px 0 rgba(0,0,0,.25))}
.ppt[data-reduce="1"] .ppt-wind-arr,.ppt[data-reduce="1"] .ppt-binsvg,.ppt[data-reduce="1"] .ppt-ball-in{animation:none}
.ppt[data-reduce="1"] .ppt-spk{display:none}
.ppt[data-reduce="1"] .ppt-over,.ppt[data-reduce="1"] .ppt-res,.ppt[data-reduce="1"] .ppt-pop,.ppt[data-reduce="1"] .ppt-chip.ppt-bump{animation:none}
@media (max-width:560px){.ppt-key,.ppt-kbd{display:none}.ppt-shoot{height:clamp(64px,10.5vh,86px)}}
@media (hover:none){.ppt-key{display:none}}`;
function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,clean:0,bank:0,misses:0,shots:0,combo:0,maxCombo:0,power:0,predX:-1,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none',lastVerdict:null};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}
function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[paper-toss] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur);
var finished=false,stopped=false,destroyed=false,phase='idle';
var clean=0,bank=0,misses=0,shots=0,combo=0,maxCombo=0,baseScore=0,finalScore=0,lastVerdict=null;
var binX=BIN_INIT,windDir=0,windPow=0,windA=0;
var ar=1.25,dy=0.5,sReach=1.5,sMin=1.3,smax=2.1,vMouth=0.43;
var pStar=0.5,sweetLo=0.4,sweetHi=0.5,zoneLo=0.35,zoneHi=0.55;
var power=0,predX=-1,chargeT=0,flies=[],handBackTimer=0,pullTimer=0;
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,humOsc=null,humGain=null,noiseSeed=97531,overEl=null;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
/* ── DOM ── */
ensureStyle();
var rootEl=mk('div','ppt');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','idle');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
if(reduceMotion)rootEl.setAttribute('data-reduce','1');
var card=mk('div','ppt-card');
var tapeCls=['ppt-tl','ppt-tr','ppt-bl','ppt-br'],ti;
for(ti=0;ti<4;ti++){var tp=mk('i','ppt-tape '+tapeCls[ti]);tp.setAttribute('data-art','tape');tp.setAttribute('aria-hidden','true');card.appendChild(tp);}
var hud=mk('div','ppt-hud');
var scoreChip=mk('div','ppt-chip ppt-chip-score');scoreChip.setAttribute('data-art','score-chip');
scoreChip.appendChild(mk('span','ppt-lab','점수'));
var scoreVal=mk('b','ppt-val','0');scoreChip.appendChild(scoreVal);
var comboChip=mk('div','ppt-chip ppt-chip-combo');comboChip.setAttribute('data-art','combo-chip');
comboChip.appendChild(mk('span','ppt-lab','콤보'));
var comboVal=mk('b','ppt-val','×0');comboChip.appendChild(comboVal);
var muteBtn=mk('button','ppt-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('data-art','mute-button');
muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hud.appendChild(scoreChip);hud.appendChild(comboChip);hud.appendChild(muteBtn);
var barEl=mk('div','ppt-bar');barEl.setAttribute('data-art','time-bar');
var timeFill=mk('i','ppt-bar-fill');barEl.appendChild(timeFill);
var stageEl=mk('div','ppt-stage');stageEl.setAttribute('data-art','stage');
var sceneEl=null,chalkTextEl=null;
var windEl=mk('div','ppt-wind');windEl.setAttribute('data-art','wind-arrow');windEl.setAttribute('role','img');windEl.setAttribute('data-dir','0');
var windLab=mk('span','ppt-wind-lab','미풍');
var windArr=mk('b','ppt-wind-arr','→');
windEl.appendChild(windLab);windEl.appendChild(windArr);
var arcEl=sv('svg',{class:'ppt-arc',viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
arcEl.setAttribute('data-art','trajectory-hint');
var arcPath=sc(arcEl,'path',{class:'ppt-arc-p',d:'M0 0'});
var binEl=mk('div','ppt-bin');binEl.setAttribute('data-art','trash-bin');binEl.appendChild(buildBin());
var fxEl=mk('div','ppt-fx');fxEl.setAttribute('aria-hidden','true');
var handEl=mk('div','ppt-hand');handEl.setAttribute('data-art','throw-hand');handEl.setAttribute('aria-hidden','true');
var handImg=mkImg('ppt-handimg',HAND_IMG);handEl.appendChild(handImg);
guardImg([handImg],function(){if(rootEl.getAttribute('data-hand-img')==='fail')return;rootEl.setAttribute('data-hand-img','fail');var fb=buildHandFallback();fb.setAttribute('class',(fb.getAttribute('class')||'')+' ppt-handfb');handEl.appendChild(fb);if(ballEl)ballEl.style.opacity='1';});
var ballEl=mk('div','ppt-ball');ballEl.setAttribute('data-art','paper-ball');ballEl.appendChild(buildBall());
stageEl.appendChild(windEl);stageEl.appendChild(arcEl);stageEl.appendChild(binEl);stageEl.appendChild(handEl);stageEl.appendChild(fxEl);stageEl.appendChild(ballEl);
var promptEl=mk('div','ppt-prompt');promptEl.setAttribute('data-art','hint-card');
promptEl.appendChild(mk('span','ppt-prompt-t','꾹 눌러 모으고, 떼면 슛!'));
promptEl.appendChild(mk('kbd','ppt-kbd','Space'));
var ctrl=mk('div','ppt-ctrl');
var shootBtn=mk('button','ppt-shoot');shootBtn.type='button';shootBtn.setAttribute('data-art','shoot-button');
shootBtn.setAttribute('aria-label','꾹 눌러 파워를 모으고 떼면 던지기');
shootBtn.appendChild(mk('span','ppt-shoot-t',GEMO+' 꾹 눌러 던지기!'));
shootBtn.appendChild(mk('kbd','ppt-key','Space'));
ctrl.appendChild(shootBtn);
var srEl=mk('div','ppt-sr');srEl.setAttribute('role','status');srEl.setAttribute('aria-live','polite');
card.appendChild(hud);card.appendChild(barEl);card.appendChild(stageEl);card.appendChild(promptEl);card.appendChild(ctrl);card.appendChild(srEl);
rootEl.appendChild(card);
container.appendChild(rootEl);
function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function cancelT(id){if(id){clearTimeout(id);timers.delete(id);}}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
/* ── 기하·물리 (su = 무대 너비 1배, 등방 좌표) ── */
function crossX(S,w){var vy=S*SIN,disc=vy*vy-2*G_ACC*dy;if(disc<0)return -1;var t=(vy+Math.sqrt(disc))/G_ACC;return X0+S*COS*t+0.5*w*t*t;}
function flightTime(S){var vy=S*SIN,disc=vy*vy-2*G_ACC*dy;if(disc<0)return -1;return (vy+Math.sqrt(disc))/G_ACC;}
function solveS(target,w){
var lo=sReach,hi=sReach+0.02,x,i,mid;
for(i=0;i<48;i++){x=crossX(hi,w);if(x>=target)break;lo=hi;hi=hi*1.15+0.01;}
for(i=0;i<26;i++){mid=(lo+hi)/2;if(crossX(mid,w)>=target)hi=mid;else lo=mid;}
return hi;
}
function powerAt(t){var e=(t-chargeT)/CHARGE_MS,ph=e%2;return ph<=1?ph:2-ph;}
function updateRound(){
windA=windDir*WIND_A[windPow];
var pr=clamp01((sReach-sMin)/(smax-sMin));
pStar=clamp01((solveS(binX,windA)-sMin)/(smax-sMin));
sweetLo=Math.max(pr,clamp01((solveS(binX-CLEAN_HALF,windA)-sMin)/(smax-sMin)));
sweetHi=clamp01((solveS(binX+CLEAN_HALF,windA)-sMin)/(smax-sMin));
zoneLo=Math.max(pr,clamp01((solveS(binX-BANK_HALF,windA)-sMin)/(smax-sMin)));
zoneHi=clamp01((solveS(binX+BANK_HALF,windA)-sMin)/(smax-sMin));
binEl.style.left=(binX*100).toFixed(2)+'%';
binEl.style.top=(vMouth*100).toFixed(2)+'%';
renderWind();
}
function renderWind(){
if(windPow<=0||windDir===0){windEl.className='ppt-wind';windEl.setAttribute('data-dir','0');windEl.setAttribute('aria-label','창가 바람 없음');return;}
var s='',i;for(i=0;i<windPow;i++)s+=(windDir>0?'→':'←');
windArr.textContent=s;
windLab.textContent=WIND_LAB[windPow];
windEl.setAttribute('data-dir',String(windDir));
windEl.setAttribute('data-pow',String(windPow));
windEl.setAttribute('aria-label','창가 '+WIND_LAB[windPow]+' '+(windDir>0?'오른쪽':'왼쪽')+' '+windPow+'단계');
windEl.className='ppt-wind ppt-wind-on';
}
function measure(){
var w=0,h=0;
try{var r=stageEl.getBoundingClientRect?stageEl.getBoundingClientRect():null;if(r){w=r.width;h=r.height;}}catch(e){}
if(!(w>0))w=300;if(!(h>0))h=420;
ar=h/w;if(!isFinite(ar)||ar<0.6)ar=1.2;
vMouth=V_FLOOR-BIN_H/ar;
if(sceneEl&&sceneEl.parentNode)sceneEl.parentNode.removeChild(sceneEl);
sceneEl=buildScene(ar);
stageEl.insertBefore(sceneEl,stageEl.firstChild);
chalkTextEl=sceneEl.querySelector('.ppt-chalk-score');
dy=V_BALL*ar-(V_FLOOR*ar-BIN_H);
sReach=Math.sqrt(2*G_ACC*dy)/SIN;
sMin=sReach*0.84;
smax=solveS(X0+1.02,0);
if(!(smax>sReach+0.05))smax=sReach+0.6;
updateRound();
if(phase==='idle')placeBallRot(X0,V_BALL*ar,0);
}
function onResize(){if(!runningNow())return;measure();}
/* ── 렌더 ── */
function placeBallRot(xs,ys,deg){
ballEl.style.left=(xs*100).toFixed(2)+'%';
ballEl.style.top=(ys/ar*100).toFixed(2)+'%';
ballEl.style.setProperty('--ppt-rot',deg.toFixed(0)+'deg');
}
function updateHud(bump){
scoreVal.textContent=String(baseScore);
comboVal.textContent='×'+combo;
if(chalkTextEl)chalkTextEl.textContent=String(baseScore)+'점';
if(bump&&!reduceMotion){scoreChip.classList.remove('ppt-bump');void scoreChip.offsetWidth;scoreChip.classList.add('ppt-bump');}
}
function say(text){srEl.textContent=text;}
function popup(text,xs,ys,kind){
var el=mk('div','ppt-pop ppt-pop-'+kind,text);
el.setAttribute('data-art','fx-pop');
el.style.left=(xs*100).toFixed(2)+'%';
el.style.top=(ys/ar*100).toFixed(2)+'%';
fxEl.appendChild(el);
later(function(){if(el.parentNode)el.parentNode.removeChild(el);},690);
}
function sparkle(xs,ys,n,col){
if(reduceMotion)return;
for(var i=0;i<n;i++){
var a=(i/n)*Math.PI*2+Math.random()*0.6,d=26+Math.random()*32;
var sp=mk('span','ppt-spk');
sp.setAttribute('data-art','fx-spark');
sp.style.left=(xs*100).toFixed(2)+'%';
sp.style.top=(ys/ar*100).toFixed(2)+'%';
sp.style.background=col;
sp.style.setProperty('--ppt-dx',Math.round(Math.cos(a)*d)+'px');
sp.style.setProperty('--ppt-dy',Math.round(Math.sin(a)*d-10)+'px');
fxEl.appendChild(sp);
}
later(function(){var all=fxEl.querySelectorAll('.ppt-spk');for(var k=all.length-1;k>=0;k--)if(all[k].parentNode)all[k].parentNode.removeChild(all[k]);},540);
}
function drawArc(S,w){
/* v3.10.0: 상향(올라가는 구간)만 — 꼭짓점(수직 속도 0)에서 멈추고 하향은 숨김 */
var d='',pts=0,tt,x,y,topSu=0.015,tApex=S*SIN/G_ACC;
for(tt=0;tt<tApex;tt+=0.035){
x=X0+S*COS*tt+0.5*w*tt*tt;
y=V_BALL*ar-S*SIN*tt+0.5*G_ACC*tt*tt;
if(y<topSu){y=topSu;d+=(pts?' L':'M')+(x*100).toFixed(1)+' '+(y/ar*100).toFixed(1);pts++;break;}
d+=(pts?' L':'M')+(x*100).toFixed(1)+' '+(y/ar*100).toFixed(1);
pts++;
}
{var ax=X0+S*COS*tApex+0.5*w*tApex*tApex,ay=V_BALL*ar-S*SIN*tApex+0.5*G_ACC*tApex*tApex;if(ay<topSu)ay=topSu;d+=(pts?' L':'M')+(ax*100).toFixed(1)+' '+(ay/ar*100).toFixed(1);pts++;}
arcPath.setAttribute('d',d||'M0 0');
arcEl.classList.add('ppt-arc-on');
}
/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){stopHum();if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var src=c.createBufferSource();src.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);src.connect(flt);flt.connect(gn);gn.connect(c.destination);src.start(t0);src.stop(t0+d+0.02);}catch(e){}}
function startHum(){if(muted)return;iA();if(!actx)return;try{stopHum();var o=actx.createOscillator(),g=actx.createGain();o.type='triangle';o.frequency.setValueAtTime(170,actx.currentTime);g.gain.setValueAtTime(0.0001,actx.currentTime);g.gain.exponentialRampToValueAtTime(0.035,actx.currentTime+0.05);o.connect(g);g.connect(actx.destination);o.start();humOsc=o;humGain=g;}catch(e){humOsc=null;humGain=null;}}
function updateHum(p){if(!humOsc||!actx)return;try{humOsc.frequency.setTargetAtTime(170+p*480,actx.currentTime,0.03);if(humGain)humGain.gain.setTargetAtTime(0.03+p*0.03,actx.currentTime,0.05);}catch(e){}}
function stopHum(){var o=humOsc,g=humGain;humOsc=null;humGain=null;if(g&&actx){try{g.gain.cancelScheduledValues(actx.currentTime);g.gain.setTargetAtTime(0.0001,actx.currentTime,0.02);}catch(e){}}if(o){try{o.stop((actx?actx.currentTime:0)+0.07);}catch(e){}}}
function sWhoosh(p){iA();nz(0.16,0.1,900+p*500,0);tone({from:300+p*260,to:120,dur:0.14,type:'sine',vol:0.05});}
function sBank(){iA();tone({from:1320,to:980,dur:0.1,type:'triangle',vol:0.13});tone({from:660,dur:0.12,type:'sine',vol:0.07,delay:0.09});tone({from:783.99,dur:0.16,type:'sine',vol:0.08,delay:0.17});}
function sClean(){iA();tone({from:523.25,dur:0.12,type:'sine',vol:0.1});tone({from:659.25,dur:0.12,type:'sine',vol:0.1,delay:0.06});tone({from:783.99,dur:0.12,type:'sine',vol:0.1,delay:0.12});tone({from:1046.5,dur:0.24,type:'triangle',vol:0.09,delay:0.18});}
function sMiss(){iA();tone({from:150,to:90,dur:0.16,type:'triangle',vol:0.13});nz(0.08,0.07,240,0);}
function sFin(){iA();var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}
/* ── 판정·점수 ── */
function award(res){
lastVerdict=res;
if(res==='clean'){baseScore+=3;clean++;combo++;if(combo>maxCombo)maxCombo=combo;}
else if(res==='bank'){baseScore+=2;bank++;combo++;if(combo>maxCombo)maxCombo=combo;}
else{misses++;combo=0;}
updateHud(true);
}
function binWobble(){binEl.classList.remove('ppt-wob');void binEl.offsetWidth;binEl.classList.add('ppt-wob');}
function flyElCreate(){
var b=mk('div','ppt-ball ppt-ball-fly');b.setAttribute('data-art','paper-ball-fly');b.appendChild(buildBall());stageEl.appendChild(b);return b;
}
function placeFlyRot(el,xs,ys,deg,op){
if(!el)return;
el.style.left=(xs*100).toFixed(2)+'%';
el.style.top=(ys/ar*100).toFixed(2)+'%';
el.style.opacity=String(op==null?1:op);
el.style.transform='translate(-50%,-50%) rotate('+deg.toFixed(0)+'deg)';
}
function resolveCross(f,x){
var dx=x-binX,ad=Math.abs(dx),res;
if(ad<=CLEAN_HALF)res='clean';else if(ad<=BANK_HALF)res='bank';else res='miss';
if(res==='miss'){f.phase='drop';return;}
f.res=res;f.phase='in';f.t0b=nowT();
f.fromX=x;f.fromY=vMouth*ar;
f.toX=binX+(res==='bank'?(dx<0?-0.02:0.02):0);
f.toY=vMouth*ar+0.075;
f.bank=(res==='bank');
f.needNext=true;f.moveAt=f.t0b+170;
award(res);
binWobble();
if(res==='clean'){
popup('쏙! 클린 +3',x,vMouth*ar-0.1,'clean');
sparkle(x,vMouth*ar,7,'#2F7A46');
sClean();
say('클린 샷! +3점, '+combo+'콤보');
}else{
popup('팅! 골인 +2',x,vMouth*ar-0.1,'bank');
sparkle(x,vMouth*ar,5,'#D98A1E');
sBank();
say('튕겨서 골인! +2점, '+combo+'콤보');
}
}
function resolveMiss(f,x){
f.phase='bounce';f.t0b=nowT();f.fromX=x;f.fromY=V_FLOOR*ar;
award('miss');
popup('아깝다! +0',x,V_FLOOR*ar-0.07,'miss');
sMiss();
say('아깝다, 빗나감');
}
function pickNext(){
var g=clean+bank,nb=binX,nw=windPow,nd=windDir,k,cand,d,cd,cp,wa,ps;
for(k=0;k<18;k++){
d=(0.035+Math.random()*0.085)*(Math.random()<0.5?-1:1);
cand=binX+d;
if(cand<BIN_MIN)cand=binX+Math.abs(d);
if(cand>BIN_MAX)cand=binX-Math.abs(d);
if(cand<BIN_MIN)cand=BIN_MIN+Math.random()*0.07;
if(cand>BIN_MAX)cand=BIN_MAX-Math.random()*0.07;
cd=0;cp=0;
if(g>=2){cp=(g>=4)?(1+randInt(3)):1;cd=Math.random()<0.5?-1:1;}
wa=cd*WIND_A[cp];
ps=(solveS(cand,wa)-sMin)/(smax-sMin);
if(ps>=0.14&&ps<=0.90&&Math.abs(cand-binX)>=0.03){nb=cand;nw=cp;nd=cd;break;}
nb=cand;nw=cp;nd=cd;
}
ps=(solveS(nb,nd*WIND_A[nw])-sMin)/(smax-sMin);
if(ps<0.14||ps>0.90){nb=0.62+(Math.random()*0.08-0.04);nw=0;nd=0;}
binX=nb;windPow=nw;windDir=nd;
updateRound();
}
function removeFly(f){
if(!f)return;
if(f.el&&f.el.parentNode)f.el.parentNode.removeChild(f.el);
f.el=null;
}

/* ── 차징·발사 ── */
function startCharge(){
if(!runningNow()||phase!=='idle')return;
phase='charging';rootEl.setAttribute('data-phase','charging');
chargeT=nowT();power=0;predX=-1;
cancelT(handBackTimer);handBackTimer=0;
rootEl.classList.add('ppt-charging');shootBtn.classList.add('ppt-shoot-on');
setPull(0);handEl.classList.remove('ppt-throw');
startHum();
updateCharge(chargeT);
}
function setPull(p){stageEl.style.setProperty('--ppt-pull',Math.max(0,Math.min(1,p)).toFixed(3));}
function updateCharge(t){
power=powerAt(t);
setPull(power);
var S=sMin+power*(smax-sMin),px=crossX(S,windA);
predX=px;
drawArc(S,windA);
updateHum(power);
}
function releaseCharge(){
if(phase!=='charging'||!runningNow())return;
power=powerAt(nowT());
rootEl.classList.remove('ppt-charging');shootBtn.classList.remove('ppt-shoot-on');
arcEl.classList.remove('ppt-arc-on');
setPull(0);cancelT(pullTimer);pullTimer=0;
stopHum();
var S=sMin+power*(smax-sMin);
/* v3.10.4: 던진 공은 자기 DOM·궤적을 따로 갖고(다중 공 배열) 바로 다음 공을 던질 수 있어요 */
var f={S:S,w:windA,t0:nowT(),tHit:flightTime(S),phase:'air',spin:(power>0.5?-1:1),res:null,fromX:X0,fromY:V_BALL*ar,el:flyElCreate(),needNext:false,moveAt:0};
flies.push(f);
placeFlyRot(f.el,X0,V_BALL*ar,0,1);
shots++;
handEl.classList.remove('ppt-throw');void handEl.offsetWidth;handEl.classList.add('ppt-throw');
cancelT(handBackTimer);
handBackTimer=later(function(){handBackTimer=0;if(!destroyed&&!stopped&&phase==='idle'){handEl.classList.remove('ppt-throw');setPull(0);}},230);
/* 즉시 다음 투척 가능: phase 를 바로 idle 로 되돌림 */
phase='idle';rootEl.setAttribute('data-phase','idle');
ballEl.style.opacity=rootEl.getAttribute('data-hand-img')==='fail'?'1':'0';
sWhoosh(power);
say('슛!');
}
function updateFlights(t){
for(var i=flies.length-1;i>=0;i--){
var f=flies[i],el=f.el,elapsed=(t-f.t0)/1000,x,y;
if(f.phase==='air'||f.phase==='drop'){
x=X0+f.S*COS*elapsed+0.5*f.w*elapsed*elapsed;
y=V_BALL*ar-f.S*SIN*elapsed+0.5*G_ACC*elapsed*elapsed;
if(f.phase==='air'&&f.tHit>=0&&elapsed>=f.tHit){
resolveCross(f,X0+f.S*COS*f.tHit+0.5*f.w*f.tHit*f.tHit);
continue;
}
if((G_ACC*elapsed-f.S*SIN)>0&&y>=V_FLOOR*ar){resolveMiss(f,x);continue;}
placeFlyRot(el,x,y,elapsed*900*f.spin,1);
}else if(f.phase==='in'){
var p=(t-f.t0b)/170;if(p>1)p=1;
var e2=1-(1-p)*(1-p);
var x2=f.fromX+(f.toX-f.fromX)*e2;
var y2=f.fromY+(f.toY-f.fromY)*e2-(f.bank?Math.sin(p*Math.PI)*0.035*ar:0);
placeFlyRot(el,x2,y2,p*160*(f.bank?-1:1),1-0.4*p);
if(f.needNext&&t>=f.moveAt){f.needNext=false;if(runningNow())pickNext();}
if(p>=1){removeFly(f);flies.splice(i,1);}
}else if(f.phase==='bounce'){
var q=(t-f.t0b)/MISS_MS;if(q>1)q=1;
placeFlyRot(el,f.fromX+0.05*q,f.fromY-Math.sin(q*Math.PI)*0.05,90*q,1-0.25*q);
if(q>=1){removeFly(f);flies.splice(i,1);}
}
}
}
/* ── 메인 루프 ── */
var startedAt=nowT();
function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT();
var left=dur-(t-startedAt);if(left<0)left=0;
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
barEl.classList.toggle('ppt-low',left<=Math.min(3000,dur*0.2));
if(left<=0){finish();return;}
if(phase==='charging')updateCharge(t);
updateFlights(t);
rafId=raf(tick);
}
/* ── 결과·종료 ── */
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),clean:clean,bank:bank,misses:misses,shots:shots,combo:combo,maxCombo:maxCombo,goals:clean+bank,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','ppt-over');
var rc=mk('div','ppt-res');rc.setAttribute('data-art','result-card');rc.setAttribute('role','status');
rc.appendChild(mk('div','ppt-rtitle',GNAME+' 결과'));
var scEl=mk('div','ppt-rscore',String(finalScore));scEl.appendChild(mk('small','','점'));rc.appendChild(scEl);
rc.appendChild(mk('div','ppt-rbadge'+(rate?'':' ppt-none'),rate?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
rc.appendChild(mk('div','ppt-rsum','클린 '+clean+' · 튕김 '+bank+' · 실패 '+misses+' · 최고 '+maxCombo+'콤보'));
rc.appendChild(mk('div','ppt-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점 이상 +6% · '+th.mid+'점 이상 +3%'));
rc.appendChild(mk('div','ppt-rdet','슛 '+shots+'번 · 기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
overEl.appendChild(rc);rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();handBackTimer=0;pullTimer=0;
for(var fi=flies.length-1;fi>=0;fi--)removeFly(flies[fi]);
flies=[];
stopHum();detach();
handEl.classList.remove('ppt-throw');setPull(0);
phase='finished';rootEl.setAttribute('data-phase','finished');
var rate=boosterFor(baseScore,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreVal.textContent=String(finalScore);
if(chalkTextEl)chalkTextEl.textContent=String(finalScore)+'점';
timeFill.style.width='0%';arcEl.classList.remove('ppt-arc-on');
rootEl.classList.remove('ppt-charging');shootBtn.classList.remove('ppt-shoot-on');
sFin();
showResult(rate);
say('게임 종료! '+finalScore+'점');
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[paper-toss] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();handBackTimer=0;pullTimer=0;
for(var fi=flies.length-1;fi>=0;fi--)removeFly(flies[fi]);
flies=[];
detach();cA();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();handBackTimer=0;
for(var fi=flies.length-1;fi>=0;fi--)removeFly(flies[fi]);
flies=[];
detach();cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
removeStyleIfUnused();
}
function getState(){
var live=runningNow(),rate=boosterFor(baseScore,dur),p=power,px=predX;
if(phase==='charging'){p=powerAt(nowT());px=crossX(sMin+p*(smax-sMin),windA);}
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
score:finished?finalScore:baseScore,baseScore:baseScore,clean:clean,bank:bank,misses:misses,shots:shots,combo:combo,maxCombo:maxCombo,
power:Math.round(p*1000)/1000,predX:Math.round(px*1000)/1000,pStar:Math.round(pStar*1000)/1000,
sweetLo:Math.round(sweetLo*1000)/1000,sweetHi:Math.round(sweetHi*1000)/1000,zoneLo:Math.round(zoneLo*1000)/1000,zoneHi:Math.round(zoneHi*1000)/1000,
binX:Math.round(binX*1000)/1000,windDir:windDir,windPow:windPow,
boosterRate:rate,boosterTier:tierFor(rate),boostHi:th.hi,boostMid:th.mid,
durationMs:dur,timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,
muted:muted,lastVerdict:lastVerdict,arcD:arcPath.getAttribute('d')||'',chalk:chalkTextEl?chalkTextEl.textContent:'',pull:Math.round(power*1000)/1000,handThrow:handEl.classList.contains('ppt-throw'),theta:Math.round(THETA*180/Math.PI),gauge:!!rootEl.querySelector('.ppt-gauge'),hint:!!rootEl.querySelector('.ppt-hint'),ballsInFlight:flies.length};
}
/* ── 입력 ── */
function onDown(ev){
if(!runningNow())return;
if(ev&&ev.target&&(ev.target===muteBtn||(muteBtn.contains&&muteBtn.contains(ev.target))))return;
if(ev&&ev.button!=null&&ev.button!==0)return;
if(ev&&ev.isPrimary===false)return;
userActed=true;
if(phase==='idle'){if(ev&&ev.preventDefault)ev.preventDefault();startCharge();}
}
function onUp(){if(phase==='charging'&&runningNow())releaseCharge();}
function isFireKey(e){var k=e.key,cd=e.code||'';return k===' '||k==='Spacebar'||cd==='Space'||k==='Enter'||cd==='Enter';}
function onKeyDown(e){
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
if(!runningNow()||!isFireKey(e))return;
if(isType(e.target)||isType(document.activeElement))return;
if(phase==='charging'){if(e.preventDefault)e.preventDefault();return;}
if(phase!=='idle')return;
if(e.preventDefault)e.preventDefault();
userActed=true;startCharge();
}
function onKeyUp(e){
if(!isFireKey(e))return;
if(phase==='charging'&&runningNow()){if(e.preventDefault)e.preventDefault();releaseCharge();}
}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.08});}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKeyDown,false);
document.removeEventListener('keyup',onKeyUp,false);
document.removeEventListener('pointerup',onUp,false);
document.removeEventListener('pointercancel',onUp,false);
rootEl.removeEventListener('pointerdown',onDown,false);
muteBtn.removeEventListener('click',onMute,false);
if(root.removeEventListener)root.removeEventListener('resize',onResize,false);
}
/* ── 시작 ── */
rootEl.addEventListener('pointerdown',onDown,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('pointerup',onUp,false);
document.addEventListener('pointercancel',onUp,false);
document.addEventListener('keydown',onKeyDown,false);
document.addEventListener('keyup',onKeyUp,false);
if(root.addEventListener)root.addEventListener('resize',onResize,false);
measure();
updateHud(false);
timeFill.style.width='100%';
rafId=raf(tick);
later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}
var PaperTossGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.PaperTossGame=PaperTossGame;
if(typeof module!=='undefined'&&module.exports)module.exports=PaperTossGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
