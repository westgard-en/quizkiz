/*!
 * 🫧 버블랩 톡톡! (bubble-pop) — Quizkiz 10초 미니게임 (단일 JS + 인라인 CSS·SVG, 외부 요청 0)
 * window.BubblePopGame = { id:'bubble-pop', name:'🫧 버블랩 톡톡!', emoji:'🫧', start } (CommonJS module.exports)
 * start(container, { durationMs: 10000, onFinish(score, stats) }) -> { stop(), destroy(), getState() }
 * · 비DOM container → console.warn + no-op · durationMs 비유효 → 10000
 * · onFinish(score, stats): 자연 종료 시 정확히 1회, stop()/destroy() 시 0회
 *   stats = { score, baseScore, boosterRate, boosterTier, golden, sheets, misses, combo, maxCombo, durationMs }
 * · 4×4 시트(1~2판) → 3판부터 5×4(20칸) 확장 · 금빛 버블만 +2점+콤보 · 투명 버블 오터치 = 실수+콤보 0
 * · 한 판의 금빛을 모두 터뜨리면 시트 클리어 보너스 +2점 + 새 시트 즉시 리필(150ms 입력 유예)
 * · 부스터(10초 기준): 20점↑ +6% / 10~19점 +3% / 9점↓ +0% · 30초 ×3(60/30) · 60초 ×6(120/60)
 * · 조작: 마우스 클릭·모바일 터치, PC 방향키 커서 이동 + Enter/Space 톡톡
 * · Web Audio 합성(뽁! 젤리 팝·둔한 눌림·시트 클리어 아르페지오·종료 차임) + HUD 🔊/🔇
 * · 아트: 영롱한 파스텔 글래스모피즘·투명 젤리풍 · 주요 오브젝트 data-art 부착 · prefers-reduced-motion 대응
 */
