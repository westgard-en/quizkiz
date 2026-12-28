'use strict';
/* v3 일체형 동물 아바타: manifest 를 읽으면 QuizkizAvatars 를 덮어써요. 못 읽으면 v2 그대로. 값 형식 "v3:<id>" */
(function () {
  const mod = window.QuizkizAvatars;
  if (!mod) return;
  const BASE = 'assets/avatars/v3/';
  const ANIMAL_NAMES = { shiba: '🐶 시바', cat: '🐱 고양이', bear: '🐻 곰', rabbit: '🐰 토끼', dino: '🦖 공룡' };
  const old = { html: mod.html, displayName: mod.displayName };
  window.quizkizAvatarV3 = fetch(BASE + 'manifest.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(install)
    .catch(function (e) { console.warn('v3 아바타를 못 읽어 v2 를 써요', e); });

  function install(mf) {
    const list = mf.avatars, byId = {};
    list.forEach(function (a) { byId['v3:' + a.id] = a; });
    // 예전(v1·v2) 저장값은 같은 값이면 늘 같은 동물이 되게
    const norm = function (v) {
      if (typeof v === 'string' && byId[v]) return v;
      return 'v3:' + list[hashStr(JSON.stringify(v || '')) % list.length].id;
    };
    const random = function (rand, animal) {
      if (typeof rand === 'string') { animal = rand; rand = null; }
      const pool = list.filter(function (a) { return a.animal === animal; });
      const from = pool.length ? pool : list;
      return 'v3:' + from[Math.floor((rand || Math.random)() * from.length)].id;
    };
    mod.normalizeAvatar = norm;
    mod.randomAvatar = mod.randomFullAvatar = random;
    mod.displayName = function (v) { return byId[norm(v)].name; };
    mod.html = function (v, opts) {
      const a = byId[norm(v)], size = Number(opts && opts.size) || 40, badge = opts && opts.badge;
      return '<span class="av3" style="width:' + size + 'px;height:' + size + 'px"><img src="' + BASE + esc(a.file) + '" alt="' + esc(a.name) + '" draggable="false">' +
        (badge ? '<b>' + esc(badge) + '</b>' : '') + '</span>';
    };

    // 학생 입장 화면: 동물 칩 + 꾸미기 허용이면 직접 고르기
    const animalOf = function (v) { return byId[norm(v)].animal; };
    window.joinAvatarGroupOf = function (m, v) { return animalOf(v); };
    window.renderJoinAvatarPanel = function () {
      const panel = $('#stu-avatar-panel');
      if (!panel) return;
      S.avatarDraft = norm(S.avatarDraft || loadSavedAvatar() || random());
      const animal = animalOf(S.avatarDraft);
      const choose = S.joinAvatarChoose === true;
      panel.innerHTML = '<div class="av3-pick">' + mod.html(S.avatarDraft, { size: 120 }) + '<b>' + esc(mod.displayName(S.avatarDraft)) + '</b>' +
        '<div>' + mf.animals.map(function (k) { return '<button type="button" class="av-group-chip' + (k === animal ? ' on' : '') + '" data-av3-animal="' + esc(k) + '">' + esc(ANIMAL_NAMES[k] || k) + '</button>'; }).join('') + '</div>' +
        (choose ? '<div>' + list.filter(function (a) { return a.animal === animal; }).map(function (a) {
          return '<button type="button" class="av3-opt' + ('v3:' + a.id === S.avatarDraft ? ' on' : '') + '" data-av3="v3:' + esc(a.id) + '">' + mod.html('v3:' + a.id, { size: 56 }) + '</button>';
        }).join('') + '</div>' : '') +
        '<button type="button" class="btn soft sm" data-av3-random>🎲 다시 뽑기</button></div>';
    };
    window.onAvatarBuilderClick = function (e) {
      if (!e.target.closest('#stu-avatar-panel')) return false;
      const chip = e.target.closest('[data-av3-animal]'), opt = e.target.closest('[data-av3]');
      if (opt) S.avatarDraft = opt.dataset.av3;
      else if (chip) S.avatarDraft = random(chip.dataset.av3Animal);
      else if (e.target.closest('[data-av3-random]')) S.avatarDraft = random(animalOf(S.avatarDraft));
      else return true;
      window.renderJoinAvatarPanel();
      audio.sfx('pop');
      return true;
    };
    const panel = $('#stu-avatar-panel');
    if (panel && !panel.hidden) window.renderJoinAvatarPanel();

    // 🧪 아바타 미리보기: 25종 전체
    const btn = $('#ht-av');
    if (btn) btn.onclick = function () {
      const el = document.createElement('div');
      el.className = 'tool-back';
      el.innerHTML = '<button type="button" class="btn ghost">끝내기</button><div class="av3-all">' + list.map(function (a) {
        return '<figure>' + mod.html('v3:' + a.id, { size: 120 }) + '<figcaption>' + esc(a.name) + '</figcaption></figure>';
      }).join('') + '</div>';
      el.querySelector('button').onclick = function () { el.remove(); };
      document.body.appendChild(el);
    };
    // 안내 문구의 v2 표현 정리
    TEXTS();
  }
  function TEXTS() {
    new MutationObserver(function () {
      const d = document.getElementById('avatar-choose-desc');
      if (d && d.textContent.indexOf('80') >= 0) d.textContent = d.textContent.indexOf('학생이') === 0 ? '학생이 입장할 때 동물 25종 중에서 골라요' : '동물 아바타를 자동으로 정해요';
    }).observe(document.body, { childList: true, subtree: true });
  }
})();
