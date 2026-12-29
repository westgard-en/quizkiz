'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.2.0 · js/modules/arcade.js — 공유 오락실 (?game=arcade · ?game={id})
   ───────────────────────────────────────────────────────────────────
   · ?game=arcade       → 로그인·교사 화면 없이 아이들 전용 오락실 선택창 (registry.js QK_GAMES 자동 연동)
   · ?game={id}         → 해당 게임만 바로 전체화면 실행 (poop · dash · line-pang · retro-stopwatch)
   · 공유 오락실 전용 시간/판수 (수업 퀴즈런은 그대로 8초/10초):
       line-pang · poop · dash → 10초 / 30초 / 60초  (선택값 localStorage 저장)
       retro-stopwatch         → 1판 / 3판 합산
   · Firebase 0: 오늘의 내 최고 기록은 기기 localStorage(quizkiz.arcade.best.v1)에만 저장
       { date: 'YYYY-MM-DD', records: { 'game:setting': { v, label, at } } } — 날짜가 바뀌면 자동 초기화
   · 최고 기록을 갱신하면 결과 카드에 「🎉 오늘 신기록!」 배지
   · 게임 본체는 퀴즈런과 같은 registry.startRoom 을 #student-root 에 그려서 그대로 재사용해요.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  const BEST_KEY = 'quizkiz.arcade.best.v1';
  const PREF_KEY = 'quizkiz.arcade.pref.v1';
  const QUICK_TIMES = [10, 30, 60];
  const WATCH_ROUNDS = [1, 3];
  let pref = loadPref();
  let run = null;
  let pollId = 0, nextTimer = 0;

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
    return '<div class="arcade-home">' +
      '<header class="arcade-head">' +
      '<div class="arcade-logo"><span aria-hidden="true">🎮</span> Quizkiz <b>오락실</b></div>' +
      '<p class="arcade-sub">로그인 없이 바로 즐기는 미니게임! 오늘의 내 최고 기록에 도전해 봐요.</p>' +
      '</header>' +
      '<section class="arcade-opts" aria-label="오락실 설정">' +
      '<div class="arc-opt-row"><span class="arc-opt-label">⏱ 시간 <small>한 줄 팡! · 똥피하기 · 가시를 피해서</small></span><div class="arc-chips" role="group" aria-label="시간 선택">' + timeChips + '</div></div>' +
      '<div class="arc-opt-row"><span class="arc-opt-label">⏱ 스톱워치 판수 <small>스톱워치 타이밍!</small></span><div class="arc-chips" role="group" aria-label="스톱워치 판수">' + roundChips + '</div></div>' +
      '</section>' +
      '<div class="arcade-grid">' + games.map(gameCardHTML).join('') + '</div>' +
      '<p class="arcade-foot">🏆 오늘 최고 기록은 이 기기의 localStorage 에만 저장돼요 (날짜가 바뀌면 새로 시작!) · 부스터는 퀴즈런 거리 부스터(+0% · +3% · +6%)와 같은 3등급이에요.</p>' +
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
    if (g.soloRounds) startStopwatchRound();
    else startTimedRound(g);
  }
  function startTimedRound(g) {
    const durMs = Math.max(1000, pref.time * 1000);
    const now = Date.now();
    const key = g.keyPrefix + 'arc' + now + Math.floor(Math.random() * 1000);
    const meta = {
      state: 'minigame', mode: 'arcade', miniKind: g.miniKind,
      miniMode: g.id === 'dash' ? (1 + Math.floor(Math.random() * 4)) : g.mode,
      miniKey: key, miniQ: 0, miniSeed: Math.floor(Math.random() * 1e9),
      miniStartedAt: now, miniEndsAt: now + durMs, freePersonal: true, diff: 1, arcade: true,
    };
    S.room = { meta: meta, players: {}, quiz: { questions: [] } };
    run.key = key; run.durMs = durMs; run.startedAt = now;
    const prevBanner = window.__qkNoMiniBanner;
    window.__qkNoMiniBanner = true;
    try {
      qkStartRoomGame(g.id, S.room, meta, {}, 0, key, g.id === 'poop' ? { durationMs: durMs } : {});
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
    let v = 0, label = '', main = '', tierIdx = 0;
    if (g.id === 'line-pang') {
      const lines = Math.max(0, Math.round(Number(payload.lines) || 0));
      const score = Math.round(Number(payload.score) || 0);
      v = score; label = score + '점 · ' + lines + '줄'; main = lines + '줄! · ' + score + '점';
      tierIdx = qkBoostTierOfResult('line-pang', payload);
    } else if (g.id === 'dash') {
      const coins = Math.max(0, Math.round(Number(payload.coins) || 0));
      v = coins; label = '코인 ' + coins + '개'; main = '코인 ' + coins + '개 획득!';
      tierIdx = qkBoostTierOfResult('dash', payload);
    } else { // poop
      const hits = (payload.hits != null) ? Math.max(0, Math.round(Number(payload.hits) || 0)) : Math.max(0, Math.round(Number(payload.hit) || 0));
      const hit = Math.max(0, Math.round(Number(payload.hit) || 0));
      v = -hits; label = hits === 0 ? '한 번도 안 맞음!' : ('맞은 ' + hits + '번'); main = hits === 0 ? '완벽 회피! 맞은 0번' : ('맞은 ' + hits + '번');
      tierIdx = qkBoostTierOfResult('poop', { hit: hit });
    }
    const sub = submitBest(g.id, r.setting, v, label);
    showResult({ game: g, settingText: settingLabel(g.id), main: main, extra: '', tierIdx: tierIdx, sub: sub });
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
    showResult({ game: g, settingText: settingLabel(g.id), main: main, extra: extra, tierIdx: tierIdx, sub: sub });
  }

  /* ── 결과 카드 ── */
  function showResult(o) {
    const box = $('arcade-result');
    if (!box) return;
    const s = o.sub || {};
    const isNew = !!s.isNew;
    const best = s.best || null;
    const tierIdx = (typeof qkClampTier === 'function') ? qkClampTier(o.tierIdx) : 0;
    const pct = qkBoostPct(tierIdx), m = qkBoostM(tierIdx);
    box.hidden = false;
    box.dataset.arcNew = isNew ? '1' : '0';
    box.innerHTML = '<div class="arc-result-card" id="arc-result-card" data-new="' + (isNew ? '1' : '0') + '" data-arc-game-result="' + esc(o.game.id) + '" data-tier="' + tierIdx + '" data-boost="' + pct + '">' +
      '<div class="arc-res-emoji" aria-hidden="true">' + o.game.emoji + '</div>' +
      '<div class="arc-res-game">' + esc(o.game.name) + ' · ' + esc(o.settingText) + '</div>' +
      (isNew ? '<div class="arc-new-badge" id="arc-new-badge">🎉 오늘 신기록!</div>' : '') +
      '<div class="arc-res-main">' + esc(o.main) + '</div>' +
      (o.extra ? '<div class="arc-res-extra">' + esc(o.extra) + '</div>' : '') +
      '<div class="arc-res-boost">퀴즈런 거리 부스터 <b>+' + pct + '% (+' + m + 'm)</b></div>' +
      '<div class="arc-res-best" id="arc-res-best">' + (best ? ('🏆 오늘 최고: ' + esc(best.label)) : '') + '</div>' +
      '<div class="arc-res-actions"><button type="button" class="btn primary" data-arc-again>🔁 다시 하기</button><button type="button" class="btn ghost" data-arc-home>← 오락실</button></div>' +
      '</div>';
    const bar = $('arcade-play-bar');
    if (bar) { const b = bar.querySelector('[data-arc-best]'); if (b) b.textContent = bestLineHTML(o.game.id); }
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
  function hideResult() { const box = $('arcade-result'); if (box) { box.hidden = true; box.innerHTML = ''; } }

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
      '<div id="arcade-play" hidden><div class="arcade-play-bar" id="arcade-play-bar"></div><div id="arcade-stage"></div></div>' +
      '<div id="arcade-result" class="arc-result" hidden></div>';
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
    });
    if (direct) startRun(direct.id);
    return true;
  }

  window.QKArcade = {
    BEST_KEY: BEST_KEY, PREF_KEY: PREF_KEY,
    tryBoot: tryBoot, urlFor: urlFor, todayStr: todayStr,
    loadBest: loadBest, getBest: getBest, submitBest: submitBest, settingOf: settingOf,
    start: startRun, backHome: backHome, again: again,
    getState: function () { return { pref: Object.assign({}, pref), run: run ? { id: run.id, key: run.key, setting: run.setting, round: run.round, roundsTotal: run.roundsTotal, results: run.results.slice() } : null }; },
  };
})();