(function(root){
'use strict';
var GID='bubble-pop',GNAME='🫧 버블랩 톡톡!',GEMO='🫧';
var SATTR='data-qk-style',SVALUE='bubble-pop',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,GOLD_PTS=2,CLEAR_BONUS=2,GRACE_MS=150;
var BOOST_HI=20,BOOST_MID=10;
var SMALL_COLS=4,BIG_COLS=5,ROWS=4,BIG_FROM_SHEET=3,GOLD_SMALL=4,GOLD_BIG=5;

function sheetPlan(no){return no>=BIG_FROM_SHEET?{cols:BIG_COLS,gold:GOLD_BIG}:{cols:SMALL_COLS,gold:GOLD_SMALL};}
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;}
function sv(tag,a){var n=document.createElementNS(SVGNS,tag);if(a)for(var k in a)if(Object.prototype.hasOwnProperty.call(a,k)&&a[k]!=null)n.setAttribute(k,String(a[k]));return n;}
function sc(p,tag,a){var n=sv(tag,a);p.appendChild(n);return n;}
function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
function randInt(n){return Math.floor(Math.random()*n);}
function nowT(){return(root.performance&&typeof root.performance.now==='function')?root.performance.now():Date.now();}
function raf(cb){return root.requestAnimationFrame?root.requestAnimationFrame(cb):setTimeout(cb,16);}
function caf(id){if(root.cancelAnimationFrame)root.cancelAnimationFrame(id);else clearTimeout(id);}
function isType(node){if(!node||!node.tagName)return false;var tag=String(node.tagName).toUpperCase();return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||node.isContentEditable===true;}
function secLabel(ms){var s=Math.round(ms/100)/10;return (s===Math.floor(s)?String(s):s.toFixed(1));}
function ensureStyle(){if(document.querySelector('style['+SATTR+'="'+SVALUE+'"]'))return;var st=mk('style');st.setAttribute(SATTR,SVALUE);st.textContent=CSS_TEXT;(document.head||document.documentElement).appendChild(st);}
function removeStyleIfUnused(){if(document.querySelector('[data-qk-game="'+GID+'"]'))return;var st=document.querySelector('style['+SATTR+'="'+SVALUE+'"]');if(st&&st.parentNode)st.parentNode.removeChild(st);}

/* ── 인라인 SVG: 금빛 별빛 반짝임(네 갈래 별 + 작은 별 + 점) ── */
function sparkSvg(cls){
var s=sv('svg',{viewBox:'0 0 40 40',class:cls,'aria-hidden':'true',focusable:'false'});
s.setAttribute('data-art','sparkle');
sc(s,'path',{d:'M20 1.5 L23.6 16.4 L38.5 20 L23.6 23.6 L20 38.5 L16.4 23.6 L1.5 20 L16.4 16.4 Z',fill:'#FFFDF2'});
sc(s,'path',{d:'M20 8.2 L21.9 18.1 L31.8 20 L21.9 21.9 L20 31.8 L18.1 21.9 L8.2 20 L18.1 18.1 Z',fill:'#FFE68A',opacity:'0.9'});
sc(s,'path',{d:'M31.4 2.4 L32.9 6.1 L36.6 7.6 L32.9 9.1 L31.4 12.8 L29.9 9.1 L26.2 7.6 L29.9 6.1 Z',fill:'#FFFFFF',opacity:'0.95'});
sc(s,'circle',{cx:7.2,cy:31.2,r:1.9,fill:'#FFFFFF',opacity:'0.9'});
return s;
}

var CSS_TEXT=`.bbp-root,.bbp-root *,.bbp-root *::before,.bbp-root *::after{box-sizing:border-box}
.bbp-root{--bbp-ink:#3F3566;--bbp-ink2:#6C6294;position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.6vw,14px);padding-bottom:calc(clamp(6px,1.6vw,14px) + env(safe-area-inset-bottom,0px));color:var(--bbp-ink);line-height:1.15;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;background:radial-gradient(58% 44% at 8% 2%,rgba(196,181,253,.62) 0%,rgba(196,181,253,0) 70%),radial-gradient(56% 42% at 98% 8%,rgba(153,246,228,.58) 0%,rgba(153,246,228,0) 70%),radial-gradient(52% 44% at 92% 96%,rgba(253,186,166,.55) 0%,rgba(253,186,166,0) 70%),radial-gradient(54% 46% at 4% 94%,rgba(167,243,208,.52) 0%,rgba(167,243,208,0) 70%),linear-gradient(155deg,#F4EEFF 0%,#E3F5FF 32%,#FFF1E7 64%,#E8FCF2 100%)}
.bbp-aurora{position:absolute;inset:-14%;z-index:0;pointer-events:none;overflow:hidden}
.bbp-aurora::before{content:"";position:absolute;left:-6%;top:-10%;width:62%;height:58%;border-radius:50%;filter:blur(6px);background:radial-gradient(closest-side,rgba(186,168,255,.55),rgba(186,168,255,.18) 55%,rgba(186,168,255,0) 100%);animation:bbp-drift1 13s ease-in-out infinite alternate}
.bbp-aurora::after{content:"";position:absolute;right:-8%;bottom:-12%;width:66%;height:60%;border-radius:50%;filter:blur(6px);background:radial-gradient(closest-side,rgba(255,196,168,.52),rgba(255,196,168,.16) 55%,rgba(255,196,168,0) 100%);animation:bbp-drift2 15s ease-in-out infinite alternate}
.bbp-blob{position:absolute;border-radius:50%;filter:blur(8px);pointer-events:none}
.bbp-blob-a{left:30%;top:-8%;width:56%;height:44%;background:radial-gradient(closest-side,rgba(140,232,255,.5),rgba(140,232,255,0) 100%);animation:bbp-drift3 17s ease-in-out infinite alternate}
.bbp-blob-b{left:6%;bottom:4%;width:50%;height:42%;background:radial-gradient(closest-side,rgba(164,244,206,.48),rgba(164,244,206,0) 100%);animation:bbp-drift2 19s ease-in-out infinite alternate-reverse}
.bbp-frame{position:relative;z-index:2;display:flex;flex-direction:column;gap:clamp(5px,1.2vh,10px);width:min(100%,520px);height:min(100%,780px);max-height:100%;padding:clamp(9px,1.9vh,16px) clamp(9px,2.6vw,16px);border-radius:clamp(22px,4.6vw,32px);border:1.5px solid rgba(255,255,255,.82);background:linear-gradient(168deg,rgba(255,255,255,.48) 0%,rgba(255,255,255,.22) 48%,rgba(255,255,255,.16) 100%);box-shadow:0 20px 44px rgba(112,96,170,.2),0 4px 12px rgba(112,96,170,.08),inset 0 2px 0 rgba(255,255,255,.9),inset 0 -12px 28px rgba(170,200,255,.22);-webkit-backdrop-filter:blur(14px) saturate(1.18);backdrop-filter:blur(14px) saturate(1.18)}
.bbp-hud{display:flex;align-items:center;gap:7px}
.bbp-scorebox,.bbp-combobox{display:flex;align-items:baseline;gap:5px;padding:5px 11px 6px;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(255,255,255,.42));border:1.5px solid rgba(255,255,255,.9);box-shadow:0 3px 10px rgba(128,110,190,.14),inset 0 1px 0 #fff}
.bbp-scorebox{flex:1 1 auto;min-width:0}
.bbp-combobox{flex:0 0 auto;transition:background .15s,box-shadow .15s}
.bbp-lab{font-size:clamp(11px,1.55vh,13px);font-weight:800;color:var(--bbp-ink2);letter-spacing:.02em;white-space:nowrap}
.bbp-scorev{font-size:clamp(22px,3.5vh,30px);font-weight:900;color:var(--bbp-ink);line-height:1;font-variant-numeric:tabular-nums}
.bbp-combov{font-size:clamp(17px,2.7vh,23px);font-weight:900;color:#5A4E86;line-height:1;font-variant-numeric:tabular-nums}
.bbp-combobox.bbp-hot{background:linear-gradient(180deg,#FFF6C8,#FFD96A 62%,#FFC13C);border-color:#FFF3C0;box-shadow:0 3px 14px rgba(255,180,40,.45),inset 0 1px 0 #fff}
.bbp-combobox.bbp-hot .bbp-lab{color:#7A5200}
.bbp-combobox.bbp-hot .bbp-combov{color:#5A3A00}
.bbp-combobox.bbp-bump .bbp-combov{animation:bbp-combobump 220ms cubic-bezier(.2,1.5,.4,1)}
.bbp-mute{flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.95);background:linear-gradient(180deg,rgba(255,255,255,.85),rgba(240,236,255,.55));color:#4A4070;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 9px rgba(120,100,180,.2),inset 0 1px 0 #fff}
.bbp-mute:focus-visible{outline:3px solid rgba(126,102,232,.7);outline-offset:2px}
.bbp-mute:active{transform:translateY(1px)}
.bbp-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 4px}
.bbp-sheetlab{font-size:clamp(11px,1.55vh,13px);font-weight:900;color:#5B5185;letter-spacing:.01em;white-space:nowrap}
.bbp-sheetlab b{font-size:1.12em;color:var(--bbp-ink)}
.bbp-goldinfo{display:flex;align-items:center;gap:5px;font-size:clamp(10px,1.45vh,12px);font-weight:800;color:#8A6210;white-space:nowrap}
.bbp-golddots{display:inline-flex;align-items:center;gap:3px;margin-left:2px}
.bbp-golddot{width:9px;height:9px;border-radius:50%;background:rgba(140,124,184,.2);box-shadow:inset 0 1px 2px rgba(90,70,140,.25);transition:background .18s,box-shadow .18s}
.bbp-golddot.bbp-on{background:radial-gradient(circle at 35% 30%,#FFF7C4 0%,#FFD652 52%,#EFA912 100%);box-shadow:0 0 6px rgba(255,196,50,.9),0 1px 0 rgba(255,255,255,.7)}
.bbp-time{position:relative;height:10px;border-radius:999px;background:rgba(255,255,255,.5);overflow:hidden;box-shadow:inset 0 1px 3px rgba(90,80,140,.22),0 1px 0 rgba(255,255,255,.8)}
.bbp-timefill{display:block;height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#B8A4FF 0%,#8FE0FF 38%,#FFD3B0 72%,#9FF0CE 100%);box-shadow:0 0 8px rgba(160,200,255,.75)}
.bbp-time.bbp-low .bbp-timefill{background:linear-gradient(90deg,#FF9EB8,#FFC29E)}
.bbp-stage{position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center}
.bbp-deco{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.bbp-deco-b{position:absolute;display:block;border-radius:50%;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.96) 0%,rgba(255,255,255,.52) 16%,rgba(255,255,255,.12) 36%,rgba(186,200,255,.22) 70%,rgba(255,255,255,.5) 100%);border:1.5px solid rgba(255,255,255,.78);box-shadow:inset 0 2px 5px rgba(255,255,255,.9),inset 0 -4px 8px rgba(150,170,235,.25),0 4px 10px rgba(110,120,190,.12);opacity:.8;animation:bbp-bob 6s ease-in-out infinite alternate}
.bbp-deco-b::before{content:"";position:absolute;left:16%;top:12%;width:34%;height:22%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.95),rgba(255,255,255,0));transform:rotate(-24deg)}
.bbp-deco-b1{left:4%;top:6%;width:clamp(24px,6.5vmin,46px);height:clamp(24px,6.5vmin,46px);animation-delay:-1s}
.bbp-deco-b2{right:5%;top:4%;width:clamp(16px,4.5vmin,32px);height:clamp(16px,4.5vmin,32px);animation-delay:-2.4s}
.bbp-deco-b3{left:7%;bottom:5%;width:clamp(30px,8vmin,58px);height:clamp(30px,8vmin,58px);animation-delay:-3.2s}
.bbp-deco-b4{right:7%;bottom:4%;width:clamp(20px,5.5vmin,40px);height:clamp(20px,5.5vmin,40px);animation-delay:-.6s}
.bbp-deco-b5{left:25%;top:3%;width:clamp(10px,3vmin,20px);height:clamp(10px,3vmin,20px);animation-delay:-4s}
.bbp-deco-b6{right:27%;bottom:2%;width:clamp(12px,3.5vmin,24px);height:clamp(12px,3.5vmin,24px);animation-delay:-2s}
.bbp-deco-b7{left:2%;top:44%;width:clamp(12px,3.5vmin,24px);height:clamp(12px,3.5vmin,24px);animation-delay:-5s}
.bbp-deco-b8{right:1%;top:42%;width:clamp(14px,4vmin,28px);height:clamp(14px,4vmin,28px);animation-delay:-1.6s}
.bbp-sheet{position:relative;display:inline-flex;align-items:center;justify-content:center;padding:var(--bbp-pad,12px);border-radius:clamp(20px,4vw,30px);background:radial-gradient(90% 70% at 12% 6%,rgba(198,186,255,.34) 0%,rgba(198,186,255,0) 60%),radial-gradient(80% 60% at 94% 96%,rgba(255,196,168,.3) 0%,rgba(255,196,168,0) 60%),linear-gradient(158deg,rgba(255,255,255,.44) 0%,rgba(255,255,255,.22) 55%,rgba(255,255,255,.14) 100%);border:1.5px solid rgba(255,255,255,.85);box-shadow:inset 0 2px 0 rgba(255,255,255,.92),inset 0 -12px 26px rgba(178,164,255,.18),0 16px 32px rgba(120,100,180,.16)}
.bbp-sheet::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(118deg,rgba(255,255,255,0) 20%,rgba(255,255,255,.32) 36%,rgba(255,255,255,0) 52%);opacity:.7}
.bbp-sheet.bbp-clearflash{animation:bbp-sheetflash 560ms ease-out both}
.bbp-grid{position:relative;z-index:1;display:grid;justify-content:center;justify-items:center}
.bbp-bubble{position:relative;display:block;width:100%;height:100%;margin:0;padding:0;border:0;background:none;font:inherit;color:inherit;-webkit-appearance:none;appearance:none;border-radius:50%;cursor:pointer;isolation:isolate;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.bbp-bubble:focus{outline:none}
.bbp-bubble:focus-visible{outline:3px solid rgba(116,92,228,.6);outline-offset:2px}
.bbp-bubble:disabled{cursor:default}
.bbp-bubble[data-tint="0"]{--bbp-tint:186,176,255}
.bbp-bubble[data-tint="1"]{--bbp-tint:138,224,244}
.bbp-bubble[data-tint="2"]{--bbp-tint:255,192,164}
.bbp-bubble[data-tint="3"]{--bbp-tint:152,236,204}
.bbp-bub{position:absolute;inset:5%;z-index:1;display:block;border-radius:50%;pointer-events:none;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.98) 0%,rgba(255,255,255,.62) 13%,rgba(255,255,255,.16) 34%,rgba(255,255,255,0) 50%),radial-gradient(circle at 68% 80%,rgba(255,255,255,.5) 0%,rgba(255,255,255,0) 34%),radial-gradient(circle at 50% 50%,rgba(255,255,255,.34) 0%,rgba(255,255,255,.15) 50%,rgba(var(--bbp-tint,186,176,255),.34) 76%,rgba(var(--bbp-tint,186,176,255),.52) 91%,rgba(255,255,255,.72) 100%);border:1.5px solid rgba(255,255,255,.9);box-shadow:inset 0 3px 7px rgba(255,255,255,.9),inset 0 -6px 12px rgba(128,150,226,.34),inset 0 0 16px rgba(255,255,255,.28),0 5px 10px rgba(108,118,188,.2),0 1px 0 rgba(255,255,255,.75)}
.bbp-bub::before{content:"";position:absolute;left:15%;top:11%;width:36%;height:24%;border-radius:50%;pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,.98),rgba(255,255,255,0));transform:rotate(-24deg)}
.bbp-bub::after{content:"";position:absolute;right:17%;bottom:15%;width:13%;height:13%;border-radius:50%;pointer-events:none;background:rgba(255,255,255,.8);box-shadow:0 0 6px rgba(255,255,255,.9)}
.bbp-bubble[data-state="gold"]{z-index:2}
.bbp-bubble[data-state="gold"]::before{content:"";position:absolute;inset:-9%;z-index:0;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(255,216,96,.55) 0%,rgba(255,216,96,.24) 44%,rgba(255,216,96,0) 72%);animation:bbp-aurapulse 1.4s ease-in-out infinite}
.bbp-bubble[data-state="gold"] .bbp-bub{background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.99) 0%,rgba(255,252,232,.72) 14%,rgba(255,242,196,.22) 34%,rgba(255,255,255,0) 50%),radial-gradient(circle at 68% 80%,rgba(255,246,206,.6) 0%,rgba(255,255,255,0) 36%),radial-gradient(circle at 46% 42%,#FFFBE0 0%,#FFE98E 26%,#FFCE4C 52%,#F4A822 80%,#DE8D0E 100%);border-color:rgba(255,250,224,.98);box-shadow:inset 0 3px 7px rgba(255,255,255,.98),inset 0 -6px 10px rgba(182,112,8,.42),inset 0 0 12px rgba(255,240,180,.5),0 0 14px rgba(255,206,64,.85),0 0 30px rgba(255,192,44,.42),0 5px 10px rgba(160,108,18,.26)}
.bbp-spark{position:absolute;z-index:3;display:block;pointer-events:none;overflow:visible;filter:drop-shadow(0 0 3px rgba(255,248,208,.95))}
.bbp-spark-main{right:-4%;top:-6%;width:46%;height:46%;animation:bbp-twinkle 1.1s ease-in-out infinite}
.bbp-spark-sub{left:0;bottom:2%;width:26%;height:26%;animation:bbp-twinkle 1.45s ease-in-out infinite reverse}
.bbp-bubble[data-state="popped"] .bbp-spark{display:none}
.bbp-bubble[data-state="popped"] .bbp-bub{background:radial-gradient(circle at 50% 54%,rgba(136,142,204,.34) 0%,rgba(166,172,226,.20) 40%,rgba(255,255,255,.30) 66%,rgba(255,255,255,.16) 86%,rgba(255,255,255,.46) 100%);border:1.5px solid rgba(255,255,255,.62);box-shadow:inset 0 3px 7px rgba(116,122,188,.24),inset 0 -2px 4px rgba(255,255,255,.6),0 1px 2px rgba(120,120,180,.12);transform:scale(.9,.84)}
.bbp-bubble[data-state="popped"] .bbp-bub::before{left:22%;top:46%;width:56%;height:14%;border-radius:50%;background:rgba(255,255,255,.62);transform:rotate(-20deg);opacity:.8}
.bbp-bubble[data-state="popped"] .bbp-bub::after{display:none}
.bbp-bubble[data-state="popped"][data-was="gold"] .bbp-bub{background:radial-gradient(circle at 50% 54%,rgba(214,150,30,.38) 0%,rgba(255,206,92,.24) 42%,rgba(255,246,208,.32) 70%,rgba(255,255,255,.22) 100%);border-color:rgba(255,232,160,.78);box-shadow:inset 0 3px 7px rgba(168,108,8,.28),inset 0 -2px 4px rgba(255,255,230,.62),0 0 10px rgba(255,205,80,.28)}
.bbp-bubble.bbp-in .bbp-bub{animation:bbp-in 320ms cubic-bezier(.2,1.3,.4,1) both;animation-delay:var(--bbp-d,0ms)}
.bbp-bubble.bbp-pop .bbp-bub{animation:bbp-pop 260ms cubic-bezier(.18,.9,.3,1.15) both}
.bbp-bubble.bbp-squash .bbp-bub{animation:bbp-squash 290ms ease-out}
.bbp-bubble.bbp-squash::after{content:"";position:absolute;inset:3%;z-index:4;border-radius:50%;pointer-events:none;border:3px solid rgba(255,146,170,.75);animation:bbp-missring 320ms ease-out both}
.bbp-root[data-kb="1"] .bbp-bubble.bbp-cur .bbp-bub{box-shadow:0 0 0 4px rgba(255,255,255,.95),0 0 0 7px rgba(116,90,226,.92),0 0 18px rgba(140,110,255,.65),inset 0 3px 7px rgba(255,255,255,.9),inset 0 -6px 12px rgba(128,150,226,.34)}
.bbp-fx{position:absolute;inset:0;z-index:10;pointer-events:none;overflow:visible}
.bbp-wave{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;pointer-events:none;border:3px solid rgba(255,232,150,.95);box-shadow:0 0 14px rgba(255,208,86,.85),inset 0 0 10px rgba(255,246,214,.7);animation:bbp-wave 500ms cubic-bezier(.2,.7,.3,1) both}
.bbp-wave-big{border-width:4px;border-color:rgba(255,236,170,.95);box-shadow:0 0 26px rgba(255,206,80,.8),inset 0 0 22px rgba(255,246,214,.55);animation:bbp-wavebig 640ms cubic-bezier(.2,.7,.3,1) both}
.bbp-flash{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(255,250,214,.95) 0%,rgba(255,224,120,.5) 34%,rgba(255,224,120,0) 68%);animation:bbp-flash 340ms ease-out both}
.bbp-drop{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;pointer-events:none;background:radial-gradient(circle at 35% 30%,#FFFFFF 0%,rgba(186,232,255,.95) 42%,rgba(158,146,255,.4) 100%);box-shadow:0 0 6px rgba(190,230,255,.85);animation:bbp-drop 620ms cubic-bezier(.15,.7,.3,1) both}
.bbp-drop-gold{background:radial-gradient(circle at 35% 30%,#FFFFFF 0%,#FFE884 46%,rgba(244,168,34,.75) 100%);box-shadow:0 0 7px rgba(255,214,96,.95)}
.bbp-fstar{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);pointer-events:none;animation:bbp-fstar 660ms cubic-bezier(.2,.7,.3,1) both}
.bbp-fstar svg{display:block;width:100%;height:100%;overflow:visible}
.bbp-plus{position:absolute;left:var(--x);top:var(--y);display:flex;align-items:center;gap:5px;white-space:nowrap;pointer-events:none;font-weight:900;line-height:1;animation:bbp-float 760ms ease-out both}
.bbp-plus-n{font-size:clamp(22px,3.4vh,30px);color:#8A5A00;text-shadow:0 0 2px #fff,0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff,0 5px 12px rgba(170,120,20,.35)}
.bbp-plus-cb{font-size:clamp(11px,1.7vh,14px);padding:3px 8px 4px;border-radius:999px;color:#5A3A00;background:linear-gradient(180deg,#FFF3B8,#FFC93C);border:1.5px solid #fff;box-shadow:0 2px 8px rgba(200,150,30,.4)}
.bbp-alert{position:absolute;left:var(--x);top:var(--y);font-size:clamp(14px,2.2vh,18px);font-weight:900;color:#B45A78;white-space:nowrap;pointer-events:none;text-shadow:0 0 2px #fff,0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff;animation:bbp-alert 520ms ease-out both}
.bbp-clear{position:absolute;left:50%;top:50%;display:flex;align-items:center;gap:8px;padding:8px 18px 9px;border-radius:999px;pointer-events:none;white-space:nowrap;background:linear-gradient(180deg,rgba(255,252,232,.97),rgba(255,228,148,.95));border:2px solid #fff;box-shadow:0 8px 26px rgba(196,144,32,.38),0 0 0 5px rgba(255,255,255,.4);animation:bbp-clear 900ms cubic-bezier(.2,.9,.3,1) both}
.bbp-clear-main{font-size:clamp(17px,2.7vh,23px);font-weight:900;color:#6E4A00;letter-spacing:.01em}
.bbp-clear-pts{font-size:clamp(15px,2.3vh,20px);font-weight:900;color:#B06A00}
.bbp-foot{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;min-height:18px}
.bbp-hint{font-size:clamp(10.5px,1.5vh,12.5px);font-weight:900;color:#6A5F98;letter-spacing:.01em}
.bbp-keys{display:inline-flex;align-items:center;gap:4px;font-size:clamp(9.5px,1.35vh,11.5px);font-weight:700;color:#8A80B0}
.bbp-kbd{display:inline-block;padding:2px 6px 3px;border-radius:6px;background:rgba(255,255,255,.78);border:1px solid rgba(150,136,210,.35);box-shadow:0 1px 0 rgba(150,136,210,.35);font-family:inherit;font-size:1em;font-weight:800;color:#5B5185}
.bbp-over{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(96,86,150,.3);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:bbp-fade .22s ease-out both}
.bbp-res{width:min(100%,372px);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:6px;padding:18px 16px 16px;border-radius:26px;border:2px solid rgba(255,255,255,.95);background:linear-gradient(170deg,rgba(255,255,255,.96) 0%,rgba(246,242,255,.93) 55%,rgba(232,248,255,.95) 100%);box-shadow:0 20px 44px rgba(90,70,150,.32),inset 0 1px 0 #fff;text-align:center;animation:bbp-rise .22s ease-out both}
.bbp-restitle{font-size:clamp(15px,2.2vh,18px);font-weight:900;color:#6E6396}
.bbp-resscore{font-size:clamp(44px,8.4vh,60px);font-weight:900;color:#3F3566;line-height:1;font-variant-numeric:tabular-nums}
.bbp-resscore small{font-size:.38em;margin-left:4px;color:#6E6396}
.bbp-ressum{font-size:clamp(13px,2vh,16px);font-weight:800;color:#4A4070}
.bbp-resboost{display:inline-block;padding:5px 14px 6px;border-radius:999px;font-size:clamp(13px,1.9vh,16px);font-weight:900;background:linear-gradient(180deg,#FFF0A8,#FFC940);color:#5A3A00;box-shadow:0 2px 0 #C9960E,0 6px 16px rgba(255,190,50,.35)}
.bbp-resboost.bbp-none{background:#E9E4F6;color:#6E6396;box-shadow:0 2px 0 #CDC4E4}
.bbp-resnote{font-size:clamp(11px,1.55vh,13px);color:#6E6396;line-height:1.35}
.bbp-resbase{font-size:clamp(12px,1.8vh,14px);font-weight:800;color:#4A4070}
.bbp-resetc{font-size:clamp(11px,1.55vh,13px);color:#6E6396}
@media (max-width:560px){.bbp-keys{display:none}.bbp-mute{width:42px;height:42px}}
@media (max-height:520px){.bbp-foot{display:none}}
@media (hover:none){.bbp-keys{display:none}}
.bbp-root[data-reduce="1"] .bbp-deco-b{animation:none}
.bbp-root[data-reduce="1"] .bbp-aurora::before,.bbp-root[data-reduce="1"] .bbp-aurora::after,.bbp-root[data-reduce="1"] .bbp-blob{animation:none}
.bbp-root[data-reduce="1"] .bbp-bubble[data-state="gold"]::before{animation:none}
.bbp-root[data-reduce="1"] .bbp-spark{animation:none;opacity:.95}
.bbp-root[data-reduce="1"] .bbp-bubble.bbp-in .bbp-bub{animation:none}
.bbp-root[data-reduce="1"] .bbp-bubble.bbp-pop .bbp-bub{animation:none}
.bbp-root[data-reduce="1"] .bbp-bubble.bbp-squash .bbp-bub{animation:none;transform:scale(1.03,.9)}
.bbp-root[data-reduce="1"] .bbp-bubble.bbp-squash::after{display:none}
.bbp-root[data-reduce="1"] .bbp-drop,.bbp-root[data-reduce="1"] .bbp-fstar{display:none}
.bbp-root[data-reduce="1"] .bbp-wave,.bbp-root[data-reduce="1"] .bbp-flash,.bbp-root[data-reduce="1"] .bbp-plus,.bbp-root[data-reduce="1"] .bbp-alert,.bbp-root[data-reduce="1"] .bbp-clear{animation:none;opacity:1}
.bbp-root[data-reduce="1"] .bbp-over,.bbp-root[data-reduce="1"] .bbp-res{animation:none}
.bbp-root[data-reduce="1"] .bbp-sheet.bbp-clearflash{animation:none}
.bbp-root[data-reduce="1"] .bbp-combobox.bbp-bump .bbp-combov{animation:none}
@keyframes bbp-bob{0%{transform:translateY(0) scale(1)}100%{transform:translateY(-8px) scale(1.04)}}
@keyframes bbp-drift1{0%{transform:translate(0,0) scale(1)}100%{transform:translate(7%,5%) scale(1.12)}}
@keyframes bbp-drift2{0%{transform:translate(0,0) scale(1.05)}100%{transform:translate(-6%,-5%) scale(1)}}
@keyframes bbp-drift3{0%{transform:translate(0,0) scale(1)}100%{transform:translate(-5%,7%) scale(1.14)}}
@keyframes bbp-aurapulse{0%,100%{opacity:.72;transform:scale(.96)}50%{opacity:1;transform:scale(1.06)}}
@keyframes bbp-twinkle{0%,100%{opacity:.35;transform:scale(.8) rotate(0deg)}50%{opacity:1;transform:scale(1.12) rotate(18deg)}}
@keyframes bbp-in{0%{transform:scale(.5);opacity:.25}100%{transform:scale(1);opacity:1}}
@keyframes bbp-pop{0%{transform:scale(1.05)}28%{transform:scale(1.25) rotate(4deg);filter:brightness(1.3)}100%{transform:scale(.9,.84);filter:brightness(1)}}
@keyframes bbp-squash{0%{transform:scale(1,1)}30%{transform:scale(1.06,.8) translateY(5%)}58%{transform:scale(.96,1.05)}80%{transform:scale(1.01,.98)}100%{transform:scale(1,1)}}
@keyframes bbp-missring{0%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(1.16)}}
@keyframes bbp-combobump{0%{transform:scale(1)}40%{transform:scale(1.35)}100%{transform:scale(1)}}
@keyframes bbp-wave{0%{transform:translate(-50%,-50%) scale(.3);opacity:1}70%{opacity:.85}100%{transform:translate(-50%,-50%) scale(2.15);opacity:0}}
@keyframes bbp-wavebig{0%{transform:translate(-50%,-50%) scale(.3);opacity:.95}100%{transform:translate(-50%,-50%) scale(2.7);opacity:0}}
@keyframes bbp-flash{0%{transform:translate(-50%,-50%) scale(.4);opacity:.95}100%{transform:translate(-50%,-50%) scale(1.35);opacity:0}}
@keyframes bbp-drop{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}12%{opacity:1}70%{opacity:1}100%{transform:translate(calc(-50% + var(--dx,0px)),calc(-50% + var(--dy,0px))) scale(.95);opacity:0}}
@keyframes bbp-fstar{0%{transform:translate(-50%,-50%) scale(.3) rotate(0deg);opacity:0}20%{opacity:1}100%{transform:translate(calc(-50% + var(--dx,0px)),calc(-50% + var(--dy,0px))) scale(1.05) rotate(160deg);opacity:0}}
@keyframes bbp-float{0%{transform:translate(-50%,-30%) scale(.5);opacity:0}22%{transform:translate(-50%,-72%) scale(1.16);opacity:1}60%{transform:translate(-50%,-98%) scale(1);opacity:1}100%{transform:translate(-50%,-150%) scale(.96);opacity:0}}
@keyframes bbp-alert{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}25%{transform:translate(-50%,-80%) scale(1.1);opacity:1}100%{transform:translate(-50%,-140%) scale(1);opacity:0}}
@keyframes bbp-clear{0%{transform:translate(-50%,-50%) scale(.5) rotate(-4deg);opacity:0}16%{transform:translate(-50%,-50%) scale(1.14) rotate(2deg);opacity:1}30%{transform:translate(-50%,-50%) scale(1) rotate(0)}74%{opacity:1}100%{transform:translate(-50%,-72%) scale(1.02);opacity:0}}
@keyframes bbp-sheetflash{0%{box-shadow:inset 0 0 0 4px rgba(255,230,140,.95),0 0 40px rgba(255,210,90,.8),inset 0 2px 0 #fff;transform:scale(1.008)}100%{box-shadow:inset 0 2px 0 rgba(255,255,255,.92),inset 0 -12px 26px rgba(178,164,255,.18),0 16px 32px rgba(120,100,180,.16);transform:scale(1)}}
@keyframes bbp-fade{from{opacity:0}to{opacity:1}}
@keyframes bbp-rise{0%{transform:translateY(14px) scale(.96);opacity:0}100%{transform:none;opacity:1}}`;

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,golden:0,sheets:0,misses:0,combo:0,maxCombo:0,sheet:0,cols:SMALL_COLS,rows:ROWS,goldLeft:0,goldTotal:0,boosterRate:0,boosterTier:'none',boostHi:BOOST_HI,boostMid:BOOST_MID,timeLeftMs:0,durationMs:DEFMS,muted:false,kbMode:false,cursor:0};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
if(root.console&&root.console.warn)root.console.warn('[bubble-pop] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
return noopC();
}
opts=opts||{};
var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
var boostHi=Math.max(1,Math.round(BOOST_HI*dur/10000));
var boostMid=Math.max(1,Math.round(BOOST_MID*dur/10000));
var phase='play',finished=false,stopped=false,destroyed=false;
var muted=false,userActed=false,kbMode=false;
var sheetNo=0,cols=SMALL_COLS,rows=ROWS,goldCount=GOLD_SMALL,goldLeft=0;
var cells=[],cursorRow=1,cursorCol=1,cursorIdx=5;
var golden=0,sheets=0,misses=0,combo=0,maxCombo=0,baseScore=0,finalScore=0;
var graceUntil=0,startedAt=0,endAt=0;
var timers=new Set(),rafId=0,actx=null,overEl=null,noiseSeed=48271;
var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

