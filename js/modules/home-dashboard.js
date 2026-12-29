'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.1.0 · js/modules/home-dashboard.js — 교사 홈 대시보드 (모듈 카드 조립)
   ───────────────────────────────────────────────────────────────────
   · 홈 = 대시보드형 조립 화면: 🚀 빠른 시작 + 모듈 카드들
   · 모듈 카드 카탈로그: 🧪 미니게임 테스트 · 🧪 아바타 미리보기 · 👥 명단 관리
   · 🛠️ 관리자 모드(사이드바 맨 아래)를 켜면 + 추가 / - 제거 / ↑↓ 순서 변경
     → localStorage(quizkiz.home.modules.v1)에 영구 저장 · 배포 0회 · 관리자 모드 꺼도 구성 유지
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const MODULES_KEY = 'quizkiz.home.modules.v1';
  const CATALOG = [
    {
      id: 'minigame', ico: '🧪', title: '미니게임 테스트', sub: '똥피하기 · 가시를 피해서를 미리 해 보기 (기록 저장 안 함)',
      run: function () { if (window.QKHomeTools) window.QKHomeTools.openMiniTest(); },
    },
    {
      id: 'avatar', ico: '🧪', title: '아바타 미리보기', sub: 'v3 동물 아바타 25종 미리 보기 · 🎲 다시 뽑기',
      run: function () { if (window.QKHomeTools) window.QKHomeTools.openAvatarPreview(); },
    },
    {
      id: 'roster', ico: '👥', title: '명단 관리', sub: '우리 반 이름 저장 · {학생N} 자동 치환 (셔플 백으로 골고루)',
      run: function () { if (typeof openRoster === 'function') openRoster(''); },
    },
  ];
  function catalogById(id) { return CATALOG.find(function (m) { return m.id === id; }) || null; }
  function defaultOrder() { return CATALOG.map(function (m) { return m.id; }); }

  function loadOrder() {
    let arr = null;
    try { arr = JSON.parse(localStorage.getItem(MODULES_KEY) || 'null'); } catch (e) { arr = null; }
    if (!Array.isArray(arr)) return defaultOrder();
    const out = [];
    arr.forEach(function (id) { if (catalogById(id) && out.indexOf(id) < 0) out.push(id); });
    return out;
  }
  function saveOrder(arr) {
    try { localStorage.setItem(MODULES_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  function esc2(v) { return (typeof esc === 'function') ? esc(v) : String(v == null ? '' : v); }

  function moduleCardHTML(m, order, admin) {
    const idx = order.indexOf(m.id);
    return '<div class="dash-card card" data-hm-card="' + m.id + '">' +
      '<span class="dc-ico" aria-hidden="true">' + m.ico + '</span>' +
      '<div class="dc-body"><b>' + esc2(m.title) + '</b><span>' + esc2(m.sub) + '</span></div>' +
      '<div class="dc-actions">' +
      '<button type="button" class="btn soft sm" data-hd-act="run" data-hm="' + m.id + '">열기 →</button>' +
      (admin
        ? '<span class="dc-admin-tools">' +
          '<button type="button" class="hm-mini-btn" data-hd-act="up" data-hm="' + m.id + '" aria-label="' + esc2(m.title) + ' 위로"' + (idx <= 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="hm-mini-btn" data-hd-act="down" data-hm="' + m.id + '" aria-label="' + esc2(m.title) + ' 아래로"' + (idx >= order.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" class="btn ghost sm hm-remove" data-hd-act="remove" data-hm="' + m.id + '">- 제거</button>' +
          '</span>'
        : '') +
      '</div>' +
      '</div>';
  }

  function adminCatalogHTML(order) {
    const rows = CATALOG.map(function (m) {
      const idx = order.indexOf(m.id);
      const on = idx >= 0;
      return '<li class="hm-cat-row' + (on ? ' on' : '') + '" data-hm-cat="' + m.id + '">' +
        '<span class="hm-cat-ico" aria-hidden="true">' + m.ico + '</span>' +
        '<span class="hm-cat-body"><b>' + esc2(m.title) + '</b><span>' + esc2(m.sub) + '</span></span>' +
        '<span class="hm-cat-tools">' +
        (on
          ? '<button type="button" class="hm-mini-btn" data-hd-act="up" data-hm="' + m.id + '" aria-label="' + esc2(m.title) + ' 위로"' + (idx <= 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="hm-mini-btn" data-hd-act="down" data-hm="' + m.id + '" aria-label="' + esc2(m.title) + ' 아래로"' + (idx >= order.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="btn ghost sm hm-remove" data-hd-act="remove" data-hm="' + m.id + '">- 제거</button>'
          : '<button type="button" class="btn soft sm hm-add" data-hd-act="add" data-hm="' + m.id + '">+ 추가</button>') +
        '</span>' +
        '</li>';
    }).join('');
    return '<div class="card dash-admin" id="dash-admin-panel">' +
      '<div class="card-head-row"><h3>🛠️ 관리자 — 홈 모듈 카드</h3><span class="pill-soft">'+ order.length + ' / ' + CATALOG.length + ' 표시 중 · localStorage 저장</span></div>' +
      '<p class="hint">+ 추가 · - 제거 · ↑↓ 순서 변경. 관리자 모드를 꺼도 저장된 카드 구성은 그대로 유지돼요. (배포 0회)</p>' +
      '<ul class="hm-catalog">' + rows + '</ul>' +
      '</div>';
  }

  function renderHomeDashboard() {
    const root = document.getElementById('home-dashboard');
    if (!root) return;
    const admin = !!(window.QKSide && window.QKSide.isAdmin());
    const order = loadOrder();
    const quiz = (typeof state !== 'undefined' && state.quiz) ? state.quiz : { title: '', questions: [] };
    const cards = order.map(function (id) { return catalogById(id); }).filter(Boolean).map(function (m) { return moduleCardHTML(m, order, admin); }).join('');
    root.innerHTML =
      '<div class="card dash-quick">' +
      '<div class="dash-quick-head"><span class="dash-pill">🚀 빠른 시작</span><span class="hint">지금 고른 퀴즈로 수업 형태(수업용 · 퀴즈런 · 혼자 복습)를 고르고 방을 열어요</span></div>' +
      '<div class="dash-quick-quiz"><b>' + esc2(quiz.title || '제목 없음') + '</b> <span class="muted">· ' + ((quiz.questions || []).length) + '문제</span></div>' +
      '<div class="dash-quick-actions">' +
      '<button type="button" class="btn primary" data-hd-act="start-quiz">▶ 수업 시작 (형태 선택 → 방 열기)</button>' +
      '<button type="button" class="btn ghost sm" data-go="editor">✏️ 편집하기</button>' +
      '<button type="button" class="btn ghost sm" data-hd-act="goto-quizzes">📚 내 퀴즈</button>' +
      '<button type="button" class="btn ghost sm" data-hd-act="goto-library">🏛️ 퀴즈 도서관</button>' +
      '</div>' +
      '</div>' +
      '<div class="dash-grid">' + (cards || '<div class="empty-state">홈에 표시할 모듈 카드가 없어요. 🛠️ 관리자에서 <b>+ 추가</b>로 카드를 넣어 보세요.</div>') + '</div>' +
      (admin ? adminCatalogHTML(order) : '');
  }

  function handleAction(e) {
    const btn = e.target.closest('[data-hd-act]');
    if (!btn) return;
    const act = btn.dataset.hdAct;
    const id = btn.dataset.hm;
    if (act === 'start-quiz') { if (window.QKStartQuizFlow) window.QKStartQuizFlow('class'); else handleGo('teacher'); return; }
    if (act === 'goto-quizzes') { if (window.QKSide) window.QKSide.goTab('quizzes'); return; }
    if (act === 'goto-library') { if (window.QKSide) window.QKSide.goTab('library'); return; }
    if (act === 'run') { const m = catalogById(id); if (m) m.run(); return; }
    const order = loadOrder();
    if (act === 'add') { if (id && catalogById(id) && order.indexOf(id) < 0) { order.push(id); saveOrder(order); renderHomeDashboard(); } return; }
    if (act === 'remove') { const i = order.indexOf(id); if (i >= 0) { order.splice(i, 1); saveOrder(order); renderHomeDashboard(); } return; }
    if (act === 'up' || act === 'down') {
      const i = order.indexOf(id);
      if (i < 0) return;
      const j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= order.length) return;
      const t = order[i]; order[i] = order[j]; order[j] = t;
      saveOrder(order); renderHomeDashboard();
      return;
    }
  }

  const root = document.getElementById('home-dashboard');
  if (root) root.addEventListener('click', handleAction);

  window.renderHomeDashboard = renderHomeDashboard; // library.js renderHome · sidebar.js 가 이름으로 호출
  window.QKHome = {
    MODULES_KEY: MODULES_KEY,
    CATALOG: CATALOG,
    defaultOrder: defaultOrder, loadOrder: loadOrder, saveOrder: saveOrder,
    render: renderHomeDashboard,
  };
})();
