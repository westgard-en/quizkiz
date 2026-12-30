'use strict';
/*!
 * 🧠 메모리 게임 (mini-pair · v3.8.0 3×3 4쌍 · 가운데 깔끔한 빈칸 · 무한 라운드) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.MiniPairGame = { id:'mini-pair', name:'🧠 메모리 게임', emoji:'🧠', start } (+ CommonJS module.exports)
 * start(container, { durationMs:10000, onFinish(score, stats) }) → { stop(), destroy(), getState() } · 비DOM warn+no-op · 비유효 durationMs→10000
 * · 자연 종료 onFinish 1회(stop/destroy 0회) · destroy()는 루트 DOM 제거 · stats={score,baseScore,boosterRate,boosterTier,pairsFound,boardsCleared,misses,maxCombo,durationMs}
 * · 부스터(10초): 6쌍↑ +6% / 3~5 +3% / 2↓ +0% · 30·60초는 ×3·×6 반올림(최소 1) · score=round(baseScore×(1+boosterRate))
 * · 테마: 카페 원목 보드게임 테이블(월넛 보드·엠보싱 다이아 뒷면·크림 앞면) + 오리지널 인라인 SVG 스티커 8종(딸기·복숭아·고양이·토끼·연필·지우개·물고기·자동차)
 * · 흐름: 1판 3×2(3쌍) → 1.0초 공개(잠금) → 220ms 플립 → 1.25초 입력 · 같은 짝 +100+min(콤보-1,10)×20 · 다른 짝 실수+1·0.35초 뒤 되뒤집힘
 *   보드 클리어 +200·250ms → 다음 판 3×3(4쌍, 가운데 칸은 빈칸) · 시간 0 종료 오버레이+onFinish 1회 · 30/60초는 공개 0.8/0.65초·되돌림 0.28초 단축
 * · v3.8.0: 3×3 가운데 보너스 별 와일드카드 제거 → 깔끔한 빈칸(비상호작용) · 4쌍을 다 맞히면 곧바로 다음 라운드
 * · 조작: 탭/클릭·숫자키 1~8·Tab+Enter · 사운드 Web Audio(뒤집힘·성공·실패·클리어) · 음소거(aria-pressed) · reduced-motion 시 플립 즉시
 */
