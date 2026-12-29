'use strict';
/* v2.1 (#7): 게임 끝내기 · 정답 피드백 · 뒤로가기 보호
   v3.1.0: 퀴즈런 오답 피드백 — detail(정답)을 넘기면 정답을 함께 1.5초 보여 줘요 */
function answerFlash(ok, detail) {
  const el = document.createElement('div');
  const hasDetail = !!detail;
  el.className = 'ans-flash ' + (ok ? 'ok' : 'no') + (hasDetail ? ' has-detail' : '');
  el.innerHTML = '<span class="af-main">' + (ok ? '⭕ 정답!' : '❌ 틀렸어요!') + '</span>' +
    (hasDetail ? '<span class="af-detail">' + esc(detail) + '</span>' : '');
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, hasDetail ? 1500 : 1100);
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

/* v2.1: 수업·게임 진행 중 교사 강제 종료(방 닫기) */
(function () {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'btn-force-close'; btn.textContent = '⏹ 방 닫기'; btn.hidden = true;
  document.body.appendChild(btn);
  const running = function () {
    const state = T.room && T.room.meta && T.room.meta.state;
    return currentScreen === 'teacher' && !!T.pin && !!state && state !== 'lobby' && state !== 'podium'; // 대기실·결과 화면엔 이미 버튼이 있어요
  };
  btn.onclick = async function () {
    const ok = await confirmDialog({ title: '지금 강제 종료할까요?', message: '결과 화면 없이 방이 바로 닫히고, 학생 화면도 함께 닫혀요.', okText: '방 닫기', cancelText: '계속하기' });
    if (!ok) return;
    await closeTeacherRoom();
    goHome();
  };
  setInterval(function () { btn.hidden = !running(); }, 300);
})();
