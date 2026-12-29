/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/race-mode.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 로봇탈출 레이스 · 스피드 레이스 · 팀 파워업 · 3레인 레이저
   · 교사 사진 로봇 얼굴(이 기기 localStorage 전용: loadRobotFace · onRobotFaceFile · robotHeadHTML)
   · ① 스피드 레이스(보물섬) · 🤖 로봇탈출 레이스 교사 칠판(경마식 트랙 · 하위 20% 역전 보상 · 황금 스프링)
   · ② 팀 파워업(2~4팀 · 연속 정답 2배 · 방어막 · 역전 부스트) · ② 전원 3레인 레이저 피하기(학생 미니게임)
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ───────────────────────── v1.8: 교사 사진 로봇 얼굴 (이 기기 로컬 전용) ───────────────────────── */
function loadRobotFace() {
  try { T.robotFace = localStorage.getItem(ROBOT_FACE_KEY) || null; } catch (e) { T.robotFace = null; }
  return T.robotFace;
}
function saveRobotFaceDataUrl(dataUrl) {
  if (!dataUrl) return;
  T.robotFace = dataUrl;
  try { localStorage.setItem(ROBOT_FACE_KEY, dataUrl); } catch (e) { console.warn('로봇 얼굴 저장 실패(용량)', e); toast('사진을 저장하지 못했어요. 더 작은 사진으로 다시 시도해 주세요.'); }
}
function clearRobotFace() {
  T.robotFace = null;
  try { localStorage.removeItem(ROBOT_FACE_KEY); } catch (e) {}
  refreshRobotFaceUI();
  toast('기본 로봇 얼굴로 바꿨어요.');
}
// v1.8.1: 기본 거대 로봇 일러스트 (아무 사진도 없을 때 · assets/avatars/robot-default.webp 투명 배경)
function defaultRobotHeadHTML(size) {
  const s = Number(size) || 64;
  return '<span class="robot-illus" style="width:' + s + 'px;height:' + Math.round(s * 1.22) + 'px">' +
    '<img src="assets/avatars/robot-default.webp" alt="기본 거대 로봇" draggable="false"></span>';
}
// 로봇 머리 (교사 사진이 있으면 원형 크롭 사진, 없으면 기본 거대 로봇 일러스트). 서버에는 절대 올리지 않아요.
function robotHeadHTML(size) {
  const s = Number(size) || 64;
  if (T.robotFace) {
    return '<span class="robot-photo" style="width:' + s + 'px;height:' + s + 'px"><img src="' + esc(T.robotFace) + '" alt="선생님 사진 로봇 얼굴"></span>';
  }
  return defaultRobotHeadHTML(s);
}
function refreshRobotFaceUI() {
  const box = $('#robot-face-preview');
  if (box) box.innerHTML = robotHeadHTML(60);
  const st = $('#robot-face-status');
  if (st) st.textContent = T.robotFace ? '📷 내 사진 로봇 얼굴 사용 중 (이 기기 전용)' : '기본 로봇 얼굴';
  const resetBtn = $('#robot-face-reset');
  if (resetBtn) resetBtn.disabled = !T.robotFace;
  const boardRobot = $('#rv-robot-head');
  if (boardRobot) boardRobot.innerHTML = robotHeadHTML(Number(boardRobot.dataset.size) || 120);
  const stuRobot = document.querySelector('.rs-robot');
  if (stuRobot) stuRobot.classList.toggle('photo', !!T.robotFace);
}
// 업로드한 이미지 → 정사각형 중앙 크롭 → 200px → JPEG DataURL (서버 전송 0)
function onRobotFaceFile(ev) {
  const input = ev && ev.target;
  const file = input && input.files && input.files[0];
  if (!file) return;
  if (!/^image\//.test(file.type || '')) { toast('이미지 파일(png · jpg)을 올려 주세요.'); input.value = ''; return; }
  const reader = new FileReader();
  reader.onload = function () {
    const img = new Image();
    img.onload = function () {
      try {
        const size = ROBOT_FACE_SIZE;
        const cv = document.createElement('canvas');
        cv.width = size; cv.height = size;
        const ctx = cv.getContext('2d');
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = ((img.naturalWidth || img.width) - side) / 2;
        const sy = ((img.naturalHeight || img.height) - side) / 2;
        ctx.save();
        ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        ctx.restore();
        const dataUrl = cv.toDataURL('image/jpeg', 0.82);
        saveRobotFaceDataUrl(dataUrl);
        refreshRobotFaceUI();
        toast('선생님 사진을 로봇 얼굴로 저장했어요! (이 기기에만 저장)');
      } catch (e) {
        console.warn('로봇 얼굴 변환 실패', e);
        toast('사진을 처리하지 못했어요. 다른 사진으로 시도해 주세요.');
      }
    };
    img.onerror = function () { toast('사진을 불러오지 못했어요. 다른 사진으로 시도해 주세요.'); };
    img.src = String(reader.result || '');
  };
  reader.onerror = function () { toast('사진을 읽지 못했어요.'); };
  reader.readAsDataURL(file);
  input.value = '';
}
/* ── ① 스피드 레이스 (보물섬 테마) ── */
// 이동 칸 = 시간 가중 점수 비율(0~1) × 25% (최소 5%) → 선잇기 부분 점수(match)도 비례해서 이동!
function raceBaseMove(gained, points) {
  const p = Number(points) || 0;
  const g = Number(gained) || 0;
  if (p <= 0 || g <= 0) return 0;
  const ratio = clamp(g / p, 0, 1);
  return Math.max(RACE_MIN_MOVE, Math.round(ratio * RACE_MAX_MOVE));
}
// 이번 이동이 부스터 타일(30%·60%)을 밟거나 지나가면 그 타일 위치를 돌려줘요
function raceBoosterTileHit(prevPos, endPos, tiles) {
  const list = tiles || RACE_BOOSTER_TILES;
  for (let i = 0; i < list.length; i++) {
    if (prevPos < list[i] && endPos >= list[i]) return list[i];
  }
  return null;
}
// 한 문제의 레이스 이동 계산 (순수 함수)
// opts: { prevPos, gained, points, autoBoost, tiles }
function computeRaceMove(opts) {
  const o = opts || {};
  const prevPos = clamp(Number(o.prevPos) || 0, 0, RACE_FINISH);
  const base = raceBaseMove(o.gained, o.points);
  const tile = (base > 0) ? raceBoosterTileHit(prevPos, prevPos + base, o.tiles || RACE_BOOSTER_TILES) : null;
  const auto = !!o.autoBoost && base > 0;
  let mult = 1, boost = '';
  if (tile !== null) { mult = 2; boost = 'tile'; }
  if (auto) { mult = 2; boost = (tile !== null) ? 'both' : 'auto'; } // 부스터는 겹쳐도 최대 2배
  const move = (base > 0) ? base * mult : 0;
  const pos = Math.min(RACE_FINISH, prevPos + move);
  return { prevPos: prevPos, base: base, move: pos - prevPos, pos: pos, boost: boost, tile: tile, auto: auto, finished: pos >= RACE_FINISH };
}
// beforeQ 문제 이전까지의 이동 위치 (기록 rec.pos 기준)
function racePositionsBefore(room, beforeQ) {
  const out = {};
  const players = (room && room.players) || {};
  Object.keys(players).forEach(function (pid) {
    let pos = 0;
    const answers = (players[pid] && players[pid].answers) || {};
    Object.keys(answers).forEach(function (qi) {
      if (Number(qi) >= beforeQ) return;
      const rec = answers[qi];
      if (rec && typeof rec.pos === 'number' && rec.pos > pos) pos = rec.pos;
    });
    out[pid] = Math.min(RACE_FINISH, pos);
  });
  return out;
}
// 역전 장치: 매 3문제(4번째·7번째…) 시작 때 뒤처진 절반에게 자동 부스터(다음 정답 2배 이동)
function raceAutoBoostSet(room, qIndex) {
  const set = {};
  const q = Number(qIndex) || 0;
  if (q <= 0 || q % RACE_AUTOBOOST_EVERY !== 0) return set;
  const positions = racePositionsBefore(room, q);
  const ids = Object.keys(positions);
  if (ids.length < 2) return set;
  const bottomCount = Math.floor(ids.length / 2);
  if (bottomCount < 1) return set;
  const sorted = ids.slice().sort(function (a, b) {
    return (positions[a] - positions[b]) || String(a).localeCompare(String(b));
  });
  sorted.slice(0, bottomCount).forEach(function (pid) { set[pid] = true; });
  return set;
}
// 방 전체의 레이스 현황 (트랙 · 시상식용)
function computeRaceState(room) {
  const players = (room && room.players) || {};
  const meta = (room && room.meta) || {};
  const curQ = Number(meta.qIndex) || 0;
  const live = (meta.state === 'question' || meta.state === 'intro');
  const autoSet = live ? raceAutoBoostSet(room, curQ) : {};
  const list = Object.keys(players).map(function (pid) {
    const p = players[pid] || {};
    const answers = p.answers || {};
    let pos = 0, finishQ = null, finishMs = 0, tilesHit = 0, autoUsed = 0;
    Object.keys(answers).forEach(function (qi) {
      const rec = answers[qi];
      if (!rec) return;
      const n = Number(qi);
      if (typeof rec.pos === 'number') {
        if (rec.pos > pos) pos = rec.pos;
        if (rec.pos >= RACE_FINISH && finishQ === null) { finishQ = n; finishMs = Number(rec.ms) || 0; }
      }
      if (rec.boost === 'tile' || rec.boost === 'both') tilesHit++;
      if (rec.boost === 'auto' || rec.boost === 'both') autoUsed++;
    });
    pos = Math.min(RACE_FINISH, pos);
    return {
      id: pid, name: p.name || '친구', pos: pos, finished: pos >= RACE_FINISH,
      finishQ: finishQ, finishMs: finishMs, autoBoost: !!autoSet[pid],
      tilesHit: tilesHit, autoUsed: autoUsed, score: Number(p.score) || 0,
    };
  });
  const ranking = list.slice().sort(function (a, b) {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) {
      return ((a.finishQ || 0) - (b.finishQ || 0)) || ((a.finishMs || 0) - (b.finishMs || 0)) || a.name.localeCompare(b.name, 'ko');
    }
    return (b.pos - a.pos) || (b.score - a.score) || a.name.localeCompare(b.name, 'ko');
  });
  const winners = ranking.filter(function (r) { return r.finished; });
  return { players: list, ranking: ranking, winner: winners.length ? winners[0] : null, finishedCount: winners.length, autoSet: autoSet };
}
function raceTrackInnerHTML(room) {
  const rs = computeRaceState(room);
  const rows = rs.ranking;
  const winner = rs.winner;
  const head = '<div class="race-head">' +
    '<span class="race-title">🏴‍☠️ 스피드 레이스 · 보물섬</span>' +
    '<span class="race-legend"><span class="race-legend-tile">⚡</span> 부스터 타일 30%·60% → 2배 이동</span>' +
    (winner
      ? '<span class="race-winner-banner" id="race-winner">🏆 ' + esc(winner.name) + ' 첫 도착!</span>'
      : '<span class="race-hint-line">정답 → 앞으로! 부분 점수는 비례 이동</span>') +
    '</div>';
  const lanes = rows.map(function (r, i) {
    const pos = clamp(r.pos, 0, RACE_FINISH);
    const color = avatarColor(r.name);
    return '<div class="race-lane" data-race-pid="' + esc(r.id) + '" data-race-pos="' + pos + '" data-race-rank="' + (i + 1) + '">' +
      '<div class="race-lane-head">' +
      '<span class="race-rank">' + (i + 1) + '</span>' +
      '<i class="avatar sm" style="background:' + color + '" aria-hidden="true">' + esc(initialOf(r.name)) + '</i>' +
      '<span class="race-name">' + esc(r.name) + '</span>' +
      (r.autoBoost ? '<span class="race-badge auto">🚀 자동 부스터</span>' : '') +
      (r.finished ? '<span class="race-badge finish">🏁 도착</span>' : '') +
      (r.tilesHit ? '<span class="race-badge tile" title="부스터 타일 ' + r.tilesHit + '번">⚡' + r.tilesHit + '</span>' : '') +
      '<span class="race-pct">' + pos + '%</span>' +
      '</div>' +
      '<div class="race-lane-track">' +
      '<div class="race-lane-fill" style="width:' + pos + '%"></div>' +
      '<span class="race-tile" style="left:30%" title="부스터 타일 30%">⚡</span>' +
      '<span class="race-tile" style="left:60%" title="부스터 타일 60%">⚡</span>' +
      '<span class="race-flag" aria-hidden="true">🏴‍☠️</span>' +
      '<span class="race-runner" style="left:calc((100% - 30px) * ' + (pos / 100).toFixed(3) + '); background:' + color + '">' + esc(initialOf(r.name)) + '</span>' +
      '</div>' +
      '</div>';
  }).join('');
  return head + '<div class="race-lanes">' + lanes + '</div>';
}
function raceTrackHTML(room) {
  if (!Object.keys((room && room.players) || {}).length) return '';
  return '<div class="race-track" id="race-track" role="status" aria-label="보물섬 스피드 레이스 트랙">' + raceTrackInnerHTML(room) + '</div>';
}

