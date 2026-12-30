/*!
 * 🖌️ 물감 팡! 무슨 색? (color-mix) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG)
 * window.ColorMixGame = { id:'color-mix', name:'🖌️ 물감 팡! 무슨 색?', emoji:'🖌️', start } · module.exports 동일 객체
 * CSS 접두사 cmx- · keyPrefix y · start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 * durationMs 기본 10000 · 30000/60000 · 비유효 → 10000 · onFinish 자연 종료 시 1회(stop/destroy 0회)
 * 흐름: 0.0초 이젤 캔버스 문제(빨강 + 노랑 = ?) · 접시로 두 방울 낙하 180ms · 0.2초 입력 활성
 *   표준 혼색 24종 (v3.7.0): 빨강+노랑=주황 / 노랑+파랑=초록 / 빨강+파랑=보라 / 빨강+흰색=분홍 / 파랑+흰색=하늘색 / 검정+흰색=회색 / 빨강+초록=갈색 / 초록+흰색=민트 / 파랑+검정=남색 / 파랑+초록=청록 / … 매 판 셔플 덱 순서
 *   정답: 튜브 짜기 + 물감 팡! 섞임 전환(10초 400ms / 30초 340ms / 60초 280ms) + 100 + (콤보-1)×20(상한 콤보 11, 최대 +200) → 다음 문제
 *   오답: 흔들림 300ms + 실수+1 + 콤보 0 + 0.35초 잠금 → 그 튜브 ✕ 비활성 후 같은 문제 재시도(맞히면 +100, 콤보 1부터)
 * 부스터(10초): 정답 5↑ +6% / 3~4 +3% / 2↓ 0% · 30초 15/9 · 60초 30/18 · score=round(base×(1+rate))
 * stats={ score, baseScore, boosterRate, boosterTier, problems, correct, misses, maxCombo, durationMs }
 */
