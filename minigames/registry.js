'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz v3.3.2 · minigames/registry.js — 미니게임 등록부 (단일 소스)
   ───────────────────────────────────────────────────────────────────
   퀴즈런 · 공유 오락실(?game=arcade) · 🎮 미니게임 테스트 창이 모두 이 목록 하나를 읽어요.
   새 미니게임은 아래 QK_GAMES 배열에 항목 하나만 추가하면:
     · 🏃 퀴즈런 ⚙️ 수업 설정의 「포함할 미니게임」 체크박스
     · 퀴즈런 개인 미니게임 랜덤 로테이션
     · 공유 오락실 선택 카드(?game=arcade)
   에 자동으로 반영돼요.

   항목 필드
     id, emoji, name, sub   — 표시 이름
     miniKind               — 방 meta.miniKind 값 (v3.3.2: 똥피하기 → 폭신곰 연어 캐치! 'bear-salmon', 옛 방의 'laser' 도 legacyMiniKinds 로 호환 · 가시를 피해서='coin' 유지)
     scoreKind              — mini/{key}/{pid} 저장 문자열의 의미
                              'laser' = l|회피|맞음|방어막|at|이름 (옛 똥피하기 기록 — 읽기 호환 전용)
                              'coin'  = c|코인|스턴|2배|at|이름 (가시를 피해서)
                              'line'  = c|줄|0|0|at|이름 (한 줄 팡! — 기존 c| 문자열 형식 재사용)
                              'stopwatch' = c|등급(0~2)|실패|0|at|이름 (스톱워치 — 기존 c| 형식 재사용)
                              'fruit' = c|등급(0~2)|0|0|at|이름 (과일가게 주문! — 기존 c| 형식 재사용)
                              'boost' = c|등급(0~2)|0|0|at|이름 (v3.3.1 신규 5종 — 기존 c| 형식 재사용)
                              ※ 저장 문자열은 모두 기존 Firebase 규칙(c|·l|)을 그대로 통과해요. 규칙 수정 불필요.
     keyPrefix              — mini/{prefix}{q}/{pid} 키 첫 글자 (l·c·p·t). 옛 기록의 l·c 도 그대로 읽어요.
     mode                   — 옛 mode 값 (똥피하기 0 · 가시 1) — 메타 호환용
     quizrunMs / soloMs     — 퀴즈런 개인 미니게임 길이 / 오락실 기본 길이(ms)
     boostTier(result) → 0|1|2 — 3등급 거리 부스터: 0=+0% · 1=+3% · 2=+6%
     boostDesc              — 사람이 읽는 등급 기준
     startRoom(room, meta, q, qIndex, key, opts) — 방(퀴즈런)에서 실행 → mini/{key}/{pid} 저장 → 완료 화면
     startSolo(container, opts)                   — 테스트 창·컨테이너형 게임 실행(한 줄 팡!·스톱워치)
   ───────────────────────────────────────────────────────────────────
   ※ v3.3.2: «똥피하기»(poop)를 오리지널 크래프트 디오라마 미니게임 «폭신곰 연어 캐치!»(bear-salmon)로
     전면 교체했어요. 옛 방 meta.miniKind 'laser' · 옛 기록 l|회피|맞음|방어막 · 옛 id 'poop' 은
     legacyMiniKinds/aliases 로 그대로 읽혀요. 새 기록은 scoreKind 'boost' 계열(c|등급0~2|0|0|at|이름)이고
     keyPrefix 'l' 은 옛 퀴즈런 키(l{q}) 호환을 위해 폭신곰 연어 캐치!가 이어서 써요.
   ═══════════════════════════════════════════════════════════════════ */

/* ── 3등급 거리 부스터 (전 미니게임 공통) ───────────────────────────── */
const QK_BOOST_PCT = [0, 3, 6];    // 0등급 +0% · 1등급 +3% · 2등급 +6%
const QK_BOOST_M = [0, 30, 60];    // 퀴즈런 거리 환산: 1% = 10m → +0m / +30m / +60m
const QK_BOOST_MAX_TIER = 2;       // 한 판 최대 +6% 캡
const QK_QUIZRUN_GAMES_KEY = 'quizkiz.quizrun.games.v1'; // 포함할 미니게임 영구 저장 (disabled 목록)

function qkClampTier(t) {
  const n = Math.round(Number(t) || 0);
  return n < 0 ? 0 : (n > QK_BOOST_MAX_TIER ? QK_BOOST_MAX_TIER : n);
}
function qkBoostPct(tier) { return QK_BOOST_PCT[qkClampTier(tier)]; }
/* v3.5.0: ID-004 ~ ID-013 신규 10종 부스터 문계 — 각 게임 내부 문계와 같은 비례 (×durationMs/10000 반올림·최소 1) */
function qkCountBoostTier(r, field, hi10, mid10) {
  if (!r) return -1;
  const v = r[field];
  if (v == null || v === '' || !isFinite(Number(v))) return -1;
  const scale = Math.max(0.1, (Number(r.durationMs) || 10000) / 10000);
  const hi = Math.max(1, Math.round(hi10 * scale));
  const mid = Math.max(1, Math.round(mid10 * scale));
  const n = Math.max(0, Math.round(Number(v) || 0));
  return n >= hi ? 2 : (n >= mid ? 1 : 0);
}
function qkBoostM(tier) { return QK_BOOST_M[qkClampTier(tier)]; }
function qkBoostLabel(tier) {
  const t = qkClampTier(tier);
  return '+' + QK_BOOST_PCT[t] + '% (+' + QK_BOOST_M[t] + 'm)';
}
function qkBoostText(tier) {
  const t = qkClampTier(tier);
  return '+' + QK_BOOST_PCT[t] + '% · +' + QK_BOOST_M[t] + 'm';
}