/* ═════════════════════════ v1.8: 🤖 로봇탈출 레이스 ═════════════════════════ */
// 5문항 이하 → 없음 · 10문항 미만 → 중간 1회 · 10문항 이상 → 5·10·15번 문제 직후(최대 3회)
function raceV18LaserAfter(total) {
  const n = Number(total) || 0;
  if (n <= 5) return [];
  if (n < 10) return [Math.floor(n / 2)];
  const out = [];
  for (let k = 5; k <= n; k += 5) { out.push(k); if (out.length >= 3) break; }
  return out;
}
function raceV18MiniKey(kind, qIndex) { return (kind === 'laser' ? 'l' : 'c') + (Number(qIndex) || 0); }
// 레이저 계획(발사 3회): 각 발사마다 안전한 레인 하나 — 나머지 두 레인에 빨간 예고선 → 레이저 발사
function raceV18LaserPlan(seed) {
  const rnd = mulberry32(hashStr('laser|' + (Number(seed) || 0)));
  const shots = [];
  let prevSafe = -1;
  for (let i = 0; i < LASER_SHOTS; i++) {
    let safe = Math.floor(rnd() * LASER_LANES) % LASER_LANES;
    if (safe === prevSafe) safe = (safe + 1 + Math.floor(rnd() * (LASER_LANES - 1))) % LASER_LANES;
    prevSafe = safe;
    const base = LASER_LEAD_MS + i * LASER_CYCLE_MS;
    shots.push({ safe: safe, warnStart: base, fireStart: base + LASER_WARN_MS, fireEnd: base + LASER_WARN_MS + LASER_FIRE_MS });
  }
  return shots;
}
// 현재 위치 기준 하위 20% (최소 1명) — 결정적(같은 데이터 → 같은 결과)
function raceV18BottomSet(posMap, playersObj) {
  const ids = Object.keys(playersObj || {});
  const n = ids.length;
  const out = {};
  if (!n) return out;
  const sorted = ids.slice().sort(function (a, b) {
    return ((Number(posMap[a]) || 0) - (Number(posMap[b]) || 0)) || ((Number(playersObj[a] && playersObj[a].score) || 0) - (Number(playersObj[b] && playersObj[b].score) || 0)) || String(a).localeCompare(String(b));
  });
  const k = Math.max(1, Math.floor(n * BOTTOM_RATIO));
  sorted.slice(0, k).forEach(function (pid) { out[pid] = true; });
  return out;
}
function raceV18RobotPos(meta) {
  const total = Math.max(1, Number(meta && meta.total) || 1);
  const q = clamp(Number(meta && meta.qIndex) || 0, 0, total - 1);
  let p = Math.round(((q + 0.35) / total) * RACE_V18_ROBOT_SPAN);
  if (q >= total - 1) p += Math.round(RACE_V18_SPURT * 0.6);
  if (meta && meta.state === 'minigame' && Number(meta.miniQ) >= total - 1) p += Math.round(RACE_V18_SPURT * 0.4);
  return clamp(p, 0, 92);
}
// 레이스 전체 현황 — 정답 기록 + 미니게임 기록(코인·레이저)만으로 계산 (추가 write 없음)
function computeRaceV18(room) {
  const playersObj = (room && room.players) || {};
  const meta = (room && room.meta) || {};
  const qs = (room && room.quiz && room.quiz.questions) || [];
  const total = Number(meta.total) || qs.length || 0;
  const ids = Object.keys(playersObj);
  const pos = {}, info = {};
  ids.forEach(function (pid) {
    pos[pid] = 0;
    info[pid] = { coins: 0, doubled: false, laserDodged: 0, laserHit: 0, shieldUsed: false, rocketCount: 0, goldenCount: 0, coinBoost: 0, laserBoost: 0 };
  });
  const mini = (room && room.mini) || {};
  const answerAt = function (pid, q) { const p = playersObj[pid] || {}; return (p.answers && p.answers[q]) || null; };
  let lastGradedQ = -1;
  ids.forEach(function (pid) {
    const ans = (playersObj[pid] && playersObj[pid].answers) || {};
    Object.keys(ans).forEach(function (qi) {
      const rec = ans[qi];
      if (rec && rec.correct !== undefined && rec.correct !== null) { const n = Number(qi); if (n > lastGradedQ) lastGradedQ = n; }
    });
  });
  const rounds = [];
  // v1.8: 역전 보상은 '예약(pending)' 방식 — 하위 20%(최소 1명)가 된 학생이
  //  다음 번 정답(🚀 로켓 +12%) · 다음 코인 러너(🪙 코인 2배) · 다음 레이저(🛡 방어막 1회) 때
  //  실제로 받을 수 있게 보관해요. 오답으로 끝난 라운드의 코인 2배가 그냥 사라지지 않아요.
  //  (정답 채점 직후 순위로 정하고, 답안이 들어오는 순서에 따라 흔들리지 않아요. 1번 문제 전에는 보상 없음)
  const scoreBefore = {};
  const pend = {};
  ids.forEach(function (pid) { scoreBefore[pid] = 0; pend[pid] = { rocket: false, golden: false, coin2x: false, shield: false }; });
  const scoreSnapshot = function () {
    const fake = {};
    ids.forEach(function (pid) { fake[pid] = { score: scoreBefore[pid] }; });
    return fake;
  };
  for (let q = 0; q < total; q++) {
    const detail = { q: q, moves: {}, coins: {}, laser: {}, bottomAfter: {}, rewards: {}, pending: {}, coinPending: {}, shieldPending: {} };
    const qq = qs[q] || {};
    ids.forEach(function (pid) {
      const rec = answerAt(pid, q);
      if (!rec || rec.correct === undefined || rec.correct === null) return;
      const correct = rec.correct === true;
      const gained = Number(rec.gained) || 0;
      const base = correct ? raceBaseMove(gained, qq.points) : 0;
      let extra = 0;
      const tags = [];
      if (correct) {
        if (pend[pid].rocket) { extra += ROCKET_BOOST; tags.push('rocket'); info[pid].rocketCount++; }
        if (pend[pid].golden) { extra += GOLDEN_JUMP; tags.push('golden'); info[pid].goldenCount++; }
        pend[pid].rocket = false; pend[pid].golden = false;
      }
      const before = pos[pid];
      pos[pid] = Math.min(RACE_FINISH, before + base + extra);
      scoreBefore[pid] += gained;
      detail.moves[pid] = { base: base, extra: extra, tags: tags, before: before, after: pos[pid], correct: correct, gained: gained };
    });
    // 황금 스프링은 '다음 문제'까지만 유효 (못 쓰면 만료)
    ids.forEach(function (pid) { pend[pid].golden = false; });
    // 정답 채점 직후 순위 → 하위 20%에게 다음 라운드 역전 보상 예약
    detail.bottomAfter = raceV18BottomSet(pos, scoreSnapshot());
    Object.keys(detail.bottomAfter).forEach(function (pid) {
      pend[pid].rocket = true; pend[pid].coin2x = true; pend[pid].shield = true;
      const rec = answerAt(pid, q);
      if (!rec || rec.correct !== true) pend[pid].golden = true;
    });
    detail.rewards = detail.bottomAfter;
    ids.forEach(function (pid) {
      detail.pending[pid] = { rocket: pend[pid].rocket, golden: pend[pid].golden, coin2x: pend[pid].coin2x, shield: pend[pid].shield };
      if (pend[pid].coin2x) detail.coinPending[pid] = true;
      if (pend[pid].shield) detail.shieldPending[pid] = true;
    });
    // ① 코인 러너 결과 — 코인 2배 예약이 있으면 이번 러너에서 ×2 (쓰면 소진)
    const coinMap = mini['c' + q] || {};
    ids.forEach(function (pid) {
      const m = parseMiniResult(coinMap[pid]);
      if (!m || m.kind !== 'coin') return;
      const coins = clamp(Math.round(Number(m.coins) || 0), 0, 60);
      const doubled = !!detail.coinPending[pid];
      if (doubled) pend[pid].coin2x = false;
      const boost = Math.min(COIN_MAX_BOOST, coins * (doubled ? 2 : 1) * COIN_BOOST_PER);
      pos[pid] = Math.min(RACE_FINISH, pos[pid] + boost);
      info[pid].coins += coins; info[pid].doubled = info[pid].doubled || doubled; info[pid].coinBoost += boost;
      detail.coins[pid] = { coins: coins, doubled: doubled, boost: boost, stunned: !!m.stunned };
    });
    // ② 3레인 레이저 피하기 결과 — 방어막 예약이 있으면 감전 1회 무효 (쓰면 소진)
    const laserMap = mini['l' + q] || {};
    ids.forEach(function (pid) {
      const m = parseMiniResult(laserMap[pid]);
      if (!m || m.kind !== 'laser') return;
      const dodged = clamp(Math.round(Number(m.dodged) || 0), 0, 3);
      const rawHit = clamp(Math.round(Number(m.hit) || 0), 0, 3);
      const shieldUsed = !!detail.shieldPending[pid] && rawHit > 0;
      if (shieldUsed) pend[pid].shield = false;
      const hit = shieldUsed ? rawHit - 1 : rawHit;
      const boost = dodged * LASER_BOOST_PER - hit * LASER_BOOST_PER;
      pos[pid] = Math.max(0, Math.min(RACE_FINISH, pos[pid] + boost));
      info[pid].laserDodged += dodged; info[pid].laserHit += hit; info[pid].shieldUsed = info[pid].shieldUsed || shieldUsed; info[pid].laserBoost += boost;
      detail.laser[pid] = { dodged: dodged, hit: hit, rawHit: rawHit, boost: boost, shield: shieldUsed };
    });
    rounds.push(detail);
  }
  const rewardDetail = lastGradedQ >= 0 ? rounds[lastGradedQ] : null;
  const rewards = rewardDetail ? rewardDetail.rewards : {};
  const players = ids.map(function (pid) {
    const p = playersObj[pid] || {};
    const ppos = clamp(Math.round(pos[pid]), 0, RACE_FINISH);
    return {
      id: pid, name: p.name || '친구', avatar: p.avatar || null, pos: ppos, finished: ppos >= RACE_FINISH,
      score: Number(p.score) || 0, correctCount: Number(p.correctCount) || 0,
      rocketNext: pend[pid].rocket, coin2x: pend[pid].coin2x, laserShield: pend[pid].shield, goldenNext: pend[pid].golden,
      coins: info[pid].coins, doubled: info[pid].doubled, laserDodged: info[pid].laserDodged, laserHit: info[pid].laserHit,
      rocketCount: info[pid].rocketCount, goldenCount: info[pid].goldenCount,
    };
  });
  const ranking = players.slice().sort(function (a, b) {
    return (b.pos - a.pos) || (b.score - a.score) || a.name.localeCompare(b.name, 'ko');
  });
  ranking.forEach(function (r, i) { r.rank = i + 1; });
  return { players: players, ranking: ranking, total: total, robotPos: raceV18RobotPos(meta), rewards: rewards, rounds: rounds, lastGradedQ: lastGradedQ };
}
// 현재 진행 중인 미니게임 라운드의 보상(코인 2배·레이저 방어막) — 정답 채점 직후 순위의 하위 20%
function raceV18RoundReward(room, qIndex, kind) {
  const rv = computeRaceV18(room);
  const d = rv.rounds[Number(qIndex)];
  if (!d) return {};
  return kind === 'shield' ? (d.shieldPending || {}) : (d.coinPending || {});
}