'use strict';(function(root){'use strict';
var GID='color-mix',GNAME='🖌️ 물감 팡! 무슨 색?',GEMO='🖌️',SATTR='data-qk-style',SVALUE='color-mix',SVGNS='http://www.w3.org/2000/svg';
var DEFMS=10000,INPUT_DELAY=200,LOCK_MS=350,DROP_MS=180,WRONG_SHAKE_MS=300;
var INK='#3A2E22';

/* 기본 8색 (기호 병기) · 결과 24색 (v3.7.0: 8색 → 24색 확장 · 매 라운드 셔플 덱에서 무작위) */
var BASE={
  red:{name:'빨강',sym:'♥',hex:'#E2413B',fg:'#FFF8EC'},
  orange:{name:'주황',sym:'◆',hex:'#F08A24',fg:'#3A2E22'},
  yellow:{name:'노랑',sym:'★',hex:'#F7C531',fg:'#3A2E22'},
  green:{name:'초록',sym:'▲',hex:'#3F9E58',fg:'#FFF8EC'},
  blue:{name:'파랑',sym:'●',hex:'#2F6FD6',fg:'#FFF8EC'},
  purple:{name:'보라',sym:'♦',hex:'#7A4DB0',fg:'#FFF8EC'},
  white:{name:'흰색',sym:'○',hex:'#FFFFFF',fg:'#3A2E22',edge:true},
  black:{name:'검정',sym:'■',hex:'#2B2B33',fg:'#FFF6E3'}
};
var RES={
  orange:{name:'주황',hex:'#F08A24',fg:'#3A2E22'},
  green:{name:'초록',hex:'#3F9E58',fg:'#FFF8EC'},
  purple:{name:'보라',hex:'#7A4DB0',fg:'#FFF8EC'},
  pink:{name:'분홍',hex:'#F49AB6',fg:'#3A2E22'},
  sky:{name:'하늘색',hex:'#7EC8F2',fg:'#3A2E22'},
  gray:{name:'회색',hex:'#9AA0A6',fg:'#3A2E22'},
  brown:{name:'갈색',hex:'#8B5A2B',fg:'#FFF8EC'},
  mint:{name:'민트',hex:'#9EE6C8',fg:'#3A2E22'},
  navy:{name:'남색',hex:'#27357A',fg:'#FFF8EC'},
  teal:{name:'청록',hex:'#1E9E9A',fg:'#FFF8EC'},
  chestnut:{name:'밤색',hex:'#6E2A22',fg:'#FFF8EC'},
  lavender:{name:'연보라',hex:'#C9B6E8',fg:'#3A2E22'},
  apricot:{name:'살구',hex:'#FBC6A0',fg:'#3A2E22'},
  lemon:{name:'레몬',hex:'#FFF07A',fg:'#3A2E22'},
  vermilion:{name:'주홍',hex:'#E63A1F',fg:'#FFF8EC'},
  olive:{name:'올리브',hex:'#8A8A2E',fg:'#FFF8EC'},
  ochre:{name:'황토',hex:'#A9702B',fg:'#FFF8EC'},
  khaki:{name:'카키',hex:'#6B6B3A',fg:'#FFF8EC'},
  magenta:{name:'자주',hex:'#5B2A86',fg:'#FFF8EC'},
  wine:{name:'와인',hex:'#7A1F3D',fg:'#FFF8EC'},
  lime:{name:'연두',hex:'#A8D45C',fg:'#3A2E22'},
  tangerine:{name:'귤색',hex:'#FFB13B',fg:'#3A2E22'},
  deepviolet:{name:'짙은보라',hex:'#3F2366',fg:'#FFF8EC'},
  mustard:{name:'겨자색',hex:'#C9A227',fg:'#3A2E22'}
};
var RES_KEYS=['orange','green','purple','pink','sky','gray','brown','mint','navy','teal','chestnut','lavender','apricot','lemon','vermilion','olive','ochre','khaki','magenta','wine','lime','tangerine','deepviolet','mustard'];
var MIXES=[
  {a:'red',b:'yellow',r:'orange'},
  {a:'yellow',b:'blue',r:'green'},
  {a:'red',b:'blue',r:'purple'},
  {a:'red',b:'white',r:'pink'},
  {a:'blue',b:'white',r:'sky'},
  {a:'black',b:'white',r:'gray'},
  {a:'red',b:'green',r:'brown'},
  {a:'green',b:'white',r:'mint'},
  {a:'blue',b:'black',r:'navy'},
  {a:'blue',b:'green',r:'teal'},
  {a:'red',b:'black',r:'chestnut'},
  {a:'purple',b:'white',r:'lavender'},
  {a:'orange',b:'white',r:'apricot'},
  {a:'yellow',b:'white',r:'lemon'},
  {a:'red',b:'orange',r:'vermilion'},
  {a:'yellow',b:'black',r:'olive'},
  {a:'orange',b:'black',r:'ochre'},
  {a:'green',b:'black',r:'khaki'},
  {a:'purple',b:'blue',r:'magenta'},
  {a:'purple',b:'red',r:'wine'},
  {a:'green',b:'yellow',r:'lime'},
  {a:'orange',b:'yellow',r:'tangerine'},
  {a:'purple',b:'black',r:'deepviolet'},
  {a:'purple',b:'yellow',r:'mustard'}
];

var CSS_TEXT=`.cmx,.cmx *,.cmx *::before,.cmx *::after{box-sizing:border-box}
.cmx{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#3A2E22;line-height:1.15;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;background:radial-gradient(120% 85% at 50% 0%,#E9D9BE,#D6C09C 58%,#BFa37c)}
.cmx-card{position:relative;display:flex;flex-direction:column;width:min(100%,460px);height:min(100%,720px);max-height:100%;overflow:hidden;border-radius:24px;border:4px solid #B07B4B;background:linear-gradient(180deg,#FFF9EC 0%,#FFF3DC 44%,#F7E7C8 100%);box-shadow:0 12px 28px #00000066,inset 0 0 0 2px #ffffffb0,inset 0 0 0 7px #F1E0BF,inset 0 0 0 9px #B07B4B55}
.cmx-card.cmx-wrong{animation:cmx-shake 300ms ease-in-out both}
.cmx-hud{position:relative;z-index:6;display:flex;align-items:center;gap:5px;padding:clamp(8px,1.4vh,12px) clamp(10px,3vw,14px) 0}
.cmx-chip{display:flex;align-items:baseline;gap:3px;padding:5px 8px 6px;border-radius:999px;background:#fff9;border:2px solid #E3CEA6;box-shadow:0 2px 0 #E3CEA680;white-space:nowrap}
.cmx-lab{font-size:clamp(9px,1.35vh,11.5px);font-weight:800;color:#8A6B45}
.cmx-val{font-size:clamp(14px,2.3vh,18px);font-weight:900;color:#3A2E22;font-variant-numeric:tabular-nums}
.cmx-mute{margin-left:auto;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:50%;border:2px solid #B07B4B;background:radial-gradient(circle at 35% 28%,#FFFDF6,#F7E7C8 62%,#E7D2AC);box-shadow:0 3px 0 #C9AE86,0 5px 9px #00000044;font:inherit;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.cmx-mute:focus-visible,.cmx-opt:focus-visible{outline:3px solid #2F6FD6;outline-offset:2px}
.cmx-bar{position:relative;z-index:2;height:10px;margin:7px clamp(12px,3.4vw,16px) 0;border-radius:999px;background:#E7D5B4;box-shadow:inset 0 2px 3px #B89C6E66;overflow:hidden}
.cmx-bar-fill{height:100%;width:100%;border-radius:999px;background:linear-gradient(90deg,#E2413B,#F7C531 42%,#3F9E58 74%,#2F6FD6);transition:width .08s linear}
.cmx-stage{position:relative;flex:1 1 auto;min-height:0;margin:8px clamp(8px,2.6vw,12px) 0;border-radius:18px;overflow:hidden;background:linear-gradient(180deg,#FFF7E6 0%,#FDEFD3 46%,#F6E3C0 100%);box-shadow:inset 0 0 0 2px #ffffff90,inset 0 -8px 14px #C9A46A33}
.cmx-stage::before{content:"";position:absolute;inset:0;background:radial-gradient(#D9BE9455 1.1px,transparent 1.4px) 0 0/14px 14px;opacity:.7;pointer-events:none}
.cmx-stage::after{content:"";position:absolute;left:0;right:0;bottom:0;height:26%;background:linear-gradient(180deg,transparent,#D9B58355);pointer-events:none}
.cmx-sw{position:absolute;width:clamp(10px,2.2vw,14px);height:clamp(10px,2.2vw,14px);border-radius:50%;z-index:2;pointer-events:none;opacity:.85;box-shadow:inset 0 -2px 0 #00000022}
.cmx-sw1{left:3%;top:4%;background:#F7C531}
.cmx-sw2{left:6.5%;top:8.5%;background:#E2413B}
.cmx-sw3{right:3%;top:4%;background:#2F6FD6}
.cmx-easel-wrap{position:absolute;left:50%;top:1.5%;transform:translateX(-50%);width:min(96%,424px);aspect-ratio:340/200;z-index:2}
.cmx-easel{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.cmx-formula{position:absolute;left:11.2%;top:13.5%;width:77.6%;height:55%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(2px,.6vh,5px);z-index:3}
.cmx-qcap{font-size:clamp(9.5px,1.5vh,12px);font-weight:800;color:#96784E;letter-spacing:-.01em;white-space:nowrap}
.cmx-row{display:flex;align-items:center;justify-content:center;gap:clamp(3px,.8vw,6px);width:100%}
.cmx-fchip{display:inline-flex;align-items:center;gap:3px;padding:clamp(4px,.85vh,7px) clamp(6px,1.3vw,9px);border-radius:12px;font-size:clamp(12.5px,2.15vh,18px);font-weight:900;line-height:1;white-space:nowrap;box-shadow:0 2px 0 #00000026,inset 0 1px 0 #ffffff66}
.cmx-fchip.cmx-edge{box-shadow:inset 0 0 0 2px #BCAA8A,0 2px 0 #0000001f}
.cmx-fsym{font-size:.92em;line-height:1}
.cmx-fop{font-size:clamp(14px,2.5vh,20px);font-weight:900;color:#3A2E22}
.cmx-fq{display:inline-flex;align-items:center;justify-content:center;min-width:clamp(28px,4.8vh,38px);padding:clamp(4px,.85vh,7px) clamp(7px,1.5vw,11px);border-radius:12px;border:2.5px dashed #C9A46A;background:#FFFBEF;color:#B07B4B;font-weight:900;font-size:clamp(13px,2.3vh,19px);line-height:1}
.cmx-palette-wrap{position:absolute;left:50%;bottom:1%;transform:translateX(-50%);width:94%;aspect-ratio:320/150;z-index:3}
.cmx-pal{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.cmx-src{position:absolute;width:clamp(36px,9vw,50px);z-index:4;pointer-events:none;filter:drop-shadow(0 2px 2px #00000033)}
.cmx-src svg{display:block;width:100%;height:auto;aspect-ratio:100/120}
.cmx-src1{left:5%;top:-5%;transform:rotate(128deg)}
.cmx-src2{right:5%;top:-5%;transform:rotate(-128deg)}
.cmx-dish{position:absolute;left:50%;top:47%;transform:translate(-50%,-50%);width:46%;aspect-ratio:1.55/1;border-radius:50%;background:radial-gradient(120% 130% at 42% 28%,#FFFFFF 0%,#FFFBF0 52%,#EADBC1 100%);border:2px solid #D2BE9A;box-shadow:inset 0 -6px 10px #BFA77E66,inset 0 4px 6px #FFFFFFcc,0 5px 9px #00000030;z-index:2}
.cmx-puddle{position:absolute;left:14%;right:14%;top:20%;bottom:20%;border-radius:50%;background:radial-gradient(circle at 36% 30%,#ffffffaa 0 12%,transparent 34%),var(--cmx-c,#F08A24);opacity:0;transform:scale(.25);z-index:2}
.cmx-dropwrap{position:absolute;inset:0;z-index:3;pointer-events:none}
.cmx-drop{position:absolute;width:23%;aspect-ratio:1/1;top:28%;border-radius:52% 48% 50% 50%/58% 58% 42% 42%;background:radial-gradient(circle at 34% 28%,#ffffffdd 0 15%,#ffffff55 22%,transparent 44%),var(--cmx-c,#E2413B);box-shadow:inset -3px -4px 0 #00000022,0 2px 3px #00000022;opacity:0}
.cmx-dropA{left:23%}
.cmx-dropB{left:54%}
.cmx[data-phase="play"] .cmx-dropA,.cmx[data-phase="play"] .cmx-dropB{animation:cmx-drop 180ms cubic-bezier(.3,1.25,.5,1) both}
.cmx[data-phase="mix"] .cmx-dropA{animation:cmx-mergeA var(--cmx-mix,400ms) ease-in-out both}
.cmx[data-phase="mix"] .cmx-dropB{animation:cmx-mergeB var(--cmx-mix,400ms) ease-in-out both}
.cmx[data-phase="mix"] .cmx-puddle{animation:cmx-puddle var(--cmx-mix,400ms) ease-out both}
.cmx[data-phase="mix"] .cmx-burst{animation:cmx-burst var(--cmx-mix,400ms) ease-out both}
.cmx[data-phase="mix"] .cmx-result{animation:cmx-respop var(--cmx-mix,400ms) ease-out both}
.cmx[data-phase="mix"] .cmx-opt.cmx-on .cmx-opt-tube svg{animation:cmx-squeeze var(--cmx-mix,400ms) ease-in-out both}
.cmx-result{position:absolute;left:50%;top:50%;width:40%;aspect-ratio:1/1;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:radial-gradient(circle at 34% 28%,#ffffffdd 0 14%,#ffffff55 22%,transparent 42%),var(--cmx-c,#F08A24);box-shadow:inset -4px -5px 0 #0000001f,0 3px 5px #0000002e,0 0 0 3px #ffffffaa;transform:translate(-50%,-50%) scale(.2);opacity:0;z-index:5}
.cmx-burst{position:absolute;left:50%;top:50%;width:86%;aspect-ratio:1/1;transform:translate(-50%,-50%) scale(.2);opacity:0;z-index:6;display:flex;align-items:center;justify-content:center;pointer-events:none}
.cmx-burst svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.cmx-burst-txt{position:relative;z-index:2;font-size:clamp(17px,3.4vh,26px);font-weight:900;color:#B8431C;text-shadow:0 1px 0 #FFF6DC,0 2px 5px #00000033;transform:rotate(-8deg);white-space:nowrap}
.cmx-spark{position:absolute;width:8px;height:8px;border-radius:50%;z-index:7;pointer-events:none;animation:cmx-spark var(--cmx-mix,400ms) ease-out both}
.cmx-verdict{position:absolute;left:50%;top:-11%;transform:translateX(-50%);z-index:8;padding:3px 10px 4px;border-radius:999px;font-size:clamp(11px,1.9vh,14px);font-weight:900;white-space:nowrap;opacity:0;pointer-events:none}
.cmx-verdict.cmx-good{opacity:1;background:#EAF6E4;border:2px solid #3F9E58;color:#23603A;box-shadow:0 2px 0 #3F9E5866}
.cmx-verdict.cmx-bad{opacity:1;background:#FDECEA;border:2px solid #E2413B;color:#8E2A26;box-shadow:0 2px 0 #E2413B55}
.cmx-brush{position:absolute;left:2.2%;bottom:6%;width:clamp(26px,6vw,36px);z-index:4;pointer-events:none;transform-origin:50% 92%;animation:cmx-wob 4.2s ease-in-out infinite}
.cmx-cup{position:absolute;right:1%;bottom:3%;width:clamp(30px,7vw,42px);z-index:4;pointer-events:none}
.cmx-opts{position:relative;z-index:5;display:flex;gap:clamp(6px,1.8vw,9px);padding:8px clamp(8px,2.6vw,12px) 0}
.cmx-opt{position:relative;flex:1 1 0;min-width:0;height:clamp(92px,14.5vh,114px);padding:0;border-radius:18px;border:2.5px solid #B07B4B;background:linear-gradient(180deg,#FFFAF0,#F4E4C8);box-shadow:0 4px 0 #C9A46A,0 6px 12px #0000002e;font:inherit;color:#3A2E22;cursor:pointer;display:block;transition:transform 80ms ease-out;overflow:visible;-webkit-tap-highlight-color:transparent}
.cmx-opt:active{transform:translateY(2px)}
.cmx-opt.cmx-on{border-color:#3F9E58;box-shadow:0 0 0 3px #3F9E5855,0 4px 0 #2F7A44,0 6px 12px #0000002e}
.cmx-opt.cmx-bad{filter:grayscale(.85);opacity:.5;cursor:default}
.cmx-opt-num{position:absolute;left:-5px;top:-8px;z-index:4;min-width:26px;height:26px;padding:0 7px;border-radius:999px;background:#3A2E22;color:#FFF6E3;font-size:clamp(12px,1.9vh,14px);font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 #00000055;line-height:1}
.cmx-opt-tube{position:absolute;inset:0;display:block;pointer-events:none}
.cmx-opt-tube svg{position:absolute;left:50%;top:50%;width:78%;height:94%;transform:translate(-50%,-52%);display:block}
.cmx-opt-name{position:absolute;left:5%;right:5%;top:52%;z-index:2;padding:2px 2px 3px;border-radius:7px;background:#FFFBF0ee;border:1.5px solid #D8C4A0;color:#3A2E22;font-size:clamp(11px,1.85vh,14px);font-weight:900;text-align:center;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.cmx-opt-x{position:absolute;right:-5px;top:-8px;z-index:5;width:26px;height:26px;border-radius:50%;background:#E2413B;color:#FFF6E3;font-size:15px;font-weight:900;display:none;align-items:center;justify-content:center;box-shadow:0 2px 0 #00000044;line-height:1}
.cmx-opt.cmx-bad .cmx-opt-x{display:flex}
.cmx-foot{position:relative;z-index:2;text-align:center;font-size:clamp(9.5px,1.45vh,11.5px);font-weight:700;color:#8A6B45;padding:5px 8px 8px;letter-spacing:.01em}
.cmx-over{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#3A2E2299;animation:cmx-fade .22s ease-out both}
.cmx-res{width:min(100%,360px);padding:18px 16px 16px;border-radius:22px;border:3px solid #B07B4B;background:linear-gradient(180deg,#FFFAF0 0%,#FFF3DC 60%,#F4E3C4 100%);box-shadow:0 14px 30px #00000055,inset 0 0 0 2px #ffffffaa;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.cmx-rtitle{font-size:clamp(13px,2.2vh,16px);font-weight:900;color:#8A6B45}
.cmx-rscore{font-size:clamp(34px,7vh,46px);font-weight:900;color:#3A2E22;line-height:1.05;font-variant-numeric:tabular-nums}
.cmx-rbadge{padding:4px 12px 5px;border-radius:999px;background:linear-gradient(180deg,#FFE08A,#F7C531);border:2px solid #C29A2E;color:#5A4310;font-weight:900;font-size:clamp(11.5px,1.9vh,14px);box-shadow:0 2px 0 #C29A2E88}
.cmx-rbadge.cmx-none{background:linear-gradient(180deg,#EFE8D6,#DDD3BC);border-color:#A9A188;color:#6B6450;box-shadow:0 2px 0 #A9A18888}
.cmx-rsum{font-size:clamp(12px,2vh,15px);font-weight:900;color:#3A2E22}
.cmx-rnote{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#8A6B45}
.cmx-rdet{font-size:clamp(10px,1.6vh,12px);font-weight:700;color:#7A6446}
.cmx[data-reduce="1"] .cmx-brush{animation:none}
.cmx[data-reduce="1"] .cmx-dropA,.cmx[data-reduce="1"] .cmx-dropB{animation:none!important;opacity:1;transform:none}
.cmx[data-reduce="1"] .cmx-burst{display:none}
.cmx[data-reduce="1"] .cmx-puddle{animation:none!important;opacity:0;transform:none}
.cmx[data-reduce="1"] .cmx-result{animation:none!important;opacity:0;transform:translate(-50%,-50%)}
.cmx[data-reduce="1"] .cmx-spark{display:none}
.cmx[data-reduce="1"] .cmx-opt.cmx-on .cmx-opt-tube svg{animation:none!important}
.cmx[data-reduce="1"] .cmx-card.cmx-wrong{animation:none}
.cmx[data-reduce="1"] .cmx-over{animation:none}
.cmx[data-reduce="1"] .cmx-opt{transition:none}
.cmx[data-reduce="1"][data-phase="mix"] .cmx-puddle{opacity:1}
.cmx[data-reduce="1"][data-phase="mix"] .cmx-result{opacity:1}
.cmx[data-reduce="1"][data-phase="mix"] .cmx-dropA,.cmx[data-reduce="1"][data-phase="mix"] .cmx-dropB{opacity:0}
@keyframes cmx-drop{0%{transform:translateY(-130%) scale(.5);opacity:0}70%{opacity:1}100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes cmx-mergeA{0%{transform:translate(0,0) scale(1);opacity:1}45%{transform:translate(72%,-6%) scale(.82);opacity:1}62%{transform:translate(78%,-8%) scale(.3);opacity:0}100%{transform:translate(78%,-8%) scale(.3);opacity:0}}
@keyframes cmx-mergeB{0%{transform:translate(0,0) scale(1);opacity:1}45%{transform:translate(-72%,-6%) scale(.82);opacity:1}62%{transform:translate(-78%,-8%) scale(.3);opacity:0}100%{transform:translate(-78%,-8%) scale(.3);opacity:0}}
@keyframes cmx-puddle{0%{opacity:0;transform:scale(.25)}55%{opacity:1;transform:scale(1.08)}78%{transform:scale(.96)}100%{opacity:1;transform:scale(1)}}
@keyframes cmx-burst{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(-16deg)}34%{opacity:1;transform:translate(-50%,-50%) scale(1.2) rotate(-8deg)}60%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-5deg)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.26) rotate(0deg)}}
@keyframes cmx-respop{0%{opacity:0;transform:translate(-50%,-50%) scale(.2)}45%{opacity:0;transform:translate(-50%,-50%) scale(.45)}66%{opacity:1;transform:translate(-50%,-50%) scale(1.18)}84%{opacity:1;transform:translate(-50%,-50%) scale(.97)}100%{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@keyframes cmx-squeeze{0%{transform:translate(-50%,-52%) scale(1)}35%{transform:translate(-50%,-52%) scale(.93) rotate(-2deg)}70%{transform:translate(-50%,-52%) scale(1.05)}100%{transform:translate(-50%,-52%) scale(1)}}
@keyframes cmx-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-.6deg)}40%{transform:translateX(7px) rotate(.6deg)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes cmx-spark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--cmx-dx,0px),var(--cmx-dy,-28px)) scale(.3);opacity:0}}
@keyframes cmx-fade{from{opacity:0}to{opacity:1}}
@keyframes cmx-wob{0%,100%{transform:rotate(-18deg)}50%{transform:rotate(-12deg)}}
@media (max-width:400px){.cmx-qcap{font-size:9.5px}.cmx-verdict{font-size:11px}.cmx-fchip{font-size:12.5px}}
@media (max-height:640px){.cmx-opts{padding-top:4px}.cmx-opt{height:86px}}
@media (max-height:560px){.cmx-foot{display:none}}`;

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
function shuffleArr(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}

/* ── 인라인 오리지널 SVG (화방 아틀리에: 이젤·팔레트·튜브·붓·물통) ── */
function easelSvg(){
  var s=sv('svg',{viewBox:'0 0 340 200',class:'cmx-easel','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M74 196 L104 118 M266 196 L236 118',fill:'none',stroke:'#8A5B33','stroke-width':8,'stroke-linecap':'round'});
  sc(s,'path',{d:'M96 196 L116 150 M244 196 L224 150',fill:'none',stroke:'#B07B4B','stroke-width':10,'stroke-linecap':'round'});
  sc(s,'rect',{x:26,y:14,width:288,height:136,rx:12,fill:'#C9976A',stroke:'#8A5B33','stroke-width':4});
  sc(s,'path',{d:'M38 26 Q170 16 302 26',fill:'none',stroke:'#E3BC8C','stroke-width':3,'stroke-linecap':'round',opacity:'0.7'});
  sc(s,'rect',{x:38,y:28,width:264,height:108,rx:6,fill:'#FFF6E3',stroke:'#E0CBA4','stroke-width':2.5});
  sc(s,'path',{d:'M46 36 L58 36 M46 36 L46 48 M294 128 L282 128 M294 128 L294 116',fill:'none',stroke:'#E6D3AE','stroke-width':2,'stroke-linecap':'round'});
  sc(s,'rect',{x:70,y:152,width:200,height:14,rx:5,fill:'#B07B4B',stroke:'#8A5B33','stroke-width':3});
  sc(s,'rect',{x:150,y:4,width:40,height:14,rx:5,fill:'#8A5B33'});
  sc(s,'circle',{cx:46,cy:22,r:2,fill:'#8A5B33'});
  sc(s,'circle',{cx:294,cy:22,r:2,fill:'#8A5B33'});
  return s;
}
function paletteSvg(){
  var s=sv('svg',{viewBox:'0 0 320 150',class:'cmx-pal','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M24 84 C20 40 86 8 166 8 C248 8 302 36 298 82 C294 122 226 142 152 142 C78 142 28 120 24 84 Z',fill:'#C9976A',stroke:'#8A5B33','stroke-width':4,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M44 66 C92 42 212 36 288 62',fill:'none',stroke:'#A87A4F','stroke-width':2.2,'stroke-linecap':'round',opacity:'0.55'});
  sc(s,'path',{d:'M64 112 C124 128 218 126 274 106',fill:'none',stroke:'#A87A4F','stroke-width':2.2,'stroke-linecap':'round',opacity:'0.5'});
  sc(s,'ellipse',{cx:262,cy:92,rx:21,ry:15,fill:'#FFF6E3',stroke:'#8A5B33','stroke-width':3});
  sc(s,'path',{d:'M250 85 Q262 79 274 85',fill:'none',stroke:'#D9BE94','stroke-width':2,'stroke-linecap':'round'});
  var dots=[[50,52,'#E2413B'],[72,30,'#F7C531'],[248,40,'#3F9E58'],[272,64,'#2F6FD6'],[96,128,'#7A4DB0'],[126,136,'#F49AB6'],[158,139,'#F08A24'],[190,136,'#2B2B33']];
  for(var i=0;i<dots.length;i++){
    sc(s,'ellipse',{cx:dots[i][0],cy:dots[i][1],rx:11,ry:8,fill:dots[i][2],stroke:'#8A5B3355','stroke-width':1.4});
    sc(s,'ellipse',{cx:dots[i][0]-3,cy:dots[i][1]-2.5,rx:3.4,ry:2,fill:'#FFFFFF',opacity:'0.5'});
  }
  return s;
}
function brushSvg(){
  var s=sv('svg',{viewBox:'0 0 40 140',class:'cmx-brush','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M20 6 Q23 4 24 8 L23 84 L17 84 Z',fill:'#B07B4B',stroke:'#8A5B33','stroke-width':2.4,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M16 84 L24 84 L25 96 L15 96 Z',fill:'#C9C2B4',stroke:'#8E8778','stroke-width':2});
  sc(s,'path',{d:'M15 96 Q20 92 25 96 Q27 112 20 134 Q13 112 15 96 Z',fill:'#E2413B',stroke:'#8A5B33','stroke-width':2.2,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M18 104 Q20 116 19 126',fill:'none',stroke:'#F7C531','stroke-width':2.4,'stroke-linecap':'round'});
  return s;
}
function cupSvg(){
  var s=sv('svg',{viewBox:'0 0 60 70',class:'cmx-cup','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M10 18 L14 62 Q30 68 46 62 L50 18 Z',fill:'#EAF4FA',stroke:'#A9C0CE','stroke-width':2.6,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M13 34 L15.5 60 Q30 65 44.5 60 L47 34 Z',fill:'#7EC8F2',opacity:'0.8'});
  sc(s,'ellipse',{cx:30,cy:18,rx:20,ry:5.5,fill:'#F7FBFE',stroke:'#A9C0CE','stroke-width':2.6});
  sc(s,'path',{d:'M18 40 L20 56',fill:'none',stroke:'#FFFFFF','stroke-width':2.4,'stroke-linecap':'round',opacity:'0.8'});
  sc(s,'circle',{cx:38,cy:46,r:2.4,fill:'#E2413B',opacity:'0.85'});
  return s;
}
function tubeSvg(hex){
  var s=sv('svg',{viewBox:'0 0 100 120','aria-hidden':'true',focusable:'false'});
  sc(s,'ellipse',{cx:50,cy:113,rx:28,ry:5,fill:'#00000022'});
  sc(s,'path',{d:'M24 90 L76 90 L72 108 Q50 114 28 108 Z',fill:'#D9C7A4',stroke:'#B29B74','stroke-width':2,'stroke-linejoin':'round'});
  sc(s,'path',{d:'M36 93 L34 106 M46 93 L45 108 M54 93 L55 108 M64 93 L66 106',fill:'none',stroke:'#B29B74','stroke-width':1.6,'stroke-linecap':'round'});
  sc(s,'path',{d:'M26 28 Q50 22 74 28 L80 90 Q50 96 20 90 Z',fill:hex,stroke:'#3A2E22','stroke-width':2.4,'stroke-opacity':'0.3','stroke-linejoin':'round'});
  sc(s,'path',{d:'M33 34 Q30 60 34 86',fill:'none',stroke:'#FFFFFF','stroke-width':4,'stroke-linecap':'round',opacity:'0.4'});
  sc(s,'rect',{x:40,y:12,width:20,height:9,rx:2,fill:'#B29B74'});
  sc(s,'rect',{x:33,y:3,width:34,height:12,rx:4,fill:'#6B5642',stroke:'#4E3F30','stroke-width':2});
  sc(s,'path',{d:'M39 6 L39 12 M47 6 L47 12 M55 6 L55 12 M61 6 L61 12',fill:'none',stroke:'#4E3F30','stroke-width':1.2,opacity:'0.7'});
  return s;
}
function burstSvg(){
  var s=sv('svg',{viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});
  sc(s,'path',{d:'M50 3 L58.5 29 L85 15.5 L71 42 L97 50 L71 58 L85 84.5 L58.5 71 L50 97 L41.5 71 L15 84.5 L29 58 L3 50 L29 42 L15 15.5 L41.5 29 Z',fill:'#FFF0BF',stroke:'#F08A24','stroke-width':3.2,'stroke-linejoin':'round'});
  sc(s,'circle',{cx:50,cy:50,r:20,fill:'#FFE08A',opacity:'0.85'});
  return s;
}

function noopState(){return{id:GID,phase:'noop',running:false,finished:false,stopped:true,destroyed:false,score:0,baseScore:0,combo:0,maxCombo:0,problems:0,correct:0,misses:0,muted:false,durationMs:DEFMS,timeLeftMs:0,boosterRate:0,boosterTier:'none',round:0,canInput:false,current:null,lastGain:0};}
function noopC(){var idle=function(){return noopState();};return{stop:idle,destroy:idle,getState:idle};}

function start(container,opts){
  if(typeof document==='undefined'||!container||container.nodeType!==1||typeof container.appendChild!=='function'){
    if(root.console&&root.console.warn)root.console.warn('[color-mix] start(container, options): container 에 DOM 요소가 필요합니다. no-op 컨트롤러 반환.');
    return noopC();
  }
  opts=opts||{};
  var dur=(typeof opts.durationMs==='number'&&isFinite(opts.durationMs)&&opts.durationMs>0)?opts.durationMs:DEFMS;
  var finCb=typeof opts.onFinish==='function'?opts.onFinish:null;
  var scale=dur/10000;
  var boostHi=Math.max(1,Math.round(5*scale)),boostMid=Math.max(1,Math.round(3*scale));
  var transMs=dur>=60000?280:(dur>=30000?340:400);
  var reduceMotion=false;try{reduceMotion=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
  var phase='play';
  var problems=0,correct=0,misses=0,combo=0,maxCombo=0,baseScore=0,finalScore=0,lastGain=0;
  var muted=false,finished=false,stopped=false,destroyed=false;
  var cur=null,options=[],answerIndex=0,disabled=[false,false,false];
  var deck=[],lastMixKey='';
  var activeAt=0,lockUntil=0;
  var timers=new Set(),rafId=0,actx=null,overEl=null;
  var startedAt=0,endAt=0;

  function runningNow(){return !finished&&!stopped&&!destroyed;}
  function later(fn,ms){var id=setTimeout(function(){timers.delete(id);if(!destroyed&&!stopped&&!finished)fn();},ms);timers.add(id);return id;}
  function clearTimers(){timers.forEach(function(id){clearTimeout(id);});timers.clear();}

  /* ── 스타일·DOM ── */
  ensureStyle();
  var rootEl=mk('div','cmx');
  rootEl.setAttribute('data-qk-game',GID);
  rootEl.setAttribute('role','group');
  rootEl.setAttribute('aria-label',GNAME+' 미니게임');
  rootEl.setAttribute('data-phase','play');
  rootEl.style.setProperty('--cmx-mix',transMs+'ms');
  if(reduceMotion)rootEl.setAttribute('data-reduce','1');

  var card=mk('div','cmx-card');

  var hud=mk('div','cmx-hud');
  function chip(lab){var c=mk('div','cmx-chip');c.appendChild(mk('span','cmx-lab',lab));var v=mk('b','cmx-val','0');c.appendChild(v);return {el:c,val:v};}
  var chScore=chip('점수'),chCombo=chip('콤보'),chCorrect=chip('정답');
  hud.appendChild(chScore.el);hud.appendChild(chCombo.el);hud.appendChild(chCorrect.el);
  var muteBtn=mk('button','cmx-mute','🔊');muteBtn.type='button';muteBtn.setAttribute('aria-label','소리 끄기');muteBtn.setAttribute('aria-pressed','false');
  hud.appendChild(muteBtn);

  var barWrap=mk('div','cmx-bar');var barFill=mk('div','cmx-bar-fill');barWrap.appendChild(barFill);

  var stage=mk('div','cmx-stage');
  stage.appendChild(mk('span','cmx-sw cmx-sw1'));
  stage.appendChild(mk('span','cmx-sw cmx-sw2'));
  stage.appendChild(mk('span','cmx-sw cmx-sw3'));

  var easelWrap=mk('div','cmx-easel-wrap');
  easelWrap.appendChild(easelSvg());
  var formula=mk('div','cmx-formula');
  formula.setAttribute('role','group');
  formula.setAttribute('aria-label','두 물감을 섞으면 무슨 색일까요?');
  var qcap=mk('div','cmx-qcap','섞으면 무슨 색일까요?');
  var row=mk('div','cmx-row');
  formula.appendChild(qcap);formula.appendChild(row);
  easelWrap.appendChild(formula);
  stage.appendChild(easelWrap);

  var palWrap=mk('div','cmx-palette-wrap');
  palWrap.appendChild(paletteSvg());
  var src1=mk('span','cmx-src cmx-src1');
  var src2=mk('span','cmx-src cmx-src2');
  palWrap.appendChild(src1);palWrap.appendChild(src2);

  var dish=mk('div','cmx-dish');
  var puddle=mk('span','cmx-puddle');
  var dropWrap=mk('span','cmx-dropwrap');
  var resultBlob=mk('span','cmx-result');
  var burst=mk('div','cmx-burst');burst.appendChild(burstSvg());burst.appendChild(mk('span','cmx-burst-txt','팡!'));
  dish.appendChild(puddle);dish.appendChild(dropWrap);dish.appendChild(resultBlob);dish.appendChild(burst);
  palWrap.appendChild(dish);

  var verdictEl=mk('div','cmx-verdict','');
  verdictEl.setAttribute('role','status');
  verdictEl.setAttribute('aria-live','polite');
  palWrap.appendChild(verdictEl);
  stage.appendChild(palWrap);
  stage.appendChild(brushSvg());
  stage.appendChild(cupSvg());

  var optsWrap=mk('div','cmx-opts');
  var optEls=[],optNames=[],optTubes=[];
  for(var oi=0;oi<3;oi++){
    (function(i){
      var b=mk('button','cmx-opt');b.type='button';b.setAttribute('data-idx',String(i));
      b.appendChild(mk('span','cmx-opt-num',String(i+1)));
      var tw=mk('span','cmx-opt-tube');b.appendChild(tw);
      var nm=mk('span','cmx-opt-name','');b.appendChild(nm);
      b.appendChild(mk('span','cmx-opt-x','✕'));
      b.addEventListener('click',function(){select(i);},false);
      optsWrap.appendChild(b);
      optEls.push(b);optNames.push(nm);optTubes.push(tw);
    })(oi);
  }

  var foot=mk('div','cmx-foot','1~3 키 또는 튜브를 눌러요');

  card.appendChild(hud);card.appendChild(barWrap);card.appendChild(stage);card.appendChild(optsWrap);card.appendChild(foot);
  rootEl.appendChild(card);
  container.appendChild(rootEl);

  /* ── 사운드(Web Audio 합성) ── */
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
      var len=Math.max(1,Math.floor(c.sampleRate*durMs/1000));
      var buf=c.createBuffer(1,len,c.sampleRate);
      var ch=buf.getChannelData(0);
      for(var i=0;i<len;i++)ch[i]=(Math.random()*2-1)*(1-i/len);
      var nd=c.createBufferSource();nd.buffer=buf;
      var g=c.createGain();g.gain.value=vol||0.12;
      nd.connect(g);g.connect(c.destination);
      nd.start();
    }catch(e){}
  }
  function sDrop(){if(!actx||muted)return;tone(900,80,'sine',0.06,0,1100);}
  function sMix(){if(!actx||muted)return;noiseBurst(40,0.13);tone(500,100,'triangle',0.11,0);}
  function sCorrect(){if(!actx||muted)return;tone(523.25,90,'sine',0.10,20);tone(659.25,100,'sine',0.10,100);tone(783.99,150,'sine',0.10,180);}
  function sWrong(){if(!actx||muted)return;tone(200,120,'triangle',0.14,0,150);}
  function sFinish(){if(!actx||muted)return;tone(523.25,110,'sine',0.10,0);tone(659.25,120,'sine',0.10,95);tone(783.99,170,'sine',0.10,190);}

  /* ── HUD·표시 ── */
  function updateHud(){
    chScore.val.textContent=String(baseScore);
    chCombo.val.textContent=String(combo);
    chCorrect.val.textContent=String(correct);
  }
  function fchip(c){
    var s=mk('span','cmx-fchip');
    s.style.background=c.hex;s.style.color=c.fg;
    if(c.edge)s.classList.add('cmx-edge');
    s.appendChild(mk('span','cmx-fsym',c.sym));
    s.appendChild(mk('span',null,c.name));
    return s;
  }
  function opNode(t){return mk('span','cmx-fop',t);}
  function clearSparks(){var sp=dish.querySelectorAll('.cmx-spark');for(var i=sp.length-1;i>=0;i--)if(sp[i].parentNode)sp[i].parentNode.removeChild(sp[i]);}
  function spawnSparks(){
    if(reduceMotion)return;
    var cols=['#F7C531','#E2413B','#2F6FD6','#3F9E58','#F08A24','#F49AB6'];
    for(var i=0;i<6;i++){
      var s=mk('span','cmx-spark');
      var ang=(-150+i*52)*Math.PI/180;
      s.style.left=(50+Math.cos(ang)*30)+'%';
      s.style.top=(50+Math.sin(ang)*34)+'%';
      s.style.background=cols[i%cols.length];
      s.style.setProperty('--cmx-dx',Math.round(Math.cos(ang)*22)+'px');
      s.style.setProperty('--cmx-dy',Math.round(Math.sin(ang)*18-16)+'px');
      dish.appendChild(s);
      (function(el){later(function(){if(el.parentNode)el.parentNode.removeChild(el);},transMs+40);})(s);
    }
  }

  /* ── 문제 선택 ── */
  function resetDeck(){deck=MIXES.slice();shuffleArr(deck);}
  function pickMix(){
    // v3.7.0: 라운드 1·2 고정 제거 — 처음부터 끝까지 셔플 덱 순서대로 (덱이 비면 다시 Fisher-Yates 셔플)
    if(!deck.length)resetDeck();
    var m=deck.shift();
    var guard=0;
    while(m&&((m.a+m.b)===lastMixKey)&&guard<12){
      deck.push(m);
      if(!deck.length)resetDeck();
      m=deck.shift();guard++;
    }
    return m;
  }

  function showProblem(){
    var mix=pickMix();
    problems++;
    lastMixKey=mix.a+mix.b;
    cur={a:mix.a,b:mix.b,r:mix.r};
    var A=BASE[mix.a],B=BASE[mix.b],R=RES[mix.r];

    clear(row);
    row.appendChild(fchip(A));
    row.appendChild(opNode('+'));
    row.appendChild(fchip(B));
    row.appendChild(opNode('='));
    row.appendChild(mk('span','cmx-fq','?'));
    formula.setAttribute('aria-label',A.name+' 더하기 '+B.name+'은 무슨 색일까요?');

    clear(src1);src1.appendChild(tubeSvg(A.hex));
    clear(src2);src2.appendChild(tubeSvg(B.hex));

    clear(dropWrap);
    var d1=mk('span','cmx-drop cmx-dropA');d1.style.setProperty('--cmx-c',A.hex);
    var d2=mk('span','cmx-drop cmx-dropB');d2.style.setProperty('--cmx-c',B.hex);
    dropWrap.appendChild(d1);dropWrap.appendChild(d2);

    puddle.style.setProperty('--cmx-c',R.hex);
    resultBlob.style.setProperty('--cmx-c',R.hex);

    var pool=[];for(var k=0;k<RES_KEYS.length;k++)if(RES_KEYS[k]!==mix.r)pool.push(RES_KEYS[k]);
    shuffleArr(pool);
    var keys=[mix.r,pool[0],pool[1]];shuffleArr(keys);
    options=keys;answerIndex=keys.indexOf(mix.r);disabled=[false,false,false];
    for(var i=0;i<3;i++){
      var RK=RES[keys[i]],b=optEls[i];
      b.classList.remove('cmx-on');b.classList.remove('cmx-bad');
      b.disabled=false;b.removeAttribute('aria-disabled');
      b.setAttribute('data-key',keys[i]);
      b.setAttribute('aria-label',(i+1)+'번 튜브, '+RK.name);
      optNames[i].textContent=RK.name;
      clear(optTubes[i]);optTubes[i].appendChild(tubeSvg(RK.hex));
    }

    verdictEl.className='cmx-verdict';verdictEl.textContent='';
    clearSparks();

    phase='play';
    rootEl.setAttribute('data-phase','play');
    activeAt=nowT()+INPUT_DELAY;
    updateHud();
    if(actx&&!muted)sDrop();
  }

  /* ── 판정 ── */
  function select(idx){
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    if(phase!=='play')return;
    if(now<activeAt||now<lockUntil)return;
    if(idx<0||idx>2)return;
    if(disabled[idx])return;
    if(!muted)ac();
    if(idx===answerIndex)doCorrect(idx);else doWrong(idx,now);
  }
  function doCorrect(idx){
    combo++;if(combo>maxCombo)maxCombo=combo;
    var gain=100+Math.min(combo-1,10)*20;
    baseScore+=gain;correct++;lastGain=gain;
    phase='mix';
    rootEl.setAttribute('data-phase','mix');
    optEls[idx].classList.add('cmx-on');
    var R=RES[cur.r];
    verdictEl.textContent='✓ 정답은 '+R.name+'!';
    verdictEl.className='cmx-verdict cmx-good';
    spawnSparks();
    sMix();sCorrect();
    updateHud();
    later(function(){if(runningNow()&&phase==='mix')showProblem();},transMs);
  }
  function doWrong(idx,now){
    misses++;combo=0;
    disabled[idx]=true;
    optEls[idx].classList.add('cmx-bad');
    optEls[idx].disabled=true;
    optEls[idx].setAttribute('aria-disabled','true');
    lockUntil=now+LOCK_MS;
    verdictEl.textContent='✕ 앗, 다시 골라요!';
    verdictEl.className='cmx-verdict cmx-bad';
    card.classList.remove('cmx-wrong');void card.offsetWidth;card.classList.add('cmx-wrong');
    sWrong();
    updateHud();
    later(function(){
      card.classList.remove('cmx-wrong');
      if(phase==='play'){verdictEl.className='cmx-verdict';verdictEl.textContent='';}
    },LOCK_MS);
  }

  /* ── 점수·종료 ── */
  function boosterRateFor(c){if(!c)return 0;if(c>=boostHi)return 0.06;if(c>=boostMid)return 0.03;return 0;}
  function boosterTierOf(rate){return rate>=0.06?'gold':rate>=0.03?'silver':'none';}
  function statO(){
    var rate=boosterRateFor(correct);
    return {score:finalScore,baseScore:baseScore,boosterRate:rate,boosterTier:boosterTierOf(rate),problems:problems,correct:correct,misses:misses,maxCombo:maxCombo,durationMs:dur};
  }
  function showResult(rate){
    if(overEl)return;
    overEl=mk('div','cmx-over');
    var res=mk('div','cmx-res');res.setAttribute('role','status');
    res.appendChild(mk('div','cmx-rtitle',GNAME+' 결과'));
    res.appendChild(mk('div','cmx-rscore',finalScore+'점'));
    res.appendChild(mk('div','cmx-rbadge'+(rate>0?'':' cmx-none'),rate>0?('부스터 +'+Math.round(rate*100)+'% 달성!'):'부스터 +0%'));
    res.appendChild(mk('div','cmx-rsum',finalScore+'점 · '+correct+'문제 정답 · 최고 '+maxCombo+'콤보'));
    res.appendChild(mk('div','cmx-rnote','부스터 기준('+secLabel(dur)+'): 정답 '+boostHi+'개 이상 +6% · '+boostMid+'개 이상 +3%'));
    res.appendChild(mk('div','cmx-rdet','실수 '+misses+'번 · 도전 '+problems+'문제'+(baseScore>0?' · 부스터 전 '+baseScore+'점':'')));
    overEl.appendChild(res);rootEl.appendChild(overEl);
  }
  function finish(){
    if(finished||stopped||destroyed)return;
    finished=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    sFinish();
    closeAudio();
    phase='finished';rootEl.setAttribute('data-phase','finished');
    var rate=boosterRateFor(correct);
    finalScore=baseScore>0?Math.round(baseScore*(1+rate)):0;
    barFill.style.width='0%';
    showResult(rate);
    var st=statO();
    if(finCb){try{finCb(st.score,st);}catch(err){if(root.console&&root.console.error)root.console.error('[color-mix] onFinish error:',err);}}
  }
  function stop(){
    if(stopped||destroyed||finished)return;
    stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    closeAudio();
    phase='stopped';rootEl.setAttribute('data-phase','stopped');
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;stopped=true;
    if(rafId){caf(rafId);rafId=0;}
    clearTimers();
    detach();
    closeAudio();
    if(rootEl&&rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);
    phase='destroyed';
    removeStyleIfUnused();
  }
  function getState(){
    var live=runningNow(),rate=boosterRateFor(correct),tnow=nowT();
    var curOut=null;
    if(cur){
      var optNamesOut=[];for(var i=0;i<options.length;i++)optNamesOut.push(RES[options[i]].name);
      curOut={a:BASE[cur.a].name,b:BASE[cur.b].name,r:RES[cur.r].name,aKey:cur.a,bKey:cur.b,rKey:cur.r,options:optNamesOut,optionKeys:options.slice(),answerIndex:answerIndex,disabled:disabled.slice()};
    }
    return {id:GID,phase:phase,running:live,finished:finished,stopped:stopped,destroyed:destroyed,
      score:finished?finalScore:baseScore,baseScore:baseScore,combo:combo,maxCombo:maxCombo,
      problems:problems,correct:correct,misses:misses,round:problems,
      muted:muted,durationMs:dur,timeLeftMs:live?Math.max(0,Math.min(dur,Math.round(endAt-tnow))):0,
      boosterRate:rate,boosterTier:boosterTierOf(rate),
      canInput:live&&phase==='play'&&tnow>=activeAt&&tnow>=lockUntil,
      current:curOut,lastGain:lastGain};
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
    var idx=-1,k=e.key;
    if(typeof k==='string'&&k.length===1&&k>='1'&&k<='3')idx=k.charCodeAt(0)-49;
    else{var m=/^Numpad([1-3])$/.exec(e.code||'');if(m)idx=parseInt(m[1],10)-1;}
    if(idx<0)return;
    select(idx);
  }
  function detach(){document.removeEventListener('keydown',onKey,false);}

  /* ── 타이머 ── */
  function tick(){
    rafId=0;
    if(!runningNow())return;
    var now=nowT();
    if(now>=endAt){finish();return;}
    barFill.style.width=(Math.max(0,Math.min(dur,endAt-now))/dur*100).toFixed(2)+'%';
    rafId=raf(tick);
  }

  /* ── 시작 ── */
  muteBtn.addEventListener('click',onMute,false);
  document.addEventListener('keydown',onKey,false);
  startedAt=nowT();endAt=startedAt+dur;
  showProblem();
  rafId=raf(tick);
  later(finish,dur);
  return {stop:stop,destroy:destroy,getState:getState};
}

var ColorMixAPI={id:GID,name:GNAME,emoji:GEMO,start:start};
if(root){root.ColorMixGame=ColorMixAPI;}
if(typeof module!=='undefined'&&module.exports)module.exports=ColorMixAPI;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:this));
