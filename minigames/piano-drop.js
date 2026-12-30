/*!
 * 🎹 도레미 건반 톡! (piano-drop) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG)
 * window.PianoDropGame = { id:'piano-drop', name:'🎹 도레미 건반 톡!', emoji:'🎹', start } · module.exports
 * CSS pno- · keyPrefix pn · start(container,{durationMs,onFinish(score,stats)}) → { stop(), destroy(), getState() }
 * 3레인 낙하: 10초 1100/560ms 도미솔 · 30초 1000/500 · 60초 900/440 · 30/60초는 모티프마다 도미솔↔도레미 교대(오리지널 모티프 8개)
 * 판정: PERFECT ±70ms +100+(콤보-1)×20(상한 콤보 11) · GOOD ±130ms +60 · MISS 0·실수+1·콤보0 · 빈 레인 무페널티
 * 부스터: 성공 12↑ +6% / 7~11 +3% (30초 36/21 · 60초 72/42) · 비유효 durationMs→10000 · onFinish 자연종료 1회
 * stats={ score, baseScore, boosterRate, boosterTier, tiles, perfect, good, misses, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='piano-drop',GNAME='🎹 도레미 건반 톡!',GEMO='🎹',SATTR='data-qk-style',SVALUE='piano-drop',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,PERFECT_MS=70,GOOD_MS=130,MISS_GAP_MS=140,HIT_FADE_MS=190;
var INK='#0E2029';
/* 레인 세트: A 도·미·솔(10초), B 도·레·미(30/60초 교대) */
var SETS=[
  {key:'A',notes:[{n:'도',f:523.25},{n:'미',f:659.25},{n:'솔',f:783.99}]},
  {key:'B',notes:[{n:'도',f:523.25},{n:'레',f:587.33},{n:'미',f:659.25}]}
];
/* 오리지널 모티프 8개(자체 작곡, 3~5타일) */
var MOTIFS=[
  [0,1,2,1,0],
  [0,0,1,2],
  [2,1,0,1,2],
  [0,1,0,2],
  [1,2,1,0,1],
  [2,2,1,0],
  [0,2,1,2,0],
  [1,0,1,2]
];
var POSN=['왼쪽','가운데','오른쪽'];