/* ── 🏃 v1.9 로봇 추격 모드 · 교사 전자칠판 현황판 (문제 제시·다음 버튼 없음 · 자동 진행) ── */
function rcRobotSVG() {
  const face = (T && T.robotFace)
    ? '<image href="' + esc(T.robotFace) + '" x="52" y="30" width="66" height="66" preserveAspectRatio="xMidYMid slice" clip-path="url(#rcFaceClip)"/><circle cx="85" cy="63" r="33" fill="none" stroke="#0e7490" stroke-width="4"/>'
    : '<circle cx="68" cy="58" r="11" fill="#bae6fd" stroke="#0e7490" stroke-width="3"/><circle cx="102" cy="58" r="11" fill="#bae6fd" stroke="#0e7490" stroke-width="3"/><circle cx="68" cy="58" r="4.5" fill="#0369a1"/><circle cx="102" cy="58" r="4.5" fill="#0369a1"/><path d="M68 80 Q85 92 102 80" fill="none" stroke="#7c2d12" stroke-width="4" stroke-linecap="round"/>';
  return '<svg class="rc-robot-svg" viewBox="0 0 170 190" aria-hidden="true">' +
    '<defs><linearGradient id="rcBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa07a"/><stop offset="1" stop-color="#ff6b4a"/></linearGradient>' +
    '<clipPath id="rcFaceClip"><circle cx="85" cy="63" r="32"/></clipPath></defs>' +
    '<line x1="85" y1="30" x2="85" y2="12" stroke="#c2410c" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="85" cy="9" r="7" fill="#ff5d5d" stroke="#b91c1c" stroke-width="3"/>' +
    '<rect x="10" y="94" width="30" height="16" rx="8" fill="url(#rcBody)" stroke="#9a3412" stroke-width="3"/>' +
    '<path d="M12 88 l-6 12 8 4 -8 4 6 10" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>' +
    '<rect x="130" y="94" width="30" height="16" rx="8" fill="url(#rcBody)" stroke="#9a3412" stroke-width="3"/>' +
    '<path d="M158 88 l6 12 -8 4 8 4 -6 10" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>' +
    '<rect x="36" y="26" width="98" height="72" rx="18" fill="url(#rcBody)" stroke="#9a3412" stroke-width="4"/>' +
    face +
    '<rect x="26" y="100" width="118" height="46" rx="14" fill="url(#rcBody)" stroke="#9a3412" stroke-width="4"/>' +
    '<rect x="56" y="110" width="58" height="26" rx="6" fill="#0f172a" stroke="#9a3412" stroke-width="3"/>' +
    '<polyline points="62,128 72,118 80,124 90,112 98,120 108,114" fill="none" stroke="#67e8f9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="42" cy="120" r="4" fill="#fde047"/><circle cx="42" cy="132" r="4" fill="#86efac"/>' +
    '<rect x="30" y="146" width="110" height="34" rx="14" fill="#475569" stroke="#1e293b" stroke-width="4"/>' +
    '<circle cx="54" cy="163" r="11" fill="#94a3b8" stroke="#1e293b" stroke-width="3"/><circle cx="54" cy="163" r="4" fill="#334155"/>' +
    '<circle cx="86" cy="163" r="11" fill="#94a3b8" stroke="#1e293b" stroke-width="3"/><circle cx="86" cy="163" r="4" fill="#334155"/>' +
    '<circle cx="118" cy="163" r="11" fill="#94a3b8" stroke="#1e293b" stroke-width="3"/><circle cx="118" cy="163" r="4" fill="#334155"/>' +
    '</svg>';
}
function raceV19MiniName(meta) {
  if (!meta) return '';
  if (meta.miniKind === 'laser') return '💩 똥피하기';
  const m = (typeof spikeMiniModeFor === 'function') ? spikeMiniModeFor(meta) : null;
  return m ? (m.ico + ' 가시를 피해서 · ' + m.name) : '🌵 가시를 피해서';
}
function rcProgressPct(room) {
  const meta = (room && room.meta) || {};
  const gs = Number(meta.gameStartedAt) || 0, ge = Number(meta.gameEndsAt) || 0;
  if (!gs || !ge || ge <= gs) return 0;
  return Math.round(clamp((Date.now() - gs) / (ge - gs), 0, 1) * 100);
}
function rcFmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function rcRunnerLayout(n) {
  // v2.4.1: 전자칠판 달리기 아바타 약 2배(64→약 120) — 화면 높이와 줄 수에 맞춰 트랙에 안 넘치게 자동 조절
  const rowsN = clamp(Math.ceil(n / 4), 1, 4);
  const vh = Math.max(420, Number(window.innerHeight) || 768);
  const trackH = Math.max(300, Math.min(820, vh - 84 - 70)) * 0.72; // .rc-track 높이(72%) 어림값
  const rowGap = rowsN > 1 ? (trackH * 0.76) / (rowsN - 1) : trackH;
  const avMax = n > 20 ? 96 : (n > 12 ? 110 : 128);
  const avSize = clamp(Math.round(Math.min(rowGap - 30, avMax)), 60, 128);
  return { rowsN: rowsN, avSize: avSize };
}
function rcRunnerTop(rowsN, i) {
  const row = i % rowsN;
  return rowsN === 1 ? 50 : (12 + row * (76 / (rowsN - 1)));
}
function rcRunnersHTML(room, rows) {
  const ids = Object.keys(room.players || {});
  const n = ids.length;
  if (!n) return '<div class="rc-empty">아직 입장한 친구가 없어요.<br>친구들이 입장하면 트랙 위에 달려 나와요!</div>';
  const L = rcRunnerLayout(n);
  const byId = {};
  (rows || []).forEach(function (p) { byId[p.id] = p; });
  const robotPos = chaseRobotPos(room, Date.now());
  return ids.map(function (pid, i) {
    const p = byId[pid] || { id: pid, name: '친구', pos: 0, avatar: null };
    const pos = clamp(Number(p.pos) || 0, 0, 100);
    const top = rcRunnerTop(L.rowsN, i);
    const x = chaseRunnerX(pos); // v3.0.0: 34%(출발) ~ 92%(결승선 앞) — 로봇과 처음 간격을 넓혀요
    const danger = !p.finished && chaseIsCaught(pos, robotPos);
    // v2.4.1: 달리기 모션 — 학생마다 박자가 다르게 (pid 해시로 animation-delay·duration)
    let hv = 0;
    for (let k = 0; k < pid.length; k++) hv = (hv * 31 + pid.charCodeAt(k)) % 997;
    const delay = ((-(hv % 60)) / 100).toFixed(2);
    const dur = (0.46 + (hv % 9) * 0.02).toFixed(2);
    return '<div class="rc-runner' + (danger ? ' danger' : '') + (p.finished ? ' finished' : '') + '" data-rc-pid="' + esc(pid) + '" data-rc-pos="' + Math.round(pos) + '" style="left:' + x.toFixed(2) + '%;top:' + top.toFixed(1) + '%;--rc-av:' + L.avSize + 'px;--rc-delay:' + delay + 's;--rc-dur:' + dur + 's">' +
      '<span class="rc-name">' + esc(p.name || '친구') + '</span>' +
      '<span class="rc-av">' + avatarBadgeHTML(p.avatar, p.avatar ? '' : p.name, L.avSize) + '</span>' +
      '</div>';
  }).join('');
}
function teacherRaceBoardInnerHTML(room) {
  const meta = room.meta || {};
  const qIndex = Number(meta.qIndex) || 0;
  const round = Math.max(1, Number(meta.round) || 1);
  const roundCount = Math.max(1, Number(meta.roundCount) || 1);
  const qInRound = chaseQInRound(meta, qIndex);
  const rows = computeChaseV19(room);
  const isMini = meta.state === 'minigame' || meta.state === 'distribution';
  const pin = meta.pin || T.pin || '';
  const pct = rcProgressPct(room);
  const remainMs = Math.max(0, (Number(meta.gameEndsAt) || 0) - Date.now());
  const miniName = isMini ? raceV19MiniName(meta) : '';
  const robotPos = chaseRobotPos(room, Date.now());
  const confetti = '<span class="rc-confetti cf1"></span><span class="rc-confetti cf2"></span><span class="rc-confetti cf3"></span><span class="rc-confetti cf4"></span><span class="rc-confetti cf5"></span><span class="rc-confetti cf6"></span>';
  const bunting = '<span class="rc-bunting"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>';
  return '<div class="rc-board' + (isMini ? ' rc-is-mini' : ' rc-is-question') + '" id="rc-board">' +
    '<div class="rc-topbar">' +
    '<span class="rc-logo">Quiz<b>kiz</b></span>' +
    '<span class="rc-pin" title="길 잃은 학생 재입장용 입장 번호">입장 번호 <b>' + esc(pin) + '</b></span>' +
    '<span class="rc-round" id="rc-round">R <b>' + round + '</b> / ' + roundCount + '</span>' +
    '<span class="rc-qbadge" id="rc-qbadge" title="이번 라운드에서 몇 번째 문제인지">' + (meta.freeSpeed ? '자유 속도' : ('Q <b>' + qInRound + '</b>')) + '</span>' +
    '<div class="rc-progress" aria-hidden="true"><div class="rc-progress-fill" id="rc-progress-fill" style="width:' + pct + '%"></div>' +
    '<span class="rc-progress-runner" id="rc-progress-runner" style="left:' + pct + '%">🏃</span><span class="rc-progress-flag">🏁</span></div>' +
    '<span class="rc-mini-chip" id="rc-mini-chip"' + (isMini ? '' : ' hidden') + '>' + esc(miniName) + '</span>' +
    '<span class="rc-timer">⏱ <b data-rc-timer>' + rcFmtClock(remainMs) + '</b></span>' +
    '<button type="button" class="btn ghost sm" id="btn-rc-end">게임 끝내기</button>' +
    '</div>' +
    '<div class="rc-scene' + (robotPos >= 80 ? ' rc-danger' : '') + '" id="rc-scene">' +
    '<div class="rc-sky" aria-hidden="true">' + bunting + confetti +
    '<span class="rc-cloud rc-cloud1"></span><span class="rc-cloud rc-cloud2"></span><span class="rc-cloud rc-cloud3"></span>' +
    '<span class="rc-hill rc-hill1"></span><span class="rc-hill rc-hill2"></span></div>' +
    '<div class="rc-track" aria-hidden="true"><span class="rc-lane ln1"></span><span class="rc-lane ln2"></span><span class="rc-lane ln3"></span><span class="rc-lane ln4"></span><span class="rc-finish"></span></div>' +
    '<div class="rc-robot" id="rc-robot" style="left:' + chaseRobotX(robotPos).toFixed(2) + '%">' +
    '<span class="rc-bolt b1">⚡</span><span class="rc-bolt b2">⚡</span><span class="rc-dust d1"></span><span class="rc-dust d2"></span><span class="rc-dust d3"></span>' +
    rcRobotSVG() + '</div>' +
    '<div class="rc-runners" id="rc-runners">' + rcRunnersHTML(room, rows) + '</div>' +
    '<div class="rc-flash" id="rc-flash" hidden></div>' +
    '</div>' +
    '</div>';
}
function renderTeacherRace(room) {
  const root = $('#teacher-root');
  if (!root) return;
  root.classList.add('has-race-v18', 'has-rc-v19');
  root.innerHTML = '<div class="stage stage-race-v18 stage-rc-v19" id="race-v18">' + teacherRaceBoardInnerHTML(room) + '</div>';
  patchTeacherRace(room);
  ensureTeacherTimer();
}
function patchTeacherRace(room) {
  const meta = room.meta || {};
  const isMini = meta.state === 'minigame' || meta.state === 'distribution';
  const rows = computeChaseV19(room);
  const runners = $('#rc-runners');
  if (runners) {
    // v3.0.0: 답안·로봇 위치가 바뀔 때마다 innerHTML을 다시 그리면 전환 애니메이션이 끊겨 순간이동처럼 보여요.
    //   → 명단이 바뀔 때만 다시 그리고, 위치는 기존 요소의 left를 바꿔 CSS transition으로 스르르 이동시켜요.
    const ids = Object.keys(room.players || {});
    const setSig = ids.join('|');
    if (runners.dataset.rcSet !== setSig) {
      runners.dataset.rcSet = setSig;
      runners.innerHTML = rcRunnersHTML(room, rows);
    } else if (ids.length) {
      const byId = {};
      rows.forEach(function (x) { byId[x.id] = x; });
      const L = rcRunnerLayout(ids.length);
      const robotPos = chaseRobotPos(room, Date.now());
      const els = {};
      runners.querySelectorAll('.rc-runner').forEach(function (el) { els[el.dataset.rcPid] = el; });
      ids.forEach(function (pid, i) {
        const el = els[pid];
        if (!el) return;
        const p = byId[pid] || { id: pid, name: '친구', pos: 0, avatar: null };
        const pos = clamp(Number(p.pos) || 0, 0, 100);
        el.style.left = chaseRunnerX(pos).toFixed(2) + '%';
        el.style.top = rcRunnerTop(L.rowsN, i).toFixed(1) + '%';
        el.style.setProperty('--rc-av', L.avSize + 'px');
        el.dataset.rcPos = String(Math.round(pos));
        el.classList.toggle('danger', !p.finished && chaseIsCaught(pos, robotPos));
        el.classList.toggle('finished', !!p.finished);
      });
    }
  }
  const round = Math.max(1, Number(meta.round) || 1);
  const roundCount = Math.max(1, Number(meta.roundCount) || 1);
  const qInRound = chaseQInRound(meta, Number(meta.qIndex) || 0);
  const rb = $('#rc-round'); if (rb) rb.innerHTML = 'R <b>' + round + '</b> / ' + roundCount;
  const qb = $('#rc-qbadge'); if (qb) qb.innerHTML = meta.freeSpeed ? '자유 속도' : ('Q <b>' + qInRound + '</b>');
  const chip = $('#rc-mini-chip');
  if (chip) {
    const nm = isMini ? raceV19MiniName(meta) : '';
    if (chip.textContent !== nm) chip.textContent = nm;
    chip.hidden = !isMini;
  }
  const board = $('#rc-board');
  if (board) { board.classList.toggle('rc-is-mini', isMini); board.classList.toggle('rc-is-question', !isMini); }
  updateChaseClockUI(room, Date.now());
}
/* 100ms 틱마다: 남은 시간 · 민트 진행 바 · 로봇 추격 위치 · 라운드 결과 배너 */
function updateChaseClockUI(room, now) {
  const meta = (room && room.meta) || {};
  const gs = Number(meta.gameStartedAt) || 0, ge = Number(meta.gameEndsAt) || 0;
  const remain = ge ? Math.max(0, ge - now) : 0;
  $$('[data-rc-timer]').forEach(function (el) { el.textContent = rcFmtClock(remain); });
  const pct = (gs && ge > gs) ? clamp((now - gs) / (ge - gs), 0, 1) * 100 : 0;
  const fill = $('#rc-progress-fill'); if (fill) fill.style.width = pct.toFixed(1) + '%';
  const run = $('#rc-progress-runner'); if (run) run.style.left = pct.toFixed(1) + '%';
  const rp = chaseRobotPos(room, now);
  const robot = $('#rc-robot'); if (robot) robot.style.left = chaseRobotX(rp).toFixed(2) + '%';
  const scene = $('#rc-scene'); if (scene) scene.classList.toggle('rc-danger', rp >= 80);
  // v3.0.0: 로봇이 100ms마다 움직이므로 위험 표시도 꾸준히 갱신 (rebuild 없이 클래스만)
  $$('.rc-runner').forEach(function (el) {
    const pos = Number(el.dataset.rcPos) || 0;
    el.classList.toggle('danger', !el.classList.contains('finished') && chaseIsCaught(pos, rp));
  });
  const failScene = $('#rc-scene');
  if (failScene) failScene.classList.toggle('rc-fail', !meta.roundFlashOk && !!meta.roundFlashAt && now - meta.roundFlashAt < 2000);
  const flash = $('#rc-flash');
  if (flash) {
    const fa = Number(meta.roundFlashAt) || 0;
    if (fa && (now - fa) < 2600) {
      const ok = !!meta.roundFlashOk;
      const r = Number(meta.roundFlashRound) || Number(meta.round) || 1;
      const rc = Math.max(1, Number(meta.roundCount) || 1);
      const txt = ok
        ? (r >= rc ? ('🏁 R' + r + ' 탈출 성공! 끝까지 달려요!') : ('🏁 R' + r + ' 성공! 다음 라운드로!'))
        : ('🤖 로봇에게 잡혔다! 모두 R' + r + ' 다시 도전!');
      if (flash.dataset.k !== (fa + ':' + ok)) { flash.dataset.k = fa + ':' + ok; flash.textContent = txt; }
      flash.hidden = false;
      flash.className = 'rc-flash ' + (ok ? 'ok' : 'fail') + ((now - fa) > 1900 ? ' out' : '');
    } else if (!flash.hidden) flash.hidden = true;
  }
}
/* 게임 전체 제한시간 종료 · 라운드 경계 → 자동 전환 (교사 버튼 없음) */
function chaseTimeUpOrRoundEnd(room, now) {
  const meta = (room && room.meta) || {};
  if (meta.state === 'podium') return true;
  if (Number(meta.gameEndsAt) && now >= Number(meta.gameEndsAt)) { finishChaseGame(); return true; }
  if (Number(meta.roundEndsAt) && now >= Number(meta.roundEndsAt)) { chaseEndRound(now); return true; }
  if (chaseContact(meta, now)) { chaseEndRound(now, true); return true; }
  return false;
}
// 화면에서 로봇 오른쪽 끝이 꼴찌의 왼쪽 끝에 닿는 순간 (라운드 시작 3초는 보호)
function chaseContact(meta, now) {
  const robot = $('#rc-robot');
  if (!robot || meta.state === 'podium' || now - (Number(meta.roundStartedAt) || now) < 3000) return false;
  const front = (robot.querySelector('.rc-robot-svg') || robot).getBoundingClientRect().right;
  const touch = front > 0 && $$('.rc-runner:not(.finished)').some(function (el) {
    const r = (el.querySelector('.rc-av') || el).getBoundingClientRect();
    return r.width > 0 && front >= r.left;
  });
  if (touch) return true;
  // 화면 크기와 상관없이 추월 못 하게: v3.0.0 간격(CHASE_CATCH_GAP=30)만큼 앞서면 잡힘 (v2.x: 15)
  // → 초반 2~3문제를 못 맞힌 학생이 바로 잡히지 않게 간격을 넓혔어요.
  const left = T.room ? computeChaseV19(T.room).filter(function (x) { return !x.finished; }) : [];
  return left.length > 0 && left.some(function (x) { return chaseIsCaught(x.pos, chaseRobotPos(T.room, now)); });
}
async function finishChaseGame() {
  const room = T.room;
  if (!room || !room.meta || T.busy) return;
  if (room.meta.state === 'podium') return;
  T.busy = true;
  try { await adapter.update(T.pin, 'meta', { state: 'podium', endReason: 'time', roundFlashAt: 0, miniKind: null, miniKey: null, updatedAt: Date.now() }); }
  catch (e) { console.error(e); }
  T.busy = false;
}
/* 라운드 종료 — 잡힌 친구가 있으면 전원 같은 라운드 다시 도전, 모두 도망쳤으면 다음 라운드 (로봇 속도 동일)
   v3.0.0: 총 2번(CHASE_MAX_CAUGHT) 잡히면 더 이상 재시작하지 않고 즉시 게임 종료 → 시상식(podium) */
