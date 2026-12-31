'use strict';
/*!
 * 삐뚤어진 액자 딱! (frame-level) · Quizkiz 3~5초 초단타 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
 * window.FrameLevelGame={id:'frame-level',keyPrefix:'fl',name,emoji,start,stop,destroy,getState} · module.exports
 * start(container,{durationMs,onFinish(score,stats)})→{stop(),destroy(),getState()} · 비DOM=경고+no-op · stop/destroy 시 onFinish 0회
 * durationMs: 기본 4500 · 비유효→4500 · 숫자→clamp[3000,60000] · <8000=1판 초단타(확정/시간종료 자동판정→리액션→onFinish 1회) · >=8000=연속 라운드
 * 조작: ←/→(A/D) 홀드 미세 회전 · Space/Enter 확정 · 드래그 회전 · 하단 좌/우 버튼 · [딱! 확정]
 * 판정: |deg|<=1.5 완벽(100~120·연속 콤보+20/단계 최대+100) · <=4.0 좋아요(50~70) · 그 외 와장창(0)
 * 부스터: 짧은 110/100 · 긴 모드는 10초 480/240 기준 선형 스케일(30초 1440/720·60초 2880/1440) → +6%/+3%
 * v3.10.1: 유리 반사광을 은은한 반투명 그라데이션으로(그림 안 가림) · 확정 버튼 '확정' 한 줄 · 좌우 버튼 여유 패딩·반응형·회전 화살표 아이콘 잘림 수정
 * stats={score,baseScore,boosterRate,boosterTier,rounds,perfect,good,crash,combo,maxCombo,bestError,lastVerdict,lastError,lastPoints,mode,durationMs}
 */
