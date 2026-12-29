'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.1.0 · js/modules/library-catalog.js — 🏛️ 퀴즈 도서관
   ───────────────────────────────────────────────────────────────────
   · 상단 탭 2개: 📘 교과서 퀴즈 | 🎨 테마·안전
   · 2단 목차: quizzes/catalog.json(분류·개수) → quizzes/indexes/<분류>.json(목록)
   · 퀴즈 파일은 '시작'을 누를 때 딱 1개만 불러와요
   · 오류·폴백(catalog/index 를 못 읽으면): quizzes/index.json 으로 만든 repoQuizzes 목록을 그대로 보여 줘요
   · 퀴즈를 고르면 → 내 퀴즈에 저장(중복이면 재사용) → 수업 형태(수업용·퀴즈런·혼자 복습) → 방 열기
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const S0 = {
    loaded: false, loading: false, error: '', cats: [],
    tab: 'textbook', catId: null, items: [], indexLoading: false, indexError: '',
    query: '', expanded: {}, cache: {}, busy: '',
  };
  const root = document.getElementById('library-catalog');
  if (!root) return;

  function esc2(v) { return (typeof esc === 'function') ? esc(v) : String(v == null ? '' : v); }
  function catsForTab(kind) { return S0.cats.filter(function (c) { return c.kind === kind; }); }

  async function loadCatalog(force) {
    if (S0.loading) return;
    if (S0.loaded && !force) return;
    S0.loading = true; S0.error = '';
    try {
      const res = await fetch('quizzes/catalog.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const raw = await res.json();
      const list = (raw && Array.isArray(raw.categories)) ? raw.categories : [];
      if (!list.length) throw new Error('empty catalog');
      S0.cats = list.map(function (c) {
        return { id: String(c.id || ''), kind: c.kind === 'theme' ? 'theme' : 'textbook', label: String(c.label || c.id || ''), count: Number(c.count) || 0 };
      }).filter(function (c) { return c.id; });
      S0.loaded = true; S0.error = '';
    } catch (e) {
      S0.error = String((e && e.message) || e || 'catalog 오류');
      S0.loaded = false;
    } finally {
      S0.loading = false;
      render();
    }
  }

  async function loadCategory(catId) {
    S0.catId = catId; S0.items = []; S0.indexError = ''; S0.query = ''; S0.expanded = {};
    if (!catId) { render(); return; }
    if (S0.cache[catId]) { S0.items = S0.cache[catId]; render(); return; }
    S0.indexLoading = true; render();
    try {
      const res = await fetch('quizzes/indexes/' + encodeURIComponent(catId) + '.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const raw = await res.json();
      const list = (raw && Array.isArray(raw.quizzes)) ? raw.quizzes : (Array.isArray(raw) ? raw : []);
      S0.cache[catId] = list;
      S0.items = list;
    } catch (e) {
      S0.indexError = String((e && e.message) || e || 'index 오류');
    } finally {
      S0.indexLoading = false;
      render();
    }
  }

  function quizUrl(file) {
    const f = String(file || '');
    return (/^(https?:)?\/\//i.test(f) || f.charAt(0) === '/') ? f : ('quizzes/' + f.replace(/^\.\//, ''));
  }

  /* 퀴즈 내용은 누를 때 딱 1개만 불러와요 (repoQuizzes 캐시에 있으면 재사용) */
  async function fetchQuizContent(entry) {
    const cached = (typeof repoQuizzes !== 'undefined' ? repoQuizzes : []).find(function (r) { return r && r.file === entry.file && r.quiz; });
    if (cached) return cached.quiz;
    const res = await fetch(quizUrl(entry.file), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    return parseAndValidateQuizText(text);
  }

  function libraryItemFor(quiz, entry) {
    const title = quiz.title || entry.title || '제목 없음';
    const n = (quiz.questions || []).length;
    let item = library.quizzes.find(function (q) { return q.title === title && (q.questions || []).length === n; });
    if (item) return { item: item, made: false };
    item = makeQuizItem(Object.assign({}, quiz, {
      title: title,
      description: quiz.description || entry.description || '',
      grade: quiz.grade || entry.grade || '',
      subject: quiz.subject || entry.subject || '',
      difficulty: quiz.difficulty || entry.difficulty || '',
      tags: quiz.tags || entry.tags || [],
    }));
    library.quizzes.push(item);
    saveLibrary();
    if (typeof renderLibraryPanel === 'function') renderLibraryPanel();
    return { item: item, made: true };
  }

  async function startCatalogQuiz(entry) {
    if (S0.busy) return;
    S0.busy = entry.id; render();
    try {
      const quiz = await fetchQuizContent(entry);
      const got = libraryItemFor(quiz, entry);
      switchActiveQuiz(got.item.id);
      if (typeof renderHomeQuizInfo === 'function') renderHomeQuizInfo();
      // 수업 형태 선택(수업용 · 퀴즈런 · 혼자 복습) → 방 열기
      if (window.QKStartQuizFlow) await window.QKStartQuizFlow('class');
      else { T.pickedMode = 'class'; await handleGo('teacher'); }
    } catch (e) {
      console.warn('도서관 퀴즈 시작 실패', e);
      toast('퀴즈를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      S0.busy = ''; render();
    }
  }

  async function importCatalogQuiz(entry) {
    if (S0.busy) return;
    S0.busy = entry.id; render();
    try {
      const quiz = await fetchQuizContent(entry);
      const got = libraryItemFor(quiz, entry);
      toast(got.made
        ? ('‘' + (got.item.title || '퀴즈') + '’을(를) 내 퀴즈에 저장했어요! (' + got.item.questions.length + '문제)')
        : ('‘' + (got.item.title || '퀴즈') + '’은(는) 이미 내 퀴즈에 있어요.'));
    } catch (e) {
      console.warn('도서관 퀴즈 저장 실패', e);
      toast('퀴즈를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      S0.busy = ''; render();
    }
  }

  async function qrCatalogQuiz(entry) {
    try {
      const quiz = await fetchQuizContent(entry);
      const repo = { key: 'cat_' + entry.id, file: entry.file, url: quizUrl(entry.file), id: entry.id, title: entry.title || quiz.title, description: entry.description || quiz.description, quiz: quiz, questions: (quiz.questions || []).length };
      if (typeof openSoloQrModal === 'function') openSoloQrModal(repo);
    } catch (e) {
      toast('퀴즈를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }

  function filteredItems(list) {
    const tokens = String(S0.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return list || [];
    return (list || []).filter(function (e) {
      const hay = [e.title, e.description, e.grade, e.subject, e.publisher, e.semester, e.difficulty, (e.tags || []).join(' '), e.file].filter(Boolean).join(' ').toLowerCase();
      return tokens.every(function (t) { return hay.indexOf(t) >= 0; });
    });
  }

  function catTilesHTML(kind) {
    const cats = catsForTab(kind);
    if (!cats.length) return '<div class="empty-state">이 탭에 등록된 분류가 아직 없어요.</div>';
    return '<div class="lc-cat-grid">' + cats.map(function (c) {
      return '<button type="button" class="lc-cat-tile" data-lc-cat="' + esc2(c.id) + '">' +
        '<span class="lc-cat-ico" aria-hidden="true">' + (c.kind === 'theme' ? '🎨' : '📘') + '</span>' +
        '<b>' + esc2(c.label) + '</b><span class="lc-cat-count">' + c.count + '개</span><span class="lc-cat-arrow" aria-hidden="true">→</span>' +
        '</button>';
    }).join('') + '</div>';
  }

  function itemHTML(e) {
    const id = String(e.id || e.file);
    const open = !!S0.expanded[id];
    const busy = S0.busy === id;
    const chips = [];
    if (e.grade) chips.push('<span class="lib-tag grade">' + esc2(e.grade) + '</span>');
    if (e.subject) chips.push('<span class="lib-tag subj">' + esc2(e.subject) + '</span>');
    if (e.publisher) chips.push('<span class="lib-tag">' + esc2(e.publisher) + '</span>');
    if (e.semester) chips.push('<span class="lib-tag">' + esc2(e.semester) + '</span>');
    if (e.difficulty) chips.push('<span class="lib-tag diff">난이도 ' + esc2(e.difficulty) + '</span>');
    return '<div class="lc-item' + (open ? ' expanded' : '') + '" data-lc-id="' + esc2(id) + '">' +
      '<button type="button" class="lc-toggle" data-lc-toggle="' + esc2(id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="lc-body"><b class="lc-title">' + esc2(e.title || '제목 없음') + '</b><span class="lc-chips">' + chips.join('') + '<span class="lc-count">' + (Number(e.count) || 0) + '문제</span></span></span>' +
      '<span class="lc-chevron" aria-hidden="true">▾</span>' +
      '</button>' +
      '<div class="lc-detail"' + (open ? '' : ' hidden') + '>' +
      (e.description ? '<p class="lc-desc">' + esc2(e.description) + '</p>' : '') +
      '<div class="lc-meta">' + (e.tags || []).map(function (t) { return '<span class="lib-tag">#' + esc2(t) + '</span>'; }).join('') + '<code>' + esc2(e.file || '') + '</code></div>' +
      '<div class="lc-actions">' +
      '<button type="button" class="btn primary sm" data-lc-act="start" data-lc-id="' + esc2(id) + '"' + (busy ? ' disabled' : '') + '>▶ 이 퀴즈로 시작</button>' +
      '<button type="button" class="btn soft sm" data-lc-act="import" data-lc-id="' + esc2(id) + '"' + (busy ? ' disabled' : '') + '>📥 내 퀴즈에 저장</button>' +
      '<button type="button" class="btn soft sm" data-lc-act="qr" data-lc-id="' + esc2(id) + '" title="혼자 복습 바로 입장 QR">📲 QR</button>' +
      '</div>' +
      '</div>' +
      '</div>';
  }

  function render() {
    if (!root) return;
    const tab = S0.tab;
    let body = '';
    if (!S0.loaded && !S0.loading && S0.error) {
      // 폴백: quizzes/index.json 으로 만든 repoQuizzes 목록
      const flat = (typeof repoQuizzes !== 'undefined') ? repoQuizzes : [];
      body = '<div class="lc-fallback-note">📦 2단 목차를 불러오지 못해 <b>quizzes/index.json</b> 목록으로 대신 보여 줘요. <button type="button" class="btn ghost sm" data-lc-act="reload">🔄 다시 불러오기</button></div>' +
        (flat.length
          ? '<div class="lc-list">' + flat.map(function (r) {
              return '<div class="lc-item"><div class="lc-toggle lc-row-static"><span class="lc-body"><b class="lc-title">' + esc2(r.title || (r.quiz && r.quiz.title) || '제목 없음') + '</b><span class="lc-chips"><span class="lc-count">' + (Number(r.questions) || 0) + '문제</span></span></span>' +
                '<button type="button" class="btn primary sm" data-lc-act="start-repo" data-lc-key="' + esc2(r.key) + '">▶ 이 퀴즈로 시작</button></div></div>';
            }).join('') + '</div>'
          : '<div class="empty-state">표시할 퀴즈가 없어요.</div>');
    } else if (S0.loading && !S0.loaded) {
      body = '<div class="loading-card">퀴즈 도서관 목차를 불러오고 있어요…</div>';
    } else if (!S0.catId) {
      body = '<div class="lc-step-title">1단계 · 분류 고르기</div>' + catTilesHTML(tab);
    } else {
      const cat = S0.cats.find(function (c) { return c.id === S0.catId; }) || { label: S0.catId };
      const list = filteredItems(S0.items);
      body = '<div class="lc-step-title"><button type="button" class="btn ghost sm" data-lc-act="back">← 분류로</button> <b>' + esc2(cat.label) + '</b> <span class="muted">· ' + (S0.items.length) + '개</span>' +
        '<input type="search" class="input lc-search" id="lc-search" placeholder="🔍 제목·쪽수·키워드 검색" aria-label="도서관 퀴즈 검색" autocomplete="off" value="' + esc2(S0.query) + '">' +
        '</div>' +
        (S0.indexLoading ? '<div class="loading-card">목록을 불러오고 있어요…</div>'
          : S0.indexError ? '<div class="empty-state">목록을 불러오지 못했어요. (' + esc2(S0.indexError) + ') <button type="button" class="btn soft sm" data-lc-act="retry-cat">🔄 다시 시도</button></div>'
          : (list.length ? '<div class="lc-list">' + list.map(itemHTML).join('') + '</div>' : '<div class="empty-state">조건에 맞는 퀴즈가 없어요.</div>'));
    }
    root.innerHTML =
      '<div class="lc-head">' +
      '<h2>🏛️ 퀴즈 도서관</h2>' +
      '<p class="hint">교과서 퀴즈와 테마·안전 퀴즈를 골라 <b>수업 형태(수업용 · 퀴즈런 · 혼자 복습) → 방 열기</b>로 바로 시작해요.</p>' +
      '<div class="lc-tabs" role="tablist" aria-label="퀴즈 도서관 탭">' +
      '<button type="button" class="lc-tab' + (tab === 'textbook' ? ' active' : '') + '" role="tab" aria-selected="' + (tab === 'textbook' ? 'true' : 'false') + '" data-lc-tab="textbook">📘 교과서 퀴즈</button>' +
      '<button type="button" class="lc-tab' + (tab === 'theme' ? ' active' : '') + '" role="tab" aria-selected="' + (tab === 'theme' ? 'true' : 'false') + '" data-lc-tab="theme">🎨 테마·안전</button>' +
      '</div>' +
      '</div>' +
      '<div class="lc-body">' + body + '</div>';

  }

  root.addEventListener('click', function (e) {
    const tabBtn = e.target.closest('[data-lc-tab]');
    if (tabBtn) {
      S0.tab = tabBtn.dataset.lcTab === 'theme' ? 'theme' : 'textbook';
      S0.catId = null; S0.items = []; S0.query = ''; S0.expanded = {};
      render();
      return;
    }
    const catTile = e.target.closest('[data-lc-cat]');
    if (catTile) { audio.sfx('pop'); loadCategory(catTile.dataset.lcCat); return; }
    const tog = e.target.closest('[data-lc-toggle]');
    if (tog) {
      const id = tog.dataset.lcToggle;
      S0.expanded[id] = !S0.expanded[id];
      render();
      const again = root.querySelector('[data-lc-toggle="' + id + '"]');
      if (again) { try { again.focus(); } catch (err) {} }
      return;
    }
    const actBtn = e.target.closest('[data-lc-act]');
    if (!actBtn) return;
    const act = actBtn.dataset.lcAct;
    if (act === 'back') { S0.catId = null; S0.items = []; render(); return; }
    if (act === 'reload') { S0.error = ''; loadCatalog(true); return; }
    if (act === 'retry-cat') { const c = S0.catId; S0.catId = null; loadCategory(c); return; }
    if (act === 'start-repo') {
      const r = (typeof repoQuizzes !== 'undefined' ? repoQuizzes : []).find(function (x) { return x.key === actBtn.dataset.lcKey; });
      if (!r) return;
      const got = libraryItemFor(r.quiz, { title: r.title, description: r.description, file: r.file });
      switchActiveQuiz(got.item.id);
      if (typeof renderHomeQuizInfo === 'function') renderHomeQuizInfo();
      if (window.QKStartQuizFlow) window.QKStartQuizFlow('class');
      else { T.pickedMode = 'class'; handleGo('teacher'); }
      return;
    }
    const id = actBtn.dataset.lcId;
    const entry = S0.items.find(function (x) { return String(x.id || x.file) === id; });
    if (!entry) return;
    if (act === 'start') startCatalogQuiz(entry);
    else if (act === 'import') importCatalogQuiz(entry);
    else if (act === 'qr') qrCatalogQuiz(entry);
  });

  root.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'lc-search') {
      S0.query = e.target.value || '';
      const pos = e.target.selectionStart;
      render();
      const inp = root.querySelector('#lc-search');
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (err) {} }
    }
  });

  /* 사이드바에서 「퀴즈 도서관」을 열 때마다 render — 필요하면 목차를 새로 읽어요 */
  function renderLibraryCatalog(force) {
    render();
    if (!S0.loaded && !S0.loading) loadCatalog(force);
    else if (force) loadCatalog(true);
  }

  window.renderLibraryCatalog = renderLibraryCatalog; // library.js renderHome · sidebar.js 가 이름으로 호출
  window.QKLibCat = {
    state: S0,
    render: renderLibraryCatalog,
    loadCatalog: loadCatalog,
    loadCategory: loadCategory,
  };
})();