var CSS_TEXT=`.pno,.pno *,.pno *::before,.pno *::after{box-sizing:border-box}
.pno{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#FFF8E8;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(70% 46% at 50% 100%,#D9A07E26,transparent 70%),radial-gradient(120% 85% at 50% 0%,#24485C 0%,#16303F 42%,#0B1B26 100%)}
.pno-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,760px);max-height:100%;overflow:hidden;border-radius:26px;border:3px solid #D9A07E;background:linear-gradient(180deg,#1B3A4C 0%,#132A38 46%,#0C1D28 100%);box-shadow:0 14px 34px #00000088,0 0 0 1px #F6D67A33,inset 0 0 0 1px #FFF8E822,inset 0 0 42px #3FB8A61f}
.pno-hud{position:relative;z-index:6;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.pno-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:#0E2029b0;border:1.5px solid #3FB8A666;box-shadow:0 2px 0 #0A1720,inset 0 0 10px #3FB8A622;white-space:nowrap}
.pno-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#8FD6C9}
.pno-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#FFF8E8;font-variant-numeric:tabular-nums}
.pno-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #D9A07E;background:radial-gradient(circle at 35% 28%,#FFF8E8,#F2D9B8 58%,#D9A07E);box-shadow:0 3px 0 #A9714F,0 5px 10px #00000066;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.pno-mute:focus-visible,.pno-key:focus-visible{outline:3px solid #F6D67A;outline-offset:2px}
.pno-bar{position:relative;z-index:5;height:9px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#0A1720;box-shadow:inset 0 2px 3px #00000099,0 0 0 1px #3FB8A640;overflow:hidden}
.pno-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#3FB8A6 0%,#F6D67A 72%,#D9A07E 100%);box-shadow:0 0 10px #F6D67A99;transition:width .08s linear}
.pno-hint{position:relative;z-index:5;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:5px 7px;margin:7px clamp(10px,3vw,14px) 0;padding:5px 9px 6px;border-radius:14px;background:linear-gradient(180deg,#1D3B4D 0%,#132A38 100%);border:1.5px solid #D9A07E66;box-shadow:0 2px 0 #0A1720,inset 0 0 12px #3FB8A618}
.pno-hint-ico{width:clamp(15px,2.5vh,19px);height:clamp(15px,2.5vh,19px);display:block;flex:0 0 auto}
.pno-hint-txt{font-size:clamp(10.5px,1.65vh,13px);font-weight:900;color:#FFF8E8;letter-spacing:-.01em;text-align:center}
.pno-hint-key{padding:2px 7px 3px;border-radius:999px;background:#3FB8A626;border:1.5px solid #3FB8A6aa;color:#B9EFE5;font-size:clamp(9px,1.35vh,11px);font-weight:900;white-space:nowrap}
.pno-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:18px;overflow:hidden;background:linear-gradient(180deg,#0F2432 0%,#132A38 44%,#173646 100%);box-shadow:inset 0 0 0 1.5px #3FB8A644,inset 0 0 34px #00000066,inset 0 -10px 22px #3FB8A614}
.pno-sky{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.pno-spot{position:absolute;left:50%;top:-6%;width:74%;height:88%;transform:translateX(-50%);background:linear-gradient(180deg,rgba(246,214,122,.24) 0%,rgba(246,214,122,.07) 52%,rgba(246,214,122,0) 82%);clip-path:polygon(41% 0,59% 0,100% 100%,0 100%);pointer-events:none;z-index:0;animation:pno-spot 5s ease-in-out infinite}
.pno-piano{position:absolute;left:50%;top:3%;width:74%;max-width:330px;transform:translateX(-50%);display:block;pointer-events:none;z-index:0;opacity:.62}
.pno-cup{position:absolute;right:6px;bottom:4px;width:clamp(26px,4.8vh,36px);height:auto;display:block;pointer-events:none;z-index:0;opacity:.85}
.pno-lanes-wrap{position:absolute;inset:0;z-index:1;overflow:hidden}
.pno-lanes{position:absolute;inset:0;display:flex}
.pno-lane{position:relative;flex:1 1 0;min-width:0;height:100%;cursor:pointer}
.pno-lane+.pno-lane{border-left:1.5px dashed #D9A07E38}
.pno-c0{--pno-lc:#3FB8A6;--pno-lcb:rgba(63,184,166,.14);--pno-lcg:rgba(63,184,166,.5)}
.pno-c1{--pno-lc:#D9A07E;--pno-lcb:rgba(217,160,126,.15);--pno-lcg:rgba(217,160,126,.5)}
.pno-c2{--pno-lc:#F6D67A;--pno-lcb:rgba(246,214,122,.14);--pno-lcg:rgba(246,214,122,.5)}
.pno-lane::before{content:"";position:absolute;left:5%;right:5%;top:0;bottom:0;background:linear-gradient(180deg,var(--pno-lcb) 0%,rgba(0,0,0,0) 32%,rgba(0,0,0,0) 64%,var(--pno-lcb) 100%);pointer-events:none}
.pno-lnum{position:absolute;top:6px;left:50%;transform:translateX(-50%);width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#0E2029;background:var(--pno-lc);box-shadow:0 2px 4px #00000066,inset 0 1px 0 #FFF8E877;pointer-events:none;z-index:1}
.pno-lane-hit::after{content:"";position:absolute;left:0;right:0;top:0;bottom:0;pointer-events:none;box-shadow:inset 0 -44px 34px -10px var(--pno-lcg);animation:pno-lanepulse 200ms ease-out both}
.pno-rail{position:absolute;left:0;right:0;bottom:18%;height:12px;z-index:4;pointer-events:none;background:linear-gradient(180deg,#F0C4A8 0%,#D9A07E 46%,#A9714F 100%);border-top:1px solid #FFF8E8aa;border-bottom:1px solid #5F3A22;box-shadow:0 0 14px #F6D67A88,0 0 26px #D9A07E55,0 3px 0 #00000055}
.pno-rail::before{content:"";position:absolute;left:0;right:0;top:-5px;height:3px;background:linear-gradient(90deg,rgba(246,214,122,0),#F6D67A 14%,#FFF8E8 50%,#F6D67A 86%,rgba(246,214,122,0));opacity:.9}
.pno-tile{position:absolute;left:8%;width:84%;top:0;height:clamp(50px,7.4vh,64px);border-radius:14px;display:flex;align-items:center;justify-content:center;gap:4px;background:linear-gradient(180deg,#FFF8E8 0%,#F4E6C8 66%,#E6D2A8 100%);border:2.5px solid var(--pno-lc);box-shadow:0 4px 10px #00000066,inset 0 2px 0 #FFFFFFcc,0 0 12px var(--pno-lcg);color:#0E2029;will-change:transform;pointer-events:none;z-index:2}
.pno-tile.pno-tile-hit{animation:pno-tilehit 190ms ease-out both}
.pno-tile.pno-tile-miss{animation:pno-tilemiss 150ms ease-in both}
.pno-note{width:clamp(19px,3.2vh,25px);height:clamp(19px,3.2vh,25px);display:block;flex:0 0 auto}
.pno-tnote{font-size:clamp(20px,3.5vh,27px);font-weight:900;letter-spacing:-.02em;line-height:1}
.pno-tnum{position:absolute;top:3px;left:4px;width:15px;height:15px;border-radius:50%;background:var(--pno-lc);color:#0E2029;font-size:9.5px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1}
.pno-spark{position:absolute;left:50%;z-index:5;pointer-events:none;font-size:clamp(13px,2.2vh,18px);line-height:1;color:#F6D67A;text-shadow:0 0 8px #F6D67Acc;animation:pno-spark 440ms ease-out both}
.pno-spark.pno-spark-good{color:#B9EFE5;text-shadow:0 0 7px #3FB8A6cc;font-size:clamp(10px,1.7vh,14px)}
.pno-flash{position:absolute;left:50%;top:0;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;pointer-events:none;z-index:4;background:radial-gradient(circle,#FFF6D0 0%,#F6D67A 30%,rgba(246,214,122,.35) 55%,rgba(246,214,122,0) 72%);animation:pno-flash 300ms ease-out both}
.pno-judge{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);z-index:6;display:flex;align-items:center;gap:5px;padding:4px 12px 5px;border-radius:999px;font-weight:900;white-space:nowrap;pointer-events:none;opacity:0}
.pno-judge.pno-j-perfect{background:linear-gradient(180deg,#FFF6D0,#F6D67A);border:2px solid #D9A07E;color:#3E2A06;box-shadow:0 3px 14px #F6D67A99}
.pno-judge.pno-j-good{background:linear-gradient(180deg,#E4FAF5,#AEE8DE);border:2px solid #3FB8A6;color:#0C3B34;box-shadow:0 3px 12px #3FB8A688}
.pno-judge.pno-j-miss{background:linear-gradient(180deg,#3B222B,#2A161D);border:2px solid #D9707E;color:#FFD7DC;box-shadow:0 3px 12px #D9707E55}
.pno-judge.pno-judge-on{animation:pno-judge 340ms ease-out both}
.pno-jtxt{font-size:clamp(15px,2.5vh,19px);letter-spacing:.02em}
.pno-jmark{font-size:clamp(14px,2.3vh,17px)}
.pno-jgain{font-size:clamp(11px,1.8vh,13px);font-weight:900;opacity:.9}
.pno-keys{position:relative;z-index:5;display:flex;gap:clamp(6px,1.8vw,9px);padding:9px clamp(10px,3vw,14px) 0}
.pno-key{position:relative;flex:1 1 0;min-width:0;height:clamp(92px,15.5vh,122px);min-height:64px;padding:0;border:0;border-radius:16px 16px 18px 18px;background:linear-gradient(180deg,#FFF8E8 0%,#F7EBD2 62%,#E7D3AC 100%);box-shadow:0 5px 0 #A9714F,0 7px 0 #6E4226,0 10px 16px #00000066,inset 0 2px 0 #FFFFFF,inset 0 -10px 14px #D9A07E44;color:#0E2029;font:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;transition:transform 70ms ease-out,box-shadow 70ms ease-out,filter 70ms ease-out;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.pno-key::before{content:"";position:absolute;left:0;right:0;top:0;height:6px;border-radius:13px 13px 0 0;background:var(--pno-lc)}
.pno-key.pno-key-down{transform:translateY(4px);box-shadow:0 1px 0 #A9714F,0 3px 0 #6E4226,0 4px 8px #00000066,inset 0 2px 0 #FFFFFF,inset 0 -4px 12px #F6D67A88;filter:brightness(1.07)}
.pno-bk{position:absolute;top:-3px;right:5%;width:27%;height:33%;border-radius:0 3px 7px 7px;background:linear-gradient(180deg,#3A3F46 0%,#22262B 70%);border:1px solid #0A1016;box-shadow:0 2px 3px #000000aa,inset 0 1px 0 #5A616B;pointer-events:none;z-index:2}
.pno-knum{position:absolute;top:8px;left:8px;min-width:20px;height:20px;padding:0 4px;border-radius:999px;background:#0E2029;color:#FFF8E8;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;box-shadow:inset 0 0 0 1.5px var(--pno-lc)}
.pno-knote{font-size:clamp(30px,5.6vh,42px);font-weight:900;letter-spacing:-.03em;line-height:1;color:#0E2029}
.pno-kpos{font-size:clamp(9px,1.4vh,11px);font-weight:800;color:#6B5638;letter-spacing:.01em}
.pno-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#081419cc;animation:pno-fade .22s ease-out both}
.pno-res{width:min(100%,360px);padding:18px 16px 16px;border-radius:22px;border:2.5px solid #D9A07E;background:linear-gradient(180deg,#1D3B4D 0%,#16303F 55%,#102531 100%);box-shadow:0 14px 30px #000000aa,inset 0 0 0 1.5px #FFF8E81a,0 0 30px #F6D67A33;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.pno-rtitle{font-size:clamp(13px,2.2vh,16px);font-weight:900;color:#8FD6C9}
.pno-rscore{font-size:clamp(34px,7vh,46px);font-weight:900;color:#FFF8E8;line-height:1.05;font-variant-numeric:tabular-nums;text-shadow:0 0 18px #F6D67A66}
.pno-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#FFF3C4,#F6D67A);border:2px solid #C29A2E;color:#5A4310;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #C29A2E88}
.pno-rbadge.pno-none{background:linear-gradient(180deg,#24404F,#1A3140);border-color:#5B7686;color:#B7CCD6;box-shadow:0 2px 0 #12242e88}
.pno-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#FFF8E8}
.pno-rnote{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#8FD6C9}
.pno-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#A9BCC6}
.pno-sky .pno-tw{animation:pno-twinkle 2.6s ease-in-out infinite}
.pno-sky .pno-tw:nth-of-type(2n){animation-delay:-.9s}
.pno-sky .pno-tw:nth-of-type(3n){animation-delay:-1.6s}
.pno[data-reduce="1"] .pno-spot{animation:none;opacity:.85}
.pno[data-reduce="1"] .pno-sky .pno-tw{animation:none}
.pno[data-reduce="1"] .pno-lane-hit::after{animation:none;display:none}
.pno[data-reduce="1"] .pno-key{transition:none}
.pno[data-reduce="1"] .pno-bar-fill{transition:none}
.pno[data-reduce="1"] .pno-spark,.pno[data-reduce="1"] .pno-flash{display:none}
.pno[data-reduce="1"] .pno-judge.pno-judge-on{animation:pno-judgefade 340ms linear both}
.pno[data-reduce="1"] .pno-tile.pno-tile-hit{animation:pno-tilemiss 120ms linear both}
.pno[data-reduce="1"] .pno-tile.pno-tile-miss{animation:pno-tilemiss 100ms linear both}
.pno[data-reduce="1"] .pno-over{animation:none}
@keyframes pno-twinkle{0%,100%{opacity:.25}50%{opacity:.95}}
@keyframes pno-spot{0%,100%{opacity:.72}50%{opacity:1}}
@keyframes pno-lanepulse{0%{opacity:1}100%{opacity:0}}
@keyframes pno-tilehit{0%{opacity:1;filter:brightness(1.3);box-shadow:0 0 20px #F6D67Aee,0 0 34px #F6D67A88}100%{opacity:0;filter:brightness(1.7) saturate(.7);box-shadow:0 0 10px #F6D67A00}}
@keyframes pno-tilemiss{0%{opacity:1;filter:saturate(.6)}100%{opacity:0;filter:saturate(.25) brightness(.8)}}
@keyframes pno-flash{0%{transform:scale(.25);opacity:.95}100%{transform:scale(1.5);opacity:0}}
@keyframes pno-spark{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}15%{opacity:1}100%{transform:translate(calc(-50% + var(--pno-dx,0px)),calc(-50% + var(--pno-dy,-30px))) scale(1.15);opacity:0}}
@keyframes pno-judge{0%{opacity:0;transform:translate(-50%,-50%) scale(.78)}14%{opacity:1;transform:translate(-50%,-50%) scale(1.06)}72%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-54%) scale(.98)}}
@keyframes pno-judgefade{0%{opacity:0}18%{opacity:1}72%{opacity:1}100%{opacity:0}}
@keyframes pno-fade{from{opacity:0}to{opacity:1}}`;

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
function starD(x,y,r){var k=+(r*0.34).toFixed(2);return 'M'+x+' '+(y-r).toFixed(2)+' L'+(x+k).toFixed(2)+' '+(y-k).toFixed(2)+' L'+(x+r).toFixed(2)+' '+y+' L'+(x+k).toFixed(2)+' '+(y+k).toFixed(2)+' L'+x+' '+(y+r).toFixed(2)+' L'+(x-k).toFixed(2)+' '+(y+k).toFixed(2)+' L'+(x-r).toFixed(2)+' '+y+' L'+(x-k).toFixed(2)+' '+(y-k).toFixed(2)+' Z';}

