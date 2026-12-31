'use strict';
/*!
 * 🦴 멍멍이 몰래 뼈다귀! (sneaky-bone) — Quizkiz 3~5초 초단타 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.SneakyBoneGame = { id:'sneaky-bone', name:'🦴 멍멍이 몰래 뼈다귀!', emoji:'🦴', keyPrefix:'sn', start, stop, destroy } · module.exports
 * start(container, { durationMs: 4500, onFinish(score, stats) }) → { stop(), destroy(), getState() } · 최상위 SneakyBoneGame.stop()/destroy()는 마지막 판을 정리
 * · 비DOM container → console.warn + no-op · durationMs 비유효(NaN·<=0·비숫자) → 4500 · 숫자 → clamp(3000~60000)
 * · onFinish(score, { score, baseScore, boosterRate, boosterTier, mode, bones, misses, rounds, combo, maxCombo, distancePct, maxSpeedBonus, durationMs })
 *   자연 종료 시 정확히 1회 · stop()/destroy() 는 0회 · destroy() 는 루트 DOM·스타일 제거
 * · 시작 직후 0.45초 "멈춰!" / "살금살금!" 대형 배너 → SLEEP(쿨쿨) 중 홀드로 뼈다귀 당김(60%/초, 누적)
 *   WARN(0.36~0.44초: 귀 쫑긋·눈꺼풀 꿈틀·"...?") → AWAKE: 누르고 있으면(유지·새 누름) "컹!" 깜짝 실패(뼈다귀 튕김·콤보 0)
 * · 조작: pointerdown 유지 / pointerup·pointercancel 떼기(무대 전체+하단 패드) · PC Space 유지/떼기(e.repeat·입력 중 키 무시)
 * · 점수 = 뼈다귀 당긴 거리 60 + 성공 속도 보너스 최대 40(이상 시간 대비) + 연속 성공 보너스 5×(콤보-1, 최대 4콤보) · 성공할수록 잠 시간↓·깨어 있기↓(경계↑)
 * · durationMs<8000(3~7초) 단판 모드: 성공/실패/시간 종료 시 짧은 피드백 후 종료 · >=8000(8~60초) 연속 라운드 루프, 실패 시 0.68초 바크+0.52초 기절 후 다음 뼈다귀(콤보 초기화·라운드 계속)
 * · 부스터: 10초 기준 330점↑ +6% · 150점↑ +3%(8~60초 dur/10000 선형) · 단판(3~7초) 88점↑ +6% · 72점↑ +3% · score = round(baseScore×(1+rate)), 0점→0
 * · Web Audio 합성(살금살금 발소리 틱·...? 의심 차임·컹! 코믹 멍멍·성공 띠링 팡파르·종료 차임) + HUD 🔊/🔇(aria-pressed) · prefers-reduced-motion 대응
 * · 아트: 따뜻한 동화 수채화/파스텔 벡터(노랑 #fff3d1·민트 #d6f3e8·따뜻한 갈색 #a8764f, 수채 얼룩·종이결) · data-art 부착
 */
(function(root){
'use strict';
var GID='sneaky-bone',GNAME='🦴 멍멍이 몰래 뼈다귀!',GEMO='🦴',KPREFIX='sn';
var SATTR='data-qk-style',SVALUE='sneaky-bone',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=4500,MINMS=3000,MAXMS=60000,LONGMS=8000,SPLASH_MS=450;
var SLEEP0=1100,SLEEP_MIN=560,SLEEP_STEP=80,WARN_MIN=360,WARN_MAX=440;
var AWAKE0=520,AWAKE_MIN=380,AWAKE_STEP=20,PULL_RATE=60;
var DIST_PTS=60,SPEED_PTS=40,COMBO_PTS=5,COMBO_CAP=4;
var RESET_MS=260,STUN_MS=520,BARK_MS=680,STEP_MS=130;
var BOOST_HI10=330,BOOST_MID10=150,SHORT_HI=88,SHORT_MID=72;
var B_X0=63,B_Y0=45,B_X1=46,B_Y1=80;

function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clamp(v,lo,hi){return v<lo?lo:(v>hi?hi:v);}
function r3(v){return Math.round(v*1000)/1000;}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var t=String(node.tagName).toUpperCase();return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||node.isContentEditable===true;}
function isSpace(e){var k=e.key,cd=e.code;return cd==='Space'||k===' '||k==='Spacebar';}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}
function boostTh(dur){if(dur<LONGMS)return{hi:SHORT_HI,mid:SHORT_MID};var k=dur/10000;return{hi:Math.max(1,Math.round(BOOST_HI10*k)),mid:Math.max(1,Math.round(BOOST_MID10*k))};}
function boosterFor(b,dur){var t=boostTh(dur);return b>=t.hi?0.06:(b>=t.mid?0.03:0);}
function tierFor(r){return r===0.06?'high':(r===0.03?'mid':'none');}
function secLabel(ms){return(Math.round(ms/100)/10)+'초';}
function sleepMs(lv){return Math.max(SLEEP_MIN,SLEEP0-SLEEP_STEP*(lv-1));}
function awakeMs(lv){return Math.max(AWAKE_MIN,AWAKE0-AWAKE_STEP*(lv-1));}
function warnMs(){return WARN_MIN+Math.random()*(WARN_MAX-WARN_MIN);}
function nominalIdeal(lv){
var hold=100/PULL_RATE*1000,s=sleepMs(lv),w=400,a=awakeMs(lv),cyc=s+w+a;
var n=Math.ceil(hold/(s+w)-1e-9);if(n<1)n=1;
var rem=hold-(n-1)*(s+w);
return (n-1)*cyc+rem;
}

