'use strict';
/* v2.5.0: 모드·퀴즈 분리 선택 · 미니게임 테스트 · 아바타 미리보기 (교사 홈) */
(function () {
  const home = $('#teacher-home'), card = $('#th-class-card');
  if (!home || !card) return;
  let picked = '', pass = false;
  const box = document.createElement('div');
  box.className = 'home-tools';
  box.innerHTML = '<select id="ht-quiz" class="input" aria-label="퀴즈 선택"></select><button type="button" class="btn primary" id="ht-start" disabled>시작하기</button><p id="ht-help"></p>';
  card.appendChild(box);
  const extra = document.createElement('div');
  extra.className = 'home-tools';
  extra.innerHTML = '<button type="button" class="btn soft" id="ht-mini">🧪 미니게임 테스트</button><button type="button" class="btn soft" id="ht-av">🧪 아바타 미리보기</button>';
  home.appendChild(extra);
  const sel = box.querySelector('select'), start = box.querySelector('#ht-start');
  const ready = function () {
    start.disabled = !picked || !sel.value;
    box.querySelector('#ht-help').textContent = start.disabled ? '수업 종류와 퀴즈를 모두 골라 주세요.' : '';
  };
  let listKey = '';
  const fill = function () {
    const opts = library.quizzes.map(function (q) { return ['lib:' + q.id, q.title || '제목 없음']; })
      .concat(repoQuizzes.map(function (r) { return ['repo:' + r.key, '📚 ' + (r.title || r.quiz.title)]; }));
    const key = JSON.stringify(opts);
    if (key !== listKey) {
      const before = sel.value || (state.quiz && state.quiz.questions.length ? 'lib:' + library.activeId : '');
      listKey = key;
      sel.innerHTML = '<option value="">퀴즈를 고르세요</option>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('');
      sel.value = before;
    }
    ready();
  };
  setInterval(function () { if (currentScreen === 'home') fill(); }, 500);
  sel.onchange = ready;
  card.addEventListener('click', function (e) {
    const opt = e.target.closest('[data-class-cat]');
    if (!opt || pass) return;
    e.preventDefault(); e.stopPropagation();
    picked = opt.dataset.classCat;
    $$('[data-class-cat]').forEach(function (b) { b.classList.toggle('picked', b === opt); });
    ready();
  }, true);
  start.onclick = function () {
    const id = sel.value.slice(sel.value.indexOf(':') + 1);
    if (sel.value.indexOf('repo:') === 0) {
      const r = repoQuizzes.find(function (x) { return x.key === id; });
      const title = r.title || r.quiz.title;
      let item = library.quizzes.find(function (q) { return q.title === title && q.questions.length === r.quiz.questions.length; });
      if (!item) { importRepoQuiz(id); item = library.quizzes[library.quizzes.length - 1]; }
      switchActiveQuiz(item.id);
    } else switchActiveQuiz(id);
    pass = true;
    card.querySelector('[data-class-cat="' + picked + '"]').click();
    pass = false;
  };

  function overlay(html) {
    const el = document.createElement('div');
    el.className = 'tool-back';
    el.innerHTML = '<button type="button" class="btn ghost" data-t="close">끝내기</button>' + html;
    document.body.appendChild(el);
    return el;
  }
  extra.querySelector('#ht-mini').onclick = function () {
    if (T.pin) { toast('열려 있는 방을 먼저 닫아 주세요.'); return; }
    const el = overlay('<button type="button" class="btn soft" data-t="spike">🌵 가시를 피해서</button><button type="button" class="btn soft" data-t="poop">💩 똥피하기</button><button type="button" class="btn ghost" data-t="again">다시</button><p>통과한 게임만 실전 투입</p>');
    const root = $('#student-root'), mark = document.createComment('student-root');
    const saved = { room: S.room, pid: S.playerId, set: adapter.set, avatar: S.avatar, name: S.name };
    let last = 'spike';
    root.replaceWith(mark); el.appendChild(root);
    adapter.set = async function () {}; // 테스트 결과는 저장하지 않아요
    const run = function (kind) {
      last = kind; stopStudentMiniGames(); S.miniDoneKey = null; S.playerId = 'test';
      const avMod = AV();
      S.avatar = (avMod && avMod.randomAvatar) ? avMod.randomAvatar() : null; S.name = '테스트';
      const now = Date.now(), poop = kind === 'poop';
      const meta = { state: 'minigame', freePersonal: true, miniKind: poop ? 'laser' : 'coin', miniMode: poop ? 0 : 1, miniSeed: now, miniStartedAt: now, miniEndsAt: now + 8000 };
      S.room = { meta: meta, players: {}, quiz: {} };
      const prevBanner = window.__qkNoMiniBanner;
      window.__qkNoMiniBanner = true;
      try {
        if (poop) startPoopGame(S.room, meta, {}, 0, 'test' + now);
        else startSpikeGame(S.room, meta, {}, 0, 'test' + now);
      } finally { window.__qkNoMiniBanner = prevBanner; }
    };
    el.addEventListener('click', function (e) {
      const t = e.target.dataset.t;
      if (t === 'spike' || t === 'poop') run(t);
      else if (t === 'again') run(last);
      else if (t === 'close') {
        stopStudentMiniGames(); root.innerHTML = ''; mark.replaceWith(root); el.remove();
        adapter.set = saved.set; S.room = saved.room; S.playerId = saved.pid; S.avatar = saved.avatar; S.name = saved.name; S.miniDoneKey = null;
      }
    });
  };
  // v3 예정 규격(연동 전): assets/avatars/v3/<id>.webp · 240×240 · 4프레임 · 투명
  extra.querySelector('#ht-av').onclick = function () {
    const el = overlay('<button type="button" class="btn soft" data-t="roll">🎲 다른 아바타</button><div id="av-show"></div>');
    const roll = function () { el.querySelector('#av-show').innerHTML = avatarBadgeHTML(AV().randomFullAvatar(Math.random), '', 240); };
    roll();
    el.onclick = function (e) {
      if (e.target.dataset.t === 'roll') roll();
      else if (e.target.dataset.t === 'close') el.remove();
    };
  };
})();
