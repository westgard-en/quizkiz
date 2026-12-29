'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.2.0 · js/modules/sidebar.js — 교사 사이드바
   ───────────────────────────────────────────────────────────────────
   · PC·전자칠판: 왼쪽 고정 사이드바 + 오른쪽 화면 전환
   · 좁은 화면(≤900px): ☰ 서랍(드로어) — 최상단에 Quizkiz 라벨 + ✕ 닫기 버튼,
     z-index 를 상단 바·모든 홈 UI 보다 위로 올려서 '홈'이 가려지지 않게 했어요(v3.2.0)
   · 기본 메뉴 3개: 🏠 홈 · 📚 내 퀴즈 · 🏛️ 퀴즈 도서관
   · 맨 위 조건부: 방이 열려 있을 때만 🟢 진행 중 (PIN xxxx) 복귀 버튼
   · 맨 아래 🛠️ 관리자 토글 ON → 사이드바 메뉴도 + 추가 / - 제거 / ↑↓ 순서 변경
     · 카탈로그: 홈(고정·제거 불가) · 내 퀴즈 · 퀴즈 도서관 · 미니게임 테스트 · 아바타 미리보기 · 명단 관리
     · localStorage(quizkiz.sidebar.items.v1) 영구 저장 — 관리자 OFF·새로고침 후에도 유지
   · 학생 화면(#screen-student)에는 사이드바가 아예 없어요 (screen-home 안에만 있음)
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  /* 탭 성격 메뉴(오른쪽 화면 전환) — 옛 TABS 와 호환 */
  const TABS = [
    { id: 'home', ico: '🏠', label: '홈', aria: '홈 대시보드' },
    { id: 'quizzes', ico: '📚', label: '내 퀴즈', aria: '내 퀴즈' },
    { id: 'library', ico: '🏛️', label: '퀴즈 도서관', aria: '퀴즈 도서관' },
  ];
  /* v3.2.0: 사이드바 메뉴 카탈로그 — 홈은 고정(제거 불가·항상 맨 위) */
  const SIDEBAR_CATALOG = [
    { id: 'home', ico: '🏠', label: '홈', aria: '홈 대시보드', kind: 'tab', fixed: true },
    { id: 'quizzes', ico: '📚', label: '내 퀴즈', aria: '내 퀴즈', kind: 'tab' },
    { id: 'library', ico: '🏛️', label: '퀴즈 도서관', aria: '퀴즈 도서관', kind: 'tab' },
    { id: 'minigame', ico: '🎮', label: '미니게임 테스트', aria: '미니게임 테스트', kind: 'tool' },
    { id: 'avatar', ico: '🐾', label: '아바타 미리보기', aria: '아바타 미리보기', kind: 'tool' },
    { id: 'roster', ico: '👥', label: '명단 관리', aria: '명단 관리', kind: 'tool' },
  ];
  const DEFAULT_ITEMS = ['home', 'quizzes', 'library'];
  const ITEMS_KEY = 'quizkiz.sidebar.items.v1';
  const ADMIN_KEY = 'quizkiz.sidebar.admin.v1';
  const TAB_KEY = 'quizkiz.sidebar.tab.v1';
  let tab = 'home';
  let admin = false;
  try { const t = localStorage.getItem(TAB_KEY); if (TABS.some(function (x) { return x.id === t; })) tab = t; } catch (e) {}
  try { admin = localStorage.getItem(ADMIN_KEY) === '1'; } catch (e) {}

  const side = document.getElementById('t-side');
  if (!side) return;

  function catById(id) { return SIDEBAR_CATALOG.find(function (c) { return c.id === id; }) || null; }
  function loadItems() {
    let arr = null;
    try { arr = JSON.parse(localStorage.getItem(ITEMS_KEY) || 'null'); } catch (e) { arr = null; }
    if (!Array.isArray(arr)) return DEFAULT_ITEMS.slice();
    const out = [];
    arr.forEach(function (id) { if (catById(id) && out.indexOf(id) < 0) out.push(id); });
    // 홈은 고정 — 항상 맨 위에 있어요 (최소 1개 복귀용)
    if (out.indexOf('home') < 0) out.unshift('home');
    if (out[0] !== 'home') { out.splice(out.indexOf('home'), 1); out.unshift('home'); }
    return out;
  }
  function saveItems(arr) {
    try { localStorage.setItem(ITEMS_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  function tabInfo(id) { return TABS.find(function (x) { return x.id === id; }) || TABS[0]; }

  function adminPanelHTML(items) {
    const rows = SIDEBAR_CATALOG.map(function (c) {
      const idx = items.indexOf(c.id);
      const on = idx >= 0;
      let tools = '';
      if (c.fixed) tools = '<span class="sba-fixed">고정</span>';
      else if (on) {
        tools = '<button type="button" class="hm-mini-btn" data-sb-act="up" data-sb-id="' + c.id + '" aria-label="' + c.label + ' 위로"' + (idx <= 1 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="hm-mini-btn" data-sb-act="down" data-sb-id="' + c.id + '" aria-label="' + c.label + ' 아래로"' + (idx >= items.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" class="hm-mini-btn sba-remove" data-sb-act="remove" data-sb-id="' + c.id + '" aria-label="' + c.label + ' 제거" title="제거">−</button>';
      } else {
        tools = '<button type="button" class="hm-mini-btn sba-add" data-sb-act="add" data-sb-id="' + c.id + '" aria-label="' + c.label + ' 추가">+ 추가</button>';
      }
      return '<li class="sba-row' + (on ? ' on' : '') + (c.fixed ? ' fixed' : '') + '" data-sb-cat="' + c.id + '">' +
        '<span class="sba-ico" aria-hidden="true">' + c.ico + '</span>' +
        '<span class="sba-name">' + c.label + '</span>' +
        '<span class="sba-tools">' + tools + '</span>' +
        '</li>';
    }).join('');
    return '<div class="t-side-admin" id="t-side-admin">' +
      '<div class="sba-head"><span>🛠️ 사이드바 메뉴 편집</span><small>' + items.length + '/' + SIDEBAR_CATALOG.length + '</small></div>' +
      '<ul class="sba-list">' + rows + '</ul>' +
      '<p class="sba-hint">+ 추가 · − 제거 · ↑↓ 순서 변경 · 홈은 고정 (자동 저장)</p>' +
      '</div>';
  }

  function renderSidebar() {
    const items = loadItems();
    side.innerHTML =
      '<div class="t-side-head">' +
      '<span class="t-side-logo"><span aria-hidden="true">🎯</span> <span class="t-side-name">Quiz<b>kiz</b></span></span>' +
      '<button type="button" class="t-drawer-close" id="t-drawer-close" data-sb-close aria-label="메뉴 닫기">✕ 닫기</button>' +
      '</div>' +
      '<button type="button" class="t-resume" id="t-resume-btn" hidden>🟢 진행 중 <b></b></button>' +
      '<div class="t-side-brand"><span aria-hidden="true">🎯</span> 교사 메뉴</div>' +
      '<nav class="t-nav" role="navigation" aria-label="교사 메뉴">' +
      items.map(function (id) {
        const t = catById(id);
        if (!t) return '';
        if (t.kind === 'tab') {
          return '<button type="button" class="t-nav-btn" data-t-tab="' + t.id + '" data-t-kind="tab" aria-label="' + t.aria + '" aria-pressed="false"><span class="tn-ico" aria-hidden="true">' + t.ico + '</span><span class="tn-label">' + t.label + '</span></button>';
        }
        return '<button type="button" class="t-nav-btn t-nav-tool" data-t-tool="' + t.id + '" data-t-kind="tool" aria-label="' + t.aria + '"><span class="tn-ico" aria-hidden="true">' + t.ico + '</span><span class="tn-label">' + t.label + '</span></button>';
      }).join('') +
      '</nav>' +
      (admin ? adminPanelHTML(items) : '') +
      '<div class="t-side-foot">' +
      '<button type="button" class="t-admin-toggle" id="t-admin-toggle" aria-pressed="' + (admin ? 'true' : 'false') + '" title="홈 모듈 카드 · 사이드바 메뉴 추가·제거·순서 변경">🛠️ 관리자</button>' +
      '</div>';
    const ab = document.getElementById('t-admin-toggle');
    if (ab) ab.classList.toggle('on', admin);
  }

  function applyTab() {
    if (!document.getElementById('teacher-shell')) return;
    document.querySelectorAll('#teacher-shell .t-nav-btn').forEach(function (b) {
      if (b.dataset.tKind === 'tool') { b.classList.remove('active'); b.removeAttribute('aria-pressed'); return; }
      const on = b.dataset.tTab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('#teacher-shell .t-view').forEach(function (v) { v.hidden = v.dataset.tTab !== tab; });
  }

  function setTab(id, opts) {
    if (!TABS.some(function (x) { return x.id === id; })) return;
    // v3.2.0: 사이드바에서 제거된 탭이면 홈으로
    if (loadItems().indexOf(id) < 0) id = 'home';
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

  /* v3.2.0: 도구 메뉴(미니게임 테스트 · 아바타 미리보기 · 명단 관리) — 홈 카드와 같은 도구를 열어요 */
  function runTool(id) {
    closeDrawer();
    if (typeof authRole !== 'undefined' && authRole !== 'teacher') return;
    if (currentScreen === 'teacher') {
      showScreen('home');
      if (typeof renderHome === 'function') renderHome();
      runToolOpen(id);
      return;
    }
    if (currentScreen !== 'home') { handleGo('home').then(function () { runToolOpen(id); }); return; }
    runToolOpen(id);
  }
  function runToolOpen(id) {
    if (id === 'minigame') { if (window.QKHomeTools) window.QKHomeTools.openMiniTest(); return; }
    if (id === 'avatar') { if (window.QKHomeTools) window.QKHomeTools.openAvatarPreview(); return; }
    if (id === 'roster') { if (typeof openRoster === 'function') openRoster(''); return; }
  }

  /* v3.2.0: 사이드바 메뉴 편집 (관리자 ON) — + 추가 / − 제거 / ↑↓ / 홈 고정 / 최소 1개 */
  function sidebarAdminAction(act, id) {
    const cat = catById(id);
    if (!cat) return;
    let items = loadItems();
    if (act === 'add') {
      if (!cat.fixed && items.indexOf(id) < 0) items.push(id);
    } else if (act === 'remove') {
      if (cat.fixed) return; // 홈은 제거 불가
      const i = items.indexOf(id);
      if (i >= 0) items.splice(i, 1);
    } else if (act === 'up' || act === 'down') {
      if (cat.fixed) return; // 홈은 맨 위 고정
      const i = items.indexOf(id);
      if (i < 0) return;
      const j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= items.length || j === 0) return; // 0번 자리는 홈
      const t = items[i]; items[i] = items[j]; items[j] = t;
    } else return;
    if (items.indexOf('home') < 0) items.unshift('home');
    saveItems(items);
    if (TABS.some(function (x) { return x.id === tab; }) && items.indexOf(tab) < 0) {
      tab = 'home';
      try { localStorage.setItem(TAB_KEY, tab); } catch (e) {}
    }
    renderSidebar();
    applyTab();
    audio.sfx('pop');
    if (tab === 'home' && typeof renderHomeDashboard === 'function') renderHomeDashboard();
    updateSidebarDynamic();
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
    renderSidebar();
    applyTab();
    if (tab !== 'home') setTab('home');
    else if (typeof renderHomeDashboard === 'function') renderHomeDashboard();
    toast(admin ? '🛠️ 관리자 모드 — 홈 카드와 사이드바 메뉴를 추가·제거·순서 변경할 수 있어요.' : '관리자 모드 꺼짐 — 저장된 카드·메뉴 구성은 그대로 유지돼요.');
  }

  /* 좁은 화면 ☰ 서랍 — 상단 바·모든 홈 UI 위로 올려요 (body.t-drawer-open) */
  function openDrawer() {
    const sh = document.getElementById('teacher-shell');
    const bd = document.getElementById('t-side-backdrop');
    const db = document.getElementById('t-drawer-btn');
    if (sh) sh.classList.add('side-open');
    if (bd) bd.hidden = false;
    if (db) db.setAttribute('aria-expanded', 'true');
    document.body.classList.add('t-drawer-open');
  }
  function closeDrawer() {
    const sh = document.getElementById('teacher-shell');
    const bd = document.getElementById('t-side-backdrop');
    const db = document.getElementById('t-drawer-btn');
    if (sh) sh.classList.remove('side-open');
    if (bd) bd.hidden = true;
    if (db) db.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('t-drawer-open');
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
    if (e.target.closest('[data-sb-close]')) { closeDrawer(); return; }
    const act = e.target.closest('[data-sb-act]');
    if (act) { sidebarAdminAction(act.dataset.sbAct, act.dataset.sbId); return; }
    const nb = e.target.closest('[data-t-tab]');
    if (nb) { audio.sfx('pop'); goTab(nb.dataset.tTab); return; }
    const tb = e.target.closest('[data-t-tool]');
    if (tb) { audio.sfx('pop'); runTool(tb.dataset.tTool); return; }
    if (e.target.closest('#t-resume-btn')) { resumeRoom(); return; }
    if (e.target.closest('#t-admin-toggle')) { toggleAdmin(); return; }
  });

  const bd = document.getElementById('t-side-backdrop');
  if (bd) bd.addEventListener('click', closeDrawer);
  const db = document.getElementById('t-drawer-btn');
  if (db) db.addEventListener('click', function () { if (document.getElementById('teacher-shell').classList.contains('side-open')) closeDrawer(); else openDrawer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
  window.addEventListener('resize', function () { if (window.innerWidth > 900 && document.body.classList.contains('t-drawer-open')) closeDrawer(); });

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
    TABS: TABS, CATALOG: SIDEBAR_CATALOG, ITEMS_KEY: ITEMS_KEY, ADMIN_KEY: ADMIN_KEY, TAB_KEY: TAB_KEY,
    getTab: function () { return tab; },
    isAdmin: function () { return admin; },
    loadItems: loadItems, saveItems: saveItems,
    sidebarAdminAction: sidebarAdminAction,
    setTab: setTab, goTab: goTab, resumeRoom: resumeRoom, toggleAdmin: toggleAdmin,
    openDrawer: openDrawer, closeDrawer: closeDrawer, refresh: updateSidebarDynamic,
  };
})();