function runningNow(){return !finished&&!stopped&&!destroyed;}
function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped)fn();},ms);timers.add(id);return id;}
function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}
function rmLater(node,ms){later(function(){if(node&&node.parentNode)node.parentNode.removeChild(node);},ms);}
function boosterFor(b){return b>=boostHi?0.06:(b>=boostMid?0.03:0);}
function tierFor(r){return r===0.06?'high':(r===0.03?'mid':'none');}

/* ── 스타일·DOM ── */
ensureStyle();
var rootEl=mk('div','bbp-root');
rootEl.setAttribute('data-qk-game',GID);
rootEl.setAttribute('data-phase','play');
rootEl.setAttribute('data-kb','0');
rootEl.setAttribute('data-reduce',reduceMotion?'1':'0');
rootEl.setAttribute('role','group');
rootEl.setAttribute('aria-label',GNAME+' 미니게임');
var aurora=mk('div','bbp-aurora');
aurora.setAttribute('aria-hidden','true');
aurora.setAttribute('data-art','aurora-bg');
aurora.appendChild(mk('i','bbp-blob bbp-blob-a'));
aurora.appendChild(mk('i','bbp-blob bbp-blob-b'));
rootEl.appendChild(aurora);
var frame=mk('div','bbp-frame');
var hud=mk('div','bbp-hud');
var scoreBox=mk('div','bbp-scorebox');
scoreBox.appendChild(mk('span','bbp-lab','점수'));
var scoreV=mk('b','bbp-scorev','0');
scoreBox.appendChild(scoreV);
var comboBox=mk('div','bbp-combobox');
comboBox.appendChild(mk('span','bbp-lab','콤보'));
var comboV=mk('b','bbp-combov','0');
comboBox.appendChild(comboV);
var muteBtn=mk('button','bbp-mute','🔊');
muteBtn.type='button';
muteBtn.setAttribute('aria-label','소리 끄기');
muteBtn.setAttribute('aria-pressed','false');
hud.appendChild(scoreBox);hud.appendChild(comboBox);hud.appendChild(muteBtn);
frame.appendChild(hud);
var meta=mk('div','bbp-meta');
var sheetLab=mk('span','bbp-sheetlab');
sheetLab.appendChild(document.createTextNode('시트 '));
var sheetNoEl=mk('b','bbp-sheetno','1');
sheetLab.appendChild(sheetNoEl);
var goldInfo=mk('span','bbp-goldinfo');
goldInfo.appendChild(mk('span','bbp-goldlab','남은 금빛'));
var goldDots=mk('span','bbp-golddots');
goldInfo.appendChild(goldDots);
meta.appendChild(sheetLab);meta.appendChild(goldInfo);
frame.appendChild(meta);
var timeEl=mk('div','bbp-time');
var timeFill=mk('i','bbp-timefill');
timeEl.appendChild(timeFill);
frame.appendChild(timeEl);
var stageEl=mk('div','bbp-stage');
var sheetEl=mk('div','bbp-sheet');
sheetEl.setAttribute('data-art','sheet');
var gridEl=mk('div','bbp-grid');
gridEl.setAttribute('role','group');
gridEl.setAttribute('aria-label','뽁뽁이 시트');
sheetEl.appendChild(gridEl);
var fxEl=mk('div','bbp-fx');
fxEl.setAttribute('aria-hidden','true');
var deco=mk('div','bbp-deco');
deco.setAttribute('aria-hidden','true');
for(var di=1;di<=8;di++){var db=mk('i','bbp-deco-b bbp-deco-b'+di);db.setAttribute('data-art','deco-bubble');deco.appendChild(db);}
stageEl.appendChild(deco);
stageEl.appendChild(sheetEl);stageEl.appendChild(fxEl);
frame.appendChild(stageEl);
var foot=mk('div','bbp-foot');
foot.appendChild(mk('span','bbp-hint','금빛 버블만 톡톡!'));
var keysHint=mk('span','bbp-keys');
keysHint.appendChild(mk('kbd','bbp-kbd','←↑↓→'));
keysHint.appendChild(mk('span','bbp-keytxt','이동'));
keysHint.appendChild(mk('kbd','bbp-kbd','Enter'));
keysHint.appendChild(mk('span','bbp-keytxt','톡톡'));
foot.appendChild(keysHint);
frame.appendChild(foot);
rootEl.appendChild(frame);
container.appendChild(rootEl);

