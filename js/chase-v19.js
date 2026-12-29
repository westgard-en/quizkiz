/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/chase-v19.js  (v1.9) — 🤖 로봇 추격 모드(게임 모드) 규칙
   ───────────────────────────────────────────────────────────────────
   · 게임 제한시간 3~10분 (교사가 프리셋/직접 지정)
   · 라운드 수: 3분=1R · 4~5분=2R · 6~7분=3R · 8~10분=4R  (라운드 길이 = 전체/라운드 수)
   · 로봇 속도: 모든 라운드 동일
   · 라운드 종료 시 로봇에게 잡힌(끝까지 못 도망친) 친구가 한 명이라도 있으면
     → 전원 같은 라운드 다시 도전 (v3.0.0: 총 2번 잡히면 즉시 게임 종료 → 시상식)
   · v3.0.0 밸런스: 처음 간격 확대(CHASE_CATCH_GAP 30 · 시작 위치 34% vs 로봇 2%) ·
     1회 이동량 축소(최대 25% → 14%) · 미니게임 보너스 축소로 순간이동 완화
   · 문제는 한 바퀴 다 풀면 다시 랜덤 셔플해서 제한시간 종료까지 무한 출제
   · 불러오는 순서 (index.html): … → race-mode → coin-runner → spike-runner → chase-v19 → student → editor → app
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

const CHASE_MIN_MINUTES = 3;
const CHASE_MAX_MINUTES = 10;
const CHASE_DEFAULT_MINUTES = 5;
const CHASE_GAME_MINUTES_KEY = 'quizkiz.gameMinutes.v1';

function clampGameMinutes(v) {
  const n = Math.round(Number(v));
  if (!isFinite(n) || n <= 0) return loadGameMinutes();
  return clamp(n, CHASE_MIN_MINUTES, CHASE_MAX_MINUTES);
}
function loadGameMinutes() {
  try {
    const v = Number(localStorage.getItem(CHASE_GAME_MINUTES_KEY));
    if (isFinite(v) && v >= CHASE_MIN_MINUTES && v <= CHASE_MAX_MINUTES) return Math.round(v);
  } catch (e) {}
  return CHASE_DEFAULT_MINUTES;
}
function saveGameMinutes(v) {
  try { localStorage.setItem(CHASE_GAME_MINUTES_KEY, String(clampGameMinutes(v))); } catch (e) {}
}
// 3분=1R · 4~5분=2R · 6~7분=3R · 8~10분=4R
function chaseRoundCountForMinutes(min) {
  const m = clampGameMinutes(min);
  if (m <= 3) return 1;
  if (m <= 5) return 2;
  if (m <= 7) return 3;
  return 4;
}
function chaseTimeSummary(min) {
  const m = clampGameMinutes(min);
  const rc = chaseRoundCountForMinutes(m);
  const per = Math.round(m * 60 / rc);
  return m + '분 · ' + rc + '라운드 (라운드마다 ' + Math.floor(per / 60) + '분 ' + (per % 60 ? (per % 60) + '초' : '') + ') · 모든 라운드 같은 속도!';
}

/* 로봇 추격 모드의 문제 찾기 — 문제 바퀴를 넘어가면 처음부터 다시 (무한 출제, quiz/questions는 바퀴마다 재셔플) */
function quizQuestionAt(room, qIndex) {
  const qs = (room && room.quiz && room.quiz.questions) || [];
  if (!qs.length) return null;
  const meta = (room && room.meta) || {};
  const i = Number(qIndex) || 0;
  if (normalizeTeacherMode(meta.mode) === 'race') return qs[((i % qs.length) + qs.length) % qs.length] || null;
  return qs[i] || null;
}

/* 문제 바퀴 경계(다음 문제 번호가 문제 수의 배수)마다 문제 순서를 다시 랜덤 셔플 */
async function chaseMaybeReshuffle(room, nextIdx) {
  const qs = (room && room.quiz && room.quiz.questions) || [];
  const len = qs.length;
  if (len < 2) return false;
  const n = Number(nextIdx) || 0;
  if (n <= 0 || n % len !== 0) return false;
  const shuffled = shuffleArray(qs.slice());
  try { await adapter.set(T.pin, 'quiz/questions', shuffled); return true; }
  catch (e) { console.warn('문제 순서 재섞기 실패', e); return false; }
}

