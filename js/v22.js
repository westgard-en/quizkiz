'use strict';
/* v2.2 (#8, #7b-8): 강퇴 · 반복 모드 다시 풀기
   v3.1.0: 퀴즈런에서 로봇 추격·잡힘 로직을 제거해 0.1초 로봇 접촉 감시를 삭제했어요. */

// 2) 내보내기: 기록을 지우므로 다시 들어오면 0점 (같은 방 번호 재접속은 허용)
async function kickPlayer(pid) {
  const p = ((T.room && T.room.players) || {})[pid];
  if (!p || !window.confirm(p.name + ' 학생을 내보낼까요? 다시 들어오면 0점부터 시작해요.')) return;
  try {
    await adapter.update(T.pin, 'meta', { kickedId: pid, updatedAt: Date.now() });
    await adapter.remove(T.pin, 'players/' + pid);
  } catch (e) { console.error(e); toast('내보내지 못했어요.'); }
}
(function () {
  const btn = document.createElement('button'), list = document.createElement('div');
  btn.type = 'button'; btn.id = 'btn-kick'; btn.textContent = '👥 내보내기'; btn.hidden = true;
  list.id = 'kick-list'; list.hidden = true;
  document.body.append(btn, list);
  const draw = function () {
    list.innerHTML = Object.values((T.room && T.room.players) || {}).map(function (p) {
      return '<button type="button" data-kick="' + esc(p.id) + '">' + esc(p.name) + ' ✕</button>';
    }).join('') || '참가자가 없어요';
  };
  btn.onclick = function () { list.hidden = !list.hidden; draw(); };
  list.onclick = async function (e) {
    const b = e.target.closest('[data-kick]');
    if (b) { await kickPlayer(b.dataset.kick); draw(); }
  };
  setInterval(function () {
    btn.hidden = !(currentScreen === 'teacher' && T.pin && T.room);
    if (btn.hidden) list.hidden = true;
  }, 300);
})();

// 3) 반복 모드 다시 풀기: 이전 최고 점수는 bestScore 에 남겨요
async function practiceRetry() {
  const P = S.practice;
  const me = ((S.room && S.room.players) || {})[S.playerId] || {};
  if (!P) return;
  try {
    await adapter.update(S.pin, 'players/' + S.playerId, { bestScore: Math.max(Number(me.bestScore) || 0, P.score, Number(me.score) || 0), score: 0, correctCount: 0, answers: null });
    for (let i = 0; i < P.questions.length; i++) await adapter.remove(S.pin, 'answers/' + i + '/' + S.playerId);
  } catch (e) { console.error(e); toast('다시 시작하지 못했어요.'); return; }
  if (me.answers) delete me.answers;
  if (S.room.answers) Object.values(S.room.answers).forEach(function (a) { if (a) delete a[S.playerId]; });
  S.practice = null;
  handleStudentPracticeRoom(S.room);
}
document.addEventListener('click', function (e) {
  if (e.target.closest('#btn-practice-retry')) practiceRetry();
});
document.addEventListener('contextmenu', function (e) {
  if (e.target.closest('.dd-stage')) e.preventDefault();
});