/* ── 사운드 (Web Audio 합성) ── */
function iA(){if(muted||!userActed)return;try{if(!actx){var AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;actx=new AC();}if(actx.state==='suspended'&&actx.resume){var pr=actx.resume();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){actx=null;}}
function cA(){if(actx){try{if(actx.close)actx.close();}catch(e){}actx=null;}}
function tone(o){if(muted||!actx)return;try{var c=actx,t0=c.currentTime+(o.delay||0),osc=c.createOscillator(),gn=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.from,t0);if(o.to&&o.to!==o.from)osc.frequency.exponentialRampToValueAtTime(o.to,t0+o.dur);gn.gain.setValueAtTime(0.0001,t0);gn.gain.exponentialRampToValueAtTime(o.vol||0.12,t0+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t0+o.dur);osc.connect(gn);gn.connect(c.destination);osc.start(t0);osc.stop(t0+o.dur+0.03);}catch(e){}}
function nz(d,vol,freq,delay,q){if(muted||!actx)return;try{var c=actx,sr=c.sampleRate||44100,len=Math.max(1,Math.floor(sr*d));var buf=c.createBuffer(1,len,sr),data=buf.getChannelData(0),i;for(i=0;i<len;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;data[i]=(noiseSeed/2147483648-1)*(1-i/len);}var src=c.createBufferSource();src.buffer=buf;var flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=(q||0.9);var gn=c.createGain(),t0=c.currentTime+(delay||0);gn.gain.setValueAtTime(vol,t0);gn.gain.exponentialRampToValueAtTime(0.0001,t0+d);src.connect(flt);flt.connect(gn);gn.connect(c.destination);src.start(t0);src.stop(t0+d+0.02);}catch(e){}}
function sPop(cb){iA();var p=Math.min(cb,12);tone({from:760+p*26,to:280,dur:0.07,type:'sine',vol:0.16});nz(0.02,0.07,2600+p*80,0,1.2);tone({from:380,to:920+p*55,dur:0.085,type:'triangle',vol:0.075,delay:0.02});}
function sMiss(){iA();tone({from:190,to:92,dur:0.16,type:'sine',vol:0.16});tone({from:120,to:70,dur:0.12,type:'square',vol:0.04,delay:0.01});nz(0.08,0.07,340,0,0.6);}
function sClear(){iA();var seq=[523.25,659.25,783.99,1046.5,1318.51],i;for(i=0;i<seq.length;i++)tone({from:seq[i],dur:i===4?0.34:0.12,type:i%2?'sine':'triangle',vol:0.11,delay:i*0.065});tone({from:2093,dur:0.2,type:'sine',vol:0.045,delay:0.32});}
function sFin(){iA();var seq=[523.25,659.25,783.99,1046.5],i;for(i=0;i<4;i++)tone({from:seq[i],dur:i===3?0.5:0.14,type:i===3?'triangle':'sine',vol:0.11,delay:i*0.1});}

