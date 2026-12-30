/*!
 * 🧊 얼음 썰매 멈추기! (ice-curl) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG, 외부 요청 0)
 * window.IceCurlGame = { id:'ice-curl', name:'🧊 얼음 썰매 멈추기!', emoji:'🧊', start } · module.exports
 * start(container,{durationMs,onFinish(score,stats)}) → {stop(),destroy(),getState()} · 비DOM → 경고+no-op · 비유효 durationMs → 10000 · 자연 종료 1회(stop/destroy 0회)
 * stats={score,baseScore,boosterRate,boosterTier,shots,center,middle,outer,misses,combo,maxCombo,durationMs}
 * 조작: 무대 위로 드래그(거리=힘) · 게이지 버튼 홀드 후 떼기 · Space/Enter/ArrowUp 홀드 후 떼기(900ms에 0→100%)
 * 물리: s=p²/μ(상한 1=빙벽) · tf∈[0.58,0.80] · μ∈{0.86 미끌, 1.00 보통, 1.16 거침} · p*=√(tf·μ) · 슬라이드 560ms·p/μ
 * 판정: |s−tf| ≤ 0.075 +3(+콤보) · ≤0.145 +2 · ≤0.215 +1 · 그 외 0(콤보 0) · 결과 420ms 후 다음 라운드
 * 부스터(10초): 12점↑ +6% / 6~11 +3% / 5↓ +0% (30초 36/18 · 60초 72/36) · score=round(base×(1+rate)), 0→0
 * 아트: 북극 로우폴리·크리스탈(data-art) · Web Audio 합성 + 🔊/🔇 · prefers-reduced-motion(data-reduce="1")
 */