async function chaseEndRound(now, contact) {
  const room = T.room;
  if (!room || !room.meta || T.busy || T.roundBusy) return;
  if (room.meta.state === 'podium') return;
  T.roundBusy = true;
  try {
    const meta = room.meta;
    const verdict = chaseRoundVerdict(room, now);
    const round = Math.max(1, Number(meta.round) || 1);
    const roundCount = Math.max(1, Number(meta.roundCount) || 1);
    const totalMs = Math.max(1, (Number(meta.gameEndsAt) || now) - (Number(meta.gameStartedAt) || now));
    const roundDur = Math.round(totalMs / roundCount);
    // v2.3.0: 개인 자유 속도면 학생마다 다른 qIdx → 이번 라운드에서 가장 멀리 간 답안·미니게임 다음부터 새 라운드
    const nextBaseQ = (meta.freeSpeed && typeof raceFreeNextBaseQ === 'function')
      ? raceFreeNextBaseQ(room, meta)
      : ((Number(meta.qIndex) || 0) + 1);
    const ok = !contact && verdict.ok;
    const caughtCount = (Number(meta.caughtCount) || 0) + (ok ? 0 : 1);
    T.lastTickSec = null; T.autoRevealKey = null;
    // v3.0.0: 2번째로 잡히면 게임을 즉시 끝내고 시상식으로 (무한 반복 없음)
    if (!ok && caughtCount >= CHASE_MAX_CAUGHT) {
      await adapter.update(T.pin, 'meta', {
        state: 'podium', caughtCount: caughtCount, endReason: 'caught',
        roundFlashAt: 0, roundFlashOk: false, roundFlashRound: round,
        miniKind: null, miniKey: null, miniQ: null, miniMode: 0, updatedAt: now,
      });
      try { audio.sfx('podium'); } catch (e) {}
      T.roundBusy = false;
      return;
    }
    const nextRound = ok ? Math.min(roundCount, round + 1) : round;
    const roundEndAt = Math.min(Number(meta.gameEndsAt) || (now + roundDur), now + roundDur);
    if (!meta.freeSpeed) await chaseMaybeReshuffle(room, nextBaseQ); // 자유 속도: 진행 중 문제가 바뀌지 않게 순서 유지(처음 섞인 순서로 무한 순환)
    const nq = quizQuestionAt(room, nextBaseQ) || {};
    await adapter.update(T.pin, 'meta', {
      state: 'question', qIndex: nextBaseQ, round: nextRound,
      attempt: (Number(meta.attempt) || 1) + (ok ? 0 : 1),
      caughtCount: caughtCount, endReason: null,
      roundBaseQ: nextBaseQ, roundStartedAt: now, roundEndsAt: roundEndAt,
      roundFlashAt: now, roundFlashOk: ok, roundFlashRound: round,
      miniKind: null, miniKey: null, miniQ: null, miniMode: 0,
      questionStartedAt: now, questionEndsAt: now + (nq.timeLimit || 30) * 1000, updatedAt: now,
    });
    try { audio.sfx(ok ? 'correct' : 'wrong'); } catch (e) {}
  } catch (e) { console.error(e); }
  T.roundBusy = false;
}
function raceTeacherQuestionTick(room) {
  const meta = room.meta || {};
  // v2.3.0: 🤖 로봇 추격 모드 개인 자유 속도 — 전원 대기·전역 문제 타이머 없이 라운드/로봇 접촉만 확인
  if (meta.freeSpeed === true && typeof raceFreeTeacherTick === 'function') { raceFreeTeacherTick(room); return; }
  const now = Date.now();
  if (chaseTimeUpOrRoundEnd(room, now)) return;
  updateChaseClockUI(room, now);
  const remain = Math.max(0, (Number(meta.questionEndsAt) || 0) - now);
  if (remain <= 0) { revealCurrent(); return; }
  const sec = Math.ceil(remain / 1000);
  if (sec <= 5 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
  // 모두 답하면 0.8초 뒤 자동으로 미니게임으로 (교사 버튼 없음)
  const total = Object.keys(room.players || {}).length;
  const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
  if (total > 0 && answered >= total && T.autoRevealKey !== meta.qIndex) {
    T.autoRevealKey = meta.qIndex;
    const qIdx = meta.qIndex;
    setTimeout(function () {
      const r = T.room;
      if (!r || !r.meta || r.meta.state !== 'question' || r.meta.qIndex !== qIdx || r.meta.questionEndsAt <= Date.now()) return;
      const t2 = Object.keys(r.players || {}).length;
      const a2 = Object.keys((r.answers && r.answers[qIdx]) || {}).length;
      if (t2 > 0 && a2 >= t2) revealCurrent(); else T.autoRevealKey = null;
    }, 800);
  }
}
function raceTeacherMiniTick(room) {
  const meta = room.meta || {};
  const now = Date.now();
  if (chaseTimeUpOrRoundEnd(room, now)) return;
  updateChaseClockUI(room, now);
  const remain = Math.max(0, (Number(meta.miniEndsAt) || 0) - now);
  const sec = Math.ceil(remain / 1000);
  if (sec <= 3 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0 && !T.miniAdvancing && !T.busy && !T.roundBusy) {
    T.miniAdvancing = true;
    Promise.resolve(nextAfterMini()).finally(function () { T.miniAdvancing = false; });
  }
}
/* 미니게임 끝 → 다음 문제 (문제 바퀴를 다 풀면 재셔플 · 제한시간까지 무한 반복) */
async function nextAfterMini() {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'minigame') return;
  if (T.busy) return;
  const meta = room.meta;
  const now = Date.now();
  if (chaseTimeUpOrRoundEnd(room, now)) return;
  const afterQ = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
  const nextIdx = afterQ + 1;
  T.busy = true;
  try {
    await chaseMaybeReshuffle(room, nextIdx);
    const nq = quizQuestionAt(room, nextIdx) || {};
    T.lastTickSec = null; T.autoRevealKey = null;
    await adapter.update(T.pin, 'meta', {
      state: 'question', qIndex: nextIdx, miniKind: null, miniKey: null, miniQ: null, miniMode: 0,
      questionStartedAt: now, questionEndsAt: now + (nq.timeLimit || 30) * 1000, updatedAt: now,
    });
  } catch (e) { console.error(e); toast('다음 문제로 넘기지 못했어요. 잠시 후 다시 시도해 주세요.'); }
  T.busy = false;
}