/* ── 레이아웃 ── */
function measure(){
var sr=stageEl.getBoundingClientRect();
if(!(sr.width>0&&sr.height>0))return;
var pad=Math.max(7,Math.min(18,Math.round(sr.width*0.032)));
var availW=sr.width-pad*2,availH=sr.height-pad*2;
var gap=Math.max(5,Math.min(13,Math.round(Math.min(availW,availH)*0.028)));
var cw=(availW-gap*(cols-1))/cols,ch=(availH-gap*(rows-1))/rows;
var cell=Math.floor(Math.min(cw,ch,118));
if(cell<20)cell=20;
sheetEl.style.setProperty('--bbp-pad',pad+'px');
gridEl.style.gap=gap+'px';
gridEl.style.gridTemplateColumns='repeat('+cols+', '+cell+'px)';
gridEl.style.gridAutoRows=cell+'px';
}
function onResize(){if(destroyed)return;measure();}

/* ── HUD ── */
function renderDots(){
clear(goldDots);
for(var i=0;i<goldCount;i++)goldDots.appendChild(mk('i','bbp-golddot'+(i<goldLeft?' bbp-on':'')));
goldInfo.setAttribute('aria-label','남은 금빛 '+goldLeft+'개 / 전체 '+goldCount+'개');
}
function updateHud(){
scoreV.textContent=String(baseScore);
comboV.textContent=String(combo);
comboBox.classList.toggle('bbp-hot',combo>=2);
}
function applyCursor(){
for(var i=0;i<cells.length;i++)if(cells[i].el.classList)cells[i].el.classList.remove('bbp-cur');
if(cells[cursorIdx])cells[cursorIdx].el.classList.add('bbp-cur');
rootEl.setAttribute('data-kb',kbMode?'1':'0');
}