(function(root){
'use strict';
var GID='mini-pair',GNAME='🧠 메모리 게임',GEMO='🧠';
var SATTR='data-qk-style',SVALUE='mini-pair',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000;
var REVEAL_MS=1000,FLIP_MS=220,INPUT_GAP_MS=30,MISMATCH_MS=350,MATCH_FLASH_MS=200,CLEAR_MS=250;
var BASE_PAIR=100,COMBO_STEP=20,COMBO_CAP=11,CLEAR_BONUS=200;
var CREAM='#FFF8E7';
var STICKERS=[
{name:'딸기',draw:drawStrawberry},
{name:'복숭아',draw:drawPeach},
{name:'고양이',draw:drawCat},
{name:'토끼',draw:drawRabbit},
{name:'연필',draw:drawPencil},
{name:'지우개',draw:drawEraser},
{name:'물고기',draw:drawFish},
{name:'자동차',draw:drawCar}
];

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function fp(g,d,fill,w){sc(g,'path',{d:d,fill:fill,stroke:CREAM,'stroke-width':w||3.4,'stroke-linejoin':'round','stroke-linecap':'round'});}
function ln(g,d,stroke,w,op){sc(g,'path',{d:d,fill:'none',stroke:stroke,'stroke-width':w||2.4,'stroke-linecap':'round',opacity:op});}
function el(g,cx,cy,rx,ry,fill,op){sc(g,'ellipse',{cx:cx,cy:cy,rx:rx,ry:ry,fill:fill,opacity:op});}
function ci(g,cx,cy,r,fill,op){sc(g,'circle',{cx:cx,cy:cy,r:r,fill:fill,opacity:op});}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function randInt(n){return Math.floor(Math.random()*n);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||node.isContentEditable===true;}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}

/* ==== 오리지널 인라인 SVG 아트: 카드 뒷면(엠보싱)·앞면 스티커 8종 ==== */
function drawStar(g){
var pts=[];
for(var i=0;i<10;i++){var ang=Math.PI*i/5-Math.PI/2,rad=(i%2===0)?40:18;pts.push((50+Math.cos(ang)*rad).toFixed(1)+','+(50+Math.sin(ang)*rad).toFixed(1));}
sc(g,'polygon',{points:pts.join(' '),fill:'#FFD84D',stroke:'#E0A51F','stroke-width':4,'stroke-linejoin':'round'});
ci(g,43,40,4,'#FFF7CC',0.9);ci(g,58,55,2.6,'#FFF7CC',0.8);
}
function drawStrawberry(g){
fp(g,'M50 28 C66 28 80 40 78 56 C76 72 62 86 50 92 C38 86 24 72 22 56 C20 40 34 28 50 28 Z','#E63946');
var sd=[[38,46],[50,42],[62,46],[32,58],[44,56],[56,56],[68,58],[40,70],[60,70],[50,82]];
for(var i=0;i<sd.length;i++)el(g,sd[i][0],sd[i][1],1.8,2.6,'#FFE9A8');
ln(g,'M33 45 Q29 52 31 60','#FFB3B8',3,0.85);
fp(g,'M50 30 C44 18 34 12 24 14 C30 22 36 26 44 30 C36 30 26 34 22 40 C32 43 42 38 50 32 C58 38 68 43 78 40 C74 34 64 30 56 30 C64 26 70 22 76 14 C66 12 56 18 50 30 Z','#4E9A55',3);
ln(g,'M50 28 L50 15','#3C7A42',4.4);
}
function drawPeach(g){
fp(g,'M50 32 C41 20 21 24 18 46 C16 66 34 82 50 90 C66 82 84 66 82 46 C80 24 60 20 50 32 Z','#FF9F68');
ln(g,'M50 32 C46 48 46 70 50 89','#E07B42',3);
ln(g,'M27 44 Q25 54 31 64','#FFD3B0',3.4,0.9);
el(g,66,56,4,7,'#FFB88A',0.8);
fp(g,'M50 33 C52 23 60 15 73 12 C71 23 63 31 50 33 Z','#4E9A55',3);
ln(g,'M50 33 Q50 25 53 20','#3C7A42',3);
}
function drawCat(g){
fp(g,'M19 46 L15 11 L44 29 Z','#D9822B');
fp(g,'M81 46 L85 11 L56 29 Z','#D9822B');
sc(g,'path',{d:'M25 37 L23 20 L36 30 Z',fill:'#FFC79A'});
sc(g,'path',{d:'M75 37 L77 20 L64 30 Z',fill:'#FFC79A'});
sc(g,'ellipse',{cx:50,cy:58,rx:32,ry:28,fill:'#D9822B',stroke:CREAM,'stroke-width':3.4});
ln(g,'M38 44 Q44 40 50 44 Q56 40 62 44','#B4651A',3);
el(g,38,55,4.2,5.4,'#3B2A1E');el(g,62,55,4.2,5.4,'#3B2A1E');
ci(g,39.4,53,1.4,'#FFF8E7');ci(g,63.4,53,1.4,'#FFF8E7');
sc(g,'path',{d:'M46 64 L54 64 L50 69 Z',fill:'#3B2A1E'});
ln(g,'M50 69 Q46 75 42 73 M50 69 Q54 75 58 73','#3B2A1E',2.2);
ln(g,'M22 60 L8 56 M22 66 L8 68 M78 60 L92 56 M78 66 L92 68','#3B2A1E',2.2,0.75);
el(g,30,66,4.5,2.8,'#FFB88A',0.8);el(g,70,66,4.5,2.8,'#FFB88A',0.8);
}
function drawRabbit(g){
sc(g,'ellipse',{cx:37,cy:29,rx:9.5,ry:24,fill:'#B48EAD',stroke:CREAM,'stroke-width':3.4});
sc(g,'ellipse',{cx:63,cy:29,rx:9.5,ry:24,fill:'#B48EAD',stroke:CREAM,'stroke-width':3.4});
el(g,37,30,4.4,15,'#E7D2E4');el(g,63,30,4.4,15,'#E7D2E4');
sc(g,'ellipse',{cx:50,cy:68,rx:28,ry:24,fill:'#B48EAD',stroke:CREAM,'stroke-width':3.4});
ci(g,39,64,3.8,'#3B2A1E');ci(g,61,64,3.8,'#3B2A1E');
ci(g,40.3,62.7,1.2,'#FFF8E7');ci(g,62.3,62.7,1.2,'#FFF8E7');
sc(g,'path',{d:'M46 73 L54 73 L50 78 Z',fill:'#F7A8B8'});
sc(g,'rect',{x:47.4,y:78,width:2.4,height:4.2,rx:0.8,fill:'#FFF8E7',stroke:'#D2B4CC','stroke-width':0.8});
sc(g,'rect',{x:50.2,y:78,width:2.4,height:4.2,rx:0.8,fill:'#FFF8E7',stroke:'#D2B4CC','stroke-width':0.8});
el(g,31,73,4.2,2.8,'#F7C6E0',0.9);el(g,69,73,4.2,2.8,'#F7C6E0',0.9);
ln(g,'M28 72 L12 70 M28 76 L13 79 M72 72 L88 70 M72 76 L87 79','#6B4A6A',2,0.7);
}
function drawPencil(g){
var p=sc(g,'g',{transform:'rotate(-40 50 50)'});
sc(p,'rect',{x:10,y:40,width:15,height:20,rx:4,fill:'#F28B82',stroke:CREAM,'stroke-width':3});
sc(p,'rect',{x:25,y:40,width:8,height:20,fill:'#C9D1DC',stroke:CREAM,'stroke-width':2.6});
sc(p,'rect',{x:33,y:40,width:39,height:20,fill:'#F4C430',stroke:CREAM,'stroke-width':3});
sc(p,'polygon',{points:'72,40 93,50 72,60',fill:'#F1D9A8',stroke:CREAM,'stroke-width':3,'stroke-linejoin':'round'});
sc(p,'polygon',{points:'85,47 93,50 85,53',fill:'#3B2A1E'});
sc(p,'rect',{x:33,y:44.6,width:39,height:3.2,fill:'#FFE27A'});
sc(p,'rect',{x:33,y:52.2,width:39,height:3.2,fill:'#E0A800',opacity:'0.75'});
ln(p,'M38 49.5 H66','#B98A00',1.6,0.55);
}
function drawEraser(g){
var p=sc(g,'g',{transform:'rotate(-16 50 50)'});
sc(p,'rect',{x:13,y:32,width:74,height:36,rx:9,fill:'#4FA3D1',stroke:CREAM,'stroke-width':3.4});
sc(p,'rect',{x:46,y:32,width:25,height:36,fill:'#E8F1F8',stroke:CREAM,'stroke-width':2.8});
ln(p,'M46 43 H71 M46 57 H71','#9FB6C9',2);
ln(p,'M21 39 Q29 35 40 37','#BFE4F7',3);
ci(p,77,41,2.6,'#FFF8E7',0.85);
ln(p,'M16 61 Q20 64 26 64','#2C7DA8',2.4,0.7);
}
function drawFish(g){
sc(g,'polygon',{points:'70,50 93,31 93,69',fill:'#238276',stroke:CREAM,'stroke-width':3.4,'stroke-linejoin':'round'});
fp(g,'M9 50 C21 28 48 24 66 36 C74 41 78 46 78 50 C78 54 74 59 66 64 C48 76 21 72 9 50 Z','#2E9E8F');
sc(g,'path',{d:'M42 30 Q52 17 61 32 Z',fill:'#238276',stroke:CREAM,'stroke-width':2.8,'stroke-linejoin':'round'});
sc(g,'path',{d:'M43 70 Q52 81 59 68 Z',fill:'#238276',stroke:CREAM,'stroke-width':2.8,'stroke-linejoin':'round'});
ci(g,27,46,6.6,'#FFF8E7');ci(g,26,46,3.1,'#3B2A1E');ci(g,27.3,44.7,1,'#FFF8E7');
ln(g,'M38 38 Q32 50 38 62','#1C6F66',2.6);
ln(g,'M47 45 Q51 50 47 55 M55 43 Q59 50 55 57 M63 45 Q67 50 63 55','#8ADCCF',2.2);
sc(g,'circle',{cx:12,cy:30,r:4.2,fill:'none',stroke:'#BFE7E2','stroke-width':2.4});
sc(g,'circle',{cx:20,cy:20,r:2.6,fill:'none',stroke:'#BFE7E2','stroke-width':2});
}
function drawCar(g){
fp(g,'M8 67 L10 53 Q11 45 19 44 L32 43 L42 28 Q45 24 51 24 L67 24 Q73 24 76 30 L82 44 Q92 46 93 54 L94 64 Q94 70 88 70 L14 70 Q8 70 8 67 Z','#D64550');
fp(g,'M45 32 L52 32 L52 43 L35 43 Z','#BFE6F2',2.4);
fp(g,'M58 32 L66 32 Q70 33 72 38 L74 43 L58 43 Z','#BFE6F2',2.4);
ln(g,'M36 50 L88 50','#B33440',2.4);
sc(g,'circle',{cx:28,cy:68,r:10,fill:'#3B2A1E',stroke:CREAM,'stroke-width':3.4});
ci(g,28,68,4.2,'#EADBC8');
sc(g,'circle',{cx:74,cy:68,r:10,fill:'#3B2A1E',stroke:CREAM,'stroke-width':3.4});
ci(g,74,68,4.2,'#EADBC8');
sc(g,'circle',{cx:88,cy:57,r:4.4,fill:'#FFE27A',stroke:CREAM,'stroke-width':1.8});
ln(g,'M12 56 L18 56','#FFB3B8',2.6);
}
function buildSticker(i){var g=sv('svg',{class:'mp-stk',viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});STICKERS[i].draw(g);return g;}
function buildCardBack(){
var g=sv('svg',{class:'mp-backsvg',viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
sc(g,'rect',{x:0,y:0,width:100,height:100,fill:'#B0713E'});
sc(g,'rect',{x:5.5,y:5.5,width:89,height:89,rx:7,fill:'none',stroke:'#8C5527','stroke-width':2.4});
sc(g,'rect',{x:8,y:8,width:84,height:84,rx:5.5,fill:'none',stroke:'#D29A65','stroke-width':1,opacity:'0.7'});
var lat='M0 0 L100 100 M20 0 L100 80 M40 0 L100 60 M60 0 L100 40 M80 0 L100 20 M0 20 L80 100 M0 40 L60 100 M0 60 L40 100 M0 80 L20 100 M100 0 L0 100 M80 0 L0 80 M60 0 L0 60 M40 0 L0 40 M20 0 L0 20 M100 20 L20 100 M100 40 L40 100 M100 60 L60 100 M100 80 L80 100';
sc(g,'path',{d:lat,fill:'none',stroke:'#8C5527','stroke-width':1.5,opacity:'0.7'});
sc(g,'path',{d:lat,fill:'none',stroke:'#D29A65','stroke-width':0.6,opacity:'0.45',transform:'translate(0.8 0.8)'});
var cs=[[13,13],[87,13],[13,87],[87,87]];
for(var i=0;i<cs.length;i++){var x=cs[i][0],y=cs[i][1];sc(g,'path',{d:'M'+x+' '+(y-5)+' L'+(x+5)+' '+y+' L'+x+' '+(y+5)+' L'+(x-5)+' '+y+' Z',fill:'#8C5527'});sc(g,'circle',{cx:x,cy:y,r:1.6,fill:'#D29A65'});}
sc(g,'circle',{cx:47,cy:45,r:13.5,fill:'#A9683A',stroke:'#8C5527','stroke-width':4});
sc(g,'circle',{cx:47.8,cy:44.2,r:13.5,fill:'none',stroke:'#D29A65','stroke-width':1.1,opacity:'0.65'});
sc(g,'path',{d:'M57 55 L69 67',fill:'none',stroke:'#8C5527','stroke-width':6,'stroke-linecap':'round'});
sc(g,'path',{d:'M56.2 54.2 L68.2 66.2',fill:'none',stroke:'#D29A65','stroke-width':1.3,'stroke-linecap':'round',opacity:'0.6'});
sc(g,'path',{d:'M40 40 Q43 36 48 36',fill:'none',stroke:'#D9A472','stroke-width':2,'stroke-linecap':'round',opacity:'0.8'});
return g;
}
function buildBg(){
var g=sv('svg',{class:'mp-bgsvg',viewBox:'0 0 400 720',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
var gr=['M-10 38 Q90 18 200 42 T410 34','M-10 118 Q110 96 220 122 T410 110','M-10 248 Q100 226 210 250 T410 240','M-10 398 Q110 376 220 402 T410 390','M-10 538 Q100 516 215 542 T410 528','M-10 658 Q120 636 240 662 T410 650'];
for(var i=0;i<gr.length;i++)ln(g,gr[i],'#C6AC88',3,0.5);
sc(g,'rect',{x:34,y:72,width:332,height:574,rx:26,fill:'#DFCDB3',opacity:'0.55',stroke:'#C2A984','stroke-width':3});
sc(g,'rect',{x:44,y:82,width:312,height:554,rx:20,fill:'none',stroke:'#C2A984','stroke-width':1.8,'stroke-dasharray':'9 7',opacity:'0.85'});
sc(g,'circle',{cx:343,cy:116,r:27,fill:'none',stroke:'#B79C7A','stroke-width':4.5,opacity:'0.55'});
sc(g,'circle',{cx:343,cy:116,r:21,fill:'none',stroke:'#B79C7A','stroke-width':2,opacity:'0.35'});
ci(g,343,116,15,'#D9C3A5',0.35);
sc(g,'circle',{cx:48,cy:642,r:22,fill:'none',stroke:'#B79C7A','stroke-width':3.6,opacity:'0.5'});
sc(g,'circle',{cx:48,cy:642,r:16,fill:'none',stroke:'#B79C7A','stroke-width':1.8,opacity:'0.3'});
ci(g,308,148,3,'#B79C7A',0.45);ci(g,366,140,2.2,'#B79C7A',0.4);ci(g,66,608,2.4,'#B79C7A',0.4);ci(g,78,668,2.8,'#B79C7A',0.35);
return g;
}
function buildBoardGrain(){
var g=sv('svg',{class:'mp-boardgrain',viewBox:'0 0 400 260',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
var ls=['M-4 26 Q100 8 200 28 T404 22','M-4 78 Q90 60 200 80 T404 72','M-4 132 Q110 114 210 134 T404 126','M-4 188 Q100 170 220 190 T404 182','M-4 236 Q90 220 200 240 T404 232'];
for(var i=0;i<ls.length;i++)ln(g,ls[i],'#3F2412',3.2,0.5);
ln(g,'M-4 52 Q100 36 200 54 T404 48','#A06A3C',2.2,0.5);
ln(g,'M-4 160 Q100 144 210 162 T404 156','#A06A3C',2.2,0.45);
sc(g,'ellipse',{cx:300,cy:104,rx:14,ry:6,fill:'none',stroke:'#3F2412','stroke-width':2.4,opacity:'0.45'});
sc(g,'ellipse',{cx:300,cy:104,rx:6,ry:2.4,fill:'none',stroke:'#3F2412','stroke-width':1.8,opacity:'0.4'});
sc(g,'ellipse',{cx:88,cy:214,rx:11,ry:5,fill:'none',stroke:'#3F2412','stroke-width':2.2,opacity:'0.4'});
return g;
}

/* ==== CSS (전부 mp- 접두사 격리) ==== */
var CSS_TEXT=`.mp-root,.mp-root *,.mp-root *::before,.mp-root *::after{box-sizing:border-box}
.mp-root{--mpf:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.2vw,12px) clamp(6px,1.4vw,12px) calc(clamp(6px,1.2vw,12px) + env(safe-area-inset-bottom));color:#3B2A1E;line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:var(--mpf);background:linear-gradient(180deg,#EADBC8 0%,#E1CFB6 55%,#D9C3A5 100%)}
.mp-bgsvg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.mp-shell{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(5px,1vh,9px)}
@media (min-width:820px) and (max-width:1100px) and (orientation:landscape){.mp-shell{width:min(100%,560px)}}
.mp-hud{display:flex;flex-direction:column;gap:clamp(4px,.8vh,6px)}
.mp-hudrow{display:flex;align-items:center;gap:clamp(6px,1.5vw,10px)}
.mp-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.mp-lab{font-size:clamp(10px,1.5vh,12px);font-weight:800;color:#8A6A48}
.mp-scorev{font-size:clamp(22px,3.4vh,30px);font-weight:900;color:#3B2A1E;font-variant-numeric:tabular-nums}
.mp-combo{flex:0 0 auto;display:flex;align-items:baseline;gap:4px;padding:3px 10px 4px;border-radius:999px;background:linear-gradient(180deg,#F3E2CC,#E3C9A6);border:2px solid #fff;box-shadow:0 2px 0 #B98B5E}
.mp-combo .mp-lab{color:#6B4A06}
.mp-combov{font-size:clamp(15px,2.2vh,19px);font-weight:900;color:#4A3004;font-variant-numeric:tabular-nums}
.mp-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #fff;background:linear-gradient(180deg,#FFF8EC,#EBD9BF);box-shadow:0 2px 0 #B98B5E;font:inherit;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.mp-mute:focus-visible{outline:3px solid #3B2A1E;outline-offset:2px}
.mp-time{position:relative;height:12px;border-radius:999px;background:#EADBC6;box-shadow:inset 0 1px 2px #b98b5e66;overflow:hidden}
.mp-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#7BC67E,#F7C948 60%,#F28B82)}
.mp-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:clamp(38px,4.8vh,46px);padding:4px 8px 4px 13px;border-radius:999px;border:2px solid #D9A441;background:linear-gradient(180deg,#FFF3D6,#FFE7B0);box-shadow:inset 0 1px 0 #fff}
.mp-banner[data-state="play"]{background:linear-gradient(180deg,#EDF7E6,#D2ECCB);border-color:#7BBF7E}
.mp-banner[data-state="match"]{background:linear-gradient(180deg,#FFF0B8,#FFD76A);border-color:#E0A51F;animation:mp-bpop .24s ease}
.mp-banner[data-state="miss"]{background:linear-gradient(180deg,#FFE0DC,#FFC7C0);border-color:#E0705F;animation:mp-bshake .3s ease}
.mp-banner[data-state="clear"]{background:linear-gradient(180deg,#FFF6C8,#FFD84D);border-color:#D99A0E;animation:mp-bpop .26s ease}
.mp-btext{font-size:clamp(16px,2.5vh,21px);font-weight:900;white-space:nowrap}
.mp-banner[data-state="reveal"] .mp-btext::before{content:"👀 "}
.mp-banner[data-state="play"] .mp-btext::before{content:"🔍 "}
.mp-banner[data-state="match"] .mp-btext::before{content:"✨ "}
.mp-banner[data-state="miss"] .mp-btext::before{content:"💦 "}
.mp-banner[data-state="clear"] .mp-btext::before{content:"🎉 "}
.mp-chip{flex:0 0 auto;display:inline-flex;align-items:baseline;gap:2px;padding:3px 9px 4px;border-radius:999px;background:#fff;border:2px solid #B98B5E;font-size:clamp(10px,1.6vh,12px);font-weight:800;color:#8A6A48;white-space:nowrap}
.mp-chip b{font-size:1.15em;color:#6B4226;font-variant-numeric:tabular-nums}
.mp-board{position:relative;width:100%;padding:8px;border-radius:20px;border:3px solid #4E2E18;background:linear-gradient(155deg,#8B5A2B 0%,#6B4226 55%,#5A371E 100%);box-shadow:0 8px 18px #3B2A1E55,inset 0 1px 0 #B07B45,inset 0 -3px 0 #4A2C17;overflow:hidden}
.mp-boardgrain{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0;opacity:.75}
.mp-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.mp-grid[data-cols="4"]{grid-template-columns:repeat(4,1fr)}
.mp-card{position:relative;display:block;width:100%;min-width:72px;min-height:72px;aspect-ratio:112/104;padding:0;margin:0;border:0;background:none;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;perspective:620px;border-radius:14px}
.mp-blank{display:block;width:100%;min-width:72px;min-height:72px;aspect-ratio:112/104;border-radius:14px;background:rgba(255,248,231,.10);box-shadow:inset 0 0 0 2px rgba(255,248,231,.20);pointer-events:none}
.mp-grid[data-cols="4"] .mp-card{aspect-ratio:82/96}
.mp-card:focus-visible{outline:3px solid #FFE27A;outline-offset:2px}
.mp-inner{position:absolute;inset:0;display:block;border-radius:14px;transform-style:preserve-3d;transition:transform 220ms cubic-bezier(.45,.05,.25,1.15)}
.mp-card.mp-open .mp-inner{transform:rotateY(180deg)}
.mp-face{position:absolute;inset:0;display:block;border-radius:14px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 3px 0 #4A2C17,0 4px 9px #2E1A0C55}
.mp-back{background:#B0713E;border:2px solid #6B4226}
.mp-backsvg{display:block;width:100%;height:100%}
.mp-front{transform:rotateY(180deg);background:#FFF8E7;border:3px solid #E8D2B5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:5px 4px 4px}
.mp-stk{display:block;width:78%;height:74%;filter:drop-shadow(0 2px 2px #6B422633)}
.mp-stkname{font-size:clamp(9px,1.35vh,12px);font-weight:800;color:#6B4226;letter-spacing:-.02em;line-height:1.05;white-space:nowrap}
.mp-key{position:absolute;left:5px;top:5px;z-index:3;min-width:20px;padding:1px 5px 2px;border-radius:6px;background:#FFF8EC;border:2px solid #B98B5E;box-shadow:0 2px 0 #B98B5E;font-size:11px;font-weight:900;color:#6B4226;line-height:1;display:none;pointer-events:none}
@media (hover:hover) and (pointer:fine){.mp-key{display:block}}
.mp-card.mp-matched .mp-front{border-color:#7BBF7E;background:#FFFBE9;box-shadow:0 0 0 2px #7BBF7E inset,0 0 12px #FFE27A}
.mp-card.mp-flash .mp-front{animation:mp-flash .2s ease}
.mp-card.mp-wrong .mp-front{border-color:#E0705F;background:#FFEDE8}
.mp-card.mp-wrong{animation:mp-wshake .3s ease}
.mp-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden;border-radius:14px}
.mp-float{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(17px,2.6vh,23px);color:#fff;white-space:nowrap;text-shadow:0 2px 0 #3B2A1E,0 0 3px #3B2A1E;animation:mp-rise .68s ease-out forwards}
.mp-conf{position:absolute;width:9px;height:14px;border-radius:2px;animation:mp-conf .62s cubic-bezier(.2,.7,.3,1) forwards}
.mp-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto;background:#3B2A1E66;animation:mp-fade .22s ease both}
.mp-res{width:min(100%,330px);max-height:100%;overflow:auto;padding:clamp(14px,2.4vh,20px) clamp(14px,3.4vw,20px);border-radius:24px;border:3px solid #B98B5E;background:linear-gradient(180deg,#FFFDF7,#FFF0DA);box-shadow:0 14px 30px #3B2A1E55;text-align:center}
.mp-restitle{font-size:clamp(13px,2vh,16px);font-weight:800;color:#8A6A48}
.mp-resscore{margin-top:2px;font-size:clamp(36px,6.2vh,52px);font-weight:900;color:#3B2A1E;line-height:1.05;font-variant-numeric:tabular-nums}
.mp-resscore small{font-size:.45em;font-weight:900;color:#8A6A48;margin-left:2px}
.mp-ressum{margin-top:6px;font-size:clamp(11.5px,1.8vh,14px);font-weight:800;color:#3B2A1E}
.mp-resboost{display:inline-block;margin-top:8px;padding:4px 13px 5px;border-radius:999px;background:linear-gradient(180deg,#FFE9A8,#F7C948);color:#4A3004;font-weight:900;font-size:clamp(13px,2.1vh,17px);box-shadow:0 2px 0 #c9971f}
.mp-resboost.mp-none{background:#EFE2CF;color:#8A6A48;box-shadow:0 2px 0 #d3bd9e}
@keyframes mp-flash{0%{box-shadow:0 0 0 0 #FFE27A,0 0 0 #FFE27A}45%{box-shadow:0 0 0 4px #FFD84D,0 0 22px #FFE27A}100%{box-shadow:0 0 0 0 #FFE27A,0 0 0 #FFE27A}}
@keyframes mp-wshake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px) rotate(-.6deg)}40%{transform:translateX(5px) rotate(.6deg)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
@keyframes mp-bpop{0%{transform:scale(.94)}55%{transform:scale(1.03)}100%{transform:scale(1)}}
@keyframes mp-bshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
@keyframes mp-rise{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}20%{transform:translate(-50%,-64%) scale(1.12);opacity:1}100%{transform:translate(-50%,-140%) scale(1);opacity:0}}
@keyframes mp-conf{0%{transform:translate(-50%,-50%) rotate(0) scale(1);opacity:1}70%{opacity:1}100%{transform:translate(calc(-50% + var(--mp-dx)),calc(-50% + var(--mp-dy))) rotate(var(--mp-rt)) scale(.7);opacity:0}}
@keyframes mp-fade{0%{opacity:0}100%{opacity:1}}
@media (prefers-reduced-motion:reduce){.mp-inner{transition:none}.mp-card.mp-wrong{animation:none}.mp-card.mp-flash .mp-front{animation:none}.mp-banner[data-state="match"],.mp-banner[data-state="miss"],.mp-banner[data-state="clear"]{animation:none}.mp-float{animation:none;opacity:1}.mp-conf{display:none}.mp-over{animation:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,pairsFound:0,boardsCleared:0,misses:0,openCards:[],locked:false,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

/* ==== 규칙 도우미 ==== */
function boostTh(d){var s=d/10000;return{hi:Math.max(1,Math.round(6*s)),mid:Math.max(1,Math.round(3*s))};}
function boosterFor(p,d){var t=boostTh(d);return p>=t.hi?0.06:p>=t.mid?0.03:0;}
function tierFor(r){return r===0.06?'high':r===0.03?'mid':'none';}
function revealMs(d,bn){if(d>=60000){return bn>=6?650:(bn>=4?800:REVEAL_MS);}if(d>=30000){return bn>=4?800:REVEAL_MS;}return REVEAL_MS;}
function mismatchMs(d,bn){if(d>=30000&&bn>=4)return 280;return MISMATCH_MS;}

function buildDeck(pairsTotal){
var ids=[0,1,2,3,4,5,6,7],i,j,t,chosen,deck,p;
for(i=ids.length-1;i>0;i--){j=randInt(i+1);t=ids[i];ids[i]=ids[j];ids[j]=t;}
chosen=ids.slice(0,pairsTotal);
deck=[];
for(p=0;p<pairsTotal;p++){deck.push({pairId:p,sticker:chosen[p]});deck.push({pairId:p,sticker:chosen[p]});}
/* v3.8.0: 보너스 별 타일 제거 — 4쌍(8장)만 두고 3×3 가운데 칸은 깔끔한 빈칸 */
for(i=deck.length-1;i>0;i--){j=randInt(i+1);t=deck[i];deck[i]=deck[j];deck[j]=t;}
return deck;
}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[mini-pair] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var finished=false,stopped=false,destroyed=false,phase='init';
var baseScore=0,finalScore=0,combo=0,maxCombo=0,pairsFound=0,boardsCleared=0,misses=0;
var boardNo=0,pairsTotal=4,cols=3,matchedPairs=0;
var deck=null,cards=[],openCards=[],lockUntil=0;
var muted=false,userActed=false,actx=null,overEl=null;
var timers=new Set(),rafId=0,startedAt=0,fx=null;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','mp-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','init');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.appendChild(buildBg());
var shell=mk('div','mp-shell');

/* ── HUD: 점수 · 콤보 · 음소거 · 남은 시간 바 ── */
var hud=mk('div','mp-hud');
var hudrow=mk('div','mp-hudrow');
var scoreBox=mk('div','mp-score');
scoreBox.appendChild(mk('span','mp-lab','점수'));
var scoreV=mk('b','mp-scorev','0');
scoreBox.appendChild(scoreV);
var comboBox=mk('div','mp-combo');
comboBox.appendChild(mk('span','mp-lab','콤보'));
var comboV=mk('b','mp-combov','×0');
comboBox.appendChild(comboV);
var muteBtn=mk('button','mp-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(comboBox);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','mp-time');
var timeFill=mk('i','mp-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
shell.appendChild(hud);

/* ── 상태 배너 + 판/쌍 칩 ── */
var bannerBox=mk('div','mp-banner');
bannerBox.setAttribute('data-state','reveal');
var btext=mk('span','mp-btext','외워두세요!');
var chip=mk('span','mp-chip');
var chipV=mk('b','','3쌍');chip.appendChild(chipV);
chip.appendChild(mk('span','',' · '));
var chipB=mk('b','','판 1');chip.appendChild(chipB);
bannerBox.appendChild(btext);bannerBox.appendChild(chip);
shell.appendChild(bannerBox);

/* ── 월넛 보드 + 카드 그리드 ── */
var board=mk('div','mp-board');
board.appendChild(buildBoardGrain());
var grid=mk('div','mp-grid');
grid.setAttribute('data-cols','3');
board.appendChild(grid);
shell.appendChild(board);
rootEl.appendChild(shell);

/* ── 타이머 ── */
function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(runningNow())fn();},Math.max(0,ms));timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

/* ── 사운드(Web Audio) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){try{if(actx&&actx.close){var pr=actx.close();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){}actx=null;}
function tone(freq,off,d,type,vol){
if(muted||!userActed||!actx)return;
try{var t0=actx.currentTime+(off||0),o=actx.createOscillator(),g=actx.createGain();
o.type=type||'triangle';o.frequency.setValueAtTime(freq,t0);
g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(vol||0.12,t0+0.012);g.gain.exponentialRampToValueAtTime(0.0008,t0+(d||0.05));
o.connect(g);g.connect(actx.destination);o.start(t0);o.stop(t0+(d||0.05)+0.03);}catch(e){}
}
function sFlip(){tone(400,0,0.05,'triangle',0.10);}
function sMatch(){tone(523.25,0,0.09,'triangle',0.12);tone(659.25,0.08,0.15,'triangle',0.12);}
function sMiss(){tone(220,0,0.12,'triangle',0.12);}
function sClear(){tone(523.25,0,0.09,'triangle',0.12);tone(659.25,0.08,0.09,'triangle',0.12);tone(783.99,0.16,0.18,'triangle',0.13);}

/* ── HUD·배너 갱신 ── */
function updateHud(){scoreV.textContent=String(baseScore);comboV.textContent='×'+combo;}
function updateChip(){chipV.textContent=pairsTotal+'쌍';chipB.textContent='판 '+boardNo;}
function setBanner(st,txt){bannerBox.setAttribute('data-state',st);btext.textContent=txt;}

/* ── 카드 DOM·상태 ── */
function setCardAria(c){var st=STICKERS[c.sticker];c.el.setAttribute('aria-label',(c.idx+1)+'번 카드'+(c.state==='hidden'?'':' · '+st.name));}
function renderBoard(showAllFront){
clear(grid);
fx=mk('div','mp-fx');
grid.appendChild(fx);
grid.setAttribute('data-cols',String(cols));
grid.setAttribute('data-count',String(deck.length));
cards=[];
/* v3.8.0: 3×3 가운데(5번째 칸)는 보너스 별 없는 깔끔한 빈칸 — 4쌍(8장)을 다 맞히면 곧바로 다음 판 */
var blank=mk('span','mp-blank');
blank.setAttribute('aria-hidden','true');
blank.setAttribute('data-role','blank');
var frag=document.createDocumentFragment();
for(var i=0;i<deck.length;i++){
var dcd=deck[i],st=STICKERS[dcd.sticker];
var btn=mk('button','mp-card');
btn.type='button';
btn.setAttribute('data-idx',String(i));
var inner=mk('span','mp-inner');
var back=mk('span','mp-face mp-back');
back.appendChild(buildCardBack());
var front=mk('span','mp-face mp-front');
front.appendChild(buildSticker(dcd.sticker));
front.appendChild(mk('span','mp-stkname',st.name));
inner.appendChild(back);inner.appendChild(front);
btn.appendChild(inner);
btn.appendChild(mk('span','mp-key',String(i+1)));
var card={idx:i,pairId:dcd.pairId,sticker:dcd.sticker,state:'hidden',el:btn};
if(showAllFront){card.state='reveal';btn.classList.add('mp-open');btn.setAttribute('data-state','reveal');}
else btn.setAttribute('data-state','hidden');
setCardAria(card);
if(i===4)frag.appendChild(blank);
frag.appendChild(btn);
cards.push(card);
}
if(deck.length<5)frag.appendChild(blank);
grid.appendChild(frag);
}

/* ── 연출 ── */
function floatText(text,idx){
var f=mk('div','mp-float',text);
var x,y;
if(idx==null||!cards[idx]){x=grid.clientWidth/2;y=grid.clientHeight*0.42;}
else{var el8=cards[idx].el;x=el8.offsetLeft+el8.offsetWidth/2;y=el8.offsetTop+el8.offsetHeight/2;}
f.style.left=x+'px';f.style.top=y+'px';
if(fx)fx.appendChild(f);
setTimeout(function(){if(f&&f.parentNode)f.parentNode.removeChild(f);},700);
}
function burstConfetti(){
if(reduceMotion||!fx)return;
var cols=['#E63946','#FF9F68','#F4C430','#4FA3D1','#2E9E8F','#B48EAD','#FFF8E7'];
for(var i=0;i<16;i++){
var cf=mk('div','mp-conf');
cf.style.left=(18+Math.random()*64)+'%';
cf.style.top=(42+Math.random()*18)+'%';
cf.style.background=cols[i%cols.length];
cf.style.setProperty('--mp-dx',Math.round((Math.random()-0.5)*220)+'px');
cf.style.setProperty('--mp-dy',Math.round(-40-Math.random()*90)+'px');
cf.style.setProperty('--mp-rt',Math.round((Math.random()-0.5)*540)+'deg');
fx.appendChild(cf);
(function(node){setTimeout(function(){if(node.parentNode)node.parentNode.removeChild(node);},660);})(cf);
}
}

/* ── 판 시작: 앞면 공개 → 플립 → 입력 가능 ── */
function startBoard(n){
boardNo=n;pairsTotal=4;cols=3;matchedPairs=0;openCards=[];
deck=buildDeck(pairsTotal);
renderBoard(true);
var rms=revealMs(dur,n);
phase='reveal';
rootEl.setAttribute('data-phase','reveal');
rootEl.setAttribute('data-board',String(n));
setBanner('reveal','외워두세요!');
updateChip();updateHud();
lockUntil=nowT()+rms;
later(function(){
for(var k=0;k<cards.length;k++){
if(cards[k].state==='reveal'){cards[k].state='hidden';cards[k].el.classList.remove('mp-open');cards[k].el.setAttribute('data-state','hidden');setCardAria(cards[k]);}
}
phase='flip';
rootEl.setAttribute('data-phase','flip');
setBanner('play','짝을 찾아보세요!');
sFlip();
lockUntil=nowT()+FLIP_MS+INPUT_GAP_MS;
later(function(){if(phase==='flip'){phase='play';rootEl.setAttribute('data-phase','play');lockUntil=nowT();}},FLIP_MS+INPUT_GAP_MS);
},rms);
}

/* ── 선택·비교 ── */
function selectCard(idx){
if(!runningNow())return;
if(phase!=='play')return;
if(nowT()<lockUntil)return;
var c=cards[idx];
if(!c)return;
if(c.state!=='hidden')return;
if(openCards.length>=2)return;
c.state='open';
c.el.classList.add('mp-open');
c.el.setAttribute('data-state','open');
setCardAria(c);
openCards.push(idx);
sFlip();
if(openCards.length<2)return;
var a=cards[openCards[0]],b=cards[openCards[1]];
if(a.pairId===b.pairId)matchPair(a,b);else mismatchPair(a,b);
}
function matchPair(a,b){
combo+=1;
if(combo>maxCombo)maxCombo=combo;
var bonus=Math.min(combo-1,COMBO_CAP-1)*COMBO_STEP;
var gain=BASE_PAIR+bonus;
baseScore+=gain;pairsFound+=1;matchedPairs+=1;
a.state='matched';b.state='matched';
a.el.setAttribute('data-state','matched');b.el.setAttribute('data-state','matched');
a.el.classList.add('mp-matched','mp-flash');b.el.classList.add('mp-matched','mp-flash');
setCardAria(a);setCardAria(b);
openCards=[];
sMatch();updateHud();
floatText(`+${gain}`,b.idx);
later(function(){a.el.classList.remove('mp-flash');b.el.classList.remove('mp-flash');},MATCH_FLASH_MS);
if(matchedPairs>=pairsTotal){boardClear();return;}
setBanner('match','짝을 찾았어요!');
later(function(){if(phase==='play')setBanner('play','짝을 찾아보세요!');},480);
}
function mismatchPair(a,b){
misses+=1;combo=0;updateHud();
phase='mismatch';
rootEl.setAttribute('data-phase','mismatch');
a.el.classList.add('mp-wrong');b.el.classList.add('mp-wrong');
sMiss();
setBanner('miss','다른 짝이에요!');
var ms=mismatchMs(dur,boardNo);
lockUntil=nowT()+ms;
later(function(){
a.state='hidden';b.state='hidden';
a.el.classList.remove('mp-open','mp-wrong');b.el.classList.remove('mp-open','mp-wrong');
a.el.setAttribute('data-state','hidden');b.el.setAttribute('data-state','hidden');
setCardAria(a);setCardAria(b);
openCards=[];
if(phase==='mismatch'){phase='play';rootEl.setAttribute('data-phase','play');setBanner('play','짝을 찾아보세요!');lockUntil=nowT();}
},ms);
}
function boardClear(){
boardsCleared+=1;baseScore+=CLEAR_BONUS;updateHud();
phase='clear';
rootEl.setAttribute('data-phase','clear');
lockUntil=nowT()+CLEAR_MS;
setBanner('clear','보드 클리어! +200');
sClear();
floatText('+200',null);
burstConfetti();
later(function(){startBoard(boardNo+1);},CLEAR_MS);
}

/* ── 종료 오버레이 ── */
function statObject(rate){return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),pairsFound:pairsFound,boardsCleared:boardsCleared,misses:misses,maxCombo:maxCombo,durationMs:dur};}
function showResult(rate){
if(overEl)return;
overEl=mk('div','mp-over');
var rc=mk('div','mp-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','mp-restitle',GNAME+' 결과'));
var scEl=mk('div','mp-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','mp-ressum',pairsFound+'쌍 찾음 · '+boardsCleared+'판 클리어 · 최고 '+maxCombo+'콤보'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','mp-resboost'+(rate?'':' mp-none'),'부스터 +'+pct+'%'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
clearTimers();
if(rafId){caf(rafId);rafId=0;}
detach();
phase='finished';
rootEl.setAttribute('data-phase','finished');
timeFill.style.width='0%';
var rate=boosterFor(pairsFound,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
showResult(rate);
var st=statObject(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[mini-pair] onFinish error:',err);}}
}
function tick(){
rafId=0;
if(!runningNow())return;
var left=dur-(nowT()-startedAt);
if(left<=0){timeFill.style.width='0%';finish();return;}
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
rafId=raf(tick);
}

/* ── 정지·제거 ── */
function detach(){
document.removeEventListener('keydown',onKey,false);
grid.removeEventListener('click',onGridClick,false);
rootEl.removeEventListener('pointerdown',onUnlock,false);
muteBtn.removeEventListener('click',onMute,false);
muteBtn.removeEventListener('pointerdown',stopP,false);
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
clearTimers();
if(rafId){caf(rafId);rafId=0;}
detach();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
clearTimers();
if(rafId){caf(rafId);rafId=0;}
detach();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
cA();
phase='destroyed';
}
function getState(){
var live=runningNow(),rate=boosterFor(pairsFound,dur);
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,pairsFound:pairsFound,boardsCleared:boardsCleared,matchedPairs:matchedPairs,misses:misses,boardNo:boardNo,pairsTotal:pairsTotal,cols:cols,openCards:openCards.slice(),locked:live&&nowT()<lockUntil,boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted};
}

/* ── 입력 처리 ── */
function onUnlock(){if(destroyed)return;userActed=true;iA();}
function stopP(ev){ev.stopPropagation();}
function onGridClick(ev){
var t=ev.target;
while(t&&t!==grid&&!(t.classList&&t.classList.contains('mp-card')))t=t.parentNode;
if(!t||t===grid)return;
userActed=true;iA();
var idx=parseInt(t.getAttribute('data-idx'),10);
if(!isNaN(idx))selectCard(idx);
}
function onKey(ev){
if(ev.repeat)return;
if(ev.defaultPrevented)return;
if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
if(isType(ev.target))return;
var k=ev.key;
if(k&&k.length===1&&k>='1'&&k<='8'){
var idx=parseInt(k,10)-1;
if(idx>=0&&idx<cards.length){ev.preventDefault();userActed=true;iA();selectCard(idx);}
}
}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted){iA();sFlip();}
if(muteBtn.blur)muteBtn.blur();
}

container.appendChild(rootEl);
grid.addEventListener('click',onGridClick,false);
rootEl.addEventListener('pointerdown',onUnlock,false);
muteBtn.addEventListener('click',onMute,false);
muteBtn.addEventListener('pointerdown',stopP,false);
document.addEventListener('keydown',onKey,false);
updateHud();
startedAt=nowT();
startBoard(1);
rafId=raf(tick);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

/* 전역 등록 */
var MiniPairGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.MiniPairGame=MiniPairGame;
if(typeof module!=='undefined'&&module.exports)module.exports=MiniPairGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
