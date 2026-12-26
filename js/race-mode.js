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

/* ── 🤖 로봇탈출 레이스 · 교사 칠판(경마식 트랙 보드) ── */
function raceLanesInnerHTML(rv) {
  if (!rv.ranking.length) return '<div class="rv-empty">아직 입장한 친구가 없어요. 친구들이 입장하면 트랙에 아바타가 나타나요.</div>';
  const size = rv.ranking.length > 16 ? 28 : (rv.ranking.length > 10 ? 32 : 38);
  return rv.ranking.map(function (r, i) {
    const pos = clamp(r.pos, 0, 100);
    const danger = pos <= rv.robotPos;
    return '<div class="rv-lane' + (danger ? ' danger' : '') + (r.finished ? ' finished' : '') + '" data-rv-pid="' + esc(r.id) + '" data-rv-pos="' + pos + '" data-rv-rank="' + (i + 1) + '" title="' + esc(r.name) + '">' +
      '<span class="rv-rank">' + (i + 1) + '</span>' +
      '<div class="rv-road">' +
      '<div class="rv-fill" style="width:' + pos + '%"></div>' +
      '<div class="rv-runner" style="left:calc((100% - ' + (size + 6) + 'px) * ' + (pos / 100).toFixed(3) + ')">' + avatarBadgeHTML(r.avatar, r.name, size) + '</div>' +
      '</div>' +
      '<div class="rv-tags">' +
      (r.rocketNext ? '<span class="rv-tag rocket" title="다음 정답에 비상 로켓 부스터 +12%">🚀</span>' : '') +
      (r.goldenNext ? '<span class="rv-tag golden" title="로봇 근처 오답자 → 다음 정답 시 황금 스프링 대점프 +20%">🌟</span>' : '') +
      (r.coin2x ? '<span class="rv-tag coin" title="이번 코인 러너 코인 2배">🪙×2</span>' : '') +
      (r.laserShield ? '<span class="rv-tag shield" title="레이저 방어막 1회">🛡</span>' : '') +
      (r.finished ? '<span class="rv-finish-tag">🏁 탈출</span>' : '') +
      '<span class="rv-posnum">' + pos + '%</span>' +
      '</div></div>';
  }).join('');
}
function raceCoinListHTML(room, rv) {
  const meta = room.meta || {};
  const qIndex = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
  const coinMap = (room.mini && room.mini['c' + qIndex]) || {};
  const answers = (room.answers && room.answers[qIndex]) || {};
  const rows = rv.ranking.map(function (r) {
    const rec = (room.players && room.players[r.id] && room.players[r.id].answers && room.players[r.id].answers[qIndex]) || null;
    const correct = rec && rec.correct === true;
    const wrong = rec && rec.correct === false || (!rec && (Number(meta.miniEndsAt) || 0) < Date.now() && answers[r.id] === undefined ? false : false);
    if (correct) {
      const m = parseMiniResult(coinMap[r.id]);
      const doubled = !!rv.rounds[qIndex] && !!rv.rounds[qIndex].coinPending[r.id];
      const coins = m ? clamp(Math.round(Number(m.coins) || 0), 0, 60) : null;
      return '<li class="rv-coin-row ok' + (m ? ' done' : '') + '" data-coin-pid="' + esc(r.id) + '"><span class="rc-name">' + avatarNameHTML(r.avatar, r.name, 24) + ' ' + esc(r.name) + '</span>' +
        (doubled ? '<span class="rv-tag coin">🪙×2</span>' : '') +
        (m ? ('<b class="rc-coins">🪙 ' + coins + (doubled ? ' → ' + Math.min(COIN_MAX_BOOST, coins * 2) : '') + '</b>' + (m.stunned ? ' <span class="rc-stun">💫 스턴</span>' : '')) : '<span class="rc-wait">달리는 중…</span>') + '</li>';
    }
    return '';
  }).join('');
  return rows || '<li class="rv-coin-empty">정답 친구가 없어요.</li>';
}
function teacherLaserArenaHTML(room, rv) {
  const meta = room.meta || {};
  const plan = raceV18LaserPlan(meta.miniSeed);
  const miniMap = (room.mini && room.mini[meta.miniKey]) || {};
  const lastSafe = plan[plan.length - 1].safe;
  const cols = [];
  for (let lane = 0; lane < LASER_LANES; lane++) {
    const markers = rv.ranking.map(function (p) {
      const res = parseMiniResult(miniMap[p.id]);
      let show = false, cls = '', resHtml = '';
      if (res) {
        const lq = parseInt(String(meta.miniKey || '').replace(/^l/, ''), 10);
        const lr = rv.rounds[lq] && rv.rounds[lq].laser && rv.rounds[lq].laser[p.id];
        const hit = clamp(Math.round(Number(lr ? lr.hit : (Number(res.hit) || 0)) || 0), 0, 3);
        const dodged = clamp(Math.round(Number(res.dodged) || 0), 0, 3);
        show = (lane === lastSafe);
        cls = hit > 0 ? ' zapped' : ' survived';
        resHtml = '<span class="lm-res">' + (hit > 0 ? ('⚡' + hit) : (lr && lr.shield ? '🛡' : '🌟')) + ' · ' + dodged + '/3</span>';
      } else {
        show = (lane === 1);
      }
      if (!show) return '';
      return '<span class="laser-marker' + cls + '" data-laser-pid="' + esc(p.id) + '" title="' + esc(p.name) + '">' + avatarBadgeHTML(p.avatar, p.name, 34) + resHtml + '</span>';
    }).join('');
    cols.push('<div class="laser-lane" data-lane="' + lane + '">' +
      '<span class="laser-lane-num">' + (lane === 0 ? '◀ 왼쪽' : (lane === 1 ? '가운데' : '오른쪽 ▶')) + '</span>' +
      '<div class="laser-beam" data-laser-beam="' + lane + '"></div>' +
      '<div class="laser-markers" data-laser-markers="' + lane + '">' + markers + '</div>' +
      '</div>');
  }
  return '<div class="laser-grid">' + cols.join('') + '</div>';
}
function teacherRaceBoardInnerHTML(room) {
  const meta = room.meta || {};
  const qs = (room.quiz && room.quiz.questions) || [];
  const total = Number(meta.total) || qs.length || 0;
  const qIndex = clamp(Number(meta.qIndex) || 0, 0, Math.max(0, qs.length - 1));
  const q = qs[qIndex] || {};
  const rv = computeRaceV18(room);
  const state = meta.state;
  const isMini = state === 'minigame' || state === 'distribution';
  const isLast = qIndex >= total - 1;
  const launchPending = state === 'question' && (Number(meta.questionStartedAt) || 0) - Date.now() > 0;
  const topbar = '<div class="rv-topbar">' +
    '<span class="stage-pill rv-qpill">Q <b>' + (qIndex + 1) + '</b> / ' + total + '</span>' +
    '<div class="rv-progress"><div class="rv-progress-fill" id="rv-progress-fill" style="width:' + Math.round(((isMini ? qIndex + 1 : qIndex) / Math.max(1, total)) * 100) + '%"></div></div>' +
    '<div class="rv-timer"><div class="rv-timer-track"><div class="rv-timer-fill" id="rv-timer-fill"></div></div><span class="rv-timer-num">⏱ <b data-rv-timer>' + (isMini ? Math.max(0, Math.ceil(((Number(meta.miniEndsAt) || 0) - Date.now()) / 1000)) : (q.timeLimit || 0)) + '</b></span></div>' +
    '</div>';
  const arena = '<div class="rv-arena' + (isLast ? ' spurt' : '') + '">' +
    '<div class="rv-robot" id="rv-robot" style="left:' + rv.robotPos + '%">' +
    '<div class="rv-robot-head" id="rv-robot-head" data-size="120">' + robotHeadHTML(120) + '</div>' +
    '<span class="rv-robot-label">🤖 로봇 추격 ' + rv.robotPos + '%</span></div>' +
    '<div class="rv-lanes" id="rv-lanes">' + raceLanesInnerHTML(rv) + '</div>' +
    '</div>';
  const launch = '<div class="rv-launch" id="rv-launch"' + (launchPending ? '' : ' hidden') + '>' +
    '<div class="rv-launch-alarm">🚨 경보! 🚨</div>' +
    '<div class="rv-launch-title">로봇이 깨어났다! 탈출!</div>' +
    '<div class="rv-launch-num" data-launch-num>3</div>' +
    '<div class="rv-launch-sub">설명 시간 없이 바로 1번 문제 시작!</div>' +
    '</div>';
  let footer = '';
  if (!isMini) {
    footer = '<div class="rv-qline">' +
      '<span class="type-pill">' + esc(TYPE_LABELS[q.type] || '문제') + '</span>' +
      '<b class="rv-qtext">' + esc(q.type === 'blank' ? transformBlankPrompt(q.prompt) : (q.prompt || '')) + '</b>' +
      '<span class="answered-pill">🙋 답한 친구 <b data-answered>0</b> / <span data-total>0</span>명</span>' +
      '</div>' +
      '<div class="rv-actions"><button type="button" class="btn soft" id="btn-end-early">⏭ 바로 다음(미니게임)</button></div>';
  } else if (meta.miniKind === 'laser') {
    footer = '<div class="rv-mini rv-mini-laser" id="rv-mini">' +
      '<div class="rv-mini-head"><span class="rv-mini-title">⚡ 3레인 레이저 피하기</span><span class="rv-mini-sub">빨간 예고선 0.8초 → 레이저 발사 × 3회! 친구들은 ◀ ▶ 로 빈 칸으로 피해요</span></div>' +
      '<div class="laser-arena" id="teacher-laser-arena">' + teacherLaserArenaHTML(room, rv) + '</div>' +
      '<div class="rv-mini-actions"><button type="button" class="btn primary xl" id="btn-next-after-mini" disabled>다음 문제 →</button></div>' +
      '</div>';
  } else {
    const expText = q.explanation ? esc(q.explanation).slice(0, 220) + (String(q.explanation).length > 220 ? '…' : '') : '해설이 없어요.';
    footer = '<div class="rv-mini rv-mini-coin" id="rv-mini">' +
      '<div class="rv-mini-head"><span class="rv-mini-title">🪙 코인 러너 — 8초</span><span class="rv-mini-sub">정답 친구는 코인을 먹고, 오답 친구는 핵심 해설을 읽어요</span></div>' +
      '<div class="rv-mini-cols">' +
      '<div class="rv-mini-col"><b>🪙 코인 획득 현황</b><ul class="rv-coin-list" id="rv-coin-list">' + raceCoinListHTML(room, rv) + '</ul></div>' +
      '<div class="rv-mini-col"><b>📖 오답 친구 핵심 해설</b><div class="rv-explain-mini"><span class="answer-chip c-answer">정답: ' + esc(correctAnswerLabel(q)) + '</span><p>' + expText + '</p></div></div>' +
      '</div>' +
      '<div class="rv-mini-actions"><button type="button" class="btn primary xl" id="btn-next-after-mini" disabled>다음 문제 →</button></div>' +
      '</div>';
  }
  return topbar + arena + launch + '<div class="rv-footer" id="rv-footer">' + footer + '</div>';
}
function renderTeacherRace(room) {
  const root = $('#teacher-root');
  if (!root) return;
  root.classList.add('has-race-v18');
  root.innerHTML = '<div class="stage stage-race-v18" id="race-v18">' + teacherRaceBoardInnerHTML(room) + '</div>';
  const endBtn = $('#btn-end-early');
  if (endBtn) endBtn.addEventListener('click', revealCurrent);
  const nextBtn = $('#btn-next-after-mini');
  if (nextBtn) nextBtn.addEventListener('click', nextAfterMini);
  patchTeacherRace(room);
  ensureTeacherTimer();
}
function patchTeacherRace(room) {
  const meta = room.meta || {};
  const isMini = meta.state === 'minigame' || meta.state === 'distribution';
  const rv = computeRaceV18(room);
  const lanes = $('#rv-lanes');
  if (lanes) lanes.innerHTML = raceLanesInnerHTML(rv);
  const robot = $('#rv-robot');
  if (robot) {
    robot.style.left = rv.robotPos + '%';
    const lbl = robot.querySelector('.rv-robot-label');
    if (lbl) lbl.textContent = '🤖 로봇 추격 ' + rv.robotPos + '%';
  }
  const total = Object.keys(room.players || {}).length;
  const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
  $$('[data-answered]').forEach(function (el) { el.textContent = String(answered); });
  $$('[data-total]').forEach(function (el) { el.textContent = String(total); });
  if (isMini) {
    const list = $('#rv-coin-list');
    if (list) list.innerHTML = raceCoinListHTML(room, rv);
    const arena = $('#teacher-laser-arena');
    if (arena) arena.innerHTML = teacherLaserArenaHTML(room, rv);
    const btn = $('#btn-next-after-mini');
    if (btn) btn.disabled = ((Number(meta.miniEndsAt) || 0) - Date.now()) > 0;
  }
}
function tickTeacherLaser(room, now) {
  const meta = room.meta || {};
  const arena = $('#teacher-laser-arena');
  if (!arena) return;
  const plan = raceV18LaserPlan(meta.miniSeed);
  const t = now - (Number(meta.miniStartedAt) || 0);
  for (let lane = 0; lane < LASER_LANES; lane++) {
    const beam = arena.querySelector('[data-laser-beam="' + lane + '"]');
    let cls = 'laser-beam';
    let warn = false, fire = false;
    if (t >= 0) {
      for (let i = 0; i < plan.length; i++) {
        const s = plan[i];
        if (lane === s.safe) continue;
        if (t >= s.warnStart && t < s.fireStart) warn = true;
        else if (t >= s.fireStart && t < s.fireEnd) fire = true;
      }
    }
    if (fire) cls += ' fire'; else if (warn) cls += ' warn';
    if (beam) beam.className = cls;
  }
  arena.classList.toggle('fire-phase', plan.some(function (s) { return t >= s.fireStart && t < s.fireEnd; }));
}
function raceTeacherQuestionTick(room) {
  const meta = room.meta || {};
  const q = room.quiz && room.quiz.questions && room.quiz.questions[meta.qIndex];
  if (!q || q.type === 'present') { stopTeacherTimer(); return; }
  const now = Date.now();
  const startAt = Number(meta.questionStartedAt) || 0;
  const launchRemain = startAt - now;
  const overlay = $('#rv-launch');
  if (overlay) {
    if (launchRemain > 0) {
      overlay.hidden = false;
      const numEl = overlay.querySelector('[data-launch-num]');
      if (numEl) numEl.textContent = String(clamp(Math.ceil(launchRemain / 1000), 1, 3));
      overlay.classList.toggle('go', launchRemain < 600);
    } else overlay.hidden = true;
  }
  const limitMs = (q.timeLimit || 30) * 1000;
  const remain = (Number(meta.questionEndsAt) || 0) - now;
  const shown = launchRemain > 0 ? limitMs : remain;
  const tEl = document.querySelector('#race-v18 [data-rv-timer]');
  if (tEl) tEl.textContent = String(Math.max(0, Math.ceil(shown / 1000)));
  const bar = $('#rv-timer-fill');
  if (bar) bar.style.transform = 'scaleX(' + clamp(shown / limitMs, 0, 1).toFixed(3) + ')';
  if (launchRemain > 0) return;
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
  if (remain <= 0) { revealCurrent(); return; }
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
    }, 900);
  }
}
function raceTeacherMiniTick(room) {
  const meta = room.meta || {};
  const now = Date.now();
  const remain = (Number(meta.miniEndsAt) || 0) - now;
  const tEl = document.querySelector('#race-v18 [data-rv-timer]');
  if (tEl) tEl.textContent = String(Math.max(0, Math.ceil(remain / 1000)));
  const dur = meta.miniKind === 'laser' ? LASER_TOTAL_MS : COIN_RUNNER_MS;
  const bar = $('#rv-timer-fill');
  if (bar) bar.style.transform = 'scaleX(' + clamp(remain / dur, 0, 1).toFixed(3) + ')';
  const btn = $('#btn-next-after-mini');
  if (btn) btn.disabled = remain > 0;
  if (meta.miniKind === 'laser') tickTeacherLaser(room, now);
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 3 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
}
async function nextAfterMini() {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'minigame') return;
  if (T.busy) return;
  if (((Number(room.meta.miniEndsAt) || 0) - Date.now()) > 0) return;
  const meta = room.meta;
  const total = Number(meta.total) || ((room.quiz && room.quiz.questions) || []).length;
  const afterQ = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
  const kind = meta.miniKind === 'laser' ? 'laser' : 'coin';
  const needLaser = kind === 'coin' && raceV18LaserAfter(total).indexOf(afterQ + 1) >= 0;
  T.busy = true;
  try {
    if (needLaser) {
      const now = Date.now();
      await adapter.update(T.pin, 'meta', {
        state: 'minigame', miniKind: 'laser', miniKey: raceV18MiniKey('laser', afterQ), miniQ: afterQ,
        miniSeed: Math.floor(Math.random() * 1e9), miniStartedAt: now + 400, miniEndsAt: now + 400 + LASER_TOTAL_MS, updatedAt: now,
      });
    } else {
      const nextIdx = afterQ + 1;
      if (nextIdx < total) {
        const nq = (room.quiz && room.quiz.questions && room.quiz.questions[nextIdx]) || {};
        const now = Date.now();
        await adapter.update(T.pin, 'meta', {
          state: 'question', qIndex: nextIdx, miniKind: null, miniKey: null, miniQ: null,
          questionStartedAt: now, questionEndsAt: now + (nq.timeLimit || 30) * 1000, updatedAt: now,
        });
      } else {
        await adapter.update(T.pin, 'meta', { state: 'podium', miniKind: null, miniKey: null, updatedAt: Date.now() });
      }
    }
  } catch (e) { console.error(e); toast('다음 단계로 넘기지 못했어요. 다시 눌러 주세요.'); }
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
  // v1.8: 🤖 로봇탈출 레이스 — 내 위치·순위·로봇 근처 위험·역전 보상 배지
  const rv = computeRaceV18(room);
  const myIdx = rv.ranking.findIndex(function (r) { return r.id === S.playerId; });
  const me = myIdx >= 0 ? rv.ranking[myIdx] : { pos: 0, rocketNext: false, coin2x: false, laserShield: false, goldenNext: false };
  const pos = clamp(me.pos || 0, 0, RACE_FINISH);
  const danger = pos <= rv.robotPos;
  return '<div class="rs-head"><span class="rs-title">🤖 로봇탈출 레이스</span>' +
    (me.rocketNext ? '<span class="race-badge auto">🚀 비상 로켓!</span>' : '') +
    (me.goldenNext ? '<span class="race-badge golden">🌟 황금 스프링!</span>' : '') +
    (me.coin2x ? '<span class="race-badge coin">🪙 코인 2배!</span>' : '') +
    (me.laserShield ? '<span class="race-badge shield">🛡 방어막!</span>' : '') +
    (danger ? '<span class="race-badge danger">🤖 로봇 근처!</span>' : '') +
    '<span class="rs-pos">' + pos + '% · ' + (myIdx >= 0 ? (myIdx + 1) + '위' : '-') + '</span></div>' +
    '<div class="rs-track"><div class="rs-fill" style="width:' + pos + '%"></div>' +
    '<span class="rs-robot" style="left:' + rv.robotPos + '%" title="로봇 추격 ' + rv.robotPos + '%" aria-hidden="true"><img src="assets/avatars/robot-default.webp" alt=""></span>' +
    '<span class="race-flag" aria-hidden="true">🚪</span>' +
    '<span class="rs-runner" style="left:calc((100% - 34px) * ' + (pos / 100).toFixed(3) + ')">' + avatarBadgeHTML(playerAvatarOf(room, S.playerId), S.name, 30) + '</span></div>';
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
/* ② 전원 단체 미니게임 — 3레인(좌/중/우) 레이저 피하기 (예고선 0.8초 → 발사 × 3회 · 결과만 1회 write) */
function startLaserGame(room, meta, q, qIndex, key) {
  const root = $('#student-root');
  if (!root) return;
  const plan = raceV18LaserPlan(meta.miniSeed);
  const reward = raceV18RoundReward(room, qIndex, 'shield');
  const shield = !!reward[S.playerId];
  const game = { key: key, plan: plan, lane: 1, dodged: 0, hit: 0, shield: shield, shieldUsed: false, resolved: [false, false, false], startedAt: Number(meta.miniStartedAt) || Date.now(), duration: LASER_TOTAL_MS, done: false, raf: 0, hitFlashUntil: 0, phase: '' };
  S.laserGame = game;
  root.innerHTML = miniShellHTML(room, 'laser',
    '<div class="laser-game" id="laser-game" data-lane="1" data-dodged="0" data-hit="0" data-shield="' + (shield ? 'true' : 'false') + '" data-state="running">' +
    '<div class="lg-status"><span class="lg-msg" id="laser-msg">🟢 곧 레이저가 발사돼요! ◀ ▶ 로 피하세요!</span>' +
    '<span class="lg-dots">회피 <b id="laser-dodged">0</b>/3' + (shield ? ' · 🛡 방어막 1회' : '') + '</span></div>' +
    '<div class="lg-arena" id="laser-arena">' +
    [0, 1, 2].map(function (lane) {
      return '<button type="button" class="lg-lane" data-lg-lane="' + lane + '" aria-label="' + (lane === 0 ? '왼쪽 칸' : (lane === 1 ? '가운데 칸' : '오른쪽 칸')) + '">' +
        '<span class="lg-lane-name">' + (lane === 0 ? '◀ 왼쪽' : (lane === 1 ? '가운데' : '오른쪽 ▶')) + '</span>' +
        '<span class="lg-beam" data-lg-beam="' + lane + '"></span>' +
        '<span class="lg-marker" data-lg-marker="' + lane + '"></span>' +
        '</button>';
    }).join('') +
    '</div>' +
    '<div class="lg-controls">' +
    '<button type="button" class="lg-arrow" id="laser-left" aria-label="왼쪽으로">◀</button>' +
    '<button type="button" class="lg-arrow" id="laser-right" aria-label="오른쪽으로">▶</button>' +
    '</div>' +
    '<p class="lg-hint">빨간 예고선이 뜨면 그 칸에 레이저가 쏟아져요! 빈 칸으로 피하세요.</p>' +
    '</div>');
  const moveTo = function (lane) {
    const g = S.laserGame;
    if (!g || g.done) return;
    const next = clamp(lane, 0, LASER_LANES - 1);
    if (next === g.lane) return;
    g.lane = next;
    audio.sfx('pop');
    renderLaserMarker(room);
  };
  const lb = $('#laser-left'); if (lb) lb.addEventListener('click', function () { const g = S.laserGame; if (g) moveTo(g.lane - 1); });
  const rb = $('#laser-right'); if (rb) rb.addEventListener('click', function () { const g = S.laserGame; if (g) moveTo(g.lane + 1); });
  $$('#laser-arena [data-lg-lane]').forEach(function (btn) { btn.addEventListener('click', function () { moveTo(Number(btn.dataset.lgLane)); }); });
  renderLaserMarker(room);
  game.raf = requestAnimationFrame(tickLaserGame);
  startMiniCountdown(room, key);
}
function renderLaserMarker(room) {
  const g = S.laserGame;
  const gameEl = $('#laser-game');
  if (!g || !gameEl) return;
  for (let lane = 0; lane < LASER_LANES; lane++) {
    const mk = gameEl.querySelector('[data-lg-marker="' + lane + '"]');
    if (!mk) continue;
    const on = lane === g.lane;
    mk.className = 'lg-marker' + (on ? ' show' : '');
    mk.innerHTML = on ? avatarBadgeHTML(playerAvatarOf(room || S.room, S.playerId), S.name, 46) : '';
  }
  gameEl.dataset.lane = String(g.lane);
}
function lanesExcept(safe) {
  const out = {};
  for (let i = 0; i < LASER_LANES; i++) if (i !== safe) out[i] = true;
  return out;
}
function tickLaserGame() {
  const g = S.laserGame;
  if (!g || g.done) return;
  const gameEl = $('#laser-game');
  if (!gameEl || !gameEl.isConnected) { g.done = true; S.laserGame = null; return; }
  const now = Date.now();
  const t = now - g.startedAt;
  if (t >= g.duration) { finishLaserGame(); return; }
  let phase = 'ready', msg = '🟢 곧 레이저가 발사돼요! ◀ ▶ 로 피하세요!';
  let warnLanes = {}, fireLanes = {};
  for (let i = 0; i < g.plan.length; i++) {
    const s = g.plan[i];
    const safeName = s.safe === 0 ? '왼쪽' : (s.safe === 1 ? '가운데' : '오른쪽');
    if (t >= s.warnStart && t < s.fireStart) { phase = 'warn'; warnLanes = lanesExcept(s.safe); msg = '🔴 예고선! ' + safeName + ' 칸으로 피해!'; }
    else if (t >= s.fireStart && t < s.fireEnd) { phase = 'fire'; fireLanes = lanesExcept(s.safe); if (now >= g.hitFlashUntil) msg = '⚡ 레이저 발사!'; }
    if (t >= s.fireStart && !g.resolved[i]) {
      g.resolved[i] = true;
      if (g.lane === s.safe) { g.dodged += 1; }
      else if (g.shield && !g.shieldUsed) { g.shieldUsed = true; msg = '🛡 방어막이 레이저를 막았어요!'; }
      else { g.hit += 1; g.hitFlashUntil = now + 600; msg = '⚡ 지직! 레이저에 맞았어요!'; audio.sfx('wrong'); }
    }
  }
  if (now < g.hitFlashUntil - 350) msg = '⚡ 지직! 레이저에 맞았어요!';
  for (let lane = 0; lane < LASER_LANES; lane++) {
    const beam = gameEl.querySelector('[data-lg-beam="' + lane + '"]');
    if (beam) beam.className = 'lg-beam' + (fireLanes[lane] ? ' fire' : (warnLanes[lane] ? ' warn' : ''));
  }
  gameEl.dataset.phase = phase;
  gameEl.dataset.lane = String(g.lane);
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
    '<div class="mini-done-emoji" aria-hidden="true">' + (hit === 0 ? '🌟' : '⚡') + '</div>' +
    '<h2>' + (hit === 0 ? ('완벽 회피! ' + dodged + '/3') : (dodged + '/3 회피 · ' + hit + '번 감전')) + '</h2>' +
    '<p>부스터 <b>' + (boost >= 0 ? '+' : '') + boost + '%</b> ' + (boost >= 0 ? '적립!' : '(뒤로 밀렸어요)') + '</p>' +
    '<p class="mini-wait-note" id="mini-wait-note">다음 문제 준비 중… 선생님이 넘기면 이어져요.</p>' +
    '</div>');
  startMiniCountdown(room || S.room || {}, key);
}