'use strict';
/*!
 * 🔄 한 바퀴 길 잇기! (pipe-turn) — Quizkiz 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.PipeTurnGame = { id:'pipe-turn', name:'🔄 한 바퀴 길 잇기!', emoji:'🔄', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000 · onFinish 자연 종료 시 정확히 1회
 *   (score, { score, baseScore, boosterRate, boosterTier, puzzles, solved, rotations, maxCombo, durationMs })
 *   · stop()/destroy() 는 onFinish 0회 · destroy() 는 루트 DOM 제거
 * · 판: 3×3 고정(후반에도 3×3). 수도꼭지(💧 물)→화분 새싹(🌱 새싹) 경로 프리셋 8종(물길 3~5칸) 순환.
 *   경로 안쪽 칸이 황동 관 타일(직선 ─│ · 굽힘 4종)이며 경로 밖 칸은 흐린 이끼 흙 타일.
 * · 회전: 관 타일 1탭 = 시계 방향 90°(120ms). 퍼즐 1은 관 1칸(1탭), 퍼즐 2는 2칸(각 1탭),
 *   퍼즐 3부터 2~3칸(칸당 1~2탭, 180° 포함 · 직선은 180°가 같은 모양이라 1탭만).
 *   시작 상태는 항상 1~3칸이 삐뚤어져 있고 이미 풀린 상태로 시작하지 않는다. 실수 페널티 없음(시간 손실만).
 * · 연결 판정: 모든 관 타일의 현재 연결 면이 목표(이전 칸·다음 칸)와 같아지면 그 탭 즉시 성공.
 *   성공 → 물 흐름 500ms + 「물길 연결!」 배지 → 전환(10초 500ms · 30초 420ms · 60초 360ms) → 다음 퍼즐.
 *   30초는 2번째 퍼즐부터 3칸(관 3개·물길 5칸) 프리셋, 60초는 5칸 경로 포함 프리셋 순환.
 * · 점수: 성공 +100 + (콤보−1)×20(콤보 가산 상한 콤보 11, 최대 +200). 실수 페널티 0.
 * · 부스터(10초 기준): 해결 4개↑ +6% / 2~3개 +3% / 1개↓ +0% (30초 기준 ×3, 60초 기준 ×6)
 *   · score = round(baseScore × (1 + boosterRate)), 원점수 0이면 0
 * · 조작: 관 타일 탭/클릭(히트 영역=타일 전체), PC Tab → Enter/Space(네이티브 button). 회전 잠금 중 입력 무시.
 * · Web Audio 합성(회전 톡+마찰 · 물 흐름 520→780Hz+방울 3음 · 성공 C5-E5-G5) + HUD 🔊/🔇(aria-pressed, 44×44)
 * · prefers-reduced-motion: reduce → 물 흐름 애니메이션·파티클 제거, 회전 0ms, 배지 즉시 표시(판정·점수 동일)
 * · 테마: 테라코타 화분 온실 — 유리창 햇살(#DFF2E3→#F4F7DC), 테라코타 #C96F4A, 황동 #C9A24B, 이끼 흙 #8FA67A,
 *   물 #5BB7E8, 잎 #8CC084, 잉크 #3E3324. 인라인 오리지널 SVG만 사용(외부 이미지·폰트·라이브러리 0).
 * · 보안: textContent·setAttribute만 사용. HTML 문자열 주입·동적 스크립트·외부 요청 없음.
 *   표준 SVG 네임스페이스 원문은 SVGNS 상수 1곳에서만 사용. CSS 클래스·키프레임 전부 pip- 접두사.
 */