/* ── 퀴즈런 개인 미니게임 — 컨테이너형 게임 공통 어댑터 ── */
/* v3.3.1: 컨테이너형 게임 id → window 전역 객체 이름 (start(container,{durationMs,onFinish(score,stats)}) 계약) */
const QK_SOLO_GLOBALS = {
  'line-pang': 'LinePangGame',
  'fruit-shop': 'FruitShopGame',
  'laundry-sort': 'LaundrySortGame',
  'burger-stack': 'BurgerStackGame',
  'popcorn-pop': 'PopcornPopGame',
  'odd-sticker': 'OddStickerGame',
  'ruler-catch': 'RulerCatchGame',
  /* v3.5.0: ID-004 ~ ID-013 신규 10종 중 8종 유지 (v3.6.0: 연잎 퐁당!·딩동 순서 기억! 삭제) */
  'balloon-order': 'BalloonOrderGame',
  'marble-count': 'MarbleCountGame',
  'shadow-match': 'ShadowMatchGame',
  'paper-slice': 'PaperSliceGame',
  'mini-pair': 'MiniPairGame',
  'magnet-tilt': 'MagnetTiltGame',
  'shell-shuffle': 'ShellShuffleGame',
  'rps-flash': 'RpsFlashGame',
  /* v3.6.0: ID-014 ~ ID-021 신규 8종 (호닝님·피클 니니 제출 · 2글자 keyPrefix pn·ck 포함) */
  'pipe-turn': 'PipeTurnGame',
  'wood-chop': 'WoodChopGame',
  'mole-bonk': 'MoleBonkGame',
  'color-mix': 'ColorMixGame',
  'cake-pin': 'CakePinGame',
  /* v3.8.0: ID-022 ~ ID-029 중 4종 유지 (v3.10.0: 면발 쭉!·계란 후라이·버블랩·얼음 썰매 삭제) */
  'croc-tooth': 'CrocToothGame',
  'fly-swat': 'FlySwatGame',
  'soap-bubble': 'SoapBubbleGame',
  'paper-toss': 'PaperTossGame',
  /* v3.10.0: ID-031 ~ ID-035 신규 5종 (호닝님·피클 니니 제출) */
  'tissue-wipe': 'TissueWipeGame',
  'sneaky-bone': 'SneakyBoneGame',
  'frame-level': 'FrameLevelGame',
  'fuse-blow': 'FuseBlowGame',
  'cat-umbrella': 'CatUmbrellaGame',
};
function qkRoomTiming(meta, fallbackMs) {
  const startAt = Number(meta && meta.miniStartedAt) || Date.now();
  const endAt = Number(meta && meta.miniEndsAt) || 0;
  const dur = Math.max(3000, endAt > startAt ? endAt - startAt : (Number(fallbackMs) || 8000));
  return { startAt: startAt, durMs: dur };
}
function qkDeltaText(deltaMs) {
  const d = Number(deltaMs) || 0, a = Math.abs(d) / 1000;
  return a < 0.005 ? '±0.00초' : (d > 0 ? '+' : '-') + a.toFixed(2) + '초';
}
function qkPayloadOfResult(gameId, result, key, at) {
  const r = result || {};
  const g = qkGameExact(gameId);
  if (!g) return null;
  const tierIndex = qkBoostTierOfResult(gameId, r);
  const base = { key: key, gameId: gameId, tierIndex: tierIndex, tierPct: qkBoostPct(tierIndex), tierM: qkBoostM(tierIndex), at: Math.round(Number(at) || Date.now()), name: (typeof S !== 'undefined' && S.name) || '' };
  if (gameId === 'line-pang') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), lines: Math.max(0, Math.round(Number(r.lines) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), hits: Math.max(0, Math.round(Number(r.hits) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)) });
  }
  if (gameId === 'retro-stopwatch') {
    return Object.assign(base, { tier: r.tier || 'fail', tierLabel: r.tierLabel || '', score: Math.round(Number(r.score) || 0), deltaMs: Number(r.deltaMs) || 0, absDeltaMs: Number(r.absDeltaMs) || 0, elapsedMs: Math.max(0, Math.round(Number(r.elapsedMs) || 0)), targetMs: Math.max(0, Math.round(Number(r.targetMs) || 0)) });
  }
  if (gameId === 'fruit-shop') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), orders: Math.max(0, Math.round(Number(r.orders) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), hits: Math.max(0, Math.round(Number(r.hits) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  /* v3.3.1: 신규 5종 (호닝님 피클 니니 제출) — stats 필드명은 각 게임 onFinish(score, stats) 실측값과 동일 */
  if (gameId === 'laundry-sort') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), sorted: Math.max(0, Math.round(Number(r.sorted) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), hits: Math.max(0, Math.round(Number(r.hits) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'burger-stack') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), layers: Math.max(0, Math.round(Number(r.layers) || 0)), perfects: Math.max(0, Math.round(Number(r.perfects) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'popcorn-pop') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), popped: Math.max(0, Math.round(Number(r.popped) || 0)), golden: Math.max(0, Math.round(Number(r.golden) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), hits: Math.max(0, Math.round(Number(r.hits) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'odd-sticker') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), cleared: Math.max(0, Math.round(Number(r.cleared) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), hits: Math.max(0, Math.round(Number(r.hits) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'ruler-catch') {
    const bestCm = (r.bestCm != null && isFinite(Number(r.bestCm))) ? Math.round(Number(r.bestCm) * 10) / 10 : null;
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), bestCm: bestCm, catches: Math.max(0, Math.round(Number(r.catches) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), falseStarts: Math.max(0, Math.round(Number(r.falseStarts) || 0)), rounds: Math.max(0, Math.round(Number(r.rounds) || 0)), roundsDone: Math.max(0, Math.round(Number(r.roundsDone) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  /* v3.5.0: ID-004 ~ ID-013 신규 10종 중 8종 유지 — 각 게임 onFinish(score, stats) 실측 필드 그대로 */
  if (gameId === 'balloon-order') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), popped: Math.max(0, Math.round(Number(r.popped) || 0)), errors: Math.max(0, Math.round(Number(r.errors) || 0)), boardsCleared: Math.max(0, Math.round(Number(r.boardsCleared) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'marble-count') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), problems: Math.max(0, Math.round(Number(r.problems) || 0)), correct: Math.max(0, Math.round(Number(r.correct) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), variantCount: Math.max(0, Math.round(Number(r.variantCount) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'shadow-match') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), questions: Math.max(0, Math.round(Number(r.questions) || 0)), correct: Math.max(0, Math.round(Number(r.correct) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), flippedTraps: Math.max(0, Math.round(Number(r.flippedTraps) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'paper-slice') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), cuts: Math.max(0, Math.round(Number(r.cuts) || 0)), perfect: Math.max(0, Math.round(Number(r.perfect) || 0)), good: Math.max(0, Math.round(Number(r.good) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'mini-pair') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), pairsFound: Math.max(0, Math.round(Number(r.pairsFound) || 0)), boardsCleared: Math.max(0, Math.round(Number(r.boardsCleared) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'magnet-tilt') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), marbles: Math.max(0, Math.round(Number(r.marbles) || 0)), received: Math.max(0, Math.round(Number(r.received) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'shell-shuffle') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), rounds: Math.max(0, Math.round(Number(r.rounds) || 0)), correct: Math.max(0, Math.round(Number(r.correct) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'rps-flash') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), questions: Math.max(0, Math.round(Number(r.questions) || 0)), correct: Math.max(0, Math.round(Number(r.correct) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  /* v3.6.0: ID-014 ~ ID-021 신규 8종 — 각 게임 onFinish(score, stats) 실측 필드 그대로 */
  if (gameId === 'pipe-turn') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), puzzles: Math.max(0, Math.round(Number(r.puzzles) || 0)), solved: Math.max(0, Math.round(Number(r.solved) || 0)), rotations: Math.max(0, Math.round(Number(r.rotations) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'wood-chop') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), logs: Math.max(0, Math.round(Number(r.logs) || 0)), chopped: Math.max(0, Math.round(Number(r.chopped) || 0)), errors: Math.max(0, Math.round(Number(r.errors) || 0)), stacksCleared: Math.max(0, Math.round(Number(r.stacksCleared) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'mole-bonk') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), spawned: Math.max(0, Math.round(Number(r.spawned) || 0)), bonks: Math.max(0, Math.round(Number(r.bonks) || 0)), flowerTaps: Math.max(0, Math.round(Number(r.flowerTaps) || 0)), missedLeaves: Math.max(0, Math.round(Number(r.missedLeaves) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'color-mix') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), problems: Math.max(0, Math.round(Number(r.problems) || 0)), correct: Math.max(0, Math.round(Number(r.correct) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'cake-pin') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), placements: Math.max(0, Math.round(Number(r.placements) || 0)), collisions: Math.max(0, Math.round(Number(r.collisions) || 0)), cakesCleared: Math.max(0, Math.round(Number(r.cakesCleared) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  /* v3.8.0: ID-022 ~ ID-029 신규 8종 — 각 게임 onFinish(score, stats) 실측 필드 그대로 */
  if (gameId === 'croc-tooth') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), pulled: Math.max(0, Math.round(Number(r.pulled) || 0)), clearedRounds: Math.max(0, Math.round(Number(r.clearedRounds) || 0)), mistakes: Math.max(0, Math.round(Number(r.mistakes) || 0)), rounds: Math.max(0, Math.round(Number(r.rounds) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'fly-swat') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), hits: Math.max(0, Math.round(Number(r.hits) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'soap-bubble') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), stars: Math.max(0, Math.round(Number(r.stars) || 0)), starsMissed: Math.max(0, Math.round(Number(r.starsMissed) || 0)), pops: Math.max(0, Math.round(Number(r.pops) || 0)), maxStreakMs: Math.max(0, Math.round(Number(r.maxStreakMs) || 0)), streakMs: Math.max(0, Math.round(Number(r.streakMs) || 0)), survivalMs: Math.max(0, Math.round(Number(r.survivalMs) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  if (gameId === 'paper-toss') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), clean: Math.max(0, Math.round(Number(r.clean) || 0)), bank: Math.max(0, Math.round(Number(r.bank) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), shots: Math.max(0, Math.round(Number(r.shots) || 0)), goals: Math.max(0, Math.round(Number(r.goals) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 10000)) });
  }
  /* v3.10.0: ID-031 ~ ID-035 신규 5종 — 각 게임 onFinish(score, stats) 실측 필드 그대로 */
  if (gameId === 'tissue-wipe') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), timeBonus: Math.max(0, Math.round(Number(r.timeBonus) || 0)), wipes: Math.max(0, Math.round(Number(r.wipes) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), combo: Math.max(0, Math.round(Number(r.combo) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), dangerWipes: Math.max(0, Math.round(Number(r.dangerWipes) || 0)), boostPct: Math.max(0, Math.round(Number(r.boostPct) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'sneaky-bone') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), bones: Math.max(0, Math.round(Number(r.bones) || 0)), misses: Math.max(0, Math.round(Number(r.misses) || 0)), rounds: Math.max(0, Math.round(Number(r.rounds) || 0)), combo: Math.max(0, Math.round(Number(r.combo) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'frame-level') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), rounds: Math.max(0, Math.round(Number(r.rounds) || 0)), perfect: Math.max(0, Math.round(Number(r.perfect) || 0)), good: Math.max(0, Math.round(Number(r.good) || 0)), crash: Math.max(0, Math.round(Number(r.crash) || 0)), combo: Math.max(0, Math.round(Number(r.combo) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'fuse-blow') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), clears: Math.max(0, Math.round(Number(r.clears) || 0)), booms: Math.max(0, Math.round(Number(r.booms) || 0)), blows: Math.max(0, Math.round(Number(r.blows) || 0)), rounds: Math.max(0, Math.round(Number(r.rounds) || 0)), combo: Math.max(0, Math.round(Number(r.combo) || 0)), maxCombo: Math.max(0, Math.round(Number(r.maxCombo) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  if (gameId === 'cat-umbrella') {
    return Object.assign(base, { score: Math.round(Number(r.score) || 0), baseScore: Math.round(Number(r.baseScore) || 0), dryBonus: Math.max(0, Math.round(Number(r.dryBonus) || 0)), coveredMs: Math.max(0, Math.round(Number(r.coveredMs) || 0)), wetMs: Math.max(0, Math.round(Number(r.wetMs) || 0)), coverRatio: Number(r.coverRatio) || 0, dryness: Number(r.dryness) || 0, showers: Math.max(0, Math.round(Number(r.showers) || 0)), durationMs: Math.max(0, Math.round(Number(r.durationMs) || 0)) });
  }
  return Object.assign(base, r);
}
/* 결과 → 기존 Firebase 규칙(c| · l|)을 그대로 통과하는 저장 문자열 */
function qkRecordStringOf(gameId, result) {
  const g = qkGameExact(gameId);
  const r = result || {};
  if (!g) return null;
  const at = Math.round(Number(r.at) || Date.now());
  const name = (r.name != null) ? r.name : ((typeof S !== 'undefined') ? S.name : '');
  if (g.scoreKind === 'laser') {
    return laserResultString({ dodged: clamp(Math.round(Number(r.dodged) || 0), 0, 3), hit: clamp(Math.round(Number(r.hit) || 0), 0, 3), shield: !!r.shield, at: at, name: name });
  }
  if (g.scoreKind === 'line') {
    return coinResultString({ coins: clamp(Math.round(Number(r.lines) || 0), 0, 60), stunned: false, doubled: false, at: at, name: name });
  }
  if (g.scoreKind === 'stopwatch') {
    const ti = qkBoostTierOfResult(gameId, r);
    return coinResultString({ coins: ti, stunned: r.tier === 'fail', doubled: false, at: at, name: name });
  }
  if (g.scoreKind === 'fruit' || g.scoreKind === 'boost') {
    const ti = qkBoostTierOfResult(gameId, r);
    return coinResultString({ coins: ti, stunned: false, doubled: false, at: at, name: name });
  }
  return coinResultString({ coins: clamp(Math.round(Number(r.coins) || 0), 0, 60), stunned: !!r.stunned, doubled: !!r.doubled, at: at, name: name });
}
function qkFinishContainerRoomGame(gameId, room, meta, key, result) {
  const g = qkGameExact(gameId);
  if (!g) return;
  const at = Date.now();
  const payload = qkPayloadOfResult(gameId, result, key, at);
  const cur = (typeof S !== 'undefined') ? S.miniCtl : null;
  if (typeof S !== 'undefined') {
    S.miniCtl = null;
    S.miniDoneKey = key;
    S.miniLocal = payload;
    if (S.pin && S.playerId) {
      try {
        const rec = qkRecordStringOf(gameId, Object.assign({}, result, { at: at, name: S.name }));
        if (rec && typeof adapter !== 'undefined' && adapter && adapter.set) {
          const pr = adapter.set(S.pin, 'mini/' + key + '/' + S.playerId, rec);
          if (pr && pr.catch) pr.catch(function (e) { console.warn(g.name + ' 결과 저장 실패', e); });
        }
      } catch (e) { console.warn(g.name + ' 결과 저장 실패', e); }
    }
  }
  if (cur && cur.ctl) { try { if (typeof cur.ctl.destroy === 'function') cur.ctl.destroy(); } catch (e) {} }
  qkRenderRoomDone(gameId, room, key, payload);
}
function qkStartContainerRoomGame(gameId, room, meta, q, qIndex, key, opts) {
  const g = qkGameExact(gameId);
  const root = document.getElementById('student-root');
  if (!g || !root) return null;
  meta = meta || {};
  key = key || (g.keyPrefix + (Number(qIndex) || 0));
  if (typeof miniBanner === 'function' && !window.__qkNoMiniBanner) miniBanner('다음 게임: ' + g.name + (/!$/.test(g.name) ? '' : '!') + ' ' + g.sub);
  root.innerHTML = miniShellHTML(room, g.miniKind, '<div class="qk-room-host" id="qk-room-host"></div>');
  const host = document.getElementById('qk-room-host');
  if (!host) return null;
  const timing = qkRoomTiming(meta, g.quizrunMs);
  const o = opts || {};
  let ctl = null;
  if (gameId === 'retro-stopwatch') {
    if (typeof window === 'undefined' || !window.RetroStopwatchGame || typeof window.RetroStopwatchGame.start !== 'function') {
      if (typeof console !== 'undefined') console.warn('[registry] window.RetroStopwatchGame 이 없어요 — minigames/retro-stopwatch.js 로드 확인');
      return null;
    }
    ctl = window.RetroStopwatchGame.start(host, { targetMs: (o.targetMs != null ? o.targetMs : undefined), onFinish: function (result) {
      qkFinishContainerRoomGame(gameId, room, meta, key, result);
    } });
  } else if (QK_SOLO_GLOBALS[gameId]) { // v3.3.1: line-pang · fruit-shop · 신규 5종 공통 (durationMs · onFinish(score, stats))
    const gName = QK_SOLO_GLOBALS[gameId];
    const GG = (typeof window !== 'undefined') ? window[gName] : null;
    if (!GG || typeof GG.start !== 'function') {
      if (typeof console !== 'undefined') console.warn('[registry] window.' + gName + ' 이 없어요 — minigames/' + g.id + '.js 로드 확인');
      return null;
    }
    ctl = GG.start(host, { durationMs: timing.durMs, onFinish: function (score, stats) {
      qkFinishContainerRoomGame(gameId, room, meta, key, Object.assign({}, stats || {}, { score: (score != null ? score : (stats && stats.score) || 0) }));
    } });
  } else return null;
  if (typeof S !== 'undefined') S.miniCtl = { gameId: gameId, key: key, ctl: ctl, host: host };
  if (typeof startMiniCountdown === 'function') startMiniCountdown(room, key);
  return ctl;
}
function qkRenderRoomDone(gameId, room, key, payload) {
  const root = document.getElementById('student-root');
  const g = qkGameExact(gameId);
  if (!root || !g) return;
  const p = payload || {};
  // v3.3.2: payload 에 tierIndex 가 없으면(옛 저장 방 · 옛 기록 등) 게임 규칙으로 다시 계산
  const tierIdx = qkClampTier(p.tierIndex != null ? p.tierIndex : qkBoostTierOfResult(gameId, p));
  const pct = qkBoostPct(tierIdx);
  const bm = qkBoostM(tierIdx);
  let emoji = g.emoji, title = g.name, detail = '';
  if (gameId === 'line-pang') {
    const lines = Math.max(0, Math.round(Number(p.lines) || 0));
    emoji = lines >= 5 ? '🌟' : (lines >= 2 ? '🍪' : '🥺');
    title = lines + '줄! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'retro-stopwatch') {
    emoji = p.tier === 'perfect' ? '🏆' : (p.tier === 'success' ? '👍' : '🥺');
    title = (p.tierLabel || '실패') + ' · 오차 ' + qkDeltaText(p.deltaMs);
    detail = '실제 ' + ((Number(p.elapsedMs) || 0) / 1000).toFixed(2) + '초 (목표 ' + ((Number(p.targetMs) || 0) / 1000).toFixed(2) + '초) · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'fruit-shop') {
    const orders = Math.max(0, Math.round(Number(p.orders) || 0));
    emoji = orders >= 4 ? '🌟' : (orders >= 2 ? '🧺' : '🥺');
    title = orders + '주문! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'laundry-sort') {
    const sorted = Math.max(0, Math.round(Number(p.sorted) || 0));
    emoji = sorted >= 12 ? '🌟' : (sorted >= 7 ? '🧺' : '🥺');
    title = sorted + '벌! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'burger-stack') {
    const layers = Math.max(0, Math.round(Number(p.layers) || 0));
    emoji = layers >= 8 ? '🌟' : (layers >= 5 ? '🍔' : '🥺');
    title = layers + '층! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.perfects ? ('퍼펙트 ' + p.perfects + '번 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'popcorn-pop') {
    const popped = Math.max(0, Math.round(Number(p.popped) || 0));
    emoji = popped >= 10 ? '🌟' : (popped >= 5 ? '🍿' : '🥺');
    title = popped + '개! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'odd-sticker') {
    const cleared = Math.max(0, Math.round(Number(p.cleared) || 0));
    emoji = cleared >= 6 ? '🌟' : (cleared >= 3 ? '🐾' : '🥺');
    title = cleared + '판! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'ruler-catch') {
    const cm = (p.bestCm != null && isFinite(Number(p.bestCm))) ? Number(p.bestCm) : null;
    emoji = (cm != null && cm <= 5) ? '🌟' : ((cm != null && cm <= 12) ? '📏' : '🥺');
    title = (cm != null ? ('최고 ' + cm.toFixed(1) + 'cm! · ') : '아쉬워요! · ') + Math.round(Number(p.score) || 0) + '점';
    detail = '잡은 횟수 ' + Math.max(0, Math.round(Number(p.catches) || 0)) + '번 · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'balloon-order') {
    const popped = Math.max(0, Math.round(Number(p.popped) || 0));
    emoji = popped >= 12 ? '🌟' : (popped >= 7 ? '🎈' : '🥺');
    title = popped + '개! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.boardsCleared ? ('판 클리어 ' + p.boardsCleared + '번 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'marble-count') {
    const correct = Math.max(0, Math.round(Number(p.correct) || 0));
    emoji = correct >= 4 ? '🌟' : (correct >= 2 ? '🫙' : '🥺');
    title = correct + '문제! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'shadow-match') {
    const correct = Math.max(0, Math.round(Number(p.correct) || 0));
    emoji = correct >= 7 ? '🌟' : (correct >= 4 ? '🧩' : '🥺');
    title = correct + '문제! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'paper-slice') {
    const baseScore = Math.max(0, Math.round(Number(p.baseScore) || 0));
    const perfect = Math.max(0, Math.round(Number(p.perfect) || 0));
    const good = Math.max(0, Math.round(Number(p.good) || 0));
    emoji = baseScore >= 10 ? '🌟' : (baseScore >= 5 ? '✂️' : '🥺');
    title = '성공 ' + (perfect + good) + '번! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = 'PERFECT ' + perfect + ' · GOOD ' + good + ' · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'mini-pair') {
    const pairsFound = Math.max(0, Math.round(Number(p.pairsFound) || 0));
    emoji = pairsFound >= 6 ? '🌟' : (pairsFound >= 3 ? '🔍' : '🥺');
    title = pairsFound + '쌍! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'magnet-tilt') {
    const received = Math.max(0, Math.round(Number(p.received) || 0));
    emoji = received >= 9 ? '🌟' : (received >= 5 ? '🧲' : '🥺');
    title = received + '개! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'shell-shuffle') {
    const rounds = Math.max(0, Math.round(Number(p.rounds) || 0));
    emoji = rounds >= 3 ? '🌟' : (rounds >= 2 ? '🐢' : '🥺');
    title = rounds + '판! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'rps-flash') {
    const correct = Math.max(0, Math.round(Number(p.correct) || 0));
    emoji = correct >= 8 ? '🌟' : (correct >= 5 ? '⚡' : '🥺');
    title = correct + '문제! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'pipe-turn') {
    const solved = Math.max(0, Math.round(Number(p.solved) || 0));
    emoji = solved >= 4 ? '🌟' : (solved >= 2 ? '🔄' : '🥺');
    title = solved + '개 연결! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'wood-chop') {
    const chopped = Math.max(0, Math.round(Number(p.chopped) || 0));
    emoji = chopped >= 11 ? '🌟' : (chopped >= 6 ? '🪵' : '🥺');
    title = chopped + '개 자름! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.errors ? ('오답 ' + p.errors + '번 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'mole-bonk') {
    const bonks = Math.max(0, Math.round(Number(p.bonks) || 0));
    emoji = bonks >= 8 ? '🌟' : (bonks >= 5 ? '🐹' : '🥺');
    title = bonks + '번 콕! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'color-mix') {
    const correct = Math.max(0, Math.round(Number(p.correct) || 0));
    emoji = correct >= 5 ? '🌟' : (correct >= 3 ? '🎨' : '🥺');
    title = correct + '문제! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.maxCombo ? ('최고 ' + p.maxCombo + '콤보 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'cake-pin') {
    const placements = Math.max(0, Math.round(Number(p.placements) || 0));
    emoji = placements >= 6 ? '🌟' : (placements >= 3 ? '🎂' : '🥺');
    title = placements + '번 꽂기! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.cakesCleared ? ('케이크 ' + p.cakesCleared + '개 완성 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'croc-tooth') {
    const baseScore = Math.max(0, Math.round(Number(p.baseScore) || 0));
    emoji = baseScore >= 24 ? '🌟' : (baseScore >= 12 ? '🦷' : '🥺');
    title = Math.max(0, Math.round(Number(p.pulled) || 0)) + '개 뽑기! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '판 클리어 ' + Math.max(0, Math.round(Number(p.clearedRounds) || 0)) + ' · 실수 ' + Math.max(0, Math.round(Number(p.mistakes) || 0)) + ' · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'fly-swat') {
    const hits = Math.max(0, Math.round(Number(p.hits) || 0));
    emoji = hits >= 12 ? '🌟' : (hits >= 7 ? '🐝' : '🥺');
    title = hits + '마리! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = (p.misses ? ('헛방 ' + p.misses + '번 · ') : '') + '부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'soap-bubble') {
    const baseScore = Math.max(0, Math.round(Number(p.baseScore) || 0));
    emoji = baseScore >= 55 ? '🌟' : (baseScore >= 40 ? '🌬️' : '🥺');
    title = baseScore + '점! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '별 ' + Math.max(0, Math.round(Number(p.stars) || 0)) + '개 · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'paper-toss') {
    const baseScore = Math.max(0, Math.round(Number(p.baseScore) || 0));
    emoji = baseScore >= 15 ? '🌟' : (baseScore >= 9 ? '🗑️' : '🥺');
    title = baseScore + '점! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '클린 ' + Math.max(0, Math.round(Number(p.clean) || 0)) + ' · 골인 ' + Math.max(0, Math.round(Number(p.goals) || 0)) + ' · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  /* v3.10.0: ID-031 ~ ID-035 신규 5종 완료 화면 */
  } else if (gameId === 'tissue-wipe') {
    const wipes = Math.max(0, Math.round(Number(p.wipes) || 0));
    emoji = wipes >= 2 ? '🌟' : (wipes >= 1 ? '🤧' : '🥺');
    title = wipes + '번 닦기! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '기본 ' + Math.max(0, Math.round(Number(p.baseScore) || 0)) + '점 · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'sneaky-bone') {
    const bones = Math.max(0, Math.round(Number(p.bones) || 0));
    emoji = bones >= 2 ? '🌟' : (bones >= 1 ? '🦴' : '🥺');
    title = bones + '개 뼈다귀! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '기본 ' + Math.max(0, Math.round(Number(p.baseScore) || 0)) + '점 · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'frame-level') {
    const perfect = Math.max(0, Math.round(Number(p.perfect) || 0));
    const good = Math.max(0, Math.round(Number(p.good) || 0));
    emoji = perfect >= 2 ? '🌟' : ((perfect + good) >= 1 ? '🖼️' : '🥺');
    title = '성공 ' + (perfect + good) + '번! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = 'PERFECT ' + perfect + ' · GOOD ' + good + ' · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'fuse-blow') {
    const clears = Math.max(0, Math.round(Number(p.clears) || 0));
    emoji = clears >= 2 ? '🌟' : (clears >= 1 ? '💣' : '🥺');
    title = clears + '번 불기! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '기본 ' + Math.max(0, Math.round(Number(p.baseScore) || 0)) + '점 · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  } else if (gameId === 'cat-umbrella') {
    const dryness = Math.max(0, Math.round(Number(p.dryness) || 0));
    emoji = dryness >= 80 ? '🌟' : (dryness >= 40 ? '🐱' : '🥺');
    title = '뽀송 ' + dryness + '%! · ' + Math.round(Number(p.score) || 0) + '점';
    detail = '가린 시간 ' + ((Math.max(0, Number(p.coveredMs) || 0)) / 1000).toFixed(1) + '초 · 부스터 <b>+' + pct + '% (+' + bm + 'm)</b> ' + (pct > 0 ? '적립!' : '— 다음엔 더 잘할 수 있어요!');
  }
  root.innerHTML = miniShellHTML(room || S.room || {}, g.miniKind,
    '<div class="mini-done qk-room-done" id="qk-room-done" data-mini-game="' + esc(gameId) + '" data-tier="' + tierIdx + '" data-boost="' + pct + '" data-lines="' + (p.lines != null ? p.lines : '') + '" data-score="' + (p.score != null ? p.score : '') + '">' +
    '<div class="mini-done-emoji" aria-hidden="true">' + emoji + '</div>' +
    '<h2>' + esc(title) + '</h2>' +
    '<p>' + detail + '</p>' +
    '<p class="mini-wait-note" id="mini-wait-note">다음 문제 준비 중… 곧 이어져요!</p>' +
    '</div>');
  if (typeof startMiniCountdown === 'function') startMiniCountdown(room || S.room || {}, key);
}

/* ── 미니게임 목록 (단일 소스) ──────────────────────────────────────── */
const QK_GAMES = [
  /* ── v3.3.2: 똥피하기를 전면 교체한 오리지널 크래프트 디오라마 미니게임 ── */
  {
    id: 'dash', emoji: '🐸', name: '사막비개구리 런', sub: '선인장을 점프로 넘어요! (사막 네온 벡터)',
    miniKind: 'coin', scoreKind: 'coin', keyPrefix: 'c', mode: 1,
    quizrunMs: 8000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '코인 20개 이상 +6% · 10개 이상 +3% · 그 외 +0%',
    boostTier: function (r) {
      let c = clamp(Math.round(Number(r && r.coins) || 0), 0, 60);
      if (r && r.doubled) c = Math.min(60, c * 2);
      return c >= 20 ? 2 : (c >= 10 ? 1 : 0);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { startSpikeGame(room, meta, q, qIndex, key, opts); },
    startSolo: null,
  },
  {
    id: 'line-pang', emoji: '🍪', name: '한 줄 팡!', sub: '빈칸에 딱 맞는 조각을 1탭으로!',
    miniKind: 'line-pang', scoreKind: 'line', keyPrefix: 'p', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '5줄 이상 +6% · 2~4줄 +3% · 0~1줄 +0%',
    boostTier: function (r) {
      const lines = Math.max(0, Math.round(Number(r && (r.lines != null ? r.lines : r.coins)) || 0));
      return lines >= 5 ? 2 : (lines >= 2 ? 1 : 0);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('line-pang', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.LinePangGame || typeof window.LinePangGame.start !== 'function') return null;
      return window.LinePangGame.start(container, opts);
    },
  },
  {
    id: 'retro-stopwatch', emoji: '⏱️', name: '스톱워치 타이밍!', sub: '숫자가 사라진 뒤 감으로 목표 시간을 맞춰요!',
    miniKind: 'retro-stopwatch', scoreKind: 'stopwatch', keyPrefix: 't', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: null, soloRounds: [1, 3],
    boostDesc: '퍼펙트(±0.20초) +6% · 성공(±0.50초) +3% · 실패 +0%',
    boostTier: function (r) {
      if (r && typeof r.tier === 'string') return r.tier === 'perfect' ? 2 : (r.tier === 'success' ? 1 : 0);
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('retro-stopwatch', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.RetroStopwatchGame || typeof window.RetroStopwatchGame.start !== 'function') return null;
      return window.RetroStopwatchGame.start(container, opts);
    },
  },
  {
    id: 'fruit-shop', emoji: '🍓', name: '과일가게 주문!', sub: '상하좌우로 붙은 묶음을 주문 수만큼 통째로 탭!',
    miniKind: 'fruit-shop', scoreKind: 'fruit', keyPrefix: 'f', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '주문 4개 이상 +6% · 2개 이상 +3% · 그 외 +0%',
    boostTier: function (r) {
      if (r && r.orders != null) {
        const orders = Math.max(0, Math.round(Number(r.orders) || 0));
        return orders >= 4 ? 2 : (orders >= 2 ? 1 : 0);
      }
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('fruit-shop', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.FruitShopGame || typeof window.FruitShopGame.start !== 'function') return null;
      return window.FruitShopGame.start(container, opts);
    },
  },
  /* ── v3.3.1: 신규 10초 보너스 미니게임 5종 (호닝님·피클 니니 제출 원문 · minigames/*.js) ── */
  {
    id: 'laundry-sort', emoji: '🧺', name: '쓱싹 빨래 분류!', sub: '상의는 왼쪽, 하의는 오른쪽 바구니로!',
    miniKind: 'laundry-sort', scoreKind: 'boost', keyPrefix: 's', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '12벌 이상 +6% · 7~11벌 +3% · 6벌 이하 +0%',
    boostTier: function (r) {
      if (r && r.sorted != null) {
        const sorted = Math.max(0, Math.round(Number(r.sorted) || 0));
        return sorted >= 12 ? 2 : (sorted >= 7 ? 1 : 0);
      }
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('laundry-sort', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.LaundrySortGame || typeof window.LaundrySortGame.start !== 'function') return null;
      return window.LaundrySortGame.start(container, opts);
    },
  },
  {
    id: 'burger-stack', emoji: '🍔', name: '아슬아슬 버거 쌓기!', sub: '겹쳐서 높이 높이 쌓아요!',
    miniKind: 'burger-stack', scoreKind: 'boost', keyPrefix: 'b', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '8층 이상 +6% · 5~7층 +3% · 4층 이하 +0%',
    boostTier: function (r) {
      if (r && r.layers != null) {
        const layers = Math.max(0, Math.round(Number(r.layers) || 0));
        return layers >= 8 ? 2 : (layers >= 5 ? 1 : 0);
      }
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('burger-stack', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.BurgerStackGame || typeof window.BurgerStackGame.start !== 'function') return null;
      return window.BurgerStackGame.start(container, opts);
    },
  },
  {
    id: 'popcorn-pop', emoji: '🍿', name: '팝콘 팡팡!', sub: '터지는 순간 팬을 탭해서 받아요!',
    miniKind: 'popcorn-pop', scoreKind: 'boost', keyPrefix: 'o', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '10개 이상 +6% · 5~9개 +3% · 4개 이하 +0%',
    boostTier: function (r) {
      if (r && r.popped != null) {
        const popped = Math.max(0, Math.round(Number(r.popped) || 0));
        return popped >= 10 ? 2 : (popped >= 5 ? 1 : 0);
      }
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('popcorn-pop', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.PopcornPopGame || typeof window.PopcornPopGame.start !== 'function') return null;
      return window.PopcornPopGame.start(container, opts);
    },
  },
  {
    id: 'odd-sticker', emoji: '🐾', name: '하나만 다른 그림!', sub: '여럿 중 하나만 다른 그림을 찾아요!',
    miniKind: 'odd-sticker', scoreKind: 'boost', keyPrefix: 'd', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '6판 이상 +6% · 3~5판 +3% · 2판 이하 +0%',
    boostTier: function (r) {
      if (r && r.cleared != null) {
        const cleared = Math.max(0, Math.round(Number(r.cleared) || 0));
        return cleared >= 6 ? 2 : (cleared >= 3 ? 1 : 0);
      }
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('odd-sticker', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.OddStickerGame || typeof window.OddStickerGame.start !== 'function') return null;
      return window.OddStickerGame.start(container, opts);
    },
  },
  {
    id: 'ruler-catch', emoji: '📏', name: '떨어지는 자 잡기!', sub: '떨어지는 자를 최대한 빨리 잡아요!',
    miniKind: 'ruler-catch', scoreKind: 'boost', keyPrefix: 'r', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '최고 5cm 이내 +6% · 12cm 이내 +3% · 그 외·놓침 +0%',
    boostTier: function (r) {
      if (r && r.bestCm !== undefined) {
        if (r.bestCm == null || !isFinite(Number(r.bestCm))) return 0;
        const cm = Number(r.bestCm);
        return cm <= 5 ? 2 : (cm <= 12 ? 1 : 0);
      }
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('ruler-catch', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.RulerCatchGame || typeof window.RulerCatchGame.start !== 'function') return null;
      return window.RulerCatchGame.start(container, opts);
    },
  },
  /* ── v3.5.0: ID-004 ~ ID-013 신규 미니게임 10종 (호닝님·피클 니니 제출 원문 · minigames/*.js) ── */
  {
    id: 'balloon-order', emoji: '🎈', name: '풍선 번호 톡!', sub: '1부터 차례로 풍선을 터뜨려요!',
    miniKind: 'balloon-order', scoreKind: 'boost', keyPrefix: 'a', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '풍선 12개↑ +6% · 7~11개 +3% · 6개↓ +0% (30초 36/21 · 60초 72/42)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'popped', 12, 7);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('balloon-order', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.BalloonOrderGame || typeof window.BalloonOrderGame.start !== 'function') return null;
      return window.BalloonOrderGame.start(container, opts);
    },
  },
  {
    id: 'marble-count', emoji: '🫙', name: '구슬 몇 개?', sub: '병에 든 구슬 개수를 세어 맞혀요!',
    miniKind: 'marble-count', scoreKind: 'boost', keyPrefix: 'm', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '정답 4개↑ +6% · 2~3개 +3% · 1개↓ +0% (30초 12/6 · 60초 24/12)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'correct', 4, 2);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('marble-count', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.MarbleCountGame || typeof window.MarbleCountGame.start !== 'function') return null;
      return window.MarbleCountGame.start(container, opts);
    },
  },
  {
    id: 'shadow-match', emoji: '🧩', name: '그림자 맞추기!', sub: '그림자와 똑같은 스티커를 골라요!',
    miniKind: 'shadow-match', scoreKind: 'boost', keyPrefix: 'w', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '정답 7개↑ +6% · 4~6개 +3% · 3개↓ +0% (30초 21/12 · 60초 42/24)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'correct', 7, 4);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('shadow-match', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.ShadowMatchGame || typeof window.ShadowMatchGame.start !== 'function') return null;
      return window.ShadowMatchGame.start(container, opts);
    },
  },
  {
    id: 'paper-slice', emoji: '✂️', name: '딱 맞게 자르기!', sub: '가위가 한가운데 올 때 딱 잘라요!',
    miniKind: 'paper-slice', scoreKind: 'boost', keyPrefix: 'u', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '점수 10점↑ +6% · 5~9점 +3% · 4점↓ +0% (30초 30/15 · 60초 60/30)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 10, 5);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('paper-slice', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.PaperSliceGame || typeof window.PaperSliceGame.start !== 'function') return null;
      return window.PaperSliceGame.start(container, opts);
    },
  },
  {
    id: 'mini-pair', emoji: '🧠', name: '메모리 게임', sub: '3×3 카드를 뒤집어 같은 그림을 짝지어요!',
    miniKind: 'mini-pair', scoreKind: 'boost', keyPrefix: 'n', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '6쌍↑ +6% · 3~5쌍 +3% · 2쌍↓ +0% (30초 18/9 · 60초 36/18)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'pairsFound', 6, 3);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('mini-pair', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.MiniPairGame || typeof window.MiniPairGame.start !== 'function') return null;
      return window.MiniPairGame.start(container, opts);
    },
  },
  {
    id: 'magnet-tilt', emoji: '🧲', name: '같은 색 모으기!', sub: '바구니를 돌려 같은 색 구슬을 받아요!',
    miniKind: 'magnet-tilt', scoreKind: 'boost', keyPrefix: 'g', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '받은 구슬 9개↑ +6% · 5~8개 +3% · 4개↓ +0% (30초 27/15 · 60초 54/30)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'received', 9, 5);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('magnet-tilt', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined') return null;
      const G = window.MagnetTiltGame || window.MarbleTrackGame;
      if (!G || typeof G.start !== 'function') return null;
      return G.start(container, opts);
    },
  },
  {
    id: 'shell-shuffle', emoji: '🐢', name: '거북이 숨바꼭질!', sub: '섞인 등껍질 속 별을 찾아요!',
    miniKind: 'shell-shuffle', scoreKind: 'boost', keyPrefix: 'k', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '3판↑ +6% · 2판 +3% · 1판↓ +0% (30초 9/6 · 60초 18/12)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'rounds', 3, 2);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('shell-shuffle', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.ShellShuffleGame || typeof window.ShellShuffleGame.start !== 'function') return null;
      return window.ShellShuffleGame.start(container, opts);
    },
  },
  {
    id: 'rps-flash', emoji: '⚡', name: '신호등 가위바위보!', sub: '신호등 지시에 맞는 손을 내요!',
    miniKind: 'rps-flash', scoreKind: 'boost', keyPrefix: 'q', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '정답 8개↑ +6% · 5~7개 +3% · 4개↓ +0% (30초 24/15 · 60초 48/30)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'correct', 8, 5);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('rps-flash', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.RpsFlashGame || typeof window.RpsFlashGame.start !== 'function') return null;
      return window.RpsFlashGame.start(container, opts);
    },
  },
  /* ── v3.6.0: ID-014 ~ ID-021 신규 미니게임 8종 (호닝님·피클 니니 제출 원문 · minigames/*.js) ── */
  {
    id: 'pipe-turn', emoji: '🔄', name: '한 바퀴 길 잇기!', sub: '관 타일을 돌려 물길을 이어요!',
    miniKind: 'pipe-turn', scoreKind: 'boost', keyPrefix: 'i', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '해결 4개↑ +6% · 2~3개 +3% · 1개↓ +0% (30초 12/6 · 60초 24/12)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'solved', 4, 2);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('pipe-turn', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.PipeTurnGame || typeof window.PipeTurnGame.start !== 'function') return null;
      return window.PipeTurnGame.start(container, opts);
    },
  },
  {
    id: 'wood-chop', emoji: '🪵', name: '통나무 톡톡!', sub: '가지를 피해 반대쪽을 톡!',
    miniKind: 'wood-chop', scoreKind: 'boost', keyPrefix: 'j', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '자른 통나무 11개↑ +6% · 6~10개 +3% · 5개↓ +0% (30초 33/18 · 60초 66/36)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'chopped', 11, 6);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('wood-chop', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.WoodChopGame || typeof window.WoodChopGame.start !== 'function') return null;
      return window.WoodChopGame.start(container, opts);
    },
  },
  {
    id: 'mole-bonk', emoji: '🐹', name: '두더지 쏙! 도장 콕!', sub: '잎 모자 두더지를 콕 찍어요!',
    miniKind: 'mole-bonk', scoreKind: 'boost', keyPrefix: 'x', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '콕 8번↑ +6% · 5~7번 +3% · 4번↓ +0% (30초 24/15 · 60초 48/30)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'bonks', 8, 5);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('mole-bonk', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.MoleBonkGame || typeof window.MoleBonkGame.start !== 'function') return null;
      return window.MoleBonkGame.start(container, opts);
    },
  },
  {
    id: 'color-mix', emoji: '🖌️', name: '물감 팡! 무슨 색?', sub: '두 물감을 섞으면 무슨 색이 될까요?',
    miniKind: 'color-mix', scoreKind: 'boost', keyPrefix: 'y', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '정답 5개↑ +6% · 3~4개 +3% · 2개↓ +0% (30초 15/9 · 60초 30/18)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'correct', 5, 3);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('color-mix', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.ColorMixGame || typeof window.ColorMixGame.start !== 'function') return null;
      return window.ColorMixGame.start(container, opts);
    },
  },
  {
    id: 'cake-pin', emoji: '🎂', name: '케이크 촛불 톡!', sub: '빈 칸이 12시를 지날 때 촛불을 꽂아요!',
    miniKind: 'cake-pin', scoreKind: 'boost', keyPrefix: 'ck', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '꽂기 6번↑ +6% · 3~5번 +3% · 2번↓ +0% (30초 18/9 · 60초 36/18)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'placements', 6, 3);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('cake-pin', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.CakePinGame || typeof window.CakePinGame.start !== 'function') return null;
      return window.CakePinGame.start(container, opts);
    },
  },
  /* ── v3.8.0: ID-022 ~ ID-029 신규 미니게임 8종 (호닝님·피클 니니 제출 원문 · minigames/*.js · 2글자 keyPrefix) ── */
  {
    id: 'croc-tooth', emoji: '🦷', name: '악어 이빨 쏙!', sub: '충치가 숨은 이빨! 멈출까 더 뽑을까?',
    miniKind: 'croc-tooth', scoreKind: 'boost', keyPrefix: 'ct', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '24점↑ +6% · 12~23점 +3% · 11점↓ +0% (30초 72/36 · 60초 144/72)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 24, 12);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('croc-tooth', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.CrocToothGame || typeof window.CrocToothGame.start !== 'function') return null;
      return window.CrocToothGame.start(container, opts);
    },
  },
  {
    id: 'fly-swat', emoji: '🐝', name: '벌레 톡! 파리채', sub: '날아다니는 벌레를 짝! 잡아요!',
    miniKind: 'fly-swat', scoreKind: 'boost', keyPrefix: 'fs', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '벌레 12마리↑ +6% · 7~11마리 +3% · 6마리↓ +0% (30초 36/21 · 60초 72/42)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'hits', 12, 7);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('fly-swat', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.FlySwatGame || typeof window.FlySwatGame.start !== 'function') return null;
      return window.FlySwatGame.start(container, opts);
    },
  },
  {
    id: 'soap-bubble', emoji: '🌬️', name: '비눗방울 불어 지키기!', sub: '바람으로 방울을 띄워 가시를 피해요!',
    miniKind: 'soap-bubble', scoreKind: 'boost', keyPrefix: 'sb', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '55점↑ +6% · 40~54점 +3% · 39점↓ +0% (30초 165/120 · 60초 330/240)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 55, 40);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('soap-bubble', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.SoapBubbleGame || typeof window.SoapBubbleGame.start !== 'function') return null;
      return window.SoapBubbleGame.start(container, opts);
    },
  },
  {
    id: 'paper-toss', emoji: '🗑️', name: '교실 휴지통 골인!', sub: '힘을 맞춰 휴지 뭉치를 슛!',
    miniKind: 'paper-toss', scoreKind: 'boost', keyPrefix: 'pt', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '15점↑ +6% · 9~14점 +3% · 8점↓ +0% (30초 45/27 · 60초 90/54)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 15, 9);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('paper-toss', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.PaperTossGame || typeof window.PaperTossGame.start !== 'function') return null;
      return window.PaperTossGame.start(container, opts);
    },
  },
  /* ── v3.10.0: ID-031 ~ ID-035 신규 미니게임 5종 (호닝님·피클 니니 제출 원문 · minigames/*.js · 2글자 keyPrefix tw·sn·fl·fb·cu) ── */
  {
    id: 'tissue-wipe', emoji: '🤧', name: '콧물 딱! 휴지 뽑기', sub: '휴지를 좌우로 쓱싹 뽑아 닦아요!',
    miniKind: 'tissue-wipe', scoreKind: 'boost', keyPrefix: 'tw', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '10초 기준 560점↑ +6% · 280점↑ +3% · 그 외 +0% (30초 1680/840 · 60초 3360/1680)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 560, 280);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('tissue-wipe', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.TissueWipeGame || typeof window.TissueWipeGame.start !== 'function') return null;
      return window.TissueWipeGame.start(container, opts);
    },
  },
  {
    id: 'sneaky-bone', emoji: '🦴', name: '멍멍이 몰래 뼈다귀!', sub: '잠든 강아지 몰래 뼈다귀를 챙겨요!',
    miniKind: 'sneaky-bone', scoreKind: 'boost', keyPrefix: 'sn', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '10초 기준 330점↑ +6% · 150점↑ +3% · 그 외 +0% (30초 990/450 · 60초 1980/900)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 330, 150);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('sneaky-bone', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.SneakyBoneGame || typeof window.SneakyBoneGame.start !== 'function') return null;
      return window.SneakyBoneGame.start(container, opts);
    },
  },
  {
    id: 'frame-level', emoji: '🖼️', name: '삐뚤어진 액자 딱!', sub: '액자를 반듯하게 맞춰 딱! 걸어요!',
    miniKind: 'frame-level', scoreKind: 'boost', keyPrefix: 'fl', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '10초 기준 480점↑ +6% · 240점↑ +3% · 그 외 +0% (30초 1440/720 · 60초 2880/1440)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 480, 240);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('frame-level', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.FrameLevelGame || typeof window.FrameLevelGame.start !== 'function') return null;
      return window.FrameLevelGame.start(container, opts);
    },
  },
  {
    id: 'fuse-blow', emoji: '💣', name: '폭탄 도화선 불어 끄기!', sub: '도화선에 불이 붙기 전에 후후 불어요!',
    miniKind: 'fuse-blow', scoreKind: 'boost', keyPrefix: 'fb', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '10초 기준 800점↑ +6% · 420점↑ +3% · 그 외 +0% (30초 2400/1260 · 60초 4800/2520)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 800, 420);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('fuse-blow', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.FuseBlowGame || typeof window.FuseBlowGame.start !== 'function') return null;
      return window.FuseBlowGame.start(container, opts);
    },
  },
  {
    id: 'cat-umbrella', emoji: '🐱', name: '비 오는 날 고양이 우산!', sub: '비 맞는 고양이에게 우산을 씌워요!',
    miniKind: 'cat-umbrella', scoreKind: 'boost', keyPrefix: 'cu', mode: 0,
    quizrunMs: 10000, soloMs: 10000, soloTimes: [10, 30, 60],
    boostDesc: '10초 기준 70점↑ +6% · 45점↑ +3% · 그 외 +0% (30초 210/135 · 60초 420/270)',
    boostTier: function (r) {
      const t = qkCountBoostTier(r, 'baseScore', 70, 45);
      if (t >= 0) return t;
      const ti = (r && r.tierIndex != null) ? r.tierIndex : (r && r.coins);
      return qkClampTier(ti);
    },
    startRoom: function (room, meta, q, qIndex, key, opts) { return qkStartContainerRoomGame('cat-umbrella', room, meta, q, qIndex, key, opts); },
    startSolo: function (container, opts) {
      if (typeof window === 'undefined' || !window.CatUmbrellaGame || typeof window.CatUmbrellaGame.start !== 'function') return null;
      return window.CatUmbrellaGame.start(container, opts);
    },
  },
];

