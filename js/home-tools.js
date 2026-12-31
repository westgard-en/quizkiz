'use strict';
/* v2.5.0: 미니게임 테스트 · 아바타 미리보기 (교사 홈 도구)
   v3.1.0: 교사 홈이 사이드바 + 모듈러 카드 대시보드로 바뀌면서
            '홈' 화면의 모듈 카드가 부르는 도구 함수(window.QKHomeTools)만 남겼어요.
   v3.2.0: 🎮 미니게임 테스트 — registry.js 4종(똥피하기 · 가시를 피해서 · 한 줄 팡! · 스톱워치 타이밍!)
            에 오락실 전체 · 게임별 🔗 링크 복사 / 📲 QR 버튼 추가(기존 QR 유틸 재사용).
   v3.2.1: 🎮 미니게임 테스트 — 개별 게임 링크 복사·QR 버튼 삭제(오락실 전체 1줄만 유지),
            게임 선택 4종 2×2 컴팩트 그리드 + 다시·끝내기, 게임을 누르면 즉시 게임 화면이
            뷰포트 안에 보이게 헤더·그리드를 접고 자동 스크롤(scrollIntoView).
          🐾 아바타 미리보기 — 7동물 · 35종 전체 갤러리(판다·나무늘보 포함) 추가.
   v3.2.2: 🐾 아바타 미리보기 — 11동물 · 55종 전체 갤러리(카피바라·아홀로틀·펭귄·여우 20종 추가).
   v3.3.0: 🐾 아바타 미리보기 — 16동물 · 80종 전체 갤러리(장수풍뎅이·물범·호랑이·사막비개구리·상어 25종 추가).
   v3.2.3: 🎮 미니게임 테스트 — 🧺 과일가게 주문!(fruit-shop) 추가(registry.js 자동 목록 · onFinish → window.__qkFruitShopLast).
   v3.3.1: 🎮 미니게임 테스트 — 신규 5종(쓱싹 빨래 분류! · 아슬아슬 버거 쌓기! · 팝콘 팡팡! · 하나만 다른 그림! · 떨어지는 자 잡기!) 자동 추가
            (registry.js QK_GAMES 10종 · onFinish(score, stats) → window.__qkSoloLast + 게임별 __qk<Name>Last).
   v3.3.2: 🎮 미니게임 테스트 상단 바 3버튼(🕹️ 오락실 바로가기 · 🔗 링크 복사 · 📲 QR) — 모바일 390px 한 줄
            (짧은 라벨 · ?game=arcade 새 탭). 똥피하기 → 🐻 폭신곰 연어 캐치!(bear-salmon) 자동 반영. */
