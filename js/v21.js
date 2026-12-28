'use strict';
/* v2.1 (#7): 게임 끝내기 · 정답 피드백 · 뒤로가기 보호 */
function answerFlash(ok) {
  const el = document.createElement('div');
  el.className = 'ans-flash ' + (ok ? 'ok' : 'no');
  el.textContent = ok ? '⭕ 정답!' : '❌ 틀렸어요!';
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 1100);
}
document.addEventListener('click', function (e) {
  if (e.target.closest('#btn-rc-end') && window.confirm('게임을 끝내고 결과를 볼까요?')) finishChaseGame();
});
(function () {
  const stack = [];
  let armed = false, backing = false;
  const show = window.showScreen;
  window.showScreen = function (name) {
    if (!backing && currentScreen && name !== currentScreen) stack.push(currentScreen);
    show(name);
  };
  const arm = function () { if (!armed) { history.pushState({ qk: 1 }, ''); armed = true; } };
  document.addEventListener('pointerdown', arm, true);
  const live = function () {
    if (currentScreen === 'solo') return true;
    if (currentScreen === 'student') return S.phase === 'in';
    return currentScreen === 'teacher' && !!(T.room && T.room.meta && T.room.meta.state !== 'podium');
  };
  window.addEventListener('popstate', function () {
    if (!armed) return;
    armed = false;
    if (live()) {
      if (window.confirm('진행 중인 수업(게임)을 나갈까요?')) location.assign(location.pathname);
      else arm();
      return;
    }
    const prev = stack.pop();
    if (!prev) { history.back(); return; }
    backing = true; window.showScreen(prev); backing = false;
    arm();
  });
})();