/* ── 시트 구성 ── */
function buildSheet(){
var plan=sheetPlan(sheetNo);
cols=plan.cols;rows=ROWS;goldCount=plan.gold;
var total=cols*rows,i;
var pool=[];for(i=0;i<total;i++)pool.push(i);
for(i=total-1;i>0;i--){var j=randInt(i+1),tmp=pool[i];pool[i]=pool[j];pool[j]=tmp;}
var goldSet={};for(i=0;i<goldCount;i++)goldSet[pool[i]]=true;
clear(gridEl);cells=[];
if(cursorCol>cols-1)cursorCol=cols-1;
if(cursorRow>rows-1)cursorRow=rows-1;
cursorIdx=cursorRow*cols+cursorCol;
for(i=0;i<total;i++){
var isGold=!!goldSet[i];
var btn=mk('button','bbp-bubble');
btn.type='button';
btn.setAttribute('data-idx',String(i));
btn.setAttribute('data-tint',String(randInt(4)));
var bub=mk('span','bbp-bub');
bub.setAttribute('aria-hidden','true');
btn.appendChild(bub);
if(isGold){
btn.setAttribute('data-state','gold');
btn.setAttribute('data-art','bubble-gold');
btn.setAttribute('aria-label','금빛 버블');
btn.appendChild(sparkSvg('bbp-spark bbp-spark-main'));
btn.appendChild(sparkSvg('bbp-spark bbp-spark-sub'));
}else{
btn.setAttribute('data-state','clear');
btn.setAttribute('data-art','bubble-clear');
btn.setAttribute('aria-label','투명 버블');
}
if(!reduceMotion){
var col=i%cols,row=Math.floor(i/cols);
btn.style.setProperty('--bbp-d',(col*10+row*12)+'ms');
btn.classList.add('bbp-in');
}
gridEl.appendChild(btn);
cells.push({el:btn,gold:isGold,state:isGold?'gold':'clear'});
}
goldLeft=goldCount;
sheetNoEl.textContent=String(sheetNo);
renderDots();
applyCursor();
measure();
}

