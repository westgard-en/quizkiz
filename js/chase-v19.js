/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/chase-v19.js  (v1.9) — 🤖 로봇 추격 모드(게임 모드) 규칙
   ───────────────────────────────────────────────────────────────────
   · 게임 제한시간 3~10분 (교사가 프리셋/직접 지정)
   · 라운드 수: 3분=1R · 4~5분=2R · 6~7분=3R · 8~10분=4R  (라운드 길이 = 전체/라운드 수)
   · 로봇 가속: 라운드가 올라가고 시간이 흐를수록 로봇이 더 빨리 결승을 향해 추격
   · 라운드 종료 시 로봇에게 잡힌(끝까지 못 도망친) 친구가 한 명이라도 있으면
     → 게임이 끝나는 게 아니라 전원 같은 라운드 다시 도전 (전체 제한시간이 0이 될 때까지)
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
  return m + '분 · ' + rc + '라운드 (라운드마다 ' + Math.floor(per / 60) + '분 ' + (per % 60 ? (per % 60) + '초' : '') + ') · 라운드가 올라갈수록 로봇 가속!';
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

/* 로봇 가속도 — 라운드 ↑ · 게임 경과시간 ↑ → 더 빠르게 */
function chaseRobotAccel(meta, now) {
  const round = Math.max(1, Number(meta && meta.round) || 1);
  const gs = Number(meta && meta.gameStartedAt) || 0;
  const ge = Number(meta && meta.gameEndsAt) || 0;
  const gf = (ge > gs) ? clamp((now - gs) / (ge - gs), 0, 1) : 0;
  return 0.86 + (round - 1) * 0.09 + gf * 0.10;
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
    let pos = 0, coins = 0, dodged = 0, hit = 0, correct = 0;
    Object.keys(ans).forEach(function (k) {
      const qi = Number(k);
      if (!(qi >= baseQ)) return;
      const rec = ans[k];
      if (!rec) return;
      if (rec.correct === true) {
        const qq = quizQuestionAt(room, qi) || {};
        correct += 1;
        pos += raceBaseMove(Number(rec.gained) || 0, qq.points);
      }
    });
    Object.keys(mini).forEach(function (mk) {
      const m = /^([cl])(\d+)$/.exec(mk);
      if (!m) return;
      const qi = Number(m[2]);
      if (!(qi >= baseQ)) return;
      const r = parseMiniResult((mini[mk] || {})[pid]);
      if (!r) return;
      if (r.kind === 'coin') { coins += r.coins; pos += Math.min(COIN_MAX_BOOST, r.coins * COIN_BOOST_PER); }
      else if (r.kind === 'laser') { dodged += r.dodged; hit += r.hit; pos += (r.dodged - r.hit) * LASER_BOOST_PER; }
    });
    if (!o.all && p.joinBase === baseQ) pos += Number(p.joinPos) || 0; // 중간 입장한 라운드만
    pos = clamp(Math.round(pos), 0, RACE_FINISH);
    return {
      id: pid, name: p.name || '친구', avatar: p.avatar || null, pos: pos, finished: pos >= RACE_FINISH,
      coins: coins, laserDodged: dodged, laserHit: hit, correct: correct,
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
