/*!
 * 쓱싹 빨래 분류! (laundry-sort) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS, 로컬 WebP 스티커 에셋만 — 외부 URL 0)
 * window.LaundrySortGame = { id:'laundry-sort', name:'쓱싹 빨래 분류!', emoji:'🧺', start, garments } · module.exports
 * start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *   · 비DOM(container 없음) → console.warn + no-op 컨트롤러
 *   · durationMs 비유효(<1000 · NaN) → 10000
 *   · onFinish(score, stats)는 자연 종료 때 정확히 1회 (stop()/destroy() 는 0회)
 *   · stats = { sorted, combo, maxCombo, hits, misses, durationMs, score }
 *
 * v3.3.3 — 뽀송 코튼 스티커풍 전면 교체 (시안 3번 downloads/laundry-style-3-sticker.png)
 *   · 배경: 민트 파스텔 벽 + 뽀송 크림 패널(점선 스티치 테두리) · 따뜻한 크림/파스텔 팔레트
 *   · 상의 4종: 줄무늬 반팔티(top-stripe-tee) · 민트 후드티(top-mint-hoodie) · 노랑 가디건(top-yellow-cardigan) · 빨강 니트 스웨터(top-red-sweater)
 *   · v3.6.0: 색상 변주 — CSS filter(hue-rotate·saturate)로 옷마다 3가지 색감(8×3=24 모습)
 *   · 하의 4종: 청바지(bot-jeans) · 카키 반바지(bot-khaki-shorts) · 코랄 플리츠 치마(bot-coral-skirt) · 네이비 트레이닝바지(bot-navy-joggers)
 *   · 바구니 2종: basket-top(민트 리본) · basket-bot(코랄 리본)
 *   · 에셋: assets/minigames/laundry-sort/*.webp (굵은 흰색 다이컷 테두리 코튼 스티커 10종 · 투명 WebP)
 *   · 옷 밑 이름 라벨 · 바구니 부제 완전 삭제 (순수 모양만 보고 분류 · 바구니에는 '상의' / '하의'만)
 *   · CSS 는 전부 .ls 범위 · 클래스는 ls- 접두사(호스트 클래스 충돌 0 — 옛 .qa 없음)
 *   · 조작: 왼쪽 바구니=상의(←/A) · 오른쪽 바구니=하의(→/D) · 탭/클릭
 *   · 점수: 100 + min(콤보-1, 10)×20 · 오답은 misses+1 · combo 0 · 250ms 잠금
 *   · 부스터: 12벌↑ +6% · 7~11벌 +3% · 6벌↓ +0%
 */