(function () {
  /* v3.3.1: 컨테이너형 게임 onFinish 결과를 남기는 전역 이름 (게임별 1개 + 공통 __qkSoloLast) */
  const SOLO_LAST_KEYS = {
    'line-pang': '__qkLinePangLast', 'fruit-shop': '__qkFruitShopLast',
    'laundry-sort': '__qkLaundrySortLast', 'burger-stack': '__qkBurgerStackLast', 'popcorn-pop': '__qkPopcornPopLast',
    'odd-sticker': '__qkOddStickerLast', 'ruler-catch': '__qkRulerCatchLast',
    /* v3.5.0: ID-004 ~ ID-013 중 8종 (v3.6.0: 연잎 퐁당!·딩동 순서 기억! 삭제) */
    'balloon-order': '__qkBalloonOrderLast', 'marble-count': '__qkMarbleCountLast',
    'shadow-match': '__qkShadowMatchLast', 'paper-slice': '__qkPaperSliceLast',
    'mini-pair': '__qkMiniPairLast', 'magnet-tilt': '__qkMagnetTiltLast', 'shell-shuffle': '__qkShellShuffleLast',
    'rps-flash': '__qkRpsFlashLast',
    /* v3.6.0: ID-014 ~ ID-021 신규 8종 */
    'pipe-turn': '__qkPipeTurnLast', 'wood-chop': '__qkWoodChopLast', 'mole-bonk': '__qkMoleBonkLast', 'color-mix': '__qkColorMixLast', 'cake-pin': '__qkCakePinLast',
    /* v3.8.0: ID-022 ~ ID-029 중 4종 유지 (v3.10.0: 면발·계란·버블랩·얼음 썰매 삭제) */
    'croc-tooth': '__qkCrocToothLast', 'fly-swat': '__qkFlySwatLast', 'soap-bubble': '__qkSoapBubbleLast', 'paper-toss': '__qkPaperTossLast',
    /* v3.10.0: ID-031 ~ ID-035 신규 5종 */
    'tissue-wipe': '__qkTissueWipeLast', 'sneaky-bone': '__qkSneakyBoneLast', 'frame-level': '__qkFrameLevelLast',
    'fuse-blow': '__qkFuseBlowLast', 'cat-umbrella': '__qkCatUmbrellaLast',
  };
  function overlay(html) {
    const el = document.createElement('div');
    el.className = 'tool-back';
    el.innerHTML = '<button type="button" class="btn ghost" data-t="close">끝내기</button>' + html;
    document.body.appendChild(el);
    return el;
  }

  function arcadeUrlFor(gameId) {
    if (window.QKArcade && typeof window.QKArcade.urlFor === 'function') return window.QKArcade.urlFor(gameId);
    try {
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('game', gameId || 'arcade');
      return url.toString();
    } catch (e) { return location.href.split('?')[0] + '?game=' + (gameId || 'arcade'); }
  }
  function qrSrcFor(url) {
    if (typeof soloQrImageSrc === 'function') return soloQrImageSrc(url);
    return 'https://api.qrserver.com/v1/create-qr-code/?size=560x560&margin=12&data=' + encodeURIComponent(url);
  }

  /* ── 🎮 미니게임 테스트 (v3.2.1: 2×2 컴팩트 · 오락실 전체 링크/QR 1줄 · 자동 스크롤) ── */
  function openMiniTest() {
    if (T.pin) { toast('열려 있는 방을 먼저 닫아 주세요.'); return; }
    const testGames = (typeof qkAllGames === 'function') ? qkAllGames() : QK_GAMES;
    const el = document.createElement('div');
    el.className = 'tool-back mg-test';
    el.innerHTML =
      '<div class="mg-test-head">' +
        '<h2>🎮 미니게임 테스트</h2>' +
        '<div class="mg-test-arcade" role="group" aria-label="공유 오락실">' +
          '<button type="button" class="btn primary sm" data-t-open-arcade title="공유 오락실(?game=arcade) 새 탭으로 열기">🕹️ 오락실</button>' +
          '<button type="button" class="btn soft sm" data-t-link="arcade" title="공유 오락실 전체 링크 복사">🔗 링크 복사</button>' +
          '<button type="button" class="btn soft sm" data-t-qr="arcade" title="공유 오락실 전체 QR">📲 QR</button>' +
        '</div>' +
      '</div>' +
      '<div class="mg-test-grid" role="group" aria-label="미니게임 선택">' +
        testGames.map(function (x) {
          return '<button type="button" class="btn soft mg-test-play" data-t="' + esc(x.id) + '">' + x.emoji + ' ' + esc(x.name) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="mg-test-tools">' +
        '<button type="button" class="btn ghost mg-menu-btn" data-t="menu">🎮 게임 선택</button>' +
        '<button type="button" class="btn ghost" data-t="again">🔁 다시</button>' +
        '<button type="button" class="btn ghost" data-t="close">끝내기</button>' +
      '</div>' +
      '<div class="mg-test-stage" id="mg-test-stage"></div>' +
      '<div class="tool-qr-box" id="tool-qr-box" hidden></div>' +
      '<p class="hint mg-test-note">링크를 받은 아이들은 로그인 없이 오락실(?game=arcade)에서 바로 놀 수 있어요 · 통과한 게임만 실전 투입</p>';
    document.body.appendChild(el);

    const qrBox = el.querySelector('#tool-qr-box');
    const showQr = function () {
      if (!qrBox) return;
      const title = '🎮 오락실 전체';
      const url = arcadeUrlFor('arcade');
      qrBox.hidden = false;
      qrBox.innerHTML = '<div class="tool-qr-head"><b>📲 ' + esc(title) + ' QR</b><button type="button" class="qr-x" data-t-qrclose aria-label="QR 닫기">✕</button></div>' +
        '<div class="qr-wrap"><img class="qr-img" id="tool-qr-img" src="' + esc(qrSrcFor(url)) + '" alt="' + esc(title) + ' QR 코드" width="220" height="220">' +
        '<div class="qr-fallback" id="tool-qr-fallback" hidden>📷 QR을 불러오지 못했어요.<br>아래 [링크 복사]로 보내 주세요.</div></div>' +
        '<div class="qr-url-row"><input class="join-url-input" id="tool-qr-url" readonly value="' + esc(url) + '" aria-label="오락실 링크">' +
        '<button type="button" class="btn primary sm" data-t-copy="' + esc(url) + '">📋 링크 복사</button></div>';
      const img = qrBox.querySelector('#tool-qr-img');
      if (img) img.addEventListener('error', function () {
        img.classList.add('failed');
        const fb = qrBox.querySelector('#tool-qr-fallback'); if (fb) fb.hidden = false;
      });
    };

    const root = $('#student-root'), mark = document.createComment('student-root');
    const saved = { room: S.room, pid: S.playerId, set: adapter.set, avatar: S.avatar, name: S.name, pin: S.pin };
    let last = null;
    let testCtl = null, testHost = null;
    root.replaceWith(mark);
    const stage = el.querySelector('#mg-test-stage');
    stage.appendChild(root);
    adapter.set = async function () {}; // 테스트 결과는 저장하지 않아요
    const stopTestGame = function () {
      if (testCtl) { try { testCtl.destroy(); } catch (e) {} testCtl = null; }
      if (S.miniCtl) { try { if (S.miniCtl.ctl && S.miniCtl.ctl.destroy) S.miniCtl.ctl.destroy(); } catch (e) {} S.miniCtl = null; }
      if (testHost && testHost.parentNode) testHost.parentNode.removeChild(testHost);
      testHost = null;
    };
    const focusStage = function () {
      el.classList.add('mg-playing'); // 헤더·게임 선택 그리드를 접어 게임이 화면에 바로 보이게
      if (qrBox) qrBox.hidden = true;
      requestAnimationFrame(function () {
        try { stage.scrollIntoView({ block: 'start' }); } catch (e) {}
        if (stage.offsetTop != null) el.scrollTop = Math.max(0, stage.offsetTop - 6);
      });
    };
    const quitGame = function () {
      stopTestGame(); stopStudentMiniGames();
      root.innerHTML = '';
      S.miniDoneKey = null; S.miniLocal = null;
      el.classList.remove('mg-playing');
      el.scrollTop = 0;
    };
    const run = function (kind) {
      last = kind; stopTestGame(); stopStudentMiniGames(); S.miniDoneKey = null; S.playerId = 'test'; S.pin = null;
      const avMod = AV();
      S.avatar = (avMod && avMod.randomAvatar) ? avMod.randomAvatar() : null; S.name = '테스트';
      const g = (typeof qkGameExact === 'function') ? qkGameExact(kind) : null;
      if (g && typeof g.startSolo === 'function') { // 컨테이너형 미니게임(한 줄 팡! · 스톱워치 타이밍!)
        root.innerHTML = ''; // 앞서 열었던 실전 미니게임(똥피하기·가시) DOM 정리
        testHost = document.createElement('div');
        testHost.className = 'lp-test-host';
        testHost.style.cssText = 'width:100%;height:calc(100vh - 120px);min-height:440px;max-width:760px;margin:8px auto 0;text-align:left;';
        root.parentNode.insertBefore(testHost, root);
        const options = { durationMs: g.soloMs || 10000, onFinish: function (a, b) {
          if (g.id === 'retro-stopwatch') { window.__qkRetroStopwatchLast = a; return; } // { score, deltaMs, absDeltaMs, elapsedMs, targetMs, tier, ... }
          window.__qkSoloLast = { gameId: g.id, score: a, stats: b }; // v3.3.1: 모든 컨테이너형 게임 공통 기록
          const k = SOLO_LAST_KEYS[g.id];
          if (k) window[k] = { score: a, stats: b }; // 게임별 기록 (예: __qkLaundrySortLast)
        } };
        testCtl = (typeof qkStartSoloGame === 'function') ? qkStartSoloGame(g.id, testHost, options) : null;
        focusStage();
        return;
      }
      const now = Date.now(), game = qkGame(kind);
      root.innerHTML = '';
      const meta = { state: 'minigame', freePersonal: true, miniKind: game.miniKind, miniMode: game.mode, miniSeed: now, miniStartedAt: now, miniEndsAt: now + 8000, miniKey: 'test' + now };
      S.room = { meta: meta, players: {}, quiz: {} };
      const prevBanner = window.__qkNoMiniBanner;
      window.__qkNoMiniBanner = true;
      try {
        if (typeof qkStartRoomGame === 'function') qkStartRoomGame(game.id, S.room, meta, {}, 0, 'test' + now, { durationMs: 8000 });
        else game.startRoom(S.room, meta, {}, 0, 'test' + now);
      } finally { window.__qkNoMiniBanner = prevBanner; }
      focusStage();
    };
    el.addEventListener('click', function (e) {
      const goArcade = e.target.closest('[data-t-open-arcade]');
      if (goArcade) { audio.sfx('pop'); const u = arcadeUrlFor('arcade'); const w = window.open(u, '_blank'); if (!w) location.href = u; return; }
      const link = e.target.closest('[data-t-link]');
      if (link) { copyText(arcadeUrlFor('arcade'), '🔗 오락실 링크를 복사했어요!'); return; }
      const qr = e.target.closest('[data-t-qr]');
      if (qr) { showQr(); audio.sfx('pop'); return; }
      const copy = e.target.closest('[data-t-copy]');
      if (copy) { copyText(copy.dataset.tCopy, '🔗 오락실 링크를 복사했어요!'); return; }
      if (e.target.closest('[data-t-qrclose]')) { if (qrBox) qrBox.hidden = true; return; }
      const btn = e.target.closest('[data-t]');
      const t = btn ? btn.dataset.t : '';
      if (testGames.some(function (x) { return x.id === t; })) { audio.sfx('pop'); run(t); }
      else if (t === 'again') { if (last) { audio.sfx('pop'); run(last); } }
      else if (t === 'menu') { quitGame(); }
      else if (t === 'close') {
        stopTestGame(); stopStudentMiniGames(); root.innerHTML = ''; mark.replaceWith(root); el.remove();
        adapter.set = saved.set; S.room = saved.room; S.playerId = saved.pid; S.avatar = saved.avatar; S.name = saved.name; S.pin = saved.pin; S.miniDoneKey = null; S.miniLocal = null;
      }
    });
  }

  /* ── 🐾 아바타 미리보기 (v3.2.2: 11동물 · 55종 → v3.3.0: 16동물 · 80종 전체 갤러리) ── */
  function openAvatarPreview() {
    const el = overlay(
      '<div class="av-prev-head"><h2>🐾 아바타 미리보기</h2>' +
      '<button type="button" class="btn soft" data-t="roll">🎲 다른 아바타</button></div>' +
      '<div id="av-show"></div>' +
      '<div class="av-prev-all-head" id="av-prev-all-head"></div>' +
      '<div class="av-gallery" id="av-gallery"><p class="hint">아바타 목록을 불러오는 중…</p></div>');
    const roll = function () { el.querySelector('#av-show').innerHTML = avatarBadgeHTML(AV().randomFullAvatar(Math.random), '', 240); };
    roll();
    const renderGallery = function () {
      const mod = AV();
      const gal = el.querySelector('#av-gallery'), head = el.querySelector('#av-prev-all-head');
      if (!gal || !mod || typeof mod.list !== 'function') return;
      const list = mod.list(), animals = mod.animals();
      if (head) head.innerHTML = '<b>v3 동물 아바타 ' + list.length + '종</b> <span>· ' + animals.length + '동물 전체</span>';
      gal.innerHTML = animals.map(function (an) {
        const items = list.filter(function (a) { return a.animal === an; });
        return '<section class="av-g-row" data-av-animal="' + esc(an) + '" data-av-count="' + items.length + '">' +
          '<h4 class="av-g-title">' + esc(mod.animalName ? mod.animalName(an) : an) + ' <small>' + items.length + '종</small></h4>' +
          '<div class="av-g-items">' + items.map(function (a) {
            return '<figure class="av-g-item" data-av-id="' + esc(a.id) + '">' + mod.html('v3:' + a.id, { size: 64 }) + '<figcaption>' + esc(a.name) + '</figcaption></figure>';
          }).join('') + '</div></section>';
      }).join('');
    };
    renderGallery();
    if (window.quizkizAvatarV3 && typeof window.quizkizAvatarV3.then === 'function') window.quizkizAvatarV3.then(renderGallery);
    el.onclick = function (e) {
      if (e.target.dataset.t === 'roll') roll();
      else if (e.target.dataset.t === 'close') el.remove();
    };
  }

  window.QKHomeTools = { openMiniTest: openMiniTest, openAvatarPreview: openAvatarPreview, arcadeUrlFor: arcadeUrlFor };
})();