/* ── ② 팀 파워업 모드 ── */
function teamCountFor(n) {
  const count = Number(n) || 0;
  if (count <= 6) return 2;
  if (count <= 12) return 3;
  return 4;
}
function teamDefsForCount(count) {
  const n = clamp(Math.round(Number(count) || 2), 2, TEAM_DEFS.length);
  return TEAM_DEFS.slice(0, n);
}
function sortedPlayersList(playersObj) {
  return Object.values(playersObj || {}).filter(Boolean).sort(function (a, b) {
    return ((Number(a.joinedAt) || 0) - (Number(b.joinedAt) || 0)) || String(a.id || '').localeCompare(String(b.id || ''));
  });
}
// 학생들을 2~4팀으로 균형 있게 자동 배정 (뱀 돌기 · seed로 다시 섞기)
function computeTeamAssignment(playersObj, seed) {
  const players = sortedPlayersList(playersObj);
  const count = teamCountFor(players.length);
  const defs = teamDefsForCount(count);
  const ids = players.map(function (p) { return p.id; });
  const rnd = mulberry32(hashStr('quizkiz-teams|' + (Number(seed) || 0)));
  const order = ids.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }
  const playerTeam = {};
  order.forEach(function (pid, i) {
    const round = Math.floor(i / count);
    const pos = i % count;
    const idx = (round % 2 === 0) ? pos : (count - 1 - pos);
    playerTeam[pid] = defs[idx].id;
  });
  const teams = defs.map(function (d) {
    const memberIds = ids.filter(function (pid) { return playerTeam[pid] === d.id; });
    return {
      id: d.id, name: d.name, color: d.color, shape: d.shape, num: d.num, cls: d.cls,
      memberIds: memberIds, members: players.filter(function (p) { return playerTeam[p.id] === d.id; }),
      score: 0, streak: 0, double: false, shield: false, catchup: false, history: [], lastQ: null,
    };
  });
  return { teamCount: count, playerTeam: playerTeam, teams: teams, playerCount: players.length };
}
// 팀 배정을 키 순서와 무관하게 비교하기 위한 서명
function teamMapSignature(map) {
  const m = map || {};
  return Object.keys(m).sort().map(function (pid) { return pid + '=' + m[pid]; }).join('|');
}
// 팀 다시 섞기: 지금 배정과 다른 seed를 찾아요
function nextTeamSeed(playersObj, seed) {
  const cur = Number(seed) || 0;
  const curSig = teamMapSignature(computeTeamAssignment(playersObj, cur).playerTeam);
  for (let s = cur + 1; s <= cur + 40; s++) {
    if (teamMapSignature(computeTeamAssignment(playersObj, s).playerTeam) !== curSig) return s;
  }
  return cur + 1;
}
// 팀 점수·연속·파워업·역전 부스트를 학생 답안 기록만으로 계산 (추가 write 없음)
function computeTeamState(room) {
  const players = (room && room.players) || {};
  const meta = (room && room.meta) || {};
  const assignment = computeTeamAssignment(players, meta.teamSeed);
  const teams = assignment.teams.map(function (t) {
    return {
      id: t.id, name: t.name, color: t.color, shape: t.shape, num: t.num, cls: t.cls,
      memberIds: t.memberIds, members: t.members,
      score: 0, streak: 0, double: false, shield: false, catchup: false,
      history: [], lastQ: null,
    };
  });
  const byId = {};
  teams.forEach(function (t) { byId[t.id] = t; });
  if (!teams.length) {
    return { teams: [], ranking: [], mvp: null, assignment: assignment, teamCount: assignment.teamCount };
  }
  // 채점 기록(rec)이 있는 가장 큰 문제 번호
  let maxQ = -1;
  Object.keys(players).forEach(function (pid) {
    const ans = (players[pid] && players[pid].answers) || {};
    Object.keys(ans).forEach(function (qi) { const n = Number(qi); if (n > maxQ && ans[qi]) maxQ = n; });
  });
  for (let q = 0; q <= maxQ; q++) {
    const rawByTeam = {};
    teams.forEach(function (t) { rawByTeam[t.id] = 0; });
    Object.keys(players).forEach(function (pid) {
      const tid = assignment.playerTeam[pid];
      if (!tid) return;
      const rec = players[pid] && players[pid].answers && players[pid].answers[q];
      if (!rec) return;
      rawByTeam[tid] += Math.max(0, Number(rec.gained) || 0);
    });
    teams.forEach(function (t) {
      const raw = rawByTeam[t.id] || 0;
      const usedDouble = t.double, usedCatchup = t.catchup;
      const mult = (usedDouble ? 2 : 1) * (usedCatchup ? 2 : 1);
      const gained = raw * mult;
      t.score += gained;
      t.double = false; t.catchup = false;
      let shieldUsed = false;
      if (raw > 0) {
        t.streak += 1;
        if (t.streak % 2 === 0) t.double = true; // 연속 2문제 → 다음 문제 2배 점수
        if (t.streak % 3 === 0) t.shield = true; // 연속 3문제 → 방어막
      } else if (t.shield) {
        t.shield = false; shieldUsed = true; // 방어막: 다음 오답에서 연속 기록 보호
      } else {
        t.streak = 0;
      }
      const h = { q: q, raw: raw, gained: gained, mult: mult, double: usedDouble, catchup: usedCatchup, shieldUsed: shieldUsed };
      t.history.push(h);
      t.lastQ = h;
    });
    // 역전 장치: 매 3문제 체크포인트에서 꼴찌 팀이 1위 팀의 80% 미만이면 다음 문제 2배 역전 부스트
    if ((q + 1) % TEAM_CATCHUP_EVERY === 0 && teams.length >= 2) {
      const sorted = teams.slice().sort(function (a, b) { return (b.score - a.score) || a.id.localeCompare(b.id); });
      const top = sorted[0], bottom = sorted[sorted.length - 1];
      if (bottom.score < top.score * TEAM_CATCHUP_RATIO) bottom.catchup = true;
    }
  }
  const ranking = teams.slice().sort(function (a, b) {
    return (b.score - a.score) || (b.streak - a.streak) || a.id.localeCompare(b.id);
  });
  const playerRanking = computeRanking(players);
  const mvp = (playerRanking.length && playerRanking[0].score > 0) ? playerRanking[0] : null;
  return { teams: teams, ranking: ranking, mvp: mvp, assignment: assignment, teamCount: assignment.teamCount };
}
function teamBadgeHTML(t) {
  return '<span class="team-badge ' + esc(t.cls || '') + '"><span class="team-shape" aria-hidden="true">' + t.shape + '</span><span class="team-num" aria-hidden="true">' + t.num + '</span></span>';
}
function teamScoreboardInnerHTML(room, role) {
  const st = computeTeamState(room);
  const myTeamId = (role === 'student') ? (st.assignment.playerTeam[S.playerId] || '') : '';
  const rows = st.ranking.map(function (t, i) {
    const powers = [];
    if (t.double) powers.push('<span class="power-badge double" title="다음 문제 점수 2배">⚡ 2배 점수</span>');
    if (t.shield) powers.push('<span class="power-badge shield" title="다음 오답에서 연속 기록 보호">🛡 방어막</span>');
    if (t.catchup) powers.push('<span class="power-badge catchup" title="역전 부스트 — 다음 문제 점수 2배">🚀 역전 2×</span>');
    return '<span class="tsb-team ' + t.cls + (t.id === myTeamId ? ' mine' : '') + ' rank-' + (i + 1) + '" data-team-id="' + t.id + '" data-team-rank="' + (i + 1) + '" data-team-score="' + t.score + '">' +
      '<span class="tsb-rank">' + (i + 1) + '위</span>' +
      teamBadgeHTML(t) +
      '<span class="tsb-name">' + esc(t.name) + '</span>' +
      '<b class="tsb-score">' + fmtNum(t.score) + '</b>' +
      (t.streak >= 2 ? '<span class="tsb-streak" title="연속 ' + t.streak + '문제">🔥' + t.streak + '</span>' : '') +
      (powers.length ? '<span class="tsb-powers">' + powers.join('') + '</span>' : '') +
      '</span>';
  }).join('');
  return '<span class="tsb-label">⚡ 팀 파워업</span><div class="tsb-teams">' + rows + '</div>';
}
function teamScoreboardHTML(room, role) {
  if (!Object.keys((room && room.players) || {}).length) return '';
  const isStu = role === 'student';
  return '<div class="team-scoreboard' + (isStu ? ' stu' : '') + '" id="' + (isStu ? 'team-scoreboard-stu' : 'team-scoreboard') + '" role="status" aria-label="팀 점수판">' +
    teamScoreboardInnerHTML(room, role) + '</div>';
}
function myTeamChipHTML(room) {
  const st = computeTeamState(room);
  const tid = st.assignment.playerTeam[S.playerId];
  const t = st.teams.find(function (x) { return x.id === tid; });
  if (!t) return '';
  return '<span class="my-team-chip ' + t.cls + '" data-my-team="' + t.id + '">' + teamBadgeHTML(t) + ' ' + esc(t.name) + '</span>';
}
function studentRaceStripInnerHTML(room) {
  // v1.9: 로봇 추격 모드 — 순위 숫자 대신 '로봇으로부터 얼마나 멀리 도망갔는지'만 표시
  const rows = computeChaseV19(room);
  const me = rows.find(function (r) { return r.id === S.playerId; }) || { pos: 0, finished: false, coins: 0 };
  const pos = clamp(me.pos || 0, 0, RACE_FINISH);
  const robotPos = chaseRobotPos(room, Date.now());
  const danger = !me.finished && chaseIsCaught(pos, robotPos); // v3.0.0: 간격(CHASE_CATCH_GAP)까지 고려
  const meta = (room && room.meta) || {};
  // v3.0.0: 전자칠판 트랙과 같은 배치(학생 34~92% · 로봇 2~52%)로 간격이 넓어 보이게
  const x = chaseRunnerX(pos), rx = chaseRobotX(robotPos);
  return '<div class="rs-head"><span class="rs-title">🤖 로봇 추격 모드 · R' + (Number(meta.round) || 1) + '/' + (Number(meta.roundCount) || 1) + '</span>' +
    (me.finished ? '<span class="race-badge shield">🏁 탈출!</span>' : (danger ? '<span class="race-badge danger">🤖 로봇 근처!</span>' : '')) +
    '<span class="rs-pos">' + pos + '%</span></div>' +
    '<div class="rs-track"><div class="rs-fill" style="width:' + x.toFixed(1) + '%"></div>' +
    '<span class="rs-robot" style="left:' + rx.toFixed(1) + '%" title="로봇 추격 ' + robotPos + '%" aria-hidden="true"><img src="assets/avatars/robot-default.webp" alt=""></span>' +
    '<span class="race-flag" aria-hidden="true">🏁</span>' +
    '<span class="rs-runner" style="left:calc((100% - 34px) * ' + (x / 100).toFixed(3) + ')">' + avatarBadgeHTML(playerAvatarOf(room, S.playerId), S.name, 30) + '</span></div>';
}
function studentGameBarHTML(room) {
  const mode = normalizeTeacherMode(room && room.meta && room.meta.mode);
  if (mode === 'team') {
    return '<div class="stu-game-bar">' + myTeamChipHTML(room) + teamScoreboardHTML(room, 'student') + '</div>';
  }
  if (mode === 'race') {
    if (!Object.keys((room && room.players) || {}).length) return '';
    return '<div class="stu-game-bar"><div class="race-strip-student" id="stu-race-strip">' + studentRaceStripInnerHTML(room) + '</div></div>';
  }
  return '';
}
function updateStudentGameBars(room) {
  const root = $('#student-root');
  if (!root || !room || !room.meta) return;
  const mode = normalizeTeacherMode(room.meta.mode);
  if (mode === 'team') {
    const el = root.querySelector('#team-scoreboard-stu');
    if (el) el.innerHTML = teamScoreboardInnerHTML(room, 'student');
  } else if (mode === 'race') {
    const el = root.querySelector('#stu-race-strip');
    if (el) el.innerHTML = studentRaceStripInnerHTML(room);
  }
}
function teamQuestionGainHTML(room) {
  if (normalizeTeacherMode(room && room.meta && room.meta.mode) !== 'team') return '';
  const st = computeTeamState(room);
  const q = Number(room.meta && room.meta.qIndex) || 0;
  const items = st.ranking.map(function (t) {
    const h = t.history.find(function (x) { return x.q === q; }) || { gained: 0, mult: 1, double: false, catchup: false };
    return '<span class="team-qgain-item ' + t.cls + '">' + teamBadgeHTML(t) + esc(t.name) + ' <b>+' + fmtNum(h.gained) + '</b>' +
      (h.mult > 1 ? ' <small>(×' + h.mult + (h.double ? ' ⚡2배' : '') + (h.catchup ? ' 🚀역전' : '') + ')</small>' : '') + '</span>';
  }).join('');
  return '<div class="team-qgain card" id="team-qgain"><div class="card-head-row"><span class="card-label">⚡ 이번 문제 팀 점수</span><span class="pill-soft">팀 파워업</span></div><div class="team-qgain-list">' + items + '</div></div>';
}

