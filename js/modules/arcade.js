'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.3.2 · js/modules/arcade.js — 공유 오락실 (?game=arcade · ?game={id})
   ───────────────────────────────────────────────────────────────────
   · ?game=arcade       → 로그인·교사 화면 없이 아이들 전용 오락실 선택창 (registry.js QK_GAMES 자동 연동)
   · ?game={id}         → 해당 게임만 바로 전체화면 실행 (dash 사막비개구리 런 · line-pang · retro-stopwatch · fruit-shop · 신규 미니게임)
   · 공유 오락실 전용 시간/판수 (수업 퀴즈런은 그대로 8초/10초):
       line-pang · poop · dash · fruit-shop · 신규 5종 → 10초 / 30초 / 60초  (선택값 localStorage 저장)
       retro-stopwatch         → 1판 / 3판 합산
   · Firebase 0: 오늘의 내 최고 기록은 기기 localStorage(quizkiz.arcade.best.v1)에만 저장
       { date: 'YYYY-MM-DD', records: { 'game:setting': { v, label, at } } } — 날짜가 바뀌면 자동 초기화
   · 최고 기록을 갱신하면 결과 카드에 「🎉 오늘 신기록!」 배지
   · v3.2.1: 오늘 랭킹 — 게임이 끝나면 3글자(한글/영문/숫자 · maxlength=3) 이름을 입력해
       localStorage(quizkiz.arcade.rank.v1) { date, nick, boards: { 'game:setting': [{ name, v, label, at }] } }
       에 상위 10위로 즉시 등록 · 정렬 (같은 이름은 오늘 최고 기록 하나만 · 날짜가 바뀌면 자동 초기화)
   · PC 넓은 화면은 [게임 화면 | 오늘 랭킹] 좌우 2단, 좁은 화면은 게임 바로 아래 컴팩트 랭킹
   · 게임 본체는 퀴즈런과 같은 registry.startRoom 을 #student-root 에 그려서 그대로 재사용해요.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const BEST_KEY = 'quizkiz.arcade.best.v1';
  const PREF_KEY = 'quizkiz.arcade.pref.v1';
  const RANK_KEY = 'quizkiz.arcade.rank.v1';
  const RANK_MAX = 10;
  const QUICK_TIMES = [10, 30, 60];
  const WATCH_ROUNDS = [1, 3];
  let pref = loadPref();
  let run = null;
  let pollId = 0, nextTimer = 0;
  let pendingResult = null; // 결과 카드의 랭킹 등록 대기 정보 { id, setting, v, label }

  function $(id) { return document.getElementById(id); }
  function todayStr(d) {
    const t = d || new Date();
    const m = t.getMonth() + 1, day = t.getDate();
    return t.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }
  function loadPref() {
    const p = { time: 10, rounds: 1 };
    try {
      const o = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
      if (o && typeof o === 'object') {
        if (QUICK_TIMES.indexOf(Number(o.time)) >= 0) p.time = Number(o.time);
        if (WATCH_ROUNDS.indexOf(Number(o.rounds)) >= 0) p.rounds = Number(o.rounds);
      }
    } catch (e) {}
    return p;
  }
  function savePref() { try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)); } catch (e) {} }
  function loadBest() {
    try {
      const o = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (o && o.date === todayStr() && o.records && typeof o.records === 'object') return o;
    } catch (e) {}
    return { date: todayStr(), records: {} }; // 날짜가 바뀌면 자동 초기화
  }
  function saveBest(o) { try { localStorage.setItem(BEST_KEY, JSON.stringify(o)); } catch (e) {} }
  function settingOf(id) {
    const g = (typeof qkGameExact === 'function') ? qkGameExact(id) : null;
    return (g && g.soloTimes) ? pref.time : pref.rounds;
  }
  function settingLabel(id) {
    const s = settingOf(id);
    const g = (typeof qkGameExact === 'function') ? qkGameExact(id) : null;
    if (g && g.soloTimes) return s + '초';
    return s === 1 ? '1판' : (s + '판 합산');
  }
  function bestKey(id, setting) { return id + ':' + setting; }
  function getBest(id, setting) { const b = loadBest(); return b.records[bestKey(id, setting)] || null; }

  /* ── v3.2.1: 오늘 랭킹 (기기 localStorage · 날짜가 바뀌면 자동 초기화) ── */
  function sanitizeNick(v) {
    return String(v == null ? '' : v).replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 3); // 한글/영문/숫자 · 3글자까지
  }
  function loadRank() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(RANK_KEY) || 'null'); } catch (e) { raw = null; }
    const today = todayStr();
    const nick = (raw && typeof raw.nick === 'string') ? sanitizeNick(raw.nick) : '';
    if (raw && raw.date === today && raw.boards && typeof raw.boards === 'object') {
      return { v: 1, date: today, nick: nick, boards: raw.boards };
    }
    return { v: 1, date: today, nick: nick, boards: {} }; // 날짜가 바뀌면 랭킹은 새로 시작 (마지막 이름만 이어서)
  }
  function saveRank(o) { try { localStorage.setItem(RANK_KEY, JSON.stringify(o)); } catch (e) {} }
  function savedNick() { return loadRank().nick || ''; }
  function getRank(id, setting) {
    const list = loadRank().boards[bestKey(id, setting)];
    return Array.isArray(list) ? list.slice(0, RANK_MAX) : [];
  }
  function submitRank(id, setting, name, v, label) {
    const nk = sanitizeNick(name);
    if (!nk) return null;
    const o = loadRank();
    const k = bestKey(id, setting);
    const list = Array.isArray(o.boards[k]) ? o.boards[k].slice() : [];
    const value = Number(v) || 0;
    const at = Date.now();
    const i = list.findIndex(function (x) { return x.name === nk; });
    if (i >= 0) { // 같은 이름은 오늘 최고 기록 하나만 — 더 좋은 점수일 때만 바꿔요
      if (value > (Number(list[i].v) || 0)) list[i] = { name: nk, v: value, label: String(label || ''), at: at };
    } else {
      list.push({ name: nk, v: value, label: String(label || ''), at: at });
    }
    list.sort(function (a, b) { return (Number(b.v) || 0) - (Number(a.v) || 0) || ((a.at || 0) - (b.at || 0)); });
    o.boards[k] = list.slice(0, RANK_MAX);
    o.nick = nk; o.date = todayStr();
    saveRank(o);
    const mine = o.boards[k].find(function (x) { return x.name === nk; });
    const rank = mine ? (o.boards[k].indexOf(mine) + 1) : 0;
    return { name: nk, rank: rank, inTop: rank >= 1 && rank <= RANK_MAX, list: o.boards[k].slice() };
  }
  function rankPanelHTML() {
    if (!run) return '';
    const g = run.game;
    const list = getRank(g.id, run.setting);
    const me = savedNick();
    let body = '';
    if (list.length) {
      body = '<ol class="arc-rank-list">' + list.map(function (x, i) {
        return '<li class="arc-rank-row' + (x.name === me ? ' me' : '') + '" data-rank-idx="' + (i + 1) + '" data-rank-name="' + esc(x.name) + '">' +
          '<span class="arc-rank-no">' + (i + 1) + '.</span>' +
          '<span class="arc-rank-name">' + esc(x.name) + '</span>' +
          '<span class="arc-rank-score">' + esc(x.label) + '</span>' +
          '</li>';
      }).join('') + '</ol>';
    } else {
      body = '<p class="arc-rank-empty">오늘 아직 기록이 없어요.<br>첫 기록의 주인공이 되어 보세요!</p>';
    }
    return '<div class="arc-rank-head"><b>🏆 오늘 랭킹</b><span class="arc-rank-sub">' + g.emoji + ' ' + esc(g.name) + ' · ' + esc(settingLabel(g.id)) + '</span></div>' +
      body +
      '<p class="arc-rank-foot">이 기기에만 저장 · 날짜가 바뀌면 새로 시작</p>';
  }
  function renderRank() {
    const el = $('arcade-rank');
    if (el) el.innerHTML = rankPanelHTML();
  }
  function submitBest(id, setting, v, label) {
    const b = loadBest();
    const k = bestKey(id, setting);
    const prev = b.records[k] || null;
    const value = Number(v) || 0;
    const isNew = !prev || value > (Number(prev.v) || 0); // 오늘 첫 기록도 신기록
    if (isNew) { b.date = todayStr(); b.records[k] = { v: value, label: label, at: Date.now() }; saveBest(b); }
    return { isNew: isNew, best: b.records[k], prev: prev };
  }
  function bestLineHTML(id) {
    const b = getBest(id, settingOf(id));
    return b ? ('🏆 오늘 최고: ' + esc(b.label)) : '오늘 기록 없음 — 첫 기록에 도전!';
  }
  function urlFor(gameId) {
    try {
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('game', gameId || 'arcade');
      return url.toString();
    } catch (e) { return location.href.split('?')[0] + '?game=' + (gameId || 'arcade'); }
  }

  /* ── 선택창 ── */
  function gameCardHTML(g) {
    const best = getBest(g.id, settingOf(g.id));
    const timed = !!g.soloTimes;
    const btn = timed ? ('▶ ' + pref.time + '초로 시작') : ('▶ ' + (pref.rounds === 1 ? '1판' : (pref.rounds + '판 합산')) + ' 시작');
    return '<div class="arc-card" data-arc-card="' + esc(g.id) + '">' +
      '<div class="arc-card-emoji" aria-hidden="true">' + g.emoji + '</div>' +
      '<div class="arc-card-name">' + esc(g.name) + '</div>' +
      '<div class="arc-card-sub">' + esc(g.sub) + '</div>' +
      '<div class="arc-card-boost" title="3등급 거리 부스터 기준">' + esc(g.boostDesc || '') + '</div>' +
      '<div class="arc-card-best" data-arc-best-for="' + esc(g.id) + '">' + (best ? ('🏆 오늘 최고: ' + esc(best.label)) : '오늘 기록 없음 — 첫 기록에 도전!') + '</div>' +
      '<button type="button" class="arc-play-btn" data-arc-game="' + esc(g.id) + '">' + esc(btn) + '</button>' +
      '</div>';
  }
  function homeHTML() {
    const games = (typeof qkAllGames === 'function') ? qkAllGames() : QK_GAMES;
    const timeChips = QUICK_TIMES.map(function (t) {
      return '<button type="button" class="arc-chip' + (pref.time === t ? ' active' : '') + '" data-arc-time="' + t + '" aria-pressed="' + (pref.time === t ? 'true' : 'false') + '">' + t + '초</button>';
    }).join('');
    const roundChips = WATCH_ROUNDS.map(function (r) {
      return '<button type="button" class="arc-chip' + (pref.rounds === r ? ' active' : '') + '" data-arc-rounds="' + r + '" aria-pressed="' + (pref.rounds === r ? 'true' : 'false') + '">' + (r === 1 ? '1판' : '3판 합산') + '</button>';
    }).join('');
    const timedCount = games.filter(function (g) { return !!g.soloTimes; }).length;
    return '<div class="arcade-home">' +
      '<header class="arcade-head">' +
      '<div class="arcade-logo"><span aria-hidden="true">🎮</span> Quizkiz <b>오락실</b></div>' +
      '<p class="arcade-sub">로그인 없이 바로 즐기는 미니게임! 오늘의 내 최고 기록에 도전해 봐요.</p>' +
      '</header>' +
      /* v3.4.0: 🎲 무한 릴레이 바로가기 (v3.7.0: 🔋 배터리 게이지) */
      '<a class="arcade-relay-entry" id="arcade-relay-btn" href="' + esc(urlFor('relay')) + '" data-arc-relay-entry>' +
      '<span class="arc-relay-ico" aria-hidden="true">🎲</span>' +
      '<span class="arc-relay-txt"><b>🔋 배터리 무한 릴레이</b><small>10초마다 랜덤 미니게임 · 배터리가 0%가 되면 끝!</small></span>' +
      '<span class="arc-relay-go" aria-hidden="true">▶</span>' +
      '</a>' +
      '<section class="arcade-opts" aria-label="오락실 설정">' +
      '<div class="arc-opt-row"><span class="arc-opt-label">⏱ 시간 <small>' + timedCount + '종 미니게임 · 10초 / 30초 / 60초</small></span><div class="arc-chips" role="group" aria-label="시간 선택">' + timeChips + '</div></div>' +
      '<div class="arc-opt-row"><span class="arc-opt-label">⏱ 스톱워치 판수 <small>스톱워치 타이밍!</small></span><div class="arc-chips" role="group" aria-label="스톱워치 판수">' + roundChips + '</div></div>' +
      '</section>' +
      '<div class="arcade-grid">' + games.map(gameCardHTML).join('') + '</div>' +
      '<p class="arcade-foot">🏆 오늘 최고 기록과 오늘 랭킹은 이 기기의 localStorage 에만 저장돼요 (날짜가 바뀌면 새로 시작!) · 게임이 끝나면 3글자 이름으로 오늘 랭킹에 오를 수 있어요 · 부스터는 퀴즈런 거리 부스터(+0% · +3% · +6%)와 같은 3등급이에요.</p>' +
      '</div>';
  }
  function playBarHTML(g) {
    return '<button type="button" class="btn ghost sm" data-arc-back>← 오락실</button>' +
      '<span class="arc-play-title" data-arc-title>' + g.emoji + ' ' + esc(g.name) + ' · ' + esc(settingLabel(g.id)) + '</span>' +
      '<span class="arc-play-best" data-arc-best>' + bestLineHTML(g.id) + '</span>';
  }

  /* ── 게임 실행 (퀴즈런과 같은 registry.startRoom 재사용) ── */
  function prepStudentState() {
    try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {}
    try { if (typeof qkStopRoomGame === 'function') qkStopRoomGame(); } catch (e) {}
    S.pin = null; S.phase = 'arcade';
    S.playerId = 'arcade'; S.name = '나';
    const mod = (typeof AV === 'function') ? AV() : null;
    S.avatar = (mod && mod.randomAvatar) ? mod.randomAvatar() : null;
    S.miniDoneKey = null; S.miniLocal = null;
  }
  function startRun(gameId) {
    const g = (typeof qkGameExact === 'function') ? qkGameExact(gameId) : null;
    if (!g) return;
    stopRun();
    hideResult();
    const home = $('arcade-home'), play = $('arcade-play'), bar = $('arcade-play-bar');
    if (home) home.hidden = true;
    if (play) play.hidden = false;
    if (bar) bar.innerHTML = playBarHTML(g);
    window.scrollTo(0, 0);
    prepStudentState();
    run = { id: g.id, game: g, key: '', durMs: 0, setting: settingOf(g.id), mode: g.soloRounds ? 'watch' : 'timed', round: 1, roundsTotal: g.soloRounds ? pref.rounds : 1, results: [], startedAt: 0 };
    renderRank(); // v3.2.1: 게임 화면 옆(모바일은 바로 아래) 오늘 랭킹
    if (g.soloRounds) startStopwatchRound();
    else startTimedRound(g);
  }
  function startTimedRound(g) {
    const durMs = Math.max(1000, pref.time * 1000);
    const now = Date.now();
    const key = g.keyPrefix + 'arc' + now + Math.floor(Math.random() * 1000);
    const meta = {
      state: 'minigame', mode: 'arcade', miniKind: g.miniKind,
      miniMode: g.id === 'dash' ? 1 : g.mode, // v3.2.1: 가시를 피해서는 기본 모드 1종 고정 (서브모드 로테이션 삭제)
      miniKey: key, miniQ: 0, miniSeed: Math.floor(Math.random() * 1e9),
      miniStartedAt: now, miniEndsAt: now + durMs, freePersonal: true, diff: 1, arcade: true,
    };
    S.room = { meta: meta, players: {}, quiz: { questions: [] } };
    run.key = key; run.durMs = durMs; run.startedAt = now;
    const prevBanner = window.__qkNoMiniBanner;
    window.__qkNoMiniBanner = true;
    try {
      qkStartRoomGame(g.id, S.room, meta, {}, 0, key, {});
    } finally { window.__qkNoMiniBanner = prevBanner; }
    pollId = setInterval(pollDone, 120);
  }
  function startStopwatchRound() {
    const g = qkGameExact('retro-stopwatch');
    prepStudentState();
    const now = Date.now();
    const key = 'tarc' + now + Math.floor(Math.random() * 1000);
    const durMs = 10000; // 스톱워치 목표 5~6초 + 시작 클릭 + 결과 1초 여유
    const meta = {
      state: 'minigame', mode: 'arcade', miniKind: g.miniKind, miniMode: 0, miniKey: key, miniQ: 0, miniSeed: 0,
      miniStartedAt: now, miniEndsAt: now + durMs, freePersonal: true, diff: 1, arcade: true,
    };
    S.room = { meta: meta, players: {}, quiz: { questions: [] } };
    run.key = key; run.durMs = durMs; run.startedAt = now;
    const prevBanner = window.__qkNoMiniBanner;
    window.__qkNoMiniBanner = true;
    try { qkStartRoomGame('retro-stopwatch', S.room, meta, {}, 0, key, {}); } finally { window.__qkNoMiniBanner = prevBanner; }
    const bar = $('arcade-play-bar');
    if (bar) {
      const t = bar.querySelector('[data-arc-title]');
      if (t) t.textContent = g.emoji + ' ' + g.name + ' · ' + (run.roundsTotal > 1 ? (run.round + '/' + run.roundsTotal + '판') : '1판');
      const b = bar.querySelector('[data-arc-best]');
      if (b) b.textContent = bestLineHTML(g.id);
    }
    pollId = setInterval(pollDone, 120);
  }
  function pollDone() {
    if (!run) return;
    const active = (typeof qkRoomGameActive === 'function') ? qkRoomGameActive() : !!(S.laserGame || S.spikeGame || S.miniCtl);
    if (S.miniDoneKey === run.key && !active) {
      if (pollId) { clearInterval(pollId); pollId = 0; }
      const payload = S.miniLocal || {};
      onRoundDone(payload);
    }
  }
  function shortTier(res) { return res && res.tier === 'perfect' ? '퍼펙트' : (res && res.tier === 'success' ? '성공' : '실패'); }
  function onRoundDone(payload) {
    const r = run;
    if (!r) return;
    if (r.mode === 'watch') {
      r.results.push(payload || {});
      if (r.round < r.roundsTotal) {
        showInterim(payload || {}, r.round, r.roundsTotal);
        nextTimer = setTimeout(function () {
          nextTimer = 0;
          if (!run) return;
          run.round += 1;
          hideResult();
          startStopwatchRound();
        }, 1500);
        return;
      }
      finishStopwatch();
      return;
    }
    finishTimed(r, payload || {});
  }
  function finishTimed(r, payload) {
    const g = r.game;
    let v = 0, label = '', main = '', extra = '', tierIdx = 0;
    if (g.id === 'line-pang') {
      const lines = Math.max(0, Math.round(Number(payload.lines) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + lines + '줄'; main = lines + '줄! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('line-pang', payload);
    } else if (g.id === 'fruit-shop') {
      const orders = Math.max(0, Math.round(Number(payload.orders) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + orders + '주문'; main = orders + '주문! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('fruit-shop', payload);
    } else if (g.id === 'laundry-sort') {
      const sorted = Math.max(0, Math.round(Number(payload.sorted) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + sorted + '벌'; main = sorted + '벌! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('laundry-sort', payload);
    } else if (g.id === 'burger-stack') {
      const layers = Math.max(0, Math.round(Number(payload.layers) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + layers + '층'; main = layers + '층! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('burger-stack', payload);
    } else if (g.id === 'popcorn-pop') {
      const popped = Math.max(0, Math.round(Number(payload.popped) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 팝콘 ' + popped + '개'; main = popped + '개! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('popcorn-pop', payload);
    } else if (g.id === 'odd-sticker') {
      const cleared = Math.max(0, Math.round(Number(payload.cleared) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + cleared + '판'; main = cleared + '판! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('odd-sticker', payload);
    } else if (g.id === 'ruler-catch') {
      const cm = (payload.bestCm != null && isFinite(Number(payload.bestCm))) ? Number(payload.bestCm) : null;
      const score = Math.round(Number(payload.score) || 0);
      v = score;
      label = score + '점 · ' + (cm != null ? ('최고 ' + cm.toFixed(1) + 'cm') : '놓침');
      main = cm != null ? ('최고 ' + cm.toFixed(1) + 'cm! · ' + score + '점') : ('아쉬워요! · ' + score + '점');
      tierIdx = qkBoostTierOfResult('ruler-catch', payload);
    } else if (g.id === 'dash') {
      const coins = Math.max(0, Math.round(Number(payload.coins) || 0));
      v = coins; label = '코인 ' + coins + '개'; main = '코인 ' + coins + '개 획득!';
      tierIdx = qkBoostTierOfResult('dash', payload);
    } else if (g.id === 'pipe-turn') {
      const solved = Math.max(0, Math.round(Number(payload.solved) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 연결 ' + solved + '개'; main = solved + '개 연결! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('pipe-turn', payload);
    } else if (g.id === 'wood-chop') {
      const chopped = Math.max(0, Math.round(Number(payload.chopped) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + chopped + '개 자름'; main = chopped + '개 자름! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('wood-chop', payload);
    } else if (g.id === 'mole-bonk') {
      const bonks = Math.max(0, Math.round(Number(payload.bonks) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 콕 ' + bonks + '번'; main = bonks + '번 콕! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('mole-bonk', payload);
    } else if (g.id === 'color-mix') {
      const correct = Math.max(0, Math.round(Number(payload.correct) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 정답 ' + correct + '문제'; main = correct + '문제! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('color-mix', payload);
    } else if (g.id === 'cake-pin') {
      const placements = Math.max(0, Math.round(Number(payload.placements) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 꽂기 ' + placements + '번'; main = placements + '번 꽂기! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('cake-pin', payload);
    } else if (g.id === 'croc-tooth') {
      const pulled = Math.max(0, Math.round(Number(payload.pulled) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 이빨 ' + pulled + '개'; main = pulled + '개 뽑기! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('croc-tooth', payload);
    } else if (g.id === 'fly-swat') {
      const hits = Math.max(0, Math.round(Number(payload.hits) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 벌레 ' + hits + '마리'; main = hits + '마리! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('fly-swat', payload);
    } else if (g.id === 'soap-bubble') {
      const baseScore = Math.max(0, Math.round(Number(payload.baseScore) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + baseScore + '점'; main = baseScore + '점! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('soap-bubble', payload);
    } else if (g.id === 'paper-toss') {
      const baseScore = Math.max(0, Math.round(Number(payload.baseScore) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + baseScore + '점'; main = baseScore + '점! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('paper-toss', payload);
    } else if (g.id === 'tissue-wipe') {
      const wipes = Math.max(0, Math.round(Number(payload.wipes) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 닦기 ' + wipes + '번'; main = wipes + '번 닦기! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('tissue-wipe', payload);
    } else if (g.id === 'sneaky-bone') {
      const bones = Math.max(0, Math.round(Number(payload.bones) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 뼈다귀 ' + bones + '개'; main = '뼈다귀 ' + bones + '개! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('sneaky-bone', payload);
    } else if (g.id === 'frame-level') {
      const okN = Math.max(0, Math.round(Number(payload.perfect) || 0) + Math.round(Number(payload.good) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 성공 ' + okN + '번'; main = '성공 ' + okN + '번! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('frame-level', payload);
    } else if (g.id === 'fuse-blow') {
      const clears = Math.max(0, Math.round(Number(payload.clears) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 불기 ' + clears + '번'; main = clears + '번 불기! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('fuse-blow', payload);
    } else if (g.id === 'cat-umbrella') {
      const dry = Math.round(Number(payload.dryness) || 0);
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · 뽀송 ' + dry + '%'; main = '뽀송 ' + dry + '%! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('cat-umbrella', payload);
    } else {
      const score = Math.max(0, Math.round(Number(payload.score) || 0));
      v = score; label = score + '점'; main = score + '점';
      tierIdx = qkBoostTierOfResult(g.id, payload);
    }
    const sub = submitBest(g.id, r.setting, v, label);
    showResult({ game: g, setting: r.setting, settingText: settingLabel(g.id), main: main, extra: extra, tierIdx: tierIdx, sub: sub, v: v, label: label });
  }
  function finishStopwatch() {
    const r = run;
    const g = r.game;
    const results = r.results;
    const total = results.reduce(function (a, x) { return a + (Math.round(Number(x.score) || 0)); }, 0);
    const last = results[results.length - 1] || {};
    let label = '', main = '', extra = '', tierIdx = 0;
    if (r.roundsTotal > 1) {
      label = total + '점 · ' + results.map(shortTier).join(' / ');
      main = r.roundsTotal + '판 합산 ' + total + '점!';
      extra = results.map(function (x, i) { return (i + 1) + '판 ' + shortTier(x) + ' ' + (Math.round(Number(x.score) || 0)) + '점'; }).join(' · ');
      tierIdx = qkBoostTierOfResult('retro-stopwatch', last);
    } else {
      const sc = Math.round(Number(last.score) || 0);
      label = sc + '점 · ' + shortTier(last);
      main = (last.tierLabel || shortTier(last)) + ' · 오차 ' + qkDeltaText(last.deltaMs);
      extra = '실제 ' + ((Number(last.elapsedMs) || 0) / 1000).toFixed(2) + '초 (목표 ' + ((Number(last.targetMs) || 0) / 1000).toFixed(2) + '초)';
      tierIdx = qkBoostTierOfResult('retro-stopwatch', last);
    }
    const sub = submitBest('retro-stopwatch', r.setting, total, label);
    showResult({ game: g, setting: r.setting, settingText: settingLabel(g.id), main: main, extra: extra, tierIdx: tierIdx, sub: sub, v: total, label: label });
  }

  /* ── 결과 카드 + 3글자 이름 랭킹 등록 (v3.2.1) ── */
  function nickBoxHTML(nick) {
    return '<div class="arc-nick" id="arc-nick">' +
      '<label class="arc-nick-label" for="arc-nick-input">🏆 오늘 랭킹에 남길 3글자 이름</label>' +
      '<div class="arc-nick-row">' +
      '<input class="arc-nick-input" id="arc-nick-input" type="text" maxlength="3" autocomplete="off" spellcheck="false" placeholder="3글자" aria-label="오늘 랭킹에 남길 3글자 이름 (한글·영문·숫자)" value="' + esc(nick || '') + '">' +
      '<button type="button" class="btn primary sm" data-arc-nick-save>등록</button>' +
      '</div>' +
      '<p class="arc-nick-msg" id="arc-nick-msg">한글·영문·숫자 3글자까지 · 마지막에 쓴 이름은 다음 판에 미리 채워져요</p>' +
      '</div>';
  }
  function saveNickname() {
    const input = $('arc-nick-input');
    if (!input || !pendingResult) return;
    const name = sanitizeNick(input.value);
    input.value = name;
    const msg = $('arc-nick-msg');
    if (!name) {
      if (msg) { msg.textContent = '한글·영문·숫자로 1~3글자를 입력해 주세요!'; msg.classList.add('err'); }
      try { input.focus(); } catch (e) {}
      return;
    }
    const res = submitRank(pendingResult.id, pendingResult.setting, name, pendingResult.v, pendingResult.label);
    if (!res) return;
    renderRank(); // 오늘 랭킹에 즉시 반영 (정렬 + 내 이름 강조)
    const box = $('arc-nick');
    if (box) {
      box.innerHTML = '<p class="arc-nick-done" id="arc-nick-done" data-rank-name="' + esc(res.name) + '" data-rank-pos="' + res.rank + '">✅ <b>' + esc(res.name) + '</b> — 오늘 랭킹 <b>' + res.rank + '위</b>' + (res.inTop ? '에 올랐어요!' : ' 밖이에요. 다음 판에 도전!') + '</p>';
    }
    if (typeof toast === 'function') toast('🏆 ' + res.name + ' — 오늘 랭킹 ' + res.rank + '위!');
  }
  function showResult(o) {
    const box = $('arcade-result');
    if (!box) return;
    const s = o.sub || {};
    const isNew = !!s.isNew;
    const best = s.best || null;
    const tierIdx = (typeof qkClampTier === 'function') ? qkClampTier(o.tierIdx) : 0;
    const pct = qkBoostPct(tierIdx), m = qkBoostM(tierIdx);
    pendingResult = { id: o.game.id, setting: (o.setting != null ? o.setting : settingOf(o.game.id)), v: Number(o.v) || 0, label: o.label || o.main || '' };
    const stage = $('arcade-stage'); if (stage) stage.hidden = true; // 결과 카드가 게임 화면 자리에 (랭킹은 옆/아래에 그대로)
    box.hidden = false;
    box.dataset.arcNew = isNew ? '1' : '0';
    box.innerHTML = '<div class="arc-result-card" id="arc-result-card" data-new="' + (isNew ? '1' : '0') + '" data-arc-game-result="' + esc(o.game.id) + '" data-tier="' + tierIdx + '" data-boost="' + pct + '" data-score="' + pendingResult.v + '">' +
      '<div class="arc-res-emoji" aria-hidden="true">' + o.game.emoji + '</div>' +
      '<div class="arc-res-game">' + esc(o.game.name) + ' · ' + esc(o.settingText) + '</div>' +
      (isNew ? '<div class="arc-new-badge" id="arc-new-badge">🎉 오늘 신기록!</div>' : '') +
      '<div class="arc-res-main">' + esc(o.main) + '</div>' +
      (o.extra ? '<div class="arc-res-extra">' + esc(o.extra) + '</div>' : '') +
      '<div class="arc-res-boost">퀴즈런 거리 부스터 <b>+' + pct + '% (+' + m + 'm)</b></div>' +
      '<div class="arc-res-best" id="arc-res-best">' + (best ? ('🏆 오늘 최고: ' + esc(best.label)) : '') + '</div>' +
      nickBoxHTML(savedNick()) +
      '<div class="arc-res-actions"><button type="button" class="btn primary" data-arc-again>🔁 다시 하기</button><button type="button" class="btn ghost" data-arc-home>← 오락실</button></div>' +
      '</div>';
    const bar = $('arcade-play-bar');
    if (bar) { const b = bar.querySelector('[data-arc-best]'); if (b) b.textContent = bestLineHTML(o.game.id); }
    renderRank();
    const card = document.getElementById('arc-result-card');
    if (card) card.focus && card.focus();
  }
  function showInterim(res, rnd, totalR) {
    const box = $('arcade-result');
    if (!box) return;
    const sc = Math.round(Number(res.score) || 0);
    box.hidden = false;
    box.dataset.arcNew = '0';
    box.innerHTML = '<div class="arc-result-card arc-interim" id="arc-result-card" data-new="0">' +
      '<div class="arc-res-emoji" aria-hidden="true">⏱️</div>' +
      '<div class="arc-res-game">' + rnd + ' / ' + totalR + '판 결과</div>' +
      '<div class="arc-res-main">' + esc(res.tierLabel || shortTier(res)) + ' · ' + sc + '점</div>' +
      '<div class="arc-res-extra">다음 판 준비 중…</div>' +
      '</div>';
  }
  function hideResult() {
    const box = $('arcade-result'); if (box) { box.hidden = true; box.innerHTML = ''; box.dataset.arcNew = '0'; }
    const stage = $('arcade-stage'); if (stage) stage.hidden = false;
    pendingResult = null;
  }

  function stopRun() {
    if (pollId) { clearInterval(pollId); pollId = 0; }
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = 0; }
    run = null;
    try { if (typeof stopStudentMiniGames === 'function') stopStudentMiniGames(); } catch (e) {}
    try { if (typeof qkStopRoomGame === 'function') qkStopRoomGame(); } catch (e) {}
    if (typeof S !== 'undefined' && S) {
      S.room = null; S.miniCtl = null; S.miniDoneKey = null; S.miniLocal = null;
      S.playerId = null; S.avatar = null; S.name = ''; S.pin = null;
    }
    window.__qkNoMiniBanner = false;
    pendingResult = null;
    const rk = $('arcade-rank'); if (rk) rk.innerHTML = '';
    const root = $('student-root');
    if (root) root.innerHTML = '';
  }
  function backHome() {
    stopRun();
    hideResult();
    const play = $('arcade-play'), home = $('arcade-home');
    if (play) play.hidden = true;
    if (home) { home.hidden = false; home.innerHTML = homeHTML(); }
    window.scrollTo(0, 0);
  }
  function again() { if (!run) return; const id = run.id; startRun(id); }

  /* ── 부트 (?game=... 일 때만 true) ── */
  function tryBoot() {
    const params = new URLSearchParams(location.search);
    const gameParam = params.get('game');
    if (!gameParam) return false;
    // v3.4.0: ?game=relay → 🎲 무한 릴레이 (v3.7.0: 🔋 배터리 게이지 · js/modules/relay.js)
    if (gameParam === 'relay') {
      if (window.QKRelay && typeof window.QKRelay.tryBoot === 'function') return window.QKRelay.tryBoot();
      return false;
    }
    const isHome = gameParam === 'arcade';
    const direct = isHome ? null : ((typeof qkGameExact === 'function') ? qkGameExact(gameParam) : null);
    if (!isHome && !direct) return false; // 모르는 값이면 평소 화면 그대로
    if (params.get('t') != null) { const t = Number(params.get('t')); if (QUICK_TIMES.indexOf(t) >= 0) pref.time = t; }
    if (params.get('r') != null) { const r = Number(params.get('r')); if (WATCH_ROUNDS.indexOf(r) >= 0) pref.rounds = r; }
    document.body.classList.add('arcade-mode');
    document.body.dataset.arcade = isHome ? 'home' : direct.id;
    if (typeof showScreen === 'function') showScreen('arcade');
    else {
      document.body.classList.remove('booting');
      document.body.dataset.screen = 'arcade';
      document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-arcade'); });
    }
    const root = $('arcade-root');
    if (!root) return true;
    root.innerHTML = '<div id="arcade-home"></div>' +
      '<div id="arcade-play" hidden>' +
        '<div class="arcade-play-bar" id="arcade-play-bar"></div>' +
        '<div class="arcade-play-body">' +
          '<div class="arcade-main" id="arcade-main">' +
            '<div id="arcade-stage"></div>' +
            '<div id="arcade-result" class="arc-result" hidden></div>' +
          '</div>' +
          '<aside class="arcade-rank" id="arcade-rank" aria-label="오늘 랭킹"></aside>' +
        '</div>' +
      '</div>';
    const stage = $('arcade-stage');
    const sr = $('student-root');
    if (stage && sr && sr.parentNode !== stage) stage.appendChild(sr); // 오락실 게임도 #student-root 에 그려요
    const home = $('arcade-home');
    home.innerHTML = homeHTML();
    root.addEventListener('click', function (e) {
      const gm = e.target.closest('[data-arc-game]');
      if (gm) { audio.sfx('pop'); startRun(gm.dataset.arcGame); return; }
      const tm = e.target.closest('[data-arc-time]');
      if (tm) { pref.time = Number(tm.dataset.arcTime) || 10; savePref(); audio.sfx('pop'); $('arcade-home').innerHTML = homeHTML(); return; }
      const rd = e.target.closest('[data-arc-rounds]');
      if (rd) { pref.rounds = Number(rd.dataset.arcRounds) || 1; savePref(); audio.sfx('pop'); $('arcade-home').innerHTML = homeHTML(); return; }
      if (e.target.closest('[data-arc-back]') || e.target.closest('[data-arc-home]')) { audio.sfx('pop'); backHome(); return; }
      if (e.target.closest('[data-arc-again]')) { audio.sfx('pop'); again(); return; }
      if (e.target.closest('[data-arc-nick-save]')) { audio.sfx('pop'); saveNickname(); return; }
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target || e.target.id !== 'arc-nick-input') return;
      e.preventDefault();
      saveNickname();
    });
    if (direct) startRun(direct.id);
    return true;
  }

  window.QKArcade = {
    BEST_KEY: BEST_KEY, PREF_KEY: PREF_KEY, RANK_KEY: RANK_KEY, RANK_MAX: RANK_MAX,
    tryBoot: tryBoot, urlFor: urlFor, todayStr: todayStr,
    loadBest: loadBest, getBest: getBest, submitBest: submitBest, settingOf: settingOf,
    loadRank: loadRank, getRank: getRank, submitRank: submitRank, renderRank: renderRank,
    sanitizeNick: sanitizeNick, savedNick: savedNick, saveNickname: saveNickname,
    start: startRun, backHome: backHome, again: again,
    getState: function () { return { pref: Object.assign({}, pref), run: run ? { id: run.id, key: run.key, setting: run.setting, round: run.round, roundsTotal: run.roundsTotal, results: run.results.slice() } : null }; },
  };
})();