/* ── 이펙트 ── */
function centerOf(el){
var fr=fxEl.getBoundingClientRect(),br=el.getBoundingClientRect();
return{x:br.left-fr.left+br.width/2,y:br.top-fr.top+br.height/2,w:br.width,h:br.height};
}
function fxPop(el,cb){
var c=centerOf(el),sz=Math.max(c.w,c.h),i;
var ring=mk('span','bbp-wave');
ring.setAttribute('data-art','pop-ring');
ring.style.setProperty('--x',c.x.toFixed(1)+'px');
ring.style.setProperty('--y',c.y.toFixed(1)+'px');
ring.style.setProperty('--s',Math.round(sz*0.74)+'px');
fxEl.appendChild(ring);rmLater(ring,530);
var flash=mk('span','bbp-flash');
flash.setAttribute('data-art','pop-glow');
flash.style.setProperty('--x',c.x.toFixed(1)+'px');
flash.style.setProperty('--y',c.y.toFixed(1)+'px');
flash.style.setProperty('--s',Math.round(sz*1.6)+'px');
fxEl.appendChild(flash);rmLater(flash,360);
if(!reduceMotion){
var dn=10+Math.min(cb,6)*2;
for(i=0;i<dn;i++){
var ang=Math.random()*Math.PI*2,dist=sz*(0.36+Math.random()*0.72);
var dp=mk('span','bbp-drop'+(i%3===0?' bbp-drop-gold':''));
dp.setAttribute('data-art','droplet');
dp.style.setProperty('--x',c.x.toFixed(1)+'px');
dp.style.setProperty('--y',c.y.toFixed(1)+'px');
dp.style.setProperty('--dx',Math.round(Math.cos(ang)*dist)+'px');
dp.style.setProperty('--dy',Math.round(Math.sin(ang)*dist-6)+'px');
dp.style.setProperty('--s',Math.round(sz*(0.085+Math.random()*0.09))+'px');
fxEl.appendChild(dp);rmLater(dp,660);
}
var sn=3+Math.min(cb,3);
for(i=0;i<sn;i++){
var a2=Math.random()*Math.PI*2,d2=sz*(0.4+Math.random()*0.6);
var fs=mk('span','bbp-fstar');
fs.style.setProperty('--x',c.x.toFixed(1)+'px');
fs.style.setProperty('--y',c.y.toFixed(1)+'px');
fs.style.setProperty('--dx',Math.round(Math.cos(a2)*d2)+'px');
fs.style.setProperty('--dy',Math.round(Math.sin(a2)*d2-8)+'px');
fs.style.setProperty('--s',Math.round(sz*(0.26+Math.random()*0.16))+'px');
fs.appendChild(sparkSvg('bbp-fstar-svg'));
fxEl.appendChild(fs);rmLater(fs,700);
}
}
var fl=mk('span','bbp-plus');
fl.setAttribute('data-art','float-score');
fl.style.setProperty('--x',c.x.toFixed(1)+'px');
fl.style.setProperty('--y',(c.y-sz*0.08).toFixed(1)+'px');
fl.appendChild(mk('b','bbp-plus-n','+'+GOLD_PTS));
if(cb>=2)fl.appendChild(mk('span','bbp-plus-cb',cb+'콤보!'));
fxEl.appendChild(fl);rmLater(fl,800);
}
function fxMiss(el){
var c=centerOf(el);
var t=mk('span','bbp-alert','앗!');
t.setAttribute('data-art','float-miss');
t.style.setProperty('--x',c.x.toFixed(1)+'px');
t.style.setProperty('--y',(c.y-c.h*0.18).toFixed(1)+'px');
fxEl.appendChild(t);rmLater(t,560);
}
function clearFx(){clear(fxEl);}
function fxClear(){
var sr=stageEl.getBoundingClientRect();
var cx=sr.width/2,cy=sr.height/2,i;
sheetEl.classList.remove('bbp-clearflash');void sheetEl.offsetWidth;sheetEl.classList.add('bbp-clearflash');
later(function(){sheetEl.classList.remove('bbp-clearflash');},600);
var big=mk('span','bbp-wave bbp-wave-big');
big.setAttribute('data-art','clear-ring');
big.style.setProperty('--x',cx.toFixed(1)+'px');
big.style.setProperty('--y',cy.toFixed(1)+'px');
big.style.setProperty('--s',Math.round(Math.min(sr.width,sr.height)*0.52)+'px');
fxEl.appendChild(big);rmLater(big,700);
var banner=mk('span','bbp-clear');
banner.setAttribute('data-art','sheet-clear');
banner.appendChild(mk('b','bbp-clear-main','시트 클리어!'));
banner.appendChild(mk('span','bbp-clear-pts','+'+CLEAR_BONUS+'점'));
fxEl.appendChild(banner);rmLater(banner,980);
if(!reduceMotion){
var n=14;
for(i=0;i<n;i++){
var ang=(i/n)*Math.PI*2+Math.random()*0.4,dist=Math.min(sr.width,sr.height)*(0.28+Math.random()*0.34);
var fs=mk('span','bbp-fstar');
fs.style.setProperty('--x',cx.toFixed(1)+'px');
fs.style.setProperty('--y',cy.toFixed(1)+'px');
fs.style.setProperty('--dx',Math.round(Math.cos(ang)*dist)+'px');
fs.style.setProperty('--dy',Math.round(Math.sin(ang)*dist)+'px');
fs.style.setProperty('--s',Math.round(18+Math.random()*16)+'px');
fs.appendChild(sparkSvg('bbp-fstar-svg'));
fxEl.appendChild(fs);rmLater(fs,720);
}
}
}

