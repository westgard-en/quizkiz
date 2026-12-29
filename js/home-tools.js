'use strict';
/* v2.5.0: 미니게임 테스트 · 아바타 미리보기 (교사 홈 도구)
   v3.1.0: 교사 홈이 사이드바 + 모듈러 카드 대시보드로 바뀌면서
            '홈' 화면의 모듈 카드가 부르는 도구 함수(window.QKHomeTools)만 남겼어요. */
(function () {
  function overlay(html) {
    const el = document.createElement('div');
    el.className = 'tool-back';
    el.innerHTML = '<button type="button" class="btn ghost" data-t="close">끝내기</button>' + html;
    document.body.appendChild(el);
    return el;
  }

  function openMiniTest() {
    if (T.pin) { toast('열려 있는 방을 먼저 닫아 주세요.'); return; }
    const testGames = (typeof qkAllGames === 'function') ? qkAllGames() : QK_GAMES;
    const el = overlay(testGames.map(function (x) { return '<button type="button" class="btn soft" data-t="' + x.id + '">' + x.emoji + ' ' + x.name + '</button>'; }).join('') + '<button type="button" class="btn ghost" data-t="again">다시</button><p>통과한 게임만 실전 투입</p>');
    const root = $('#student-root'), mark = document.createComment('student-root');
    const saved = { room: S.room, pid: S.playerId, set: adapter.set, avatar: S.avatar, name: S.name };
    let last = QK_GAMES[0].id;
    let testCtl = null, testHost = null;
    root.replaceWith(mark); el.appendChild(root);
    adapter.set = async function () {}; // 테스트 결과는 저장하지 않아요
    const stopTestGame = function () {
      if (testCtl) { try { testCtl.destroy(); } catch (e) {} testCtl = null; }
      if (testHost && testHost.parentNode) testHost.parentNode.removeChild(testHost);
      testHost = null;
    };
    const run = function (kind) {
      last = kind; stopTestGame(); stopStudentMiniGames(); S.miniDoneKey = null; S.playerId = 'test';
      const avMod = AV();
      S.avatar = (avMod && avMod.randomAvatar) ? avMod.randomAvatar() : null; S.name = '테스트';
      const tg = (typeof qkTestGame === 'function') ? qkTestGame(kind) : null;
      if (tg) { // v3.1.1: 테스트 창 전용 미니게임 — 한 줄 팡 onFinish(score, stats) · v3.1.2 스톱워치 타이밍!(retro-stopwatch) onFinish(result)
        root.innerHTML = ''; // v3.1.2: 앞서 열었던 실전 미니게임(똥피하기·가시) DOM 정리
        testHost = document.createElement('div');
        testHost.className = 'lp-test-host';
        testHost.style.cssText = 'width:100%;height:calc(100vh - 120px);min-height:440px;max-width:760px;margin:8px auto 0;text-align:left;';
        el.insertBefore(testHost, root);
        const isStopwatch = tg.id === 'retro-stopwatch';
        testCtl = tg.start(testHost, { durationMs: tg.durationMs || 10000, onFinish: function (a, b) {
          if (isStopwatch) window.__qkRetroStopwatchLast = a; // { score, deltaMs, absDeltaMs, elapsedMs, targetMs, tier, ... }
          else window.__qkLinePangLast = { score: a, stats: b };
        } });
        return;
      }
      const now = Date.now(), game = qkGame(kind);
      const meta = { state: 'minigame', freePersonal: true, miniKind: game.kind, miniMode: game.mode, miniSeed: now, miniStartedAt: now, miniEndsAt: now + 8000 };
      S.room = { meta: meta, players: {}, quiz: {} };
      const prevBanner = window.__qkNoMiniBanner;
      window.__qkNoMiniBanner = true;
      try {
        game.start(S.room, meta, {}, 0, 'test' + now);
      } finally { window.__qkNoMiniBanner = prevBanner; }
    };
    el.addEventListener('click', function (e) {
      const t = e.target.dataset.t;
      if (QK_GAMES.some(function (x) { return x.id === t; }) || (typeof qkTestGame === 'function' && qkTestGame(t))) run(t);
      else if (t === 'again') run(last);
      else if (t === 'close') {
        stopTestGame(); stopStudentMiniGames(); root.innerHTML = ''; mark.replaceWith(root); el.remove();
        adapter.set = saved.set; S.room = saved.room; S.playerId = saved.pid; S.avatar = saved.avatar; S.name = saved.name; S.miniDoneKey = null;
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

  window.QKHomeTools = { openMiniTest: openMiniTest, openAvatarPreview: openAvatarPreview };
})();