(function(root){
'use strict';
var GID='ice-curl',GNAME='🧊 얼음 썰매 멈추기!',GEMO='🧊';
var SATTR='data-qk-style',SVALUE='ice-curl',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,CHARGE_MS=900,T_FULL=560,RESULT_MS=420,MIN_DRAG=14;
var R1=0.075,R2=0.145,R3=0.215,TF_MIN=0.58,TF_MAX=0.80;
var PUCK_R=26,TOP_LIMIT=64,BOTTOM_PAD=52;
var MUS=[{v:0.86,label:'미끌',cls:'slick'},{v:1.0,label:'보통',cls:'norm'},{v:1.16,label:'거침',cls:'rough'}];
var VTXT={center:'정중앙! 딱!',middle:'중간 링!',outer:'바깥 링!',miss:'빗나감!'};
var VPTS={center:'+3점',middle:'+2점',outer:'+1점',miss:'+0점'};
function boostTh(dur){return{hi:Math.max(1,Math.round(12*dur/10000)),mid:Math.max(1,Math.round(6*dur/10000))};}
function boosterFor(base,dur){var t=boostTh(dur);return base>=t.hi?0.06:(base>=t.mid?0.03:0);}
function tierFor(r){return r>=0.06?'high':(r>=0.03?'mid':'none');}
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function pg(p,pts,fill,op){return sc(p,'polygon',{points:pts,fill:fill,opacity:op==null?null:op});}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function randInt(n){return Math.floor(Math.random()*n);}
function clamp01(v){return v<0?0:(v>1?1:v);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
function secLabel(ms){return(Math.round(ms/100)/10)+'초';}

/* 북극 로우폴리 빙하 배경 SVG */
function buildBg(){
  var s=sv('svg',{viewBox:'0 0 400 640',class:'icl-bg',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
  s.setAttribute('data-art','glacier-bg');
  var i,d;
  var dots=[[28,34,1.8],[74,18,1.2],[128,52,1.5],[196,22,1.1],[262,44,1.6],[318,16,1.3],[366,56,1.2],[96,92,1.0],[176,84,1.2],[244,110,1.1],[332,92,1.0],[286,150,0.9],[378,128,1.1]];
  for(i=0;i<dots.length;i++){d=dots[i];var c=sc(s,'circle',{cx:d[0],cy:d[1],r:d[2],fill:(i%3===0?'#FFE9A8':'#DFF9FF'),opacity:(0.35+(i%4)*0.14)});if(i%4===0)c.setAttribute('class','icl-tw');}
  /* 수정 별 */
  var stars=[[60,64,5],[210,48,4],[352,74,5.5],[118,160,4],[300,190,4.5],[24,206,3.5],[384,214,3.5]];
  for(i=0;i<stars.length;i++){
    var t=stars[i],r=t[2],k=+(r*0.32).toFixed(2),x=t[0],y=t[1];
    var sp=pg(s,(x+','+(y-r)+' '+(x+k)+','+(y-k)+' '+(x+r)+','+y+' '+(x+k)+','+(y+k)+' '+x+','+(y+r)+' '+(x-k)+','+(y+k)+' '+(x-r)+','+y+' '+(x-k)+','+(y-k)),'#EFFCFF',(0.5+(i%3)*0.14));
    if(i%2===0)sp.setAttribute('class','icl-tw');
  }
  /* 오로라 */
  var au=sc(s,'g',{class:'icl-aur'});
  pg(au,'0,90 156,12 250,48 92,146','#7CF2D8',0.16);pg(au,'170,0 400,58 400,118 248,52','#9FB2FF',0.14);pg(au,'36,168 226,84 320,140 132,232','#8FE6F6',0.09);
  /* 먼 빙산 */
  pg(s,'0,262 64,184 128,236 206,150 280,230 344,176 400,224 400,340 0,340','#1A6C8C');
  pg(s,'64,184 128,236 84,236','#2F93B6');pg(s,'128,236 206,150 168,236','#17607E');pg(s,'206,150 280,230 236,230','#2F93B6');pg(s,'280,230 344,176 312,230','#17607E');pg(s,'344,176 400,224 362,224','#2F93B6');
  pg(s,'206,150 232,176 206,170','#DFF9FF',0.75);pg(s,'64,184 86,204 64,200','#DFF9FF',0.7);pg(s,'344,176 366,196 344,192','#DFF9FF',0.7);
  /* 앞 빙산 */
  pg(s,'0,336 58,262 122,316 196,226 272,318 338,258 400,316 400,440 0,440','#0E4562');
  pg(s,'58,262 122,316 80,316','#1D6E8E');pg(s,'122,316 196,226 162,316','#0A3A54');pg(s,'196,226 272,318 232,318','#1D6E8E');pg(s,'272,318 338,258 304,318','#0A3A54');pg(s,'338,258 400,316 366,316','#1D6E8E');
  pg(s,'196,226 222,250 196,246','#EFFCFF',0.8);pg(s,'338,258 360,276 338,272','#EFFCFF',0.7);pg(s,'58,262 80,278 58,274','#EFFCFF',0.7);
  /* 유빙 모자이크 */
  pg(s,'0,470 90,438 60,560','#4FBFD8');pg(s,'90,438 196,458 140,560','#2F9CB9');pg(s,'196,458 306,432 250,548','#63CBE3');pg(s,'306,432 400,466 345,560','#3AAFCB');
  pg(s,'60,560 90,438 140,560','#1E7D9C');pg(s,'140,560 196,458 250,548','#2A90AF');pg(s,'250,548 306,432 345,560','#1E7D9C');
  pg(s,'60,560 140,560 100,640','#57C4DE');pg(s,'140,560 250,548 200,640','#2387A6');pg(s,'250,548 345,560 300,640','#4FBFD8');pg(s,'345,560 400,466 400,640','#2F9CB9');
  pg(s,'0,560 60,560 0,640','#3AAFCB');pg(s,'60,560 100,640 0,640','#1F7D9B');pg(s,'100,640 140,560 200,640','#3AAFCB');pg(s,'200,640 250,548 300,640','#63CBE3');
  /* 수정 덩어리 */
  pg(s,'26,392 38,356 56,370 52,404 36,412','#BFEFFA',0.45);pg(s,'38,356 56,370 44,384','#EFFCFF',0.6);pg(s,'56,370 52,404 44,384','#7FDDF0',0.5);  pg(s,'352,300 366,262 386,278 380,314 362,322','#BFEFFA',0.45);pg(s,'366,262 386,278 372,292','#EFFCFF',0.6);  /* 고드름 */
  var ic=[[14,30,22,26],[54,76,65,34],[120,136,128,20],[210,232,221,30],[286,300,292,18],[330,352,341,36],[378,394,386,22]];
  for(i=0;i<ic.length;i++)pg(s,ic[i][0]+',0 '+ic[i][1]+',0 '+ic[i][2]+','+ic[i][3],'#DFF9FF',(i%2?0.45:0.55));
  return s;
}
/* 표적 원 3겹 SVG */
function ringTri(a,r1,r2,half){
  var x1=100+Math.cos(a-half)*r1,y1=100+Math.sin(a-half)*r1,x2=100+Math.cos(a+half)*r1,y2=100+Math.sin(a+half)*r1,x3=100+Math.cos(a)*r2,y3=100+Math.sin(a)*r2;
  return x1.toFixed(1)+','+y1.toFixed(1)+' '+x2.toFixed(1)+','+y2.toFixed(1)+' '+x3.toFixed(1)+','+y3.toFixed(1);
}
function svgTxt(p,x,y,str,size,fill){var t=sc(p,'text',{x:x,y:y,'text-anchor':'middle','font-size':size,'font-weight':'900',fill:fill});t.textContent=str;return t;}
function buildTarget(){
  var s=sv('svg',{viewBox:'0 0 200 200','aria-hidden':'true',focusable:'false'});
  s.setAttribute('data-art','target-ring');
  var r2=+(100*R2/R3).toFixed(2),r1=+(100*R1/R3).toFixed(2),i,a;
  sc(s,'circle',{cx:100,cy:100,r:100,fill:'#55C4DE',opacity:'0.12'});
  sc(s,'circle',{cx:100,cy:100,r:100,fill:'none',stroke:'#7FDDF0','stroke-width':3.2});
  sc(s,'circle',{cx:100,cy:100,r:93,fill:'none',stroke:'#DFF9FF','stroke-width':1.3,'stroke-dasharray':'3 7',opacity:'0.65'});
  for(i=0;i<6;i++){a=(i*60+30)*Math.PI/180;pg(s,ringTri(a,97,74,0.17),'#DFF9FF',0.13);}
  sc(s,'circle',{cx:100,cy:100,r:r2,fill:'#7CF2D8',opacity:'0.15'});
  sc(s,'circle',{cx:100,cy:100,r:r2,fill:'none',stroke:'#8CF5E3','stroke-width':3});
  for(i=0;i<6;i++){a=(i*60)*Math.PI/180;pg(s,ringTri(a,r2-2,r1+7,0.19),'#EFFFFB',0.11);}
  sc(s,'circle',{cx:100,cy:100,r:r1,fill:'#FFD86B',opacity:'0.42'});
  sc(s,'circle',{cx:100,cy:100,r:r1,fill:'none',stroke:'#FFE08A','stroke-width':3.2});
  pg(s,'100,78 116,100 100,122 84,100','#FFF3C4',0.92);sc(s,'polygon',{points:'100,78 116,100 100,122 84,100',fill:'none',stroke:'#FFD86B','stroke-width':2});
  pg(s,'100,78 116,100 100,100','#FFFFFF',0.5);pg(s,'100,78 84,100 100,100','#FFE9A8',0.5);
  svgTxt(s,100,104.5,'+3',11,'#6B4E0A');svgTxt(s,100,157,'+2',11,'#DFFFF8');svgTxt(s,100,191,'+1',11,'#DFF9FF');
  return s;
}
/* 출발선 수정 띠 SVG */
function buildStart(){
  var s=sv('svg',{viewBox:'0 0 400 24',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
  s.setAttribute('data-art','start-line');
  var cols=['#DFF9FF','#8FE6F6','#55C4DE','#B8F2FC'],i;
  for(i=0;i<10;i++)pg(s,(i*40)+',24 '+((i+0.5)*40)+',3 '+((i+1)*40)+',24',cols[i%4],(i%2?0.82:0.94));
  sc(s,'rect',{x:0,y:19,width:400,height:5,fill:'#EFFCFF',opacity:'0.9'});
  return s;
}
/* 얼음 퍽 SVG */
function buildPuck(){
  var s=sv('svg',{viewBox:'0 0 64 64','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:32,cy:57,rx:19,ry:4.2,fill:'#02101A',opacity:'0.45'});
  pg(s,'9,33 22,30 20,52 12,45','#2F86A8');pg(s,'55,33 42,30 44,52 52,45','#256F8E');pg(s,'22,30 32,38 32,56 20,52','#45B2D0');pg(s,'42,30 32,38 32,56 44,52','#3598B8');
  pg(s,'32,7 51,16 56,33 42,30 32,20 22,30 8,33 13,16','#CFF3FA');
  pg(s,'32,7 51,16 42,30 32,20','#EFFCFF');pg(s,'32,7 13,16 22,30 32,20','#A5E6F4');pg(s,'22,30 32,20 42,30 32,38','#7FDDEE');pg(s,'8,33 22,30 32,38 32,40','#B9EEF8');pg(s,'56,33 42,30 32,38 32,40','#D9F7FD');
  sc(s,'ellipse',{cx:25.5,cy:27.5,rx:2.6,ry:3.4,fill:'#0B2C44'});sc(s,'ellipse',{cx:38.5,cy:27.5,rx:2.6,ry:3.4,fill:'#0B2C44'});
  sc(s,'circle',{cx:24.7,cy:26.2,r:0.9,fill:'#FFFFFF'});sc(s,'circle',{cx:37.7,cy:26.2,r:0.9,fill:'#FFFFFF'});
  sc(s,'circle',{cx:20.5,cy:32.5,r:2.8,fill:'#FF9FB8',opacity:'0.55'});sc(s,'circle',{cx:43.5,cy:32.5,r:2.8,fill:'#FF9FB8',opacity:'0.55'});
  sc(s,'path',{d:'M28.5 32.5 Q32 35.8 35.5 32.5',fill:'none',stroke:'#0B2C44','stroke-width':1.7,'stroke-linecap':'round'});
  sc(s,'path',{d:'M46 12 L47.4 15.4 L50.8 16.8 L47.4 18.2 L46 21.6 L44.6 18.2 L41.2 16.8 L44.6 15.4 Z',fill:'#FFFFFF',opacity:'0.9'});
  return s;
}

var CSS_TEXT=`.icl,.icl *,.icl *::before,.icl *::after{box-sizing:border-box}
.icl{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.3vw,12px);padding-bottom:calc(clamp(6px,1.3vw,12px) + env(safe-area-inset-bottom,0px));color:#EAFBFF;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(110% 70% at 50% 0%,#1B6F8E 0%,#0E3D5A 46%,#071D2C 100%)}
.icl-card{position:relative;width:min(100%,460px);height:100%;min-height:0;display:flex;flex-direction:column;gap:clamp(5px,1vh,9px);padding:clamp(7px,1.4vh,12px) clamp(8px,2.4vw,12px) clamp(8px,1.5vh,12px);border-radius:26px;border:2.5px solid #7FDDF0aa;background:linear-gradient(180deg,#123B56 0%,#0C2B41 55%,#071C2C 100%);box-shadow:0 14px 34px #010810aa,inset 0 0 0 1px #F0FCFF22,0 0 30px #55C4DE33;overflow:hidden}
.icl-hud{display:flex;align-items:center;gap:6px;flex:0 0 auto}
.icl-chip{display:flex;align-items:baseline;gap:4px;padding:4px 10px 5px;border-radius:999px;background:#061829cc;border:1.5px solid #55C4DE66;box-shadow:0 2px 0 #04131E,inset 0 0 10px #55C4DE22;white-space:nowrap}
.icl-lab{font-size:clamp(9px,1.4vh,11.5px);font-weight:800;color:#8FDDF0}
.icl-val{display:inline-block;font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#F0FCFF;font-variant-numeric:tabular-nums}
.icl-val.icl-pop{animation:icl-pop 200ms ease-out}
.icl-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #7FDDF0;background:radial-gradient(circle at 35% 28%,#F0FCFF,#9FE6F5 58%,#4FB4D0);box-shadow:0 3px 0 #2A7C99,0 5px 10px #00000066;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.icl-mute:focus-visible,.icl-gauge:focus-visible{outline:3px solid #FFD86B;outline-offset:2px}
.icl-bar{flex:0 0 auto;position:relative;height:9px;border-radius:999px;background:#05141F;box-shadow:inset 0 2px 3px #00000099,0 0 0 1px #55C4DE44;overflow:hidden}
.icl-bar-fill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#55C4DE 0%,#7CF2D8 55%,#FFD86B 100%);box-shadow:0 0 10px #7CF2D899}
.icl-bar.icl-low .icl-bar-fill{background:linear-gradient(90deg,#FF8E8E,#FFC2A8)}
.icl-stage{position:relative;flex:1 1 auto;min-height:0;border-radius:18px;overflow:hidden;background:linear-gradient(180deg,#0A2E48 0%,#11506D 40%,#1D7E9D 75%,#3FB2CE 100%);box-shadow:inset 0 0 0 1.5px #7FDDF055,inset 0 0 34px #03101Aaa;touch-action:none;cursor:grab}
.icl-stage.icl-drag{cursor:grabbing}
.icl-bg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.icl-aur{animation:icl-aur 5.5s ease-in-out infinite alternate}
.icl-tw{animation:icl-tw 2.8s ease-in-out infinite}
.icl-rail{position:absolute;top:0;bottom:0;width:11px;z-index:1;pointer-events:none;background:repeating-linear-gradient(180deg,#DFF9FF88 0 10px,#7FDDF033 10px 22px,#BFEFFA66 22px 28px);opacity:.5;clip-path:polygon(0 0,100% 0,55% 12%,100% 26%,45% 40%,100% 54%,50% 70%,100% 86%,60% 100%,0 100%)}
.icl-rail-l{left:0}
.icl-rail-r{right:0;transform:scaleX(-1)}
.icl-guide{position:absolute;left:50%;top:56px;bottom:48px;width:3px;margin-left:-1.5px;z-index:1;pointer-events:none;background:repeating-linear-gradient(180deg,#F0FCFF55 0 7px,transparent 7px 16px);opacity:.55}
.icl-target{position:absolute;left:50%;top:0;z-index:2;pointer-events:none;transform:translate(-50%,-50%);will-change:top}
.icl-target svg{display:block;width:100%;height:100%;animation:icl-targetpulse 2.6s ease-in-out infinite}
.icl-start{position:absolute;left:0;right:0;bottom:8px;height:18px;z-index:3;pointer-events:none}
.icl-start svg{display:block;width:100%;height:100%;filter:drop-shadow(0 0 6px #8FE6F6aa)}
.icl-ghosts{position:absolute;inset:0;z-index:3;pointer-events:none}
.icl-puck,.icl-ghost{position:absolute;left:50%;top:0;width:52px;height:52px;margin-left:-26px;pointer-events:none;will-change:transform}
.icl-ghost{opacity:.28;filter:saturate(.6) drop-shadow(0 2px 3px #02101a88)}
.icl-ghost.icl-g-center{opacity:.4}
.icl-puck{z-index:4;filter:drop-shadow(0 4px 5px #02101acc)}
.icl-puck svg,.icl-ghost svg{display:block;width:100%;height:100%}
.icl-puck svg{overflow:visible}
.icl-puck.icl-bump svg{animation:icl-bump 260ms ease-out}
.icl-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}
.icl-fp{position:absolute;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;pointer-events:none;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);background:#DFF9FF;filter:drop-shadow(0 0 4px #8FE6F6);animation:icl-float 420ms ease-out forwards}
.icl-fp-sm{width:7px;height:7px;margin:-3.5px 0 0 -3.5px}
.icl-fp-gold{background:#FFE9A8;filter:drop-shadow(0 0 5px #FFD86B)}
.icl-fp-mint{background:#B8FBEF;filter:drop-shadow(0 0 5px #7CF2D8)}
.icl-fp-ice{background:#EFFCFF;filter:drop-shadow(0 0 4px #7FDDF0)}
.icl-fp-dull{background:#7E9FB0;filter:none}
.icl-flash{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,#FFF6D0 0%,#FFD86B 30%,#FFD86B4d 55%,#FFD86B00 72%);animation:icl-flash 380ms ease-out forwards}
.icl-flash-mid{background:radial-gradient(circle,#E4FFF8 0%,#7CF2D8 30%,#7CF2D84d 55%,#7CF2D800 72%)}
.icl-flash-out{background:radial-gradient(circle,#F0FCFF 0%,#7FDDF0 30%,#7FDDF04d 55%,#7FDDF000 72%)}
.icl-verdict{position:absolute;left:50%;top:8px;z-index:6;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:5px 12px 6px;border-radius:999px;white-space:nowrap;pointer-events:none;opacity:0;font-weight:900;border:2px solid #7FDDF0;background:#0A2238dd}
.icl-vmain{font-size:clamp(14px,2.3vh,18px)}
.icl-vpts{font-size:clamp(12px,1.9vh,15px);padding:1px 7px;border-radius:999px;background:#FFFFFF22}
.icl-verdict.icl-v-center{border-color:#FFE08A;background:linear-gradient(180deg,#6B4E0A,#3D2C05);color:#FFE9A8;box-shadow:0 3px 14px #FFD86B77}
.icl-verdict.icl-v-middle{border-color:#8CF5E3;background:linear-gradient(180deg,#0E4E4A,#083230);color:#C9FDF3}
.icl-verdict.icl-v-outer{border-color:#7FDDF0;background:linear-gradient(180deg,#0E4460,#082A3E);color:#DFF9FF}
.icl-verdict.icl-v-miss{border-color:#FF9AA8;background:linear-gradient(180deg,#4A1E2A,#2C1018);color:#FFD7DC}
.icl-verdict.icl-v-on{animation:icl-vpop 800ms ease-out both}
.icl-friction{position:absolute;left:8px;top:8px;z-index:6;display:flex;align-items:center;gap:4px;padding:4px 9px 5px;border-radius:999px;background:#061829cc;border:1.5px solid #7FDDF066;color:#DFF9FF;font-size:clamp(10px,1.6vh,12.5px);font-weight:900;pointer-events:none;white-space:nowrap}
.icl-fr-ico{font-size:1.05em;color:#8FE6F6}
.icl-fr-mult{font-variant-numeric:tabular-nums;padding:0 5px 1px;border-radius:999px;background:#55C4DE33;color:#BFF4FF}
.icl-friction.icl-fr-slick{border-color:#7CF2D8aa}
.icl-friction.icl-fr-slick .icl-fr-mult{background:#7CF2D844;color:#C9FDF3}
.icl-friction.icl-fr-rough{border-color:#FFD86Baa}
.icl-friction.icl-fr-rough .icl-fr-mult{background:#FFD86B33;color:#FFE9A8}
.icl-friction.icl-fr-pop{animation:icl-frpop 300ms ease-out}
.icl-gauge{position:relative;flex:0 0 auto;display:flex;flex-direction:column;gap:6px;width:100%;margin:0;padding:7px 10px 10px;border-radius:18px;border:2.5px solid #7FDDF0;background:linear-gradient(180deg,#0F3B56 0%,#0A2940 60%,#071D2E 100%);box-shadow:0 5px 0 #05203A,0 8px 16px #00000066,inset 0 1px 0 #F0FCFF33;color:#EAFBFF;font:inherit;text-align:left;cursor:pointer;touch-action:none}
.icl-gauge.icl-charging{transform:translateY(2px);box-shadow:0 3px 0 #05203A,0 5px 12px #00000066,inset 0 0 18px #55C4DE44}
.icl-gauge.icl-max{border-color:#FFD86B;box-shadow:0 0 18px #FFD86B66,0 3px 0 #05203A,inset 0 0 18px #FFD86B33}
.icl-gauge-top{display:flex;align-items:center;gap:6px;pointer-events:none}
.icl-gauge-lab{font-size:clamp(10px,1.6vh,12.5px);font-weight:800;color:#8FDDF0;white-space:nowrap}
.icl-gauge-lab b{color:#F0FCFF;font-weight:900;margin-left:3px}
.icl-legend{margin-left:auto;display:flex;gap:3px}
.icl-leg{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:20px;height:18px;border-radius:6px;font-size:clamp(9px,1.4vh,11px);font-weight:900}
.icl-leg3{background:#FFD86B;color:#3D2C05}
.icl-leg2{background:#7CF2D8;color:#083230}
.icl-leg1{background:#55C4DE;color:#062436}
.icl-keys{display:flex;gap:4px}
.icl-key{font-family:inherit;font-style:normal;font-size:clamp(9px,1.3vh,10.5px);font-weight:800;padding:2px 6px 3px;border-radius:7px;background:#55C4DE22;border:1px solid #55C4DE77;color:#BFF4FF;white-space:nowrap}
.icl-track{position:relative;display:block;height:clamp(30px,4.8vh,38px);border-radius:11px;background:#05141F;box-shadow:inset 0 2px 5px #000000aa,0 0 0 1px #55C4DE44;overflow:hidden;pointer-events:none}
.icl-fill{position:absolute;left:0;top:0;bottom:0;width:var(--icl-pw,0%);display:block;background:linear-gradient(90deg,#2F90B3,#7FDDF0);opacity:.55}
.icl-zone{position:absolute;top:0;bottom:0;display:block;border-left:2px solid;border-right:2px solid}
.icl-z1{background:#55C4DE47;border-color:#7FDDF0}
.icl-z2{background:#7CF2D857;border-color:#9BF7E0}
.icl-z3{background:linear-gradient(180deg,#FFE08AD9,#FFC85AB8);border-color:#FFF3C4;box-shadow:0 0 12px #FFD86B99}
.icl-marker{position:absolute;top:-3px;bottom:-3px;left:var(--icl-pw,0%);width:5px;margin-left:-2.5px;display:block;background:#FFFFFF;border-radius:3px;box-shadow:0 0 9px #DFF9FF,0 0 3px #FFFFFF}
.icl-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#04121Fcc;animation:icl-fade .22s ease-out both}
.icl-res{width:min(100%,360px);max-height:100%;overflow:auto;padding:18px 16px 16px;border-radius:22px;border:2.5px solid #7FDDF0;background:linear-gradient(180deg,#15405C 0%,#0F3049 55%,#0A2236 100%);box-shadow:0 14px 30px #000000aa,inset 0 0 0 1.5px #F0FCFF1a,0 0 30px #55C4DE33;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px;animation:icl-rise 220ms ease-out both}
.icl-rtitle{font-size:clamp(13px,2.2vh,16px);font-weight:900;color:#8FDDF0}
.icl-rscore{font-size:clamp(40px,8vh,54px);font-weight:900;color:#F0FCFF;line-height:1.05;font-variant-numeric:tabular-nums;text-shadow:0 0 18px #7CF2D866}
.icl-rscore small{font-size:.36em;margin-left:4px;color:#8FDDF0}
.icl-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#F0FCFF}
.icl-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#FFF3C4,#FFD86B);border:2px solid #C29A2E;color:#4E3A08;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #C29A2E88}
.icl-rbadge.icl-none{background:linear-gradient(180deg,#21455C,#173447);border-color:#5B8298;color:#B7D2DE;box-shadow:0 2px 0 #0E2430aa}
.icl-rnote{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#8FDDF0}
.icl-rbase{font-size:clamp(11px,1.7vh,13px);font-weight:700;color:#C6E9F3}
.icl-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#A9C6D2}
@media (max-width:560px){.icl-card{border-radius:22px}.icl-track{height:clamp(34px,6vh,44px)}.icl-gauge{padding:8px 10px 12px}}
@media (hover:none){.icl-keys{display:none}}
.icl[data-reduce="1"] .icl-aur,.icl[data-reduce="1"] .icl-tw,.icl[data-reduce="1"] .icl-target svg{animation:none}
.icl[data-reduce="1"] .icl-fp,.icl[data-reduce="1"] .icl-flash{display:none}
.icl[data-reduce="1"] .icl-verdict.icl-v-on{animation:icl-vfade 800ms linear both}
.icl[data-reduce="1"] .icl-puck.icl-bump svg{animation:none}
.icl[data-reduce="1"] .icl-over,.icl[data-reduce="1"] .icl-res{animation:none}
.icl[data-reduce="1"] .icl-val.icl-pop,.icl[data-reduce="1"] .icl-friction.icl-fr-pop{animation:none}
.icl[data-reduce="1"] .icl-gauge.icl-charging{transform:none}
@keyframes icl-aur{0%{opacity:.55}100%{opacity:1}}
@keyframes icl-tw{0%,100%{opacity:.25}50%{opacity:.95}}
@keyframes icl-targetpulse{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
@keyframes icl-pop{0%{transform:scale(.8)}60%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes icl-vpop{0%{opacity:0;transform:translateX(-50%) scale(.78)}12%{opacity:1;transform:translateX(-50%) scale(1.06)}70%{opacity:1;transform:translateX(-50%) scale(1)}100%{opacity:0;transform:translateX(-50%) translateY(-4px) scale(.98)}}
@keyframes icl-vfade{0%{opacity:0}15%{opacity:1}70%{opacity:1}100%{opacity:0}}
@keyframes icl-frpop{0%{transform:scale(.9)}55%{transform:scale(1.08)}100%{transform:scale(1)}}
@keyframes icl-float{0%{transform:translate(0,0) scale(1) rotate(0);opacity:1}100%{transform:translate(var(--icl-dx,0px),var(--icl-dy,0px)) scale(.25) rotate(90deg);opacity:0}}
@keyframes icl-flash{0%{transform:scale(.3);opacity:.95}100%{transform:scale(1.45);opacity:0}}
@keyframes icl-bump{0%{transform:translateY(0)}35%{transform:translateY(4px) scale(1.08,.9)}100%{transform:translateY(0)}}
@keyframes icl-fade{from{opacity:0}to{opacity:1}}
@keyframes icl-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}`;

function noopState(){return{id:GID,phase:'noop',running:false,round:0,score:0,baseScore:0,combo:0,maxCombo:0,shots:0,center:0,middle:0,outer:0,misses:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false,finished:false,stopped:true,destroyed:false,power:0,targetF:0,mu:1,pStar:0,lastVerdict:null,lastPoints:0};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[ice-curl] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var th=boostTh(dur);
  var finished=false,stopped=false,destroyed=false,phase='ready';
  var round=0,shots=0,center=0,middle=0,outer=0,misses=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
  var lastVerdict=null,lastPoints=0,lastStop=null;
  var cur={muIdx:1,mu:1,muLabel:'보통',muCls:'norm',targetF:0.68,pStar:0.82,zones:{c:[0.75,0.86],m:[0.71,0.90],o:[0.66,0.94]}};
  var power=0,chargeSrc=null,chargeStart=0,dragId=null,dragStartY=0,keyHeld=null;
  var shot=null,slideStart=0,lastTrailAt=0;
  var geom={w:340,h:480,startY:428,travel:364,r3:78,dragSpan:146};
  var ghosts=[];
  var muted=false,userActed=false;
  var timers=new Set(),rafId=0,actx=null,noiseSeed=48271,overEl=null,closeTimer=0;
  var startedAt=nowT(),endAt=startedAt+dur;
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

  ensureStyle();
  var rootEl=mk('div','icl');
  rootEl.setAttribute('data-qk-game',GID);rootEl.setAttribute('role','group');rootEl.setAttribute('aria-label',GNAME+' 미니게임');rootEl.setAttribute('data-phase','ready');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');
  var card=mk('div','icl-card');
  var hud=mk('div','icl-hud');
  var chScore=mk('div','icl-chip');chScore.appendChild(mk('span','icl-lab','점수'));
  var scoreV=mk('b','icl-val','0');chScore.appendChild(scoreV);
  var chCombo=mk('div','icl-chip');chCombo.appendChild(mk('span','icl-lab','콤보'));
  var comboV=mk('b','icl-val','0');chCombo.appendChild(comboV);
  var muteBtn=mk('button','icl-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(chScore);hud.appendChild(chCombo);hud.appendChild(muteBtn);
  var barEl=mk('div','icl-bar');var barFill=mk('i','icl-bar-fill');barEl.appendChild(barFill);

  var stage=mk('div','icl-stage');stage.setAttribute('data-art','ice-lane');stage.appendChild(buildBg());
  var railL=mk('div','icl-rail icl-rail-l');railL.setAttribute('data-art','ice-rail');railL.setAttribute('aria-hidden','true');
  var railR=mk('div','icl-rail icl-rail-r');railR.setAttribute('data-art','ice-rail');railR.setAttribute('aria-hidden','true');
  stage.appendChild(railL);stage.appendChild(railR);
  var guide=mk('div','icl-guide');guide.setAttribute('data-art','trajectory-guide');guide.setAttribute('aria-hidden','true');stage.appendChild(guide);
  var ghostsEl=mk('div','icl-ghosts');ghostsEl.setAttribute('aria-hidden','true');stage.appendChild(ghostsEl);
  var targetEl=mk('div','icl-target');targetEl.appendChild(buildTarget());stage.appendChild(targetEl);
  var startEl=mk('div','icl-start');startEl.appendChild(buildStart());stage.appendChild(startEl);
  var puckEl=mk('div','icl-puck');puckEl.setAttribute('data-art','puck');puckEl.appendChild(buildPuck());stage.appendChild(puckEl);
  var fxEl=mk('div','icl-fx');fxEl.setAttribute('aria-hidden','true');stage.appendChild(fxEl);
  var frEl=mk('div','icl-friction');frEl.setAttribute('data-art','friction-badge');
  frEl.appendChild(mk('span','icl-fr-ico','❄'));var frTxt=mk('span','icl-fr-txt','보통');frEl.appendChild(frTxt);
  var frMult=mk('span','icl-fr-mult','×1.00');frEl.appendChild(frMult);stage.appendChild(frEl);
  var verdictEl=mk('div','icl-verdict');verdictEl.setAttribute('data-art','verdict-badge');verdictEl.setAttribute('role','status');verdictEl.setAttribute('aria-live','polite');
  var vMain=mk('span','icl-vmain',''),vPts=mk('span','icl-vpts','');verdictEl.appendChild(vMain);verdictEl.appendChild(vPts);stage.appendChild(verdictEl);

  var gaugeBtn=mk('button','icl-gauge');gaugeBtn.type='button';gaugeBtn.setAttribute('data-art','power-gauge');
  gaugeBtn.setAttribute('aria-label','힘 게이지 — 누르고 있다 떼면 얼음 퍽이 미끄러집니다');
  var gTop=mk('span','icl-gauge-top'),gLab=mk('span','icl-gauge-lab');
  gLab.appendChild(document.createTextNode('힘 게이지'));gLab.appendChild(mk('b','','누르고 떼기'));
  var gLeg=mk('span','icl-legend');gLeg.appendChild(mk('i','icl-leg icl-leg3','3'));gLeg.appendChild(mk('i','icl-leg icl-leg2','2'));gLeg.appendChild(mk('i','icl-leg icl-leg1','1'));
  var gKeys=mk('span','icl-keys');gKeys.appendChild(mk('kbd','icl-key','Space'));gKeys.appendChild(mk('kbd','icl-key','↑'));
  gTop.appendChild(gLab);gTop.appendChild(gLeg);gTop.appendChild(gKeys);
  var track=mk('span','icl-track');
  var fillEl=mk('i','icl-fill'),z1El=mk('i','icl-zone icl-z1'),z2El=mk('i','icl-zone icl-z2'),z3El=mk('i','icl-zone icl-z3'),markerEl=mk('i','icl-marker');
  track.appendChild(fillEl);track.appendChild(z1El);track.appendChild(z2El);track.appendChild(z3El);track.appendChild(markerEl);
  gaugeBtn.appendChild(gTop);gaugeBtn.appendChild(track);
  card.appendChild(hud);card.appendChild(barEl);card.appendChild(stage);card.appendChild(gaugeBtn);
  rootEl.appendChild(card);container.appendChild(rootEl);

  /* 공통 */
  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
  function setPhase(p){phase=p;rootEl.setAttribute('data-phase',p);}

  /* 레이아웃 */
  function measureGeom(){
    var r=null;try{r=stage.getBoundingClientRect();}catch(e){}
    if(r&&r.height>0&&r.width>0){geom.w=r.width;geom.h=r.height;}
    geom.startY=geom.h-BOTTOM_PAD;geom.travel=Math.max(120,geom.startY-TOP_LIMIT);geom.r3=geom.travel*R3;
    geom.dragSpan=Math.max(130,Math.min(200,geom.travel*0.40));
  }
  function normToY(n){return geom.startY-n*geom.travel;}
  function puckTransform(el,norm){el.style.transform='translate3d(0,'+(normToY(norm)-PUCK_R).toFixed(1)+'px,0)';}
  function applyLayout(){
    targetEl.style.top=normToY(cur.targetF).toFixed(1)+'px';
    var d=(2*geom.r3).toFixed(1)+'px';targetEl.style.width=d;targetEl.style.height=d;
    var i;for(i=0;i<ghosts.length;i++)puckTransform(ghosts[i].el,ghosts[i].norm);
    if(phase==='sliding')return;
    if((phase==='result'||phase==='finished')&&lastStop)puckTransform(puckEl,lastStop.stopNorm);
    else if(phase==='ready'||phase==='charging')puckTransform(puckEl,0);
  }
  function onResize(){measureGeom();applyLayout();}

  /* 사운드 */
  function iA(){
    if(muted||!userActed)return;
    try{
      if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}
      if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
    }catch(e){actx=null;}
  }
  function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
  function tone(o){
    if(muted||!actx)return;
    try{
      var c=actx,t0=c.currentTime+(o.delay||0)/1000,d=(o.dur||0.1),osc=c.createOscillator(),gn=c.createGain();
      osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);
      if(o.to&&o.to!==o.from&&osc.frequency.exponentialRampToValueAtTime)osc.frequency.exponentialRampToValueAtTime(o.to,t0+d);
      gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.1,t0+0.01);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);
      osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+d+0.03);
    }catch(e){}
  }
  function noiseSw(o){
    if(muted||!actx)return;
    try{
      var c=actx,sr=c.sampleRate||44100,d=o.dur||0.2,len=Math.max(1,Math.floor(sr*d)),buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;
      for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}
      var nsrc=c.createBufferSource();nsrc.buffer=buf;
      var flt=c.createBiquadFilter();flt.type='bandpass';flt.Q.value=o.q||1.1;
      var t0=c.currentTime+(o.delay||0)/1000;flt.frequency.setValueAtTime(o.f0||1200,t0);
      if(o.f1&&flt.frequency.exponentialRampToValueAtTime)flt.frequency.exponentialRampToValueAtTime(Math.max(40,o.f1),t0+d);
      var gn=c.createGain();gn.gain.setValueAtTime(o.vol||0.12,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);
      nsrc.connect(flt);flt.connect(gn);gn.connect(c.destination);nsrc.start(t0);nsrc.stop(t0+d+0.02);
    }catch(e){}
  }
  function sStart(){iA();tone({from:420,to:520,dur:0.07,type:'triangle',vol:0.05});}
  function sSlide(ms){iA();noiseSw({dur:Math.max(0.16,ms/1000),vol:0.15,f0:2600,f1:900,q:1.2});tone({from:520,to:300,dur:0.12,type:'triangle',vol:0.06});}
  function sSettle(kind){
    iA();
    if(kind==='center'){
      tone({from:1046.5,dur:0.16,type:'sine',vol:0.11});tone({from:1318.5,dur:0.16,type:'sine',vol:0.10,delay:70});
      tone({from:1568,dur:0.22,type:'triangle',vol:0.10,delay:140});tone({from:2093,dur:0.26,type:'sine',vol:0.06,delay:210});
    }else if(kind==='middle'){tone({from:880,dur:0.14,type:'sine',vol:0.10});tone({from:1174.7,dur:0.2,type:'sine',vol:0.09,delay:70});}
    else if(kind==='outer'){tone({from:659.3,dur:0.16,type:'sine',vol:0.09});}
    else{tone({from:150,to:72,dur:0.22,type:'triangle',vol:0.17});noiseSw({dur:0.13,vol:0.08,f0:320,f1:120,q:0.8});}
  }
  function sFinish(){iA();var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.1,delay:i*100});}

  /* 라운드 준비 */
  function zoneFor(R,mu,tf){
    var lo=Math.sqrt(Math.max(0,(tf-R)*mu)),hi=Math.sqrt(Math.max(0,(tf+R)*mu));
    if(lo>1)lo=1;if(hi>1)hi=1;if(hi<lo){var t=lo;lo=hi;hi=t;}
    return[lo,hi];
  }
  function pickRound(){
    var mi;
    if(round<=1)mi=randInt(3);else{do{mi=randInt(3);}while(mi===cur.muIdx);}
    var tf=TF_MIN+Math.random()*(TF_MAX-TF_MIN);
    if(round>1&&Math.abs(tf-cur.targetF)<0.03)tf=(tf+0.1>TF_MAX)?tf-0.1:tf+0.1;
    var m=MUS[mi];
    cur.muIdx=mi;cur.mu=m.v;cur.muLabel=m.label;cur.muCls=m.cls;cur.targetF=tf;cur.pStar=Math.sqrt(tf*m.v);
    cur.zones={c:zoneFor(R1,m.v,tf),m:zoneFor(R2,m.v,tf),o:zoneFor(R3,m.v,tf)};
  }
  function setZone(el,z){
    el.style.left=(z[0]*100).toFixed(2)+'%';el.style.width=Math.max(0,(z[1]-z[0])*100).toFixed(2)+'%';
    el.style.display=z[1]>z[0]?'block':'none';
  }
  function applyRoundUI(){
    frTxt.textContent=cur.muLabel;frMult.textContent='×'+cur.mu.toFixed(2);
    frEl.className='icl-friction icl-fr-'+cur.muCls;void frEl.offsetWidth;frEl.classList.add('icl-fr-pop');
    setZone(z1El,cur.zones.o);setZone(z2El,cur.zones.m);setZone(z3El,cur.zones.c);
    rootEl.setAttribute('data-round',String(round));rootEl.setAttribute('data-friction',cur.muCls);
    applyLayout();
  }
  function addGhost(g){
    var el=mk('div','icl-ghost icl-g-'+g.kind);el.setAttribute('data-art','puck-ghost');el.setAttribute('aria-hidden','true');
    el.appendChild(buildPuck());ghostsEl.appendChild(el);puckTransform(el,g.stopNorm);
    ghosts.push({el:el,norm:g.stopNorm});
    while(ghosts.length>3){var old=ghosts.shift();if(old.el&&old.el.parentNode)old.el.parentNode.removeChild(old.el);}
  }
  function applyPower(){gaugeBtn.style.setProperty('--icl-pw',(power*100).toFixed(2)+'%');gaugeBtn.classList.toggle('icl-max',power>=1);}
  function updateHud(pop){
    scoreV.textContent=String(baseScore);comboV.textContent=String(combo);
    if(pop&&!reduceMotion){
      scoreV.classList.remove('icl-pop');comboV.classList.remove('icl-pop');void scoreV.offsetWidth;
      scoreV.classList.add('icl-pop');comboV.classList.add('icl-pop');
    }
  }
  function beginRound(){
    if(!runningNow())return;
    if(lastStop)addGhost(lastStop);
    clear(fxEl);round++;pickRound();lastStop=null;
    power=0;chargeSrc=null;keyHeld=null;shot=null;
    applyPower();gaugeBtn.classList.remove('icl-charging','icl-max');puckEl.classList.remove('icl-bump');
    measureGeom();applyRoundUI();puckTransform(puckEl,0);setPhase('ready');
  }

  /* 파티클 */
  function addParticle(x,y,cls,dx,dy){
    if(reduceMotion)return null;
    var el=mk('span','icl-fp '+cls);el.setAttribute('data-art','frost-particle');
    el.style.left=x.toFixed(1)+'px';el.style.top=y.toFixed(1)+'px';
    el.style.setProperty('--icl-dx',Math.round(dx)+'px');el.style.setProperty('--icl-dy',Math.round(dy)+'px');
    fxEl.appendChild(el);later(function(){if(el.parentNode)el.parentNode.removeChild(el);},460);
    return el;
  }
  function spawnLaunch(){
    if(reduceMotion)return;
    var i,n=6,cx=geom.w/2,cy=normToY(0)+12;
    for(i=0;i<n;i++){
      var a=(-150+(i/(n-1))*120+(Math.random()*20-10))*Math.PI/180,dist=16+Math.random()*22;
      addParticle(cx+(Math.random()*26-13),cy,'icl-fp-sm '+(i%2?'icl-fp-ice':'icl-fp-mint'),Math.cos(a)*dist,Math.sin(a)*dist);
    }
  }
  function emitTrail(y){
    if(reduceMotion)return;
    var cx=geom.w/2+(Math.random()*28-14),py=y+(Math.random()*10-2);
    addParticle(cx,py,(Math.random()<0.35?'':'icl-fp-sm ')+(Math.random()<0.3?'icl-fp-mint':'icl-fp-ice'),Math.random()*16-8,14+Math.random()*20);
  }
  function spawnSettle(norm,kind){
    if(reduceMotion)return;
    var x=geom.w/2,y=normToY(norm),i;
    var fl=mk('span','icl-flash'+(kind==='middle'?' icl-flash-mid':(kind==='outer'?' icl-flash-out':'')));
    fl.setAttribute('data-art','settle-glow');fl.style.left=x.toFixed(1)+'px';fl.style.top=y.toFixed(1)+'px';
    fxEl.appendChild(fl);later(function(){if(fl.parentNode)fl.parentNode.removeChild(fl);},400);
    var n=(kind==='center'?12:(kind==='middle'?9:(kind==='outer'?7:4)));
    var cls=(kind==='center'?'icl-fp-gold':(kind==='middle'?'icl-fp-mint':(kind==='outer'?'icl-fp-ice':'icl-fp-dull')));
    for(i=0;i<n;i++){
      var a=(i/n)*Math.PI*2+Math.random()*0.6,dist=(kind==='center'?34:(kind==='miss'?18:26))+Math.random()*26;
      addParticle(x,y,cls,Math.cos(a)*dist,Math.sin(a)*dist-6);
    }
  }

  /* 판정·샷 */
  function judgeShot(sh,live){
    var off=Math.abs(sh.stopNorm-sh.tf),kind,pts;
    if(off<=R1){kind='center';pts=3;center++;combo++;}
    else if(off<=R2){kind='middle';pts=2;middle++;combo++;}
    else if(off<=R3){kind='outer';pts=1;outer++;combo++;}
    else{kind='miss';pts=0;misses++;combo=0;}
    if(combo>maxCombo)maxCombo=combo;
    baseScore+=pts;lastVerdict=kind;lastPoints=pts;lastStop={stopNorm:sh.stopNorm,kind:kind};
    if(live){
      showVerdict(kind,(kind==='miss'&&sh.capped)?'빙벽에 쾅!':VTXT[kind],VPTS[kind]);
      sSettle(kind);spawnSettle(sh.stopNorm,kind);
      if(sh.capped){puckEl.classList.remove('icl-bump');void puckEl.offsetWidth;puckEl.classList.add('icl-bump');}
    }
    updateHud(live);
    return kind;
  }
  function showVerdict(kind,mainTxt,ptsTxt){
    vMain.textContent=mainTxt;vPts.textContent=ptsTxt;
    verdictEl.className='icl-verdict icl-v-'+kind;verdictEl.setAttribute('data-verdict',kind);
    void verdictEl.offsetWidth;verdictEl.classList.add('icl-v-on');
  }
  function stepPuck(tau){
    var e=2*tau-tau*tau,dist=shot.stopNorm*e;
    puckTransform(puckEl,dist);
    if(tau<1&&!reduceMotion){var t=nowT();if(t-lastTrailAt>=24){lastTrailAt=t;emitTrail(normToY(dist)+PUCK_R*0.4);}}
  }
  function settleShot(){
    if(phase!=='sliding'||!shot)return;
    shot.resolved=true;stepPuck(1);setPhase('result');judgeShot(shot,true);
    var sh=shot;later(function(){if(runningNow()&&phase==='result'&&shot===sh)beginRound();},RESULT_MS);
  }
  function fireShot(p){
    var raw=p*p/cur.mu,capped=raw>1,stopNorm=capped?1:raw;
    shots++;
    shot={n:shots,p:p,mu:cur.mu,tf:cur.targetF,stopNorm:stopNorm,capped:capped,resolved:false,slideMs:Math.min(900,Math.max(90,T_FULL*Math.max(0.08,p)/cur.mu))};
    slideStart=nowT();lastTrailAt=0;setPhase('sliding');
    gaugeBtn.classList.remove('icl-charging');chargeSrc=null;keyHeld=null;
    sSlide(shot.slideMs);spawnLaunch();stepPuck(0);
  }

  /* 입력 */
  function beginCharge(src,now,key){
    if(phase!=='ready'||!runningNow())return;
    chargeSrc=src;chargeStart=now;keyHeld=key||null;power=0;setPhase('charging');gaugeBtn.classList.add('icl-charging');applyPower();sStart();
  }
  function releaseCharge(now){
    if(phase!=='charging')return;
    power=(chargeSrc==='drag')?power:clamp01((now-chargeStart)/CHARGE_MS);applyPower();fireShot(power);
  }
  function cancelCharge(){
    if(phase!=='charging')return;
    chargeSrc=null;keyHeld=null;power=0;gaugeBtn.classList.remove('icl-charging','icl-max');applyPower();setPhase('ready');
  }
  function onGaugeDown(e){
    if(e.button!=null&&e.button!==0&&e.pointerType==='mouse')return;
    if(!runningNow()||phase!=='ready')return;
    e.preventDefault();userActed=true;
    try{if(gaugeBtn.setPointerCapture&&e.pointerId!=null)gaugeBtn.setPointerCapture(e.pointerId);}catch(err){}
    beginCharge('btn',nowT(),null);
  }
  function onGaugeUp(e){if(chargeSrc!=='btn'||phase!=='charging')return;if(e)e.preventDefault();releaseCharge(nowT());}
  function onGaugeCancel(){if(chargeSrc==='btn'&&phase==='charging')cancelCharge();}
  function onStageDown(e){
    if(e.button!=null&&e.button!==0&&e.pointerType==='mouse')return;
    if(!runningNow()||phase!=='ready')return;
    e.preventDefault();userActed=true;
    dragId=(e.pointerId!=null?e.pointerId:1);dragStartY=e.clientY;
    try{if(stage.setPointerCapture&&e.pointerId!=null)stage.setPointerCapture(e.pointerId);}catch(err){}
    stage.classList.add('icl-drag');beginCharge('drag',nowT(),null);
  }
  function onStageMove(e){
    if(chargeSrc!=='drag'||phase!=='charging')return;
    if(e.pointerId!=null&&dragId!=null&&e.pointerId!==dragId)return;
    var p=clamp01((dragStartY-e.clientY)/geom.dragSpan);
    if(p!==power){power=p;applyPower();}
  }
  function onStageUp(e){
    if(chargeSrc!=='drag'||phase!=='charging')return;
    if(e.pointerId!=null&&dragId!=null&&e.pointerId!==dragId)return;
    var dy=dragStartY-e.clientY;stage.classList.remove('icl-drag');
    if(dy>=MIN_DRAG){power=clamp01(dy/geom.dragSpan);applyPower();releaseCharge(nowT());}else cancelCharge();
  }
  function onStageCancel(e){
    if(chargeSrc!=='drag')return;
    if(e&&e.pointerId!=null&&dragId!=null&&e.pointerId!==dragId)return;
    stage.classList.remove('icl-drag');cancelCharge();
  }
  function shotKeyId(e){
    var k=e.key,cd=e.code||'';
    if(k===' '||k==='Spacebar'||cd==='Space')return 'Space';
    if(k==='Enter'||cd==='Enter')return 'Enter';
    if(k==='ArrowUp'||cd==='ArrowUp'||k==='Up')return 'ArrowUp';
    return '';
  }
  function onKeyDown(e){
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    var kid=shotKeyId(e);if(!kid)return;
    if(isType(e.target)||isType(document.activeElement))return;
    if(!runningNow()||phase!=='ready')return;
    e.preventDefault();userActed=true;beginCharge('key',nowT(),kid);
  }
  function onKeyUp(e){
    if(chargeSrc!=='key'||phase!=='charging')return;
    if(shotKeyId(e)!==keyHeld)return;
    if(e.preventDefault)e.preventDefault();
    releaseCharge(nowT());
  }
  function onBlur(){if(phase==='charging'){stage.classList.remove('icl-drag');cancelCharge();}}
  function onMute(ev){
    if(ev){ev.preventDefault();ev.stopPropagation();}
    if(destroyed)return;
    userActed=true;muted=!muted;
    muteBtn.textContent=muted?'🔇':'🔊';muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');muteBtn.setAttribute('aria-pressed',String(muted));
    if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.07});}
    if(muteBtn.blur)muteBtn.blur();
  }
  function detach(){
    document.removeEventListener('keydown',onKeyDown,false);document.removeEventListener('keyup',onKeyUp,false);
    root.removeEventListener('blur',onBlur,false);root.removeEventListener('resize',onResize,false);
    gaugeBtn.removeEventListener('pointerdown',onGaugeDown,false);gaugeBtn.removeEventListener('pointerup',onGaugeUp,false);gaugeBtn.removeEventListener('pointercancel',onGaugeCancel,false);
    stage.removeEventListener('pointerdown',onStageDown,false);stage.removeEventListener('pointermove',onStageMove,false);stage.removeEventListener('pointerup',onStageUp,false);stage.removeEventListener('pointercancel',onStageCancel,false);
    muteBtn.removeEventListener('click',onMute,false);
  }

  /* 시간·종료 */
  function tick(){
    rafId=0;if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(phase==='charging'&&chargeSrc!=='drag'){
      var p=clamp01((now-chargeStart)/CHARGE_MS);
      if(p!==power){power=p;applyPower();}
    }
    if(phase==='sliding'&&shot){
      var tau=clamp01((now-slideStart)/shot.slideMs);
      stepPuck(tau);
      if(tau>=1)settleShot();
    }
    var left=Math.max(0,endAt-now);
    barFill.style.width=(left/dur*100).toFixed(2)+'%';
    barEl.classList.toggle('icl-low',left<=Math.min(3000,dur*0.2));
    rafId=raf(tick);
  }
  function statO(rate){
    return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),shots:shots,center:center,middle:middle,outer:outer,misses:misses,combo:combo,maxCombo:maxCombo,durationMs:dur};
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','icl-over');
    var rc=mk('div','icl-res');rc.setAttribute('role','status');
    rc.appendChild(mk('div','icl-rtitle',GNAME+' 결과'));
    var scEl=mk('div','icl-rscore',String(finalScore));scEl.appendChild(mk('small','','점'));rc.appendChild(scEl);
    rc.appendChild(mk('div','icl-rsum',finalScore+'점 · 정중앙 '+center+' · 중간 '+middle+' · 바깥 '+outer+' · 빗나감 '+misses));
    rc.appendChild(mk('div','icl-rbadge'+(rate?'':' icl-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    rc.appendChild(mk('div','icl-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점 이상 +6% · '+th.mid+'~'+(th.hi-1)+'점 +3% · '+(th.mid-1)+'점 이하 +0%'));
    rc.appendChild(mk('div','icl-rbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
    rc.appendChild(mk('div','icl-rdet','샷 '+shots+'번 · 최고 '+maxCombo+'콤보 · 제한시간 '+secLabel(dur)));
    overEl.appendChild(rc);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    if(phase==='sliding'&&shot&&!shot.resolved){shot.resolved=true;stepPuck(1);judgeShot(shot,false);}
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();detach();clear(fxEl);stage.classList.remove('icl-drag');gaugeBtn.classList.remove('icl-charging','icl-max');
    setPhase('finished');
    var rate=boosterFor(baseScore,dur);
    finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
    barFill.style.width='0%';updateHud(false);sFinish();
    if(!closeTimer)closeTimer=setTimeout(function(){closeTimer=0;cA();},800);
    showResult(rate);
    var st=statO(rate);
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[ice-curl] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;if(rafId){caf(rafId);rafId=0;}
    clearTimers();detach();cA();setPhase('stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;if(rafId){caf(rafId);rafId=0;}
    if(closeTimer){clearTimeout(closeTimer);closeTimer=0;}
    clearTimers();detach();cA();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';removeStyleIfUnused();
  }
  function r3(v){return Math.round(v*1000)/1000;}
  function getState(){
    var live=runningNow(),rate=boosterFor(baseScore,dur);
    return{id:GID,phase:phase,running:live,round:round,score:finished?finalScore:baseScore,baseScore:baseScore,
      combo:combo,maxCombo:maxCombo,shots:shots,center:center,middle:middle,outer:outer,misses:misses,
      boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(endAt-nowT())):0,durationMs:dur,
      muted:muted,finished:finished,stopped:stopped,destroyed:destroyed,locked:!(live&&phase==='ready'),
      power:r3(power),chargeSrc:chargeSrc,targetF:r3(cur.targetF),mu:cur.mu,pStar:r3(cur.pStar),
      zones:{center:[r3(cur.zones.c[0]),r3(cur.zones.c[1])],mid:[r3(cur.zones.m[0]),r3(cur.zones.m[1])],outer:[r3(cur.zones.o[0]),r3(cur.zones.o[1])]},
      radii:{center:R1,mid:R2,outer:R3},chargeMs:CHARGE_MS,dragSpan:geom.dragSpan,slideMs:shot?Math.round(shot.slideMs):0,
      lastVerdict:lastVerdict,lastPoints:lastPoints,lastStop:lastStop?r3(lastStop.stopNorm):null,
      targetY:r3(normToY(cur.targetF)),startY:r3(geom.startY),travelPx:r3(geom.travel),boostHi:th.hi,boostMid:th.mid};
  }

  /* 시작 */
  gaugeBtn.addEventListener('pointerdown',onGaugeDown,false);gaugeBtn.addEventListener('pointerup',onGaugeUp,false);gaugeBtn.addEventListener('pointercancel',onGaugeCancel,false);
  stage.addEventListener('pointerdown',onStageDown,false);stage.addEventListener('pointermove',onStageMove,false);stage.addEventListener('pointerup',onStageUp,false);stage.addEventListener('pointercancel',onStageCancel,false);
  document.addEventListener('keydown',onKeyDown,false);document.addEventListener('keyup',onKeyUp,false);
  root.addEventListener('blur',onBlur,false);root.addEventListener('resize',onResize,false);
  muteBtn.addEventListener('click',onMute,false);
  measureGeom();updateHud(false);applyPower();beginRound();
  rafId=raf(tick);later(finish,dur);
  return{stop:stop,destroy:destroy,getState:getState};
}

var IceCurlAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.IceCurlGame=IceCurlAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=IceCurlAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