function launchConfetti() {
  const root = $('#confetti-root');
  if (!root) return;
  const colors = ['#ff5d8f', '#ffb020', '#38bdf8', '#22c55e', '#a78bfa', '#f43f5e', '#fde047', '#14b8a6'];
  for (let i = 0; i < 90; i++) {
    const el = document.createElement('i');
    el.className = 'confetti-piece';
    el.style.left = (Math.random() * 100) + 'vw';
    el.style.background = colors[i % colors.length];
    el.style.width = (6 + Math.random() * 8) + 'px';
    el.style.height = (10 + Math.random() * 12) + 'px';
    el.style.animationDelay = (Math.random() * 1.4) + 's';
    el.style.animationDuration = (2.3 + Math.random() * 1.7) + 's';
    el.style.setProperty('--drift', (Math.random() * 180 - 90) + 'px');
    root.appendChild(el);
    setTimeout(function () { el.remove(); }, 5200);
  }
}
/* ② v1.9 ⚡ 레이저 피하기 — 4칸 폭 · 연결된 화면 안에서 좌우로 부드럽게 연속 이동
   조작: 화면 터치/드래그(누른 위치를 부드럽게 따라감, 기본) + 양쪽 하단 반투명 ◀ ▶ 큰 버튼 + PC 방향키 ← → */