function qkGameExact(id) {
  if (!id) return null;
  return QK_GAMES.find(function (g) { return g.id === id || (Array.isArray(g.aliases) && g.aliases.indexOf(id) >= 0); }) || null;
}
function qkGame(id) { return qkGameExact(id) || QK_GAMES[0]; }
function qkGameByMiniKind(kind) {
  if (!kind) return null;
  return QK_GAMES.find(function (g) {
    return g.miniKind === kind || g.id === kind || (Array.isArray(g.legacyMiniKinds) && g.legacyMiniKinds.indexOf(kind) >= 0);
  }) || null;
}
function qkGameByKeyPrefix(prefix) {
  if (!prefix) return null;
  /* v3.6.0: 2글자 keyPrefix(pn 도레미 건반 톡! · ck 케이크 촛불 톡!) 지원 — 정확 일치 먼저, 없으면 첫 글자 폴백 */
  const raw = String(prefix).toLowerCase();
  return QK_GAMES.find(function (g) { return g.keyPrefix === raw; }) ||
    QK_GAMES.find(function (g) { return g.keyPrefix === raw.charAt(0); }) || null;
}
function qkGameByKind(kind) { return qkGameByMiniKind(kind) || qkGame(kind === 'laser' ? 'dash' : 'dash'); }
function qkQuizrunMs(g) { return (g && Number(g.quizrunMs)) || 8000; }
function qkKeyPrefixOf(g) { return (g && g.keyPrefix) || 'c'; }