/* ── 인라인 SVG: 수채화 배경(번진 색 얼룩·종이결·민트 언덕) ── */
function bgSvg(){
var s=sv('svg',{class:'snb-bg',viewBox:'0 0 400 520',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true',focusable:'false'});
var defs=sc(s,'defs',{});
var lg=sc(defs,'linearGradient',{id:'snb-g-sky',x1:'0',y1:'0',x2:'0',y2:'1'});
sc(lg,'stop',{offset:'0','stop-color':'#fff3d1'});
sc(lg,'stop',{offset:'0.42','stop-color':'#fdf0d6'});
sc(lg,'stop',{offset:'0.74','stop-color':'#e3f4e6'});
sc(lg,'stop',{offset:'1','stop-color':'#d6f3e8'});
var fw=sc(defs,'filter',{id:'snb-f-wc',x:'-25%',y:'-25%',width:'150%',height:'150%'});
sc(fw,'feTurbulence',{type:'fractalNoise',baseFrequency:'0.012 0.017',numOctaves:'2',seed:'11',result:'snb-a'});
sc(fw,'feDisplacementMap',{in:'SourceGraphic',in2:'snb-a',scale:'46',xChannelSelector:'R',yChannelSelector:'G',result:'snb-b'});
sc(fw,'feGaussianBlur',{in:'snb-b',stdDeviation:'6'});
var fp=sc(defs,'filter',{id:'snb-f-paper',x:'0',y:'0',width:'100%',height:'100%'});
sc(fp,'feTurbulence',{type:'fractalNoise',baseFrequency:'0.8',numOctaves:'2',seed:'5',result:'snb-p'});
sc(fp,'feColorMatrix',{in:'snb-p',type:'saturate',values:'0',result:'snb-q'});
var ft=sc(fp,'feComponentTransfer',{in:'snb-q'});
sc(ft,'feFuncA',{type:'table',tableValues:'0 0.5'});
sc(s,'rect',{x:0,y:0,width:400,height:520,fill:'url(#snb-g-sky)'});
var g=sc(s,'g',{filter:'url(#snb-f-wc)'});
sc(g,'circle',{cx:66,cy:62,r:44,fill:'#ffe08a',opacity:'0.75'});
sc(g,'ellipse',{cx:64,cy:66,rx:165,ry:92,fill:'#ffe9a8',opacity:'0.55'});
sc(g,'ellipse',{cx:340,cy:130,rx:130,ry:82,fill:'#c6ecd9',opacity:'0.7'});
sc(g,'ellipse',{cx:200,cy:255,rx:190,ry:92,fill:'#fff6dc',opacity:'0.6'});
sc(g,'ellipse',{cx:58,cy:390,rx:150,ry:80,fill:'#bfe9d2',opacity:'0.75'});
sc(g,'ellipse',{cx:350,cy:424,rx:140,ry:75,fill:'#ffe2b0',opacity:'0.65'});
sc(s,'rect',{x:0,y:0,width:400,height:520,filter:'url(#snb-f-paper)',opacity:'0.36',style:'mix-blend-mode:multiply'});
sc(s,'path',{d:'M0 356 C70 338 134 348 200 344 C266 340 332 354 400 340 L400 520 L0 520 Z',fill:'#cdeccc'});
sc(s,'path',{d:'M0 362 C80 346 150 354 210 350 C280 346 340 358 400 346',fill:'none',stroke:'#a8764f','stroke-width':3,opacity:'0.32'});
sc(s,'path',{d:'M0 414 C90 398 170 408 250 404 C310 401 360 410 400 402 L400 520 L0 520 Z',fill:'#bfe5cc',opacity:'0.7'});
sc(s,'path',{d:'M40 392 l5 -12 l5 12 M70 398 l4 -10 l4 10 M318 388 l5 -12 l5 12 M350 394 l4 -10 l4 10',fill:'none',stroke:'#7fbf8f','stroke-width':2.6,'stroke-linecap':'round','stroke-linejoin':'round',opacity:'0.8'});
var fl=[[96,376,'#fff7e2','#f2b48e'],[300,372,'#fff7e2','#f6c0a8'],[210,424,'#fffdf0','#f4c86a'],[130,430,'#fffdf0','#f2b48e']],i;
for(i=0;i<fl.length;i++){sc(s,'circle',{cx:fl[i][0],cy:fl[i][1],r:4.2,fill:fl[i][2],stroke:'#e5c9a4','stroke-width':1.2});sc(s,'circle',{cx:fl[i][0],cy:fl[i][1],r:1.8,fill:fl[i][3]});}
return s;
}
/* ── 인라인 SVG: 뼈다귀에서 목표까지 살금살금 길 안내선 ── */
function guideSvg(){
var s=sv('svg',{class:'snb-guide','data-art':'pull-guide',viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
sc(s,'path',{d:'M63 45 Q68 63 46 80',fill:'none',stroke:'#a8764f','stroke-width':3,'stroke-dasharray':'1 6','stroke-linecap':'round',opacity:'0.35','vector-effect':'non-scaling-stroke'});
return s;
}
/* ── 인라인 SVG: 둥근 동화풍 강아지(몸통·귀·잠자는 눈·깨어난 눈·입) ── */
function dogSvg(){
var s=sv('svg',{class:'snb-dogsvg',viewBox:'0 0 240 232','aria-hidden':'true',focusable:'false'});
var g=sc(s,'g',{'data-art':'dog-cushion'});
sc(g,'ellipse',{cx:120,cy:196,rx:98,ry:26,fill:'#a9dfc9',stroke:'#7fc2a7','stroke-width':3.5});
sc(g,'ellipse',{cx:120,cy:193,rx:82,ry:17,fill:'#c9efe0',opacity:'0.85'});
sc(g,'ellipse',{cx:120,cy:193,rx:66,ry:11,fill:'none',stroke:'#8fd0b7','stroke-width':2,'stroke-dasharray':'2 6',opacity:'0.9'});
var b=sc(s,'g',{'data-art':'dog-body'});
sc(b,'ellipse',{cx:120,cy:188,rx:72,ry:15,fill:'#5f8f78',opacity:'0.22'});
sc(b,'ellipse',{cx:120,cy:160,rx:56,ry:44,fill:'#fff3d9',stroke:'#a8764f','stroke-width':3.5});
sc(b,'ellipse',{cx:120,cy:172,rx:32,ry:28,fill:'#fffaf0',opacity:'0.9'});
sc(b,'ellipse',{cx:92,cy:194,rx:20,ry:11,fill:'#fff3d9',stroke:'#a8764f','stroke-width':3.5});
sc(b,'ellipse',{cx:148,cy:194,rx:20,ry:11,fill:'#fff3d9',stroke:'#a8764f','stroke-width':3.5});
sc(b,'path',{d:'M86 196 v6 M92 195 v7 M98 196 v6 M142 196 v6 M148 195 v7 M154 196 v6',stroke:'#c49a72','stroke-width':2,'stroke-linecap':'round'});
sc(b,'ellipse',{cx:120,cy:100,rx:66,ry:58,fill:'#fff3d9',stroke:'#a8764f','stroke-width':3.5});
sc(b,'ellipse',{cx:90,cy:84,rx:30,ry:26,fill:'#e2b58c',opacity:'0.9',transform:'rotate(-14 90 84)'});
sc(b,'ellipse',{cx:120,cy:122,rx:32,ry:24,fill:'#fffbf1'});
sc(b,'ellipse',{cx:78,cy:124,rx:13,ry:7,fill:'#f6b09c',opacity:'0.7'});
sc(b,'ellipse',{cx:162,cy:124,rx:13,ry:7,fill:'#f6b09c',opacity:'0.7'});
sc(b,'ellipse',{cx:120,cy:110,rx:11,ry:8,fill:'#6b4a33'});
sc(b,'ellipse',{cx:116.5,cy:107.5,rx:3.4,ry:2.1,fill:'#fff',opacity:'0.6'});
var ears=sc(s,'g',{'data-art':'dog-ears'});
sc(ears,'path',{class:'snb-ear snb-ear-l',d:'M66 58 C40 44 18 66 22 98 C25 122 46 134 58 120 C50 104 48 84 56 70 C60 64 64 60 66 58 Z',fill:'#b9825a',stroke:'#8f5f3e','stroke-width':3.5});
sc(ears,'path',{class:'snb-ear snb-ear-r',d:'M174 58 C200 44 222 66 218 98 C215 122 194 134 182 120 C190 104 192 84 184 70 C180 64 176 60 174 58 Z',fill:'#b9825a',stroke:'#8f5f3e','stroke-width':3.5});
var es=sc(s,'g',{'data-art':'dog-eyes-sleep',class:'snb-esleep'});
sc(es,'path',{d:'M84 96 Q97 110 110 96',fill:'none',stroke:'#6b4a33','stroke-width':4.6,'stroke-linecap':'round'});
sc(es,'path',{d:'M130 96 Q143 110 156 96',fill:'none',stroke:'#6b4a33','stroke-width':4.6,'stroke-linecap':'round'});
var ea=sc(s,'g',{'data-art':'dog-eyes-awake',class:'snb-eawake'});
sc(ea,'circle',{cx:97,cy:96,r:16,fill:'#fffdf6',stroke:'#8f5f3e','stroke-width':3});
sc(ea,'circle',{cx:143,cy:96,r:16,fill:'#fffdf6',stroke:'#8f5f3e','stroke-width':3});
var pu=sc(ea,'g',{class:'snb-pupil'});
sc(pu,'circle',{cx:99,cy:100,r:8.2,fill:'#4a3222'});
sc(pu,'circle',{cx:145,cy:100,r:8.2,fill:'#4a3222'});
sc(pu,'circle',{cx:96,cy:97,r:2.8,fill:'#fff'});
sc(pu,'circle',{cx:142,cy:97,r:2.8,fill:'#fff'});
var mo=sc(s,'g',{'data-art':'dog-mouth'});
var m1=sc(mo,'g',{class:'snb-msmile'});
sc(m1,'path',{d:'M120 118 V125 M120 125 C114 133 104 133 100 126 M120 125 C126 133 136 133 140 126',fill:'none',stroke:'#8f5f3e','stroke-width':3.2,'stroke-linecap':'round'});
var m2=sc(mo,'g',{class:'snb-mo'});
sc(m2,'ellipse',{cx:120,cy:134,rx:11,ry:10,fill:'#8a4a44',stroke:'#8f5f3e','stroke-width':3});
var m3=sc(mo,'g',{class:'snb-mbark'});
sc(m3,'path',{d:'M102 130 C112 126 128 126 138 130 C137 150 128 160 120 160 C112 160 103 150 102 130 Z',fill:'#9a4d47',stroke:'#8f5f3e','stroke-width':3.2});
sc(m3,'ellipse',{cx:120,cy:152,rx:9,ry:6,fill:'#f08e8e'});
sc(m3,'path',{d:'M106 131 L111 141 L116 130 Z M134 131 L129 141 L124 130 Z',fill:'#fffdf6'});
var m4=sc(mo,'g',{class:'snb-mhappy'});
sc(m4,'ellipse',{cx:120,cy:141,rx:8,ry:5.5,fill:'#f08e8e',stroke:'#8f5f3e','stroke-width':2.2});
sc(m4,'path',{d:'M100 128 C109 146 131 146 140 128',fill:'none',stroke:'#8f5f3e','stroke-width':3.5,'stroke-linecap':'round'});
return s;
}
/* ── 인라인 SVG: 큼직한 뼈다귀 ── */
function boneSvg(){
var s=sv('svg',{class:'snb-bonesvg',viewBox:'0 0 140 70','aria-hidden':'true',focusable:'false'});
function kit(sw){sc(s,'rect',{x:28,y:22,width:84,height:26,rx:12,fill:'#fff8e4',stroke:sw||null,'stroke-width':sw?4:0});sc(s,'circle',{cx:28,cy:22,r:15,fill:'#fff8e4',stroke:sw||null,'stroke-width':sw?4:0});sc(s,'circle',{cx:28,cy:48,r:15,fill:'#fff8e4',stroke:sw||null,'stroke-width':sw?4:0});sc(s,'circle',{cx:112,cy:22,r:15,fill:'#fff8e4',stroke:sw||null,'stroke-width':sw?4:0});sc(s,'circle',{cx:112,cy:48,r:15,fill:'#fff8e4',stroke:sw||null,'stroke-width':4});}
kit('#a8764f');
sc(s,'rect',{x:31,y:25,width:78,height:20,rx:9,fill:'#fff8e4'});
sc(s,'circle',{cx:28,cy:22,r:12.6,fill:'#fff8e4'});
sc(s,'circle',{cx:28,cy:48,r:12.6,fill:'#fff8e4'});
sc(s,'circle',{cx:112,cy:22,r:12.6,fill:'#fff8e4'});
sc(s,'circle',{cx:112,cy:48,r:12.6,fill:'#fff8e4'});
sc(s,'path',{d:'M34 28 Q70 23 106 28',fill:'none',stroke:'#fff','stroke-width':3,'stroke-linecap':'round',opacity:'0.85'});
sc(s,'path',{d:'M36 43 Q70 48 104 43',fill:'none',stroke:'#e3c39a','stroke-width':3,'stroke-linecap':'round',opacity:'0.7'});
sc(s,'circle',{cx:20,cy:19,r:2.6,fill:'#fff',opacity:'0.9'});
sc(s,'circle',{cx:120,cy:19,r:2.6,fill:'#fff',opacity:'0.9'});
return s;
}
/* ── 인라인 SVG: 살금살금 손 ── */
function handSvg(){
var s=sv('svg',{class:'snb-handsvg',viewBox:'0 0 104 84','aria-hidden':'true',focusable:'false'});
sc(s,'path',{d:'M6 30 Q0 42 6 54 M2 24 Q-6 42 2 60',fill:'none',stroke:'#c9a27e','stroke-width':3,'stroke-linecap':'round',opacity:'0.55'});
sc(s,'rect',{x:66,y:28,width:40,height:32,rx:13,fill:'#9ed8c2',stroke:'#6fae97','stroke-width':3.2,transform:'rotate(-10 86 44)'});
sc(s,'ellipse',{cx:52,cy:50,rx:27,ry:23,fill:'#ffdcc2',stroke:'#c08c6a','stroke-width':3.4});
sc(s,'rect',{x:16,y:34,width:40,height:13,rx:6.5,fill:'#ffdcc2',stroke:'#c08c6a','stroke-width':3.2});
sc(s,'rect',{x:12,y:48,width:42,height:13,rx:6.5,fill:'#ffdcc2',stroke:'#c08c6a','stroke-width':3.2});
sc(s,'rect',{x:18,y:62,width:36,height:12,rx:6,fill:'#ffdcc2',stroke:'#c08c6a','stroke-width':3.2});
sc(s,'ellipse',{cx:64,cy:32,rx:15,ry:9.5,fill:'#ffdcc2',stroke:'#c08c6a','stroke-width':3.2,transform:'rotate(-30 64 32)'});
return s;
}

var CSS_TEXT=`.snb-root,.snb-root *,.snb-root *::before,.snb-root *::after{box-sizing:border-box}
.snb-root{position:relative;isolation:isolate;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vw,14px);padding-bottom:calc(clamp(6px,1.4vw,14px) + env(safe-area-inset-bottom,0px));color:#6b4a33;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;background:radial-gradient(120% 90% at 50% 0%,#fff3d1 0%,#f8ecd2 45%,#d6f3e8 100%)}
.snb-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,780px);max-height:100%;overflow:hidden;border-radius:26px;border:3px solid #fffaf0;background:linear-gradient(180deg,#fff9ea 0%,#fdf1d8 100%);box-shadow:0 14px 34px rgba(120,88,52,.32),inset 0 0 0 1px rgba(255,255,255,.6)}
.snb-hud{position:relative;z-index:8;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.snb-chip{display:flex;align-items:baseline;gap:4px;padding:5px 9px 6px;border-radius:999px;background:rgba(255,255,255,.8);border:1.5px solid rgba(168,118,79,.4);box-shadow:0 2px 0 rgba(168,118,79,.3);white-space:nowrap}
.snb-chiplab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#a07a58}
.snb-chipval{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#6b4a33;font-variant-numeric:tabular-nums}
.snb-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #e0c39a;background:radial-gradient(circle at 35% 28%,#fffdf5,#fbeccf 60%,#edd3a6);box-shadow:0 3px 0 #c99f6e;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.snb-mute:focus-visible{outline:3px solid #a8764f;outline-offset:2px}
.snb-bar{position:relative;z-index:5;height:9px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#f0e0c4;box-shadow:inset 0 2px 3px rgba(140,100,60,.24);overflow:hidden}
.snb-barfill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#8fd3b0 0%,#ffe08a 55%,#e2a86e 100%);transition:width .08s linear}
.snb-bar.snb-low .snb-barfill{background:linear-gradient(90deg,#f4a37f,#e2895f)}
.snb-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:20px;overflow:hidden;background:linear-gradient(180deg,#fff3d1 0%,#fbf0d8 46%,#d6f3e8 100%);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.8),inset 0 0 26px rgba(168,118,79,.16)}
.snb-stage.snb-shake{animation:snb-shake .36s ease}
.snb-bg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0}
.snb-guide{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:1}
.snb-goal{position:absolute;z-index:2;left:46%;top:81%;width:31%;height:13%;transform:translate(-50%,-50%);border-radius:14px;border:2.5px dashed rgba(112,178,150,.9);background:rgba(214,243,232,.55);display:flex;align-items:center;justify-content:center;font-size:clamp(9px,1.4vh,12px);font-weight:900;color:#4f8f77;letter-spacing:-.02em;pointer-events:none}
.snb-dog{position:absolute;z-index:3;left:48%;top:30%;width:47%;transform:translate(-50%,-50%);pointer-events:none}
.snb-dogsvg{display:block;width:100%;height:auto;overflow:visible}
.snb-ear{transition:transform .16s cubic-bezier(.3,1.5,.5,1);transform-box:fill-box;transform-origin:50% 10%}
.snb-root[data-dog="warn"] .snb-ear-l,.snb-root[data-dog="awake"] .snb-ear-l,.snb-root[data-dog="bark"] .snb-ear-l{transform:rotate(20deg)}
.snb-root[data-dog="warn"] .snb-ear-r,.snb-root[data-dog="awake"] .snb-ear-r,.snb-root[data-dog="bark"] .snb-ear-r{transform:rotate(-20deg)}
.snb-root[data-dog="bark"] .snb-ear-l{transform:rotate(30deg)}
.snb-root[data-dog="bark"] .snb-ear-r{transform:rotate(-30deg)}
.snb-root[data-dog="stun"] .snb-ear-l{transform:rotate(-6deg)}
.snb-root[data-dog="stun"] .snb-ear-r{transform:rotate(6deg)}
.snb-eawake,.snb-mo,.snb-mbark,.snb-mhappy{display:none}
.snb-root[data-dog="awake"] .snb-esleep,.snb-root[data-dog="bark"] .snb-esleep{display:none}
.snb-root[data-dog="awake"] .snb-eawake,.snb-root[data-dog="bark"] .snb-eawake{display:inline}
.snb-root[data-dog="awake"] .snb-msmile,.snb-root[data-dog="bark"] .snb-msmile,.snb-root[data-dog="happy"] .snb-msmile{display:none}
.snb-root[data-dog="awake"] .snb-mo{display:inline}
.snb-root[data-dog="bark"] .snb-mbark{display:inline}
.snb-root[data-dog="happy"] .snb-mhappy{display:inline}
.snb-esleep{transform-box:fill-box;transform-origin:50% 50%}
.snb-root[data-dog="warn"] .snb-esleep{animation:snb-twitch .3s ease-in-out infinite alternate}
.snb-pupil{transform-box:fill-box;transform-origin:50% 50%;transition:transform .1s ease-out}
.snb-root[data-dog="bark"] .snb-pupil{transform:scale(.66)}
.snb-zzz{position:absolute;z-index:4;left:68%;top:9%;color:#b48a5e;font-weight:900;pointer-events:none;display:none;text-shadow:0 1px 0 #fff,0 0 6px #fff}
.snb-root[data-dog="sleep"] .snb-zzz{display:block}
.snb-zzz span{display:inline-block;animation:snb-zzz 1.5s ease-in-out infinite alternate}
.snb-z1{font-size:clamp(18px,3vh,24px)}
.snb-z2{font-size:clamp(14px,2.2vh,18px);animation-delay:.25s}
.snb-z3{font-size:clamp(11px,1.7vh,14px);animation-delay:.5s}
.snb-say{position:absolute;z-index:5;left:67%;top:6%;padding:4px 10px 5px;border-radius:14px 14px 14px 4px;background:#fffdf5;border:2px solid #a8764f;color:#8a5a38;font-weight:900;font-size:clamp(16px,2.8vh,22px);white-space:nowrap;pointer-events:none;display:none;box-shadow:0 2px 0 rgba(168,118,79,.35)}
.snb-root[data-dog="warn"] .snb-say{display:block;animation:snb-pop .28s cubic-bezier(.2,1.5,.4,1) both}
.snb-bang{position:absolute;z-index:5;left:25%;top:9%;font-size:clamp(34px,6.6vh,56px);font-weight:900;line-height:1;color:#d2553f;text-shadow:0 0 6px #fff,0 0 12px #fff,0 3px 0 #fff;display:none;pointer-events:none}
.snb-root[data-dog="awake"] .snb-bang,.snb-root[data-dog="bark"] .snb-bang{display:block;animation:snb-pop .26s cubic-bezier(.2,1.6,.4,1) both}
.snb-bone{position:absolute;z-index:5;left:63%;top:45%;width:clamp(104px,28%,150px);transform:translate(-50%,-50%) rotate(-14deg);pointer-events:none;will-change:transform;filter:drop-shadow(0 4px 4px rgba(120,82,48,.28))}
.snb-bonesvg{display:block;width:100%;height:auto}
.snb-bone-fly{animation:snb-bonefly .64s cubic-bezier(.2,.7,.4,1) both}
.snb-bone-got{animation:snb-bonegot .34s ease-out both}
.snb-hand{position:absolute;right:-30%;top:-52%;width:58%;transform:rotate(-18deg);opacity:0;transition:opacity .08s ease}
.snb-handsvg{display:block;width:100%;height:auto}
.snb-root[data-hold="1"] .snb-hand{opacity:1;animation:snb-hand .28s ease-in-out infinite alternate}
.snb-bark{position:absolute;z-index:7;left:50%;top:57%;transform:translate(-50%,-50%);font-size:clamp(42px,9.4vh,70px);font-weight:900;color:#c94b35;letter-spacing:-.03em;text-shadow:0 3px 0 #fff,0 -3px 0 #fff,3px 0 0 #fff,-3px 0 0 #fff,0 0 16px #fff3d1,0 8px 14px rgba(120,60,40,.35);display:none;pointer-events:none;white-space:nowrap}
.snb-root[data-dog="bark"] .snb-bark{display:block;animation:snb-barkpop .64s cubic-bezier(.2,1.5,.4,1) both}
.snb-fx{position:absolute;inset:0;z-index:7;pointer-events:none;overflow:hidden}
.snb-fl{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(18px,3.2vh,26px);color:#4f8f77;text-shadow:0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff,0 6px 10px rgba(120,88,52,.3);white-space:nowrap;animation:snb-float .92s ease-out both}
.snb-fl-gold{color:#d98a2b}
.snb-splash{position:absolute;inset:0;z-index:12;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:none;background:radial-gradient(62% 46% at 50% 50%,rgba(255,243,209,.94),rgba(255,243,209,0) 74%);animation:snb-splashin .26s cubic-bezier(.2,1.4,.4,1) both;transition:opacity .18s ease,visibility 0s linear .18s}
.snb-root[data-phase="play"] .snb-splash,.snb-root[data-phase="finished"] .snb-splash,.snb-root[data-phase="stopped"] .snb-splash,.snb-root[data-phase="destroyed"] .snb-splash{opacity:0;visibility:hidden}
.snb-splash-top{font-size:clamp(20px,4.6vh,34px);font-weight:900;color:#4f8f77;letter-spacing:.02em;transform:rotate(-5deg);text-shadow:0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff}
.snb-splash-big{font-size:clamp(54px,15.5vh,106px);font-weight:900;color:#d9743a;letter-spacing:-.03em;transform:rotate(-4deg);line-height:1;text-shadow:0 3px 0 #fff,0 -3px 0 #fff,3px 0 0 #fff,-3px 0 0 #fff,0 0 18px #fff3d1,0 8px 14px rgba(168,118,79,.35)}
.snb-splash-sub{margin-top:5px;padding:3px 12px 4px;border-radius:999px;background:rgba(255,253,245,.85);border:1.5px solid #e0c39a;font-size:clamp(11px,1.9vh,14px);font-weight:800;color:#8a6646}
.snb-padwrap{position:relative;z-index:5;padding:10px clamp(10px,3vw,14px) 0}
.snb-pad{position:relative;width:100%;height:clamp(92px,15vh,124px);min-height:84px;border-radius:26px;border:2.5px solid #fffaf0;background:linear-gradient(180deg,#fffdf4 0%,#ffeec9 55%,#f3d49b 100%);box-shadow:0 5px 0 #c99a62,0 9px 18px rgba(120,88,52,.25),inset 0 2px 0 #fff,inset 0 0 0 6px rgba(255,255,255,.35);color:#7a5235;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;transition:transform 70ms ease-out,box-shadow 70ms ease-out,filter 70ms ease-out}
.snb-pad::before{content:"";position:absolute;inset:9px;border-radius:18px;border:2px dashed rgba(200,154,98,.55);pointer-events:none}
.snb-pad-on{transform:translateY(4px);box-shadow:0 1px 0 #c99a62,0 4px 10px rgba(120,88,52,.2),inset 0 2px 0 #fff,inset 0 -8px 16px rgba(226,180,110,.5);filter:brightness(1.04)}
.snb-padtxt{font-size:clamp(16px,2.8vh,21px);font-weight:900;letter-spacing:-.02em}
.snb-padsub{font-size:clamp(9.5px,1.5vh,12px);font-weight:800;color:#a07a58}
.snb-kk{display:inline-block;padding:0 6px 1px;border-radius:6px;background:#fffaf0;border:1.5px solid #d9a06a;color:#7a4a26;font-family:inherit}
.snb-over{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:clamp(8px,1.6vh,14px);background:linear-gradient(180deg,rgba(255,243,209,0) 0%,rgba(255,243,209,.55) 42%,rgba(255,243,209,.96) 72%);animation:snb-fade .3s ease both}
.snb-res{width:min(100%,380px);padding:clamp(10px,1.7vh,16px) 14px clamp(10px,1.6vh,14px);text-align:center;border-radius:24px;border:2.5px solid #a8764f;background:linear-gradient(180deg,#fffdf6,#fdeed0);box-shadow:0 7px 0 rgba(168,118,79,.4),inset 0 2px 0 #fff;animation:snb-up .4s cubic-bezier(.2,1.15,.4,1) both}
.snb-rtitle{font-size:clamp(13px,1.9vh,16px);font-weight:900;color:#8a5a38}
.snb-rscore{margin-top:2px;font-size:clamp(32px,5.4vh,46px);font-weight:900;color:#c9692f;line-height:1.1;font-variant-numeric:tabular-nums}
.snb-rscore small{font-size:.42em;margin-left:4px;color:#a07a58}
.snb-rbadge{display:inline-block;margin-top:5px;padding:3px 12px 4px;border-radius:999px;background:linear-gradient(180deg,#fff0b8,#ffd97a);border:1.5px solid #d9a04a;color:#7a4a10;font-size:clamp(11px,1.6vh,14px);font-weight:900;box-shadow:0 2px 0 rgba(200,154,74,.5)}
.snb-rbadge.snb-none{background:#f6e9d0;border-color:#dcc4a0;color:#9a7a58;box-shadow:none}
.snb-rsum{margin-top:6px;font-size:clamp(11.5px,1.7vh,14px);font-weight:800;color:#7a5a3e}
.snb-rnote{margin-top:4px;font-size:clamp(10px,1.4vh,12px);font-weight:700;color:#9c7c5c}
.snb-rdet{margin-top:3px;font-size:clamp(10px,1.4vh,12px);font-weight:700;color:#9c7c5c}
@keyframes snb-twitch{0%{transform:translateY(0)}100%{transform:translateY(-2.5px) scaleY(.82)}}
@keyframes snb-zzz{0%{transform:translate(0,0) rotate(-6deg);opacity:.55}100%{transform:translate(10px,-10px) rotate(8deg);opacity:1}}
@keyframes snb-pop{0%{transform:scale(.4) rotate(-10deg);opacity:0}70%{transform:scale(1.14) rotate(2deg);opacity:1}100%{transform:scale(1) rotate(0);opacity:1}}
@keyframes snb-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}45%{transform:translateX(5px)}70%{transform:translateX(-3px)}}
@keyframes snb-hand{0%{transform:rotate(-24deg) translate(-3%,2%)}100%{transform:rotate(-13deg) translate(3%,-3%)}}
@keyframes snb-bonefly{0%{opacity:1}15%{opacity:1}100%{transform:translate(calc(-50% + var(--snb-dx,90px)),calc(-50% + var(--snb-dy,-150px))) rotate(560deg);opacity:0}}
@keyframes snb-bonegot{0%{transform:translate(-50%,-50%) scale(1) rotate(-4deg)}55%{transform:translate(-50%,-50%) scale(1.18) rotate(8deg)}100%{transform:translate(-50%,-50%) scale(.2) rotate(30deg);opacity:0}}
@keyframes snb-barkpop{0%{transform:translate(-50%,-50%) scale(.3) rotate(-12deg);opacity:0}28%{transform:translate(-50%,-50%) scale(1.22) rotate(3deg);opacity:1}60%{transform:translate(-50%,-50%) scale(1) rotate(-2deg);opacity:1}100%{transform:translate(-50%,-58%) scale(1.04) rotate(0);opacity:1}}
@keyframes snb-float{0%{transform:translate(-50%,-30%) scale(.5);opacity:0}22%{transform:translate(-50%,-60%) scale(1.1);opacity:1}60%{transform:translate(-50%,-90%) scale(1);opacity:1}100%{transform:translate(-50%,-150%) scale(.96);opacity:0}}
@keyframes snb-splashin{0%{transform:scale(.6) rotate(-6deg);opacity:0}62%{transform:scale(1.08) rotate(1deg);opacity:1}100%{transform:scale(1) rotate(0);opacity:1}}
@keyframes snb-fade{0%{opacity:0}100%{opacity:1}}
@keyframes snb-up{0%{opacity:0;transform:translateY(22px) scale(.95)}100%{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.snb-root *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}`;

function noopState(){return{id:GID,keyPrefix:KPREFIX,phase:'noop',mode:'short',dogState:'sleep',running:false,finished:false,stopped:true,destroyed:false,alive:false,held:false,progress:0,progressPct:0,level:1,rounds:0,bones:0,misses:0,combo:0,maxCombo:0,score:0,baseScore:0,liveScore:0,boosterRate:0,boosterTier:'none',pulledPct:0,maxSpeedBonus:0,durationMs:DEFMS,timeLeftMs:0,splashLeftMs:0,stateLeftMs:0,boneX:B_X0/100,boneY:B_Y0/100,muted:false,stageW:0,stageH:0};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

var activeCtl=null;
function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[sneaky-bone] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?clamp(opts.durationMs,MINMS,MAXMS):DEFMS;
var mode=dur<LONGMS?'short':'long';
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var th=boostTh(dur);
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
var finished=false,stopped=false,destroyed=false,phase='splash',dogState='sleep';
var keyHeld=false,ptrHeld=false,ptrId=null,muted=false,userActed=false;
var progress=0,level=1,bones=0,misses=0,combo=0,maxCombo=0,rounds=0,pulledPct=0,speedMax=0,baseScore=0,finalScore=0;
var boneStartedAt=0,idealMs=nominalIdeal(1);
var startedAt=nowT(),lastT=startedAt,endAt=startedAt+dur,splashUntil=startedAt+SPLASH_MS,stateUntil=splashUntil;
var stepAcc=0,stepSide=0,padOn=false;
var lastScoreTxt='',lastBoneTxt='',lastComboTxt='';
var timers=new Set(),rafId=0,actx=null,noiseBuf=null,seed=24680,closeTimer=0;
var overEl=null,stage=null,padEl=null;

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

/* ── 스타일·DOM ── */
ensureStyle();
var rootEl=mk('div','snb-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
rootEl.setAttribute('data-phase','splash');
rootEl.setAttribute('data-dog','sleep');
rootEl.setAttribute('data-hold','0');
if(reduceMotion)rootEl.setAttribute('data-reduce','1');

var card=mk('div','snb-card');
var hud=mk('div','snb-hud');
function chip(lab){var c=mk('div','snb-chip');c.appendChild(mk('span','snb-chiplab',lab));var v=mk('b','snb-chipval','0');c.appendChild(v);return{el:c,val:v};}
var chScore=chip('점수'),chBone=chip('뼈다귀'),chCombo=chip('연속');
hud.appendChild(chScore.el);hud.appendChild(chBone.el);hud.appendChild(chCombo.el);
var muteBtn=mk('button','snb-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
hud.appendChild(muteBtn);
var barWrap=mk('div','snb-bar');var barFill=mk('div','snb-barfill');barWrap.appendChild(barFill);

stage=mk('div','snb-stage');
var bgEl=bgSvg();bgEl.setAttribute('data-art','bg-watercolor');stage.appendChild(bgEl);
stage.appendChild(guideSvg());
var goalEl=mk('div','snb-goal','목표');goalEl.setAttribute('data-art','goal-marker');stage.appendChild(goalEl);
var dogEl=mk('div','snb-dog');dogEl.setAttribute('data-art','dog');dogEl.appendChild(dogSvg());stage.appendChild(dogEl);
var zzz=mk('div','snb-zzz');zzz.setAttribute('data-art','zzz');zzz.setAttribute('aria-hidden','true');
zzz.appendChild(mk('span','snb-z1','Z'));zzz.appendChild(mk('span','snb-z2','z'));zzz.appendChild(mk('span','snb-z3','z'));
stage.appendChild(zzz);
var sayEl=mk('div','snb-say','...?');sayEl.setAttribute('data-art','suspicion-bubble');sayEl.setAttribute('aria-hidden','true');stage.appendChild(sayEl);
var bangEl=mk('div','snb-bang','!');bangEl.setAttribute('data-art','awake-mark');bangEl.setAttribute('aria-hidden','true');stage.appendChild(bangEl);
var boneEl=mk('div','snb-bone');boneEl.setAttribute('data-art','bone-item');boneEl.setAttribute('aria-hidden','true');
boneEl.appendChild(boneSvg());
var handEl=mk('div','snb-hand');handEl.setAttribute('data-art','sneak-hand');handEl.setAttribute('aria-hidden','true');handEl.appendChild(handSvg());boneEl.appendChild(handEl);
stage.appendChild(boneEl);
var barkEl=mk('div','snb-bark','컹!');barkEl.setAttribute('data-art','bark-text');barkEl.setAttribute('aria-hidden','true');stage.appendChild(barkEl);
var fxEl=mk('div','snb-fx');fxEl.setAttribute('aria-hidden','true');stage.appendChild(fxEl);
var splash=mk('div','snb-splash');splash.setAttribute('data-art','command-banner');
splash.appendChild(mk('span','snb-splash-top','살금살금!'));
splash.appendChild(mk('span','snb-splash-big','멈춰!'));
splash.appendChild(mk('span','snb-splash-sub','눈 뜨면 바로 손 떼기!'));
stage.appendChild(splash);

var padWrap=mk('div','snb-padwrap');
padEl=mk('div','snb-pad');padEl.setAttribute('data-art','cushion-pad');padEl.setAttribute('aria-hidden','true');
padEl.appendChild(mk('span','snb-padtxt','꾹 눌러 살금살금!'));
var sub=mk('span','snb-padsub');sub.appendChild(document.createTextNode('누르고 있기 · '));sub.appendChild(mk('kbd','snb-kk','Space'));padEl.appendChild(sub);
padWrap.appendChild(padEl);

card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(padWrap);
rootEl.appendChild(card);
container.appendChild(rootEl);

/* ── 사운드(Web Audio 합성, 무음·헤드리스 안전) ── */
function ac(){
if(muted)return null;
try{
if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;actx=new AC();}
if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}
return actx;
}catch(e){actx=null;return null;}
}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}noiseBuf=null;}
function getNoise(c){
if(noiseBuf)return noiseBuf;
var sr=c.sampleRate||44100,len=Math.floor(sr*0.9),buf=c.createBuffer(1,len,sr),d=buf.getChannelData(0),i;
for(i=0;i<len;i++){seed=(seed*1664525+1013904223)>>>0;d[i]=seed/2147483648-1;}
noiseBuf=buf;return buf;
}
function tone(freq,durMs,type,vol,delayMs,endFreq){
var c=muted?null:ac();if(!c)return;
try{
var t0=c.currentTime+(delayMs||0)/1000,d=durMs/1000;
var o=c.createOscillator(),g=c.createGain();
o.type=type||'sine';o.frequency.setValueAtTime(freq,t0);
if(endFreq&&o.frequency.exponentialRampToValueAtTime)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t0+d);
g.gain.setValueAtTime(0.0001,t0);
g.gain.exponentialRampToValueAtTime(vol||0.1,t0+0.01);
g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
o.connect(g);g.connect(c.destination);
o.start(t0);o.stop(t0+d+0.03);
}catch(e){}
}
function nz(durMs,vol,freq,q,delayMs){
var c=muted?null:ac();if(!c)return;
try{
var t0=c.currentTime+(delayMs||0)/1000,d=durMs/1000;
var sn=c.createBufferSource();sn.buffer=getNoise(c);
var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=q||0.8;
var g=c.createGain();g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
sn.connect(flt);flt.connect(g);g.connect(c.destination);
sn.start(t0);sn.stop(t0+d+0.03);
}catch(e){}
}
function sfxStep(side){tone(side?540:480,28,'triangle',0.022);}
function sfxSuspect(){tone(987.77,70,'sine',0.06);tone(1318.51,90,'sine',0.05,90);}
function sfxPeek(){tone(1174.66,45,'triangle',0.05,0,1567.98);}
function sfxBark(){nz(90,0.16,820,0.9,0);tone(430,110,'sawtooth',0.13,0,190);nz(110,0.14,680,1,130);tone(360,130,'square',0.1,130,150);tone(300,150,'sawtooth',0.09,150,140);}
function sfxSuccess(){var a=[523.25,659.25,783.99,1046.5],i;for(i=0;i<a.length;i++)tone(a[i],130,'triangle',0.085,i*70);tone(1567.98,220,'sine',0.05,300);}
function sfxEnd(){tone(523.25,170,'triangle',0.08,0);tone(659.25,170,'triangle',0.075,110);tone(783.99,260,'triangle',0.085,220);}

/* ── 판 상태 ── */
function held(){return ptrHeld||keyHeld;}
function liveScore(){return baseScore+(progress>0?Math.round(progress*DIST_PTS/100):0);}
function bonePos(p){var q=clamp(p,0,100)/100;return{x:B_X0+(B_X1-B_X0)*q+Math.sin(q*Math.PI)*5,y:B_Y0+(B_Y1-B_Y0)*q};}
function updateBar(now){var rem=clamp(endAt-now,0,dur);barFill.style.width=(rem/dur*100).toFixed(2)+'%';if(rem<=1500&&rem>0)barWrap.classList.add('snb-low');else barWrap.classList.remove('snb-low');}
function floatText(text,xp,yp,cls){
if(reduceMotion)return;
var d=mk('div','snb-fl '+(cls||''),text);d.style.left=xp+'%';d.style.top=yp+'%';
fxEl.appendChild(d);later(function(){if(d.parentNode)d.parentNode.removeChild(d);},980);
}
function shake(){if(reduceMotion)return;stage.classList.remove('snb-shake');void stage.offsetWidth;stage.classList.add('snb-shake');later(function(){stage.classList.remove('snb-shake');},420);}

function setDog(s,now){
dogState=s;rootEl.setAttribute('data-dog',s);
if(s==='sleep'){stateUntil=now+sleepMs(level);}
else if(s==='warn'){stateUntil=now+warnMs();sfxSuspect();}
else if(s==='awake'){stateUntil=now+awakeMs(level);sfxPeek();}
else if(s==='happy'){stateUntil=now+RESET_MS;}
else if(s==='bark'){stateUntil=now+BARK_MS;}
else if(s==='stun'){stateUntil=now+STUN_MS;}
}
function beginBone(now){
rounds++;progress=0;stepAcc=0;boneStartedAt=now;idealMs=nominalIdeal(level);
boneEl.style.removeProperty('--snb-dx');boneEl.style.removeProperty('--snb-dy');
boneEl.className='snb-bone';
setDog('sleep',now);render();
}
function success(now){
if(dogState==='happy'||dogState==='bark')return;
var boneMs=now-boneStartedAt;
var sf=clamp((1.5*idealMs-boneMs)/(0.5*idealMs),0,1);
var spd=Math.round(SPEED_PTS*sf);
bones++;combo++;if(combo>maxCombo)maxCombo=combo;
var cb=COMBO_PTS*Math.min(combo-1,COMBO_CAP);
var gain=DIST_PTS+spd+cb;
baseScore+=gain;
if(spd>speedMax)speedMax=spd;
pulledPct+=100;progress=0;
level=1+bones;
boneEl.className='snb-bone snb-bone-got';
setDog('happy',now);
sfxSuccess();
floatText('+'+gain+' 냠!',bonePos(100).x,bonePos(100).y-4,'snb-fl-gold');
}
function fail(now){
if(dogState==='bark'||dogState==='stun'||dogState==='happy')return;
misses++;combo=0;pulledPct+=progress;
var dirx=Math.random()<0.5?-1:1;
boneEl.style.setProperty('--snb-dx',(dirx*(70+Math.round(Math.random()*30)))+'px');
boneEl.style.setProperty('--snb-dy',(-140-Math.round(Math.random()*40))+'px');
boneEl.className='snb-bone snb-bone-fly';
progress=0;
setDog('bark',now);
sfxBark();shake();
}
function stepDog(now,dt){
if(now>=endAt){timeUp(now);return;}
var s=dogState;
if(s==='sleep'||s==='warn'||s==='awake'){
if(now>=stateUntil){
if(s==='sleep'){setDog('warn',now);}
else if(s==='warn'){setDog('awake',now);}
else{setDog('sleep',now);}
s=dogState;
}
if(s==='sleep'||s==='warn'){
if(held()){
progress+=PULL_RATE*dt;
stepAcc+=dt*1000;
if(stepAcc>=STEP_MS){stepAcc=0;stepSide^=1;sfxStep(stepSide);}
if(progress>=100){progress=100;success(now);return;}
}else{stepAcc=0;}
}else if(s==='awake'&&held()){fail(now);return;}
}else if(s==='happy'){
if(now>=stateUntil){if(mode==='short'){finish();return;}beginBone(now);}
}else if(s==='bark'){
if(now>=stateUntil){if(mode==='short'){finish();return;}setDog('stun',now);}
}else if(s==='stun'){
if(now>=stateUntil){beginBone(now);}
}
}
function timeUp(now){
if(finished||stopped||destroyed)return;
if(dogState==='sleep'||dogState==='warn'||dogState==='awake'){
if(progress>0){baseScore+=Math.round(progress*DIST_PTS/100);pulledPct+=progress;}
}
progress=0;
finish();
}
function deadline(){
if(!runningNow())return;
var now=nowT();
if(now>=endAt-2){timeUp(now);return;}
later(deadline,Math.max(4,endAt-now));
}
function render(){
var live=liveScore();
if(lastScoreTxt!==String(live)){lastScoreTxt=String(live);chScore.val.textContent=String(live);}
if(lastBoneTxt!==String(bones)){lastBoneTxt=String(bones);chBone.val.textContent=String(bones);}
if(lastComboTxt!==String(combo)){lastComboTxt=String(combo);chCombo.val.textContent=String(combo);}
if(dogState==='sleep'||dogState==='warn'||dogState==='awake'){
var bp=bonePos(progress);
boneEl.style.left=bp.x.toFixed(2)+'%';
boneEl.style.top=bp.y.toFixed(2)+'%';
boneEl.style.transform='translate(-50%,-50%) rotate('+(-14+16*progress/100).toFixed(1)+'deg)';
}
var hv=held()&&(dogState==='sleep'||dogState==='warn');
if(hv!==padOn){padOn=hv;rootEl.setAttribute('data-hold',hv?'1':'0');padEl.classList.toggle('snb-pad-on',hv);}
}
function tick(){
if(!runningNow())return;
var now=nowT();
var dt=Math.min(60,Math.max(0,now-lastT))/1000;
lastT=now;
if(phase==='splash'){
if(now>=splashUntil){phase='play';rootEl.setAttribute('data-phase','play');beginBone(now);}
}else if(phase==='play'){
stepDog(now,dt);
}
if(runningNow()){updateBar(now);render();rafId=raf(tick);}
}

/* ── 입력 ── */
function pressDown(){
userActed=true;if(!muted)ac();
if(phase!=='play')return;
if(dogState==='awake'){fail(nowT());return;}
if(dogState==='sleep'||dogState==='warn'){render();}
}
function onDown(e){
if(e.target&&e.target.closest&&e.target.closest('.snb-mute'))return;
if(e.button!=null&&e.button>0)return;
if(ptrId!==null)return;
ptrId=(e.pointerId!=null?e.pointerId:1);
ptrHeld=true;
pressDown();
}
function onUp(e){
if(ptrId===null)return;
if(e.pointerId!=null&&e.pointerId!==ptrId)return;
ptrId=null;ptrHeld=false;
}
function onKey(e){
if(!isSpace(e))return;
if(isType(e.target))return;
if(e.ctrlKey||e.metaKey||e.altKey)return;
if(e.preventDefault)e.preventDefault();
if(e.repeat)return;
if(keyHeld)return;
keyHeld=true;
pressDown();
}
function onKeyUp(e){if(!isSpace(e))return;if(keyHeld){keyHeld=false;}}
function onBlur(){ptrId=null;ptrHeld=false;keyHeld=false;}
function onMute(){
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted&&userActed){ac();tone(880,90,'sine',0.06,0);}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
document.removeEventListener('keyup',onKeyUp,false);
document.removeEventListener('pointerup',onUp,false);
document.removeEventListener('pointercancel',onUp,false);
rootEl.removeEventListener('pointerdown',onDown,false);
muteBtn.removeEventListener('click',onMute,false);
if(root.removeEventListener)root.removeEventListener('blur',onBlur,false);
}

/* ── 결과·종료 ── */
function statO(){
var rate=boosterFor(baseScore,dur);
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),mode:mode,bones:bones,misses:misses,rounds:rounds,combo:combo,maxCombo:maxCombo,distancePct:Math.round(pulledPct),maxSpeedBonus:speedMax,durationMs:dur};
}
function showResult(){
if(overEl)return;
var rate=boosterFor(baseScore,dur);
overEl=mk('div','snb-over');
var res=mk('div','snb-res');res.setAttribute('role','status');
res.appendChild(mk('div','snb-rtitle',GNAME+' 결과'));
var rsc=mk('div','snb-rscore',String(finalScore));rsc.appendChild(mk('small','','점'));res.appendChild(rsc);
res.appendChild(mk('div','snb-rbadge'+(rate>0?'':' snb-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
var sum=mode==='short'
?(bones>0?'뼈다귀 냠냠 성공!':'앗, 컹! 들켰어요')+' · 컹! '+misses+'번 · 당긴 거리 '+Math.round(pulledPct)+'%'
:'성공 '+bones+'번 · 최고 연속 '+maxCombo+' · 컹! '+misses+'번 · 당긴 거리 '+Math.round(pulledPct)+'%';
res.appendChild(mk('div','snb-rsum',sum));
res.appendChild(mk('div','snb-rnote','부스터 기준('+secLabel(dur)+'): '+th.hi+'점 이상 +6% · '+th.mid+'점 이상 +3%'));
res.appendChild(mk('div','snb-rdet','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점 · 제한시간 '+secLabel(dur)));
overEl.appendChild(res);card.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();detach();
ptrHeld=false;keyHeld=false;ptrId=null;
rootEl.setAttribute('data-hold','0');
padEl.classList.remove('snb-pad-on');
barFill.style.width='0%';
var rate=boosterFor(baseScore,dur);
finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
var live=finalScore;if(lastScoreTxt!==String(live)){lastScoreTxt=String(live);chScore.val.textContent=String(live);}
phase='finished';rootEl.setAttribute('data-phase','finished');
sfxEnd();
if(!closeTimer)closeTimer=setTimeout(function(){closeTimer=0;cA();},1000);
showResult();
var st=statO();
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[sneaky-bone] onFinish error:',err);}}
if(activeCtl===ctl)activeCtl=null;
}
function stop(){
if(stopped||destroyed)return;
stopped=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();detach();
ptrHeld=false;keyHeld=false;ptrId=null;
padEl.classList.remove('snb-pad-on');
if(!finished){phase='stopped';rootEl.setAttribute('data-phase','stopped');}
cA();
if(activeCtl===ctl)activeCtl=null;
}
function destroy(){
if(destroyed)return;
destroyed=true;stopped=true;
if(rafId){caf(rafId);rafId=0;}
if(closeTimer){clearTimeout(closeTimer);closeTimer=0;}
clearTimers();detach();
cA();
if(overEl&&overEl.parentNode)overEl.parentNode.removeChild(overEl);
if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
phase='destroyed';rootEl.setAttribute('data-phase','destroyed');
removeStyleIfUnused();
if(activeCtl===ctl)activeCtl=null;
}
function getState(){
var live=runningNow(),now=nowT(),rate=boosterFor(baseScore,dur),bp=bonePos(progress);
return{id:GID,keyPrefix:KPREFIX,phase:phase,mode:mode,dogState:dogState,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
held:held(),progress:r3(progress/100),progressPct:r3(progress),level:level,rounds:rounds,bones:bones,misses:misses,combo:combo,maxCombo:maxCombo,
score:finished?finalScore:liveScore(),baseScore:baseScore,liveScore:liveScore(),boosterRate:rate,boosterTier:tierFor(rate),
pulledPct:Math.round(pulledPct),maxSpeedBonus:speedMax,durationMs:dur,
timeLeftMs:live?Math.max(0,Math.min(dur,endAt-now)):0,
splashLeftMs:phase==='splash'?Math.max(0,splashUntil-now):0,
stateLeftMs:live?Math.max(0,stateUntil-now):0,
boneX:r3(bp.x/100),boneY:r3(bp.y/100),muted:muted,stageW:stage.clientWidth||0,stageH:stage.clientHeight||0};
}

/* ── 시작 ── */
rootEl.addEventListener('pointerdown',onDown,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
document.addEventListener('keyup',onKeyUp,false);
document.addEventListener('pointerup',onUp,false);
document.addEventListener('pointercancel',onUp,false);
if(root.addEventListener)root.addEventListener('blur',onBlur,false);
updateBar(startedAt);
render();
rafId=raf(tick);
later(deadline,dur);
var ctl={stop:stop,destroy:destroy,getState:getState};
activeCtl=ctl;
return ctl;
}
function topStop(){if(activeCtl)activeCtl.stop();}
function topDestroy(){if(activeCtl)activeCtl.destroy();activeCtl=null;}

var SneakyBoneAPI={id:GID,name:GNAME,emoji:GEMO,keyPrefix:KPREFIX,start:start,stop:topStop,destroy:topDestroy};
if(root)root.SneakyBoneGame=SneakyBoneAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=SneakyBoneAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