/* ── v3.0.0: 로봇 추격 모드 밸런스 상수 ── */
const CHASE_MOVE_MIN = 4;        // 정답 1문제 최소 이동 (%)
const CHASE_MOVE_MAX = 14;       // 정답 1문제 최대 이동 (v2.x: 25 → 14 · 순간이동 완화)
const CHASE_COIN_BOOST_PER = 0.5; // 코인 1개 = +0.5% (v2.x: 1)
const CHASE_COIN_MAX_BOOST = 10;  // 미니게임 1회 코인 최대 +10% (v2.x: 20)
const CHASE_LASER_BOOST_PER = 2;  // 레이저 회피/피격 1회 ±2% (v2.x: 3)
const CHASE_CATCH_GAP = 30;      // 로봇이 학생보다 이만큼(%p) 앞서면 잡힘 (v2.x: 15)
const CHASE_MAX_CAUGHT = 2;      // v3.0.0: 총 2번 잡히면 즉시 게임 종료(시상식)
const CHASE_AWARD_MIN_ANSWERED = 5; // 정확도 왕 최소 5문제 이상 풀이 조건
/* 트랙 화면 배치 — 학생 시작 34%(pos 0) ~ 92%(pos 100) · 로봇 시작 2%(robotPos 0) ~ 52%(robotPos 100)
   (v2.x: 학생 22%~92%, 로봇 3%~73%) — 시작 간격을 넓혀 초반 실수로 바로 잡히지 않게 */
const CHASE_START_X = 34;
const CHASE_X_SCALE = 0.58;
const CHASE_ROBOT_X0 = 2;
const CHASE_ROBOT_X_SCALE = 0.58;
function chaseRunnerX(pos) { return CHASE_START_X + clamp(Number(pos) || 0, 0, RACE_FINISH) * CHASE_X_SCALE; }
function chaseRobotX(robotPos) { return CHASE_ROBOT_X0 + clamp(Number(robotPos) || 0, 0, RACE_FINISH) * CHASE_ROBOT_X_SCALE; }
// 로봇의 현재 위치가 이 학생을 잡았는지 (로봇이 학생보다 CHASE_CATCH_GAP 만큼 앞서면 잡힘)
function chaseIsCaught(pos, robotPos) { return (Number(robotPos) || 0) >= (Number(pos) || 0) + CHASE_CATCH_GAP; }
// 정답 1문제 이동량 — 비율(gained/points) × 최대 이동 (최소 이동 보장)
function chaseBaseMove(gained, points) {
  const p = Number(points) || 0;
  const g = Number(gained) || 0;
  if (p <= 0 || g <= 0) return 0;
  const ratio = clamp(g / p, 0, 1);
  return clamp(Math.round(ratio * CHASE_MOVE_MAX), CHASE_MOVE_MIN, CHASE_MOVE_MAX);
}

/* v2.5.0: 로봇 속도 — 모든 라운드·경과시간에 같은 고정 배율(CHASE_ACCEL) */
const CHASE_ACCEL = 0.86; // v2.5.0: 모든 라운드·경과시간에 같은 속도
function chaseRobotAccel() {
  return CHASE_ACCEL;
}
/* 현재 시각의 로봇 위치 (0~100%) — 라운드 시작 0% → 라운드가 끝날 때쯤 결승선을 향해 */
function chaseRobotPos(room, now) {
  const meta = (room && room.meta) || {};
  const tMs = (now == null) ? Date.now() : now;
  const startNum = Number(meta.roundStartedAt);
  const start = (meta.roundStartedAt != null && isFinite(startNum)) ? startNum : tMs;
  const endNum = Number(meta.roundEndsAt);
  const end = (meta.roundEndsAt != null && isFinite(endNum) && endNum > start) ? endNum : (start + 1);
  const dur = Math.max(1000, end - start);
  const t = clamp((tMs - start) / dur, 0, 1);
  const p = Math.min(1.15, Math.pow(t, 1.2) * chaseRobotAccel(meta, tMs));
  return clamp(Math.round(p * RACE_FINISH), 0, RACE_FINISH);
}