function laserLaneAt(x) {
  return clamp(Math.floor(clamp(x, 0, 0.9999) * LASER_LANES), 0, LASER_LANES - 1);
}
function startLaserGame(room, meta, q, qIndex, key) {
  const root = $('#student-root');
  if (!root) return;
  const plan = raceV18LaserPlan(meta.miniSeed);
  const reward = raceV18RoundReward(room, qIndex, 'shield');
  const shield = !!reward[S.playerId];
  const game = {
    key: key, plan: plan, x: 0.5, targetX: 0.5, lane: laserLaneAt(0.5), dodged: 0, hit: 0,
    shield: shield, shieldUsed: false, resolved: [false, false, false],
    startedAt: Number(meta.miniStartedAt) || Date.now(), duration: LASER_TOTAL_MS, done: false,
    raf: 0, hitFlashUntil: 0, phase: '', lastTs: 0,
    pointerActive: false, holdDir: 0, holdKind: '', holdStart: 0, cleanup: null
  };
  S.laserGame = game;
  root.innerHTML = miniShellHTML(room, 'laser',
    '<div class="laser-game" id="laser-game" data-lane="2" data-lanes="' + LASER_LANES + '" data-dodged="0" data-hit="0" data-shield="' + (shield ? 'true' : 'false') + '" data-state="running">' +
    '<div class="lg-status"><span class="lg-msg" id="laser-msg">🟢 곧 레이저가 발사돼요! 화면을 드래그하거나 ◀ ▶ 로 피하세요!</span>' +
    '<span class="lg-dots">회피 <b id="laser-dodged">0</b>/3' + (shield ? ' · 🛡 방어막 1회' : '') + '</span></div>' +
    '<div class="lg-arena" id="laser-arena">' +
    [0, 1, 2, 3].map(function (lane) {
      return '<div class="lg-lane" data-lg-lane="' + lane + '">' +
        '<span class="lg-beam" data-lg-beam="' + lane + '"></span>' +
        '<span class="lg-lane-name">' + (lane + 1) + '</span>' +
        '</div>';
    }).join('') +
    '<span class="lg-player" id="laser-player" style="left:50%">' + avatarBadgeHTML(playerAvatarOf(room, S.playerId), S.name, 54) + '</span>' +
    '</div>' +
    '<div class="lg-controls">' +
    '<button type="button" class="lg-arrow lg-arrow-left" id="laser-left" aria-label="왼쪽으로">◀</button>' +
    '<span class="lg-controls-hint">꾹 누르면 계속 이동 · 짧게 누르면 한 칸</span>' +
    '<button type="button" class="lg-arrow lg-arrow-right" id="laser-right" aria-label="오른쪽으로">▶</button>' +
    '</div>' +
    '<p class="lg-hint">빨간 예고 칸이 뜨면 그 칸에 레이저가 쏟아져요! 빈 칸으로 부드럽게 이동해 피하세요.</p>' +
    '</div>');
  const arena = $('#laser-arena');
  if (!arena) return;
  const xFromEvent = function (e) {
    const r = arena.getBoundingClientRect();
    return clamp((e.clientX - r.left) / Math.max(1, r.width), 0.04, 0.96);
  };
  const onArenaDown = function (e) {
    if (e && e.cancelable) e.preventDefault();
    const g = S.laserGame; if (!g || g.done) return;
    g.pointerActive = true;
    g.targetX = xFromEvent(e);
    try { arena.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const onArenaMove = function (e) {
    const g = S.laserGame; if (!g || g.done || !g.pointerActive) return;
    if (e && e.cancelable) e.preventDefault();
    g.targetX = xFromEvent(e);
  };
  const onArenaUp = function () { const g = S.laserGame; if (g) g.pointerActive = false; };
  arena.addEventListener('pointerdown', onArenaDown, { passive: false });
  arena.addEventListener('pointermove', onArenaMove, { passive: false });
  window.addEventListener('pointerup', onArenaUp);
  window.addEventListener('pointercancel', onArenaUp);

  const startHold = function (dir, kind) {
    const g = S.laserGame; if (!g || g.done) return;
    if (g.holdDir !== 0) return;
    g.holdDir = dir; g.holdKind = kind; g.holdStart = Date.now();
  };
  const endHold = function (kind) {
    const g = S.laserGame; if (!g || g.done) return;
    if (g.holdKind !== kind || !g.holdDir) return;
    if (Date.now() - g.holdStart < 170) {
      // 짧은 탭 → 바로 옆 칸 중앙으로 한 칸 이동
      const cur = laserLaneAt(g.targetX);
      const next = clamp(cur + g.holdDir, 0, LASER_LANES - 1);
      g.targetX = (next + 0.5) / LASER_LANES;
    }
    g.holdDir = 0; g.holdKind = '';
  };
  const lb = $('#laser-left'), rb = $('#laser-right');
  const onLbDown = function (e) { e.preventDefault(); startHold(-1, 'btn'); };
  const onRbDown = function (e) { e.preventDefault(); startHold(1, 'btn'); };
  const onBtnUp = function () { endHold('btn'); };
  const onLbClick = function (e) { e.preventDefault(); };
  const onRbClick = function (e) { e.preventDefault(); };
  if (lb) { lb.addEventListener('pointerdown', onLbDown); lb.addEventListener('pointerup', onBtnUp); lb.addEventListener('pointerleave', onBtnUp); lb.addEventListener('click', onLbClick); }
  if (rb) { rb.addEventListener('pointerdown', onRbDown); rb.addEventListener('pointerup', onBtnUp); rb.addEventListener('pointerleave', onBtnUp); rb.addEventListener('click', onRbClick); }
  const onKeyDown = function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (e.repeat) return;
    startHold(e.key === 'ArrowLeft' ? -1 : 1, 'key');
  };
  const onKeyUp = function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    endHold('key');
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  game.cleanup = function () {
    try { arena.removeEventListener('pointerdown', onArenaDown); } catch (e) {}
    try { arena.removeEventListener('pointermove', onArenaMove); } catch (e) {}
    try { window.removeEventListener('pointerup', onArenaUp); } catch (e) {}
    try { window.removeEventListener('pointercancel', onArenaUp); } catch (e) {}
    try { if (lb) lb.removeEventListener('pointerdown', onLbDown); } catch (e) {}
    try { if (lb) lb.removeEventListener('pointerup', onBtnUp); } catch (e) {}
    try { if (lb) lb.removeEventListener('pointerleave', onBtnUp); } catch (e) {}
    try { if (rb) rb.removeEventListener('pointerdown', onRbDown); } catch (e) {}
    try { if (rb) rb.removeEventListener('pointerup', onBtnUp); } catch (e) {}
    try { if (rb) rb.removeEventListener('pointerleave', onBtnUp); } catch (e) {}
    try { window.removeEventListener('keydown', onKeyDown); } catch (e) {}
    try { window.removeEventListener('keyup', onKeyUp); } catch (e) {}
  };
  renderLaserMarker(room);
  game.raf = requestAnimationFrame(tickLaserGame);
  startMiniCountdown(room, key);
}
function renderLaserMarker(room) {
  const g = S.laserGame;
  const gameEl = $('#laser-game');
  if (!g || !gameEl) return;
  const pl = gameEl.querySelector('#laser-player');
  if (pl) {
    pl.style.left = (g.x * 100).toFixed(2) + '%';
    if (!pl.innerHTML) pl.innerHTML = avatarBadgeHTML(playerAvatarOf(room || S.room, S.playerId), S.name, 54);
  }
  gameEl.dataset.lane = String(g.lane);
}
function lanesExcept(safe) {
  const out = {};
  for (let i = 0; i < LASER_LANES; i++) if (i !== safe) out[i] = true;
  return out;
}
function tickLaserGame(ts) {
  const g = S.laserGame;
  if (!g || g.done) return;
  const gameEl = $('#laser-game');
  if (!gameEl || !gameEl.isConnected) {
    if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
    g.done = true; S.laserGame = null; return;
  }
  const now = Date.now();
  const t = now - g.startedAt;
  if (t >= g.duration) { finishLaserGame(); return; }
  if (!g.lastTs) g.lastTs = ts || now;
  const dt = Math.min(0.05, Math.max(0.001, ((ts || g.lastTs) - g.lastTs) / 1000));
  g.lastTs = ts || g.lastTs;

  // ◀ ▶ 버튼 / 방향키를 누르고 있으면 목표가 연속으로 움직여요
  if (g.holdDir) g.targetX = clamp(g.targetX + g.holdDir * 1.35 * dt, 0.04, 0.96);
  g.targetX = clamp(g.targetX, 0.04, 0.96);
  // 누른 위치/목표를 향해 부드럽게 따라가기 (연속 이동)
  g.x += (g.targetX - g.x) * Math.min(1, dt * 16);
  if (Math.abs(g.targetX - g.x) < 0.0008) g.x = g.targetX;
  const lane = laserLaneAt(g.x);
  g.lane = lane;

  let phase = 'ready', msg = '🟢 곧 레이저가 발사돼요! 화면을 드래그하거나 ◀ ▶ 로 피하세요!';
  let warnLanes = {}, fireLanes = {};
  for (let i = 0; i < g.plan.length; i++) {
    const s = g.plan[i];
    const safeName = (s.safe + 1) + '번 칸';
    if (t >= s.warnStart && t < s.fireStart) { phase = 'warn'; warnLanes = lanesExcept(s.safe); msg = '🔴 예고! ' + safeName + '으로 피해!'; }
    else if (t >= s.fireStart && t < s.fireEnd) { phase = 'fire'; fireLanes = lanesExcept(s.safe); if (now >= g.hitFlashUntil) msg = '⚡ 레이저 발사!'; }
    if (t >= s.fireStart && !g.resolved[i]) {
      g.resolved[i] = true;
      const safeLo = s.safe / LASER_LANES, safeHi = (s.safe + 1) / LASER_LANES;
      const inSafe = g.x >= safeLo && g.x < safeHi;
      if (inSafe) { g.dodged += 1; }
      else if (g.shield && !g.shieldUsed) { g.shieldUsed = true; msg = '🛡 방어막이 레이저를 막았어요!'; }
      else { g.hit += 1; g.hitFlashUntil = now + 600; msg = '⚡ 지직! 레이저에 맞았어요!'; audio.sfx('wrong'); }
    }
  }
  if (now < g.hitFlashUntil - 350) msg = '⚡ 지직! 레이저에 맞았어요!';

  const pl = gameEl.querySelector('#laser-player');
  if (pl) pl.style.left = (g.x * 100).toFixed(2) + '%';
  for (let laneI = 0; laneI < LASER_LANES; laneI++) {
    const beam = gameEl.querySelector('[data-lg-beam="' + laneI + '"]');
    if (beam) beam.className = 'lg-beam' + (fireLanes[laneI] ? ' fire' : (warnLanes[laneI] ? ' warn' : ''));
    const col = gameEl.querySelector('[data-lg-lane="' + laneI + '"]');
    if (col) col.className = 'lg-lane' + (fireLanes[laneI] ? ' fire' : (warnLanes[laneI] ? ' warn' : '')) + (laneI === lane ? ' here' : '');
  }
  gameEl.dataset.phase = phase;
  gameEl.dataset.lane = String(lane);
  gameEl.dataset.x = g.x.toFixed(3);
  gameEl.dataset.dodged = String(g.dodged);
  gameEl.dataset.hit = String(g.hit);
  gameEl.dataset.shield = String(g.shieldUsed);
  gameEl.classList.toggle('zapped', now < g.hitFlashUntil);
  const dEl = $('#laser-dodged'); if (dEl) dEl.textContent = String(g.dodged);
  const mEl = $('#laser-msg'); if (mEl) mEl.textContent = msg;
  g.raf = requestAnimationFrame(tickLaserGame);
}
function finishLaserGame() {
  const g = S.laserGame;
  if (!g) return;
  g.done = true;
  try { cancelAnimationFrame(g.raf); } catch (e) {}
  if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
  const payload = { key: g.key, dodged: clamp(g.dodged, 0, 3), hit: clamp(g.hit, 0, 3), shield: !!g.shieldUsed, at: Date.now(), name: S.name };
  S.laserGame = null;
  S.miniDoneKey = g.key;
  S.miniLocal = payload;
  if (S.pin && S.playerId) {
    try { adapter.set(S.pin, 'mini/' + g.key + '/' + S.playerId, laserResultString({ dodged: payload.dodged, hit: payload.hit, shield: payload.shield, at: payload.at, name: S.name })).catch(function (e) { console.warn('레이저 결과 저장 실패', e); }); } catch (e) { console.warn(e); }
  }
  renderLaserDone(S.room, g.key, payload);
}
function renderLaserDone(room, key, payload) {
  const root = $('#student-root');
  if (!root) return;
  let p = payload;
  if (!p) {
    const m = parseMiniResult(room && room.mini && room.mini[key] && room.mini[key][S.playerId]);
    p = m && m.kind === 'laser' ? { key: key, dodged: Number(m.dodged) || 0, hit: Number(m.hit) || 0, shield: !!m.shield } : { key: key, dodged: 0, hit: 0, shield: false };
  }
  const dodged = clamp(Math.round(Number(p.dodged) || 0), 0, 3);
  const hit = clamp(Math.round(Number(p.hit) || 0), 0, 3);
  const boost = dodged * LASER_BOOST_PER - hit * LASER_BOOST_PER;
  root.innerHTML = miniShellHTML(room || S.room || {}, 'laser',
    '<div class="mini-done" id="laser-done" data-dodged="' + dodged + '" data-hit="' + hit + '">' +
    '<div class="mini-done-emoji" aria-hidden="true">' + (hit === 0 ? '🌟' : '💩') + '</div>' +
    '<h2>' + (hit === 0 ? ('완벽 회피! ' + dodged + '/3') : (dodged + '/3 회피 · ' + hit + '번 맞음')) + '</h2>' +
    '<p>부스터 <b>' + (boost >= 0 ? '+' : '') + boost + '%</b> ' + (boost >= 0 ? '적립!' : '(뒤로 밀렸어요)') + '</p>' +
    '<p class="mini-wait-note" id="mini-wait-note">다음 문제 준비 중… 선생님이 넘기면 이어져요.</p>' +
    '</div>');
  startMiniCountdown(room || S.room || {}, key);
}