/* ── SVG ── */
function skySvg(){
  var s=sv('svg',{viewBox:'0 0 400 400',class:'pno-sky','aria-hidden':'true',focusable:'false',preserveAspectRatio:'xMidYMid slice'});
  sc(s,'circle',{cx:50,cy:42,r:32,fill:'#F6D67A',opacity:'0.09'});
  sc(s,'circle',{cx:50,cy:42,r:19,fill:'#F6D67A',opacity:'0.26'});
  sc(s,'circle',{cx:50,cy:42,r:13,fill:'#FBE9AE',opacity:'0.92'});
  sc(s,'circle',{cx:45,cy:38,r:3,fill:'#E8C878',opacity:'0.55'});
  sc(s,'circle',{cx:54,cy:46,r:2,fill:'#E8C878',opacity:'0.5'});
  var dots=[[92,20,1.6],[140,52,1.1],[196,26,1.4],[250,64,1.0],[300,30,1.5],[350,84,1.2],[372,38,1.0],[120,104,0.9],[228,118,1.0],[318,140,0.9],[70,150,0.9],[176,168,0.8],[266,196,0.8],[94,220,0.8],[352,232,0.8],[208,270,0.7],[58,300,0.8],[302,312,0.7],[144,340,0.7],[372,354,0.8]];
  for(var i=0;i<dots.length;i++){
    var d=dots[i];
    var c=sc(s,'circle',{cx:d[0],cy:d[1],r:d[2],fill:(i%3===0?'#F6D67A':'#FFF8E8'),opacity:(0.5+(i%4)*0.12)});
    if(i%3===0)c.setAttribute('class','pno-tw');
  }
  var sparks=[[110,70,4.4],[286,52,5.2],[332,178,3.8],[66,246,3.6],[248,222,4.2],[164,300,3.4],[368,290,3.2],[24,120,3.2]];
  for(var j=0;j<sparks.length;j++){
    var p=sc(s,'path',{d:starD(sparks[j][0],sparks[j][1],sparks[j][2]),fill:'#F6D67A',opacity:(0.5+(j%3)*0.15)});
    if(j%2===0)p.setAttribute('class','pno-tw');
  }
  return s;
}
function pianoSvg(){
  var s=sv('svg',{viewBox:'0 0 240 150',class:'pno-piano','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:120,cy:143,rx:98,ry:6,fill:'#F6D67A',opacity:'0.08'});
  /* 열린 뚜껑·지지대 */
  sc(s,'path',{d:'M40 86 L182 16 L204 28 L62 90 Z',fill:'#0A1722',stroke:'#D9A07E','stroke-width':2,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M58 82 L184 24',fill:'none',stroke:'#F6D67A','stroke-width':1.2,opacity:'0.5'});
  sc(s,'path',{d:'M150 56 L150 90',fill:'none',stroke:'#D9A07E','stroke-width':2,'stroke-linecap':'round'});
  /* 몸통 */
  sc(s,'path',{d:'M26 90 L210 90 L214 104 C216 116 206 122 192 122 L46 122 C30 122 20 114 20 104 L22 94 Z',fill:'#0A1722',stroke:'#D9A07E','stroke-width':2,'stroke-linejoin':'round'});
  /* 악보대 */
  sc(s,'path',{d:'M74 90 L80 72 L108 72 L110 90 Z',fill:'#0A1722',stroke:'#D9A07E','stroke-width':1.8,'stroke-linejoin':'round'});
  /* 펠트 하이라이트 */
  sc(s,'path',{d:'M96 108 L190 108',fill:'none',stroke:'#F6D67A','stroke-width':1.6,'stroke-linecap':'round',opacity:'0.55'});
  sc(s,'path',{d:'M110 115 L168 115',fill:'none',stroke:'#D9A07E','stroke-width':1.2,'stroke-linecap':'round',opacity:'0.5'});
  /* 건반 립 */
  sc(s,'rect',{x:16,y:96,width:52,height:9,rx:2.5,fill:'#FFF8E8',stroke:'#D9A07E','stroke-width':1.6});
  sc(s,'path',{d:'M29 96 L29 105 M42 96 L42 105 M55 96 L55 105',fill:'none',stroke:'#A9714F','stroke-width':1.2});
  sc(s,'rect',{x:24,y:95,width:4,height:5,rx:1,fill:'#22262B'});
  sc(s,'rect',{x:37,y:95,width:4,height:5,rx:1,fill:'#22262B'});
  /* 다리 */
  sc(s,'path',{d:'M52 122 L50 142 L56 142 L58 122 Z',fill:'#0A1722',stroke:'#D9A07E','stroke-width':1.6,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M166 122 L164 142 L170 142 L172 122 Z',fill:'#0A1722',stroke:'#D9A07E','stroke-width':1.6,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M196 122 L196 140 L200 140 L202 122 Z',fill:'#0A1722',stroke:'#D9A07E','stroke-width':1.4,'stroke-linejoin':'round'});
  sc(s,'circle',{cx:53,cy:143,r:2.4,fill:'#D9A07E'});
  sc(s,'circle',{cx:167,cy:143,r:2.4,fill:'#D9A07E'});
  sc(s,'path',{d:starD(206,10,4.2),fill:'#F6D67A',opacity:'0.8'});
  sc(s,'path',{d:starD(150,8,3),fill:'#FFF8E8',opacity:'0.7'});
  return s;
}
function cupSvg(){
  var s=sv('svg',{viewBox:'0 0 40 40',class:'pno-cup','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:20,cy:34,rx:14,ry:3.4,fill:'#0A1722',stroke:'#D9A07E','stroke-width':1.4});
  sc(s,'path',{d:'M10 20 L12 31 Q13 34 16 34 L24 34 Q27 34 28 31 L30 20 Z',fill:'#FFF8E8',stroke:'#D9A07E','stroke-width':1.6,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M30 22 Q36 22 35 27 Q34 31 29 30',fill:'none',stroke:'#D9A07E','stroke-width':1.6,'stroke-linecap':'round'});
  sc(s,'ellipse',{cx:20,cy:20,rx:10,ry:2.6,fill:'#6B4226',stroke:'#D9A07E','stroke-width':1.4});
  sc(s,'path',{d:'M16 16 Q14 13 16 10 Q18 7 16 4',fill:'none',stroke:'#F6D67A','stroke-width':1.4,'stroke-linecap':'round',opacity:'0.7'});
  sc(s,'path',{d:'M23 16 Q21 13 23 10 Q25 7 23 4',fill:'none',stroke:'#F6D67A','stroke-width':1.4,'stroke-linecap':'round',opacity:'0.55'});
  return s;
}
function noteSvg(cls,col){
  var c=col||INK;
  var s=sv('svg',{viewBox:'0 0 24 24',class:cls,'aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:8.6,cy:17.8,rx:5.2,ry:3.8,fill:c,transform:'rotate(-18 8.6 17.8)'});
  sc(s,'path',{d:'M13.4 17.4 L13.4 4.6 L16 4.6 L16 17.4 Z',fill:c});
  sc(s,'path',{d:'M16 4.6 Q21.2 6 20.4 11.6 Q19.6 8.4 16 7.8 Z',fill:c});
  return s;
}

function noopState(){return {id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,tiles:0,perfect:0,good:0,misses:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none'};}
function noopC(){var idle=function(){return noopState();};return {stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[piano-drop] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000;
  var boostHi=Math.max(1,Math.round(12*scale)),boostMid=Math.max(1,Math.round(7*scale));
  var altSets=dur>=30000;
  var intervalMs=dur>=60000?440:(dur>=30000?500:560);
  var fallMs=dur>=60000?900:(dur>=30000?1000:1100);
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var phase='play';
  var curSet=0;
  var perfect=0,good=0,misses=0,tiles=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
  var muted=false,finished=false,stopped=false,destroyed=false;
  var tilesInFlight=[];
  var timers=new Set(),rafId=0,actx=null,overEl=null,closeTimer=0;
  var startedAt=0,endAt=0;
  var laneH=0,railCenter=0;
  var bag=[],bagPos=0,lastMotifIdx=-1,curMotif=null,needMotif=true,motifsPlayed=0,nextSchedRel=0;
  var judgeTimer=0,laneTimers=[0,0,0],keyTimers=[0,0,0];

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
  function cancelT(id){if(!id)return;clearTimeout(id);timers.delete(id);}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','pno');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','play');
  rootEl.setAttribute('data-set','A');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','pno-card');

  var hud=mk('div','pno-hud');
  function chip(lab){var c=mk('div','pno-chip');c.appendChild(mk('span','pno-lab',lab));var v=mk('b','pno-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chHit=chip('성공');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chHit.el);
  var muteBtn=mk('button','pno-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','pno-bar');var barFill=mk('div','pno-bar-fill');barWrap.appendChild(barFill);

  var hint=mk('div','pno-hint');
  hint.appendChild(noteSvg('pno-hint-ico','#F6D67A'));
  hint.appendChild(mk('span','pno-hint-txt','음표가 판정선에 닿는 순간 건반을 톡!'));
  hint.appendChild(mk('span','pno-hint-key','1·2·3 · ←↓→'));

  var stage=mk('div','pno-stage');
  stage.appendChild(skySvg());
  stage.appendChild(mk('div','pno-spot'));
  stage.appendChild(pianoSvg());
  stage.appendChild(cupSvg());

  var lanesWrap=mk('div','pno-lanes-wrap');
  lanesWrap.setAttribute('role','group');
  lanesWrap.setAttribute('aria-label','피아노 낙하 판정, 3레인');
  var lanes=mk('div','pno-lanes');
  var laneEls=[];
  for(var li=0;li<3;li++){
    (function(idx){
      var ln=mk('div','pno-lane pno-c'+idx);
      ln.setAttribute('data-lane',String(idx));
      ln.setAttribute('aria-hidden','true');
      ln.appendChild(mk('span','pno-lnum',String(idx+1)));
      ln.addEventListener('click',function(){onLaneTap(idx);},false);
      lanes.appendChild(ln);
      laneEls.push(ln);
    })(li);
  }
  lanesWrap.appendChild(lanes);
  var rail=mk('div','pno-rail');
  lanesWrap.appendChild(rail);
  var judgeEl=mk('div','pno-judge');
  lanesWrap.appendChild(judgeEl);
  stage.appendChild(lanesWrap);

  var keys=mk('div','pno-keys');
  var keyEls=[],keyNoteEls=[];
  for(var ki=0;ki<3;ki++){
    (function(idx){
      var b=mk('button','pno-key pno-c'+idx);b.type='button';
      b.setAttribute('data-lane',String(idx));
      b.setAttribute('aria-keyshortcuts',(idx+1)+' Arrow'+(idx===0?'Left':(idx===1?'Down':'Right'))+' '+'ASD'.charAt(idx));
      if(idx<2)b.appendChild(mk('span','pno-bk'));
      b.appendChild(mk('span','pno-knum',String(idx+1)));
      var noteEl=mk('span','pno-knote',SETS[0].notes[idx].n);
      b.appendChild(noteEl);
      b.appendChild(mk('span','pno-kpos',POSN[idx]));
      b.addEventListener('click',function(){onLaneTap(idx);},false);
      keys.appendChild(b);
      keyEls.push(b);keyNoteEls.push(noteEl);
    })(ki);
  }

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(hint);card.appendChild(stage);card.appendChild(keys);
  rootEl.appendChild(card);
  container.appendChild(rootEl);

  /* ── 레인 세트(건반 라벨·aria 갱신) ── */
  function applySet(idx){
    curSet=idx;
    for(var i=0;i<3;i++){
      var n=SETS[idx].notes[i];
      keyNoteEls[i].textContent=n.n;
      keyEls[i].setAttribute('aria-label',(i+1)+'번 레인, '+n.n);
      keyEls[i].setAttribute('data-note',n.n);
    }
    rootEl.setAttribute('data-set',SETS[idx].key);
  }

  /* ── 판정선 좌표 측정 ── */
  function measure(){
    try{
      var r=lanesWrap.getBoundingClientRect?lanesWrap.getBoundingClientRect():null;
      var rr=rail.getBoundingClientRect?rail.getBoundingClientRect():null;
      if(r&&rr&&r.height>0){laneH=r.height;railCenter=(rr.top+rr.height/2)-r.top;}
      else{var h=lanesWrap.clientHeight||stage.clientHeight||420;laneH=h;railCenter=h*0.82;}
    }catch(e){laneH=laneH||420;railCenter=laneH*0.82;}
    if(!(railCenter>0)||!isFinite(railCenter)){laneH=laneH||420;railCenter=laneH*0.82;}
  }
  function onResize(){measure();}

  /* ── 사운드(Web Audio 피아노 합성) ── */
  function ac(){
    if(muted)return null;
    if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;try{actx=new AC();}catch(e){actx=null;return null;}}
    if(actx.state==='suspended'&&actx.resume){try{actx.resume();}catch(e){}}
    return actx;
  }
  function tone(freq,durMs,type,vol,delayMs,endFreq){
    var c=ac();if(!c)return;
    try{
      var t0=c.currentTime+(delayMs||0)/1000,d=durMs/1000;
      var o=c.createOscillator(),g=c.createGain();
      o.type=type||'sine';o.frequency.setValueAtTime(freq,t0);
      if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
      g.gain.setValueAtTime(0.0001,t0);
      g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.008);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
      o.connect(g);g.connect(c.destination);
      o.start(t0);o.stop(t0+d+0.03);
    }catch(e){}
  }
  /* sine + 2배음 triangle(0.25) · attack 8ms · 감쇠 0.4s · PERFECT 옥타브 반짝 80ms */
  function playNote(freq,sparkle){
    var c=ac();if(!c)return;
    try{
      var t0=c.currentTime;
      var defs=[['sine',freq,0.15],['triangle',freq*2,0.0375]];
      for(var i=0;i<defs.length;i++){
        var o=c.createOscillator(),g=c.createGain();
        o.type=defs[i][0];o.frequency.setValueAtTime(defs[i][1],t0);
        g.gain.setValueAtTime(0.0001,t0);
        g.gain.exponentialRampToValueAtTime(defs[i][2],t0+0.008);
        g.gain.exponentialRampToValueAtTime(0.0001,t0+0.4);
        o.connect(g);g.connect(c.destination);
        o.start(t0);o.stop(t0+0.44);
      }
      if(sparkle){
        var o2=c.createOscillator(),g2=c.createGain();
        o2.type='sine';o2.frequency.setValueAtTime(freq*2,t0);
        g2.gain.setValueAtTime(0.0001,t0);
        g2.gain.exponentialRampToValueAtTime(0.055,t0+0.008);
        g2.gain.exponentialRampToValueAtTime(0.0001,t0+0.08);
        o2.connect(g2);g2.connect(c.destination);
        o2.start(t0);o2.stop(t0+0.09);
      }
    }catch(e){}
  }
  function sMiss(){tone(180,150,'triangle',0.13,0,120);}
  function sEmpty(){tone(300,22,'triangle',0.03,0);}
  function sFinish(){tone(523.25,120,'sine',0.09,0);tone(659.25,120,'sine',0.09,95);tone(783.99,180,'sine',0.09,190);}
  function cA(){if(actx){try{actx.close();}catch(e){}actx=null;}}

  /* ── HUD·표시 ── */
  function updateHud(){
    chScore.val.textContent=String(baseScore);
    chCombo.val.textContent=String(combo);
    chHit.val.textContent=String(perfect+good);
  }
  function showJudge(main,cls,mark,gain){
    if(judgeTimer){cancelT(judgeTimer);judgeTimer=0;}
    clear(judgeEl);
    judgeEl.className='pno-judge';
    judgeEl.appendChild(mk('span','pno-jtxt',main));
    judgeEl.appendChild(mk('span','pno-jmark',mark));
    if(gain)judgeEl.appendChild(mk('span','pno-jgain',gain));
    void judgeEl.offsetWidth;
    judgeEl.className='pno-judge pno-judge-on '+cls;
    judgeTimer=later(function(){judgeEl.className='pno-judge';judgeTimer=0;},360);
  }
  function lanePulse(lane){
    var ln=laneEls[lane];
    if(laneTimers[lane]){cancelT(laneTimers[lane]);laneTimers[lane]=0;}
    ln.classList.remove('pno-lane-hit');
    if(reduceMotion)return;
    void ln.offsetWidth;
    ln.classList.add('pno-lane-hit');
    laneTimers[lane]=later(function(){ln.classList.remove('pno-lane-hit');laneTimers[lane]=0;},230);
  }
  function pressKey(lane){
    var b=keyEls[lane];
    if(keyTimers[lane]){cancelT(keyTimers[lane]);keyTimers[lane]=0;}
    b.classList.add('pno-key-down');
    keyTimers[lane]=later(function(){b.classList.remove('pno-key-down');keyTimers[lane]=0;},120);
  }
  function sparkBurst(lane,isPerfect){
    if(reduceMotion)return;
    var ln=laneEls[lane];
    var fl=mk('span','pno-flash');fl.style.top=railCenter.toFixed(0)+'px';ln.appendChild(fl);
    later(function(){if(fl.parentNode)fl.parentNode.removeChild(fl);},330);
    var n=isPerfect?7:4;
    for(var i=0;i<n;i++){
      var sp=mk('span','pno-spark'+(isPerfect?'':' pno-spark-good'),isPerfect?'✦':'✧');
      var ang=(-90+(i-(n-1)/2)*(isPerfect?26:30)+(Math.random()*14-7))*Math.PI/180;
      var dist=(isPerfect?34:24)+Math.random()*16;
      sp.style.left=(50+(Math.random()*16-8)).toFixed(1)+'%';
      sp.style.top=railCenter.toFixed(0)+'px';
      sp.style.setProperty('--pno-dx',Math.round(Math.cos(ang)*dist)+'px');
      sp.style.setProperty('--pno-dy',Math.round(Math.sin(ang)*dist)+'px');
      ln.appendChild(sp);
      (function(el){later(function(){if(el.parentNode)el.parentNode.removeChild(el);},470);})(sp);
    }
  }

  /* ── 모티프·스케줄·타일 ── */
  function fillBag(){
    bag=[0,1,2,3,4,5,6,7];
    for(var i=bag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=bag[i];bag[i]=bag[j];bag[j]=t;}
    bagPos=0;
  }
  function nextMotif(){
    if(bagPos>=bag.length)fillBag();
    var idx=bag[bagPos++];
    if(idx===lastMotifIdx){
      if(bagPos<bag.length){var t=bag[bagPos];bag[bagPos]=idx;idx=t;}
      else{idx=(idx+1)%8;}
    }
    lastMotifIdx=idx;
    return idx;
  }
  function placeTile(tl,now){
    var p=(now-tl.spawnAt)/fallMs;if(p<0)p=0;
    var y=-tl.h+p*(railCenter+tl.h/2);
    tl.el.style.transform='translate3d(0,'+y.toFixed(1)+'px,0)';
  }
  function spawnTile(lane,spawnAt,arriveAt){
    tiles++;
    var note=SETS[curSet].notes[lane];
    var el=mk('div','pno-tile pno-c'+lane);
    el.setAttribute('data-lane',String(lane));
    el.setAttribute('data-note',note.n);
    el.setAttribute('data-arr',String(Math.round(arriveAt-startedAt)));
    el.setAttribute('aria-hidden','true');
    el.appendChild(noteSvg('pno-note',INK));
    el.appendChild(mk('span','pno-tnote',note.n));
    el.appendChild(mk('span','pno-tnum',String(lane+1)));
    laneEls[lane].appendChild(el);
    var h=0;try{h=el.offsetHeight||0;}catch(e){}
    if(!h||h<20)h=58;
    var tl={lane:lane,el:el,spawnAt:spawnAt,arriveAt:arriveAt,freq:note.f,name:note.n,h:h,resolved:false};
    tilesInFlight.push(tl);
    placeTile(tl,nowT());
    return tl;
  }
  function removeFromFlight(tl){
    var idx=tilesInFlight.indexOf(tl);
    if(idx>=0)tilesInFlight.splice(idx,1);
  }

  function tick(){
    rafId=0;
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(!(railCenter>0))measure();
    var nowRel=now-startedAt;
    var guard=0;
    while(nextSchedRel!==null&&nowRel>=nextSchedRel&&guard<64){
      guard++;
      if(nextSchedRel+fallMs+MISS_GAP_MS>dur){nextSchedRel=null;break;}
      if(needMotif){
        var setIdx=altSets?(motifsPlayed%2):0;
        if(setIdx!==curSet)applySet(setIdx);
        curMotif={lanes:MOTIFS[nextMotif()],pos:0};
        needMotif=false;
      }
      var lane=curMotif.lanes[curMotif.pos++];
      spawnTile(lane,startedAt+nextSchedRel,startedAt+nextSchedRel+fallMs);
      if(curMotif.pos>=curMotif.lanes.length){
        needMotif=true;motifsPlayed++;
        nextSchedRel=nextSchedRel+(altSets?Math.max(intervalMs,fallMs+MISS_GAP_MS):intervalMs);
      }else{
        nextSchedRel=nextSchedRel+intervalMs;
      }
    }
    for(var i=tilesInFlight.length-1;i>=0;i--){
      var tl=tilesInFlight[i];
      if(tl.resolved)continue;
      placeTile(tl,now);
      if(now>=tl.arriveAt+GOOD_MS+1)judgeMiss(tl);
    }
    var left=Math.max(0,endAt-now);
    barFill.style.width=(left/dur*100).toFixed(2)+'%';
    rafId=raf(tick);
  }

  /* ── 판정 ── */
  function judgePerfect(tl){
    if(tl.resolved)return;
    tl.resolved=true;removeFromFlight(tl);
    combo++;if(combo>maxCombo)maxCombo=combo;
    var gain=100+Math.min(combo-1,10)*20;
    baseScore+=gain;perfect++;
    playNote(tl.freq,true);
    showJudge('PERFECT','pno-j-perfect','✓','+'+gain);
    lanePulse(tl.lane);
    sparkBurst(tl.lane,true);
    tl.el.classList.add('pno-tile-hit');
    var el=tl.el;later(function(){if(el.parentNode)el.parentNode.removeChild(el);},HIT_FADE_MS+20);
    updateHud();
  }
  function judgeGood(tl){
    if(tl.resolved)return;
    tl.resolved=true;removeFromFlight(tl);
    baseScore+=60;good++;
    playNote(tl.freq,false);
    showJudge('GOOD','pno-j-good','✓','+60');
    lanePulse(tl.lane);
    sparkBurst(tl.lane,false);
    tl.el.classList.add('pno-tile-hit');
    var el=tl.el;later(function(){if(el.parentNode)el.parentNode.removeChild(el);},HIT_FADE_MS+20);
    updateHud();
  }
  function judgeMiss(tl){
    if(tl.resolved)return;
    tl.resolved=true;removeFromFlight(tl);
    misses++;combo=0;
    sMiss();
    showJudge('MISS','pno-j-miss','✕','');
    tl.el.classList.add('pno-tile-miss');
    var el=tl.el;later(function(){if(el.parentNode)el.parentNode.removeChild(el);},170);
    updateHud();
  }
  function onLaneTap(lane){
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(!muted)ac();
    pressKey(lane);
    var best=null,bestAbs=Infinity;
    for(var i=0;i<tilesInFlight.length;i++){
      var tl=tilesInFlight[i];
      if(tl.resolved||tl.lane!==lane)continue;
      var ad=Math.abs(now-tl.arriveAt);
      if(ad<=GOOD_MS&&ad<bestAbs){best=tl;bestAbs=ad;}
    }
    if(!best){sEmpty();return;}
    if(bestAbs<=PERFECT_MS)judgePerfect(best);else judgeGood(best);
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(rate){return rate>=0.06?'gold':rate>=0.03?'silver':'none';}
  function statO(){
    var rate=boosterRateFor(perfect+good);
    return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),tiles:tiles,perfect:perfect,good:good,misses:misses,maxCombo:maxCombo,durationMs:dur};
  }
  function clearBoard(){
    for(var i=tilesInFlight.length-1;i>=0;i--){var tl=tilesInFlight[i];if(tl.el&&tl.el.parentNode)tl.el.parentNode.removeChild(tl.el);tl.resolved=true;}
    tilesInFlight=[];
    for(var l=0;l<3;l++){
      var ln=laneEls[l];
      var extra=ln.querySelectorAll('.pno-tile,.pno-spark,.pno-flash');
      for(var q=extra.length-1;q>=0;q--)if(extra[q].parentNode)extra[q].parentNode.removeChild(extra[q]);
      ln.classList.remove('pno-lane-hit');
    }
    if(judgeEl){judgeEl.className='pno-judge';clear(judgeEl);}
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','pno-over');
    var res=mk('div','pno-res');res.setAttribute('role','status');
    res.appendChild(mk('div','pno-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','pno-rscore',finalScore+'점'));
    res.appendChild(mk('div','pno-rbadge'+(rate>0?'':' pno-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','pno-rsum',finalScore+'점 · PERFECT '+perfect+' · GOOD '+good+' · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','pno-rnote','부스터 기준('+secLabel(dur)+'): 성공 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','pno-rdet','음표 '+tiles+'개 · 성공 '+(perfect+good)+'개 · 놓침 '+misses+'개'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    clearBoard();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterRateFor(perfect+good);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    barFill.style.width='0%';
    sFinish();
    if(!closeTimer)closeTimer=setTimeout(function(){closeTimer=0;cA();},800);
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[piano-drop] onFinish error:',err);}}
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
    if(closeTimer){clearTimeout(closeTimer);closeTimer=0;}
    clearTimers();
    detach();cA();
    if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow(),rate=boosterRateFor(perfect+good);
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      tiles:tiles,perfect:perfect,good:good,misses:misses,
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
    var idx=-1,k=e.key,cd=e.code||'';
    if(typeof k==='string'){
      if(k==='1')idx=0;else if(k==='2')idx=1;else if(k==='3')idx=2;
      else if(k==='a'||k==='A')idx=0;else if(k==='s'||k==='S')idx=1;else if(k==='d'||k==='D')idx=2;
      else if(k==='ArrowLeft')idx=0;else if(k==='ArrowDown')idx=1;else if(k==='ArrowRight')idx=2;
    }
    if(idx<0){var m=/^Numpad([1-3])$/.exec(cd);if(m)idx=parseInt(m[1],10)-1;}
    if(idx<0)return;
    if(e.preventDefault)e.preventDefault();
    onLaneTap(idx);
  }
  function detach(){
    document.removeEventListener('keydown',onKey,false);
    if(root.removeEventListener)root.removeEventListener('resize',onResize,false);
  }

  /* ── 시작 ── */
  applySet(0);
  muteBtn.addEventListener('click',onMute,false);
  document.addEventListener('keydown',onKey,false);
  if(root.addEventListener)root.addEventListener('resize',onResize,false);
  measure();
  fillBag();
  startedAt=nowT();
  endAt=startedAt+dur;
  updateHud();
  rafId=raf(tick);
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var PianoDropAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.PianoDropGame=PianoDropAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=PianoDropAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
