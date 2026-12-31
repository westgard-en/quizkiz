'use strict';
/* v3 일체형 동물 아바타: manifest 를 읽으면 QuizkizAvatars 를 덮어써요. 못 읽으면 v2 그대로. 값 형식 "v3:<id>"
   v2.6.3: 학생 입장 전 화면의 아바타 선택을 없애고, 입장 후 대기실(lobby)에서 고르는 패널을 맡아요.
   v3.3.0: 대기실 아바타 선택창을 2단계로 개편 —
     · 1단계: 동물 16마리만 4×4 그리드(대표 이미지 + 짧은 한글 이름) → 스크롤 최소화
     · 2단계: 동물을 탭하면 상단 [← 뒤로] + 동물 이름, 아래에 그 동물의 옷 5벌만 크게 표시
   · meta.avatarChoose === true  → 2단계 선택창 (바꿀 때마다 players/<pid>.avatar 저장)
   · meta.avatarChoose === false → 배정된 아바타·이름만 표시 (선택 버튼 없음)
   · meta.state !== 'lobby'      → 패널이 사라지고 클릭도 잠겨요 */
(function () {
  const mod = window.QuizkizAvatars;
  if (!mod) return;
  const BASE = 'assets/avatars/v3/';
  const ANIMAL_NAMES = { shiba: '🐶 시바', cat: '🐱 고양이', bear: '🐻 곰', rabbit: '🐰 토끼', dino: '🦖 공룡', panda: '🐼 판다', sloth: '🦥 나무늘보', capy: '🦫 카피바라', axolotl: '🦎 아홀로틀', penguin: '🐧 펭귄', fox: '🦊 여우',
    beetle: '🪲 장수풍뎅이', seal: '🦭 물범', tiger: '🐯 호랑이', rainfrog: '🐸 사막비개구리', shark: '🦈 상어' };
  // v3.3.0: 1단계 동물 그리드·2단계 제목용 짧은 한글 이름 (이모지 없이)
  const ANIMAL_SHORT = { shiba: '시바', cat: '고양이', bear: '곰', rabbit: '토끼', dino: '공룡', panda: '판다', sloth: '나무늘보', capy: '카피바라', axolotl: '아홀로틀', penguin: '펭귄', fox: '여우',
    beetle: '장수풍뎅이', seal: '물범', tiger: '호랑이', rainfrog: '사막비개구리', shark: '상어' };
  window.quizkizAvatarV3 = fetch(BASE + 'manifest.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(install)
    .catch(function (e) { window.quizkizAvatarV3Failed = true; console.warn('v3 아바타를 못 읽어 v2 를 써요', e); });

  function install(mf) {
    const list = mf.avatars, byId = {}, byAnimal = {}, firstOf = {};
    list.forEach(function (a) {
      byId['v3:' + a.id] = a;
      (byAnimal[a.animal] = byAnimal[a.animal] || []).push(a);
      if (!firstOf[a.animal]) firstOf[a.animal] = a;
    });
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
    // v3.2.2: 🐾 아바타 미리보기 전체 갤러리 · 동물 칩용 (manifest 의 16동물 · 80종)
    mod.list = function () { return list.slice(); };
    mod.animals = function () { return mf.animals.slice(); };
    mod.animalName = function (k) { return ANIMAL_NAMES[k] || k; };
    mod.animalShortName = function (k) { return ANIMAL_SHORT[k] || k; };

    /* ── v2.6.3: 학생 대기실(lobby) 아바타 선택 패널 ──
       v3.3.0: 2단계 — pickAnimal 이 null 이면 1단계(동물 16마리 4×4 그리드),
               값이 있으면 2단계(그 동물의 옷 5벌 + [← 뒤로]). 레이아웃 상태라서 모듈 안에만 둬요. */
    let pickAnimal = null;
    let pickPin = null;

    function resetPickIfRoomChanged() {
      const pin = (typeof S !== 'undefined' && S && S.pin) ? S.pin : null;
      if (pickPin !== pin) { pickPin = pin; pickAnimal = null; }
    }
    // 옷 이름 앞 낱말만 (예: "사파리 비개구리" → "사파리", "아이스크림 물범" → "아이스크림")
    function outfitLabel(a) {
      const parts = String(a.name || '').split(' ');
      return parts.length > 1 ? parts[0] : (a.name || a.id);
    }
    function currentRowHTML(cur, showRandom) {
      return '<div class="av3-current">' + mod.html(cur, { size: 96, cls: 'av-face' }) +
        '<div class="av3-current-meta"><b class="av3-current-name">' + esc(mod.displayName(cur)) + '</b>' +
        (showRandom ? '<button type="button" class="btn soft sm" data-av3-random>🎲 다시 뽑기</button>' : '') + '</div></div>';
    }
    // 1단계: 동물 16마리 4×4 그리드 (동물 대표 이미지 + 짧은 한글 이름)
    function pickerStep1HTML(cur, curAnimal, chooseOn) {
      let html = '<div class="av3-pick av3-pick-1" data-av3-step="1">' + currentRowHTML(cur, chooseOn);
      if (!chooseOn) return html + '<p class="helper av3-lobby-off">아바타는 랜덤으로 정해졌어요</p></div>';
      html += '<p class="av3-step-label">동물을 골라 보세요 <small>' + mf.animals.length + '마리</small></p>' +
        '<div class="av3-grid" role="group" aria-label="동물 고르기">' + mf.animals.map(function (k) {
          const rep = firstOf[k], on = k === curAnimal, label = ANIMAL_SHORT[k] || k;
          return '<button type="button" class="av3-cell' + (on ? ' on' : '') + '" data-av3-animal="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + esc(label) + '">' +
            '<span class="av3-cell-img">' + (rep ? mod.html('v3:' + rep.id, { size: 56 }) : '') + '</span>' +
            '<span class="av3-cell-name">' + esc(label) + '</span></button>';
        }).join('') + '</div></div>';
      return html;
    }
    // 2단계: [← 뒤로] + 동물 이름, 그 동물의 옷 5벌만 크게
    function pickerStep2HTML(cur, animal, chooseOn) {
      const items = byAnimal[animal] || [], title = ANIMAL_SHORT[animal] || animal;
      return '<div class="av3-pick av3-pick-2" data-av3-step="2" data-av3-picked="' + esc(animal) + '">' +
        '<div class="av3-step2-top">' +
        '<button type="button" class="btn ghost sm av3-back" data-av3-back>← 뒤로</button>' +
        '<b class="av3-step2-title">' + esc(ANIMAL_NAMES[animal] || animal) + '</b></div>' +
        currentRowHTML(cur, chooseOn) +
        (chooseOn
          ? '<p class="av3-step-label">옷을 골라 보세요 <small>' + items.length + '벌</small></p>' +
            '<div class="av3-outfits" role="group" aria-label="' + esc(title) + ' 옷 고르기">' + items.map(function (a) {
              const on = 'v3:' + a.id === cur;
              return '<button type="button" class="av3-opt' + (on ? ' on' : '') + '" data-av3="v3:' + esc(a.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(a.name) + '" aria-label="' + esc(a.name) + '">' +
                mod.html('v3:' + a.id, { size: 64 }) + '<span class="av3-opt-name">' + esc(outfitLabel(a)) + '</span></button>';
            }).join('') + '</div>'
          : '<p class="helper av3-lobby-off">아바타는 랜덤으로 정해졌어요</p>') + '</div>';
    }
    window.stuLobbyAvatarHTML = function (avatar, chooseOn) {
      const cur = norm(avatar || random());
      const animal = animalOf(cur);
      resetPickIfRoomChanged();
      if (!chooseOn) pickAnimal = null;
      if (!chooseOn || !pickAnimal || !byAnimal[pickAnimal]) return pickerStep1HTML(cur, animal, chooseOn);
      return pickerStep2HTML(cur, pickAnimal, chooseOn);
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
      resetPickIfRoomChanged();
      // 2단계 [← 뒤로] → 1단계 동물 그리드로
      if (e.target.closest('[data-av3-back]')) {
        pickAnimal = null;
        if (typeof refreshStudentLobbyAvatar === 'function') refreshStudentLobbyAvatar();
        audio.sfx('pop');
        return true;
      }
      // 2단계: 옷 선택 → 저장하고 2단계를 유지해요 (다른 옷도 눌러 볼 수 있게)
      const opt = e.target.closest('[data-av3]');
      if (opt) { saveLobbyAvatar(opt.dataset.av3); return true; }
      // 1단계: 동물 선택 → 2단계로. 지금 동물과 다르면 그 동물의 옷 중 랜덤으로 바로 바꿔요
      const cell = e.target.closest('[data-av3-animal]');
      if (cell) {
        const k = cell.dataset.av3Animal;
        if (!byAnimal[k]) return true;
        pickAnimal = k;
        if (animalOf(cur) !== k) saveLobbyAvatar(random(k));
        else {
          if (typeof refreshStudentLobbyAvatar === 'function') refreshStudentLobbyAvatar();
          audio.sfx('pop');
        }
        return true;
      }
      // 🎲 다시 뽑기 — 1단계: 80종 중 아무거나 · 2단계: 고른 동물의 옷 중 아무거나
      if (e.target.closest('[data-av3-random]')) {
        saveLobbyAvatar(pickAnimal && byAnimal[pickAnimal] ? random(pickAnimal) : random());
        return true;
      }
      return true;
    };
    // manifest 를 다 읽은 뒤 이미 대기실이 떠 있으면 패널을 다시 그려요
    if (typeof refreshStudentLobbyAvatar === 'function') refreshStudentLobbyAvatar();

    // 🧪 아바타 미리보기: 80종 전체 (v3.2.2 · 16동물)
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
