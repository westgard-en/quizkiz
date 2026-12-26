/* ═══════════════════════════════════════════════════════════════════
   Quizkiz · avatars.js  (v1.8.1 귀여운 2D 캐릭터 아바타 12종 × 배경 링 10색)
   ───────────────────────────────────────────────────────────────────
   · 캐릭터 12종 (assets/avatars/*.webp, 투명 배경 144×144) × 배경 링 10색 = 120가지
   · 저장 형식은 v1.8 Firebase 규칙과 100% 호환: { f: 0~11, h: 0, o: 0, c: 0~9 }
     (규칙이 f·h·o 0~19, c 0~9 숫자를 검사 → h=0, o=0 은 항상 통과)
   · window.QuizkizAvatars 로 공개
   ═══════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var CHAR_COUNT = 12, COLOR_COUNT = 10;
  var AVATAR_BASE = 'assets/avatars/';

  /* 캐릭터 12종 — 백엔드 번호 f (0~11) */
  var CHARS = [
    { id: 'rabbit',  name: '토끼',    file: 'rabbit.webp' },
    { id: 'cat',     name: '고양이',  file: 'cat.webp' },
    { id: 'shiba',   name: '시바견',  file: 'shiba.webp' },
    { id: 'bear',    name: '곰',      file: 'bear.webp' },
    { id: 'duck',    name: '오리',    file: 'duck.webp' },
    { id: 'penguin', name: '펭귄',    file: 'penguin.webp' },
    { id: 'dino',    name: '공룡',    file: 'dino.webp' },
    { id: 'fox',     name: '여우',    file: 'fox.webp' },
    { id: 'panda',   name: '판다',    file: 'panda.webp' },
    { id: 'frog',    name: '개구리',  file: 'frog.webp' },
    { id: 'chick',   name: '병아리',  file: 'chick.webp' },
    { id: 'astro',   name: '우주인',  file: 'astro.webp' }
  ];

  /* 배경 링 10색 — 백엔드 번호 c (0~9) */
  var COLORS = [
    { id: 'peach',    name: '복숭아', bg: '#ffe9df', ring: '#ff9a76', ringDark: '#d96a48' },
    { id: 'sky',      name: '하늘',   bg: '#e3f2ff', ring: '#4aa8f0', ringDark: '#1f78c4' },
    { id: 'mint',     name: '민트',   bg: '#dff8ee', ring: '#2ec4a0', ringDark: '#128a6e' },
    { id: 'lemon',    name: '레몬',   bg: '#fff6cc', ring: '#f5c518', ringDark: '#b88a00' },
    { id: 'lavender', name: '라벤더', bg: '#efe9ff', ring: '#8b6cf0', ringDark: '#5b3fc4' },
    { id: 'pink',     name: '분홍',   bg: '#ffe4ef', ring: '#f56aa0', ringDark: '#c43b73' },
    { id: 'lime',     name: '라임',   bg: '#ebfad9', ring: '#7cc93a', ringDark: '#4d8a16' },
    { id: 'coral',    name: '코랄',   bg: '#ffe6e2', ring: '#fb7185', ringDark: '#c94459' },
    { id: 'indigo',   name: '남보라', bg: '#e4e9ff', ring: '#5a6ff0', ringDark: '#3345b8' },
    { id: 'choco',    name: '초코',   bg: '#f3e8dc', ring: '#c08a5c', ringDark: '#8a5a30' }
  ];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clampIdx(v, n) {
    var x = Number(v);
    if (!isFinite(x)) return 0;
    x = Math.floor(x);
    if (x < 0 || x >= n) return ((x % n) + n) % n;
    return x;
  }

  /* v1.8 저장값 {f,h,o,c} → v1.8.1 (f 0~11, h 0, o 0, c 0~9). Firebase 규칙 범위 안에 항상 머문다. */
  function normalizeAvatar(a) {
    if (!a || typeof a !== 'object') return randomAvatar();
    return {
      f: clampIdx(a.f != null ? a.f : a.char, CHAR_COUNT),
      h: 0,
      o: 0,
      c: clampIdx(a.c != null ? a.c : a.color, COLOR_COUNT)
    };
  }

  function randomAvatar(rand) {
    var rnd = (typeof rand === 'function') ? rand : Math.random;
    function pick(n) {
      var r = Number(rnd());
      if (!isFinite(r)) r = 0;
      r = r - Math.floor(r);
      return Math.floor(r * n) % n;
    }
    return { f: pick(CHAR_COUNT), h: 0, o: 0, c: pick(COLOR_COUNT) };
  }

  function charOf(a) { return CHARS[normalizeAvatar(a).f]; }
  function colorOf(a) { return COLORS[normalizeAvatar(a).c]; }
  function url(a) { return AVATAR_BASE + charOf(a).file; }

  /* 원형 배경 + 링 테두리 + 캐릭터 이미지 마크업 */
  function svg(a) {
    var av = normalizeAvatar(a);
    var ch = CHARS[av.f], col = COLORS[av.c];
    return '<span class="qa-disc" style="background:' + col.bg + ';box-shadow:inset 0 0 0 3px ' + col.ring + ', 0 2px 5px rgba(20,30,70,0.22)" data-char="' + ch.id + '" data-ring="' + col.id + '">' +
      '<img class="qa-img" src="' + AVATAR_BASE + ch.file + '" alt="" draggable="false">' +
      '</span>';
  }

  function shortName(name) {
    var chars = Array.from(String(name == null ? '' : name).trim());
    return chars.slice(0, 2).join('') || '?';
  }

  /* html(avatar, { size: 44, badge: '지우', cls: '' }) → 아바타 + 머리 위 2글자 배지 */
  function html(a, opts) {
    var o = opts || {};
    var size = Math.max(16, Math.round(Number(o.size) || 44));
    var av = normalizeAvatar(a);
    var ch = CHARS[av.f];
    var cls = 'qa' + (o.cls ? ' ' + o.cls : '');
    var badge = (o.badge != null && o.badge !== '') ? '<span class="qa-badge">' + esc(o.badge) + '</span>' : '';
    return '<span class="' + cls + '" style="width:' + size + 'px;height:' + size + 'px" role="img" aria-label="' + esc(ch.name) + ' 캐릭터">' + svg(av) + badge + '</span>';
  }

  /* v1.8 호환 헬퍼 (코인 러너 파편 색 등에 사용) */
  function skinOf(a) { return colorOf(a).bg; }
  function clothOf(a) { return colorOf(a).ring; }
  function bgOf(a) { return colorOf(a).bg; }
  function ringOf(a) { return colorOf(a).ring; }
  function ringDarkOf(a) { return colorOf(a).ringDark; }

  global.QuizkizAvatars = {
    CHARS: CHARS, COLORS: COLORS,
    counts: { chars: CHAR_COUNT, colors: COLOR_COUNT, faces: CHAR_COUNT, hats: 1, outfits: 1 },
    total: CHAR_COUNT * COLOR_COUNT,
    avatarBase: AVATAR_BASE,
    normalizeAvatar: normalizeAvatar,
    randomAvatar: randomAvatar,
    charOf: charOf,
    colorOf: colorOf,
    url: url,
    svg: svg,
    html: html,
    shortName: shortName,
    skinOf: skinOf,
    clothOf: clothOf,
    bgOf: bgOf,
    ringOf: ringOf,
    ringDarkOf: ringDarkOf
  };
})(window);