(function(root){
'use strict';
var GID='pipe-turn',GNAME='🔄 한 바퀴 길 잇기!',GEMO='🔄';
var SATTR='data-qk-style',SVALUE='pipe-turn',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,READY_MS=200,FLOW_MS=500,COMBO_CAP=11,SCORE_BASE=100,COMBO_STEP=20;
var N=1,E=2,S=4,W=8,STRAIGHT_NS=5,STRAIGHT_EW=10;

/* ── 경로 프리셋 8종: 물길 3~5칸(수도꼭지 + 관 1~3 + 새싹). 칸 번호 0..8 = row*3+col ──
 * 0: 3칸·관1 (튜토리얼 고정)   1: 4칸·관2   2: 5칸·관3   3: 4칸·관2(굽힘2)
 * 4: 4칸·관2   5: 5칸·관3   6: 4칸·관2   7: 5칸·관3
 * 10초·60초: 퍼즐1=0, 퍼즐2부터 1→2→…→7 순환 / 30초: 퍼즐1=0, 퍼즐2부터 2→5→7 순환(3칸=관3) */
var PRESET_PATHS=[
[0,1,2],
[0,3,4,5],
[0,1,4,7,8],
[1,4,3,6],
[2,5,4,3],
[6,7,8,5,2],
[3,4,5,8],
[2,1,0,3,6]
];
function sideBetween(a,b){var d=b-a;return d===1?E:(d===-1?W:(d===3?S:N));}
function compilePath(path){
var n=path.length,i,pipes=[];
for(i=1;i<n-1;i++){
var prev=sideBetween(path[i],path[i-1]),next=sideBetween(path[i],path[i+1]),t=prev|next;
pipes.push({cell:path[i],target:t,bend:!(t===STRAIGHT_NS||t===STRAIGHT_EW)});
}
return{path:path,len:n,faucetCell:path[0],faucetOut:sideBetween(path[0],path[1]),sproutCell:path[n-1],sproutIn:sideBetween(path[n-1],path[n-2]),pipes:pipes};
}
var PRESETS=[];
(function(){for(var i=0;i<PRESET_PATHS.length;i++)PRESETS.push(compilePath(PRESET_PATHS[i]));})();

function transMs(dur){return dur>=60000?360:(dur>=30000?420:500);}
function boostTh(dur){return{hi:Math.max(1,Math.round(4*dur/10000)),mid:Math.max(1,Math.round(2*dur/10000))};}
function boosterFor(solved,dur){var t=boostTh(dur);return solved>=t.hi?0.06:(solved>=t.mid?0.03:0);}
function tierFor(r){return r===0.06?'high':(r===0.03?'mid':'none');}
function tierKo(r){return r===0.06?'상':(r===0.03?'중':'없음');}
/* v3.7.0: 8개 프리셋 × 회전(0/90/180/270) × 좌우 뒤집기 변형을 미리 만들어 두고
   Fisher-Yates 셔플 덱에서 뽑아요 — 매 판(덱 다 쓰면 다시 섞음) 순서가 랜덤하고 보드 모양도 달라져요 */
function transformPreset(pr,rot,flip){
function mapCell(c){
  var r=Math.floor(c/3),col=c%3,i,nc;
  if(flip)col=2-col;
  for(i=0;i<rot;i++){nc=2-r;r=col;col=nc;}
  return r*3+col;
}
function mapMask(m){
  if(flip)m=((m&(N|S))|((m&E)?W:0)|((m&W)?E:0));
  return rotMask(m,rot);
}
var path=pr.path.map(mapCell);
var pipes=pr.pipes.map(function(p){var t=mapMask(p.target);return{cell:mapCell(p.cell),target:t,bend:!(t===STRAIGHT_NS||t===STRAIGHT_EW)};});
return{path:path,len:pr.len,faucetCell:mapCell(pr.faucetCell),faucetOut:mapMask(pr.faucetOut),sproutCell:mapCell(pr.sproutCell),sproutIn:mapMask(pr.sproutIn),pipes:pipes};
}
var PRESET_VARIANTS=[],VARIANT_META=[];
(function(){
var seen={},p,r,f,v,sig;
for(p=0;p<PRESETS.length;p++){
  for(r=0;r<4;r++){
    for(f=0;f<2;f++){
      v=transformPreset(PRESETS[p],r,!!f);sig=JSON.stringify(v);
      if(seen[sig])continue;
      seen[sig]=1;PRESET_VARIANTS.push(v);VARIANT_META.push({base:p,rot:r,flip:!!f});
    }
  }
}
})();
var VARIANT_DECK=[],lastVariantIdx=-1;
function refillVariantDeck(){
var idxs=[],i,j,t,k;
for(i=0;i<PRESET_VARIANTS.length;i++)idxs.push(i);
for(i=idxs.length-1;i>0;i--){j=randInt(i+1);t=idxs[i];idxs[i]=idxs[j];idxs[j]=t;}
if(idxs.length>1&&idxs[0]===lastVariantIdx){k=idxs[0];idxs[0]=idxs[1];idxs[1]=k;}
VARIANT_DECK=idxs;
}
function pickPresetIndex(n,dur){
if(!VARIANT_DECK.length)refillVariantDeck();
lastVariantIdx=VARIANT_DECK.shift();
return lastVariantIdx;
}
function rotMask(m,r){for(var i=0;i<r;i++)m=((m<<1)|(m>>3))&15;return m;}

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function randInt(n){return Math.floor(Math.random()*n);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}

/* ── 인라인 SVG: 온실 유리창 + 햇살 + 수채화 잎사귀 ── */
function leaf(g,x,y,s,rot,op){
var gr=sc(g,'g',{transform:'translate('+x+' '+y+') rotate('+rot+') scale('+s+')',opacity:op||'1'});
sc(gr,'path',{d:'M0 0 C14 -18 38 -18 52 0 C36 16 12 16 0 0 Z',fill:'#8CC084',opacity:'0.72'});
sc(gr,'path',{d:'M3 0 C18 2 34 2 49 0',fill:'none',stroke:'#5E9459','stroke-width':2,opacity:'0.55'});
sc(gr,'path',{d:'M9 -6 C22 -14 35 -12 45 -4',fill:'none',stroke:'#5E9459','stroke-width':1.4,opacity:'0.4'});
sc(gr,'path',{d:'M8 -24 C22 -44 45 -44 59 -26 C43 -12 19 -12 8 -24 Z',fill:'#A3D49A',opacity:'0.5'});
}
function buildBg(){
var g=sv('svg',{class:'pip-bg',viewBox:'0 0 400 400',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
sc(g,'circle',{cx:334,cy:54,r:70,fill:'#FFF3B8',opacity:'0.45'});
sc(g,'circle',{cx:334,cy:54,r:34,fill:'#FFE98A',opacity:'0.7'});
sc(g,'polygon',{points:'204,0 262,0 342,400 266,400',fill:'#FFFBD6',opacity:'0.4'});
sc(g,'polygon',{points:'296,0 326,0 400,296 372,296',fill:'#FFFBD6',opacity:'0.28'});
sc(g,'polygon',{points:'60,0 100,0 170,400 122,400',fill:'#FFFBD6',opacity:'0.22'});
sc(g,'rect',{x:131,y:0,width:7,height:400,fill:'#FFFFFF',opacity:'0.5'});
sc(g,'rect',{x:262,y:0,width:7,height:400,fill:'#FFFFFF',opacity:'0.5'});
sc(g,'rect',{x:0,y:131,width:400,height:7,fill:'#FFFFFF',opacity:'0.5'});
sc(g,'rect',{x:0,y:262,width:400,height:7,fill:'#FFFFFF',opacity:'0.5'});
sc(g,'rect',{x:0,y:374,width:400,height:26,fill:'#C96F4A',opacity:'0.3'});
sc(g,'rect',{x:0,y:369,width:400,height:6,fill:'#E59A76',opacity:'0.55'});
leaf(g,18,350,1.15,16,'1');
leaf(g,384,246,-1.05,196,'0.9');
leaf(g,16,58,0.92,40,'0.85');
leaf(g,372,18,1.0,150,'0.8');
return g;
}
/* ── 인라인 SVG: 황동 관 스트로크(2겹 벽 + 안쪽 채널 + 물길 레이어) ── */
function sideMid(s){return s===N?[50,0]:(s===E?[100,50]:(s===S?[50,100]:[0,50]));}
function pipeD(mask){
var s=[],i;if(mask&N)s.push(N);if(mask&E)s.push(E);if(mask&S)s.push(S);if(mask&W)s.push(W);
if(s.length!==2)return '';
var a=sideMid(s[0]),b=sideMid(s[1]);
if((s[0]|s[1])===STRAIGHT_NS||(s[0]|s[1])===STRAIGHT_EW)return 'M'+a[0]+' '+a[1]+'L'+b[0]+' '+b[1];
return 'M'+a[0]+' '+a[1]+'Q50 50 '+b[0]+' '+b[1];
}
function brass(g,d){
sc(g,'path',{d:d,fill:'none',stroke:'#7A5C22','stroke-width':30,'stroke-linecap':'butt'});
sc(g,'path',{d:d,fill:'none',stroke:'#C9A24B','stroke-width':23,'stroke-linecap':'butt'});
sc(g,'path',{d:d,fill:'none',stroke:'#E6C87A','stroke-width':11,'stroke-linecap':'butt'});
sc(g,'path',{d:d,fill:'none',stroke:'#B08A35','stroke-width':3,'stroke-linecap':'butt',opacity:'0.5'});
}
function waterLayer(g,d){
return sc(g,'path',{class:'pip-w',d:d,fill:'none',stroke:'#5BB7E8','stroke-width':11,'stroke-linecap':'butt'});
}
function flangeAndMouth(g,side){
var f,m;
if(side===N){f={x:30,y:2,width:40,height:8};m={x:38,y:0,width:24,height:4};}
else if(side===S){f={x:30,y:90,width:40,height:8};m={x:38,y:96,width:24,height:4};}
else if(side===E){f={x:90,y:30,width:8,height:40};m={x:96,y:38,width:4,height:24};}
else{f={x:2,y:30,width:8,height:40};m={x:0,y:38,width:4,height:24};}
sc(g,'rect',{x:f.x,y:f.y,width:f.width,height:f.height,rx:3,fill:'#B08A35',stroke:'#7A5C22','stroke-width':2});
sc(g,'line',{x1:side===N||side===S?f.x+6:f.x+2.4,y1:side===N||side===S?f.y+4:f.y+6,x2:side===N||side===S?f.x+f.width-6:f.x+2.4,y2:side===N||side===S?f.y+4:f.y+f.height-6,stroke:'#F2DC9A','stroke-width':1.6,opacity:'0.8','stroke-linecap':'round'});
sc(g,'rect',{x:m.x,y:m.y,width:m.width,height:m.height,fill:'#5C4416',opacity:'0.85'});
}
function svgRoot(cls){return sv('svg',{class:'pip-svg '+cls,viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});}
function buildPipe(mask){
var g=svgRoot('pip-pipesvg'),d=pipeD(mask);
brass(g,d);
if(mask&N)flangeAndMouth(g,N);
if(mask&E)flangeAndMouth(g,E);
if(mask&S)flangeAndMouth(g,S);
if(mask&W)flangeAndMouth(g,W);
waterLayer(g,d);
return g;
}
function stubD(side){return side===N?'M50 0L50 34':(side===E?'M100 50L66 50':(side===S?'M50 100L50 66':'M0 50L34 50'));}
/* ── 인라인 SVG: 수도꼭지(황동 꼭지 + 빨간 손잡이 + 물방울) — 배출 방향으로 관 꼬리 ── */
function buildFaucet(out){
var g=svgRoot('pip-faucet'),sd=stubD(out);
brass(g,sd);flangeAndMouth(g,out);waterLayer(g,sd);
var ic=sc(g,'g',{class:'pip-fic'});
sc(ic,'rect',{x:24,y:36,width:36,height:16,rx:8,fill:'#C9A24B',stroke:'#7A5C22','stroke-width':2.6});
sc(ic,'path',{d:'M56 36 L74 36 Q84 36 84 46 L84 60 L72 60 L72 49 L56 49 Z',fill:'#D4AE58',stroke:'#7A5C22','stroke-width':2.6,'stroke-linejoin':'round'});
sc(ic,'rect',{x:33,y:22,width:9,height:16,rx:3,fill:'#B08A35',stroke:'#7A5C22','stroke-width':2});
sc(ic,'ellipse',{cx:37.5,cy:20,rx:18,ry:6.5,fill:'#C96F4A',stroke:'#7A5C22','stroke-width':2.4});
sc(ic,'ellipse',{cx:37.5,cy:18.6,rx:11,ry:3,fill:'#E59A76',opacity:'0.8'});
sc(ic,'circle',{cx:37.5,cy:15.6,r:3.4,fill:'#F0C7A8',stroke:'#7A5C22','stroke-width':1.6});
sc(ic,'line',{x1:28,y1:41,x2:54,y2:41,stroke:'#F2DC9A','stroke-width':2.4,'stroke-linecap':'round',opacity:'0.85'});
sc(ic,'path',{d:'M77 63 C84 73 84 80 77 86 C70 80 70 73 77 63 Z',fill:'#5BB7E8',stroke:'#2F87B8','stroke-width':2});
sc(ic,'path',{d:'M74 75 C75 79 76 81 77.5 83',fill:'none',stroke:'#FFFFFF','stroke-width':2,'stroke-linecap':'round',opacity:'0.85'});
return g;
}
/* ── 인라인 SVG: 테라코타 화분 + 새싹 — 유입 방향으로 관 꼬리 ── */
function buildSprout(inn){
var g=svgRoot('pip-sproutsvg'),sd=stubD(inn);
brass(g,sd);flangeAndMouth(g,inn);waterLayer(g,sd);
var ic=sc(g,'g',{class:'pip-sic',transform:'translate(2.5 -1) scale(0.95)'});
sc(ic,'path',{d:'M33 56 L67 56 L61 81 L39 81 Z',fill:'#C96F4A',stroke:'#8E4A2D','stroke-width':2.6,'stroke-linejoin':'round'});
sc(ic,'path',{d:'M37 62 L63 62',stroke:'#E0956F','stroke-width':2.4,'stroke-linecap':'round',opacity:'0.8'});
sc(ic,'rect',{x:29,y:49,width:42,height:10,rx:4,fill:'#D9835C',stroke:'#8E4A2D','stroke-width':2.4});
sc(ic,'ellipse',{cx:50,cy:50.5,rx:17,ry:3.4,fill:'#6B4A2E'});
sc(ic,'circle',{cx:43,cy:50,r:1.5,fill:'#8FA67A'});
sc(ic,'circle',{cx:56,cy:51,r:1.3,fill:'#8FA67A'});
sc(ic,'path',{d:'M50 49 L50 32',fill:'none',stroke:'#5E9459','stroke-width':4,'stroke-linecap':'round'});
sc(ic,'path',{d:'M50 40 C41 28 29 30 24 36 C30 46 42 48 50 40 Z',fill:'#8CC084',stroke:'#5E9459','stroke-width':2,'stroke-linejoin':'round'});
sc(ic,'path',{d:'M50 36 C59 24 71 26 76 32 C70 42 58 44 50 36 Z',fill:'#A3D49A',stroke:'#5E9459','stroke-width':2,'stroke-linejoin':'round'});
sc(ic,'path',{d:'M44 37 L30 36',stroke:'#5E9459','stroke-width':1.6,'stroke-linecap':'round',opacity:'0.65'});
sc(ic,'path',{d:'M56 33 L70 32',stroke:'#5E9459','stroke-width':1.6,'stroke-linecap':'round',opacity:'0.65'});
return g;
}

var CSS_TEXT=`.pip,.pip *,.pip *::before,.pip *::after{box-sizing:border-box}
.pip{--jf:"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);padding-bottom:calc(clamp(6px,1.4vw,14px) + env(safe-area-inset-bottom,0px));color:#3E3324;font-family:var(--jf);line-height:1.15;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:linear-gradient(165deg,#DFF2E3 0%,#EAF4DC 48%,#F4F7DC 100%)}
.pip-bg{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block}
.pip-card{position:relative;z-index:2;width:min(100%,460px);max-height:100%;display:flex;flex-direction:column;gap:clamp(6px,1.4vh,12px);padding:clamp(8px,1.6vh,14px) clamp(8px,2vw,14px) clamp(10px,1.8vh,15px);border-radius:26px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#FFFDF4 0%,#F7F6E5 100%);box-shadow:0 12px 28px rgba(62,51,36,.26),inset 0 1px 0 #FFFFFF}
.pip-hud{display:flex;flex-direction:column;gap:clamp(4px,.8vh,7px)}
.pip-hudrow{display:flex;align-items:center;gap:6px}
.pip-score{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px}
.pip-lab{font-size:clamp(12px,1.7vh,15px);font-weight:700;color:#7B6A4A;letter-spacing:.02em}
.pip-scorev{font-size:clamp(24px,3.8vh,34px);font-weight:900;color:#3E3324;line-height:1}
.pip-info{flex:0 0 auto;padding:4px 9px;border-radius:999px;background:#E4EFD6;color:#3E3324;font-size:clamp(11px,1.6vh,13px);font-weight:800;white-space:nowrap}
.pip-puz{background:#FBE3D2;color:#8A4526}
.pip-combo{background:#E0EEF7;color:#1F5E82}
.pip-mute{flex:0 0 auto;width:44px;height:44px;border-radius:50%;border:2px solid #CDD9B6;background:#F4F8E6;color:#3E3324;font-size:20px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 #CDD9B6}
.pip-mute:active{transform:translateY(1px)}
.pip-time{position:relative;height:12px;border-radius:999px;background:#DCE6C6;overflow:hidden;box-shadow:inset 0 1px 2px rgba(62,51,36,.22)}
.pip-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#5BB7E8,#8CC084)}
.pip-time.pip-low .pip-timefill{background:linear-gradient(90deg,#E8615A,#F08A6C)}
.pip-tip{display:flex;align-items:center;justify-content:center;gap:8px;font-size:clamp(11px,1.6vh,13px);font-weight:700;color:#7B6A4A;text-align:center;white-space:nowrap}
.pip-tip-t{font-weight:700}
.pip-key{font-family:inherit;font-size:11px;font-weight:700;padding:2px 7px;border-radius:7px;background:#EDF2DF;color:#5E6B45;border:1px solid rgba(94,107,69,.25)}
.pip-bwrap{position:relative;width:min(100%,386px);margin:0 auto}
.pip-board{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;border-radius:22px;background:linear-gradient(160deg,#DFF2E3 0%,#EEF3D6 60%,#E4EFD0 100%);border:4px solid #FFFFFF;box-shadow:0 6px 0 #C7D6B4,inset 0 2px 8px rgba(62,51,36,.12);transition:opacity 160ms ease,transform 160ms ease}
.pip-board.pip-out{opacity:0;transform:scale(.96)}
.pip-cell{position:relative;width:100%;aspect-ratio:1/1;min-width:0;border-radius:16px;overflow:hidden;display:block}
.pip-soil{background-color:#8FA67A;background-image:radial-gradient(rgba(255,255,255,.3) 1.4px,transparent 1.8px),radial-gradient(rgba(62,51,36,.24) 1.6px,transparent 2px);background-size:17px 17px,23px 23px;background-position:2px 3px,9px 11px;opacity:.4;box-shadow:inset 0 0 0 2px rgba(255,255,255,.22)}
.pip-tap,.pip-sprout{background:linear-gradient(180deg,#FFF9E8 0%,#F1EDD2 100%);animation:pip-glow 2.6s ease-in-out infinite}
.pip-tap{border:4px solid #C9A24B;box-shadow:0 4px 0 #D9CFA8,0 0 0 2px rgba(255,255,255,.7)}
.pip-sprout{border:4px solid #C96F4A;box-shadow:0 4px 0 #D9CFA8,0 0 0 2px rgba(255,255,255,.7)}
@keyframes pip-glow{0%,100%{box-shadow:0 4px 0 #D9CFA8,0 0 0 2px rgba(255,255,255,.7)}50%{box-shadow:0 4px 0 #D9CFA8,0 0 0 5px rgba(255,224,130,.6)}}
.pip-svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.pip-chip{position:absolute;left:50%;bottom:4px;transform:translateX(-50%);padding:1px 8px 2px;border-radius:999px;background:rgba(255,253,244,.93);color:#3E3324;font-size:clamp(10px,2.5vw,13px);font-weight:900;white-space:nowrap;box-shadow:0 1px 0 rgba(62,51,36,.28);pointer-events:none;line-height:1.25}
.pip-tap .pip-chip{color:#7A5C22}
.pip-sprout .pip-chip{color:#8E4A2D}
.pip-pipe{appearance:none;-webkit-appearance:none;padding:0;border:3px solid #E3D5A6;background:linear-gradient(180deg,#FCF8E8 0%,#EFEACB 100%);box-shadow:0 4px 0 #D3C594;cursor:pointer;font-family:inherit;touch-action:manipulation}
.pip-pipe:active{transform:translateY(2px);box-shadow:0 2px 0 #D3C594}
.pip-pipe:focus-visible{outline:3px solid #3E3324;outline-offset:2px}
.pip-rot{position:absolute;inset:0;display:block;transform:rotate(var(--rot,0deg));transition:transform 120ms ease-out;will-change:transform}
.pip-pipe.pip-done{border-color:#5BB7E8;box-shadow:0 0 0 2px rgba(91,183,232,.5),0 4px 0 #9CCFE6}
.pip-w{opacity:0}
.pip-pipe.pip-on .pip-w,.pip-tap.pip-on .pip-w,.pip-sprout.pip-on .pip-w{animation:pip-flow 420ms linear var(--d,0ms) 1 both}
@keyframes pip-flow{0%{stroke-dashoffset:26;opacity:0}14%{opacity:1}100%{stroke-dashoffset:0;opacity:1}}
.pip-badge{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:1px;padding:7px 16px 8px;border-radius:18px;background:rgba(255,253,244,.96);box-shadow:0 8px 20px rgba(62,51,36,.28),0 0 0 3px #5BB7E8;opacity:0;transition:opacity 120ms ease}
.pip-badge.pip-show{opacity:1;animation:pip-pop 220ms ease-out}
.pip-badge-main{font-size:clamp(19px,4vh,27px);font-weight:900;color:#1F6E96;white-space:nowrap;letter-spacing:.01em}
.pip-badge-pts{font-size:clamp(12px,1.9vh,15px);font-weight:900;color:#8A4526}
@keyframes pip-pop{0%{transform:translate(-50%,-50%) scale(.7)}60%{transform:translate(-50%,-50%) scale(1.08)}100%{transform:translate(-50%,-50%) scale(1)}}
.pip-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:visible}
.pip-drop{position:absolute;left:var(--x,50%);top:var(--y,50%);width:10px;height:12px;margin:-6px 0 0 -5px;border-radius:50% 50% 50% 50%/62% 62% 38% 38%;background:#5BB7E8;box-shadow:0 0 6px rgba(91,183,232,.8);animation:pip-drop 560ms ease-out forwards}
@keyframes pip-drop{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--dx,0px),var(--dy,0px)) scale(.3);opacity:0}}
.pip-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(62,51,36,.42)}
.pip-res{width:min(100%,400px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:clamp(4px,1vh,8px);padding:clamp(14px,2.4vh,22px) clamp(12px,3vw,20px);border-radius:24px;border:3px solid #FFFFFF;background:linear-gradient(180deg,#FFFDF4,#F2F5E0);box-shadow:0 14px 34px rgba(40,50,30,.35);text-align:center;animation:pip-rise 220ms ease-out}
@keyframes pip-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}
.pip-restitle{font-size:clamp(15px,2.2vh,18px);font-weight:900;color:#7B6A4A}
.pip-resscore{font-size:clamp(46px,9vh,64px);font-weight:900;color:#3E3324;line-height:1}
.pip-resscore small{font-size:.36em;margin-left:4px;color:#7B6A4A}
.pip-ressum{font-size:clamp(13px,2vh,16px);font-weight:800;color:#3E3324}
.pip-resboost{display:inline-block;padding:5px 14px;border-radius:999px;font-size:clamp(14px,2vh,17px);font-weight:900;background:#5BB7E8;color:#FFFFFF;box-shadow:0 2px 0 #2F87B8}
.pip-resboost.pip-none{background:#DCE6C6;color:#5E6B45;box-shadow:0 2px 0 #C3D1A9}
.pip-resnote{font-size:clamp(11px,1.6vh,13px);color:#7B6A4A}
.pip-resbase{font-size:clamp(12px,1.8vh,14px);font-weight:700;color:#3E3324}
.pip-resetc{font-size:clamp(11px,1.6vh,13px);color:#7B6A4A}
@media (min-width:768px) and (max-width:1180px) and (orientation:landscape){.pip-card{width:min(100%,560px)}.pip-bwrap{width:min(100%,440px)}}
@media (max-width:420px){.pip-chip{font-size:10px;bottom:3px;padding:0 6px 1px}}
@media (hover:none){.pip-key{display:none}}
@media (prefers-reduced-motion:reduce){.pip-rot,.pip-board,.pip-badge{transition:none}.pip-badge.pip-show,.pip-tap,.pip-sprout,.pip-drop,.pip-res{animation:none}.pip-drop{display:none}.pip-pipe.pip-on .pip-w,.pip-tap.pip-on .pip-w,.pip-sprout.pip-on .pip-w{animation:none;opacity:1}.pip-board.pip-out{transform:none}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,puzzle:0,score:0,baseScore:0,combo:0,maxCombo:0,puzzles:0,solved:0,rotations:0,boosterRate:0,boosterTier:'none',timeLeftMs:0,durationMs:DEFMS,muted:false,locked:true,preset:-1,len:0,faucet:-1,sprout:-1,path:[],pipes:0,scrambled:0,tapsLeft:0,tiles:[]};}
function noopC(){return{stop:noopState,destroy:noopState,getState:noopState};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[pipe-turn] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur),trans=transMs(dur);
var finished=false,stopped=false,destroyed=false,phase='ready';
var puzzle=0,puzzlesShown=0,curPreset=-1,curLen=0,curScrambled=0;
var curPath=[],curFaucet=-1,curSprout=-1;
var tiles=[],faucetEl=null,sproutEl=null,curTilesRot=0;
var baseScore=0,finalScore=0,combo=0,maxCombo=0,solved=0,rotations=0;
var startedAt=nowT();
var muted=false,userActed=false;
var timers=new Set(),rafId=0,actx=null,noiseSeed=24681357,overEl=null;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

ensureStyle();
var rootEl=mk('div','pip');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','ready');
rootEl.setAttribute('data-puzzle','0');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.appendChild(buildBg());
var card=mk('div','pip-card');
var hud=mk('div','pip-hud');
var hudrow=mk('div','pip-hudrow');
var scoreBox=mk('div','pip-score');
scoreBox.appendChild(mk('span','pip-lab','점수'));
var scoreV=mk('b','pip-scorev','0');
scoreBox.appendChild(scoreV);
var puzEl=mk('span','pip-info pip-puz','퍼즐 1');
var comboEl=mk('span','pip-info pip-combo','콤보 0');
var muteBtn=mk('button','pip-mute','🔊');
muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hudrow.appendChild(scoreBox);hudrow.appendChild(puzEl);hudrow.appendChild(comboEl);hudrow.appendChild(muteBtn);
hud.appendChild(hudrow);
var timeEl=mk('div','pip-time');
var timeFill=mk('i','pip-timefill');
timeEl.appendChild(timeFill);
hud.appendChild(timeEl);
card.appendChild(hud);
var tip=mk('div','pip-tip');
tip.appendChild(mk('span','pip-tip-t','관을 탭하면 시계 방향으로 90° 돕니다'));
tip.appendChild(mk('kbd','pip-key','Tab → Enter'));
card.appendChild(tip);
var bwrap=mk('div','pip-bwrap');
var board=mk('div','pip-board');
board.setAttribute('role','group');
board.setAttribute('aria-label','물길 퍼즐 판 3행 3열');
bwrap.appendChild(board);
var fxEl=mk('div','pip-fx');
fxEl.setAttribute('aria-hidden','true');
bwrap.appendChild(fxEl);
var badge=mk('div','pip-badge');
badge.setAttribute('role','status');
badge.setAttribute('aria-live','polite');
var badgeMain=mk('span','pip-badge-main','');
var badgePts=mk('span','pip-badge-pts','');
badge.appendChild(badgeMain);badge.appendChild(badgePts);
bwrap.appendChild(badge);
card.appendChild(bwrap);
rootEl.appendChild(card);
container.appendChild(rootEl);

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function tapsFor(t){for(var k=0;k<4;k++){if(rotMask(t.target,(t.rot+k)&3)===t.target)return k;}return 3;}
function tapsLeftAll(){var s=0,i;for(i=0;i<tiles.length;i++)s+=tapsFor(tiles[i]);return s;}
function isAllSolved(){var i;for(i=0;i<tiles.length;i++){if(rotMask(tiles[i].target,tiles[i].rot)!==tiles[i].target)return false;}return true;}
function updateHud(){
scoreV.textContent=String(baseScore);
comboEl.textContent='콤보 '+combo;
puzEl.textContent='퍼즐 '+puzzle;
}

/* ── 퍼즐 생성: 프리셋 선택 + 삐뚤어짐 배치 ── */
function scrambleFor(n,pr){
var L=pr.pipes.length,i,j,t,rots=[],chosen=[],taps=[];
for(i=0;i<L;i++)rots.push(0);
var k=n===1?1:(n===2?2:(L<=2?L:(2+(Math.floor(n/2)%2))));
if(k>L)k=L;if(k<1)k=1;
var idxs=[];for(i=0;i<L;i++)idxs.push(i);
for(i=L-1;i>0;i--){j=randInt(i+1);t=idxs[i];idxs[i]=idxs[j];idxs[j]=t;}
for(i=0;i<k;i++)chosen.push(idxs[i]);
if(n>=3){
var hasBend=false,hb=-1;
for(i=0;i<L;i++)if(pr.pipes[i].bend)hb=i;
for(i=0;i<k;i++)if(pr.pipes[chosen[i]].bend)hasBend=true;
if(!hasBend&&hb>=0)chosen[k-1]=hb;
}
var forced=false;
for(i=0;i<k;i++){
var pipe=pr.pipes[chosen[i]],tp=1;
if(n>=3&&pipe.bend&&randInt(2)===0)tp=2;
taps.push(tp);if(tp===2)forced=true;
}
if(n>=3&&k>=2&&!forced){
for(i=0;i<k;i++){if(pr.pipes[chosen[i]].bend){taps[i]=2;forced=true;break;}}
}
for(i=0;i<k;i++)rots[chosen[i]]=(4-taps[i])%4;
return rots;
}
function buildPuzzle(n){
clear(board);clear(fxEl);
badge.classList.remove('pip-show');badgeMain.textContent='';badgePts.textContent='';
var pi=pickPresetIndex(n,dur),pr=PRESET_VARIANTS[pi],rots=scrambleFor(n,pr);
tiles=[];faucetEl=null;sproutEl=null;
var pipeAt={},tileMap={},i;
for(i=0;i<pr.pipes.length;i++)pipeAt[pr.pipes[i].cell]=i;
for(i=0;i<9;i++){
if(i===pr.faucetCell){
var f=mk('div','pip-cell pip-tap');
f.setAttribute('role','img');
f.setAttribute('aria-label','수도꼭지, 물이 나오는 곳');
f.appendChild(buildFaucet(pr.faucetOut));
f.appendChild(mk('span','pip-chip','💧 물'));
board.appendChild(f);faucetEl=f;
}else if(i===pr.sproutCell){
var sp=mk('div','pip-cell pip-sprout');
sp.setAttribute('role','img');
sp.setAttribute('aria-label','화분 새싹, 물이 도착하는 곳');
sp.appendChild(buildSprout(pr.sproutIn));
sp.appendChild(mk('span','pip-chip','🌱 새싹'));
board.appendChild(sp);sproutEl=sp;
}else if(Object.prototype.hasOwnProperty.call(pipeAt,i)){
var j=pipeAt[i],pipe=pr.pipes[j],rot=rots[j];
var b=mk('button','pip-cell pip-pipe');
b.type='button';
b.setAttribute('data-cell',String(i));
b.setAttribute('data-rot',String(rot));
b.setAttribute('aria-label',(Math.floor(i/3)+1)+'행 '+(i%3+1)+'열 관 타일, 탭하여 오른쪽으로 90도 회전');
var rotEl=mk('span','pip-rot');
rotEl.style.setProperty('--rot',(rot*90)+'deg');
rotEl.appendChild(buildPipe(pipe.target));
b.appendChild(rotEl);
board.appendChild(b);
tileMap[i]={cell:i,target:pipe.target,bend:pipe.bend,rot:rot,el:b,rotEl:rotEl};
}else{
var soil=mk('div','pip-cell pip-soil');
soil.setAttribute('aria-hidden','true');
board.appendChild(soil);
}
}
board.setAttribute('data-preset',String(pi));
board.setAttribute('data-variant-base',String(VARIANT_META[pi].base));board.setAttribute('data-variant-rot',String(VARIANT_META[pi].rot));board.setAttribute('data-variant-flip',VARIANT_META[pi].flip?'1':'0');
rootEl.setAttribute('data-puzzle',String(n));
for(i=0;i<pr.pipes.length;i++)tiles.push(tileMap[pr.pipes[i].cell]);
puzzle=n;puzzlesShown++;
curPreset=pi;curLen=pr.len;
curPath=pr.path.slice();curFaucet=pr.faucetCell;curSprout=pr.sproutCell;
curScrambled=0;for(i=0;i<tiles.length;i++)if(tapsFor(tiles[i])>0)curScrambled++;
updateHud();
}

/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var nd=c.createBufferSource();nd.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=0.9;var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);nd.connect(flt);flt.connect(gn);gn.connect(c.destination);nd.start(t0);nd.stop(t0+d+0.02);}catch(e){}}
function sRotate(){iA();tone({from:420,to:420,dur:0.045,type:'triangle',vol:0.12});nz(0.02,0.05,1500,0);}
function sFlow(){iA();tone({from:520,to:780,dur:0.4,type:'sine',vol:0.11});tone({from:880,dur:0.06,type:'sine',vol:0.09,delay:0.12});tone({from:1040,dur:0.06,type:'sine',vol:0.08,delay:0.24});tone({from:1240,dur:0.07,type:'sine',vol:0.07,delay:0.36});}
function sSuccess(){iA();var seq=[523.25,659.25,783.99],i;for(i=0;i<3;i++)tone({from:seq[i],dur:i===2?0.26:0.14,type:'sine',vol:0.1,delay:0.04+i*0.09});}
function sFinish(){iA();tone({from:659.25,dur:0.14,type:'sine',vol:0.09});tone({from:523.25,dur:0.3,type:'sine',vol:0.09,delay:0.14});}

/* ── 성공 연출: 물 흐름 + 배지 + 물방울 ── */
function spawnDrops(){
if(reduceMotion)return;
var n=10,i;
for(i=0;i<n;i++){
var d=mk('span','pip-drop');
var x=32+Math.random()*36,y=30+Math.random()*36,a=Math.random()*Math.PI*2,dist=26+Math.random()*30;
d.style.setProperty('--x',x.toFixed(1)+'%');
d.style.setProperty('--y',y.toFixed(1)+'%');
d.style.setProperty('--dx',Math.round(Math.cos(a)*dist)+'px');
d.style.setProperty('--dy',Math.round(Math.sin(a)*dist-10)+'px');
d.style.animationDelay=Math.round(i*22)+'ms';
fxEl.appendChild(d);
}
later(function(){clear(fxEl);},700);
}
function wetPath(){
var i,step=Math.round(FLOW_MS/(tiles.length+2));
if(faucetEl){faucetEl.style.setProperty('--d','0ms');faucetEl.classList.add('pip-on');}
for(i=0;i<tiles.length;i++){
var dl=(step*(i+1))+'ms';
tiles[i].el.style.setProperty('--d',dl);
tiles[i].el.classList.add('pip-done');
tiles[i].el.classList.add('pip-on');
}
if(sproutEl){sproutEl.style.setProperty('--d',(step*(tiles.length+1))+'ms');sproutEl.classList.add('pip-on');}
}
function showBadge(pts){
badgeMain.textContent='물길 연결!';
badgePts.textContent='+'+pts+'점';
badge.classList.add('pip-show');
}

/* ── 판정 ── */
function success(){
var i;
solved++;combo++;if(combo>maxCombo)maxCombo=combo;
var c=combo>COMBO_CAP?COMBO_CAP:combo;
var pts=SCORE_BASE+(c-1)*COMBO_STEP;
baseScore+=pts;
phase='flow';rootEl.setAttribute('data-phase','flow');
sFlow();sSuccess();
showBadge(pts);
wetPath();
spawnDrops();
updateHud();
later(function(){
if(!runningNow()||phase!=='flow')return;
phase='trans';rootEl.setAttribute('data-phase','trans');
board.classList.add('pip-out');
},FLOW_MS);
later(function(){
if(!runningNow()||phase!=='trans')return;
board.classList.remove('pip-out');
nextPuzzle();
},FLOW_MS+trans);
}
function nextPuzzle(){
if(!runningNow())return;
buildPuzzle(puzzle+1);
phase='play';rootEl.setAttribute('data-phase','play');
}
function tapCell(cellIdx){
if(!runningNow())return;
if(phase!=='play')return;
if(nowT()-startedAt>=dur){finish();return;}
var i,tile=null,ci=Number(cellIdx);
for(i=0;i<tiles.length;i++)if(tiles[i].cell===ci){tile=tiles[i];break;}
if(!tile)return;
tile.rot=(tile.rot+1)&3;rotations++;
tile.rotEl.style.setProperty('--rot',(tile.rot*90)+'deg');
tile.el.setAttribute('data-rot',String(tile.rot));
sRotate();
if(isAllSolved())success();
}
function onBoardClick(ev){
if(ev.button!=null&&ev.button!==0)return;
var t=ev.target,el=null;
while(t&&t!==board){if(t.classList&&t.classList.contains('pip-pipe')){el=t;break;}t=t.parentNode;}
if(!el)return;
userActed=true;
tapCell(el.getAttribute('data-cell'));
}
function onMute(ev){if(ev){ev.preventDefault();ev.stopPropagation();}if(destroyed)return;userActed=true;muted=!muted;muteBtn.textContent=muted?'🔇':'🔊';muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');muteBtn.setAttribute('aria-pressed',String(muted));if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.08});}if(muteBtn.blur)muteBtn.blur();}
function onKey(e){
if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
if(!runningNow())return;
var k=e.key;
if(k!==' '&&k!=='Spacebar'&&e.code!=='Space'&&k!=='Enter'&&e.code!=='Enter')return;
var ae=document.activeElement;
if(ae&&(ae.classList&&ae.classList.contains('pip-pipe')))return;/* 네이티브 button 기본 클릭에 맡김 */
userActed=true;
}
function detach(){
board.removeEventListener('click',onBoardClick,false);
muteBtn.removeEventListener('click',onMute,false);
document.removeEventListener('keydown',onKey,false);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var left=dur-(nowT()-startedAt);if(left<0)left=0;
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
timeEl.classList.toggle('pip-low',left<=Math.min(3000,dur*0.2));
if(left<=0){finish();return;}
rafId=raf(tick);
}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),puzzles:puzzlesShown,solved:solved,rotations:rotations,maxCombo:maxCombo,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','pip-over');
var rc=mk('div','pip-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','pip-restitle',GNAME+' 결과'));
var scEl=mk('div','pip-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','pip-ressum',finalScore+'점 · '+solved+'퍼즐 해결 · 최고 '+maxCombo+'콤보 · 부스터 '+tierKo(rate)));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','pip-resboost'+(rate?'':' pip-none'),'부스터 +'+pct+'%'));
rc.appendChild(mk('div','pip-resnote',th.hi+'퍼즐 이상 +6% · '+th.mid+'~'+(th.hi-1)+'퍼즐 +3% · '+(th.mid-1)+'퍼즐 이하 +0%'));
rc.appendChild(mk('div','pip-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','pip-resetc','관 회전 '+rotations+'번 · 제한시간 '+Math.round(dur/1000)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
phase='finished';
rootEl.setAttribute('data-phase','finished');
board.classList.remove('pip-out');
var rate=boosterFor(solved,dur);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
timeFill.style.width='0%';
sFinish();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[pipe-turn] onFinish error:',err);}}
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';
}
function getState(){
var live=runningNow();
var rate=boosterFor(solved,dur);
var tl=[],i;
for(i=0;i<tiles.length;i++)tl.push({cell:tiles[i].cell,rot:tiles[i].rot,target:tiles[i].target,taps:tapsFor(tiles[i]),bend:tiles[i].bend});
return{id:GID,phase:phase,puzzle:puzzle,running:live,finished:finished,stopped:stopped,destroyed:destroyed,score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,puzzles:puzzlesShown,solved:solved,rotations:rotations,boosterRate:rate,boosterTier:tierFor(rate),timeLeftMs:live?Math.max(0,Math.round(dur-(nowT()-startedAt))):0,durationMs:dur,muted:muted,locked:!(live&&phase==='play'),preset:curPreset,len:curLen,faucet:curFaucet,sprout:curSprout,path:curPath.slice(),pipes:tiles.length,scrambled:curScrambled,tapsLeft:tapsLeftAll(),tiles:tl};
}

board.addEventListener('click',onBoardClick,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
buildPuzzle(1);
timeFill.style.width='100%';
rafId=raf(tick);
later(function(){if(runningNow()&&phase==='ready'){phase='play';rootEl.setAttribute('data-phase','play');}},READY_MS);
later(function(){finish();},dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var PipeTurnGame={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.PipeTurnGame=PipeTurnGame;
if(typeof module!=='undefined'&&module.exports)module.exports=PipeTurnGame;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
