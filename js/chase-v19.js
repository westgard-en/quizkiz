/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/chase-v19.js  (v3.1.0) — 🏃 퀴즈런 규칙
   ───────────────────────────────────────────────────────────────────
   · 게임 제한시간 3~10분 (교사가 프리셋/직접 지정)
   · 라운드 수: 3분=1R · 4~5분=2R · 6~7분=3R · 8~10분=4R  (라운드 길이 = 전체/라운드 수)
   · v3.1.0 「퀴즈런」 — 로봇 추격·잡힘 로직을 모두 걷어 낸 **순수 달리기 경주**!
     문제를 풀고 미니게임(똥피하기·가시를 피해서)으로 앞으로 달려요.
     라운드가 끝나면(제한시간) 다음 라운드로, 게임 시간이 끝나면 시상식(podium).
   · v3.1.0 카메라 — 1등 기준 가로 스크롤(무한 트랙):
     화면 오른쪽 RUN_LEADER_X(77%) 지점에 1등이 있고, 나머지는 1등과의 거리만큼 왼쪽에 그려요.
     화면 왼쪽 경계(RUN_MIN_X)에서 멈추고, 1등과의 거리는 `m` 로 표시해요.
   · v3.1.0 밸런스 — 전체 전진 속도·격차 완화(CHASE_MOVE_MAX 14 → 8 · 미니게임 보너스 축소)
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
// v3.6.0: 퀴즈런은 라운드 없이 제한시간 동안 하나로 이어지는 단일 레이스예요 (호환용 함수는 1 유지)
function chaseRoundCountForMinutes(min) {
  return 1;
}
function chaseTimeSummary(min) {
  const m = clampGameMinutes(min);
  return m + '분 단일 레이스 (제한시간이 끝나면 시상식) · 문제 + 미니게임 달리기!';
}

/* ── v3.7.0: 학생별 결정적 문제 순서 셔플 (퀴즈런 · 도토리 대작전) ──
   · seed = hash(pin + ':' + pid) — Firebase 쓰기 0 · 규칙 변경 0.
   · 문제 바퀴(cycle)마다 다른 순열을 같은 씨앗에서 결정적으로 만들어요 → 같은 pid 로 다시 입장해도 똑같은 순서!
   · seededQuestionIndex(room, pid, step) → 이 학생이 step 번째에 볼 원래 문제 번호(0-based). */