(function(root){
'use strict';
var GID='frame-level',GNAME='삐뚤어진 액자 딱!',GEMO='🖼️',KEYPREFIX='fl';
var SATTR='data-qk-style',SVALUE='frame-level',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=4500,MINMS=3000,MAXMS=60000,LONG_MIN=8000;
var BANNER_MS=450,REACT_MS=520,CRASH_MS=760,AUTO_REACT_MS=430;
var PERFECT_DEG=1.5,GOOD_DEG=4.0,TILT_MIN=12,TILT_MAX=28,ANGLE_LIMIT=45;
var NUDGE=1.4,KICK=7,ACC=110,MAXV=30,DAMP=16,SNAP_ZONE=1.1,SNAP_RATE=2.4,DRAG_SENS=0.14;
var BOOST_REF_HI=480,BOOST_REF_MID=240,BOOST_SHORT_HI=110,BOOST_SHORT_MID=100;

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function grp(p,a){var g=sc(p,'g',{});g.setAttribute('data-art',a);return g;}
function ci(p,x,y,r,f){return sc(p,'circle',{cx:x,cy:y,r:r,fill:f});}
function el(p,x,y,rx,ry,f,o){var a={cx:x,cy:y,rx:rx,ry:ry,fill:f};if(o!=null)a.opacity=o;return sc(p,'ellipse',a);}
function rc(p,x,y,w,h,f,rx,o){var a={x:x,y:y,width:w,height:h,fill:f};if(rx)a.rx=rx;if(o!=null)a.opacity=o;return sc(p,'rect',a);}
function ln(p,x1,y1,x2,y2,c,w,o){return sc(p,'line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:c,'stroke-width':w,opacity:o});}
function pg(p,pts,f,s,w,o){var a={points:pts,fill:f};if(s){a.stroke=s;a['stroke-width']=w;}if(o!=null)a.opacity=o;return sc(p,'polygon',a);}
function pa(p,d,f,s,w,o){var a={d:d,fill:f};if(s){a.stroke=s;a['stroke-width']=w;}if(o!=null)a.opacity=o;return sc(p,'path',a);}
function pl(p,d,s,w,o){var a={d:d,fill:'none',stroke:s,'stroke-width':w,'stroke-linecap':'round'};if(o!=null)a.opacity=o;return sc(p,'path',a);}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function clamp(v,lo,hi){return v<lo?lo:(v>hi?hi:v);}
function randInt(n){return Math.floor(Math.random()*n);}
function r3(v){return Math.round(v*1000)/1000;}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(n){if(!n||!n.tagName)return false;var t=String(n.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||n.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
function secLabel(ms){return(Math.round(ms/100)/10)+'초';}
function boostTh(dur,short){if(short)return{hi:BOOST_SHORT_HI,mid:BOOST_SHORT_MID};var k=dur/10000;return{hi:Math.max(1,Math.round(BOOST_REF_HI*k)),mid:Math.max(1,Math.round(BOOST_REF_MID*k))};}
function boosterFor(base,dur,short){var t=boostTh(dur,short);return base>=t.hi?0.06:(base>=t.mid?0.03:0);}
function tierFor(r){return r===0.06?'high':(r===0.03?'mid':'none');}
function star4(cx,cy,r){var k=r*0.3;return'M'+cx+' '+(cy-r)+' Q'+(cx+k)+' '+(cy-k)+' '+(cx+r)+' '+cy+' Q'+(cx+k)+' '+(cy+k)+' '+cx+' '+(cy+r)+' Q'+(cx-k)+' '+(cy+k)+' '+(cx-r)+' '+cy+' Q'+(cx-k)+' '+(cy-k)+' '+cx+' '+(cy-r)+' Z';}

function buildScene(){
var s=sv('svg',{class:'frl-scene',viewBox:'0 0 400 520',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','bg-gallery');
var D=sc(s,'defs',{}),i;
function lg(id,a,b,x2){var q=sc(D,'linearGradient',{id:'frl-g-'+id,x1:0,y1:0,x2:x2||0,y2:1});sc(q,'stop',{offset:0,'stop-color':a});sc(q,'stop',{offset:1,'stop-color':b});}
lg('wall','#FDF3E0','#F0DCBE');
var sg=sc(D,'linearGradient',{id:'frl-g-spot',x1:0,y1:0,x2:0,y2:1});
sc(sg,'stop',{offset:0,'stop-color':'#FFF8D6','stop-opacity':'0.92'});sc(sg,'stop',{offset:'0.68','stop-color':'#FFF3C4','stop-opacity':'0.22'});sc(sg,'stop',{offset:1,'stop-color':'#FFF3C4','stop-opacity':0});
var rg=sc(D,'radialGradient',{id:'frl-g-glow',cx:'0.5',cy:'0.5',r:'0.5'});
sc(rg,'stop',{offset:0,'stop-color':'#FFF6CE','stop-opacity':'0.55'});sc(rg,'stop',{offset:1,'stop-color':'#FFF6CE','stop-opacity':0});
lg('floor','#D9A874','#B98758');lg('bar','#B98C3E','#A97B30',1);
rc(s,0,0,400,520,'url(#frl-g-wall)');
rc(s,0,0,62,392,'#8FBDD0');rc(s,338,0,62,392,'#8FBDD0');
for(i=0;i<3;i++){rc(s,12+i*16,0,6,392,'#7AA9BE',0,'0.5');rc(s,350+i*16,0,6,392,'#7AA9BE',0,'0.5');}
rc(s,62,0,276,392,'#F3A88E');
pa(s,'M62 392 V138 Q62 34 200 24 Q338 34 338 138 V392 Z','#F7BCA4',null,0,'0.75');
pl(s,'M62 138 Q62 34 200 24 Q338 34 338 138','#FFE3B0',5,'0.85');
rc(s,56,132,8,264,'#E7C27A');rc(s,336,132,8,264,'#E7C27A');
rc(s,0,0,400,16,'#E6C79A');rc(s,0,14,400,4,'#C9A272');
rc(s,0,392,400,66,'#EED7B9');rc(s,0,388,400,8,'#D98B72');
for(i=0;i<6;i++)ln(s,20+i*72,404,20+i*72,452,'#DCC09C',2,'0.7');
rc(s,0,456,400,8,'#C79E6C');rc(s,0,464,400,56,'url(#frl-g-floor)');
for(i=0;i<4;i++)ln(s,0,474+i*12,400,474+i*12,'#A8794E',1.6,'0.45');
var sp=grp(s,'spotlight');
el(sp,200,230,158,190,'url(#frl-g-glow)');
pg(sp,'180,14 220,14 372,470 28,470','url(#frl-g-spot)');
rc(sp,176,4,48,14,'#C8A24C',5);pa(sp,'M182 18 L218 18 L210 30 L190 30 Z','#E8C56A','#8A6420',2);
var vr=grp(s,'velvet-rope');
function post(x){el(vr,x,482,20,5,'#6E4222','0.55');rc(vr,x-4,392,8,88,'url(#frl-g-bar)');ci(vr,x,387,10,'#F0CE72');ci(vr,x-3,384,3,'#FFF1B8');}
post(34);post(366);
pl(vr,'M44 428 Q200 476 356 428','#A62F3A',9);pl(vr,'M46 425 Q200 471 354 425','#CC4B55',2,'0.75');
return s;
}

function buildFrameSvg(){
var s=sv('svg',{class:'frl-framesvg',viewBox:'0 0 260 224','aria-hidden':'true',focusable:'false'});
var D=sc(s,'defs',{}),i;
var cg=sc(D,'linearGradient',{id:'frl-g-gold',x1:0,y1:0,x2:0,y2:1});
var gs=['#FFF0A8','#F5CE5C','#D49A30','#B3781F','#E6BB4C'],go=[0,'0.22','0.55','0.82',1];
for(i=0;i<5;i++)sc(cg,'stop',{offset:go[i],'stop-color':gs[i]});
var vg=sc(D,'linearGradient',{id:'frl-g-vig',x1:0,y1:0,x2:1,y2:1});
sc(vg,'stop',{offset:0,'stop-color':'#FFFFFF','stop-opacity':'0.22'});sc(vg,'stop',{offset:'0.4','stop-color':'#FFFFFF','stop-opacity':0});sc(vg,'stop',{offset:1,'stop-color':'#3A2408','stop-opacity':'0.28'});
var gg=sc(D,'linearGradient',{id:'frl-g-glass',x1:0,y1:0,x2:'0.25',y2:1});
sc(gg,'stop',{offset:0,'stop-color':'#FFFFFF','stop-opacity':'0.34'});sc(gg,'stop',{offset:'0.55','stop-color':'#FFFFFF','stop-opacity':'0.09'});sc(gg,'stop',{offset:1,'stop-color':'#FFFFFF','stop-opacity':0});
sc(sc(D,'clipPath',{id:'frl-clip'}),'rect',{x:26,y:46,width:208,height:154,rx:2});
var nh=grp(s,'nail-hook');
pl(nh,'M30 50 L130 12 L230 50','#6D4C2A',2.2,'0.85');ci(nh,130,11,6.5,'#7A5428');ci(nh,128.4,9.4,2.1,'#CFA35F');
var gf=grp(s,'gold-frame');
rc(gf,9,34,248,186,'#5A3814',6,'0.3');rc(gf,6,28,248,186,'url(#frl-g-gold)',6);
sc(gf,'rect',{x:13,y:35,width:234,height:172,rx:4,fill:'none',stroke:'#FFF4BE','stroke-width':2,opacity:'0.9'});
sc(gf,'rect',{x:19,y:41,width:222,height:160,rx:3,fill:'none',stroke:'#9A6B22','stroke-width':2,opacity:'0.75'});
rc(gf,23,44,214,154,'#3A2408',3,'0.55');
sc(gf,'rect',{x:26,y:46,width:208,height:154,rx:2,fill:'none',stroke:'#5E3E12','stroke-width':1.6,opacity:'0.8'});
var cs=[[15,37],[245,37],[15,205],[245,205]];
for(i=0;i<4;i++)ci(gf,cs[i][0],cs[i][1],3.6,'#FFF0A8');
var ms=[[130,33],[130,209],[10,121],[250,121]];
for(i=0;i<4;i++)ci(gf,ms[i][0],ms[i][1],2.8,'#FFE99A');
var pgr=grp(s,'painting-art');pgr.setAttribute('clip-path','url(#frl-clip)');
var gsh=grp(s,'glass-sheen');gsh.setAttribute('clip-path','url(#frl-clip)');
pg(gsh,'26,46 70,46 40,200 26,200','url(#frl-g-glass)');
pg(gsh,'94,46 104,46 74,200 64,200','url(#frl-g-glass)',null,0,'0.5');
pg(gsh,'26,46 232,46 232,52 26,58','#FFFFFF',null,0,'0.22');
rc(s,26,46,208,154,'url(#frl-g-vig)',2);
return{svg:s,paint:pgr};
}

function paintCat(){
var g=sv('g',{transform:'translate(26,46)'});
rc(g,0,0,208,154,'#FFC79E');ci(g,172,30,22,'#FFE27A');pg(g,'0,154 0,118 42,154','#7CC6C8');
pg(g,'58,66 62,22 92,48','#2E8B8E');pg(g,'150,66 146,22 116,48','#2E8B8E');
pg(g,'66,56 68,34 84,48','#F7A8A0');pg(g,'142,56 140,34 124,48','#F7A8A0');
ci(g,104,92,48,'#2E8B8E');el(g,104,104,30,24,'#FBEBD0');
ci(g,86,84,12,'#FFF9E8');ci(g,122,84,12,'#FFF9E8');ci(g,88,86,5.4,'#23303F');ci(g,120,86,5.4,'#23303F');
pg(g,'98,98 110,98 104,106','#F27C74');
pl(g,'M104 106 q-8 11 -17 3 M104 106 q8 11 17 3','#5A3B40',2.6);
ln(g,64,98,36,92,'#5A3B40',2.2);ln(g,64,106,36,110,'#5A3B40',2.2);ln(g,144,98,172,92,'#5A3B40',2.2);ln(g,144,106,172,110,'#5A3B40',2.2);
pl(g,'M104 46 l-7 14 M104 46 l7 14 M104 46 v20','#1F6E72',3);
return g;
}
function paintCherry(){
var g=sv('g',{transform:'translate(26,46)'}),i,j;
rc(g,0,0,208,154,'#FFF0D2');
for(i=0;i<6;i++)for(j=0;j<4;j++)ci(g,22+i*14,18+j*13,3.2,'#FFC3BC');
for(i=0;i<5;i++)for(j=0;j<3;j++)ci(g,152+i*13,98+j*13,3,'#FFC3BC');
rc(g,0,138,208,16,'#F6C56D');
pl(g,'M76 96 Q92 52 118 28 M140 96 Q130 56 118 28','#4F8A57',6);
pa(g,'M118 30 Q146 12 166 26 Q144 42 118 30 Z','#7DBB7F','#4F8A57',2.5);
ci(g,74,112,32,'#E8414F');ci(g,142,112,32,'#E8414F');ci(g,63,100,9,'#FF9AA2');ci(g,131,100,9,'#FF9AA2');
return g;
}
function paintCactus(){
var g=sv('g',{transform:'translate(26,46)'});
rc(g,0,0,208,154,'#F9D6E6');ci(g,170,30,20,'#F8CE5B');el(g,40,34,20,8,'#FFFFFF','0.8');el(g,52,28,13,7,'#FFFFFF','0.8');
pa(g,'M88 74 h-12 a8 8 0 0 0 -8 8 v10 a8 8 0 0 0 16 0 v-6','#7FBF9E','#4F8A6E',3);
pa(g,'M124 86 h12 a8 8 0 0 1 8 8 v8 a8 8 0 0 1 -16 0 v-4','#7FBF9E','#4F8A6E',3);
rc(g,88,44,36,82,'#7FBF9E',18);ln(g,106,52,106,118,'#5E9E80',2,'0.6');
ci(g,106,42,7,'#F27C9A');ci(g,106,42,2.6,'#FFE27A');
pg(g,'72,124 140,124 128,152 84,152','#E58F6B','#B96A48',3);
rc(g,68,116,76,12,'#EE9F7B',4);pl(g,'M90 136 l10 8 l10 -8 M112 136 l8 8','#B96A48',2,'0.7');
return g;
}
function paintRainbow(){
var g=sv('g',{transform:'translate(26,46)'}),r,i;
var cols=['#E8514F','#F29B4B','#F7D560','#7FC79B','#5B9BD5'];
rc(g,0,0,208,154,'#BFE4F2');
for(i=0;i<5;i++){r=76-i*13;pl(g,'M'+(104-r)+' 132 A '+r+' '+r+' 0 0 1 '+(104+r)+' 132',cols[i],12);}
pg(g,'20,34 36,10 52,34','#F27C9A');ci(g,180,30,12,'#FFE27A');
rc(g,0,132,208,22,'#A7D8C2');
ci(g,34,134,16,'#FFFFFF');ci(g,56,132,20,'#FFFFFF');ci(g,80,135,14,'#FFFFFF');ci(g,150,134,18,'#FFFFFF');ci(g,172,135,14,'#FFFFFF');
return g;
}
function paintMoon(){
var g=sv('g',{transform:'translate(26,46)'}),i;
rc(g,0,0,208,154,'#27356A');ci(g,146,48,26,'#FFE08A');ci(g,158,42,22,'#27356A');
var sx=[28,60,186,94,44,172,20,120],sy=[30,72,96,24,100,58,74,18],sr=[3,2,3.4,2.4,2,2.6,1.8,2.2];
for(i=0;i<8;i++)ci(g,sx[i],sy[i],sr[i],'#FFF2B8');
pg(g,'104,52 107,60 115,63 107,66 104,74 101,66 93,63 101,60','#FFE9A0');
pa(g,'M0 154 V116 Q52 86 98 114 Q154 82 208 118 V154 Z','#2F7A7E');
pa(g,'M0 154 V132 Q66 112 126 136 Q168 126 208 140 V154 Z','#3E9891');
rc(g,54,108,22,18,'#F6E3C4');pg(g,'50,108 65,96 80,108','#D96A5A');rc(g,62,115,6,7,'#FFE08A');
return g;
}
var PAINTS=[paintCat,paintCherry,paintCactus,paintRainbow,paintMoon];
var PAINT_KEYS=['geometric-cat','cherry-pop','pastel-cactus','shape-rainbow','starry-moon'];

function buildSpeaker(){
var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});
pg(s,'3,9 7,9 12,5 12,19 7,15 3,15','currentColor');
var w=sc(s,'g',{class:'frl-wave'});
pl(w,'M15 8.5 Q18.5 12 15 15.5','currentColor',2.2);pl(w,'M18 6 Q23 12 18 18','currentColor',2.2);
var x=sc(s,'g',{class:'frl-wave-off'});
pl(x,'M16 9 L21 15 M21 9 L16 15','currentColor',2.4);
return s;
}
function buildRotArrow(dir){
var s=sv('svg',{viewBox:'-6 -8 44 44','aria-hidden':'true',focusable:'false'});
var g=sc(s,'g',{});
if(dir>0)g.setAttribute('transform','translate(32,0) scale(-1,1)');
pl(g,'M25 16 A9 9 0 1 0 20 8.6','currentColor',3.4);
pg(g,'15.5,4.2 22.6,8.8 16,13.6','currentColor');
return s;
}
function buildBurst(){
var s=sv('svg',{class:'frl-burst',viewBox:'0 0 200 130','aria-hidden':'true',focusable:'false'});
var pts=[],i,a,r;
for(i=0;i<18;i++){a=Math.PI*2*i/18-Math.PI/2;r=(i%2===0)?62:44;pts.push((100+Math.cos(a)*r*1.42).toFixed(1)+','+(65+Math.sin(a)*r*0.9).toFixed(1));}
pg(s,pts.join(' '),'#E9512E','#FFE454',5);
for(i=0;i<5;i++){a=i*Math.PI*2/5+0.45;ci(s,+(100+Math.cos(a)*86).toFixed(1),+(65+Math.sin(a)*50).toFixed(1),3.6,'#FFE454');}
return s;
}

var CSS_TEXT=`.frl-root,.frl-root *,.frl-root *::before,.frl-root *::after{box-sizing:border-box}
.frl-root{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.6vw,16px);color:#4a3524;line-height:1.15;font-family:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:radial-gradient(120% 90% at 50% 0,#fff4e2,#f2d9bc 60%,#e3be9b)}
.frl-card{position:relative;display:flex;flex-direction:column;width:min(100%,560px);height:min(100%,760px);min-height:0;overflow:hidden;border-radius:24px;border:4px solid #b98b52;background:linear-gradient(180deg,#fff8ec,#f6e1c6);box-shadow:0 14px 32px #5a3a1e59,inset 0 0 0 2px #fffdf5,inset 0 0 0 7px #f3ddbd}
.frl-hud{position:relative;z-index:6;display:flex;align-items:center;gap:6px;padding:clamp(8px,1.5vh,12px) clamp(10px,3vw,14px) 0}
.frl-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:#fffdf6;border:2px solid #e5c79a;box-shadow:0 2px 0 #c9a06973;white-space:nowrap}
.frl-chip-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#a5723f}
.frl-chip-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#4a3524;font-variant-numeric:tabular-nums}
.frl-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #c79a5e;background:radial-gradient(circle at 35% 28%,#fffdf6,#ebd2a8);box-shadow:0 3px 0 #b98b52;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#6b4a22}
.frl-mute svg{width:22px;height:22px;display:block}
.frl-mute .frl-wave-off{display:none}.frl-mute.frl-off .frl-wave{display:none}.frl-mute.frl-off .frl-wave-off{display:block}
.frl-mute:focus-visible,.frl-arrowbtn:focus-visible,.frl-ok:focus-visible{outline:3px solid #d8543e;outline-offset:2px}
.frl-bar{position:relative;z-index:6;height:9px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#e7d2b4;box-shadow:inset 0 2px 3px #78542c40;overflow:hidden}
.frl-barfill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#f7c948,#f39a3e 55%,#e2603e);transition:width .08s linear}
.frl-bar.frl-low .frl-barfill{background:linear-gradient(90deg,#e2603e,#c93a2e)}
.frl-hint{position:relative;z-index:6;display:flex;align-items:center;justify-content:center;padding:6px clamp(10px,3vw,14px) 0;min-height:24px;font-size:clamp(10.5px,1.6vh,13px);font-weight:800;color:#8a6038;white-space:nowrap;overflow:hidden}
.frl-hint-mo{display:none}
.frl-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;margin:7px clamp(8px,2.6vw,12px) 0;border-radius:20px;overflow:hidden;background:#f6e7d2;box-shadow:inset 0 0 0 2px #fffdf5d9,inset 0 0 26px #78502833;touch-action:none;cursor:grab}
.frl-root.frl-dragging .frl-stage{cursor:grabbing}
.frl-scene{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.frl-level{position:absolute;inset:0;z-index:2;pointer-events:none}
.frl-level-line{position:absolute;left:5%;right:5%;top:50%;border-top:2px dashed #fffae0c7;filter:drop-shadow(0 1px 1px #50301459)}
.frl-level-tick{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;background:#e8c05a;border:2px solid #8a6420;transform:rotate(45deg);border-radius:2px;box-shadow:0 1px 3px #3c240a66;transition:transform .12s,box-shadow .12s,background .12s}
.frl-level-tick.frl-tick-on{background:#ffe57a;transform:rotate(45deg) scale(1.5);box-shadow:0 0 14px 4px #ffe06ef2}
.frl-framewrap{position:absolute;left:50%;top:50%;z-index:5;width:min(66%,300px);aspect-ratio:260/224;transform:translate(-50%,-50%) rotate(0deg);will-change:transform;pointer-events:none}
.frl-framedrop{width:100%;height:100%;transform-origin:50% 45%}
.frl-framedrop.frl-framein{animation:frl-framein .26s cubic-bezier(.2,.8,.3,1.1) both}
.frl-framedrop.frl-crash{animation:frl-crash .76s cubic-bezier(.3,.6,.4,1) both}
.frl-framedrop.frl-popfx{animation:frl-pop .38s ease-out both}
.frl-framesvg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 6px 6px #46281052)}
.frl-framedrop.frl-popfx .frl-framesvg{filter:drop-shadow(0 0 10px #ffe078f2) drop-shadow(0 6px 6px #4628104d)}
.frl-sparkle,.frl-crashfx{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.frl-sparkle{z-index:8}.frl-crashfx{z-index:9}
.frl-star{position:absolute;display:block;transform:translate(-50%,-50%);animation:frl-star .62s ease-out both}
.frl-star svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 0 5px #ffdc6ef2)}
.frl-halo{position:absolute;left:50%;top:50%;width:min(84%,440px);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,#fff0aa00 38%,#ffde6499 58%,#ffde6400 74%);animation:frl-halo .56s ease-out both;mix-blend-mode:screen}
.frl-badge{position:absolute;left:50%;top:40%;display:flex;align-items:center;gap:6px;padding:2px 14px 4px;border-radius:14px;white-space:nowrap;transform:translate(-50%,-50%) rotate(-4deg);font-weight:900;pointer-events:none;text-shadow:0 0 3px #fffdf4,2px 2px 0 #fffdf4,-2px 2px 0 #fffdf4,2px -2px 0 #fffdf4,-2px -2px 0 #fffdf4,0 4px 0 #5a3a1e38}
.frl-badge-p{top:34%;color:#e0532f;font-size:clamp(30px,5.6vh,46px);letter-spacing:-.02em;animation:frl-bpop .56s ease-out both}
.frl-badge-g{top:36%;color:#2e8b57;font-size:clamp(26px,4.6vh,38px);animation:frl-bpop .46s ease-out both}
.frl-chk{width:clamp(26px,4.4vh,36px);height:clamp(26px,4.4vh,36px);flex:0 0 auto}
.frl-badge-c{top:58%;color:#d8342a;font-size:clamp(34px,6.4vh,52px);letter-spacing:-.02em;transform:translate(-50%,-50%) rotate(-6deg);animation:frl-bpop .7s ease-out both}
.frl-dust{position:absolute;width:clamp(26px,5vh,44px);height:clamp(26px,5vh,44px);border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff8e8,#e7d2ae 68%,#e7d2ae00);opacity:0;animation:frl-dust .76s ease-out both}
.frl-crack{position:absolute;left:50%;top:54%;width:min(46%,190px);transform:translate(-50%,-50%) rotate(-8deg);opacity:.85;animation:frl-crack .76s ease-out both}
.frl-banner{position:absolute;left:50%;top:42%;z-index:12;display:flex;align-items:center;justify-content:center;width:min(86%,380px);aspect-ratio:200/130;transform:translate(-50%,-50%) rotate(-5deg);pointer-events:none;transition:opacity .2s,transform .2s}
.frl-banner[data-show="0"]{opacity:0;visibility:hidden;transform:translate(-50%,-50%) rotate(-5deg) scale(1.05)}
.frl-burst{position:absolute;inset:0;width:100%;height:100%;display:block;filter:drop-shadow(0 6px 0 #5a241459);animation:frl-burst .26s cubic-bezier(.2,.9,.3,1.2) both}
.frl-banner-txt{position:relative;z-index:1;font-size:clamp(52px,12vh,92px);font-weight:900;letter-spacing:-.03em;color:#ffe454;-webkit-text-stroke:7px #d5312b;paint-order:stroke fill;text-shadow:0 8px 0 #8e1c18,0 12px 16px #46140a66;line-height:1;white-space:nowrap}
.frl-ctrl{position:relative;z-index:6;display:flex;align-items:stretch;gap:clamp(6px,2vw,10px);padding:8px clamp(14px,4vw,18px) 12px}
.frl-arrowbtn{flex:0 0 auto;width:clamp(54px,15.5vw,74px);height:clamp(56px,8.6vh,68px);min-width:0;padding:0 2px;border-radius:18px;border:2.5px solid #c49355;background:linear-gradient(180deg,#fffdf6,#f6e3c4);box-shadow:0 4px 0 #b98b52;color:#6b4a22;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none}
.frl-arrowbtn svg{width:clamp(22px,3.6vh,28px);height:clamp(22px,3.6vh,28px);display:block;overflow:visible;flex:0 0 auto}
.frl-arrowbtn small{font-size:clamp(9px,1.35vh,11px);font-weight:800;color:#96693a;white-space:nowrap;line-height:1}
.frl-arrowbtn.frl-pressed,.frl-arrowbtn:active{transform:translateY(3px);box-shadow:0 1px 0 #b98b52,inset 0 2px 6px #78502840}
.frl-ok{flex:1 1 auto;min-width:0;height:clamp(56px,8.6vh,68px);padding:0 8px;border-radius:18px;border:2.5px solid #8e2a1e;background:linear-gradient(180deg,#ff7a4e,#d63e20);box-shadow:0 5px 0 #9e2e1c,0 8px 16px #8228144d,inset 0 2px 0 #ffffff73;color:#fffdf4;font:inherit;font-size:clamp(20px,2.9vh,24px);font-weight:900;letter-spacing:-.02em;white-space:nowrap;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;text-shadow:0 2px 0 #6e180c8c}
.frl-ok:active{transform:translateY(4px);box-shadow:0 1px 0 #9e2e1c,inset 0 2px 0 #ffffff59}
.frl-ok .frl-kbd{background:#fffdf433;border-color:#fffdf48c;color:#fffdf4;flex:0 0 auto}
.frl-ok-txt{white-space:nowrap;line-height:1}
.frl-kbd{display:inline-block;padding:1px 5px 2px;border-radius:6px;background:#fffdf6;border:1.5px solid #d9be95;color:#6b4a22;font-size:.92em;font-weight:900}
.frl-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#462a1480;animation:frl-fade .22s ease-out both}
.frl-res{width:min(100%,360px);max-height:100%;overflow:auto;padding:18px 16px 16px;border-radius:24px;border:3px solid #fffdf4;background:linear-gradient(180deg,#fffbf2,#fbebd0);box-shadow:0 14px 34px #3c220c6b;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.frl-rtitle{font-size:clamp(13px,2vh,15px);font-weight:900;color:#a5723f}
.frl-rscore{font-size:clamp(40px,8vh,56px);font-weight:900;color:#4a3524;line-height:1}
.frl-rscore small{font-size:.36em;margin-left:4px;color:#a5723f}
.frl-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#fff3c4,#f6d67a);border:2px solid #c29a2e;color:#5a4310;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #c29a2e8c}
.frl-rbadge.frl-none{background:linear-gradient(180deg,#efe4d2,#ddcdb4);border-color:#bba482;color:#6a5438;box-shadow:0 2px 0 #a0886480}
.frl-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#4a3524}
.frl-rbest{font-size:clamp(11.5px,1.8vh,13.5px);font-weight:800;color:#7c5a34}
.frl-rnote{font-size:clamp(10px,1.65vh,12.5px);font-weight:700;color:#8a6038}
.frl-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#9c7650}
.frl-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.frl-root[data-reduce="1"] *{animation:none!important;transition:none!important}
@keyframes frl-framein{0%{opacity:0;transform:scale(.86) rotate(-3deg)}100%{opacity:1;transform:none}}
@keyframes frl-pop{0%,100%{transform:scale(1)}35%{transform:scale(1.07)}}
@keyframes frl-crash{0%{transform:none}16%{transform:rotate(5deg) translateY(2px)}34%{transform:rotate(-9deg) translateY(6px)}56%{transform:rotate(13deg) translateY(18%)}100%{transform:rotate(21deg) translateY(30%)}}
@keyframes frl-star{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(-40deg)}30%,65%{opacity:1;transform:translate(-50%,-50%) scale(1.15) rotate(0)}100%{opacity:0;transform:translate(-50%,-62%) scale(.7) rotate(60deg)}}
@keyframes frl-halo{0%,100%{opacity:0;transform:translate(-50%,-50%) scale(1.15)}30%{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@keyframes frl-bpop{0%{opacity:0;transform:translate(-50%,-50%) rotate(-4deg) scale(.4)}26%{opacity:1;transform:translate(-50%,-50%) rotate(-4deg) scale(1.15)}70%{opacity:1;transform:translate(-50%,-50%) rotate(-4deg) scale(1)}100%{opacity:0;transform:translate(-50%,-66%) rotate(-4deg) scale(1.04)}}
@keyframes frl-dust{0%{opacity:0;transform:translateY(14px) scale(.4)}25%{opacity:.95}100%{opacity:0;transform:translateY(-16px) scale(1.5)}}
@keyframes frl-crack{0%{opacity:0}25%,80%{opacity:.85}100%{opacity:0}}
@keyframes frl-burst{0%{opacity:0;transform:scale(.4) rotate(-14deg)}100%{opacity:1;transform:none}}
@keyframes frl-fade{from{opacity:0}to{opacity:1}}
@media (hover:none),(max-width:820px){.frl-hint-pc{display:none}.frl-hint-mo{display:inline}.frl-ok .frl-kbd{display:none}}
@media (max-width:360px){.frl-ctrl{gap:6px;padding-left:12px;padding-right:12px}.frl-arrowbtn{width:54px}.frl-ok{font-size:19px}}
@media (max-width:560px){.frl-root{padding:6px}.frl-card{border-radius:20px;border-width:3px;box-shadow:0 10px 24px #5a3a1e4d,inset 0 0 0 2px #fffdf5,inset 0 0 0 5px #f3ddbd}.frl-hint{font-size:11px}.frl-framewrap{width:min(70%,280px)}}
@media (max-height:640px){.frl-hint{padding-top:4px;min-height:20px}.frl-arrowbtn,.frl-ok{height:52px}}
`;

function noopState(){return{id:GID,keyPrefix:KEYPREFIX,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,boosterRate:0,boosterTier:'none',angleDeg:0,rounds:0,perfect:0,good:0,crash:0,combo:0,maxCombo:0,bestError:null,lastVerdict:null,lastError:0,lastPoints:0,painting:null,muted:false,durationMs:DEFMS,timeLeftMs:0,mode:'short'};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[frame-level] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var rawDur=opts.durationMs;
var dur=(typeof rawDur==='number'&&isFinite(rawDur)&&rawDur>0)?clamp(rawDur,MINMS,MAXMS):DEFMS;
var shortMode=dur<LONG_MIN;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur,shortMode);
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
var finished=false,stopped=false,destroyed=false,phase='banner';
var deg=0,vel=0,nearNow=false;
var holdKeyL=false,holdKeyR=false,holdBtnL=false,holdBtnR=false;
var dragId=null,dragX=0,dragDeg=0;
var paintingIdx=-1,combo=0,maxCombo=0,rounds=0,perfects=0,goods=0,crashes=0;
var baseScore=0,finalScore=0,lastVerdict=null,lastErr=0,lastPts=0,bestErr=999;
var muted=false;
var startedAt=nowT(),lastT=startedAt,lastTick=0,reactTimer=0,rafId=0,endTimer=0;
var timers=new Set(),actx=null,noiseBuf=null,seed=2468,overEl=null;

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function cancelT(id){if(!id)return;clearTimeout(id);timers.delete(id);}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function vibrate(ms){if(root.navigator&&typeof root.navigator.vibrate==='function'){try{root.navigator.vibrate(ms);}catch(e){}}}

/* ── 스타일·DOM ── */
ensureStyle();
var rE=mk('div','frl-root');
rE.setAttribute('data-qk-game',GID);rE.setAttribute('role','group');rE.setAttribute('aria-label',GNAME+' 미니게임');rE.setAttribute('data-phase','banner');
if(reduceMotion)rE.setAttribute('data-reduce','1');
var card=mk('div','frl-card');
var hud=mk('div','frl-hud');
function chip(lab){var c=mk('div','frl-chip');c.appendChild(mk('span','frl-chip-lab',lab));var v=mk('b','frl-chip-val','0');c.appendChild(v);return{el:c,val:v};}
var chScore=chip('점수'),chCombo=chip('콤보');
hud.appendChild(chScore.el);hud.appendChild(chCombo.el);
var bM=mk('button','frl-mute');bM.type='button';bM.setAttribute('data-art','mute-btn');bM.setAttribute('aria-label','소리 끄기');bM.setAttribute('aria-pressed','false');bM.appendChild(buildSpeaker());
hud.appendChild(bM);
var bW=mk('div','frl-bar'),bf=mk('div','frl-barfill');bW.appendChild(bf);
var hint=mk('div','frl-hint');
hint.appendChild(mk('span','frl-hint-pc','← → 미세 조절 · Space/Enter 확정 · 드래그도 돼요'));
hint.appendChild(mk('span','frl-hint-mo','액자를 드래그하거나 아래 버튼으로 딱 맞춰요!'));
var stG=mk('div','frl-stage');stG.setAttribute('data-art','stage');stG.appendChild(buildScene());
var lvl=mk('div','frl-level');lvl.setAttribute('data-art','level-guide');
lvl.appendChild(mk('div','frl-level-line'));
var tE=mk('div','frl-level-tick');lvl.appendChild(tE);stG.appendChild(lvl);
var wE=mk('div','frl-framewrap');wE.setAttribute('data-art','frame-wrap');
var dE=mk('div','frl-framedrop');
var fO=buildFrameSvg();dE.appendChild(fO.svg);wE.appendChild(dE);stG.appendChild(wE);
var paintG=fO.paint;
var sE=mk('div','frl-sparkle');sE.setAttribute('data-art','sparkle-fx');stG.appendChild(sE);
var cE=mk('div','frl-crashfx');cE.setAttribute('data-art','crash-fx');stG.appendChild(cE);
var bE=mk('div','frl-banner');bE.setAttribute('data-art','command-banner');bE.setAttribute('data-show','1');bE.setAttribute('aria-hidden','true');bE.appendChild(buildBurst());bE.appendChild(mk('span','frl-banner-txt','맞춰!'));stG.appendChild(bE);
var lv=mk('div','frl-live');lv.setAttribute('role','status');lv.setAttribute('aria-live','polite');stG.appendChild(lv);
var ctrl=mk('div','frl-ctrl');ctrl.setAttribute('data-art','control-pad');
var bL=mk('button','frl-arrowbtn frl-nudge-l');bL.type='button';bL.setAttribute('data-art','nudge-left');bL.setAttribute('aria-label','왼쪽으로 미세 회전 (←, A)');bL.appendChild(buildRotArrow(-1));bL.appendChild(mk('small','','왼쪽'));
var bO=mk('button','frl-ok');bO.type='button';bO.setAttribute('data-art','confirm-btn');bO.setAttribute('aria-label','확정 (Space, Enter)');bO.appendChild(mk('span','frl-ok-txt','확정'));bO.appendChild(mk('kbd','frl-kbd','Space'));
var bR=mk('button','frl-arrowbtn frl-nudge-r');bR.type='button';bR.setAttribute('data-art','nudge-right');bR.setAttribute('aria-label','오른쪽으로 미세 회전 (→, D)');bR.appendChild(buildRotArrow(1));bR.appendChild(mk('small','','오른쪽'));
ctrl.appendChild(bL);ctrl.appendChild(bO);ctrl.appendChild(bR);
card.appendChild(hud);card.appendChild(bW);card.appendChild(hint);card.appendChild(stG);card.appendChild(ctrl);
rE.appendChild(card);container.appendChild(rE);

function ac(){
if(muted)return null;
try{
if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;actx=new AC();}
if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
return actx;
}catch(e){actx=null;return null;}
}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}noiseBuf=null;}
function tone(freq,durMs,type,vol,delayMs,endFreq){
var c=ac();if(!c)return;
try{
var t0=c.currentTime+(delayMs||0)/1000,d=durMs/1000,o=c.createOscillator(),g=c.createGain();
o.type=type||'sine';o.frequency.setValueAtTime(freq,t0);
if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
o.connect(g);g.connect(c.destination);o.start(t0);o.stop(t0+d+0.03);
}catch(e){}
}
function noise(durMs,vol,freq,q){
var c=ac();if(!c)return;
try{
if(!noiseBuf){var sr=c.sampleRate||44100,len=Math.floor(sr*0.8),buf=c.createBuffer(1,len,sr),d=buf.getChannelData(0),i;for(i=0;i<len;i++){seed=(seed*1664525+1013904223)>>>0;d[i]=seed/2147483648-1;}noiseBuf=buf;}
var t0=c.currentTime,dur=durMs/1000,sn=c.createBufferSource();sn.buffer=noiseBuf;
var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq||800;flt.Q.value=q||0.8;
var g=c.createGain();g.gain.setValueAtTime(vol||0.15,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
sn.connect(flt);flt.connect(g);g.connect(c.destination);sn.start(t0);sn.stop(t0+dur+0.03);
}catch(e){}
}
function sTick(){tone(1080,26,'triangle',0.032);}
function sPop(){tone(520,70,'square',0.045,0,780);}
function sPerfect(){tone(1318,110,'sine',0.11,0);tone(1568,130,'sine',0.11,85);tone(2093,240,'sine',0.1,170);}
function sGood(){tone(784,100,'sine',0.09,0);tone(988,170,'sine',0.09,85);}
function sCrash(){noise(420,0.22,900,0.7);tone(110,260,'triangle',0.2,0,52);noise(240,0.12,300,1.2);}
function sFin(){tone(659,110,'sine',0.1,0);tone(880,130,'sine',0.1,90);tone(1319,250,'sine',0.11,190);}
function say(msg){if(lv)lv.textContent=String(msg||'');}

function randomTilt(){var sign=Math.random()<0.5?-1:1;return sign*+((TILT_MIN+Math.random()*(TILT_MAX-TILT_MIN)).toFixed(1));}
function applyAngle(){
if(deg>ANGLE_LIMIT)deg=ANGLE_LIMIT;if(deg<-ANGLE_LIMIT)deg=-ANGLE_LIMIT;
wE.style.transform='translate(-50%,-50%) rotate('+deg.toFixed(2)+'deg)';
rE.setAttribute('data-deg',deg.toFixed(1));
var near=Math.abs(deg)<=PERFECT_DEG;
if(near!==nearNow){nearNow=near;if(near)tE.classList.add('frl-tick-on');else tE.classList.remove('frl-tick-on');if(near&&phase==='play')vibrate(10);}
}
function setupRound(first){
var n=PAINTS.length,idx=0;
if(n>1){do{idx=randInt(n);}while(idx===paintingIdx);}
paintingIdx=idx;clear(paintG);paintG.appendChild(PAINTS[idx]());
rE.setAttribute('data-painting',PAINT_KEYS[idx]);
deg=randomTilt();vel=0;rE.setAttribute('data-verdict','');
clear(sE);clear(cE);dE.className='frl-framedrop';
if(!first){void dE.offsetWidth;dE.classList.add('frl-framein');}
nearNow=false;applyAngle();
}
function updateAngle(t,dt){
if(dragId!==null){vel=0;return;}
var L=holdKeyL||holdBtnL,R=holdKeyR||holdBtnR,prev=deg;
if(L&&!R){vel-=ACC*dt;if(vel<-MAXV)vel=-MAXV;}
else if(R&&!L){vel+=ACC*dt;if(vel>MAXV)vel=MAXV;}
else{vel*=Math.exp(-DAMP*dt);if(Math.abs(vel)<0.5)vel=0;}
deg+=vel*dt;
if(!L&&!R&&Math.abs(deg)<SNAP_ZONE){deg+=(-deg)*Math.min(1,SNAP_RATE*dt);if(Math.abs(deg)<0.04)deg=0;}
if(deg!==prev){applyAngle();if(t-lastTick>=42&&Math.abs(vel)>1){lastTick=t;sTick();}}
}
function nudge(sign){
if(phase!=='play'||!runningNow())return;
deg=clamp(deg+sign*NUDGE,-ANGLE_LIMIT,ANGLE_LIMIT);vel=clamp(vel+sign*KICK,-MAXV,MAXV);
applyAngle();sTick();
}

function clearFx(){clear(sE);clear(cE);}
function showPerfect(){
clearFx();
sE.appendChild(mk('div','frl-halo'));
var n=11,i,a,rad,sx,sy,sz,st,svg;
for(i=0;i<n;i++){
a=(i/n)*Math.PI*2+Math.random()*0.35;rad=24+Math.random()*13;
sx=50+Math.cos(a)*rad*0.78;sy=50+Math.sin(a)*rad*0.62;
st=mk('span','frl-star');st.style.left=sx.toFixed(1)+'%';st.style.top=sy.toFixed(1)+'%';
sz=14+Math.floor(Math.random()*16);st.style.width=sz+'px';st.style.height=sz+'px';st.style.animationDelay=Math.floor(Math.random()*90)+'ms';
svg=sv('svg',{viewBox:'0 0 24 24'});sc(svg,'path',{d:star4(12,12,11),fill:i%3===0?'#FFFFFF':'#FFD84F'});st.appendChild(svg);sE.appendChild(st);
}
sE.appendChild(mk('div','frl-badge frl-badge-p','딸깍! 딱!'));
dE.classList.remove('frl-framein','frl-crash','frl-goodfx');void dE.offsetWidth;dE.classList.add('frl-popfx');
sPerfect();
}
function showGood(){
clearFx();
var badge=mk('div','frl-badge frl-badge-g'),svg=sv('svg',{viewBox:'0 0 28 28',class:'frl-chk'});
sc(svg,'circle',{cx:14,cy:14,r:12,fill:'#5FBF7A'});
pl(svg,'M8 14.5 l4 4 l8 -9','#FFFFFF',3);
badge.appendChild(svg);badge.appendChild(mk('span','','좋아요!'));sE.appendChild(badge);
dE.classList.remove('frl-framein','frl-crash','frl-popfx');void dE.offsetWidth;dE.classList.add('frl-popfx');
sGood();
}
function showCrashFx(){
clearFx();
var i,d;
for(i=0;i<5;i++){d=mk('div','frl-dust');d.style.left=(24+i*12+Math.random()*4).toFixed(1)+'%';d.style.bottom=(14+(i%2)*7)+'%';d.style.animationDelay=(i*30)+'ms';cE.appendChild(d);}
var svg=sv('svg',{viewBox:'0 0 100 60',class:'frl-crack'});pl(svg,'M4 8 L26 22 L18 30 L44 40 L36 50 L62 54','#5A3E2E',2.5,'0.75');cE.appendChild(svg);
cE.appendChild(mk('div','frl-badge frl-badge-c','와장창!'));
dE.classList.remove('frl-framein','frl-popfx','frl-goodfx');void dE.offsetWidth;dE.classList.add('frl-crash');
sCrash();
}
function judge(auto){
if(phase!=='play'||!runningNow())return;
var ad=Math.abs(deg),verdict,pts;
if(ad<=PERFECT_DEG){verdict='perfect';pts=100+Math.round((PERFECT_DEG-ad)/PERFECT_DEG*20);}
else if(ad<=GOOD_DEG){verdict='good';pts=50+Math.round((GOOD_DEG-ad)/(GOOD_DEG-PERFECT_DEG)*20);}
else{verdict='crash';pts=0;}
var bonus=0;
if(verdict==='perfect'){combo++;if(combo>maxCombo)maxCombo=combo;bonus=Math.min(combo-1,5)*20;}else combo=0;
var gain=pts+bonus;
rounds++;if(verdict==='perfect')perfects++;else if(verdict==='good')goods++;else crashes++;
baseScore+=gain;lastVerdict=verdict;lastErr=ad;lastPts=gain;if(ad<bestErr)bestErr=ad;
phase='react';rE.setAttribute('data-phase','react');rE.setAttribute('data-verdict',verdict);
vel=0;holdKeyL=false;holdKeyR=false;holdBtnL=false;holdBtnR=false;dragId=null;
rE.classList.remove('frl-dragging');bL.classList.remove('frl-pressed');bR.classList.remove('frl-pressed');
chScore.val.textContent=String(baseScore);chCombo.val.textContent=String(combo);
if(verdict==='perfect')showPerfect();else if(verdict==='good')showGood();else showCrashFx();
say(verdict==='perfect'?'딸깍! 딱! 완벽!':(verdict==='good'?'좋아요!':'와장창!'));
var reactMs=auto?AUTO_REACT_MS:(verdict==='crash'?CRASH_MS:REACT_MS);
cancelT(reactTimer);
if(shortMode){reactTimer=later(function(){reactTimer=0;finish();},reactMs);}
else{reactTimer=later(afterReact,reactMs);}
}
function afterReact(){
reactTimer=0;
if(!runningNow())return;
if(nowT()-startedAt>=dur){finish();return;}
setupRound(false);phase='play';rE.setAttribute('data-phase','play');
}
function timeUp(){
if(!runningNow())return;
if(shortMode){if(phase==='play')judge(true);}
else finish();
}
function confirm(){if(phase!=='play'||!runningNow())return;judge(false);}

function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT(),elapsed=t-startedAt,left=dur-elapsed;
if(left<0)left=0;
bf.style.width=(left/dur*100).toFixed(2)+'%';
bW.classList.toggle('frl-low',left<=Math.min(1200,dur*0.25));
if(phase==='banner'&&elapsed>=BANNER_MS){phase='play';rE.setAttribute('data-phase','play');bE.setAttribute('data-show','0');sPop();}
if(left<=0)timeUp();
if(!runningNow())return;
if(phase==='play'){var dt=Math.min(0.05,(t-lastT)/1000);if(dt<0)dt=0;updateAngle(t,dt);}
lastT=t;
rafId=raf(tick);
}

function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),rounds:rounds,perfect:perfects,good:goods,crash:crashes,combo:combo,maxCombo:maxCombo,bestError:rounds?r3(bestErr):null,lastVerdict:lastVerdict,lastError:r3(lastErr),lastPoints:lastPts,mode:shortMode?'short':'long',durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','frl-over');
var rc=mk('div','frl-res');rc.setAttribute('data-art','result-card');rc.setAttribute('role','status');
rc.appendChild(mk('div','frl-rtitle',GNAME+' 결과'));
var scEl=mk('div','frl-rscore',String(finalScore));scEl.appendChild(mk('small','','점'));rc.appendChild(scEl);
rc.appendChild(mk('div','frl-rbadge'+(rate?'':' frl-none'),rate?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
if(shortMode){
var vd=lastVerdict==='perfect'?'완벽!':(lastVerdict==='good'?'좋아요!':(lastVerdict==='crash'?'와장창!':'판정 없음'));
rc.appendChild(mk('div','frl-rsum',rounds?('오차 '+r3(lastErr)+'° · '+vd):'판정 없음'));
}else rc.appendChild(mk('div','frl-rsum','완벽 '+perfects+' · 좋아요 '+goods+' · 와장창 '+crashes+' · 최고 '+maxCombo+'콤보'));
rc.appendChild(mk('div','frl-rbest','최고 정확도 '+(rounds?r3(bestErr)+'°':'—')+' · 도전 '+rounds+'판'));
rc.appendChild(mk('div','frl-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점↑ +6% · '+th.mid+'점↑ +3%'));
rc.appendChild(mk('div','frl-rdet','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
overEl.appendChild(rc);rE.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();reactTimer=0;endTimer=0;
cA();detach();
phase='finished';rE.setAttribute('data-phase','finished');
var rate=boosterFor(baseScore,dur,shortMode);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
chScore.val.textContent=String(finalScore);bf.style.width='0%';
clearFx();dE.className='frl-framedrop';
showResult(rate);sFin();say('게임 종료! '+finalScore+'점');
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[frame-level] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();reactTimer=0;endTimer=0;
detach();cA();
if(!finished){phase='stopped';rE.setAttribute('data-phase','stopped');}
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();reactTimer=0;endTimer=0;
detach();cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rE&&rE.parentNode)rE.parentNode.removeChild(rE);
phase='destroyed';
if(activeCtrl===ctrl)activeCtrl=null;
removeStyleIfUnused();
}
function getState(){
var live=runningNow(),rate=boosterFor(baseScore,dur,shortMode);
return{id:GID,keyPrefix:KEYPREFIX,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
score:finished?finalScore:baseScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),
angleDeg:r3(deg),vel:r3(vel),rounds:rounds,perfect:perfects,good:goods,crash:crashes,combo:combo,maxCombo:maxCombo,
bestError:rounds?r3(bestErr):null,lastVerdict:lastVerdict,lastError:r3(lastErr),lastPoints:lastPts,
painting:paintingIdx>=0?PAINT_KEYS[paintingIdx]:null,muted:muted,mode:shortMode?'short':'long',
durationMs:dur,timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,
bannerShown:bE.getAttribute('data-show')==='1'};
}

function onKeyDown(e){
if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
if(isType(e.target)||isType(document.activeElement))return;
var k=e.key,cd=e.code||'';
var isL=(k==='ArrowLeft'||cd==='ArrowLeft'||k==='a'||k==='A'||cd==='KeyA');
var isR=(k==='ArrowRight'||cd==='ArrowRight'||k==='d'||k==='D'||cd==='KeyD');
var isOk=(k===' '||k==='Spacebar'||cd==='Space'||k==='Enter'||cd==='Enter');
if(isOk){if(e.repeat||!runningNow())return;if(e.preventDefault)e.preventDefault();if(phase==='play')confirm();return;}
if(isL||isR){
if(e.repeat||!runningNow())return;
if(e.preventDefault)e.preventDefault();
if(phase!=='play')return;
if(isL){holdKeyL=true;nudge(-1);}else{holdKeyR=true;nudge(1);}
}
}
function onKeyUp(e){
var k=e.key,cd=e.code||'';
if(k==='ArrowLeft'||cd==='ArrowLeft'||k==='a'||k==='A'||cd==='KeyA')holdKeyL=false;
if(k==='ArrowRight'||cd==='ArrowRight'||k==='d'||k==='D'||cd==='KeyD')holdKeyR=false;
}
function onBlur(){holdKeyL=false;holdKeyR=false;holdBtnL=false;holdBtnR=false;bL.classList.remove('frl-pressed');bR.classList.remove('frl-pressed');}
function onStageDown(e){
if(!runningNow()||phase!=='play')return;
if(e.button!=null&&e.button!==0)return;
if(e.isPrimary===false)return;
dragId=e.pointerId!=null?e.pointerId:1;dragX=e.clientX;dragDeg=deg;vel=0;
rE.classList.add('frl-dragging');
try{if(stG.setPointerCapture&&e.pointerId!=null)stG.setPointerCapture(e.pointerId);}catch(err){}
if(e.preventDefault)e.preventDefault();
}
function onDocMove(e){
if(dragId===null)return;
if(e.pointerId!=null&&e.pointerId!==dragId)return;
deg=clamp(dragDeg+(e.clientX-dragX)*DRAG_SENS,-ANGLE_LIMIT,ANGLE_LIMIT);applyAngle();sTick();
}
function onDocUp(e){
if(dragId!==null&&(e.pointerId==null||e.pointerId===dragId)){dragId=null;vel=0;rE.classList.remove('frl-dragging');}
if(holdBtnL||holdBtnR){holdBtnL=false;holdBtnR=false;bL.classList.remove('frl-pressed');bR.classList.remove('frl-pressed');}
}
function onBtnDown(e,isL){
if(e.button!=null&&e.button!==0)return;
if(e.preventDefault)e.preventDefault();
if(phase!=='play'||!runningNow())return;
if(isL){holdBtnL=true;bL.classList.add('frl-pressed');nudge(-1);try{if(bL.setPointerCapture&&e.pointerId!=null)bL.setPointerCapture(e.pointerId);}catch(err){}}
else{holdBtnR=true;bR.classList.add('frl-pressed');nudge(1);try{if(bR.setPointerCapture&&e.pointerId!=null)bR.setPointerCapture(e.pointerId);}catch(err){}}
}
function onOkClick(e){if(e&&e.preventDefault)e.preventDefault();if(phase==='play'&&runningNow())confirm();}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
muted=!muted;bM.classList.toggle('frl-off',muted);
bM.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');bM.setAttribute('aria-pressed',String(muted));
if(!muted)ac();
if(bM.blur)bM.blur();
}
function detach(){
document.removeEventListener('keydown',onKeyDown,false);
document.removeEventListener('keyup',onKeyUp,false);
document.removeEventListener('pointermove',onDocMove,false);
document.removeEventListener('pointerup',onDocUp,false);
document.removeEventListener('pointercancel',onDocUp,false);
if(root.removeEventListener)root.removeEventListener('blur',onBlur,false);
stG.removeEventListener('pointerdown',onStageDown,false);
bL.removeEventListener('pointerdown',fnL,false);
bR.removeEventListener('pointerdown',fnR,false);
bO.removeEventListener('click',onOkClick,false);
bM.removeEventListener('click',onMute,false);
}
function fnL(e){onBtnDown(e,true);}
function fnR(e){onBtnDown(e,false);}

document.addEventListener('keydown',onKeyDown,false);
document.addEventListener('keyup',onKeyUp,false);
document.addEventListener('pointermove',onDocMove,false);
document.addEventListener('pointerup',onDocUp,false);
document.addEventListener('pointercancel',onDocUp,false);
if(root.addEventListener)root.addEventListener('blur',onBlur,false);
stG.addEventListener('pointerdown',onStageDown,false);
bL.addEventListener('pointerdown',fnL,false);
bR.addEventListener('pointerdown',fnR,false);
bO.addEventListener('click',onOkClick,false);
bM.addEventListener('click',onMute,false);

var ctrl={stop:stop,destroy:destroy,getState:getState};
activeCtrl=ctrl;
setupRound(true);
rE.setAttribute('data-phase','banner');
bf.style.width='100%';
say('맞춰! 기울어진 액자를 수평으로 딱 맞추세요.');
startedAt=nowT();lastT=startedAt;
rafId=raf(tick);
endTimer=later(timeUp,dur);
return ctrl;
}

var activeCtrl=null;
function apiStop(){if(activeCtrl&&activeCtrl.stop)activeCtrl.stop();}
function apiDestroy(){if(activeCtrl&&activeCtrl.destroy)activeCtrl.destroy();activeCtrl=null;}
function apiGetState(){return activeCtrl&&activeCtrl.getState?activeCtrl.getState():noopState();}
var FrameLevelGame={id:GID,keyPrefix:KEYPREFIX,name:GNAME,emoji:GEMO,start:start,stop:apiStop,destroy:apiDestroy,getState:apiGetState};
if(root)root.FrameLevelGame=FrameLevelGame;
if(typeof module!=='undefined'&&module.exports)module.exports=FrameLevelGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