/* ── 게임플레이 ── */
function popGold(c){
var el=c.el;
el.classList.remove('bbp-in');
el.setAttribute('data-state','popped');
el.setAttribute('data-art','bubble-popped');
el.setAttribute('data-was','gold');
el.setAttribute('aria-label','터진 금빛 버블');
el.disabled=true;
el.classList.add('bbp-pop');
renderDots();
fxPop(el,combo);
}
function squashBubble(c){
var el=c.el;
el.classList.remove('bbp-squash');
void el.offsetWidth;
el.classList.add('bbp-squash');
later(function(){el.classList.remove('bbp-squash');},320);
}
function tapCell(idx){
if(!runningNow())return;
var t=nowT();
if(t>=endAt){finish();return;}
if(t<graceUntil)return;
var c=cells[idx];
if(!c||c.state==='popped')return;
if(c.state==='gold'){
combo++;
if(combo>maxCombo)maxCombo=combo;
golden++;
baseScore+=GOLD_PTS;
c.state='popped';
goldLeft--;
popGold(c);
comboBox.classList.remove('bbp-bump');void comboBox.offsetWidth;comboBox.classList.add('bbp-bump');
updateHud();
sPop(combo);
if(goldLeft<=0)clearSheet(t);
}else{
misses++;
combo=0;
squashBubble(c);
fxMiss(c.el);
updateHud();
sMiss();
}
}
function clearSheet(t){
sheets++;
baseScore+=CLEAR_BONUS;
updateHud();
sClear();
fxClear();
sheetNo++;
buildSheet();
graceUntil=t+GRACE_MS;
}
function moveCursor(dr,dc){
kbMode=true;
cursorRow=Math.max(0,Math.min(rows-1,cursorRow+dr));
cursorCol=Math.max(0,Math.min(cols-1,cursorCol+dc));
cursorIdx=cursorRow*cols+cursorCol;
applyCursor();
}

/* ── 입력 ── */
function onGridClick(ev){
if(!runningNow())return;
if(ev.button!=null&&ev.button!==0)return;
var target=ev.target,el=null;
while(target&&target!==gridEl){if(target.classList&&target.classList.contains('bbp-bubble')){el=target;break;}target=target.parentNode;}
if(!el)return;
var idx=parseInt(el.getAttribute('data-idx'),10);
if(isNaN(idx))return;
userActed=true;
if(kbMode){kbMode=false;applyCursor();}
tapCell(idx);
if(document.activeElement&&document.activeElement!==document.body&&el.contains&&el.contains(document.activeElement)&&document.activeElement.blur)document.activeElement.blur();
}
function onKey(e){
if(!runningNow())return;
if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
if(isType(e.target)||isType(document.activeElement))return;
if(e.target===muteBtn)return;
var k=e.key;
var isEnter=(k==='Enter'||e.code==='Enter');
var isSpace=(k===' '||k==='Spacebar'||e.code==='Space');
var isLeft=(k==='ArrowLeft'||k==='Left'),isRight=(k==='ArrowRight'||k==='Right'),isUp=(k==='ArrowUp'||k==='Up'),isDown=(k==='ArrowDown'||k==='Down');
if(!isEnter&&!isSpace&&!isLeft&&!isRight&&!isUp&&!isDown)return;
if(!isLeft&&!isRight&&!isUp&&!isDown&&e.repeat)return;
if(e.preventDefault)e.preventDefault();
userActed=true;
if(isLeft){moveCursor(0,-1);return;}
if(isRight){moveCursor(0,1);return;}
if(isUp){moveCursor(-1,0);return;}
if(isDown){moveCursor(1,0);return;}
kbMode=true;
applyCursor();
tapCell(cursorIdx);
}
function onMute(ev){
if(ev){ev.preventDefault();ev.stopPropagation();}
if(destroyed)return;
userActed=true;
muted=!muted;
muteBtn.textContent=muted?'🔇':'🔊';
muteBtn.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
muteBtn.setAttribute('aria-pressed',String(muted));
if(!muted){iA();tone({from:660,to:880,dur:0.09,vol:0.08});}
if(muteBtn.blur)muteBtn.blur();
}
function detach(){
document.removeEventListener('keydown',onKey,false);
gridEl.removeEventListener('click',onGridClick,false);
muteBtn.removeEventListener('click',onMute,false);
if(root.removeEventListener)root.removeEventListener('resize',onResize,false);
}

/* ── 시간 바 · 종료 ── */
function tick(){
rafId=0;
if(!runningNow())return;
var t=nowT();
var left=dur-(t-startedAt);if(left<0)left=0;
timeFill.style.width=(left/dur*100).toFixed(2)+'%';
timeEl.classList.toggle('bbp-low',left<=Math.min(3000,dur*0.2));
if(left<=0){finish();return;}
rafId=raf(tick);
}
function statO(rate){
return{score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:tierFor(rate),golden:golden,sheets:sheets,misses:misses,combo:combo,maxCombo:maxCombo,durationMs:dur};
}
function showResult(rate){
if(overEl)return;
overEl=mk('div','bbp-over');
var rc=mk('div','bbp-res');
rc.setAttribute('role','status');
rc.appendChild(mk('div','bbp-restitle',GNAME+' 결과'));
var scEl=mk('div','bbp-resscore',String(finalScore));
scEl.appendChild(mk('small','','점'));
rc.appendChild(scEl);
rc.appendChild(mk('div','bbp-ressum','금빛 '+golden+'개 · 시트 '+sheets+'판 · 최고 '+maxCombo+'콤보'));
var pct=Math.round(rate*100);
rc.appendChild(mk('div','bbp-resboost'+(rate?'':' bbp-none'),'부스터 +'+pct+'%'));
rc.appendChild(mk('div','bbp-resnote',boostHi+'점 이상 +6% · '+boostMid+'~'+(boostHi-1)+'점 +3% · '+(boostMid-1)+'점 이하 +0%'));
rc.appendChild(mk('div','bbp-resbase','기본 '+baseScore+'점 + 부스터 '+(finalScore-baseScore)+'점'));
rc.appendChild(mk('div','bbp-resetc','실수 '+misses+'번 · 제한시간 '+secLabel(dur)+'초'));
overEl.appendChild(rc);
rootEl.appendChild(overEl);
}
function finish(){
if(finished||stopped||destroyed)return;
finished=true;
if(rafId){caf(rafId);rafId=0;}
clearTimers();
detach();
kbMode=false;
applyCursor();
clearFx();
phase='finished';
rootEl.setAttribute('data-phase','finished');
var rate=boosterFor(baseScore);
finalScore=baseScore===0?0:Math.round(baseScore*(1+rate));
scoreV.textContent=String(finalScore);
timeFill.style.width='0%';
timeEl.classList.remove('bbp-low');
sFin();
showResult(rate);
var st=statO(rate);
if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[bubble-pop] onFinish error:',err);}}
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
removeStyleIfUnused();
}
function getState(){
var live=runningNow();
var rate=boosterFor(baseScore);
return{id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,score:finished?finalScore:baseScore,baseScore:baseScore,golden:golden,sheets:sheets,misses:misses,combo:combo,maxCombo:maxCombo,sheet:sheetNo,cols:cols,rows:rows,goldLeft:goldLeft,goldTotal:goldCount,boosterRate:rate,boosterTier:tierFor(rate),boostHi:boostHi,boostMid:boostMid,timeLeftMs:live?Math.max(0,Math.round(endAt-nowT())):0,durationMs:dur,muted:muted,kbMode:kbMode,cursor:cursorIdx};
}

gridEl.addEventListener('click',onGridClick,false);
muteBtn.addEventListener('click',onMute,false);
document.addEventListener('keydown',onKey,false);
if(root.addEventListener)root.addEventListener('resize',onResize,false);
sheetNo=1;
buildSheet();
startedAt=nowT();
endAt=startedAt+dur;
updateHud();
timeFill.style.width='100%';
rafId=raf(tick);
later(finish,dur);
return{stop:stop,destroy:destroy,getState:getState};
}

var BubblePopAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root)root.BubblePopGame=BubblePopAPI;
if(typeof module!=='undefined'&&module.exports)module.exports=BubblePopAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
