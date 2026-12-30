/*!
 * 쓱싹 빨래 분류! (laundry-sort) · Quizkiz 10초 미니게임 · 단일 JS(인라인 CSS·SVG 픽셀 아트, 외부 요청 0)
 * window.LaundrySortGame = { id:'laundry-sort', name:'쓱싹 빨래 분류!', emoji:'🧺', start, garments } · module.exports
 * start(container, { durationMs, onFinish(score, stats) }) → { stop(), destroy(), getState() }
 *   · 비DOM(container 없음) → console.warn + no-op 컨트롤러
 *   · durationMs 비유효(<1000 · NaN) → 10000
 *   · onFinish(score, stats)는 자연 종료 때 정확히 1회 (stop()/destroy() 는 0회)
 *   · stats = { sorted, combo, maxCombo, hits, misses, durationMs, score }
 *
 * v3.3.2 — 레트로 16비트 픽셀 아트 리디자인 (시안 1번 감성)
 *   · 배경: 하늘색 격자무늬 체크 · 크림색 패널 · 픽셀 테두리 · 하트/별/시계 픽셀 아이콘 · 고리버들 바구니
 *   · 상의 4종: 줄무늬 반팔티(tee) · 민트 후드티(hoodie) · 노랑 가디건(cardigan) · 빨강 니트 스웨터(sweater)
 *   · 하의 4종: 청바지(jeans) · 카키 반바지(shorts) · 코랄 플리츠 치마(skirt) · 네이비 트레이닝바지(pants)
 *   · 모든 그림은 16×16 픽셀 그리드(SVG rect · shape-rendering crispEdges) — 외부 이미지·네트워크 0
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
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DEFAULT_MS = 10000, MIN_MS = 1000, LOW_MS = 3000, GUARD_MS = 250;
  var BASE_POINTS = 100, COMBO_STEP = 20, COMBO_CAP = 10;
  var HEART_SLOTS = 5;

  /* ── 옷 8종 (상의 4 / 하의 4) ── */
  var GARMENTS = [
    { id: 'tee', cat: 'top', name: '줄무늬 반팔티' },
    { id: 'hoodie', cat: 'top', name: '민트 후드티' },
    { id: 'cardigan', cat: 'top', name: '노랑 가디건' },
    { id: 'sweater', cat: 'top', name: '빨강 니트 스웨터' },
    { id: 'jeans', cat: 'bottom', name: '청바지' },
    { id: 'shorts', cat: 'bottom', name: '카키 반바지' },
    { id: 'skirt', cat: 'bottom', name: '코랄 플리츠 치마' },
    { id: 'pants', cat: 'bottom', name: '네이비 트레이닝바지' }
  ];
  var GARMENT_BY_ID = {};
  for (var gi = 0; gi < GARMENTS.length; gi++) GARMENT_BY_ID[GARMENTS[gi].id] = GARMENTS[gi];

  /* ── 16비트 픽셀 아트 데이터 (16×16 · 문자 1개 = 픽셀 1개) ── */
  var SPRITES = {
    "tee": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#8f3b3b",
        "w": "#fff6ea",
        "s": "#e85a4f",
        "d": "#c9483f"
      },
      "rows": [
        "....osssssso....",
        "...owwwwwwwwo...",
        "..oswwwwwwwwso..",
        ".oowssssssswoo..",
        "owwwwwwwwwwwwwwo",
        "osssssssssssssso",
        ".owwwwwwwwwwwwo.",
        "..oowwwwwwwwoo..",
        "...ossssssso....",
        "...owwwwwwwwo...",
        "...osssssssso...",
        "...owwwwwwwwo...",
        "...osssssssso...",
        "...owwwwwwwwo...",
        "...osssssssso...",
        "...oooooooooo..."
      ]
    },
    "hoodie": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#2f7c66",
        "m": "#9fe3c6",
        "h": "#7fd0b0",
        "d": "#4fa98b",
        "w": "#f4fffb"
      },
      "rows": [
        "....oooooooo....",
        "...ohhmmmmhho...",
        "..ohhmmddmmhho..",
        "..ohmmddddmmho..",
        ".oohmmmmmmmmhoo.",
        "ommmmmmmmmmmmmmo",
        "ommmmmmmmmmmmmmo",
        ".ommmmmmmmmmmmo.",
        "..ommmmmmmmmmo..",
        "..omwmmmmmmwmo..",
        "..omwmmmmmmwmo..",
        "..ommmddddmmmo..",
        "..ommohhhhommo..",
        "..ommohhhhommo..",
        "..ommmddddmmmo..",
        "..oooooooooooo.."
      ]
    },
    "cardigan": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#9a6a1e",
        "m": "#ffd778",
        "h": "#f2bb4a",
        "d": "#c98f2e",
        "w": "#fff7e0",
        "b": "#ffffff"
      },
      "rows": [
        "....oooooooo....",
        "...owwmmmmwwo...",
        "..owwmmddmmwwo..",
        ".owmmmmddmmmmwo.",
        "owwmmmmddmmmmwwo",
        "ommmwmmdwmmwmmmo",
        "ommmwmmdwmmwmmmo",
        ".ommmmmdwmmmmmo.",
        "..ommmmwdmmmmo..",
        "..ommmmwdmmmmo..",
        "..ommmmwdmmmmo..",
        "..ommmwddwmmmo..",
        "..ommmwddwmmmo..",
        "..ommmwddwmmmo..",
        "..ommmwddwmmmo..",
        "..oooooooooooo.."
      ]
    },
    "sweater": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#7a2020",
        "m": "#d9534f",
        "h": "#b53a36",
        "d": "#8f2724",
        "w": "#ffe2d6"
      },
      "rows": [
        "....oooooooo....",
        "...ohmmmmmmho...",
        "..ohmmmmmmmmho..",
        ".ohhmmmmmmmmhho.",
        "omhhmmmmmmmmhhmo",
        "ommmmmwwwwmmmmmo",
        "omhhhhhhhhhhhhmo",
        ".ommmmmwwwwmmmo.",
        "..ommmmmmmmmmo..",
        "..ohhhhhhhhhho..",
        "..ommmmmmmmmmo..",
        "..ohhhhhhhhhho..",
        "..ommmmmmmmmmo..",
        "..ohhhhhhhhhho..",
        "..ohhhhhhhhhho..",
        "..oooooooooooo.."
      ]
    },
    "jeans": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#27406b",
        "m": "#5b84c4",
        "h": "#7ea3dd",
        "d": "#3f62a0",
        "w": "#dbe7fb"
      },
      "rows": [
        "...oooooooooo...",
        "..ohhhhhhhhhho..",
        "..ommmmmmmmmmo..",
        "..omwmmmmmmwmo..",
        "..omwmmmmmmwmo..",
        "..ommmwwwwmmmo..",
        "..ommmmmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmmdmmmmmo..",
        "..ommmmdmmmmmo..",
        "..ommmmdmmmmmo..",
        "..ommmmdmmmmmo..",
        "..ohhhhdhhhhho..",
        "..oooooooooooo.."
      ]
    },
    "shorts": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#6f5c35",
        "m": "#cbb684",
        "h": "#e0cfa3",
        "d": "#a08a5c",
        "w": "#f3e9cf"
      },
      "rows": [
        "..oooooooooooo..",
        "..ommmmmmmmmmo..",
        "..owwwwwwwwwwo..",
        "..ommmmmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmdmmmmmmo..",
        "..ommmmmmmmmmo..",
        "..ommmmmdmmmmo..",
        "..ommmmmdmmmmo..",
        "..ommmmddmmmmo..",
        "..ohmmmooommmo..",
        "..ohmmm..ommmo..",
        "..ohhhm..ohhmo..",
        "..oooo..oooooo.."
      ]
    },
    "skirt": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#8f3a33",
        "m": "#f28b7d",
        "h": "#ffb1a4",
        "d": "#cf685b",
        "w": "#ffe1db"
      },
      "rows": [
        "...oooooooooo...",
        "..ohhhhhhhhhho..",
        "..ommmmmmmmmmo..",
        "..ommmmmmmmmmo..",
        "..omdmmdmmdmmo..",
        "..omdmmdmmdmmo..",
        ".ommdmmdmmdmmmo.",
        ".ommdmmdmmdmmmo.",
        ".ommdmmdmmdmmmo.",
        ".ommdmmdmmdmmmo.",
        ".ommdmmdmmdmmmo.",
        ".ommdmmdmmdmmmo.",
        ".ommdmmdmmdmmmo.",
        ".ohhdhhhdhhhdho.",
        ".oooooooooooooo.",
        "................"
      ]
    },
    "pants": {
      "w": 16,
      "h": 16,
      "pal": {
        "o": "#1b2742",
        "m": "#33456b",
        "h": "#4a6293",
        "d": "#243354",
        "w": "#e8eefb"
      },
      "rows": [
        "...oooooooooo...",
        "..owwwwwwwwwwo..",
        "..ommmmmmmmmmo..",
        "..owwmmmmmmwwo..",
        "..owmmmmmmmmwo..",
        "..owwwwmmwwwwo..",
        "mmomwmmddmwmwomm",
        "..omwmmmmmmwmo..",
        "..omwmmmmmmwmo..",
        "..omwmmmmmmwmo..",
        "..omwmmmmmmwmo..",
        "..omwmmmmmmwmo..",
        "..ohwmmmmmmwho..",
        "..ohwmmmmmmwho..",
        "..ohhhhhhhhhho..",
        "..oooooooooooo.."
      ]
    }
  };
  var BASKET = {"w": 16, "h": 12, "pal": {"o": "#6b4a2a", "m": "#c98f4f", "l": "#e6b779", "d": "#9c6a33", "r": "#ff8f80", "g": "#8fdcc0", "y": "#ffd76b", "w": "#fff4e0"}, "rows": ["..oo........oo..", ".o..o......o..o.", ".o..o......o..o.", ".o..oooooooo..o.", "..ooooooggrroo..", "..omlmlmlmlmlo..", "..omlmlmlmlmlo..", "..omlmlmlmlmlo..", "...omlmlmlmlo...", "...omlmlmlmlo...", "...omlmlmlmlo...", "...oooooooooo..."]};
  var ICONS = {"heart": {"w": 8, "h": 7, "pal": {"o": "#8f3b3b", "R": "#ff5f7a"}, "rows": [".oo..oo.", "oRRooRRo", "oRRRRRRo", "oRRRRRRo", ".oRRRRo.", "..oRRo..", "...oo..."]}, "star": {"w": 8, "h": 8, "pal": {"o": "#b06a10", "Y": "#ffd23f"}, "rows": ["...oo...", "..oYYo..", "ooYYYYoo", "oYYYYYYo", ".oYYYYo.", ".oYYYYo.", "oYYooYYo", "oooooooo"]}, "clock": {"w": 8, "h": 8, "pal": {"o": "#3f6c8f", "W": "#ffffff"}, "rows": ["..oooo..", ".oWWWWo.", "oWWoWWWo", "oWWoWWWo", "oWWoooWo", "oWWWWWWo", ".oWWWWo.", "..oooo.."]}};
  var SPARK_COLORS = ['#ffd36b', '#ff9f8a', '#8fe3c6', '#8fc9f2', '#ffffff', '#ffb3c7'];

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function randInt(n) { return Math.floor(Math.random() * n); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function nowMs() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }

  /* ── 픽셀 SVG: 행마다 같은 색이 이어진 구간을 rect 하나로 (DOM 아껴요) ── */
  function pixelSvg(doc, def, cls) {
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + def.w + ' ' + def.h);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (cls) svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var rows = def.rows, pal = def.pal;
    for (var y = 0; y < rows.length; y++) {
      var row = rows[y], x = 0;
      while (x < row.length) {
        var ch = row.charAt(x);
        if (ch === '.') { x++; continue; }
        var x2 = x + 1;
        while (x2 < row.length && row.charAt(x2) === ch) x2++;
        var color = pal[ch];
        if (color) {
          var r = doc.createElementNS(SVG_NS, 'rect');
          r.setAttribute('x', String(x)); r.setAttribute('y', String(y));
          r.setAttribute('width', String(x2 - x)); r.setAttribute('height', '1');
          r.setAttribute('fill', color);
          svg.appendChild(r);
        }
        x = x2;
      }
    }
    return svg;
  }
  function garmentSvg(doc, id, cls) {
    var def = SPRITES[id];
    if (!def) return doc.createElementNS(SVG_NS, 'svg');
    var svg = pixelSvg(doc, def, cls);
    svg.setAttribute('data-sprite', id);
    return svg;
  }

  /* ── 스타일 (전부 .ls 범위 · ls- 접두사) ── */
  var CSS_TEXT = '\n' +
    '.ls,.ls *,.ls *::before,.ls *::after{box-sizing:border-box}\n' +
    '.ls{--ls-ink:#2c4257;--ls-soft:#5b7b92;position:relative;width:100%;height:100%;min-height:360px;overflow:hidden;display:flex;padding:clamp(6px,1.4vh,12px);color:var(--ls-ink);line-height:1.2;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif;\n' +
    '  background-color:#d7eefc;\n' +
    '  background-image:linear-gradient(90deg,rgba(255,255,255,.5) 2px,transparent 2px),linear-gradient(0deg,rgba(255,255,255,.5) 2px,transparent 2px),linear-gradient(90deg,#e6f5ff 50%,#d3ecfc 50%),linear-gradient(0deg,#e6f5ff 50%,#d3ecfc 50%);\n' +
    '  background-size:34px 34px,34px 34px,68px 68px,68px 68px}\n' +
    '.ls-board{position:relative;z-index:1;margin:auto;display:flex;flex-direction:column;gap:clamp(4px,.9vh,8px);width:min(100%,820px);height:100%;min-height:0;padding:clamp(5px,1vh,10px);background:#fffaf0;border:4px solid #8ec3e3;border-radius:10px;box-shadow:0 0 0 3px #ffffff,0 6px 0 rgba(78,138,178,.28)}\n' +
    '.ls-hud{flex:0 0 auto;display:flex;align-items:center;gap:clamp(4px,1vw,8px);flex-wrap:wrap}\n' +
    '.ls-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 9px 4px 6px;border-radius:6px;background:#eef8ff;border:2px solid #9ccbe8;box-shadow:0 2px 0 #b9d9ee;font-weight:900;min-height:36px}\n' +
    '.ls-chip svg{width:22px;height:22px;display:block;flex:0 0 auto}\n' +
    '.ls-chip small{display:block;font-size:10px;font-weight:900;color:var(--ls-soft);line-height:1.05}\n' +
    '.ls-chip b{font-size:clamp(15px,2.2vh,20px);color:#1c5f8f;line-height:1;font-variant-numeric:tabular-nums}\n' +
    '.ls-chip-score{flex:0 0 auto}\n' +
    '.ls-chip-time{flex:1 1 130px;min-width:104px}\n' +
    '.ls-timewrap{flex:1 1 auto;min-width:46px;display:flex;flex-direction:column;gap:2px}\n' +
    '.ls-timebar{position:relative;height:10px;background:#d9ecf8;border:2px solid #9ccbe8;border-radius:3px;overflow:hidden}\n' +
    '.ls-timefill{position:absolute;inset:0;transform-origin:left;background:repeating-linear-gradient(90deg,#5fd0b0 0 8px,#88e0c6 8px 12px)}\n' +
    '.ls-chip-time.is-low .ls-timefill{background:repeating-linear-gradient(90deg,#ff9a63 0 8px,#ffc09a 8px 12px)}\n' +
    '.ls-chip-time.is-low b{color:#c2410c}\n' +
    '.ls-chip-combo{flex:0 0 auto}\n' +
    '.ls-hearts{display:inline-flex;gap:1px}\n' +
    '.ls-hearts svg{width:14px;height:14px}\n' +
    '.ls-heart{opacity:.22;filter:grayscale(1)}\n' +
    '.ls-heart.is-on{opacity:1;filter:none}\n' +
    '.ls-combo.is-hot{color:#e0673f}\n' +
    '.ls-mute{flex:0 0 auto;width:36px;height:36px;border-radius:6px;border:2px solid #9ccbe8;background:#fff;font-size:16px;cursor:pointer;padding:0;box-shadow:0 2px 0 #b9d9ee}\n' +
    '.ls-mute:focus-visible,.ls-basket:focus-visible{outline:3px solid #f59e42;outline-offset:2px}\n' +
    '.ls-queue{flex:0 0 auto;display:flex;align-items:center;justify-content:flex-end;gap:8px}\n' +
    '.ls-queue-label{font-size:11px;font-weight:900;color:#3f6c8f;background:#e6f4ff;border:2px solid #b7d9ef;border-radius:999px;padding:2px 9px}\n' +
    '.ls-queue-list{display:flex;gap:6px}\n' +
    '.ls-queue-item{width:clamp(38px,6vh,52px);aspect-ratio:1;padding:3px;background:#fff;border:2px solid #b7d9ef;border-radius:8px;box-shadow:0 2px 0 #cfe4f4}\n' +
    '.ls-queue-item svg{width:100%;height:100%;display:block}\n' +
    '.ls-stage{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:4px}\n' +
    '.ls-hang{position:relative;flex:1 1 auto;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding-top:10px}\n' +
    '.ls-hang::before{content:"";position:absolute;left:6%;right:6%;top:3px;height:4px;border-radius:2px;background:repeating-linear-gradient(90deg,#c79b63 0 6px,#a97f4c 6px 9px)}\n' +
    '.ls-cur{position:relative;display:flex;align-items:center;justify-content:center;width:clamp(96px,min(34vw,21vh),168px);aspect-ratio:1;padding:clamp(4px,1vh,8px);margin-top:6px;background:#f4fbff;border:3px solid #9ccbe8;border-radius:12px;box-shadow:0 0 0 3px #ffffff,0 4px 0 #c3dcee}\n' +
    '.ls-cur::before,.ls-cur::after{content:"";position:absolute;top:-16px;width:6px;height:18px;background:#e0a25e;border:2px solid #9a6a33;border-radius:2px}\n' +
    '.ls-cur::before{left:22%;}.ls-cur::after{right:22%}\n' +
    '.ls-cur svg{width:100%;height:100%;display:block}\n' +
    '.ls-cur.is-enter{animation:lsEnter .22s steps(3) both}\n' +
    '@keyframes lsEnter{from{transform:translateY(-14px) scale(.86);opacity:.4}to{transform:none;opacity:1}}\n' +
    '.ls-cur.is-wrong{animation:lsShake .34s steps(2) both;border-color:#f59a8a;box-shadow:0 0 0 3px #ffe1db,0 4px 0 #f3b7aa}\n' +
    '@keyframes lsShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-3deg)}40%{transform:translateX(7px) rotate(3deg)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}\n' +
    '.ls-cur-name{font-size:clamp(14px,2.1vh,19px);font-weight:900;color:#2c5670;background:#eef8ff;border:2px solid #b7d9ef;border-radius:8px;padding:2px 12px}\n' +
    '.ls-baskets{flex:0 0 auto;display:flex;justify-content:space-between;align-items:flex-end;gap:8px;width:100%;padding:0 2px 2px}\n' +
    '.ls-basket{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 10px;min-width:clamp(108px,31%,190px);border:3px solid #9ccbe8;border-radius:12px;background:#f4fbff;box-shadow:0 4px 0 #c3dcee;font:inherit;cursor:pointer;touch-action:manipulation}\n' +
    '.ls-basket-top{border-color:#8fd8c2;box-shadow:0 4px 0 #b6e6d8;background:#f1fcf8}\n' +
    '.ls-basket-top:active{box-shadow:0 2px 0 #b6e6d8}\n' +
    '.ls-basket-bottom{border-color:#f3b6a6;box-shadow:0 4px 0 #f7d3c9;background:#fff7f4}\n' +
    '.ls-basket-bottom:active{box-shadow:0 2px 0 #f7d3c9}\n' +
    '.ls-basket:active{transform:translateY(2px)}\n' +
    '.ls-basket-art{width:clamp(52px,9.5vh,80px)}\n' +
    '.ls-basket-art svg{width:100%;height:auto;display:block}\n' +
    '.ls-basket-tag{display:flex;align-items:center;gap:6px}\n' +
    '.ls-basket-ico{width:26px;height:26px;display:inline-block;flex:0 0 auto}\n' +
    '.ls-basket-ico svg{width:100%;height:100%;display:block}\n' +
    '.ls-basket-tag b{display:block;font-size:clamp(13px,2vh,17px);font-weight:900;color:#23405a;line-height:1.1}\n' +
    '.ls-basket-tag small{display:block;font-size:10px;font-weight:800;color:var(--ls-soft)}\n' +
    '.ls-key{position:absolute;top:-10px;right:-6px;min-width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border-radius:6px;background:#2c5670;color:#fff;font-size:12px;font-weight:900;border:2px solid #fff;box-shadow:0 2px 0 rgba(20,50,80,.35)}\n' +
    '.ls-basket.is-caught{animation:lsCatch .42s steps(2)}\n' +
    '@keyframes lsCatch{0%{transform:translateY(0) scale(1)}35%{transform:translateY(-8px) scale(1.05)}100%{transform:none}}\n' +
    '.ls-basket.is-wrong{animation:lsShake .34s steps(2);border-color:#ef6a55;background:#ffe9e4}\n' +
    '.ls-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}\n' +
    '.ls-fly{position:absolute;pointer-events:none;animation:lsFly .46s ease-in forwards}\n' +
    '.ls-fly svg{width:100%;height:100%;display:block}\n' +
    '@keyframes lsFly{0%{transform:translate(0,0) rotate(0) scale(1);opacity:1}100%{transform:translate(var(--tx,0px),var(--ty,0px)) rotate(var(--rot,0deg)) scale(.62);opacity:.12}}\n' +
    '.ls-spark{position:absolute;width:var(--sz,6px);height:var(--sz,6px);background:var(--pc,#ffd36b);animation:lsSpark .6s steps(4) forwards}\n' +
    '@keyframes lsSpark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--dx,0px),var(--dy,0px)) scale(.4);opacity:0}}\n' +
    '.ls-pop{position:absolute;transform:translate(-50%,-50%);font-size:clamp(15px,2.4vh,21px);font-weight:900;color:#1c5f8f;text-shadow:0 2px 0 #ffffff;white-space:nowrap;text-align:center;animation:lsPop .8s steps(6) forwards}\n' +
    '.ls-pop small{display:block;font-size:.72em;color:#e0673f}\n' +
    '@keyframes lsPop{0%{opacity:0;transform:translate(-50%,-30%)}15%{opacity:1}100%{opacity:0;transform:translate(-50%,-170%)}}\n' +
    '.ls-result{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(31,74,107,.55)}\n' +
    '.ls-result[hidden]{display:none}\n' +
    '.ls-card{width:min(100%,400px);display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 16px 14px;border-radius:12px;background:#fffaf0;border:4px solid #8ec3e3;box-shadow:0 0 0 3px #fff,0 12px 0 rgba(30,70,100,.25);text-align:center}\n' +
    '.ls-card-title{font-size:14px;font-weight:900;color:#3f6c8f}\n' +
    '.ls-card-score{font-size:46px;font-weight:900;color:#1c5f8f;line-height:1}\n' +
    '.ls-card-score small{font-size:17px;color:#4f7a9e;margin-left:3px}\n' +
    '.ls-card-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%}\n' +
    '.ls-metric{display:flex;flex-direction:column;gap:1px;padding:6px;border-radius:8px;background:#eef8ff;border:2px solid #b7d9ef}\n' +
    '.ls-metric small{font-size:10.5px;font-weight:800;color:var(--ls-soft)}\n' +
    '.ls-metric b{font-size:16px;font-weight:900;color:#23405a}\n' +
    '.ls-card-bt{padding:4px 12px;border-radius:8px;background:#e3f8ef;font-size:13px;font-weight:900;color:#0f5f48;border:2px solid #9be3cd}\n' +
    '.ls-card-bt[data-tier="2"]{background:linear-gradient(#fff2b8,#ffd76b);border-color:#ffc94a;color:#7a4a00}\n' +
    '.ls-card-rule{font-size:11px;font-weight:800;color:var(--ls-soft);line-height:1.45;word-break:keep-all}\n' +
    '.ls-card-foot{font-size:11px;font-weight:800;color:#7b95a8}\n' +
    '@media (max-width:480px){.ls{padding:4px}.ls-board{padding:4px;border-width:3px}.ls-hud{gap:3px}.ls-chip{padding:3px 6px 3px 4px;gap:3px;min-height:30px}.ls-chip svg{width:17px;height:17px}.ls-chip small{font-size:9px}.ls-chip b{font-size:14px}.ls-hearts svg{width:10px;height:10px}.ls-chip-time{flex:1 1 70px;min-width:60px}.ls-mute{width:32px;height:32px;font-size:14px}.ls-basket{padding:5px 7px;min-width:104px}}\n';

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
    var seq = [], seqAt = 0;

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

    function nextKind() {
      var k;
      do { k = GARMENTS[randInt(GARMENTS.length)].id; } while (seq.length && seq[seq.length - 1] === k);
      seq.push(k);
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
    var chipScore = add(mk('div', 'ls-chip ls-chip-score'), pixelSvg(doc, ICONS.star, 'ls-ico-star'), add(mk('span', null), mk('small', null, '점수'), scoreV));

    var timeV = mk('b', 'ls-time', (dur / 1000).toFixed(1));
    var fill = mk('i', 'ls-timefill');
    var timeWrap = add(mk('div', 'ls-timewrap'), mk('small', null, '남은 시간'), add(mk('div', 'ls-timebar'), fill));
    var chipTime = add(mk('div', 'ls-chip ls-chip-time'), pixelSvg(doc, ICONS.clock, 'ls-ico-clock'), timeWrap, timeV);

    var comboV = mk('b', 'ls-combo', '0');
    var hearts = [];
    var heartsEl = mk('span', 'ls-hearts');
    for (var hi = 0; hi < HEART_SLOTS; hi++) { var hs = pixelSvg(doc, ICONS.heart, 'ls-heart'); hearts.push(hs); heartsEl.appendChild(hs); }
    var chipCombo = add(mk('div', 'ls-chip ls-chip-combo'), add(mk('span', null), mk('small', null, '콤보'), heartsEl), comboV);

    var muteBtn = mk('button', 'ls-mute', '🔊');
    muteBtn.type = 'button'; muteBtn.setAttribute('aria-label', '소리 끄기'); muteBtn.setAttribute('aria-pressed', 'false');
    var hud = add(mk('div', 'ls-hud'), chipScore, chipTime, chipCombo, muteBtn);

    var nextEls = [], nextArts = [];
    var queueList = mk('div', 'ls-queue-list');
    queueList.setAttribute('role', 'list');
    queueList.setAttribute('aria-label', '다음 빨래 미리보기');
    for (var qi = 0; qi < 2; qi++) {
      var ne = mk('div', 'ls-queue-item');
      ne.setAttribute('role', 'listitem');
      nextEls.push(ne); nextArts.push(ne); queueList.appendChild(ne);
    }
    var queueEl = add(mk('div', 'ls-queue'), mk('span', 'ls-queue-label', '다음 빨래'), queueList);

    var curEl = mk('div', 'ls-cur');
    curEl.setAttribute('role', 'img');
    var nameEl = mk('div', 'ls-cur-name', '');
    var hangEl = add(mk('div', 'ls-hang'), curEl, nameEl);

    function makeBasket(side, label, sub, keyHint, iconId) {
      var btn = mk('button', 'ls-basket ' + (side === 'top' ? 'ls-basket-top' : 'ls-basket-bottom'));
      btn.type = 'button';
      btn.setAttribute('data-side', side);
      btn.setAttribute('data-label', label);
      btn.setAttribute('aria-label', label + ' 바구니 (' + keyHint + ') — ' + sub);
      var art = mk('span', 'ls-basket-art'); art.setAttribute('aria-hidden', 'true');
      art.appendChild(pixelSvg(doc, BASKET, 'ls-basket-svg'));
      var key = mk('span', 'ls-key', keyHint); key.setAttribute('aria-hidden', 'true');
      var tag = mk('span', 'ls-basket-tag');
      var ico = mk('span', 'ls-basket-ico'); ico.setAttribute('aria-hidden', 'true');
      ico.appendChild(garmentSvg(doc, iconId, 'ls-basket-ico-svg'));
      var tt = mk('span');
      add(tt, mk('b', null, label), mk('small', null, sub));
      add(tag, ico, tt);
      add(btn, art, key, tag);
      return btn;
    }
    var leftBtn = makeBasket('top', '상의', '반팔·후드·가디건·니트', '←', 'tee');
    var rightBtn = makeBasket('bottom', '하의', '바지·반바지·치마', '→', 'jeans');
    var basketsEl = add(mk('div', 'ls-baskets'), leftBtn, rightBtn);
    var stage = add(mk('div', 'ls-stage'), hangEl, basketsEl);

    add(board, hud, queueEl, stage);
    var fx = mk('div', 'ls-fx'); fx.setAttribute('aria-hidden', 'true');
    add(rootEl, board, fx);
    container.appendChild(rootEl);

    function catLabel(cat) { return cat === 'top' ? '상의' : '하의'; }

    function renderCurrent(animate) {
      var g = GARMENT_BY_ID[seq[seqAt]];
      clear(curEl);
      curEl.appendChild(garmentSvg(doc, g.id, 'ls-art'));
      curEl.setAttribute('data-kind', g.id);
      curEl.setAttribute('data-cat', g.cat);
      curEl.setAttribute('aria-label', g.name + ' · ' + catLabel(g.cat) + ' 바구니로');
      nameEl.textContent = g.name;
      curEl.classList.remove('is-enter', 'is-wrong');
      if (animate) { void curEl.offsetWidth; curEl.classList.add('is-enter'); }
    }
    function renderQueue() {
      for (var i = 0; i < 2; i++) {
        var g = GARMENT_BY_ID[seq[seqAt + 1 + i]];
        var el = nextEls[i];
        clear(el);
        el.appendChild(garmentSvg(doc, g.id, 'ls-art'));
        el.setAttribute('data-kind', g.id);
        el.setAttribute('data-cat', g.cat);
        el.setAttribute('aria-label', '다음 빨래 ' + (i + 1) + ': ' + g.name);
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
      tone({ from: b, to: b * 1.5, dur: 0.09, type: 'square', vol: 0.07 });
      tone({ from: b * 1.5, to: b * 2, dur: 0.08, type: 'triangle', vol: 0.09, delay: 0.05 });
      if (n >= 3) tone({ from: b * 2.25, dur: 0.12, type: 'sine', vol: 0.05, delay: 0.1 });
    }
    function sfxMiss() {
      tone({ from: 190, to: 120, dur: 0.16, type: 'square', vol: 0.07 });
      tone({ from: 140, to: 105, dur: 0.18, type: 'triangle', vol: 0.11, delay: 0.03 });
    }
    function sfxFinish() {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) tone({ from: notes[i], dur: 0.16, type: 'square', vol: 0.06, delay: i * 0.11 });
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

    /* ── 픽셀 이펙트: 옷 날아가기 · 네모 반짝이 · 점수 팝 ── */
    function spawnFlight(kind, side) {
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
      fly.appendChild(garmentSvg(doc, kind, 'ls-art'));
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
      spawnFlight(g.id, side);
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
      if (!muted) { initAudio(); tone({ from: 660, to: 880, dur: 0.09, type: 'square', vol: 0.07 }); }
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
      for (var i = 1; i <= 2; i++) { var g = GARMENT_BY_ID[seq[seqAt + i]]; if (g) q.push({ kind: g.id, cat: g.cat, name: g.name }); }
      var active = running && !finished && !stopped && !destroyed;
      return {
        id: GAME_ID, phase: phase, running: running, finished: finished, stopped: stopped, destroyed: destroyed,
        score: score, sorted: sorted, combo: combo, maxCombo: maxCombo, hits: hits, misses: misses, durationMs: dur,
        timeLeftMs: active ? Math.max(0, Math.round(remaining())) : 0, muted: muted,
        locked: active && t < lockUntil, lockLeftMs: (active && t < lockUntil) ? Math.round(lockUntil - t) : 0,
        current: cur ? { kind: cur.id, cat: cur.cat, name: cur.name } : null, queue: q
      };
    }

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
    garments: GARMENTS.map(function (g) { return { id: g.id, cat: g.cat, name: g.name }; }),
    sprite: function (id) { return SPRITES[id] || null; },
    boosterOf: boosterOf
  };
  if (root) root.LaundrySortGame = LaundrySortGame;
  if (typeof module !== 'undefined' && module.exports) module.exports = LaundrySortGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