/* 결과 → 3등급 (게임 id 또는 keyPrefix 로 판별) */
function qkBoostTierOfResult(gameId, r) {
  const g = qkGameExact(gameId);
  if (!g || typeof g.boostTier !== 'function') return 0;
  return qkClampTier(g.boostTier(r || {}));
}
function qkBoostTierOfKey(prefix, r) {
  const g = qkGameByKeyPrefix(prefix) || qkGame('dash');
  return qkBoostTierOfResult(g.id, r);
}

/* 방(퀴즈런) 미니게임 실행 — 모든 게임 공통 진입점. 활성 상태면 S.laserGame·S.spikeGame·S.miniCtl 중 하나가 생겨요 */
function qkStartRoomGame(gameId, room, meta, q, qIndex, key, opts) {
  const g = qkGameExact(gameId);
  if (!g || typeof g.startRoom !== 'function') return null;
  return g.startRoom(room, meta, q || {}, qIndex || 0, key, opts || {});
}
function qkRoomGameActive() {
  if (typeof S === 'undefined' || !S) return false;
  return !!(S.laserGame || S.spikeGame || S.coinGame || S.miniCtl);
}
function qkStopRoomGame() {
  if (typeof S === 'undefined' || !S || !S.miniCtl) return;
  const cur = S.miniCtl; S.miniCtl = null;
  try { if (cur.ctl && typeof cur.ctl.destroy === 'function') cur.ctl.destroy(); } catch (e) {}
}

