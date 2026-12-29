'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.1.0 · js/modules/sidebar.js — 교사 사이드바 (3메뉴 + 관리자 토글 + 진행 중 복귀)
   ───────────────────────────────────────────────────────────────────
   · PC·전자칠판: 왼쪽 고정 사이드바 + 오른쪽 화면 전환
   · 좁은 화면(≤900px): ☰ 서랍(드로어)으로 접혀요
   · 고정 메뉴 딱 3개: 🏠 홈 · 📚 내 퀴즈 · 🏛️ 퀴즈 도서관
   · 맨 위 조건부: 방이 열려 있을 때만 🟢 진행 중 (PIN xxxx) 복귀 버튼
   · 맨 아래 작은 🛠️ 관리자 토글 → 홈 모듈 카드 카탈로그 조립(js/modules/home-dashboard.js)
   · 학생 화면(#screen-student)에는 사이드바가 아예 없어요 (screen-home 안에만 있음)
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const TABS = [
    { id: 'home', ico: '🏠', label: '홈', aria: '홈 대시보드' },
    { id: 'quizzes', ico: '📚', label: '내 퀴즈', aria: '내 퀴즈' },
    { id: 'library', ico: '🏛️', label: '퀴즈 도서관', aria: '퀴즈 도서관' },
  ];
  const ADMIN_KEY = 'quizkiz.sidebar.admin.v1';
  const TAB_KEY = 'quizkiz.sidebar.tab.v1';
  let tab = 'home';
  let admin = false;
  try { const t = localStorage.getItem(TAB_KEY); if (TABS.some(function (x) { return x.id === t; })) tab = t; } catch (e) {}
  try { admin = localStorage.getItem(ADMIN_KEY) === '1'; } catch (e) {}

  const side = document.getElementById('t-side');
  if (!side) return;

  function tabInfo(id) { return TABS.find(function (x) { return x.id === id; }) || TABS[0]; }

  function renderSidebar() {
    side.innerHTML =
      '<button type="button" class="t-resume" id="t-resume-btn" hidden>🟢 진행 중 <b></b></button>' +
      '<div class="t-side-brand"><span aria-hidden="true">🎯</span> 교사 메뉴</div>' +
      '<nav class="t-nav" role="navigation" aria-label="교사 메뉴">' +
      TABS.map(function (t) {
        return '<button type="button" class="t-nav-btn" data-t-tab="' + t.id + '" aria-label="' + t.aria + '" aria-pressed="false"><span class="tn-ico" aria-hidden="true">' + t.ico + '</span><span class="tn-label">' + t.label + '</span></button>';
      }).join('') +
      '</nav>' +
      '<div class="t-side-foot">' +
      '<button type="button" class="t-admin-toggle" id="t-admin-toggle" aria-pressed="' + (admin ? 'true' : 'false') + '" title="홈 모듈 카드 추가·제거·순서 변경">🛠️ 관리자</button>' +
      '</div>';
    const ab = document.getElementById('t-admin-toggle');
    if (ab) ab.classList.toggle('on', admin);
  }

  function applyTab() {
    if (!document.getElementById('teacher-shell')) return;
    document.querySelectorAll('#teacher-shell .t-nav-btn').forEach(function (b) {
      const on = b.dataset.tTab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('#teacher-shell .t-view').forEach(function (v) { v.hidden = v.dataset.tTab !== tab; });
  }

  function setTab(id, opts) {
    if (!TABS.some(function (x) { return x.id === id; })) return;
    tab = id;
    try { localStorage.setItem(TAB_KEY, id); } catch (e) {}
    applyTab();
    closeDrawer();
    const o = opts || {};
    if (id === 'home' && typeof renderHomeDashboard === 'function') renderHomeDashboard();
    if (id === 'quizzes' && typeof renderLibraryPanel === 'function' && !o.silent) renderLibraryPanel();
    if (id === 'library' && typeof renderLibraryCatalog === 'function' && !o.silent) renderLibraryCatalog();
    updateSidebarDynamic();
  }

  /* 사이드바 메뉴로 이동 — 진행 중인 방이 있어도 닫지 않고 홈 셸로만 와요 (🟢 진행 중 버튼으로 1초 복귀) */
  function goTab(id) {
    if (typeof authRole !== 'undefined' && authRole !== 'teacher') return;
    if (currentScreen === 'teacher') {
      showScreen('home');
      if (typeof renderHome === 'function') renderHome();
    } else if (currentScreen !== 'home') {
      handleGo('home').then(function () { setTab(id); });
      return;
    }
    setTab(id);
  }

  function resumeRoom() {
    if (!(T.pin && T.room)) { toast('진행 중인 방이 없어요.'); return; }
    closeDrawer();
    if (currentScreen !== 'teacher') showScreen('teacher');
    T.viewKey = '';
    try { renderTeacher(T.room); } catch (e) { console.warn('방 화면 복귀 오류', e); }
    syncRoomPinBar();
    window.scrollTo(0, 0);
  }

  function toggleAdmin() {
    admin = !admin;
    try { localStorage.setItem(ADMIN_KEY, admin ? '1' : '0'); } catch (e) {}
    const ab = document.getElementById('t-admin-toggle');
    if (ab) { ab.classList.toggle('on', admin); ab.setAttribute('aria-pressed', admin ? 'true' : 'false'); }
    if (tab !== 'home') setTab('home');
    else if (typeof renderHomeDashboard === 'function') renderHomeDashboard();
    toast(admin ? '🛠️ 관리자 모드 — 홈 모듈 카드를 추가·제거·순서 변경할 수 있어요.' : '관리자 모드 꺼짐 — 저장된 카드 구성은 그대로 유지돼요.');
  }

  /* 좁은 화면 ☰ 서랍 */
  function openDrawer() {
    const sh = document.getElementById('teacher-shell');
    const bd = document.getElementById('t-side-backdrop');
    const db = document.getElementById('t-drawer-btn');
    if (sh) sh.classList.add('side-open');
    if (bd) bd.hidden = false;
    if (db) db.setAttribute('aria-expanded', 'true');
  }
  function closeDrawer() {
    const sh = document.getElementById('teacher-shell');
    const bd = document.getElementById('t-side-backdrop');
    const db = document.getElementById('t-drawer-btn');
    if (sh) sh.classList.remove('side-open');
    if (bd) bd.hidden = true;
    if (db) db.setAttribute('aria-expanded', 'false');
  }

  function updateSidebarDynamic() {
    const open = !!(T.pin && T.room);
    const rb = document.getElementById('t-resume-btn');
    if (rb) {
      rb.hidden = !open;
      if (open) {
        const b = rb.querySelector('b');
        if (b && b.textContent !== '(PIN ' + T.pin + ')') b.textContent = '(PIN ' + T.pin + ')';
      }
    }
    const hub = document.getElementById('btn-teacher-hub');
    if (hub) hub.hidden = !(currentScreen === 'teacher' && T.pin && T.room);
  }

  renderSidebar();
  applyTab();
  updateSidebarDynamic();

  side.addEventListener('click', function (e) {
    const nb = e.target.closest('[data-t-tab]');
    if (nb) { audio.sfx('pop'); goTab(nb.dataset.tTab); return; }
    if (e.target.closest('#t-resume-btn')) { resumeRoom(); return; }
    if (e.target.closest('#t-admin-toggle')) { toggleAdmin(); return; }
  });

  const bd = document.getElementById('t-side-backdrop');
  if (bd) bd.addEventListener('click', closeDrawer);
  const db = document.getElementById('t-drawer-btn');
  if (db) db.addEventListener('click', function () { if (document.getElementById('teacher-shell').classList.contains('side-open')) closeDrawer(); else openDrawer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  const hub = document.getElementById('btn-teacher-hub');
  if (hub) hub.addEventListener('click', function () { goTab(tab); });

  /* 화면이 바뀔 때마다 사이드바 상태를 맞춰요 (v21.js 가 감싼 showScreen 위에 한 겹 더) */
  const origShowScreen = window.showScreen;
  window.showScreen = function (name) {
    origShowScreen(name);
    if (name === 'home') applyTab();
    else closeDrawer();
    updateSidebarDynamic();
  };

  setInterval(updateSidebarDynamic, 700);

  /* 퀴즈 선택 → (방이 이미 열려 있으면 확인 후 닫고) → 수업 형태 선택(수업용·퀴즈런·혼자 복습) → 방 열기 */
  async function startQuizFlow(mode) {
    if (typeof authRole !== 'undefined' && authRole !== 'teacher') { if (typeof enterStudentJoin === 'function') enterStudentJoin(); return; }
    if (T.pin && T.room) {
      const ok = await confirmDialog({
        title: '수업 방을 닫을까요?',
        message: '지금 열려 있는 방(PIN ' + T.pin + ')을 닫고 새 수업을 준비해요. 학생 화면도 함께 닫혀요.',
        okText: '방 닫고 이동', cancelText: '취소',
      });
      if (!ok) return;
      try { await closeTeacherRoom(); } catch (e) { console.warn(e); }
    }
    T.pickedMode = (mode === 'solo' || mode === 'race' || mode === 'class') ? mode : 'class';
    await handleGo('teacher');
  }
  window.QKStartQuizFlow = startQuizFlow;

  window.QKSide = {
    TABS: TABS, ADMIN_KEY: ADMIN_KEY, TAB_KEY: TAB_KEY,
    getTab: function () { return tab; },
    isAdmin: function () { return admin; },
    setTab: setTab, goTab: goTab, resumeRoom: resumeRoom, toggleAdmin: toggleAdmin,
    openDrawer: openDrawer, closeDrawer: closeDrawer, refresh: updateSidebarDynamic,
  };
})();
