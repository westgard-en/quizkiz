'use strict';
/*! 폭탄 도화선 불어 끄기! (fuse-blow) · Quizkiz 초단타 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
 * window.FuseBlowGame={id:'fuse-blow',keyPrefix:'fb',name,emoji,start,stop,destroy,getState} · module.exports · start(container,{durationMs,onFinish})→{stop,destroy,getState}
 * durationMs 기본 4500·비유효→4500·clamp[3000,60000] · <8000=1판(9연타 성공/펑→리액션→onFinish 1회) · >=8000=연속 라운드 · stop/destroy 시 onFinish 0회
 * 꾹 누르기·드래그 이탈·멀티터치·key repeat 차단(pointerdown→pointerup 1사이클=1번, 최소 25ms) · Space/Enter keydown→keyup 1사이클=1번
 * 부스터: 짧은 140/115점 · 긴 모드는 10초 800/420 기준 선형(30초 2400/1260·60초 4800/2520) → +6%/+3%
 */
(function(root){
'use strict';
var GID='fuse-blow',GNAME='폭탄 도화선 불어 끄기!',GEMO='💣',KEYPREFIX='fb';
var SATTR='data-qk-style',SVALUE='fuse-blow',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=4500,MINMS=3000,MAXMS=60000,LONG_MIN=8000;
var BANNER_MS=450,MIN_TAP_GAP=25,DRAG_CANCEL=36;
var SHORT_NEED=9;
var CLEAR_REACT_MS=620,LONG_CLEAR_MS=470,BOOM_REACT_MS=650,LONG_BOOM_MS=730;
var LONG_FUSE0=3000,LONG_FUSE_DECAY=0.88,LONG_FUSE_MIN=1200,LONG_NEED0=5,LONG_NEED_MAX=10;
var BOOST_SHORT_HI=140,BOOST_SHORT_MID=115,BOOST_REF_HI=800,BOOST_REF_MID=420;

function clamp(v,lo,hi){return v<lo?lo:(v>hi?hi:v);}
function r1(v){return Math.round(v*10)/10;}
function secLabel(ms){return (Math.round(ms/100)/10)+'초';}
function nowT(){return (root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function sgrp(p,a){var g=sv('g',{});if(a)g.setAttribute('data-art',a);p.appendChild(g);return g;}
function ci(g,cx,cy,r,f,ex){var a={cx:cx,cy:cy,r:r,fill:f};if(ex)for(var k in ex)a[k]=ex[k];return sc(g,'circle',a);}
function el(g,cx,cy,rx,ry,f,ex){var a={cx:cx,cy:cy,rx:rx,ry:ry,fill:f};if(ex)for(var k in ex)a[k]=ex[k];return sc(g,'ellipse',a);}
function rc(g,x,y,w,h,f,ex){var a={x:x,y:y,width:w,height:h,fill:f};if(ex)for(var k in ex)a[k]=ex[k];return sc(g,'rect',a);}
function pa(g,d,f,s,w,o){var a={d:d,fill:f};if(s){a.stroke=s;a['stroke-width']=w;}if(o!=null)a.opacity=o;return sc(g,'path',a);}
function pl(g,d,s,w,o){var a={d:d,fill:'none',stroke:s,'stroke-width':w,'stroke-linecap':'round'};if(o!=null)a.opacity=o;return sc(g,'path',a);}
function ln(g,x1,y1,x2,y2,s,w){return sc(g,'line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:s,'stroke-width':w});}
function clear(n){while(n.firstChild)n.removeChild(n.firstChild);}
function isType(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||node.isContentEditable===true;}
function isButton(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='BUTTON'||tag==='A';}
function boostTh(dur){
  if(dur<LONG_MIN)return{hi:BOOST_SHORT_HI,mid:BOOST_SHORT_MID};
  var k=dur/10000;
  return{hi:Math.max(1,Math.round(BOOST_REF_HI*k)),mid:Math.max(1,Math.round(BOOST_REF_MID*k))};
}
function boosterFor(base,dur){var t=boostTh(dur);return base>=t.hi?0.06:(base>=t.mid?0.03:0);}
function tierFor(rate){return rate===0.06?'high':(rate===0.03?'mid':'none');}
function ensureStyle(){
  if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;
  var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);
}
function removeStyleIfUnused(){
  if(document.querySelector('[data-qk-game="'+GID+'"]'))return;
  var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');
  if(st&&st.parentNode)st.parentNode.removeChild(st);
}

/* SVG 조각 */
var FUSE_PTS=[[200,130],[204,70],[258,20],[338,64]];
var FUSE_SAM=[],FUSE_LEN=0,FUSE_D='';
function initFuse(){
  if(FUSE_SAM.length)return;
  var n=42,i,t,u,x,y,px=0,py=0,len=0,d='';
  for(i=0;i<=n;i++){
    t=i/n;u=1-t;
    x=u*u*u*FUSE_PTS[0][0]+3*u*u*t*FUSE_PTS[1][0]+3*u*t*t*FUSE_PTS[2][0]+t*t*t*FUSE_PTS[3][0];
    y=u*u*u*FUSE_PTS[0][1]+3*u*u*t*FUSE_PTS[1][1]+3*u*t*t*FUSE_PTS[2][1]+t*t*t*FUSE_PTS[3][1];
    if(i>0)len+=Math.sqrt((x-px)*(x-px)+(y-py)*(y-py));
    FUSE_SAM.push({x:x,y:y,l:len});
    d+=(i?' L':'M')+x.toFixed(1)+' '+y.toFixed(1);
    px=x;py=y;
  }
  FUSE_LEN=len;FUSE_D=d;
}
function fusePos(frac){
  frac=clamp(frac,0,1);
  var d=frac*FUSE_LEN,i;
  for(i=1;i<FUSE_SAM.length;i++){
    if(FUSE_SAM[i].l>=d){
      var a=FUSE_SAM[i-1],b=FUSE_SAM[i],seg=b.l-a.l,t=seg>0?(d-a.l)/seg:0;
      return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    }
  }
  var last=FUSE_SAM[FUSE_SAM.length-1];return{x:last.x,y:last.y};
}
function spiralD(cx,cy,r0,r1,turns,n){
  var d='',i,t,a,r;
  for(i=0;i<=n;i++){t=i/n;a=t*turns*Math.PI*2;r=r0+(r1-r0)*t;d+=(i?' L':'M')+(cx+Math.cos(a)*r).toFixed(1)+' '+(cy+Math.sin(a)*r).toFixed(1);}
  return d;
}
function pixelShape(g,x,y,u,rows,c,o){
  for(var r=0;r<rows.length;r++)for(var k=0;k<rows[r].length;k++)if(rows[r].charAt(k)==='#')sc(g,'rect',{x:x+k*u,y:y+r*u,width:u,height:u,fill:c,opacity:o});
}
function pixelHeart(g,x,y,u,c,o){pixelShape(g,x,y,u,['.##.##.','#######','#######','.#####.','..###..','...#...'],c,o);}
function pixelStar(g,x,y,u,c,o){pixelShape(g,x,y,u,['..#..','..#..','#####','..#..','..#..'],c,o);}
function buildBgStars(){
  var s=sv('svg',{class:'fsb-stars',viewBox:'0 0 400 780',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
  s.setAttribute('data-art','pixel-decor');
  var H=[[24,26,4,'#ff4fa3',.5],[332,44,3,'#ffbe2e',.45],[296,706,5,'#35f3ff',.26],[48,652,3,'#ff4fa3',.28]],i;
  for(i=0;i<H.length;i++)pixelHeart(s,H[i][0],H[i][1],H[i][2],H[i][3],H[i][4]);
  var T=[[120,34,3,'#35f3ff',.42],[244,20,2,'#ff4fa3',.5],[362,338,2,'#35f3ff',.32],[28,430,2,'#ffbe2e',.32],[212,690,3,'#ff4fa3',.24],[92,736,2,'#35f3ff',.28]];
  for(i=0;i<T.length;i++)pixelStar(s,T[i][0],T[i][1],T[i][2],T[i][3],T[i][4]);
  return s;
}
function buildSpeaker(){
  var s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});
  pa(s,'M4 9.5 L8 9.5 L13 5 L13 19 L8 14.5 L4 14.5 Z','#35f3ff');
  var w=sc(s,'g',{class:'fsb-wv'});
  pl(w,'M16 9 C17.6 10.6 17.6 13.4 16 15','#35f3ff',2);
  pl(w,'M18.5 6.5 C21.5 9.5 21.5 14.5 18.5 17.5','#35f3ff',2);
  var x=sc(s,'g',{class:'fsb-wv-off'});
  pl(x,'M16 9 L21 15 M21 9 L16 15','#ff4fa3',2.2);
  return s;
}
function buildPadFan(){
  var s=sv('svg',{class:'fsb-pad-fan',viewBox:'0 0 64 64','aria-hidden':'true',focusable:'false'});
  rc(s,29,40,8,22,'#ffbe2e',{rx:4,stroke:'#0d0d26','stroke-width':2.5});
  pa(s,'M32 42 C 13 40 7 22 13 10 C 19 0 45 0 51 10 C 57 22 51 40 32 42 Z','#35f3ff','#e6fbff',2.5);
  pa(s,'M32 28 C 26 21 18 27 24 34 L32 42 L40 34 C 46 27 38 21 32 28 Z','#ff4fa3','#ffd1e6',1.6);
  return s;
}

var CSS_TEXT=`.fsb,.fsb *,.fsb *::before,.fsb *::after{box-sizing:border-box}
.fsb{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:8px;background:#07071a;font-family:"Jua","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif;color:#eaf6ff;line-height:1.12;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}
.fsb-card{position:relative;width:min(100%,560px);height:min(100%,780px);min-height:0;display:flex;flex-direction:column;overflow:hidden;border-radius:20px;border:2px solid rgba(53,243,255,.55);background:#12122b;box-shadow:0 0 26px rgba(53,243,255,.2),0 16px 40px rgba(0,0,0,.6)}
.fsb-bg{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;background:repeating-linear-gradient(0deg,rgba(53,243,255,.11) 0 1px,transparent 1px 40px),repeating-linear-gradient(90deg,rgba(53,243,255,.11) 0 1px,transparent 1px 40px),radial-gradient(105% 70% at 50% 0,#2b1d61 0%,#1a1840 44%,#12122b 100%)}
.fsb-stars{position:absolute;inset:0;width:100%;height:100%;display:block}
.fsb-scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.2) 0 1px,rgba(0,0,0,0) 1px 3px);opacity:.55}
.fsb-hud{position:relative;z-index:5;display:flex;align-items:center;gap:6px;padding:11px 12px 0}
.fsb-chip{display:flex;align-items:baseline;gap:5px;padding:5px 10px 6px;border-radius:999px;background:rgba(14,14,38,.85);border:1.6px solid rgba(53,243,255,.5);white-space:nowrap}
.fsb-chip-lab{font-size:10.5px;font-weight:700;color:#8fb6d8}
.fsb-chip-val{font-size:17px;font-weight:900;color:#35f3ff;font-variant-numeric:tabular-nums;text-shadow:0 0 8px rgba(53,243,255,.55)}
.fsb-c2 .fsb-chip-val{color:#ff4fa3;text-shadow:0 0 8px rgba(255,79,163,.55)}
.fsb-c3 .fsb-chip-val{color:#ffbe2e;text-shadow:0 0 8px rgba(255,190,46,.55)}
.fsb-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:1.6px solid rgba(53,243,255,.55);background:rgba(14,14,38,.88);display:flex;align-items:center;justify-content:center;cursor:pointer}
.fsb-mute svg{width:22px;height:22px;display:block}
.fsb-mute .fsb-wv-off{display:none}
.fsb-mute.fsb-off .fsb-wv{display:none}
.fsb-mute.fsb-off .fsb-wv-off{display:block}
.fsb-bar{position:relative;z-index:5;height:9px;margin:8px 14px 0;border-radius:999px;background:rgba(6,6,22,.85);border:1px solid rgba(53,243,255,.25);overflow:hidden}
.fsb-barfill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#35f3ff,#ff4fa3 68%,#ffbe2e)}
.fsb-bar.fsb-low .fsb-barfill{background:linear-gradient(90deg,#ff4fa3,#ff3838)}
.fsb-stage{position:relative;z-index:3;flex:1 1 auto;min-height:0;margin:7px 10px 0;border-radius:16px;overflow:hidden;border:1.5px solid rgba(53,243,255,.2);touch-action:none;cursor:pointer}
.fsb-stage.fsb-shake{animation:fsb-shake .44s}
.fsb-scene{position:absolute;inset:0;width:100%;height:100%;display:block}
.fsb-gauge{position:absolute;z-index:4;left:3%;top:3%;width:42%;max-width:196px;pointer-events:none;transition:opacity .15s}.fsb:not([data-phase="play"]) .fsb-gauge{opacity:0}
.fsb-gauge-top{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;font-weight:800;color:#a9c8ea;margin-bottom:3px}
.fsb-gauge-cnt{color:#ffbe2e;font-weight:900}
.fsb-gauge-bar{height:11px;border-radius:999px;background:rgba(6,6,22,.85);border:1.5px solid rgba(53,243,255,.4);overflow:hidden}
.fsb-gauge-fill{display:block;height:100%;width:0%;border-radius:999px;background:repeating-linear-gradient(115deg,#35f3ff 0 7px,#a9fbff 7px 14px);transition:width .07s linear}
.fsb-banner{position:absolute;z-index:8;left:50%;top:44%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;transition:opacity .14s,transform .14s}
.fsb-banner[data-show="0"]{opacity:0;transform:translate(-50%,-50%) scale(.72)}
.fsb-banner-main{font-size:clamp(54px,16.5vh,102px);font-weight:900;letter-spacing:-.02em;color:#fff;line-height:1;-webkit-text-stroke:3px #2a0b45;paint-order:stroke;text-shadow:0 0 10px #35f3ff,0 0 22px #35f3ff,5px 6px 0 #ff4fa3,-3px -3px 0 #35f3ff,0 8px 18px rgba(0,0,0,.7);animation:fsb-bannerpop .46s cubic-bezier(.17,.72,.32,1.3) both}
.fsb-banner-sub{font-size:clamp(12px,2.4vh,19px);font-weight:800;color:#ffbe2e;text-shadow:2px 2px 0 #2a1030;white-space:nowrap}
.fsb-flash{position:absolute;z-index:7;inset:0;background:radial-gradient(circle at 50% 62%,#fff6c8 0%,#ffbe2e 24%,#ff4fa3 50%,rgba(255,79,163,0) 76%);opacity:0;pointer-events:none}
.fsb-flash.fsb-on{animation:fsb-flash .43s ease-out both}
.fsb-pad{position:relative;z-index:5;flex:0 0 auto;margin:8px 10px 10px;min-height:clamp(72px,12.5vh,104px);border-radius:16px;border:2px solid rgba(255,79,163,.75);background:linear-gradient(180deg,rgba(255,79,163,.28),rgba(112,24,80,.4));box-shadow:0 0 18px rgba(255,79,163,.26);display:flex;align-items:center;justify-content:center;gap:12px;cursor:pointer;overflow:hidden}
.fsb-pad.fsb-pressed,.fsb-pad:active{transform:translateY(2px) scale(.985);background:linear-gradient(180deg,rgba(255,79,163,.48),rgba(150,30,102,.58))}
.fsb-pad-fan{width:clamp(40px,7.4vh,58px);height:clamp(40px,7.4vh,58px);display:block;flex:0 0 auto}
.fsb-pad-txt{display:flex;flex-direction:column;align-items:flex-start}
.fsb-pad-main{font-size:clamp(21px,4vh,32px);font-weight:900;color:#fff;text-shadow:0 0 10px rgba(255,79,163,.9),2px 2px 0 #5c1440;white-space:nowrap}
.fsb-pad-sub{font-size:12px;font-weight:800;color:#ffd9ec;white-space:nowrap}
.fsb-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.fsb-over{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,6,22,.66);animation:fsb-fade .2s both}
.fsb-res{width:min(100%,392px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:7px;padding:20px 18px;border-radius:18px;border:2px solid rgba(53,243,255,.7);background:linear-gradient(180deg,#1c1a44,#12122b);box-shadow:0 0 26px rgba(53,243,255,.28);text-align:center;animation:fsb-resin .24s both}
.fsb-rtitle{font-size:15px;font-weight:800;color:#9fc4e8}
.fsb-rscore{font-size:clamp(46px,8.6vh,64px);font-weight:900;color:#35f3ff;line-height:1;text-shadow:0 0 14px rgba(53,243,255,.7),3px 3px 0 rgba(255,79,163,.55)}
.fsb-rscore small{font-size:.36em;margin-left:4px;color:#9fc4e8;text-shadow:none}
.fsb-rbadge{padding:5px 16px 6px;border-radius:999px;font-size:16px;font-weight:900;background:linear-gradient(180deg,#ffe58a,#ffbe2e);border:2px solid #ffd76a;color:#3c2a00}
.fsb-rbadge.fsb-none{background:#232348;border-color:#4c4c80;color:#98a6cc}
.fsb-rverdict{font-size:18px;font-weight:900;color:#fff}
.fsb-rsum{font-size:14px;font-weight:800;color:#c6d6f2}
.fsb-rnote{font-size:11.5px;font-weight:700;color:#8fb0d4;line-height:1.35}
.fsb-rdet{font-size:12.5px;font-weight:800;color:#ffbe2e}
.fsb .fsb-soot{display:none}
.fsb[data-face="boom"] .fsb-soot{display:inline}
.fsb[data-face="boom"] .fsb-norm{display:none}
.fsb-spark,.fsb-glow,.fsb-twk,.fsb-wave,.fsb-puff,.fsb-pop,.fsb-pop-big,.fsb-sparkle,.fsb-ember{transform-box:fill-box;transform-origin:50% 50%}
.fsb-spark{transform-origin:50% 88%;animation:fsb-flick .15s ease-in-out infinite alternate}
.fsb-glow{animation:fsb-glow .55s ease-in-out infinite alternate}
.fsb-twk{animation:fsb-twinkle .45s ease-in-out infinite alternate}
.fsb-fanarm{transform-origin:0 0;transform:rotate(-12deg)}
.fsb-wave{animation:fsb-wavein .43s ease-out both}
.fsb-puff{animation:fsb-puffup .7s ease-out both}
.fsb-pop{animation:fsb-popin .6s cubic-bezier(.2,.8,.3,1.2) both}
.fsb-pop-big{animation:fsb-boompop .7s cubic-bezier(.17,.72,.32,1.25) both}
.fsb-sparkle{animation:fsb-burst .64s ease-out both}
.fsb-ember{animation:fsb-ember .52s ease-out both}
@keyframes fsb-flick{from{transform:rotate(-5deg) scale(.96,1.04)}to{transform:rotate(5deg) scale(1.06,.92)}}
@keyframes fsb-glow{from{opacity:.14;transform:scale(.88)}to{opacity:.32;transform:scale(1.14)}}
@keyframes fsb-twinkle{from{opacity:.25;transform:scale(.7)}to{opacity:1;transform:scale(1.15)}}
@keyframes fsb-burst{0%{opacity:0;transform:scale(.2)}35%{opacity:1;transform:scale(1.25) rotate(35deg)}100%{opacity:0;transform:scale(.4) rotate(90deg)}}
@keyframes fsb-bannerpop{0%{opacity:0;transform:scale(.3) rotate(-7deg)}55%{opacity:1;transform:scale(1.16)}100%{opacity:1;transform:scale(1)}}
@keyframes fsb-shake{0%,100%{transform:translate(0,0)}18%{transform:translate(-7px,3px)}36%{transform:translate(7px,-4px)}55%{transform:translate(-5px,-2px)}74%{transform:translate(5px,3px)}88%{transform:translate(-2px,1px)}}
@keyframes fsb-flash{0%{opacity:0}8%{opacity:.92}35%{opacity:.32}100%{opacity:0}}
@keyframes fsb-wavein{0%{opacity:0;transform:translate(0,0) scale(.4)}22%{opacity:1}100%{opacity:0;transform:translate(var(--wx),var(--wy)) scale(1.25)}}
@keyframes fsb-puffup{0%{opacity:0;transform:translate(0,0) scale(.35)}18%{opacity:.9}100%{opacity:0;transform:translate(var(--px),var(--py)) scale(1.6)}}
@keyframes fsb-popin{0%{opacity:0;transform:scale(.35)}26%{opacity:1;transform:scale(1.18)}42%{transform:scale(1)}78%{opacity:1}100%{opacity:0;transform:scale(1.06)}}
@keyframes fsb-boompop{0%{opacity:0;transform:scale(.25)}24%{opacity:1;transform:scale(1.3)}48%{transform:scale(1) rotate(-2deg)}82%{opacity:1}100%{opacity:0;transform:scale(1.1)}}
@keyframes fsb-ember{0%{opacity:1;transform:translate(0,0)}100%{opacity:0;transform:translate(var(--ex),var(--ey)) scale(.35)}}
@keyframes fsb-fade{from{opacity:0}to{opacity:1}}
@keyframes fsb-resin{0%{opacity:0;transform:translateY(14px) scale(.94)}100%{opacity:1;transform:none}}
.fsb[data-reduce="1"] *,.fsb[data-reduce="1"] *::before{animation:none!important}
@media (max-width:560px){.fsb{padding:6px}.fsb-card{max-height:none}.fsb-hud{gap:5px;padding:10px 9px 0}.fsb-chip{padding:5px 8px 6px}.fsb-mute{width:42px;height:42px}.fsb-gauge{left:4%;top:2.4%;width:46%}.fsb-pad-sub{font-size:10.5px}}
@media (prefers-reduced-motion:reduce){.fsb *{animation:none!important}}`;

function noopState(){return{id:GID,keyPrefix:KEYPREFIX,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,boosterTier:'none',boosterRate:0,combo:0,maxCombo:0,clears:0,booms:0,blows:0,needTaps:0,round:0,gauge:0,muted:false,durationMs:DEFMS,mode:'short',lastVerdict:null,pointerActive:false,keyHeld:false};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[fuse-blow] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var rawDur=opts.durationMs;
  var dur=(typeof rawDur==='number'&&isFinite(rawDur)&&rawDur>0)?clamp(rawDur,MINMS,MAXMS):DEFMS;
  var shortMode=dur<LONG_MIN;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var th=boostTh(dur);
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var finished=false,stopped=false,destroyed=false,phase='banner';
  var roundNo=0,needTaps=SHORT_NEED,fuseMs=3000,blowsRound=0,blowsTotal=0;
  var clears=0,booms=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
  var lastVerdict=null,lastPts=0,lastClearMs=0;
  var pushPx=0,waveIdx=0;
  var startedAt=nowT(),lastT=startedAt,roundStartAt=0,rafId=0,reactTimer=0,endTimer=0;
  var activeId=null,downX=0,downY=0,tapCanceled=false,lastBlowAt=-1;
  var keyHeld={Space:false,Enter:false};
  var muted=false,unlocked=false,actx=null,noiseBuf=null,overEl=null;
  var timers=new Set();
  var cordBurnt=null,cordUn=null,sparkG=null,fanArm=null,fxG=null,curSx=338,curSy=64;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
  function cancelT(id){if(!id)return;clearTimeout(id);timers.delete(id);}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
  function vibrate(ms){if(root.navigator&&typeof root.navigator.vibrate==='function'){try{root.navigator.vibrate(ms);}catch(e){}}}

  /* 사운드 (무음·헤드리스 안전) */
  function getAC(){
    if(muted||!unlocked)return null;
    try{
      if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;actx=new AC();}
      if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
      return actx;
    }catch(e){actx=null;return null;}
  }
  function closeAudio(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}noiseBuf=null;}
  function unlockAudio(){unlocked=true;getAC();}
  function getNoise(c){
    if(noiseBuf)return noiseBuf;
    try{
      var sr=c.sampleRate||44100,len=Math.floor(sr*0.5),b=c.createBuffer(1,len,sr),d=b.getChannelData(0),s=97531,i;
      for(i=0;i<len;i++){s=(s*1664525+1013904223)>>>0;d[i]=s/2147483648-1;}
      noiseBuf=b;
    }catch(e){noiseBuf=null;}
    return noiseBuf;
  }
  function tone(type,f0,f1,d,v,dl){
    var c=getAC();if(!c)return;
    try{
      var t=c.currentTime+(dl||0),o=c.createOscillator(),g=c.createGain();
      o.type=type;o.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);
      g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
      o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d+0.03);
    }catch(e){}
  }
  function noiseHit(ft,f0,f1,d,v,q){
    var c=getAC();if(!c)return;
    try{
      var n=getNoise(c);if(!n)return;
      var t=c.currentTime,src=c.createBufferSource();src.buffer=n;src.loop=true;
      var f=c.createBiquadFilter();f.type=ft;if(q)f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);
      var g=c.createGain();var r=Math.min(0.03,d*0.25);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+r);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
      src.connect(f);f.connect(g);g.connect(c.destination);src.start(t);src.stop(t+d+0.03);
    }catch(e){}
  }
  function sWhoosh(alt){noiseHit('bandpass',alt?480:620,alt?1900:2500,0.11,0.17,1.2);}
  function sHiss(){noiseHit('highpass',4200,1600,0.42,0.13,0);tone('sine',1900,520,0.32,0.045,0);}
  function sBoom(){noiseHit('lowpass',1100,110,0.6,0.4,0);tone('sine',170,36,0.55,0.32,0);tone('square',110,50,0.18,0.12,0);}
  function sStart(){tone('square',520,880,0.09,0.07,0);tone('square',880,1180,0.12,0.07,0.09);}
  function sFanfare(big){
    var seq=big?[523.25,659.25,783.99,1046.5,1318.5]:[659.25,880,1046.5],i;
    for(i=0;i<seq.length;i++)tone('square',seq[i],seq[i],(big&&i===seq.length-1)?0.4:(i===seq.length-1?0.24:0.09),0.06,i*0.085);
  }
  function sSad(){tone('square',392,390,0.16,0.07,0);tone('square',294,292,0.26,0.07,0.16);}

  /* 스타일·DOM */
  ensureStyle();
  initFuse();
  var rootEl=mk('div','fsb');
  rootEl.setAttribute('data-qk-game',GID);rootEl.setAttribute('role','group');rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','banner');rootEl.setAttribute('data-face','normal');rootEl.setAttribute('data-verdict','');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');
  var card=mk('div','fsb-card');
  var bg=mk('div','fsb-bg');bg.setAttribute('data-art','bg-arcade');bg.setAttribute('aria-hidden','true');
  bg.appendChild(buildBgStars());
  var scan=mk('div','fsb-scan');scan.setAttribute('aria-hidden','true');bg.appendChild(scan);
  card.appendChild(bg);
  var hud=mk('div','fsb-hud');
  function chip(lab,cls){var c=mk('div','fsb-chip'+(cls?' '+cls:''));c.appendChild(mk('span','fsb-chip-lab',lab));var v=mk('b','fsb-chip-val','0');c.appendChild(v);return{el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보','fsb-c2'),chClear=chip('성공','fsb-c3');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chClear.el);
  var muteBtn=mk('button','fsb-mute');muteBtn.type='button';muteBtn.setAttribute('data-art','mute-btn');muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  muteBtn.appendChild(buildSpeaker());
  hud.appendChild(muteBtn);card.appendChild(hud);
  var barWrap=mk('div','fsb-bar');barWrap.setAttribute('data-art','timer-bar');
  var barFill=mk('i','fsb-barfill');barWrap.appendChild(barFill);card.appendChild(barWrap);
  var stage=mk('div','fsb-stage');stage.setAttribute('data-art','stage');stage.setAttribute('role','group');
  stage.setAttribute('aria-label','폭탄 도화선 불어 끄기 놀이터. 화면을 연타해서 도화선 불꽃을 끄세요.');
  var scene=buildScene();
  stage.appendChild(scene.svg);
  var gauge=mk('div','fsb-gauge');gauge.setAttribute('data-art','gauge-bar');
  var gTop=mk('div','fsb-gauge-top');gTop.appendChild(mk('span','','불꽃 끄기'));
  var gCnt=mk('span','fsb-gauge-cnt','0 / '+SHORT_NEED);gTop.appendChild(gCnt);
  var gBar=mk('div','fsb-gauge-bar');var gFill=mk('i','fsb-gauge-fill');gBar.appendChild(gFill);
  gauge.appendChild(gTop);gauge.appendChild(gBar);stage.appendChild(gauge);
  var bannerEl=mk('div','fsb-banner');bannerEl.setAttribute('data-art','command-banner');bannerEl.setAttribute('data-show','1');bannerEl.setAttribute('aria-hidden','true');
  bannerEl.appendChild(mk('div','fsb-banner-main','연타!'));
  bannerEl.appendChild(mk('div','fsb-banner-sub','도화선 불꽃을 부채질로 꺼라!'));
  stage.appendChild(bannerEl);
  var flashEl=mk('div','fsb-flash');flashEl.setAttribute('data-art','boom-flash');flashEl.setAttribute('aria-hidden','true');stage.appendChild(flashEl);
  card.appendChild(stage);
  var padEl=mk('div','fsb-pad');padEl.setAttribute('data-art','tap-pad');
  padEl.appendChild(buildPadFan());
  var padTxt=mk('div','fsb-pad-txt');padTxt.appendChild(mk('div','fsb-pad-main','후우! 부채질'));padTxt.appendChild(mk('div','fsb-pad-sub','연타! 화면 아무 곳이나 빠르게 톡톡'));
  padEl.appendChild(padTxt);
  card.appendChild(padEl);
  var live=mk('div','fsb-live','');live.setAttribute('role','status');live.setAttribute('aria-live','polite');card.appendChild(live);
  rootEl.appendChild(card);container.appendChild(rootEl);
  function say(msg){live.textContent=msg;}

  function buildScene(){
    var s=sv('svg',{class:'fsb-scene',viewBox:'0 0 400 460',preserveAspectRatio:'xMidYMid meet','aria-hidden':'true',focusable:'false'});
    var defs=sc(s,'defs'),g,i;
    var g1=sc(defs,'radialGradient',{id:'fsbBodyG',cx:'36%',cy:'28%',r:'78%'});
    sc(g1,'stop',{offset:'0%','stop-color':'#6a6ff0'});sc(g1,'stop',{offset:'48%','stop-color':'#34368a'});sc(g1,'stop',{offset:'100%','stop-color':'#17183f'});
    var g2=sc(defs,'linearGradient',{id:'fsbCapG',x1:'0',y1:'0',x2:'0',y2:'1'});
    sc(g2,'stop',{offset:'0%','stop-color':'#ff86c0'});sc(g2,'stop',{offset:'100%','stop-color':'#b0236c'});
    var g4=sc(defs,'linearGradient',{id:'fsbFanG',x1:'0',y1:'0',x2:'1',y2:'0'});
    sc(g4,'stop',{offset:'0%','stop-color':'#35f3ff'});sc(g4,'stop',{offset:'100%','stop-color':'#ff4fa3'});
    el(s,200,414,120,14,'#04041a',{opacity:'0.6'});
    var cordG=sgrp(s,'fuse-cord');
    pa(cordG,FUSE_D,'none','#04041a',13,.5).setAttribute('transform','translate(2 6)');
    cordBurnt=pl(cordG,FUSE_D,'#4a3d68',7);
    cordUn=pl(cordG,FUSE_D,'#f6bd66',7);
    var bodyG=sgrp(s,'bomb-body');
    ci(bodyG,200,284,114,'none',{stroke:'#35f3ff','stroke-width':1.5,opacity:'0.32'});
    ci(bodyG,200,284,108,'url(#fsbBodyG)',{stroke:'#35f3ff','stroke-width':4.5});
    pl(bodyG,'M250.7 379.4 A 108 108 0 0 0 300.1 324.5','#ff4fa3',6,.85);
    rc(bodyG,118,214,18,18,'#a9fbff',{opacity:'0.85'});rc(bodyG,136,196,10,10,'#a9fbff',{opacity:'0.65'});
    rc(bodyG,174,136,52,38,'url(#fsbCapG)',{rx:10,stroke:'#ffe1f0','stroke-width':2.5});
    rc(bodyG,186,128,28,14,'#ffbe2e',{rx:5,stroke:'#8f5f12','stroke-width':2});
    var faceN=sgrp(s,'bomb-face-normal');faceN.setAttribute('class','fsb-norm');
    function eye(g,cx,ix){
      el(g,cx,272,21,25,'#ffffff');
      ci(g,ix,276,10.5,'#1a2a70',{stroke:'#35f3ff','stroke-width':2.5});
      ci(g,ix-3.5,272,3.6,'#ffffff');ci(g,ix+4,280,1.8,'#a9fbff');
    }
    eye(faceN,170,172);eye(faceN,230,228);
    pl(faceN,'M150 240 Q168 231 188 239','#ff4fa3',5);pl(faceN,'M212 239 Q232 231 250 240','#ff4fa3',5);
    pl(faceN,'M182 314 Q200 336 218 314','#08081c',5.5);
    el(faceN,142,302,12,6.5,'#ff4fa3',{opacity:'0.55'});el(faceN,258,302,12,6.5,'#ff4fa3',{opacity:'0.55'});
    var faceS=sgrp(s,'bomb-face-soot');faceS.setAttribute('class','fsb-soot');
    el(faceS,156,236,34,19,'#0b0b1c',{opacity:'0.5',transform:'rotate(-16 156 236)'});
    el(faceS,248,232,30,17,'#0b0b1c',{opacity:'0.5',transform:'rotate(14 248 232)'});
    el(faceS,200,212,46,12,'#0b0b1c',{opacity:'0.45'});
        ci(faceS,146,166,10,'#b9c2df',{opacity:'0.8'});ci(faceS,162,150,12,'#cfd6ee',{opacity:'0.85'});ci(faceS,250,162,9,'#b9c2df',{opacity:'0.78'});
    pl(faceS,'M146 246 l9 -9 l7 9 l8 -9 l9 9','#08081c',4.2);pl(faceS,'M212 246 l9 -9 l7 9 l8 -9 l9 9','#08081c',4.2);
    ci(faceS,170,276,22,'#12102c',{stroke:'#ff4fa3','stroke-width':2.5});pl(faceS,spiralD(170,276,1.5,16,2.1,26),'#f2f6ff',3);
    ci(faceS,230,276,22,'#12102c',{stroke:'#ff4fa3','stroke-width':2.5});pl(faceS,spiralD(230,276,1.5,16,2.1,26),'#f2f6ff',3);
    pl(faceS,'M174 312 q9 -10 18 0 t18 0 t16 0','#08081c',5);
    var tongue=sc(faceS,'g',{transform:'rotate(14 226 322)'});
    el(tongue,226,332,9,14,'#ff6fa8',{stroke:'#c93a76','stroke-width':2});ln(tongue,226,322,226,338,'#d1457f',1.6);
    sparkG=sgrp(s,'fuse-spark');
    ci(sparkG,0,-8,28,'#ffbe2e',{opacity:'0.2',class:'fsb-glow'});
    ci(sparkG,0,-8,18,'#ff4fa3',{opacity:'0.3',class:'fsb-glow'});
    var fl=sc(sparkG,'g',{class:'fsb-spark'});
    pa(fl,'M0 -42 C 12 -22 20 -8 13 4 C 8 14 -8 14 -13 4 C -20 -8 -12 -22 0 -42 Z','#ffbe2e');
    pa(fl,'M0 -32 C 7 -20 12 -10 8 -1 C 5 6 -5 6 -8 -1 C -11 -9 -5 -20 0 -32 Z','#ff4fa3',null,null,.85);
    pa(fl,'M0 -23 C 4 -14 7 -7 4 -1 C 2 3 -2 3 -4 -1 C -6 -6 -3 -14 0 -23 Z','#fff3a6');
    ci(sparkG,17,-38,2.4,'#ff8fc4',{class:'fsb-twk'});ci(sparkG,-14,-30,2,'#ffd76a',{class:'fsb-twk'});
    var fanOuter=sgrp(s,'fan-item');fanOuter.setAttribute('transform','translate(50,420)');
    fanArm=sc(fanOuter,'g',{class:'fsb-fanarm'});
    rc(fanArm,-6,-22,12,48,'#ffbe2e',{rx:6,stroke:'#0d0d26','stroke-width':3});
    pa(fanArm,'M0 -18 C -30 -22 -44 -58 -36 -84 C -28 -106 28 -106 36 -84 C 44 -58 30 -22 0 -18 Z','url(#fsbFanG)','#e6fbff',3);
    pl(fanArm,'M0 -22 L-26 -78 M0 -22 L0 -102 M0 -22 L26 -78','#14143a',2.4,.45);
    pa(fanArm,'M0 -50 C -12 -66 -30 -52 -16 -36 L0 -18 L16 -36 C 30 -52 12 -66 0 -50 Z','#ff4fa3','#ffd1e6',2);
    fxG=sgrp(s,'fx-layer');
    return{svg:s};
  }

  function updateHud(){
    chScore.val.textContent=String(baseScore);chCombo.val.textContent=String(combo);chClear.val.textContent=String(clears);
    rootEl.setAttribute('data-score',String(baseScore));rootEl.setAttribute('data-combo',String(combo));
    rootEl.setAttribute('data-clears',String(clears));rootEl.setAttribute('data-booms',String(booms));
    rootEl.setAttribute('data-blows',String(blowsTotal));rootEl.setAttribute('data-round-blows',String(blowsRound));
  }
  function updateGauge(){
    var p=needTaps>0?blowsRound/needTaps:0;
    gFill.style.width=(clamp(p,0,1)*100).toFixed(1)+'%';
    gCnt.textContent=blowsRound+' / '+needTaps;
  }
  function drawCord(frac){
    frac=clamp(frac,0,1);
    var d=frac*FUSE_LEN,i,k=0,pt=fusePos(frac),burnt,un;
    for(i=1;i<FUSE_SAM.length;i++){if(FUSE_SAM[i].l<=d)k=i;else break;}
    un='M'+FUSE_SAM[0].x.toFixed(1)+' '+FUSE_SAM[0].y.toFixed(1);
    for(i=1;i<=k;i++)un+=' L'+FUSE_SAM[i].x.toFixed(1)+' '+FUSE_SAM[i].y.toFixed(1);
    un+=' L'+pt.x.toFixed(1)+' '+pt.y.toFixed(1);
    burnt='M'+pt.x.toFixed(1)+' '+pt.y.toFixed(1);
    for(i=k+1;i<FUSE_SAM.length;i++)burnt+=' L'+FUSE_SAM[i].x.toFixed(1)+' '+FUSE_SAM[i].y.toFixed(1);
    if(frac>=0.999)burnt='';
    cordBurnt.setAttribute('d',burnt);cordUn.setAttribute('d',un);
    sparkG.setAttribute('transform','translate('+pt.x.toFixed(1)+' '+pt.y.toFixed(1)+')');
    curSx=pt.x;curSy=pt.y;
  }

  /* 연출 */
  function swingFan(){
    if(!fanArm||!fanArm.animate)return;
    try{fanArm.animate([{transform:'rotate(-16deg)'},{transform:'rotate(26deg)',offset:0.42},{transform:'rotate(-12deg)'}],{duration:210,easing:'cubic-bezier(.2,.8,.3,1)'});}catch(e){}
  }
  function spawnWave(){
    waveIdx++;
    var dx=curSx-60,dy=curSy-372,ang=Math.atan2(dy,dx)*180/Math.PI;
    var wrap=sc(fxG,'g',{'data-art':'wind-wave'});wrap.setAttribute('transform','translate(60 372)');
    var mv=sc(wrap,'g',{class:'fsb-wave',style:'--wx:'+dx.toFixed(0)+'px;--wy:'+dy.toFixed(0)+'px'});
    var rot=sc(mv,'g',{transform:'rotate('+ang.toFixed(0)+' 0 0)'});
    pl(rot,'M0 0 C 30 -18 70 -18 104 0','#a9fbff',5);
    pl(rot,'M12 16 C 40 0 78 0 116 16','#35f3ff',4,.75);
    pl(rot,'M-4 -14 C 22 -30 58 -32 88 -20','#ff4fa3',3.5,.85);
    var tx=sc(rot,'text',{x:'66',y:'-34',fill:'#f4fdff',stroke:'#12122b','stroke-width':'5','paint-order':'stroke','font-size':'26','font-weight':'900','text-anchor':'middle'});
    tx.textContent=(waveIdx%2)?'훅!':'후우!';
    later(function(){if(wrap.parentNode)wrap.parentNode.removeChild(wrap);},470);
  }
  function popText(x,y,str,size,fill,stroke,cls){
    var w=sc(fxG,'g',{});w.setAttribute('transform','translate('+x+' '+y+')');
    var inn=sc(w,'g',{class:cls});
    var tx=sc(inn,'text',{x:'0',y:'0',fill:fill,stroke:stroke,'stroke-width':'7','paint-order':'stroke','font-size':String(size),'font-weight':'900','text-anchor':'middle','letter-spacing':'-1'});
    tx.textContent=str;
  }
  function spawnClearFx(){
    var g=sc(fxG,'g',{'data-art':'smoke-fx'});
    g.setAttribute('transform','translate('+curSx.toFixed(0)+' '+curSy.toFixed(0)+')');
    var i;
    for(i=0;i<6;i++){
      ci(g,(Math.random()*16-8).toFixed(1),(Math.random()*10-6).toFixed(1),(6+Math.random()*7).toFixed(1),i%2?'#cfd8ef':'#9aa8cc',{opacity:'0.85',class:'fsb-puff',style:'--px:'+(Math.random()*40-20).toFixed(0)+'px;--py:'+(-46-Math.random()*40).toFixed(0)+'px;animation-delay:'+(i*45)+'ms'});
    }
    popText(200,98,'휴~! 세이프!',56,'#f4fdff','#0c2a3a','fsb-pop');
    for(i=0;i<8;i++){
      var a=i/8*Math.PI*2+0.3,rad=116+Math.random()*16;
      var sw=sc(fxG,'g',{});sw.setAttribute('transform','translate('+(200+Math.cos(a)*rad*0.95).toFixed(0)+' '+(284+Math.sin(a)*rad*0.95).toFixed(0)+')');
      var sp=sc(sw,'g',{class:'fsb-sparkle',style:'animation-delay:'+(i*34)+'ms'});
      pixelStar(sp,-7,-7,2.8,i%2?'#35f3ff':'#ffbe2e',0.95);
    }
  }
  function spawnBoomFx(){
    var g=sc(fxG,'g',{'data-art':'smoke-fx'});
    g.setAttribute('transform','translate(200 168)');
    var i;
    for(i=0;i<7;i++){
      ci(g,(Math.random()*120-60).toFixed(1),(Math.random()*30-10).toFixed(1),(9+Math.random()*10).toFixed(1),i%2?'#6f6b92':'#4b486b',{opacity:'0.85',class:'fsb-puff',style:'--px:'+(Math.random()*70-35).toFixed(0)+'px;--py:'+(-60-Math.random()*50).toFixed(0)+'px;animation-delay:'+(i*40)+'ms'});
    }
    popText(200,104,'펑!',96,'#fff3a6','#7a1638','fsb-pop-big');
    for(i=0;i<10;i++){
      var a=i/10*Math.PI*2+Math.random()*0.4,r1=146+Math.random()*44,px1=200+Math.cos(a)*118,py1=284+Math.sin(a)*118;
      var ew=sc(fxG,'g',{});ew.setAttribute('transform','translate('+px1.toFixed(0)+' '+py1.toFixed(0)+')');
      rc(ew,-4,-4,8,8,i%2?'#ffbe2e':'#ff4fa3',{class:'fsb-ember',style:'--ex:'+(Math.cos(a)*(r1-118)).toFixed(0)+'px;--ey:'+(Math.sin(a)*(r1-118)).toFixed(0)+'px'});
    }
  }
  function shakeStage(){
    stage.classList.remove('fsb-shake');void stage.offsetWidth;
    if(!reduceMotion)stage.classList.add('fsb-shake');
    later(function(){stage.classList.remove('fsb-shake');},460);
  }
  function flashOn(){
    flashEl.classList.remove('fsb-on');void flashEl.offsetWidth;
    flashEl.classList.add('fsb-on');
    later(function(){flashEl.classList.remove('fsb-on');},460);
  }

  /* 게임 진행 */
  function startRound(){
    roundNo++;
    if(shortMode){needTaps=SHORT_NEED;fuseMs=Math.max(800,dur-BANNER_MS);}
    else{fuseMs=Math.max(LONG_FUSE_MIN,Math.round(LONG_FUSE0*Math.pow(LONG_FUSE_DECAY,roundNo-1)));needTaps=Math.min(LONG_NEED_MAX,LONG_NEED0+Math.floor((roundNo-1)/2));}
    blowsRound=0;pushPx=0;roundStartAt=nowT();
    rootEl.setAttribute('data-face','normal');rootEl.setAttribute('data-verdict','');
    rootEl.setAttribute('data-round',String(roundNo));rootEl.setAttribute('data-need',String(needTaps));
    rootEl.setAttribute('data-round-blows','0');
    sparkG.style.display='';
    clear(fxG);drawCord(1);updateGauge();updateHud();
  }
  function startPlay(){
    phase='play';rootEl.setAttribute('data-phase','play');
    bannerEl.setAttribute('data-show','0');
    roundStartAt=nowT();sStart();
    say('연타! 도화선 불꽃이 타기 전에 부채질로 꺼라!');
  }
  function timeUp(){
    if(!runningNow())return;
    if(shortMode){if(phase==='play')boomNow();}
    else finish();
  }
  function boomNow(){
    if(phase!=='play'||!runningNow())return;
    phase='react';rootEl.setAttribute('data-phase','react');rootEl.setAttribute('data-verdict','boom');rootEl.setAttribute('data-face','boom');
    combo=0;booms++;lastVerdict='boom';lastPts=0;
    sparkG.style.display='none';
    flashOn();shakeStage();spawnBoomFx();sBoom();vibrate(130);
    say('펑! 도화선이 다 타버렸어요!');updateHud();
    cancelT(reactTimer);
    if(shortMode)reactTimer=later(function(){reactTimer=0;finish();},BOOM_REACT_MS);
    else reactTimer=later(function(){reactTimer=0;nextRound();},LONG_BOOM_MS);
  }
  function clearRound(){
    if(phase!=='play'||!runningNow())return;
    phase='react';rootEl.setAttribute('data-phase','react');rootEl.setAttribute('data-verdict','clear');rootEl.setAttribute('data-face','clear');
    var leftRatio=clamp(1-(nowT()-roundStartAt)/fuseMs,0,1);
    combo++;if(combo>maxCombo)maxCombo=combo;clears++;
    var pts=shortMode?(100+Math.round(80*leftRatio)):(50+Math.round(50*leftRatio)+Math.min(combo-1,6)*15);
    baseScore+=pts;lastVerdict='clear';lastPts=pts;lastClearMs=Math.round(nowT()-startedAt);
    sparkG.style.display='none';
    spawnClearFx();sHiss();sFanfare(false);vibrate(35);
    say('휴~! 세이프! 불꽃을 껐어요! +'+pts+'점');updateHud();
    cancelT(reactTimer);
    if(shortMode)reactTimer=later(function(){reactTimer=0;finish();},CLEAR_REACT_MS);
    else reactTimer=later(function(){reactTimer=0;nextRound();},LONG_CLEAR_MS);
  }
  function nextRound(){
    if(!runningNow())return;
    if(nowT()-startedAt>=dur){finish();return;}
    startRound();
    phase='play';rootEl.setAttribute('data-phase','play');
    roundStartAt=nowT();
  }
  function doBlow(){
    blowsTotal++;blowsRound++;
    pushPx=Math.min(0.16,pushPx+0.05);
    updateGauge();updateHud();
    swingFan();spawnWave();sWhoosh(blowsTotal%2===0);
    say('후우! '+blowsRound+' / '+needTaps);
    if(blowsRound>=needTaps)clearRound();
  }
  function acceptBlow(){
    if(!runningNow()||phase!=='play')return false;
    var t=nowT();
    if(lastBlowAt>=0&&t-lastBlowAt<MIN_TAP_GAP)return false;
    lastBlowAt=t;doBlow();return true;
  }
  function tick(){
    rafId=0;
    if(!runningNow())return;
    var t=nowT(),elapsed=t-startedAt,left=dur-elapsed;
    if(left<0)left=0;
    barFill.style.width=(left/dur*100).toFixed(2)+'%';
    barWrap.classList.toggle('fsb-low',left<=Math.min(1500,dur*0.25));
    if(phase==='banner'&&elapsed>=BANNER_MS)startPlay();
    if(left<=0)timeUp();
    if(!runningNow())return;
    if(phase==='play'){
      var dt=Math.min(0.05,Math.max(0,(t-lastT)/1000));
      var p=(t-roundStartAt)/fuseMs;
      if(p>=1)boomNow();
      else{
        pushPx*=Math.exp(-9*dt);if(pushPx<0.001)pushPx=0;
        drawCord(clamp(1-p+pushPx,0,1));
      }
    }
    lastT=t;
    if(!runningNow())return;
    rafId=raf(tick);
  }

  /* 결과·종료 */
  function statO(rate){
    return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),clears:clears,booms:booms,combo:combo,maxCombo:maxCombo,blows:blowsTotal,rounds:roundNo,lastVerdict:lastVerdict,lastPts:lastPts,mode:shortMode?'short':'long',durationMs:dur,clearMs:lastClearMs||0};
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','fsb-over');
    var r=mk('div','fsb-res');r.setAttribute('data-art','result-card');r.setAttribute('role','status');
    r.appendChild(mk('div','fsb-rtitle',GNAME+' 결과'));
    var scEl=mk('div','fsb-rscore',String(finalScore));scEl.appendChild(mk('small','','점'));r.appendChild(scEl);
    r.appendChild(mk('div','fsb-rbadge'+(rate?'':' fsb-none'),rate?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    if(shortMode){
      if(lastVerdict==='clear'){
        r.appendChild(mk('div','fsb-rverdict','휴~! 세이프! 불꽃을 껐어요'));
        r.appendChild(mk('div','fsb-rsum','성공 시간 '+r1(lastClearMs/1000)+'초 · 연타 '+blowsTotal+'번'));
      }else{
        r.appendChild(mk('div','fsb-rverdict','펑! 도화선이 다 탔어요'));
        r.appendChild(mk('div','fsb-rsum','불꽃을 못 껐어요 · 연타 '+blowsTotal+'번'));
      }
    }else{
      r.appendChild(mk('div','fsb-rverdict','성공 '+clears+' · 펑 '+booms+' · 최고 '+maxCombo+'콤보'));
      r.appendChild(mk('div','fsb-rsum','도전 '+roundNo+'판 · 연타 '+blowsTotal+'번'));
    }
    r.appendChild(mk('div','fsb-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점↑ +6% · '+th.mid+'점↑ +3%'));
    r.appendChild(mk('div','fsb-rdet','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
    overEl.appendChild(r);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();reactTimer=0;endTimer=0;
    detach();activeId=null;padEl.classList.remove('fsb-pressed');
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterFor(baseScore,dur);
    finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
    chScore.val.textContent=String(finalScore);
    barFill.style.width='0%';
    showResult(rate);
    if(clears>0)sFanfare(true);else sSad();
    say('게임 종료! '+finalScore+'점');
    var ct=setTimeout(function(){if(!destroyed)closeAudio();},1200);
    timers.add(ct);
    var st=statO(rate);
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[fuse-blow] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();reactTimer=0;endTimer=0;
    detach();activeId=null;closeAudio();
    if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();reactTimer=0;endTimer=0;
    detach();activeId=null;closeAudio();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    if(activeCtrl===ctrl)activeCtrl=null;
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow(),rate=boosterFor(baseScore,dur),now=nowT();
    var p=0;if(phase==='play')p=clamp((now-roundStartAt)/fuseMs,0,1);
    return{id:GID,keyPrefix:KEYPREFIX,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),
      clears:clears,booms:booms,combo:combo,maxCombo:maxCombo,blows:blowsTotal,blowsRound:blowsRound,needTaps:needTaps,round:roundNo,
      gauge:needTaps?clamp(blowsRound/needTaps,0,1):0,sparkProgress:p,fuseMs:fuseMs,
      timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(dur-(now-startedAt)))):0,
      muted:muted,durationMs:dur,mode:shortMode?'short':'long',shortMode:shortMode,lastVerdict:lastVerdict,lastPts:lastPts,
      pointerActive:activeId!==null,keyHeld:keyHeld.Space||keyHeld.Enter};
  }

  /* 입력: 꾹 누르기·드래그 이탈·멀티터치·키 반복 차단 */
  function isMuteTarget(t){return !!(t&&t.closest&&t.closest('.fsb-mute'));}
  function onDown(e){
    if(!runningNow())return;
    if(isMuteTarget(e.target))return;
    unlockAudio();
    if(phase!=='play')return;
    if(activeId!==null)return;
    activeId=(e.pointerId!=null)?e.pointerId:1;
    downX=e.clientX||0;downY=e.clientY||0;tapCanceled=false;
    padEl.classList.add('fsb-pressed');
    try{if(rootEl.setPointerCapture&&e.pointerId!=null)rootEl.setPointerCapture(e.pointerId);}catch(err){}
    if(e.preventDefault)e.preventDefault();
  }
  function onMove(e){
    if(activeId===null||e.pointerId!==activeId)return;
    var dx=(e.clientX||0)-downX,dy=(e.clientY||0)-downY;
    if(dx*dx+dy*dy>DRAG_CANCEL*DRAG_CANCEL)tapCanceled=true;
  }
  function onUp(e){
    if(activeId===null||e.pointerId!==activeId)return;
    activeId=null;padEl.classList.remove('fsb-pressed');
    try{if(rootEl.releasePointerCapture&&e.pointerId!=null)rootEl.releasePointerCapture(e.pointerId);}catch(err){}
    if(tapCanceled){tapCanceled=false;return;}
    acceptBlow();
  }
  function onCancel(e){
    if(activeId===null||e.pointerId!==activeId)return;
    activeId=null;tapCanceled=false;padEl.classList.remove('fsb-pressed');
  }
  function onKeyDown(e){
    if(!runningNow())return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(isType(e.target))return;
    var k=e.key,cd=e.code||'';
    var isSpace=(k===' '||k==='Spacebar'||cd==='Space');
    var isEnter=(k==='Enter'||cd==='Enter'||cd==='NumpadEnter');
    if(!isSpace&&!isEnter)return;
    if(e.repeat){if(e.preventDefault)e.preventDefault();return;}
    if(isButton(e.target))return;
    if(e.preventDefault)e.preventDefault();
    if(phase!=='play')return;
    var tag=isSpace?'Space':'Enter';
    if(keyHeld[tag])return;
    keyHeld[tag]=true;
    unlockAudio();
    acceptBlow();
  }
  function onKeyUp(e){
    var cd=e.code||'',k=e.key;
    if(k===' '||k==='Spacebar'||cd==='Space')keyHeld.Space=false;
    if(k==='Enter'||cd==='Enter'||cd==='NumpadEnter')keyHeld.Enter=false;
  }
  function onBlur(){activeId=null;tapCanceled=false;keyHeld.Space=false;keyHeld.Enter=false;padEl.classList.remove('fsb-pressed');}
  function onMute(ev){
    if(ev){if(ev.preventDefault)ev.preventDefault();if(ev.stopPropagation)ev.stopPropagation();}
    if(destroyed)return;
    muted=!muted;
    muteBtn.classList.toggle('fsb-off',muted);
    muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
    muteBtn.setAttribute('aria-pressed',String(muted));
    if(!muted){unlocked=true;getAC();tone('square',660,880,0.08,0.05,0);}
    if(muteBtn.blur)muteBtn.blur();
  }
  function detach(){
    rootEl.removeEventListener('pointerdown',onDown,false);
    rootEl.removeEventListener('pointermove',onMove,false);
    rootEl.removeEventListener('pointerup',onUp,false);
    rootEl.removeEventListener('pointercancel',onCancel,false);
    document.removeEventListener('keydown',onKeyDown,false);
    document.removeEventListener('keyup',onKeyUp,false);
    if(root.removeEventListener)try{root.removeEventListener('blur',onBlur,false);}catch(e){}
    muteBtn.removeEventListener('click',onMute,false);
  }
  rootEl.addEventListener('pointerdown',onDown,false);
  rootEl.addEventListener('pointermove',onMove,false);
  rootEl.addEventListener('pointerup',onUp,false);
  rootEl.addEventListener('pointercancel',onCancel,false);
  document.addEventListener('keydown',onKeyDown,false);
  document.addEventListener('keyup',onKeyUp,false);
  try{if(root.addEventListener)root.addEventListener('blur',onBlur,false);}catch(e){}
  muteBtn.addEventListener('click',onMute,false);

  var ctrl={stop:stop,destroy:destroy,getState:getState};
  activeCtrl=ctrl;
  startRound();
  phase='banner';rootEl.setAttribute('data-phase','banner');
  barFill.style.width='100%';
  startedAt=nowT();lastT=startedAt;
  rafId=raf(tick);
  endTimer=later(timeUp,dur);
  return ctrl;
}

var activeCtrl=null;
function apiStop(){if(activeCtrl&&activeCtrl.stop)activeCtrl.stop();}
function apiDestroy(){if(activeCtrl&&activeCtrl.destroy)activeCtrl.destroy();activeCtrl=null;}
function apiGetState(){return activeCtrl&&activeCtrl.getState?activeCtrl.getState():noopState();}
var FuseBlowGame={id:GID,keyPrefix:KEYPREFIX,name:GNAME,emoji:GEMO,start:start,stop:apiStop,destroy:apiDestroy,getState:apiGetState};
if(root)root.FuseBlowGame=FuseBlowGame;
if(typeof module!=='undefined'&&module.exports)module.exports=FuseBlowGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
