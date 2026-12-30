'use strict';
/* v3 일체형 동물 아바타: manifest 를 읽으면 QuizkizAvatars 를 덮어써요. 못 읽으면 v2 그대로. 값 형식 "v3:<id>"
   v2.6.3: 학생 입장 전 화면의 아바타 선택을 없애고, 입장 후 대기실(lobby)에서 고르는 패널을 맡아요.
   · meta.avatarChoose === true  → 동물 5종 칩 + 각 5종 선택 버튼 + 🎲 다시 뽑기 (바꿀 때마다 players/<pid>.avatar 저장)
   · meta.avatarChoose === false → 배정된 아바타·이름만 표시 (선택 버튼 없음)
   · meta.state !== 'lobby'      → 패널이 사라지고 클릭도 잠겨요 */
(function () {
  const mod = window.QuizkizAvatars;
  if (!mod) return;
  const BASE = 'assets/avatars/v3/';
  const ANIMAL_NAMES = { shiba: '🐶 시바', cat: '🐱 고양이', bear: '🐻 곰', rabbit: '🐰 토끼', dino: '🦖 공룡', panda: '🐼 판다', sloth: '🦥 나무늘보', capy: '🦫 카피바라', axolotl: '🦎 아홀로틀', penguin: '🐧 펭귄', fox: '🦊 여우' };
  window.quizkizAvatarV3 = fetch(BASE + 'manifest.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(install)
    .catch(function (e) { window.quizkizAvatarV3Failed = true; console.warn('v3 아바타를 못 읽어 v2 를 써요', e); });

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
      const a = byId[norm(v)], size = Number(opts && opts.size) || 40, badge = opts && opts.badge, cls = opts && opts.cls;
      return '<span class="av3' + (cls ? ' ' + esc(cls) : '') + '" style="width:' + size + 'px;height:' + size + 'px"><img src="' + BASE + esc(a.file) + '" alt="' + esc(a.name) + '" draggable="false">' +
        (badge ? '<b>' + esc(badge) + '</b>' : '') + '</span>';
    };
    const animalOf = function (v) { return byId[norm(v)].animal; };
    // v3.2.2: 🐾 아바타 미리보기 전체 갤러리 · 동물 칩용 (manifest 의 11동물 · 55종)
    mod.list = function () { return list.slice(); };
    mod.animals = function () { return mf.animals.slice(); };
    mod.animalName = function (k) { return ANIMAL_NAMES[k] || k; };

    /* ── v2.6.3: 학생 대기실(lobby) 아바타 선택 패널 ── */
    window.joinAvatarGroupOf = function (m, v) { return animalOf(v); };
    window.stuLobbyAvatarHTML = function (avatar, chooseOn) {
      const cur = norm(avatar || random());
      const animal = animalOf(cur);
      let html = '<div class="av3-pick">' + mod.html(cur, { size: 120, cls: 'av-face' }) + '<b>' + esc(mod.displayName(cur)) + '</b>';
      if (chooseOn) {
        html += '<div class="av3-animal-chips">' + mf.animals.map(function (k) {
          const on = k === animal;
          return '<button type="button" class="av-group-chip' + (on ? ' on' : '') + '" data-av3-animal="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(ANIMAL_NAMES[k] || k) + '</button>';
        }).join('') + '</div>' +
          '<div class="av3-options">' + list.filter(function (a) { return a.animal === animal; }).map(function (a) {
            const on = 'v3:' + a.id === cur;
            return '<button type="button" class="av3-opt' + (on ? ' on' : '') + '" data-av3="v3:' + esc(a.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(a.name) + '" aria-label="' + esc(a.name) + '">' + mod.html('v3:' + a.id, { size: 56 }) + '</button>';
          }).join('') + '</div>' +
          '<button type="button" class="btn soft sm" data-av3-random>🎲 다시 뽑기</button>';
      } else {
        html += '<p class="helper av3-lobby-off">아바타는 랜덤으로 정해졌어요</p>';
      }
      return html + '</div>';
    };

    // 대기실에서 바꿀 때마다 players/<pid>.avatar 로 즉시 저장 (교사 대기실 화면에 실시간 반영)
    let lobbySaveChain = Promise.resolve();
    function saveLobbyAvatar(av) {
      const room = S.room;
      if (!room || !room.meta || room.meta.state !== 'lobby' || room.meta.avatarChoose !== true) return;
      const next = norm(av);
      S.avatar = next; S.avatarDraft = next;
      saveAvatarLocal(next);
      if (typeof refreshStudentLobbyAvatar === 'function') refreshStudentLobbyAvatar();
      audio.sfx('pop');
      const pin = S.pin, pid = S.playerId;
      if (!pin || !pid) return;
      lobbySaveChain = lobbySaveChain.then(function () {
        return adapter.update(pin, 'players/' + pid, { avatar: next });
      }).catch(function (err) {
        console.warn('대기실 아바타를 저장하지 못했어요', err);
        if (S.avatar === next) toast('아바타를 저장하지 못했어요. 잠시 후 다시 눌러 주세요.');
      });
    }
    window.onAvatarBuilderClick = function (e) {
      if (!e.target.closest('#stu-lobby-avatar')) return false;
      const room = S.room;
      // 퀴즈가 시작됐거나 아바타 선택이 꺼져 있으면 잠금
      if (!room || !room.meta || room.meta.state !== 'lobby' || room.meta.avatarChoose !== true) return true;
      const me = (room.players && room.players[S.playerId]) || {};
      const cur = norm(S.avatar || S.avatarDraft || me.avatar || random());
      const chip = e.target.closest('[data-av3-animal]'), opt = e.target.closest('[data-av3]');
      let next = null;
      if (opt) next = opt.dataset.av3;
      else if (chip) next = random(chip.dataset.av3Animal);
      else if (e.target.closest('[data-av3-random]')) next = random(animalOf(cur));
      else return true;
      saveLobbyAvatar(next);
      return true;
    };
    // manifest 를 다 읽은 뒤 이미 대기실이 떠 있으면 패널을 다시 그려요
    if (typeof refreshStudentLobbyAvatar === 'function') refreshStudentLobbyAvatar();

    // 🧪 아바타 미리보기: 55종 전체 (v3.2.2)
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
  }
})();
