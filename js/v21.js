'use strict';
/* v2.1 (#7): 게임 끝내기 · 정답 피드백 · 뒤로가기 보호
   v3.1.0: 퀴즈런 오답 피드백 — detail(정답)을 넘기면 정답을 함께 1.5초 보여 줘요
   v3.10.4: 교사 화면 뒤로가기 방어 강화 — 방이 열려 있으면 첫 클릭을 기다리지 않고 즉시 history 방어막 장착 +
            새로고침/탭 닫기(beforeunload) 경고 + localStorage 에 진행 중인 방 PIN 임시 저장(4시간) →
            홈 상단 「↩️ 진행 중인 방(PIN) 이어서 하기」 복구 버튼 */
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
/* v3.10.6: 교사 뒤로가기 방어 강화 — #room 해시 병행(모바일 크롬·네이버앱 History Manipulation Intervention 완화) +
            뒤로가기 확인은 window.confirm() 대신 앱 내부 confirmDialog 모달 사용 */
(function () {
  const stack = [];
  let armed = false, backing = false, asking = false, leaving = false;
  const show = window.showScreen;
  const ROOM_HASH = '#room';
  const live = function () {
    if (currentScreen === 'solo') return true;
    if (currentScreen === 'student') return S.phase === 'in';
    return currentScreen === 'teacher' && !!(T.room && T.room.meta && T.room.meta.state !== 'podium');
  };
  const roomURL = function (on) { return location.pathname + location.search + (on ? ROOM_HASH : ''); };
  const hasRoomHash = function () { return location.hash === ROOM_HASH; };
  const arm = function () {
    if (armed) return;
    try { history.pushState({ qk: 1, room: live() ? 1 : 0 }, '', roomURL(live())); } catch (e) {}
    armed = true;
  };
  const armIfLive = function () { if (live() && !armed) arm(); };
  const clearHash = function () {
    // 수업이 끝났을 때 #room 표시만 정리 (히스토리 칸은 늘리지 않음)
    if (!live() && hasRoomHash()) { try { history.replaceState({ qk: 1 }, '', roomURL(false)); } catch (e) {} }
  };
  window.showScreen = function (name) {
    if (!backing && currentScreen && name !== currentScreen) stack.push(currentScreen);
    show(name);
    armIfLive();
    clearHash();
  };
  // v3.10.4: 첫 pointerdown 만 기다리지 않고, 방이 열려 있으면 즉시 방어막 장착 (클릭 전 뒤로가기로 네이버에 튕기던 버그 수정)
  document.addEventListener('pointerdown', arm, true);
  setInterval(function () { armIfLive(); clearHash(); }, 150);

  // v3.10.6: 진행 중 수업에서 뒤로가기 → 앱 내부 confirmDialog 모달로 확인
  const leaveLive = function () {
    leaving = true;   // beforeunload 경고를 다시 띄우지 않고 바로 나감
    try { location.replace(roomURL(false)); } catch (e) { location.assign(roomURL(false)); }
  };
  const guardBack = function () {
    if (!live()) return false;
    if (asking) return true;
    asking = true;
    const ask = (typeof confirmDialog === 'function')
      ? confirmDialog({ title: '진행 중인 수업(게임)을 나갈까요?', message: '지금 나가면 진행 중인 방에서 나오게 돼요. 계속 나갈까요?', okText: '나가기', cancelText: '계속하기' })
      : Promise.resolve(window.confirm('진행 중인 수업(게임)을 나갈까요?'));
    Promise.resolve(ask).then(function (ok) {
      asking = false;
      if (ok) { leaveLive(); return; }
      // 계속하기 — #room 해시 방어막을 다시 장착
      armed = false;
      arm();
    });
    return true;
  };
  window.addEventListener('popstate', function () {
    if (live() && (armed || hasRoomHash())) { armed = false; guardBack(); return; }
    if (!armed) return;
    armed = false;
    const prev = stack.pop();
    if (!prev) { history.back(); return; }
    backing = true; window.showScreen(prev); backing = false;
    arm();
  });
  // 일부 인앱 브라우저는 해시 변화만 hashchange 로 알려 줌 — #room 이 사라지면 함께 방어
  window.addEventListener('hashchange', function () {
    if (live() && !hasRoomHash() && !armed) guardBack();
  });
  // v3.10.4: 새로고침(F5) · 탭 닫기 경고
  window.addEventListener('beforeunload', function (e) {
    if (!live() || leaving) return undefined;
    e.preventDefault();
    e.returnValue = '수업이 진행 중이에요. 정말 나갈까요?';
    return e.returnValue;
  });
  window.QKBackGuard = { isLive: live, isArmed: function () { return armed; }, armIfLive: armIfLive, hasRoomHash: hasRoomHash };
})();

/* v3.10.4: 진행 중인 교사 방 복구 — localStorage 에 PIN 임시 저장(4시간) → 홈 상단 「이어서 하기」 버튼 */
(function () {
  const KEY = 'quizkiz.teacher.activeRoom.v1';
  const TTL = 4 * 60 * 60 * 1000;
  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!v || !v.pin || !v.hostId) return null;
      if (!v.at || (Date.now() - Number(v.at)) > TTL) { localStorage.removeItem(KEY); return null; }
      return v;
    } catch (e) { return null; }
  }
  function save(pin, hostId, title) {
    if (!pin) return;
    try { localStorage.setItem(KEY, JSON.stringify({ pin: String(pin), hostId: String(hostId || ''), title: String(title || ''), at: Date.now() })); } catch (e) {}
  }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  async function resume() {
    const v = read();
    if (!v) { toast('이어서 할 방이 없어요.'); return; }
    let room = null;
    try { room = await adapter.get(v.pin); } catch (e) {}
    if (!room || !room.meta || (v.hostId && room.meta.hostId !== v.hostId)) {
      clear(); toast('그 방은 이미 닫혔어요.'); goHome(); return;
    }
    if (room.meta.state === 'podium') { clear(); toast('이미 끝난 수업이에요.'); goHome(); return; }
    T.pin = v.pin; T.hostId = v.hostId; T.viewKey = ''; T.processed = {}; T.inFlight = new Set(); T.room = room;
    try { sessionStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify({ pin: v.pin, hostId: v.hostId })); } catch (e) {}
    subscribeTeacher();
    showScreen('teacher');
    const el = document.getElementById('df-resume-room'); if (el) el.remove();
    audio.unlock();
    toast('↩️ 진행 중인 방(PIN ' + v.pin + ')에 다시 들어왔어요.');
  }
  function decorate(root) {
    const host = root || document.getElementById('home-dashboard');
    if (!host) return;
    const old = document.getElementById('df-resume-room');
    if (old) old.remove();
    const v = read();
    if (!v) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'df-resume-room'; btn.className = 'resume-room-btn';
    btn.setAttribute('data-resume-pin', v.pin);
    btn.innerHTML = '<span class="rr-ico" aria-hidden="true">↩️</span><span class="rr-txt"><b>진행 중인 방(PIN ' + esc(v.pin) + ') 이어서 하기</b>' + (v.title ? '<small>' + esc(v.title) + '</small>' : '') + '</span><span class="rr-go">이어서 하기 →</span>';
    btn.addEventListener('click', resume);
    host.insertBefore(btn, host.firstChild);
  }
  window.QKResumeRoom = { KEY: KEY, TTL: TTL, read: read, save: save, clear: clear, resume: resume, decorate: decorate };
  window.qkSaveActiveTeacherRoom = save;
  window.qkClearActiveTeacherRoom = clear;
  window.qkReadActiveTeacherRoom = read;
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