/* ── 🏃 퀴즈런 「포함할 미니게임」 선택 — localStorage(quizkiz.quizrun.games.v1) ──
   저장은 «꺼 둔 게임(disabled)» 목록. 그래서 나중에 registry.js 에 새 게임을 추가하면
   저장값에 없던 새 게임은 자동으로 켜짐(포함) 상태가 돼요. 최소 1개는 항상 켜져 있어요. */
function qkQuizrunDisabledIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(QK_QUIZRUN_GAMES_KEY) || 'null');
    if (raw && Array.isArray(raw.disabled)) return raw.disabled.filter(function (id) { return !!qkGameExact(id); });
  } catch (e) {}
  return [];
}
function qkQuizrunEnabledIds() {
  const disabled = qkQuizrunDisabledIds();
  const ids = QK_GAMES.filter(function (g) { return disabled.indexOf(g.id) < 0; }).map(function (g) { return g.id; });
  return ids.length ? ids : QK_GAMES.map(function (g) { return g.id; });
}
function qkQuizrunGames() {
  const ids = qkQuizrunEnabledIds();
  return ids.map(function (id) { return qkGameExact(id); }).filter(Boolean);
}
function qkQuizrunIsEnabled(id) { return qkQuizrunEnabledIds().indexOf(id) >= 0; }
function qkQuizrunSetEnabled(id, on) {
  if (!qkGameExact(id)) return false;
  let disabled = qkQuizrunDisabledIds();
  if (on) disabled = disabled.filter(function (x) { return x !== id; });
  else {
    if (disabled.indexOf(id) < 0) disabled.push(id);
    if (QK_GAMES.length - disabled.length < 1) return false; // 마지막 1개는 해제 불가
  }
  try { localStorage.setItem(QK_QUIZRUN_GAMES_KEY, JSON.stringify({ v: 1, disabled: disabled })); } catch (e) {}
  return true;
}
function qkQuizrunPick(seed) {
  const list = qkQuizrunGames();
  const s = Math.abs(Math.floor(Number(seed) || 0));
  const g = list.length ? list[s % list.length] : QK_GAMES[0];
  return { id: g.id, kind: g.miniKind, mode: g.mode, duration: qkQuizrunMs(g), game: g };
}

/* ── 🎮 미니게임 테스트 창·오락실 호환 도우미 ───────────────────────── */
function qkTestGame(id) { return qkGameExact(id); }
function qkAllGames() { return QK_GAMES.slice(); }
function qkStartSoloGame(gameId, container, opts) {
  const g = qkGameExact(gameId);
  if (!g || typeof g.startSolo !== 'function') return null;
  const o = Object.assign({ durationMs: g.soloMs || 10000 }, opts || {});
  return g.startSolo(container, o);
}