/* 현재 라운드(또는 all=true면 게임 전체)의 친구별 이동 거리 — 정답 기록 + 미니게임 기록으로 계산 (추가 write 없음) */
function computeChaseV19(room, opts) {
  const o = opts || {};
  const playersObj = (room && room.players) || {};
  const meta = (room && room.meta) || {};
  const baseQ = o.all ? 0 : (Number(meta.roundBaseQ) || 0);
  const mini = (room && room.mini) || {};
  const rows = Object.keys(playersObj).map(function (pid) {
    const p = playersObj[pid] || {};
    const ans = p.answers || {};
    let pos = 0, coins = 0, dodged = 0, hit = 0, correct = 0, miniBonus = 0;
    Object.keys(ans).forEach(function (k) {
      const qi = Number(k);
      if (!(qi >= baseQ)) return;
      const rec = ans[k];
      if (!rec) return;
      if (rec.correct === true) {
        const qq = quizQuestionAt(room, qi) || {};
        correct += 1;
        pos += chaseBaseMove(Number(rec.gained) || 0, qq.points); // v3.0.0: 1회 이동량 축소(최대 14%)
      }
    });
    Object.keys(mini).forEach(function (mk) {
      const m = /^([cl])(\d+)$/.exec(mk);
      if (!m) return;
      const qi = Number(m[2]);
      if (!(qi >= baseQ)) return;
      const r = parseMiniResult((mini[mk] || {})[pid]);
      if (!r) return;
      if (r.kind === 'coin') {
        coins += r.coins;
        const add = Math.min(CHASE_COIN_MAX_BOOST, r.coins * CHASE_COIN_BOOST_PER); // v3.0.0: 코인 보너스 축소
        pos += add; miniBonus += add;
      } else if (r.kind === 'laser') {
        dodged += r.dodged; hit += r.hit;
        const add = (r.dodged - r.hit) * CHASE_LASER_BOOST_PER; // v3.0.0: ±2%
        pos += add; miniBonus += add;
      }
    });
    if (!o.all && p.joinBase === baseQ) pos += Number(p.joinPos) || 0; // 중간 입장한 라운드만
    pos = clamp(Math.round(pos), 0, RACE_FINISH);
    return {
      id: pid, name: p.name || '친구', avatar: p.avatar || null, pos: pos, finished: pos >= RACE_FINISH,
      coins: coins, laserDodged: dodged, laserHit: hit, correct: correct,
      miniBonus: Math.round(miniBonus * 10) / 10,
      score: Number(p.score) || 0, correctCount: Number(p.correctCount) || 0
    };
  });
  rows.sort(function (a, b) { return (b.pos - a.pos) || (b.score - a.score) || String(a.name).localeCompare(String(b.name), 'ko'); });
  return rows;
}
function computeChaseTotals(room) { return computeChaseV19(room, { all: true }); }

/* 라운드 종료 판정 — 로봇에게 잡힌(끝까지 도망치지 못한) 친구가 한 명이라도 있으면 라운드 실패 */
function chaseRoundVerdict(room, now) {
  const robotPos = chaseRobotPos(room, now);
  const rows = computeChaseV19(room);
  const caught = rows.filter(function (r) { return !r.finished && r.pos < robotPos; });
  return { ok: caught.length === 0, robotPos: robotPos, caught: caught, rows: rows };
}
// 라운드 안에서 몇 번째 문제인지 (1부터)
function chaseQInRound(meta, qIndex) {
  const base = Number(meta && meta.roundBaseQ) || 0;
  return Math.max(1, (Number(qIndex) || 0) - base + 1);
}

/* ── v3.0.0: 🤖 로봇 추격 모드 4개 부문 시상식 (1인 1관왕 · 중복 수상 없음) ──
   실제로 저장되는 기록(players/$pid.answers · room.mini)만으로 계산해요.
   · answered = 채점된 답안 수 · maxStreak = 문제 번호 순서대로 이어서 맞힌 최장 기록
   · miniBonus = 미니게임(코인·레이저)으로 얻은 이동 보너스 합(%p) — 트랙 이동과 같은 값 */
