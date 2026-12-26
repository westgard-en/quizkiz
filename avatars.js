/* ═══════════════════════════════════════════════════════════════════
   Quizkiz · avatars.js  (v1.8 조합형 귀여운 인형 아바타)
   ───────────────────────────────────────────────────────────────────
   얼굴 20 × 모자 20 × 옷 20 × 색상 10 = 80,000가지 조합 (20×20×20 = 8,000)
   · 모두 순수 SVG 파츠 코드 (이미지 파일 0개 · 용량 가벼움)
   · window.QuizkizAvatars 로 공개
   ═══════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var FACE_COUNT = 20, HAT_COUNT = 20, OUTFIT_COUNT = 20, COLOR_COUNT = 10;
  var INK = '#2b2740';

  /* 색상 팔레트 10종: 피부 / 옷(대표색) / 배경 */
  var COLORS = [
    { id: 'peach',  name: '복숭아', skin: '#ffe0c4', skinShade: '#f0c19b', cloth: '#ff7aa2', clothDark: '#d94c7a', bg: '#ffe8f0', hair: '#5b3a29' },
    { id: 'ivory',  name: '아이보리', skin: '#fff0dc', skinShade: '#efd3b4', cloth: '#4f8ef7', clothDark: '#2a63c9', bg: '#e3efff', hair: '#3f2d23' },
    { id: 'tan',    name: '살구',  skin: '#f3c49a', skinShade: '#dba172', cloth: '#22b07d', clothDark: '#12805a', bg: '#dff7ec', hair: '#2c1e17' },
    { id: 'brown',  name: '밤색',  skin: '#d9a074', skinShade: '#bb7f54', cloth: '#f59e0b', clothDark: '#c27304', bg: '#fff1d6', hair: '#231712' },
    { id: 'deep',   name: '초코',  skin: '#a86b45', skinShade: '#87502f', cloth: '#8b5cf6', clothDark: '#6a36d9', bg: '#efe7ff', hair: '#1c120d' },
    { id: 'rose',   name: '분홍',  skin: '#ffd6d6', skinShade: '#eab2b2', cloth: '#ef4444', clothDark: '#c02626', bg: '#ffe4e1', hair: '#4a2a2a' },
    { id: 'mint',   name: '민트',  skin: '#ffe6cf', skinShade: '#ecc6a6', cloth: '#14b8a6', clothDark: '#0a8478', bg: '#dcf7f3', hair: '#32302e' },
    { id: 'navy',   name: '네이비', skin: '#f8d3b0', skinShade: '#e0b28a', cloth: '#3b5bdb', clothDark: '#243fa8', bg: '#e0e7ff', hair: '#1e1b18' },
    { id: 'lime',   name: '라임',  skin: '#fde8c8', skinShade: '#e6caa2', cloth: '#65a30d', clothDark: '#487706', bg: '#ecfccb', hair: '#3a2a1c' },
    { id: 'coral',  name: '코랄',  skin: '#ffdcc2', skinShade: '#edb998', cloth: '#fb7185', clothDark: '#d64a61', bg: '#ffe4e6', hair: '#40261f' }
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

  /* ───────── 얼굴 파츠 (눈·입·볼·액세서리) ───────── */
  /* 모든 얼굴은 머리 원(cx=50 cy=54 r=26) 안에 들어가요 */
  function eyeDot(x, y, r, c) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + INK + '"/>' +
      '<circle cx="' + (x + r * 0.35) + '" cy="' + (y - r * 0.4) + '" r="' + (r * 0.35) + '" fill="#fff"/>';
  }
  function eyeArc(x, y, w) {
    return '<path d="M' + (x - w) + ' ' + y + ' Q' + x + ' ' + (y - w * 0.9) + ' ' + (x + w) + ' ' + y + '" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>';
  }
  function eyeLine(x, y, w) {
    return '<path d="M' + (x - w) + ' ' + y + ' L' + (x + w) + ' ' + y + '" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>';
  }
  function mouthSmile(y, w, open, tongue) {
    if (open) {
      return '<path d="M' + (50 - w) + ' ' + y + ' Q50 ' + (y + w * 1.25) + ' ' + (50 + w) + ' ' + y + ' Z" fill="' + (tongue ? '#ef476f' : '#7a2e3a') + '"/>' +
        '<path d="M' + (50 - w * 0.55) + ' ' + (y + w * 0.42) + ' Q50 ' + (y + w * 0.78) + ' ' + (50 + w * 0.55) + ' ' + (y + w * 0.42) + '" fill="#ff8fa3"/>';
    }
    return '<path d="M' + (50 - w) + ' ' + y + ' Q50 ' + (y + w * 0.85) + ' ' + (50 + w) + ' ' + y + '" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
  }
  function mouthO(y, r) {
    return '<ellipse cx="50" cy="' + (y + r * 0.5) + '" rx="' + (r * 0.8) + '" ry="' + r + '" fill="#7a2e3a"/>';
  }
  function blush(c, y, r) {
    return '<circle cx="31" cy="' + (y || 62) + '" r="' + (r || 4.5) + '" fill="#ff8fa3" opacity="0.55"/>' +
      '<circle cx="69" cy="' + (y || 62) + '" r="' + (r || 4.5) + '" fill="#ff8fa3" opacity="0.55"/>';
  }
  function glasses(round) {
    if (round) {
      return '<circle cx="41" cy="53" r="9" fill="rgba(255,255,255,0.25)" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<circle cx="59" cy="53" r="9" fill="rgba(255,255,255,0.25)" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M50 53 L50 53" stroke="' + INK + '" stroke-width="2.2"/><path d="M32 51 L28 49 M68 51 L72 49" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>';
    }
    return '<rect x="29" y="46" width="18" height="13" rx="5" fill="#2b2740"/><rect x="53" y="46" width="18" height="13" rx="5" fill="#2b2740"/>' +
      '<path d="M47 51 L53 51 M29 50 L25 48 M71 50 L75 48" stroke="#2b2740" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M33 49 L38 54 M39 48 L43 53" stroke="rgba(255,255,255,0.55)" stroke-width="1.8" stroke-linecap="round"/>';
  }
  function starPath(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rr = (i % 2 === 0) ? r : r * 0.45;
      pts.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1));
    }
    return 'M' + pts.join(' L') + ' Z';
  }

  var FACES = [
    { id: 'smile', name: '둥근 미소', draw: function () { return eyeDot(41, 53, 3.6) + eyeDot(59, 53, 3.6) + blush() + mouthSmile(63, 7, false); } },
    { id: 'happy', name: '활짝 웃음', draw: function () { return eyeArc(41, 55, 5.5) + eyeArc(59, 55, 5.5) + blush() + mouthSmile(61, 8.5, true); } },
    { id: 'wink', name: '윙크', draw: function () { return eyeDot(41, 53, 3.6) + eyeArc(59, 55, 5.5) + blush(0, 62) + mouthSmile(64, 6.5, false); } },
    { id: 'star', name: '별 눈', draw: function () { return '<path d="' + starPath(41, 52, 7.2) + '" fill="#ffb020" stroke="' + INK + '" stroke-width="1.6"/><path d="' + starPath(59, 52, 7.2) + '" fill="#ffb020" stroke="' + INK + '" stroke-width="1.6"/>' + mouthSmile(62, 8, true); } },
    { id: 'heart', name: '하트 눈', draw: function () { var h = '<path d="M41 56 C35 50 35 46 39 45.5 C41 45.2 41 47 41 47.6 C41 47 41 45.2 43 45.5 C47 46 47 50 41 56 Z" fill="#ff4d6d"/>'; return h + '<g transform="translate(18 0)">' + h + '</g>' + blush(0, 63) + mouthSmile(63, 6.5, true); } },
    { id: 'glasses', name: '동그란 안경', draw: function () { return eyeDot(41, 53, 3) + eyeDot(59, 53, 3) + glasses(true) + mouthSmile(64, 6, false); } },
    { id: 'shades', name: '선글라스', draw: function () { return glasses(false) + mouthSmile(65, 6.5, false); } },
    { id: 'sleepy', name: '졸린 눈', draw: function () { return eyeLine(41, 54, 5) + eyeLine(59, 54, 5) + '<path d="M36 58 Q41 61 46 58 M54 58 Q59 61 64 58" fill="none" stroke="#b8917c" stroke-width="1.6" stroke-linecap="round"/>' + mouthO(62, 3); } },
    { id: 'angry', name: '화난 눈', draw: function () { return '<path d="M34 45 L47 49 M66 45 L53 49" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' + eyeDot(41, 54, 3.2) + eyeDot(59, 54, 3.2) + '<path d="M43 66 Q50 61 57 66" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>'; } },
    { id: 'surprised', name: '깜짝 입', draw: function () { return '<circle cx="41" cy="52" r="5.5" fill="#fff" stroke="' + INK + '" stroke-width="2"/><circle cx="41" cy="52" r="2.4" fill="' + INK + '"/><circle cx="59" cy="52" r="5.5" fill="#fff" stroke="' + INK + '" stroke-width="2"/><circle cx="59" cy="52" r="2.4" fill="' + INK + '"/>' + mouthO(61, 4.5); } },
    { id: 'pout', name: '새침 입', draw: function () { return eyeDot(41, 53, 3) + eyeDot(59, 53, 3) + '<path d="M45 65 Q50 61 55 65" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="50" cy="66" r="1.6" fill="#ff8fa3"/>'; } },
    { id: 'cat', name: '고양이 입', draw: function () { return eyeDot(41, 53, 3.4) + eyeDot(59, 53, 3.4) + '<path d="M44 62 Q47 66 50 62 Q53 66 56 62" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' + '<path d="M28 57 L34 58 M28 62 L34 61 M72 57 L66 58 M72 62 L66 61" stroke="' + INK + '" stroke-width="1.5" stroke-linecap="round"/>'; } },
    { id: 'tongue', name: '메롱', draw: function () { return eyeArc(41, 55, 5) + eyeDot(59, 53, 3.4) + mouthSmile(61, 8, true) + '<path d="M47 68 Q50 76 53 68 Z" fill="#ff8fa3" stroke="' + INK + '" stroke-width="1.4"/>'; } },
    { id: 'blush', name: '볼터치', draw: function () { return eyeDot(41, 52, 3.6) + eyeDot(59, 52, 3.6) + blush(0, 61, 6.5) + mouthSmile(64, 6, false); } },
    { id: 'freckles', name: '주근깨', draw: function () { return eyeDot(41, 53, 3.4) + eyeDot(59, 53, 3.4) + '<g fill="#c08a5c"><circle cx="32" cy="60" r="1.2"/><circle cx="36" cy="62" r="1.2"/><circle cx="30" cy="64" r="1.2"/><circle cx="68" cy="60" r="1.2"/><circle cx="64" cy="62" r="1.2"/><circle cx="70" cy="64" r="1.2"/></g>' + mouthSmile(64, 6.5, false); } },
    { id: 'bandaid', name: '반창고', draw: function () { return eyeDot(41, 53, 3.5) + eyeDot(59, 53, 3.5) + '<g transform="rotate(-20 67 60)"><rect x="60" y="56.5" width="14" height="7" rx="3.5" fill="#ffe5b4" stroke="#e0b46a" stroke-width="1.4"/><rect x="65" y="58" width="4" height="4" fill="#fff3d2"/></g>' + mouthSmile(64, 6.5, false); } },
    { id: 'confident', name: '자신만만', draw: function () { return '<path d="M34 46 L48 50 M66 46 L52 50" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' + eyeDot(41, 55, 3.2) + eyeDot(59, 55, 3.2) + '<path d="M42 63 Q50 70 58 63 Z" fill="#fff" stroke="' + INK + '" stroke-width="2"/>'; } },
    { id: 'sparkle', name: '반짝반짝', draw: function () { return '<circle cx="41" cy="53" r="6" fill="' + INK + '"/><circle cx="43" cy="50.5" r="2.4" fill="#fff"/><circle cx="38.5" cy="55.5" r="1.2" fill="#fff"/><circle cx="59" cy="53" r="6" fill="' + INK + '"/><circle cx="61" cy="50.5" r="2.4" fill="#fff"/><circle cx="56.5" cy="55.5" r="1.2" fill="#fff"/>' + blush(0, 63) + mouthSmile(63, 8, true); } },
    { id: 'cool', name: '멋쟁이', draw: function () { return eyeDot(41, 53, 3.2) + eyeArc(59, 55, 5) + '<path d="M44 64 L56 64 L54 69 Q50 71 46 69 Z" fill="#fff" stroke="' + INK + '" stroke-width="1.8"/>' + '<path d="M30 46 L38 45 M62 45 L70 46" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>'; } },
    { id: 'sweet', name: '달콤 미소', draw: function () { return eyeDot(41, 53, 3.6) + eyeDot(59, 53, 3.6) + '<path d="M33 48 L37 45 M67 48 L63 45" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' + blush(0, 62, 5.5) + '<path d="M43 63 Q50 69 57 63" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>'; } }
  ];

  /* ───────── 모자 파츠 (머리 위 y≈10~40 영역) ───────── */
  var HATS = [
    { id: 'none', name: '민머리', draw: function (c) { return '<path d="M42 30 Q46 20 52 24 Q56 18 60 28" fill="none" stroke="' + c.hair + '" stroke-width="3" stroke-linecap="round"/>'; } },
    { id: 'cap', name: '야구 모자', draw: function (c) { return '<path d="M27 31 Q28 11 50 11 Q72 11 73 31 Z" fill="' + c.cloth + '"/><path d="M26 31 L76 31 L80 36 L28 36 Z" fill="' + c.clothDark + '"/><circle cx="50" cy="12" r="3.4" fill="' + c.clothDark + '"/><circle cx="50" cy="24" r="5" fill="#fff" opacity="0.75"/>'; } },
    { id: 'crown', name: '왕관', draw: function () { return '<path d="M30 31 L28 13 L39 23 L50 9 L61 23 L72 13 L70 31 Z" fill="#ffd43b" stroke="#b8860b" stroke-width="2"/><circle cx="50" cy="15" r="2.4" fill="#ff4d6d"/><circle cx="36" cy="25" r="2" fill="#3b82f6"/><circle cx="64" cy="25" r="2" fill="#3b82f6"/>'; } },
    { id: 'party', name: '파티 고깔', draw: function (c) { return '<path d="M50 6 L70 32 Q50 27 30 32 Z" fill="' + c.cloth + '"/><path d="M43 19 L57 19 M38 26 L62 26" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.85"/><circle cx="50" cy="6" r="4" fill="#ffd43b"/>'; } },
    { id: 'wizard', name: '마법사 모자', draw: function (c) { return '<path d="M50 4 Q56 20 72 32 L28 32 Q44 20 50 4 Z" fill="' + c.clothDark + '"/><path d="M27 32 H73 L76 37 H24 Z" fill="' + c.clothDark + '"/><path d="' + starPath(50, 22, 4.5) + '" fill="#ffd43b"/>'; } },
    { id: 'bunny', name: '토끼 귀', draw: function (c) { return '<ellipse cx="38" cy="12" rx="6.5" ry="14" fill="#fff" stroke="' + c.clothDark + '" stroke-width="1.6"/><ellipse cx="38" cy="12" rx="3" ry="9" fill="#ffb3c6"/><ellipse cx="62" cy="12" rx="6.5" ry="14" fill="#fff" stroke="' + c.clothDark + '" stroke-width="1.6"/><ellipse cx="62" cy="12" rx="3" ry="9" fill="#ffb3c6"/>'; } },
    { id: 'cat-ears', name: '고양이 귀', draw: function (c) { return '<path d="M28 30 L30 10 L44 24 Z" fill="' + c.cloth + '"/><path d="M32 25 L33 15 L40 23 Z" fill="#ffb3c6"/><path d="M72 30 L70 10 L56 24 Z" fill="' + c.cloth + '"/><path d="M68 25 L67 15 L60 23 Z" fill="#ffb3c6"/>'; } },
    { id: 'beanie', name: '비니', draw: function (c) { return '<path d="M28 31 Q28 10 50 10 Q72 10 72 31 Z" fill="' + c.cloth + '"/><rect x="26" y="28" width="48" height="7" rx="3.5" fill="' + c.clothDark + '"/><circle cx="50" cy="10" r="4.5" fill="#fff"/>'; } },
    { id: 'tophat', name: '신사 모자', draw: function () { return '<rect x="35" y="6" width="30" height="24" rx="3" fill="#2b2740"/><rect x="35" y="23" width="30" height="5" fill="#ef476f"/><rect x="25" y="29" width="50" height="5" rx="2.5" fill="#2b2740"/>'; } },
    { id: 'helmet', name: '우주 헬멧', draw: function (c) { return '<path d="M24 32 Q24 8 50 8 Q76 8 76 32 Z" fill="#e8eefc" stroke="#9aa8cc" stroke-width="2"/><path d="M32 30 Q34 16 50 14 Q66 16 68 30" fill="none" stroke="#bcd0ff" stroke-width="3" stroke-linecap="round"/><rect x="46" y="30" width="8" height="5" rx="2" fill="' + c.cloth + '"/>'; } },
    { id: 'antenna', name: '로봇 안테나', draw: function (c) { return '<rect x="32" y="26" width="36" height="6" rx="3" fill="#94a3b8"/><path d="M50 26 L50 12" stroke="#94a3b8" stroke-width="3.4" stroke-linecap="round"/><circle cx="50" cy="10" r="5" fill="#ff4d6d"/><circle cx="36" cy="29" r="1.6" fill="#fff"/><circle cx="64" cy="29" r="1.6" fill="#fff"/>'; } },
    { id: 'flower', name: '꽃', draw: function (c) { var p = ''; for (var i = 0; i < 5; i++) { var a = i * Math.PI * 2 / 5; p += '<circle cx="' + (64 + Math.cos(a) * 5.5).toFixed(1) + '" cy="' + (20 + Math.sin(a) * 5.5).toFixed(1) + '" r="4.6" fill="#ff8fab"/>'; } return '<path d="M44 29 Q50 26 58 32" fill="none" stroke="#2f9e44" stroke-width="3" stroke-linecap="round"/>' + p + '<circle cx="64" cy="20" r="3.6" fill="#ffd43b"/>'; } },
    { id: 'ribbon', name: '리본', draw: function (c) { return '<path d="M50 20 L34 12 Q32 20 34 28 Z" fill="' + c.cloth + '"/><path d="M50 20 L66 12 Q68 20 66 28 Z" fill="' + c.cloth + '"/><path d="M50 20 L42 33 M50 20 L58 33" stroke="' + c.clothDark + '" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="20" r="4.5" fill="' + c.clothDark + '"/>'; } },
    { id: 'halo', name: '천사 고리', draw: function () { return '<ellipse cx="50" cy="13" rx="20" ry="6" fill="none" stroke="#ffd43b" stroke-width="4"/><ellipse cx="50" cy="13" rx="20" ry="6" fill="none" stroke="#fff6c2" stroke-width="1.4"/>'; } },
    { id: 'bucket', name: '버킷햇', draw: function (c) { return '<path d="M34 29 Q36 12 50 12 Q64 12 66 29 Z" fill="' + c.cloth + '"/><path d="M22 32 Q50 24 78 32 Q78 38 70 39 Q50 34 30 39 Q22 38 22 32 Z" fill="' + c.clothDark + '"/><rect x="34" y="25" width="32" height="4" fill="#fff" opacity="0.6"/>'; } },
    { id: 'bandana', name: '해적 두건', draw: function (c) { return '<path d="M27 30 Q28 11 50 11 Q72 11 73 30 Q50 24 27 30 Z" fill="' + c.clothDark + '"/><path d="M66 26 L78 34 M66 29 L76 40" stroke="' + c.clothDark + '" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="19" r="1.8" fill="#fff"/><circle cx="58" cy="21" r="1.8" fill="#fff"/>'; } },
    { id: 'chef', name: '요리사 모자', draw: function () { return '<path d="M30 30 Q30 12 50 12 Q70 12 70 30 Z" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><circle cx="36" cy="15" r="9" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><circle cx="50" cy="10" r="10" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><circle cx="64" cy="15" r="9" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><rect x="30" y="28" width="40" height="6" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.6"/>'; } },
    { id: 'grad', name: '졸업 모자', draw: function (c) { return '<path d="M50 8 L82 20 L50 32 L18 20 Z" fill="#2b2740"/><rect x="34" y="24" width="32" height="8" rx="2" fill="#2b2740"/><path d="M74 22 L74 34" stroke="#ffd43b" stroke-width="2.6" stroke-linecap="round"/><circle cx="74" cy="36" r="3.4" fill="#ffd43b"/>'; } },
    { id: 'propeller', name: '프로펠러 모자', draw: function (c) { return '<path d="M29 31 Q29 12 50 12 Q71 12 71 31 Z" fill="' + c.cloth + '"/><path d="M30 29 H70 L74 33 H26 Z" fill="' + c.clothDark + '"/><path d="M50 12 L50 5" stroke="#94a3b8" stroke-width="2.6"/><path d="M36 5 Q50 0 64 5 Q50 9 36 5 Z" fill="#ffd43b" stroke="#b8860b" stroke-width="1.4"/>'; } },
    { id: 'strawberry', name: '딸기 모자', draw: function (c) { return '<path d="M30 30 Q30 10 50 10 Q70 10 70 30 Q50 36 30 30 Z" fill="#ef4444"/><g fill="#ffe066"><circle cx="40" cy="20" r="1.6"/><circle cx="52" cy="16" r="1.6"/><circle cx="62" cy="23" r="1.6"/><circle cx="46" cy="27" r="1.6"/><circle cx="58" cy="30" r="1.6"/></g><path d="M40 11 Q50 4 60 11 Q50 14 40 11 Z" fill="#2f9e44"/><path d="M50 11 L46 4 M50 11 L54 4" stroke="#2f9e44" stroke-width="3" stroke-linecap="round"/>'; } }
  ];

  /* ───────── 옷 파츠 (몸통 y≈76~118) ───────── */
  var OUTFITS = [
    { id: 'tee', name: '티셔츠', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="' + c.cloth + '"/><path d="M41 83 Q50 91 59 83" fill="none" stroke="' + c.clothDark + '" stroke-width="3"/><circle cx="50" cy="100" r="6" fill="#fff" opacity="0.85"/>'; } },
    { id: 'hoodie', name: '후드티', draw: function (c) { return '<path d="M25 118 Q25 82 50 80 Q75 82 75 118 Z" fill="' + c.cloth + '"/><path d="M36 83 Q50 96 64 83 Q58 78 50 78 Q42 78 36 83 Z" fill="' + c.clothDark + '"/><path d="M44 90 L44 102 M56 90 L56 102" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><rect x="40" y="104" width="20" height="9" rx="3" fill="' + c.clothDark + '"/>'; } },
    { id: 'dress', name: '원피스', draw: function (c) { return '<path d="M36 118 L28 112 Q34 98 40 94 Q36 86 50 84 Q64 86 60 94 Q66 98 72 112 L64 118 Q50 112 36 118 Z" fill="' + c.cloth + '"/><path d="M36 112 Q50 118 64 112" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="4 4"/><circle cx="50" cy="96" r="3.4" fill="#ffd43b"/>'; } },
    { id: 'robe', name: '마법사 망토', draw: function (c) { return '<path d="M22 118 Q26 82 50 80 Q74 82 78 118 Z" fill="' + c.clothDark + '"/><path d="M41 83 Q50 92 59 83" fill="none" stroke="#ffd43b" stroke-width="3"/><path d="' + starPath(42, 100, 4) + '" fill="#ffd43b"/><path d="' + starPath(60, 106, 3.4) + '" fill="#ffd43b"/><path d="' + starPath(52, 94, 2.6) + '" fill="#fff6c2"/>'; } },
    { id: 'space', name: '우주복', draw: function (c) { return '<path d="M26 118 Q26 82 50 80 Q74 82 74 118 Z" fill="#e8eefc" stroke="#9aa8cc" stroke-width="2"/><rect x="36" y="98" width="28" height="14" rx="5" fill="#cbd5e1"/><circle cx="43" cy="105" r="3" fill="#ff4d6d"/><circle cx="51" cy="105" r="3" fill="#3b82f6"/><circle cx="59" cy="105" r="3" fill="#22c55e"/><rect x="34" y="83" width="32" height="8" rx="4" fill="' + c.cloth + '"/>'; } },
    { id: 'armor', name: '로봇 갑옷', draw: function (c) { return '<path d="M26 118 L30 84 L70 84 L74 118 Z" fill="#94a3b8"/><path d="M50 84 V118 M32 96 H68 M32 108 H68" stroke="#64748b" stroke-width="3"/><circle cx="50" cy="90" r="5" fill="#ff4d6d"/><rect x="34" y="98" width="12" height="8" rx="2" fill="#e2e8f0"/><rect x="54" y="98" width="12" height="8" rx="2" fill="#e2e8f0"/>'; } },
    { id: 'uniform', name: '교복', draw: function (c) { return '<path d="M28 118 Q28 84 50 82 Q72 84 72 118 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/><path d="M40 83 L50 96 L60 83 L55 82 L50 88 L45 82 Z" fill="#1e3a8a"/><path d="M50 96 L46 106 L50 112 L54 106 Z" fill="' + c.cloth + '"/><rect x="60" y="94" width="8" height="7" rx="1.5" fill="' + c.clothDark + '"/>'; } },
    { id: 'hanbok', name: '한복', draw: function (c) { return '<path d="M24 118 Q26 88 50 84 Q74 88 76 118 Z" fill="' + c.cloth + '"/><path d="M36 86 Q44 96 42 118 L58 118 Q56 96 64 86 Q50 82 36 86 Z" fill="#fff" opacity="0.8"/><path d="M44 102 Q50 108 56 102" fill="none" stroke="' + c.clothDark + '" stroke-width="3" stroke-linecap="round"/><path d="M46 88 L54 88 L52 96 L50 92 L48 96 Z" fill="' + c.clothDark + '"/>'; } },
    { id: 'soccer', name: '축구 유니폼', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="' + c.cloth + '"/><path d="M50 82 V118" stroke="#fff" stroke-width="2" opacity="0.7"/><text x="50" y="105" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">7</text><path d="M41 83 Q50 90 59 83" fill="none" stroke="' + c.clothDark + '" stroke-width="3"/>'; } },
    { id: 'hero', name: '영웅 망토', draw: function (c) { return '<path d="M20 118 L28 90 Q50 78 72 90 L80 118 Q50 110 20 118 Z" fill="' + c.clothDark + '"/><path d="M34 118 Q34 86 50 84 Q66 86 66 118 Z" fill="' + c.cloth + '"/><path d="' + starPath(50, 98, 7) + '" fill="#ffd43b" stroke="#b8860b" stroke-width="1.4"/>'; } },
    { id: 'overalls', name: '멜빵바지', draw: function (c) { return '<path d="M28 118 Q28 84 50 82 Q72 84 72 118 Z" fill="#f8fafc"/><path d="M36 86 L42 82 L46 94 L40 96 Z M64 86 L58 82 L54 94 L60 96 Z" fill="' + c.cloth + '"/><path d="M36 96 H64 V118 H36 Z" fill="' + c.cloth + '"/><rect x="44" y="102" width="12" height="9" rx="2" fill="' + c.clothDark + '"/><circle cx="40" cy="98" r="2" fill="#ffd43b"/><circle cx="60" cy="98" r="2" fill="#ffd43b"/>'; } },
    { id: 'jacket', name: '재킷', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="' + c.cloth + '"/><path d="M50 84 V118" stroke="' + c.clothDark + '" stroke-width="3"/><path d="M40 83 L50 95 L60 83" fill="none" stroke="' + c.clothDark + '" stroke-width="3"/><circle cx="50" cy="100" r="2" fill="#fff"/><circle cx="50" cy="110" r="2" fill="#fff"/>'; } },
    { id: 'sailor', name: '세일러복', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="#fff"/><path d="M36 83 L50 98 L64 83 L72 88 L50 104 L28 88 Z" fill="' + c.cloth + '"/><path d="M46 96 L50 102 L54 96" fill="none" stroke="' + c.clothDark + '" stroke-width="2.6"/><path d="M50 102 L44 112 M50 102 L56 112" stroke="' + c.clothDark + '" stroke-width="2.4" stroke-linecap="round"/>'; } },
    { id: 'frog', name: '개구리 우비', draw: function (c) { return '<path d="M24 118 Q24 82 50 80 Q76 82 76 118 Z" fill="#68c95f"/><path d="M40 82 Q50 90 60 82" fill="none" stroke="#2f8f3a" stroke-width="3"/><circle cx="36" cy="100" r="4" fill="#a7e59c"/><circle cx="64" cy="100" r="4" fill="#a7e59c"/><circle cx="50" cy="108" r="4" fill="#a7e59c"/><path d="M44 86 L50 92 L56 86" fill="none" stroke="#2f8f3a" stroke-width="2"/>'; } },
    { id: 'vest', name: '조끼', draw: function (c) { return '<path d="M30 118 Q30 84 50 82 Q70 84 70 118 Z" fill="#f8fafc"/><path d="M34 92 L42 86 L46 118 L32 118 Z M66 92 L58 86 L54 118 L68 118 Z" fill="' + c.cloth + '"/><path d="M28 88 Q34 84 38 88 M72 88 Q66 84 62 88" fill="none" stroke="' + c.clothDark + '" stroke-width="3"/>'; } },
    { id: 'sweater', name: '줄무늬 스웨터', draw: function (c) { return '<path d="M24 118 Q24 84 50 82 Q76 84 76 118 Z" fill="' + c.cloth + '"/><path d="M27 94 H73 M27 102 H73 M27 110 H73" stroke="#fff" stroke-width="4" opacity="0.75"/><path d="M40 82 Q50 88 60 82" fill="none" stroke="' + c.clothDark + '" stroke-width="4"/>'; } },
    { id: 'puffer', name: '겨울 패딩', draw: function (c) { return '<path d="M22 118 Q22 84 50 80 Q78 84 78 118 Z" fill="' + c.clothDark + '"/><path d="M24 94 H76 M24 104 H76 M24 113 H76" stroke="rgba(255,255,255,0.35)" stroke-width="2.4"/><path d="M50 82 V118" stroke="' + c.cloth + '" stroke-width="4"/><path d="M40 82 Q50 90 60 82" fill="none" stroke="#fff" stroke-width="3"/>'; } },
    { id: 'rainbow', name: '무지개 셔츠', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="#fff"/><rect x="32" y="88" width="36" height="5" fill="#ff6b6b"/><rect x="30" y="95" width="40" height="5" fill="#ffa94d"/><rect x="29" y="102" width="42" height="5" fill="#ffd43b"/><rect x="28" y="109" width="44" height="5" fill="#69db7c"/><rect x="28" y="115" width="44" height="4" fill="#4dabf7"/>' + '<path d="M41 83 Q50 90 59 83" fill="none" stroke="' + c.clothDark + '" stroke-width="3"/>'; } },
    { id: 'explorer', name: '탐험복', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="#c8a878"/><path d="M36 90 H48 V100 H36 Z M52 90 H64 V100 H52 Z" fill="#a88454"/><rect x="30" y="106" width="40" height="6" rx="3" fill="#7a5a32"/><circle cx="50" cy="109" r="2.4" fill="#ffd43b"/><path d="M41 83 Q50 90 59 83" fill="none" stroke="#7a5a32" stroke-width="3"/>'; } },
    { id: 'tracksuit', name: '트레이닝복', draw: function (c) { return '<path d="M27 118 Q27 84 50 82 Q73 84 73 118 Z" fill="' + c.clothDark + '"/><path d="M50 82 V118" stroke="#fff" stroke-width="3"/><path d="M32 86 Q40 92 38 118" fill="none" stroke="#fff" stroke-width="3"/><path d="M68 86 Q60 92 62 118" fill="none" stroke="#fff" stroke-width="3"/>' + '<path d="M41 83 Q50 90 59 83" fill="none" stroke="' + c.cloth + '" stroke-width="4"/>'; } }
  ];

  function normalizeAvatar(a) {
    if (!a || typeof a !== 'object') return randomAvatar();
    return {
      f: clampIdx(a.f != null ? a.f : a.face, FACE_COUNT),
      h: clampIdx(a.h != null ? a.h : a.hat, HAT_COUNT),
      o: clampIdx(a.o != null ? a.o : a.outfit, OUTFIT_COUNT),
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
    return { f: pick(FACE_COUNT), h: pick(HAT_COUNT), o: pick(OUTFIT_COUNT), c: pick(COLOR_COUNT) };
  }

  function svg(a) {
    var av = normalizeAvatar(a);
    var c = COLORS[av.c];
    var parts = [];
    parts.push('<circle cx="50" cy="60" r="57" fill="' + c.bg + '"/>');
    parts.push('<circle cx="50" cy="60" r="57" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7"/>');
    parts.push('<g class="qa-outfit" data-part="outfit-' + av.o + '">' + OUTFITS[av.o].draw(c) + '</g>');
    // 목
    parts.push('<rect x="44" y="72" width="12" height="12" rx="5" fill="' + c.skinShade + '"/>');
    // 머리
    parts.push('<circle cx="50" cy="54" r="26" fill="' + c.skin + '" stroke="#00000022" stroke-width="1.5"/>');
    // 귀
    parts.push('<circle cx="24" cy="56" r="5" fill="' + c.skin + '"/><circle cx="76" cy="56" r="5" fill="' + c.skin + '"/>');
    parts.push('<g class="qa-face" data-part="face-' + av.f + '">' + FACES[av.f].draw(c) + '</g>');
    parts.push('<g class="qa-hat" data-part="hat-' + av.h + '">' + HATS[av.h].draw(c) + '</g>');
    return '<svg class="qa-svg" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="인형 아바타" data-face="' + av.f + '" data-hat="' + av.h + '" data-outfit="' + av.o + '" data-color="' + av.c + '">' + parts.join('') + '</svg>';
  }

  function shortName(name) {
    var chars = Array.from(String(name == null ? '' : name).trim());
    return chars.slice(0, 2).join('') || '?';
  }

  /* html(avatar, { size: 44, badge: '지우', cls: '' }) → 아바타 + 머리 위 2글자 배지 */
  function html(a, opts) {
    var o = opts || {};
    var size = Math.max(16, Math.round(Number(o.size) || 44));
    var h = Math.round(size * 1.2);
    var cls = 'qa' + (o.cls ? ' ' + o.cls : '');
    var badge = (o.badge != null && o.badge !== '') ? '<span class="qa-badge">' + esc(o.badge) + '</span>' : '';
    return '<span class="' + cls + '" style="width:' + size + 'px;height:' + h + 'px">' + svg(a) + badge + '</span>';
  }

  function skinOf(a) { return COLORS[normalizeAvatar(a).c].skin; }
  function clothOf(a) { return COLORS[normalizeAvatar(a).c].cloth; }
  function bgOf(a) { return COLORS[normalizeAvatar(a).c].bg; }

  global.QuizkizAvatars = {
    COLORS: COLORS, FACES: FACES, HATS: HATS, OUTFITS: OUTFITS,
    counts: { faces: FACE_COUNT, hats: HAT_COUNT, outfits: OUTFIT_COUNT, colors: COLOR_COUNT },
    total: FACE_COUNT * HAT_COUNT * OUTFIT_COUNT,
    normalizeAvatar: normalizeAvatar,
    randomAvatar: randomAvatar,
    svg: svg,
    html: html,
    shortName: shortName,
    skinOf: skinOf,
    clothOf: clothOf,
    bgOf: bgOf
  };
})(window);