function seededQuestionPerm(len, seed) {
  const arr = [];
  for (let i = 0; i < len; i++) arr.push(i);
  const rnd = mulberry32((Number(seed) >>> 0) || 1);
  for (let i = len - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function seededQuestionIndex(room, pid, step) {
  const qs = (room && room.quiz && room.quiz.questions) || [];
  const len = qs.length;
  const s = Math.max(0, Math.floor(Number(step) || 0));
  if (len <= 1) return len === 1 ? 0 : s;
  const meta = (room && room.meta) || {};
  const base = hashStr(String(meta.pin || '') + ':' + String(pid || ''));
  const cycle = Math.floor(s / len), k = s % len;
  const seed = (base + Math.imul(cycle + 1, 0x9E3779B1)) >>> 0;
  return seededQuestionPerm(len, seed)[k];
}

/* 퀴즈런·도토리의 문제 찾기 — 문제 바퀴를 넘어가면 처음부터 다시 (무한 출제)
   · pid 를 주면 그 학생의 셔플된 문제 번호로 찾아요(표시·채점 모두 같은 pid 로 호출 → 100% 일치)
   · pid 가 없으면 기존처럼 공용 순서(교사 타이머 기준 시간 등) */
function quizQuestionAt(room, qIndex, pid) {
  const qs = (room && room.quiz && room.quiz.questions) || [];
  if (!qs.length) return null;
  const meta = (room && room.meta) || {};
  const mode = normalizeTeacherMode(meta.mode);
  const i = Number(qIndex) || 0;
  if (mode === 'race' || mode === 'acorn') {
    if (pid) return qs[seededQuestionIndex(room, pid, i)] || null;
    return qs[((i % qs.length) + qs.length) % qs.length] || null;
  }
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

/* ── v3.1.0: 🏃 퀴즈런 밸런스 상수 — 전체 속도·격차 완화 ── */
const CHASE_MOVE_MIN = 3;         // 정답 1문제 최소 이동 (%) — v3.0: 4
const CHASE_MOVE_MAX = 8;         // 정답 1문제 최대 이동 (%) — v3.0: 14 → 8 (뒤처진 친구도 화면 안에 계속 보이게)
/* v3.2.0: 전 미니게임 3등급 거리 부스터(+0% / +3% / +6% = +0m / +30m / +60m)로 통일 —
   아래 세 상수는 옛 v3.1.x 계산식 호환용으로만 남겨요(새 계산은 minigames/registry.js 의 qkBoostPct 사용). */
const CHASE_COIN_BOOST_PER = 0.3; // (옛 계산식) 코인 1개 = +0.3%
const CHASE_COIN_MAX_BOOST = 6;   // (옛 계산식) 미니게임 1회 최대 +6%
const CHASE_LASER_BOOST_PER = 1.5; // (옛 계산식) 레이저 회피/피격 1회 ±1.5%
const CHASE_AWARD_MIN_ANSWERED = 5; // 정확도 왕 최소 5문제 이상 풀이 조건

/* ── v3.2.0: 퀴즈런 트랙 아바타 크기 1.1배(+10%) → v3.7.0: ×1.2 더(+20% · 누적 ×1.32) ── */
const RUN_AVATAR_SCALE = 1.32; // v3.7.0: +20% — 레인 간격 안에서 겹치지 않게 fitCap(이웃 레인 최소 8px 간격)이 상한을 지켜요
function runAvatarSize(laneH, avMax) {
  const lane = Math.max(1, Number(laneH) || 1);
  const cap = Number(avMax) || 120;
  const base = clamp(Math.round(Math.min(lane - 22, cap)), 30, 128); // v3.1.0 계산 그대로
  const scaled = Math.round(base * RUN_AVATAR_SCALE);
  const fitCap = Math.max(22, Math.floor(lane - 8)); // 이웃 레인과 최소 8px 간격
  return Math.min(scaled, fitCap);
}

/* ── v3.1.0: 1등 기준 카메라 스크롤(무한 트랙) ──
   · 1등은 화면 오른쪽 RUN_LEADER_X(77%) 기준선에 서 있어요.
   · 다른 친구는 (1등 pos - 내 pos) × RUN_SCROLL_SCALE 만큼 왼쪽에 그려요.
   · 화면 왼쪽 경계(RUN_MIN_X)보다 왼쪽으로는 못 나가요(클램핑) → 뒤처진 친구도 항상 화면 안에 보여요.
   · 1등과의 거리는 `m` — pos 1% = RUN_METERS_PER_POS(10m) */
const RUN_LEADER_X = 77;          // 1등 기준선 (화면 가로 %)
const RUN_SCROLL_SCALE = 3.2;     // pos 1당 화면 % 이동 (77% 기준선에서 20%p 뒤 → 약 13% 지점)
const RUN_MIN_X = 5;              // 왼쪽 경계 클램핑 (화면 가로 %)
const RUN_METERS_PER_POS = 10;    // pos 1% = 10m
const RUN_SCROLL_PX_PER_POS = 14; // 배경·트랙 줄 스크롤 px / pos 1%
function runLeaderPos(rows) {
  let m = 0;
  (rows || []).forEach(function (r) { const p = Number(r && (r.rawPos != null ? r.rawPos : r.pos)) || 0; if (p > m) m = p; });
  return m;
}
function runScreenX(pos, leaderPos) {
  const p = Number(pos) || 0;
  const l = Math.max(Number(leaderPos) || 0, p);
  return Math.max(RUN_MIN_X, RUN_LEADER_X - (l - p) * RUN_SCROLL_SCALE);
}
function runDistanceM(pos, leaderPos) {
  const p = Number(pos) || 0;
  const l = Math.max(Number(leaderPos) || 0, p);
  return Math.max(0, Math.round((l - p) * RUN_METERS_PER_POS));
}
/* 레인 분산 — 3명 같은 소수 인원도 위~아래로 골고루: (idx + 0.5) / count × 100 */
function runLaneTop(index, count) {
  const n = Math.max(1, Math.floor(Number(count) || 1));
  const i = clamp(Math.floor(Number(index) || 0), 0, n - 1);
  return ((i + 0.5) / n) * 100;
}
/* 배경·트랙 줄 스크롤 위치(px, 음수) — 1등이 달린 만큼 왼쪽으로 흘러요 */
function runScrollPx(leaderPos) {
  return -Math.round(Math.max(0, Number(leaderPos) || 0) * RUN_SCROLL_PX_PER_POS);
}
/* 결승선 깃발의 화면 가로 위치(%) — 1등이 결승선을 지나면 왼쪽으로 흘러가요 */
function runFinishX(leaderPos) {
  return RUN_LEADER_X + (RACE_FINISH - Math.max(0, Number(leaderPos) || 0)) * RUN_SCROLL_SCALE;
}
/* v3.6.0: 거리 표기 — 화면에는 100% 에서 멈추고, 100% 를 넘으면 +거리(m) 를 덧붙여요 */
function chasePosLabel(r) {
  if (!r) return '0%';
  const pos = clamp(Math.round(Number(r.pos) || 0), 0, RACE_FINISH);
  const raw = (r.rawPos != null) ? Number(r.rawPos) : pos;
  if (raw > RACE_FINISH + 0.05) return RACE_FINISH + '% (+' + Math.round((raw - RACE_FINISH) * RUN_METERS_PER_POS) + 'm)';
  return pos + '%';
}

/* 정답 1문제 이동량 — 비율(gained/points) × 최대 이동 (최소 이동 보장) */
function chaseBaseMove(gained, points) {
  const p = Number(points) || 0;
  const g = Number(gained) || 0;
  if (p <= 0 || g <= 0) return 0;
  const ratio = clamp(g / p, 0, 1);
  return clamp(Math.round(ratio * CHASE_MOVE_MAX), CHASE_MOVE_MIN, CHASE_MOVE_MAX);
}

/* v3.6.0: 퀴즈런 단일 레이스 — 라운드가 없으므로 항상 게임 시작(0번 문제)부터 누적 계산해요.
   트랙 위치(pos)와 시상식 1·2·3위(raceResultBlockHTML · 마라톤 왕)가 똑같은 이 계산 하나를 써요.
   원거리(rawPos)는 100% 에서 자르지 않은 실제 누적 거리 — 동률 정렬은 rawPos → score → name 순. */
function computeChaseV19(room) {
  const playersObj = (room && room.players) || {};
  const mini = (room && room.mini) || {};
  const rows = Object.keys(playersObj).map(function (pid) {
    const p = playersObj[pid] || {};
    const ans = p.answers || {};
    let rawPos = 0, coins = 0, dodged = 0, hit = 0, correct = 0, miniBonus = 0, miniGames = 0;
    Object.keys(ans).forEach(function (k) {
      const qi = Number(k);
      if (!(qi >= 0)) return;
      const rec = ans[k];
      if (!rec) return;
      if (rec.correct === true) {
        const qq = quizQuestionAt(room, qi, pid) || {}; // v3.7.0: 학생별 셔플 문제의 배점으로 이동량 계산
        correct += 1;
        rawPos += chaseBaseMove(Number(rec.gained) || 0, qq.points); // v3.1.0: 1회 이동량 축소(최대 8%)
      }
    });
    Object.keys(mini).forEach(function (mk) {
      // v3.6.0: 미니게임 키 = keyPrefix(1~2글자: i·j·v·x·y·z·pn·ck 포함) + 문제 번호
      const m = /^([a-z]{1,2})(\d+)$/.exec(mk);
      if (!m) return;
      const qi = Number(m[2]);
      if (!(qi >= 0)) return;
      const r = parseMiniResult((mini[mk] || {})[pid]);
      if (!r) return;
      const game = (typeof qkGameByKeyPrefix === 'function') ? qkGameByKeyPrefix(m[1]) : null;
      // 옛 기록 호환: 코인 통계는 원래 게임(사막비개구리 런=c)만 집계해요
      if (r.kind === 'coin' && (!game || game.id === 'dash')) coins += r.coins;
      miniGames += 1;
      // v3.2.0: 전 미니게임 3등급 거리 부스터 통일 — 0→+0% · 1→+3%(+30m) · 2→+6%(+60m), 한 판 최대 +6% 캡
      const tier = (typeof qkBoostTierOfKey === 'function') ? qkBoostTierOfKey(m[1], r) : 0;
      const add = (typeof qkBoostPct === 'function') ? qkBoostPct(tier) : 0;
      rawPos += add; miniBonus += add;
    });
    const raw = Math.round(rawPos * 10) / 10;
    const pos = clamp(Math.round(rawPos), 0, RACE_FINISH);
    return {
      id: pid, name: p.name || '친구', avatar: p.avatar || null,
      pos: pos, rawPos: raw, finished: rawPos >= RACE_FINISH,
      coins: coins, laserDodged: dodged, laserHit: hit, correct: correct, miniGames: miniGames,
      miniBonus: Math.round(miniBonus * 10) / 10,
      score: Number(p.score) || 0, correctCount: Number(p.correctCount) || 0
    };
  });
  rows.sort(function (a, b) {
    return (b.rawPos - a.rawPos) || (b.pos - a.pos) || (b.score - a.score) || String(a.name).localeCompare(String(b.name), 'ko');
  });
  return rows;
}
function computeChaseTotals(room) { return computeChaseV19(room, { all: true }); }

// v3.6.0: 라운드가 없으므로 게임 시작부터 몇 번째 문제인지 (1부터)
function chaseQInRound(meta, qIndex) {
  return Math.max(1, (Number(qIndex) || 0) + 1);
}

/* ── v3.0.0: 🏃 퀴즈런 4개 부문 시상식 (1인 1관왕 · 중복 수상 없음) ──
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
  // 1) 🏃 마라톤 왕 — 최종 도달 거리(rawPos) 1위 (동률 → 점수 → 정답 수) — 트랙 순위와 같은 계산
  add('marathon', '🏃', '마라톤 왕', '가장 멀리 달린 사람',
    pick(totals, function (a, b) {
      return ((b.rawPos != null ? b.rawPos : b.pos) - (a.rawPos != null ? a.rawPos : a.pos)) || (b.score - a.score) || (b.correct - a.correct) || cmpName(a, b);
    }),
    function (w) { return chasePosLabel(w); });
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
      return (Number(r.coins) || 0) > 0 || (Number(r.laserDodged) || 0) > 0 || (Number(r.laserHit) || 0) > 0 || (Number(r.miniGames) || 0) > 0 || (Number(r.miniBonus) || 0) !== 0;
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