function chasePlayerStats(room, pid) {
  const p = (room && room.players && room.players[pid]) || {};
  const ans = p.answers || {};
  const keys = Object.keys(ans).map(Number).filter(function (n) {
    const rec = ans[n];
    return isFinite(n) && rec && rec.correct !== undefined && rec.correct !== null;
  }).sort(function (a, b) { return a - b; });
  let answered = 0, correct = 0, streak = 0, maxStreak = 0;
  keys.forEach(function (n) {
    const rec = ans[n];
    answered += 1;
    if (rec.correct === true) { correct += 1; streak += 1; if (streak > maxStreak) maxStreak = streak; }
    else streak = 0;
  });
  return { answered: answered, correct: correct, maxStreak: maxStreak, rate: answered > 0 ? (correct / answered) : 0 };
}
// 부문 순서: 🏃 마라톤 왕 → 🎯 정확도 왕 → 🎮 미니게임 고수 → 🔥 끈기 왕 (앞 부문 수상자는 다음 후보에서 제외)
function computeChaseAwards(room) {
  const totals = computeChaseTotals(room);
  const stats = {};
  totals.forEach(function (r) { stats[r.id] = chasePlayerStats(room, r.id); });
  const taken = {};
  function cmpName(a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'ko'); }
  function pick(list, cmp) {
    const rem = list.filter(function (r) { return !taken[r.id]; });
    if (!rem.length) return null;
    return rem.slice().sort(cmp)[0];
  }
  const awards = [];
  function add(key, emoji, title, sub, winner, record) {
    if (winner) taken[winner.id] = true;
    awards.push({ key: key, emoji: emoji, title: title, sub: sub, winner: winner || null, record: winner ? record(winner) : '' });
  }
  // 1) 🏃 마라톤 왕 — 최종 도달 거리(pos) 1위 (동률 → 점수 → 정답 수)
  add('marathon', '🏃', '마라톤 왕', '가장 멀리 달린 사람',
    pick(totals, function (a, b) {
      return (b.pos - a.pos) || (b.score - a.score) || (b.correct - a.correct) || cmpName(a, b);
    }),
    function (w) { return w.pos + '%'; });
  // 2) 🎯 정확도 왕 — 정답률(correctCount / answeredCount) 1위 · 5문제 이상 푼 학생 우선, 없으면 남은 학생 전체
  add('accuracy', '🎯', '정확도 왕', '정답률 1위',
    (function () {
      const rem = totals.filter(function (r) { return !taken[r.id] && stats[r.id] && stats[r.id].answered > 0; });
      if (!rem.length) return null;
      const five = rem.filter(function (r) { return stats[r.id].answered >= CHASE_AWARD_MIN_ANSWERED; });
      const pool = five.length ? five : rem;
      return pool.slice().sort(function (a, b) {
        const sa = stats[a.id], sb = stats[b.id];
        return (sb.rate - sa.rate) || (sb.answered - sa.answered) || (b.correct - a.correct) || (b.score - a.score) || cmpName(a, b);
      })[0];
    })(),
    function (w) { return Math.round(stats[w.id].rate * 100) + '%'; });
  // 3) 🎮 미니게임 고수 — 미니게임 누적 보너스(miniBonus) 1위 (동률 → 코인 → 레이저 회피)
  add('minigame', '🎮', '미니게임 고수', '게임을 제일 잘한 사람',
    pick(totals.filter(function (r) {
      return (Number(r.coins) || 0) > 0 || (Number(r.laserDodged) || 0) > 0 || (Number(r.laserHit) || 0) > 0 || (Number(r.miniBonus) || 0) !== 0;
    }), function (a, b) {
      return ((Number(b.miniBonus) || 0) - (Number(a.miniBonus) || 0)) || ((Number(b.coins) || 0) - (Number(a.coins) || 0)) || ((Number(b.laserDodged) || 0) - (Number(a.laserDodged) || 0)) || (b.score - a.score) || cmpName(a, b);
    }),
    function (w) {
      const b = Math.round((Number(w.miniBonus) || 0) * 10) / 10;
      return (b >= 0 ? '+' : '') + b + '%';
    });
  // 4) 🔥 끈기 왕 — 가장 많은 문제를 푼 학생 (동률 → 최장 연속 정답 → 정답 수)
  add('persist', '🔥', '끈기 왕', '가장 많이 도전한 사람',
    pick(totals.filter(function (r) { return stats[r.id] && stats[r.id].answered > 0; }), function (a, b) {
      const sa = stats[a.id], sb = stats[b.id];
      return (sb.answered - sa.answered) || (sb.maxStreak - sa.maxStreak) || (b.correct - a.correct) || (b.score - a.score) || cmpName(a, b);
    }),
    function (w) { return stats[w.id].answered + '문제 도전'; });
  return awards;
}
