'use strict';
/* v2.5.0: 미니게임 테스트 · 아바타 미리보기 (교사 홈 도구)
   v3.1.0: 교사 홈이 사이드바 + 모듈러 카드 대시보드로 바뀌면서
            '홈' 화면의 모듈 카드가 부르는 도구 함수(window.QKHomeTools)만 남겼어요.
   v3.2.0: 🎮 미니게임 테스트 — registry.js 4종(똥피하기 · 가시를 피해서 · 한 줄 팡! · 스톱워치 타이밍!)
            에 오락실 전체 · 게임별 🔗 링크 복사 / 📲 QR 버튼 추가(기존 QR 유틸 재사용). */
(function () {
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

  function openMiniTest() {
    if (T.pin) { toast('열려 있는 방을 먼저 닫아 주세요.'); return; }
    const testGames = (typeof qkAllGames === 'function') ? qkAllGames() : QK_GAMES;
    const rows = testGames.map(function (x) {
      return '<div class="mg-test-row" data-mg-row="' + esc(x.id) + '">' +
        '<button type="button" class="btn soft mg-test-play" data-t="' + esc(x.id) + '">' + x.emoji + ' ' + esc(x.name) + '</button>' +
        '<button type="button" class="btn ghost sm" data-t-link="' + esc(x.id) + '" title="오락실 링크 복사" aria-label="' + esc(x.name) + ' 링크 복사">🔗 링크 복사</button>' +
        '<button type="button" class="btn ghost sm" data-t-qr="' + esc(x.id) + '" title="QR 코드" aria-label="' + esc(x.name) + ' QR">📲 QR</button>' +
        '</div>';
    }).join('');
    const el = overlay(
      '<div class="mg-test-head"><h2>🎮 미니게임 테스트</h2><p class="hint">게임을 눌러 바로 해 보고, 🔗 링크 복사·📲 QR 로 아이들에게 공유 오락실을 보내요.</p>' +
      '<div class="mg-test-arcade">' +
      '<button type="button" class="btn primary sm" data-t-link="arcade">🔗 오락실 전체 링크 복사</button>' +
      '<button type="button" class="btn soft sm" data-t-qr="arcade">📲 오락실 전체 QR</button>' +
      '</div></div>' +
      '<div class="mg-test-list">' + rows + '</div>' +
      '<div class="mg-test-tools"><button type="button" class="btn ghost" data-t="again">다시</button></div>' +
      '<p class="hint">링크를 받은 아이들은 로그인 없이 오락실(?game=arcade)에서 바로 놀 수 있어요 · 통과한 게임만 실전 투입</p>' +
      '<div class="tool-qr-box" id="tool-qr-box" hidden></div>');
    const qrBox = el.querySelector('#tool-qr-box');
    const showQr = function (gameId) {
      if (!qrBox) return;
      const g = (typeof qkGameExact === 'function') ? qkGameExact(gameId) : null;
      const title = gameId === 'arcade' ? '🎮 오락실 전체' : ((g ? g.emoji + ' ' : '') + (g ? g.name : gameId));
      const url = arcadeUrlFor(gameId === 'arcade' ? 'arcade' : gameId);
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
    let last = QK_GAMES[0].id;
    let testCtl = null, testHost = null;
    root.replaceWith(mark); el.appendChild(root);
    adapter.set = async function () {}; // 테스트 결과는 저장하지 않아요
    const stopTestGame = function () {
      if (testCtl) { try { testCtl.destroy(); } catch (e) {} testCtl = null; }
      if (S.miniCtl) { try { if (S.miniCtl.ctl && S.miniCtl.ctl.destroy) S.miniCtl.ctl.destroy(); } catch (e) {} S.miniCtl = null; }
      if (testHost && testHost.parentNode) testHost.parentNode.removeChild(testHost);
      testHost = null;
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
        el.insertBefore(testHost, root);
        const isStopwatch = g.id === 'retro-stopwatch';
        const options = { durationMs: g.soloMs || 10000, onFinish: function (a, b) {
          if (isStopwatch) window.__qkRetroStopwatchLast = a; // { score, deltaMs, absDeltaMs, elapsedMs, targetMs, tier, ... }
          else window.__qkLinePangLast = { score: a, stats: b };
        } };
        testCtl = (typeof qkStartSoloGame === 'function') ? qkStartSoloGame(g.id, testHost, options) : null;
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
    };
    el.addEventListener('click', function (e) {
      const link = e.target.closest('[data-t-link]');
      if (link) { copyText(arcadeUrlFor(link.dataset.tLink), '🔗 오락실 링크를 복사했어요!'); return; }
      const qr = e.target.closest('[data-t-qr]');
      if (qr) { showQr(qr.dataset.tQr); audio.sfx('pop'); return; }
      const copy = e.target.closest('[data-t-copy]');
      if (copy) { copyText(copy.dataset.tCopy, '🔗 오락실 링크를 복사했어요!'); return; }
      if (e.target.closest('[data-t-qrclose]')) { if (qrBox) qrBox.hidden = true; return; }
      const btn = e.target.closest('[data-t]');
      const t = btn ? btn.dataset.t : '';
      if (testGames.some(function (x) { return x.id === t; })) run(t);
      else if (t === 'again') run(last);
      else if (t === 'close') {
        stopTestGame(); stopStudentMiniGames(); root.innerHTML = ''; mark.replaceWith(root); el.remove();
        adapter.set = saved.set; S.room = saved.room; S.playerId = saved.pid; S.avatar = saved.avatar; S.name = saved.name; S.pin = saved.pin; S.miniDoneKey = null; S.miniLocal = null;
      }
    });
  }

  function openAvatarPreview() {
    const el = overlay('<button type="button" class="btn soft" data-t="roll">🎲 다른 아바타</button><div id="av-show"></div>');
    const roll = function () { el.querySelector('#av-show').innerHTML = avatarBadgeHTML(AV().randomFullAvatar(Math.random), '', 240); };
    roll();
    el.onclick = function (e) {
      if (e.target.dataset.t === 'roll') roll();
      else if (e.target.dataset.t === 'close') el.remove();
    };
  }

  window.QKHomeTools = { openMiniTest: openMiniTest, openAvatarPreview: openAvatarPreview, arcadeUrlFor: arcadeUrlFor };
})();