'use strict';
(function (root) {
  'use strict';
  var GAME_ID = 'laundry-sort', GAME_NAME = '쓱싹 빨래 분류!', GAME_EMOJI = '🧺';
  var STYLE_ATTR = 'data-qk-style', STYLE_VALUE = 'laundry-sort';
  var ASSET_BASE = 'assets/minigames/laundry-sort/';
  var DEFAULT_MS = 10000, MIN_MS = 1000, LOW_MS = 3000, GUARD_MS = 250;
  var BASE_POINTS = 100, COMBO_STEP = 20, COMBO_CAP = 10;
  var HEART_SLOTS = 5;

  /* ── 옷 8종 (상의 4 / 하의 4) + 스티커 에셋 ── */
  var GARMENTS = [
    { id: 'tee', cat: 'top', name: '줄무늬 반팔티', src: ASSET_BASE + 'top-stripe-tee.webp' },
    { id: 'hoodie', cat: 'top', name: '민트 후드티', src: ASSET_BASE + 'top-mint-hoodie.webp' },
    { id: 'cardigan', cat: 'top', name: '노랑 가디건', src: ASSET_BASE + 'top-yellow-cardigan.webp' },
    { id: 'sweater', cat: 'top', name: '빨강 니트 스웨터', src: ASSET_BASE + 'top-red-sweater.webp' },
    { id: 'jeans', cat: 'bottom', name: '청바지', src: ASSET_BASE + 'bot-jeans.webp' },
    { id: 'shorts', cat: 'bottom', name: '카키 반바지', src: ASSET_BASE + 'bot-khaki-shorts.webp' },
    { id: 'skirt', cat: 'bottom', name: '코랄 플리츠 치마', src: ASSET_BASE + 'bot-coral-skirt.webp' },
    { id: 'pants', cat: 'bottom', name: '네이비 트레이닝바지', src: ASSET_BASE + 'bot-navy-joggers.webp' }
  ];
  /* v3.6.0: 색상 변주 — 스티커 WebP 는 그대로 두고 CSS filter(hue-rotate·saturate·brightness)로
     옷마다 3가지 색감 = 8벌 × 3 = 24가지 모습 (흰 스티커 테두리는 무채색이라 hue-rotate 영향 0) */
  var LOOKS = {
    tee: ['', 'hue-rotate(210deg) saturate(1.55)', 'hue-rotate(-70deg) saturate(1.65)'],
    hoodie: ['', 'hue-rotate(135deg) saturate(1.3)', 'hue-rotate(-95deg) saturate(1.4)'],
    cardigan: ['', 'hue-rotate(145deg) saturate(1.2)', 'hue-rotate(-130deg) saturate(1.4)'],
    sweater: ['', 'hue-rotate(235deg) saturate(1.25)', 'hue-rotate(-42deg) saturate(1.3)'],
    jeans: ['', 'hue-rotate(78deg) saturate(1.3)', 'hue-rotate(275deg) saturate(1.3)'],
    shorts: ['', 'hue-rotate(175deg) saturate(1.4)', 'hue-rotate(-110deg) saturate(1.45)'],
    skirt: ['', 'hue-rotate(115deg) saturate(1.2)', 'hue-rotate(255deg) saturate(1.3)'],
    pants: ['', 'hue-rotate(150deg) saturate(1.6) brightness(1.18)', 'hue-rotate(300deg) saturate(1.5) brightness(1.12)']
  };
  var GARMENT_BY_ID = {};
  for (var gi = 0; gi < GARMENTS.length; gi++) GARMENT_BY_ID[GARMENTS[gi].id] = GARMENTS[gi];
  var BASKETS = {
    top: { label: '상의', src: ASSET_BASE + 'basket-top.webp' },
    bottom: { label: '하의', src: ASSET_BASE + 'basket-bot.webp' }
  };
  var SPARK_COLORS = ['#ffd36b', '#ff9f8a', '#8fe3c6', '#8fc9f2', '#ffb3c7', '#ffffff'];

  function randInt(n) { return Math.floor(Math.random() * n); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function nowMs() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }

  /* ── 스티커풍 아이콘 (둥근 선 · 따뜻한 갈색 외곽선) ── */
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var ICON_SHAPES = {
    star: [
      ['path', { d: 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z', fill: '#ffd45c', stroke: '#b07c2c', 'stroke-width': '1.6', 'stroke-linejoin': 'round' }]
    ],
    heart: [
      ['path', { d: 'M12 20.5s-7.2-4.4-9.5-8.3C.7 8.7 2.9 4.9 6.5 4.9c2.1 0 3.7 1.1 5.5 3.2 1.8-2.1 3.4-3.2 5.5-3.2 3.6 0 5.8 3.8 4 7.3C19.2 16.1 12 20.5 12 20.5z', fill: '#ff7d92', stroke: '#c4525f', 'stroke-width': '1.5', 'stroke-linejoin': 'round' }]
    ],
    clock: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: '#fff4d6', stroke: '#a87b45', 'stroke-width': '1.8' }],
      ['path', { d: 'M12 6.8V12l3.6 2.1', fill: 'none', stroke: '#a87b45', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }],
      ['circle', { cx: '12', cy: '12', r: '1.2', fill: '#a87b45' }]
    ]
  };
  function iconSvg(doc, kind, cls) {
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (cls) svg.setAttribute('class', cls);
    var shapes = ICON_SHAPES[kind] || [];
    for (var i = 0; i < shapes.length; i++) {
      var node = doc.createElementNS(SVG_NS, shapes[i][0]);
      var attrs = shapes[i][1];
      for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
      svg.appendChild(node);
    }
    return svg;
  }

  /* ── 스타일 (전부 .ls 범위 · ls- 접두사) ── */
  var CSS_TEXT = '\n' +
    '.ls,.ls *,.ls *::before,.ls *::after{box-sizing:border-box}\n' +
    '.ls{--ls-ink:#5a4636;--ls-soft:#a0866c;--ls-line:#e6cfa9;--ls-cream:#fff7e8;position:relative;width:100%;height:100%;min-height:360px;overflow:hidden;display:flex;padding:clamp(6px,1.4vh,12px);color:var(--ls-ink);line-height:1.2;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;\n' +
    '  background-color:#c9ece4;\n' +
    '  background-image:radial-gradient(circle at 18% 12%,rgba(255,255,255,.6) 0 5px,transparent 6px),radial-gradient(circle at 82% 26%,rgba(255,255,255,.5) 0 4px,transparent 5px),radial-gradient(circle at 64% 8%,rgba(255,255,255,.45) 0 3px,transparent 4px),linear-gradient(180deg,#bfe7e1 0%,#d5f2ea 58%,#b9e0d3 100%);\n' +
    '  background-size:88px 88px,120px 120px,150px 150px,100% 100%}\n' +
    '.ls-board{position:relative;z-index:1;margin:auto;display:flex;flex-direction:column;gap:clamp(4px,.9vh,8px);width:min(100%,820px);height:100%;min-height:0;padding:clamp(7px,1.3vh,14px) clamp(10px,1.5vh,16px);background:linear-gradient(180deg,#fffaf0,#fff4e1);border:3px solid #f1dfc0;border-radius:clamp(18px,2.6vh,28px);box-shadow:0 7px 0 rgba(122,168,155,.45),inset 0 0 0 3px rgba(255,255,255,.75)}\n' +
    '.ls-board::before{content:"";position:absolute;inset:clamp(4px,.75vh,8px);border:2px dashed #dcc39d;border-radius:clamp(13px,2vh,22px);pointer-events:none}\n' +
    '.ls-board>*{position:relative;z-index:1}\n' +
    '.ls-hud{flex:0 0 auto;display:flex;align-items:center;gap:clamp(4px,1vw,8px);flex-wrap:wrap}\n' +
    '.ls-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px 4px 7px;border-radius:999px;background:#fffdf7;border:2.5px solid var(--ls-line);box-shadow:0 2px 0 #ead8ba;font-weight:900;min-height:36px}\n' +
    '.ls-chip svg{width:23px;height:23px;display:block;flex:0 0 auto}\n' +
    '.ls-chip small{display:block;font-size:10px;font-weight:900;color:var(--ls-soft);line-height:1.05}\n' +
    '.ls-chip b{font-size:clamp(15px,2.2vh,20px);color:#6b4f38;line-height:1;font-variant-numeric:tabular-nums}\n' +
    '.ls-chip-score{flex:0 0 auto}\n' +
    '.ls-chip-time{flex:1 1 130px;min-width:104px}\n' +
    '.ls-timewrap{flex:1 1 auto;min-width:46px;display:flex;flex-direction:column;gap:2px}\n' +
    '.ls-timebar{position:relative;height:11px;background:#f5e8d0;border:2px solid #e0c79f;border-radius:999px;overflow:hidden}\n' +
    '.ls-timefill{position:absolute;inset:0;transform-origin:left;border-radius:999px;background:linear-gradient(90deg,#ffd76b,#ffb648)}\n' +
    '.ls-chip-time.is-low .ls-timefill{background:linear-gradient(90deg,#ff9a7a,#ff6f61)}\n' +
    '.ls-chip-time.is-low b{color:#d2483b}\n' +
    '.ls-chip-combo{flex:0 0 auto}\n' +
    '.ls-hearts{display:inline-flex;gap:1px}\n' +
    '.ls-hearts svg{width:15px;height:15px}\n' +
    '.ls-heart{opacity:.24;filter:grayscale(1)}\n' +
    '.ls-heart.is-on{opacity:1;filter:none}\n' +
    '.ls-combo.is-hot{color:#e0673f}\n' +
    '.ls-mute{flex:0 0 auto;width:36px;height:36px;border-radius:50%;border:2.5px solid var(--ls-line);background:#fffdf7;font-size:16px;cursor:pointer;padding:0;box-shadow:0 2px 0 #ead8ba}\n' +
    '.ls-mute:focus-visible,.ls-basket:focus-visible{outline:3px solid #f59e42;outline-offset:2px}\n' +
    '.ls-queue{flex:0 0 auto;display:flex;align-items:center;justify-content:flex-end;gap:8px}\n' +
    '.ls-queue-label{font-size:11px;font-weight:900;color:#7a6047;background:#fffdf7;border:2px dashed #dcc39d;border-radius:999px;padding:3px 10px}\n' +
    '.ls-queue-list{display:flex;gap:6px}\n' +
    '.ls-queue-item{width:clamp(38px,6.2vh,54px);aspect-ratio:1;padding:3px;background:#fffdf7;border:2px solid #ead8ba;border-radius:12px;box-shadow:0 2px 0 #eadbc0;display:flex;align-items:center;justify-content:center}\n' +
    '.ls-queue-item img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}\n' +
    '.ls-stage{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:4px}\n' +
    '.ls-hang{position:relative;flex:1 1 auto;min-height:0;width:100%;display:flex;align-items:center;justify-content:center;padding-top:10px}\n' +
    '.ls-hang::before{content:"";position:absolute;left:8%;right:8%;top:4px;height:3px;border-radius:2px;background:repeating-linear-gradient(90deg,#d9b98c 0 9px,transparent 9px 15px);opacity:.85}\n' +
    '.ls-cur{position:relative;display:flex;align-items:center;justify-content:center;width:clamp(120px,min(52vw,40vh),340px);aspect-ratio:1;margin-top:4px}\n' +
    '.ls-cur img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 5px 0 rgba(150,120,90,.2))}\n' +
    '.ls-cur.is-enter{animation:lsEnter .22s ease-out both}\n' +
    '@keyframes lsEnter{from{transform:translateY(-14px) scale(.86);opacity:.4}to{transform:none;opacity:1}}\n' +
    '.ls-cur.is-wrong{animation:lsShake .34s ease-in-out both}\n' +
    '@keyframes lsShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-3deg)}40%{transform:translateX(7px) rotate(3deg)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}\n' +
    '.ls-baskets{flex:0 0 auto;display:flex;justify-content:space-between;align-items:flex-end;gap:8px;width:100%;padding:0 2px 2px}\n' +
    '.ls-basket{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 10px 8px;min-width:clamp(108px,31%,190px);border:2.5px dashed var(--ls-line);border-radius:22px;background:rgba(255,253,247,.72);box-shadow:0 4px 0 #e7d7ba;font:inherit;color:var(--ls-ink);cursor:pointer;touch-action:manipulation}\n' +
    '.ls-basket-top{background:rgba(240,251,247,.8)}\n' +
    '.ls-basket-bottom{background:rgba(255,247,240,.82)}\n' +
    '.ls-basket:active{transform:translateY(2px);box-shadow:0 2px 0 #e7d7ba}\n' +
    '.ls-basket-art{width:clamp(60px,11vh,98px);display:block}\n' +
    '.ls-basket-art img{width:100%;height:auto;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 4px 0 rgba(130,150,140,.22))}\n' +
    '.ls-basket-tag{display:flex;align-items:center;gap:6px}\n' +
    '.ls-basket-tag b{display:block;font-size:clamp(15px,2.5vh,21px);font-weight:900;color:#5a4636;line-height:1.1;letter-spacing:.02em}\n' +
    '.ls-key{position:absolute;top:-11px;right:-6px;min-width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:#fffdf7;color:#7a6047;font-size:12px;font-weight:900;border:2px solid var(--ls-line);box-shadow:0 2px 0 #e7d7ba}\n' +
    '.ls-basket.is-caught{animation:lsCatch .42s ease-out}\n' +
    '@keyframes lsCatch{0%{transform:translateY(0) scale(1)}35%{transform:translateY(-8px) scale(1.05)}100%{transform:none}}\n' +
    '.ls-basket.is-wrong{animation:lsShake .34s ease-in-out;border-color:#ef9a8a;background:#ffe9e4}\n' +
    '.ls-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}\n' +
    '.ls-fly{position:absolute;pointer-events:none;animation:lsFly .46s ease-in forwards}\n' +
    '.ls-fly img{width:100%;height:100%;object-fit:contain;display:block}\n' +
    '.ls .ls-art{filter:var(--ls-f,drop-shadow(0 5px 0 rgba(150,120,90,.2)))}\n' +
    '@keyframes lsFly{0%{transform:translate(0,0) rotate(0) scale(1);opacity:1}100%{transform:translate(var(--tx,0px),var(--ty,0px)) rotate(var(--rot,0deg)) scale(.62);opacity:.12}}\n' +
    '.ls-spark{position:absolute;width:var(--sz,6px);height:var(--sz,6px);border-radius:50%;background:var(--pc,#ffd36b);animation:lsSpark .6s ease-out forwards}\n' +
    '@keyframes lsSpark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--dx,0px),var(--dy,0px)) scale(.4);opacity:0}}\n' +
    '.ls-pop{position:absolute;transform:translate(-50%,-50%);font-size:clamp(15px,2.4vh,21px);font-weight:900;color:#7a5a3a;text-shadow:0 2px 0 #ffffff,0 0 2px #ffffff;white-space:nowrap;text-align:center;animation:lsPop .8s ease-out forwards}\n' +
    '.ls-pop small{display:block;font-size:.72em;color:#e0673f}\n' +
    '@keyframes lsPop{0%{opacity:0;transform:translate(-50%,-30%)}15%{opacity:1}100%{opacity:0;transform:translate(-50%,-170%)}}\n' +
    '.ls-result{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(58,86,78,.5)}\n' +
    '.ls-result[hidden]{display:none}\n' +
    '.ls-card{width:min(100%,400px);display:flex;flex-direction:column;align-items:center;gap:6px;padding:18px 16px 14px;border-radius:26px;background:linear-gradient(180deg,#fffaf0,#fff3df);border:3px solid #f1dfc0;box-shadow:0 0 0 4px #fff,0 14px 0 rgba(60,90,80,.22);text-align:center}\n' +
    '.ls-card-title{font-size:14px;font-weight:900;color:#7a6047}\n' +
    '.ls-card-score{font-size:46px;font-weight:900;color:#6b4f38;line-height:1}\n' +
    '.ls-card-score small{font-size:17px;color:#9a7f66;margin-left:3px}\n' +
    '.ls-card-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%}\n' +
    '.ls-metric{display:flex;flex-direction:column;gap:1px;padding:6px;border-radius:14px;background:#fffdf7;border:2px solid #ead8ba}\n' +
    '.ls-metric small{font-size:10.5px;font-weight:800;color:var(--ls-soft)}\n' +
    '.ls-metric b{font-size:16px;font-weight:900;color:#5a4636}\n' +
    '.ls-card-bt{padding:4px 12px;border-radius:999px;background:#e6f7ef;font-size:13px;font-weight:900;color:#1f6a52;border:2px solid #a8e2ce}\n' +
    '.ls-card-bt[data-tier="2"]{background:linear-gradient(#fff2b8,#ffd76b);border-color:#ffc94a;color:#7a4a00}\n' +
    '.ls-card-rule{font-size:11px;font-weight:800;color:var(--ls-soft);line-height:1.45;word-break:keep-all}\n' +
    '.ls-card-foot{font-size:11px;font-weight:800;color:#a0866c}\n' +
    '@media (max-width:480px){.ls{padding:4px}.ls-board{padding:8px 6px 6px;border-width:2.5px}.ls-hud{gap:3px}.ls-chip{padding:3px 7px 3px 5px;gap:3px;min-height:30px}.ls-chip svg{width:17px;height:17px}.ls-chip small{font-size:9px}.ls-chip b{font-size:14px}.ls-hearts svg{width:10px;height:10px}.ls-chip-time{flex:1 1 70px;min-width:60px}.ls-mute{width:32px;height:32px;font-size:14px}.ls-basket{padding:5px 7px 6px;min-width:104px}.ls-basket-art{width:clamp(54px,9.5vh,84px)}.ls-cur{width:clamp(112px,min(54vw,30vh),210px)}}\n';

  function ensureStyle(doc) {
    if (doc.querySelector('style[' + STYLE_ATTR + '="' + STYLE_VALUE + '"]')) return;
    var st = doc.createElement('style');
    st.setAttribute(STYLE_ATTR, STYLE_VALUE);
    st.textContent = CSS_TEXT;
    (doc.head || doc.documentElement).appendChild(st);
  }
  function boosterOf(sorted) {
    return sorted >= 12 ? { tier: 2, label: '+6%', text: '최고 등급!' } : (sorted >= 7 ? { tier: 1, label: '+3%', text: '좋아요!' } : { tier: 0, label: '+0%', text: '다음엔 더!' });
  }
  function noopCtl() {
    return {
      stop: function () {}, destroy: function () {},
      getState: function () { return { id: GAME_ID, phase: 'noop', running: false, finished: false, stopped: false, destroyed: false, score: 0, sorted: 0, combo: 0, maxCombo: 0, hits: 0, misses: 0, durationMs: 0, timeLeftMs: 0, current: null, queue: [] }; }
    };
  }

  function start(container, options) {
    if (!container || typeof container.appendChild !== 'function' || typeof document === 'undefined') {
      if (root.console && root.console.warn) root.console.warn('[laundry-sort] container 가 없어 실행하지 않아요');
      return noopCtl();
    }
    var opts = options || {};
    var rawDur = Number(opts.durationMs);
    var dur = (isFinite(rawDur) && rawDur >= MIN_MS) ? rawDur : DEFAULT_MS;
    var finishCb = (typeof opts.onFinish === 'function') ? opts.onFinish : null;
    var doc = container.ownerDocument || document;

    var score = 0, sorted = 0, combo = 0, maxCombo = 0, hits = 0, misses = 0;
    var phase = 'playing', running = true, finished = false, stopped = false, destroyed = false, muted = false;
    var startedAt = nowMs(), rafId = 0, pending = [], actx = null, lockUntil = 0;
    var seq = [], seqLook = [], seqAt = 0;

    ensureStyle(doc);

    function mk(tag, cls, text) {
      var el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (text != null) el.textContent = text;
      return el;
    }
    function add(parent) {
      for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
      return parent;
    }
    function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
    function garmentImg(g, cls, look) {
      var im = doc.createElement('img');
      im.src = g.src;
      im.alt = '';
      im.draggable = false;
      if (cls) im.className = cls;
      im.setAttribute('data-kind', g.id);
      im.setAttribute('data-look', look || 'base');
      if (look) im.style.setProperty('--ls-f', look + ' drop-shadow(0 5px 0 rgba(150,120,90,.2))');
      return im;
    }
    function warmAssets() {
      for (var i = 0; i < GARMENTS.length; i++) { try { var p = new Image(); p.src = GARMENTS[i].src; } catch (e) {} }
      try { var bt = new Image(); bt.src = BASKETS.top.src; var bb = new Image(); bb.src = BASKETS.bottom.src; } catch (e2) {}
    }

    function nextKind() {
      var k, guard = 0;
      do { k = GARMENTS[randInt(GARMENTS.length)].id; guard++; } while (seq.length && seq[seq.length - 1] === k && guard < 24);
      var looks = LOOKS[k] || [''];
      var prevLook = seqLook.length ? seqLook[seqLook.length - 1] : null;
      var lk = looks[randInt(looks.length)], lg = 0;
      while (prevLook != null && lk === prevLook && lg++ < 12) lk = looks[randInt(looks.length)];
      seq.push(k); seqLook.push(lk);
      return k;
    }
    function ensureSeq(n) { while (seq.length < n) nextKind(); }
    ensureSeq(4);

    /* ── DOM 뼈대 ── */
    var rootEl = mk('div', 'ls');
    rootEl.setAttribute('data-qk-game', GAME_ID);
    rootEl.setAttribute('role', 'group');
    rootEl.setAttribute('aria-label', GAME_NAME + ' 미니게임');
    var board = mk('div', 'ls-board');

    var scoreV = mk('b', 'ls-score', '0');
    var chipScore = add(mk('div', 'ls-chip ls-chip-score'), iconSvg(doc, 'star', 'ls-ico-star'), add(mk('span', null), mk('small', null, '점수'), scoreV));

    var timeV = mk('b', 'ls-time', (dur / 1000).toFixed(1));
    var fill = mk('i', 'ls-timefill');
    var timeWrap = add(mk('div', 'ls-timewrap'), mk('small', null, '남은 시간'), add(mk('div', 'ls-timebar'), fill));
    var chipTime = add(mk('div', 'ls-chip ls-chip-time'), iconSvg(doc, 'clock', 'ls-ico-clock'), timeWrap, timeV);

    var comboV = mk('b', 'ls-combo', '0');
    var hearts = [];
    var heartsEl = mk('span', 'ls-hearts');
    for (var hi = 0; hi < HEART_SLOTS; hi++) { var hs = iconSvg(doc, 'heart', 'ls-heart'); hearts.push(hs); heartsEl.appendChild(hs); }
    var chipCombo = add(mk('div', 'ls-chip ls-chip-combo'), add(mk('span', null), mk('small', null, '콤보'), heartsEl), comboV);

    var muteBtn = mk('button', 'ls-mute', '🔊');
    muteBtn.type = 'button'; muteBtn.setAttribute('aria-label', '소리 끄기'); muteBtn.setAttribute('aria-pressed', 'false');
    var hud = add(mk('div', 'ls-hud'), chipScore, chipTime, chipCombo, muteBtn);

    var nextEls = [];
    var queueList = mk('div', 'ls-queue-list');
    queueList.setAttribute('role', 'list');
    queueList.setAttribute('aria-label', '다음 빨래 미리보기');
    for (var qi = 0; qi < 2; qi++) {
      var ne = mk('div', 'ls-queue-item');
      ne.setAttribute('role', 'listitem');
      nextEls.push(ne); queueList.appendChild(ne);
    }
    var queueEl = add(mk('div', 'ls-queue'), mk('span', 'ls-queue-label', '다음 빨래'), queueList);

    var curEl = mk('div', 'ls-cur');
    curEl.setAttribute('role', 'img');
    curEl.setAttribute('aria-label', '빨래');
    var hangEl = add(mk('div', 'ls-hang'), curEl);

    function makeBasket(side, keyHint) {
      var info = BASKETS[side];
      var btn = mk('button', 'ls-basket ' + (side === 'top' ? 'ls-basket-top' : 'ls-basket-bottom'));
      btn.type = 'button';
      btn.setAttribute('data-side', side);
      btn.setAttribute('data-label', info.label);
      btn.setAttribute('aria-label', info.label + ' 바구니 (' + keyHint + ')');
      var art = mk('span', 'ls-basket-art'); art.setAttribute('aria-hidden', 'true');
      var bim = doc.createElement('img');
      bim.src = info.src; bim.alt = ''; bim.draggable = false;
      art.appendChild(bim);
      var key = mk('span', 'ls-key', keyHint); key.setAttribute('aria-hidden', 'true');
      var tag = mk('span', 'ls-basket-tag');
      var tt = mk('span');
      add(tt, mk('b', null, info.label));
      add(tag, tt);
      add(btn, art, key, tag);
      return btn;
    }
    var leftBtn = makeBasket('top', '←');
    var rightBtn = makeBasket('bottom', '→');
    var basketsEl = add(mk('div', 'ls-baskets'), leftBtn, rightBtn);
    var stage = add(mk('div', 'ls-stage'), hangEl, basketsEl);

    add(board, hud, queueEl, stage);
    var fx = mk('div', 'ls-fx'); fx.setAttribute('aria-hidden', 'true');
    add(rootEl, board, fx);
    container.appendChild(rootEl);

    function renderCurrent(animate) {
      var g = GARMENT_BY_ID[seq[seqAt]];
      var look = seqLook[seqAt] || '';
      clear(curEl);
      curEl.appendChild(garmentImg(g, 'ls-art', look));
      curEl.setAttribute('data-kind', g.id);
      curEl.setAttribute('data-look-resolved', look || 'base');
      curEl.setAttribute('data-cat', g.cat);
      curEl.setAttribute('aria-label', '빨래');
      curEl.classList.remove('is-enter', 'is-wrong');
      if (animate) { void curEl.offsetWidth; curEl.classList.add('is-enter'); }
    }
    function renderQueue() {
      for (var i = 0; i < 2; i++) {
        var g = GARMENT_BY_ID[seq[seqAt + 1 + i]];
        var el = nextEls[i];
        clear(el);
        el.appendChild(garmentImg(g, 'ls-art', seqLook[seqAt + 1 + i] || ''));
        el.setAttribute('data-kind', g.id);
        el.setAttribute('data-cat', g.cat);
        el.setAttribute('aria-label', '다음 빨래 ' + (i + 1));
      }
    }
    function updateHud() {
      scoreV.textContent = String(score);
      comboV.textContent = String(combo);
      comboV.classList.toggle('is-hot', combo >= 2);
      for (var i = 0; i < hearts.length; i++) hearts[i].classList.toggle('is-on', i < Math.min(combo, HEART_SLOTS));
    }
    function remaining() { var r = dur - (nowMs() - startedAt); return r > 0 ? r : 0; }
    function setTimer(rem) {
      timeV.textContent = (Math.max(0, rem) / 1000).toFixed(1);
      fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, rem / dur)).toFixed(4) + ')';
      chipTime.classList.toggle('is-low', running && !finished && rem <= LOW_MS);
    }

    /* ── 소리 (Web Audio · 실패해도 조용히) ── */
    function initAudio() {
      if (muted) return;
      try {
        if (!actx) { var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; actx = new AC(); }
        if (actx.state === 'suspended' && actx.resume) { var p = actx.resume(); if (p && p.catch) p.catch(function () {}); }
      } catch (e) { actx = null; }
    }
    function tone(o) {
      if (muted || !actx) return;
      try {
        var c = actx, t0 = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
        osc.type = o.type || 'sine';
        osc.frequency.setValueAtTime(o.from, t0);
        if (o.to && o.to !== o.from) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
        osc.connect(g); g.connect(c.destination);
        osc.start(t0); osc.stop(t0 + o.dur + 0.03);
      } catch (e) {}
    }
    function sfxSort(n) {
      var b = 520 + Math.min(n - 1, 8) * 22;
      tone({ from: b, to: b * 1.5, dur: 0.09, type: 'triangle', vol: 0.08 });
      tone({ from: b * 1.5, to: b * 2, dur: 0.08, type: 'sine', vol: 0.09, delay: 0.05 });
      if (n >= 3) tone({ from: b * 2.25, dur: 0.12, type: 'sine', vol: 0.05, delay: 0.1 });
    }
    function sfxMiss() {
      tone({ from: 190, to: 120, dur: 0.16, type: 'square', vol: 0.07 });
      tone({ from: 140, to: 105, dur: 0.18, type: 'triangle', vol: 0.11, delay: 0.03 });
    }
    function sfxFinish() {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) tone({ from: notes[i], dur: 0.16, type: 'triangle', vol: 0.07, delay: i * 0.11 });
      tone({ from: 261.6, dur: 0.5, type: 'triangle', vol: 0.08, delay: 0.05 });
    }
    function later(fn, ms) {
      var id = setTimeout(function () {
        pending = pending.filter(function (x) { return x !== id; });
        if (!destroyed && !stopped) fn();
      }, ms);
      pending.push(id);
      return id;
    }
    function removeLater(node, ms) { later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms); }

    /* ── 스티커 이펙트: 옷 날아가기 · 반짝이 · 점수 팝 ── */
    function spawnFlight(g, side, look) {
      var fr = fx.getBoundingClientRect(), sr = curEl.getBoundingClientRect();
      var btn = side === 'top' ? leftBtn : rightBtn, br = btn.getBoundingClientRect();
      var sx = sr.left - fr.left + sr.width / 2, sy = sr.top - fr.top + sr.height / 2;
      var ex = br.left - fr.left + br.width / 2, ey = br.top - fr.top + br.height * 0.5;
      var sz = Math.max(36, Math.min(sr.width, sr.height) * 0.86);
      var fly = mk('div', 'ls-fly');
      fly.style.left = (sx - sz / 2).toFixed(1) + 'px';
      fly.style.top = (sy - sz / 2).toFixed(1) + 'px';
      fly.style.width = sz.toFixed(1) + 'px'; fly.style.height = sz.toFixed(1) + 'px';
      fly.style.setProperty('--tx', (ex - sx).toFixed(1) + 'px');
      fly.style.setProperty('--ty', (ey - sy).toFixed(1) + 'px');
      fly.style.setProperty('--rot', (side === 'top' ? '-18deg' : '18deg'));
      fly.appendChild(garmentImg(g, 'ls-art', look || ''));
      fx.appendChild(fly);
      removeLater(fly, 470);
    }
    function burstAt(btn, n) {
      var fr = fx.getBoundingClientRect(), br = btn.getBoundingClientRect();
      var cx = br.left - fr.left + br.width / 2, cy = br.top - fr.top + br.height * 0.42;
      var count = 8 + Math.min(n, 6) * 2;
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2, d = 24 + Math.random() * 42, p = mk('span', 'ls-spark');
        p.style.left = cx.toFixed(1) + 'px'; p.style.top = cy.toFixed(1) + 'px';
        p.style.setProperty('--dx', Math.round(Math.cos(ang) * d) + 'px');
        p.style.setProperty('--dy', Math.round(Math.sin(ang) * d - 14) + 'px');
        p.style.setProperty('--sz', (5 + Math.random() * 5).toFixed(0) + 'px');
        p.style.setProperty('--pc', SPARK_COLORS[randInt(SPARK_COLORS.length)]);
        fx.appendChild(p);
        removeLater(p, 620);
      }
    }
    function spawnFloat(btn, gain, n) {
      var fr = fx.getBoundingClientRect(), br = btn.getBoundingClientRect();
      var w = mk('span', 'ls-pop');
      w.style.left = (br.left - fr.left + br.width / 2).toFixed(1) + 'px';
      w.style.top = (br.top - fr.top + br.height * 0.28).toFixed(1) + 'px';
      w.appendChild(doc.createTextNode('+' + gain));
      if (n >= 2) { var c = mk('small', null, n + ' 콤보!'); w.appendChild(c); }
      fx.appendChild(w);
      removeLater(w, 820);
    }

    /* ── 판정 ── */
    function onSort(side) {
      if (!running || phase !== 'playing' || destroyed || stopped) return;
      if (nowMs() < lockUntil) return;
      initAudio();
      var g = GARMENT_BY_ID[seq[seqAt]];
      if (g.cat === side) sortCorrect(side, g); else sortWrong(side);
    }
    function sortCorrect(side, g) {
      sorted += 1; hits += 1; combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      var gain = BASE_POINTS + Math.min(combo - 1, COMBO_CAP) * COMBO_STEP;
      score += gain;
      updateHud();
      var btn = side === 'top' ? leftBtn : rightBtn;
      spawnFlight(g, side, seqLook[seqAt] || '');
      btn.classList.remove('is-caught'); void btn.offsetWidth; btn.classList.add('is-caught');
      later(function () { btn.classList.remove('is-caught'); }, 430);
      later(function () { burstAt(btn, combo); }, 320);
      spawnFloat(btn, gain, combo);
      sfxSort(combo);
      seqAt += 1; ensureSeq(seqAt + 3);
      renderCurrent(true);
      renderQueue();
    }
    function sortWrong(side) {
      misses += 1; combo = 0;
      lockUntil = nowMs() + GUARD_MS;
      updateHud();
      var btn = side === 'top' ? leftBtn : rightBtn;
      btn.classList.remove('is-wrong'); void btn.offsetWidth; btn.classList.add('is-wrong');
      curEl.classList.remove('is-wrong'); void curEl.offsetWidth; curEl.classList.add('is-wrong');
      later(function () { btn.classList.remove('is-wrong'); }, 360);
      later(function () { curEl.classList.remove('is-wrong'); }, 360);
      sfxMiss();
    }

    var onLeft = function (e) { if (e) e.preventDefault(); onSort('top'); };
    var onRight = function (e) { if (e) e.preventDefault(); onSort('bottom'); };
    leftBtn.addEventListener('click', onLeft);
    rightBtn.addEventListener('click', onRight);

    function onKey(e) {
      if (destroyed || !running || phase !== 'playing') return;
      var k = e.key, t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (e.preventDefault) e.preventDefault(); initAudio(); onSort('top'); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (e.preventDefault) e.preventDefault(); initAudio(); onSort('bottom'); }
    }
    doc.addEventListener('keydown', onKey);

    function toggleMute(ev) {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      muted = !muted;
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
      muteBtn.setAttribute('aria-pressed', String(muted));
      if (!muted) { initAudio(); tone({ from: 660, to: 880, dur: 0.09, type: 'triangle', vol: 0.07 }); }
    }
    muteBtn.addEventListener('click', toggleMute);

    /* ── 결과 · 종료 계약 ── */
    function statsOf() {
      return { sorted: sorted, combo: combo, maxCombo: maxCombo, hits: hits, misses: misses, durationMs: dur, score: score };
    }
    function metric(label, value) {
      var c = mk('div', 'ls-metric');
      add(c, mk('small', null, label), mk('b', null, value));
      return c;
    }
    function showResult() {
      var b = boosterOf(sorted);
      var overlay = mk('div', 'ls-result'); overlay.id = 'ls-result';
      var box = mk('div', 'ls-card'); box.setAttribute('role', 'status');
      add(box, mk('div', 'ls-card-title', GAME_EMOJI + ' ' + GAME_NAME + ' 끝!'));
      var sc = mk('div', 'ls-card-score', String(score)); sc.appendChild(mk('small', null, '점'));
      box.appendChild(sc);
      var grid = mk('div', 'ls-card-grid');
      add(grid, metric('분류한 빨래', sorted + '벌'), metric('최대 콤보', maxCombo + '콤보'), metric('명중', hits + '번'), metric('실수', misses + '번'));
      box.appendChild(grid);
      var bt = mk('div', 'ls-card-bt', '추천 부스터 ' + b.label + ' · ' + b.text);
      bt.setAttribute('data-tier', String(b.tier));
      box.appendChild(bt);
      box.appendChild(mk('div', 'ls-card-rule', '12벌↑ +6% · 7~11벌 +3% · 6벌↓ +0%'));
      box.appendChild(mk('div', 'ls-card-foot', '제한시간 ' + Math.round(dur / 1000) + '초 · 총 ' + sorted + '벌 분류'));
      overlay.appendChild(box);
      rootEl.appendChild(overlay);
    }
    function teardown() {
      running = false;
      if (rafId) { try { root.cancelAnimationFrame(rafId); } catch (e) {} rafId = 0; }
      for (var i = 0; i < pending.length; i++) clearTimeout(pending[i]);
      pending = [];
      muteBtn.removeEventListener('click', toggleMute);
      leftBtn.removeEventListener('click', onLeft);
      rightBtn.removeEventListener('click', onRight);
      doc.removeEventListener('keydown', onKey);
    }
    function finish() {
      if (finished || stopped || destroyed) return;
      finished = true; phase = 'finished';
      teardown();
      setTimer(0);
      chipTime.classList.remove('is-low');
      showResult();
      sfxFinish();
      var st = statsOf();
      if (finishCb) {
        try { finishCb(st.score, st); } catch (err) { if (root.console && root.console.error) root.console.error('[laundry-sort] onFinish error:', err); }
      }
    }
    function tick() {
      if (!running) return;
      var rem = remaining();
      if (rem <= 0) { setTimer(0); finish(); return; }
      setTimer(rem);
      rafId = root.requestAnimationFrame(tick);
    }
    function stop() {
      if (stopped || destroyed) return;
      stopped = true; phase = 'stopped';
      teardown();
      chipTime.classList.remove('is-low');
    }
    function destroy() {
      if (destroyed) return;
      if (!stopped) { stopped = true; teardown(); }
      destroyed = true; phase = 'destroyed';
      if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      if (actx) { try { if (actx.close) actx.close(); } catch (e) {} actx = null; }
    }
    function getState() {
      var cur = GARMENT_BY_ID[seq[seqAt]] || null, q = [], t = nowMs();
      for (var i = 1; i <= 2; i++) { var g = GARMENT_BY_ID[seq[seqAt + i]]; if (g) q.push({ kind: g.id, cat: g.cat, name: g.name, look: seqLook[seqAt + i] || '' }); }
      var active = running && !finished && !stopped && !destroyed;
      return {
        id: GAME_ID, phase: phase, running: running, finished: finished, stopped: stopped, destroyed: destroyed,
        score: score, sorted: sorted, combo: combo, maxCombo: maxCombo, hits: hits, misses: misses, durationMs: dur,
        timeLeftMs: active ? Math.max(0, Math.round(remaining())) : 0, muted: muted,
        locked: active && t < lockUntil, lockLeftMs: (active && t < lockUntil) ? Math.round(lockUntil - t) : 0,
        current: cur ? { kind: cur.id, cat: cur.cat, name: cur.name, look: seqLook[seqAt] || '' } : null, queue: q
      };
    }

    warmAssets();
    renderCurrent(false);
    renderQueue();
    updateHud();
    startedAt = nowMs();
    setTimer(dur);
    rafId = root.requestAnimationFrame(tick);
    later(finish, dur);
    return { stop: stop, destroy: destroy, getState: getState };
  }

  var LaundrySortGame = {
    id: GAME_ID, name: GAME_NAME, emoji: GAME_EMOJI, start: start,
    garments: GARMENTS.map(function (g) { return { id: g.id, cat: g.cat, name: g.name, src: g.src }; }),
    assets: { bases: { top: BASKETS.top.src, bottom: BASKETS.bottom.src } },
    sprite: function (id) { var g = GARMENT_BY_ID[id]; return g ? { id: g.id, cat: g.cat, name: g.name, src: g.src } : null; },
    boosterOf: boosterOf
  };
  if (root) root.LaundrySortGame = LaundrySortGame;
  if (typeof module !== 'undefined' && module.exports) module.exports = LaundrySortGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
