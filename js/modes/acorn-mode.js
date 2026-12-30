'use strict';
/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/modes/acorn-mode.js  (v3.3.0)
   🌰 숲속 도토리 대작전 — 정답 → 도토리 주머니 3개 블라인드 선택 · 뺏기 vs 지키기 공방전
   ───────────────────────────────────────────────────────────────────
   · 설계안 work/quizkiz-acorn-plan.md 그대로 구현 (독립 모듈 · 기존 퀴즈런/오락실/미니게임 무영향)
   · 점수: 🌰 바구니(공격 대상) + 🔒 비밀 굴(영구 안전) = 최종 도토리
   · 정답마다 「도토리 주머니 3개」 중 1개 선택 (3초 자동 오픈 · 고르면 나머지 2개 0.7초 살짝 공개)
   · 확률 3단계(선두권/중위권/하위권) = 순위 + 1등과의 도토리 격차 기준
   · 수비·역공 슬롯 2칸(🛡️ 방패 · 🪤 함정) + 활성 버프(🍂 은신 15초 · 🍀 ×2 다음 3문제)
   · Firebase RTDB: rooms/{pin}/players/{pid}/acorn (경량 상태) · rooms/{pin}/acornFeed (최신 20건)
   · 교사 화면: 좌 60% 순위 카드(1~9위 보이고 스크롤로 꼴찌까지) · 우 40% 실시간 아이템 기록(최신순)
   · 학생 화면: HUD(바구니/비밀 굴 막대 · 슬롯 2칸 · 버프) + 연속 퀴즈 + 주머니 3개 오버레이
   · 불러오는 순서 (index.html): … → app.js → v21 → v22 → v23 → acorn-mode → scratchpad
   ═══════════════════════════════════════════════════════════════════ */

const ACORN_MODE_ID = 'acorn';
const ACORN_MODE_NAME = '🌰 숲속 도토리 대작전';
const AC_PICK_MS = 3000;        // 주머니 3개 자동 오픈까지
const AC_PEEK_MS = 700;         // 고른 뒤 나머지 2개 살짝 공개
const AC_RESULT_MS = 1700;      // 살짝 공개가 끝난 뒤 결과 읽는 시간 → 다음 문제
const AC_WRONG_MS = 1200;       // 오답 정답 표시 → 다음 문제
const AC_CLOAK_MS = 15000;      // 낙엽 망토 은신 15초
const AC_COUNTER = 100;         // 밤송이 함정 역공 -100
const AC_FEED_MAX = 20;         // 실시간 기록 최대 20건
const AC_SLOT_MAX = 2;          // 수비·역공 슬롯 최대 2칸
const AC_MAX_TOTAL = 999999;
const AC_GAP_LEAD = 500;        // 1등과 500개 이내 + 상위 1/3 → 선두권
const AC_GAP_TAIL = 1200;       // 1등과 1200개 이상 차이 → 하위권

/* ── 확정 아이템 11종 & 3단계 확률표 (각 열 합계 100%) ── */
const ACORN_ITEMS = [
  { id: 'bundle', emoji: '🌰', name: '도토리 다발', kind: 'bonus', p: { lead: 30, mid: 20, tail: 20 }, desc: '바구니 +100 ~ +500 (황금 +1,000)' },
  { id: 'clover', emoji: '🍀', name: '네잎클로버', kind: 'bonus', p: { lead: 0, mid: 10, tail: 20 }, desc: '다음 3문제 도토리 획득 2배' },
  { id: 'bug', emoji: '🐛', name: '벌레 먹은 도토리', kind: 'bug', p: { lead: 10, mid: 5, tail: 0 }, desc: '바구니 -10%' },
  { id: 'leaf', emoji: '🍃', name: '낙엽 한 장', kind: 'bug', p: { lead: 10, mid: 5, tail: 0 }, desc: '바구니 +1' },
  { id: 'steal', emoji: '🐿️', name: '도토리 서리', kind: 'attack', p: { lead: 0, mid: 15, tail: 15 }, desc: '앞 순위 바구니 10% 훔치기' },
  { id: 'cone', emoji: '🌲', name: '솔방울 투척', kind: 'attack', p: { lead: 0, mid: 15, tail: 15 }, desc: '자기 제외 랜덤 바구니 10% 훔치기' },
  { id: 'magpie', emoji: '🦅', name: '까치 습격', kind: 'attack', p: { lead: 0, mid: 5, tail: 20 }, desc: '현재 1위 바구니 10% 감소' },
  { id: 'store', emoji: '🔒', name: '도토리 보관', kind: 'defense', p: { lead: 15, mid: 10, tail: 5 }, desc: '바구니 절반을 비밀 굴로 안전 이동' },
  { id: 'shield', emoji: '🛡️', name: '대나무 방패', kind: 'defense', p: { lead: 15, mid: 5, tail: 5 }, desc: '다음 공격 1회 자동 차단' },
  { id: 'trap', emoji: '🪤', name: '밤송이 함정', kind: 'counter', p: { lead: 10, mid: 5, tail: 0 }, desc: '털러 온 친구에게 역으로 100개 털기' },
  { id: 'cloak', emoji: '🍂', name: '낙엽 망토', kind: 'defense', p: { lead: 10, mid: 5, tail: 0 }, desc: '15초간 은신 (서리·투척 빗나감)' },
];
const ACORN_ITEM_MAP = {};
ACORN_ITEMS.forEach(function (it) { ACORN_ITEM_MAP[it.id] = it; });
const ACORN_TIER_LABELS = { lead: '선두권', mid: '중위권', tail: '하위권' };

/* ═════════════════════ 순수 계산 도우미 ═════════════════════ */
function acornItemById(id) { return ACORN_ITEM_MAP[id] || null; }
function acornClampTotal(v) {
  const n = Math.round(Number(v) || 0);
  return Math.max(0, Math.min(AC_MAX_TOTAL, n));
}
function acornEmptyState(now) {
  return { basket: 0, safe: 0, shield: 0, trap: 0, cloakUntil: 0, cloverLeft: 0, buffs: '', correct: 0, wrong: 0, updatedAt: Number(now) || 0 };
}
function acornNormalizeState(raw) {
  const a = (raw && typeof raw === 'object') ? raw : {};
  return {
    basket: acornClampTotal(a.basket),
    safe: acornClampTotal(a.safe),
    shield: clamp(Math.round(Number(a.shield) || 0), 0, AC_SLOT_MAX),
    trap: clamp(Math.round(Number(a.trap) || 0), 0, AC_SLOT_MAX),
    cloakUntil: Math.max(0, Number(a.cloakUntil) || 0),
    cloverLeft: clamp(Math.round(Number(a.cloverLeft) || 0), 0, 3),
    buffs: String(a.buffs == null ? '' : a.buffs).slice(0, 60),
    correct: Math.max(0, Math.round(Number(a.correct) || 0)),
    wrong: Math.max(0, Math.round(Number(a.wrong) || 0)),
    updatedAt: Number(a.updatedAt) || 0,
  };
}
function acornClone(a) { return JSON.parse(JSON.stringify(a)); }
function acornTotal(a) { const s = acornNormalizeState(a); return s.basket + s.safe; }
function acornStateOf(room, pid) {
  const p = room && room.players && room.players[pid];
  return acornNormalizeState(p && p.acorn);
}
function acornBuffsStr(a, now) {
  const out = [];
  if (a.shield > 0) out.push('shield' + (a.shield > 1 ? '×' + a.shield : ''));
  if (a.trap > 0) out.push('trap' + (a.trap > 1 ? '×' + a.trap : ''));
  if (a.cloakUntil > now) out.push('cloak');
  if (a.cloverLeft > 0) out.push('clover×' + a.cloverLeft);
  return out.join(',');
}
// 순위 행: 총 도토리 내림차순 → 정답 수 → 먼저 들어온 순
function acornSortRows(players, states) {
  const rows = Object.keys(players || {}).map(function (id) {
    const p = players[id] || {};
    const st = (states && states[id]) || acornNormalizeState(p.acorn);
    return {
      id: id, name: p.name || '친구', avatar: p.avatar || null,
      joinedAt: Number(p.joinedAt) || 0,
      correct: Number(st.correct) || 0,
      basket: Number(st.basket) || 0, safe: Number(st.safe) || 0,
      total: (Number(st.basket) || 0) + (Number(st.safe) || 0),
      acorn: acornNormalizeState(st),
    };
  });
  rows.sort(function (a, b) {
    return (b.total - a.total) || (b.correct - a.correct) || (a.joinedAt - b.joinedAt) || String(a.name).localeCompare(String(b.name), 'ko');
  });
  rows.forEach(function (r, i) { r.rank = i + 1; });
  return rows;
}
function acornRankRows(room) {
  const players = (room && room.players) || {};
  const states = {};
  Object.keys(players).forEach(function (id) { states[id] = acornNormalizeState(players[id] && players[id].acorn); });
  return acornSortRows(players, states);
}
function acornRankIndex(rows, pid) {
  for (let i = 0; i < rows.length; i++) if (rows[i].id === pid) return i;
  return -1;
}
// 확률 3단계: 순위 + 1등과의 실제 도토리 격차
function acornTierFor(rank, n, gap) {
  const total = Math.max(1, Number(n) || 0);
  const r = Math.max(1, Number(rank) || 1);
  const g = Math.max(0, Number(gap) || 0);
  if (total <= 1) return 'lead';
  const topCut = Math.max(1, Math.ceil(total / 3));          // 상위 1/3
  const bottomStart = Math.floor((2 * total) / 3) + 1;       // 하위 1/3 첫 순위
  if (r >= bottomStart || g >= AC_GAP_TAIL) return 'tail';
  if (r <= topCut && g <= AC_GAP_LEAD) return 'lead';
  return 'mid';
}
function acornTierOf(room, pid) {
  const rows = acornRankRows(room);
  const idx = acornRankIndex(rows, pid);
  if (idx < 0) return 'lead';
  const leaderTotal = rows[0] ? rows[0].total : 0;
  return acornTierFor(idx + 1, rows.length, leaderTotal - rows[idx].total);
}
// 가중치 뽑기 (각 단계 합계 100)
function acornRollItem(tier, rand) {
  const t = (tier === 'mid' || tier === 'tail') ? tier : 'lead';
  const r = (typeof rand === 'function') ? rand() : Math.random();
  const x = clamp(Number(r) || 0, 0, 0.999999999) * 100;
  let acc = 0;
  for (let i = 0; i < ACORN_ITEMS.length; i++) {
    const w = Number(ACORN_ITEMS[i].p[t]) || 0;
    if (w <= 0) continue;
    acc += w;
    if (x < acc) return ACORN_ITEMS[i].id;
  }
  for (let i = ACORN_ITEMS.length - 1; i >= 0; i--) {
    if ((Number(ACORN_ITEMS[i].p[t]) || 0) > 0) return ACORN_ITEMS[i].id;
  }
  return ACORN_ITEMS[0].id;
}
function acornRollThree(tier, rand) {
  return [acornRollItem(tier, rand), acornRollItem(tier, rand), acornRollItem(tier, rand)];
}
function acornRollBundle(rand) {
  const rr = (typeof rand === 'function') ? rand : Math.random;
  if (rr() < 0.10) return { golden: true, base: 1000 };
  return { golden: false, base: 100 + Math.floor(rr() * 9) * 50 }; // 100~500 (50 단위)
}

/* ── 공격 해석: 방패 → 함정 순서 (방패가 먼저 자동 차단) ── */
function acornResolveAttack(ctx) {
  const actor = ctx.states[ctx.actorId];
  const target = ctx.states[ctx.targetId];
  const nameOf = ctx.nameOf;
  if (!actor || !target) return { blocked: false, trapped: false };
  if (target.shield > 0) {
    target.shield -= 1;
    ctx.event('defense', '🛡️', nameOf(ctx.targetId) + '님의 대나무 방패가 ' + nameOf(ctx.actorId) + '님의 공격을 막았어요!');
    return { blocked: true, trapped: false, targetId: ctx.targetId };
  }
  if (ctx.allowTrap && target.trap > 0) {
    target.trap -= 1;
    const take = Math.min(actor.basket, AC_COUNTER);
    actor.basket = acornClampTotal(actor.basket - take);
    target.basket = acornClampTotal(target.basket + take);
    ctx.event('counter', '🪤', '밤송이 함정 발동! ' + nameOf(ctx.actorId) + ' → ' + nameOf(ctx.targetId) + ' 역공 -' + fmtNum(take));
    return { blocked: false, trapped: true, counter: take, targetId: ctx.targetId };
  }
  return { blocked: false, trapped: false };
}

/* ── 아이템 1개 적용 (순수 함수) — 입은 도토리 상태·이벤트·학생 결과를 돌려줘요 ──
   opts: { room, pid, itemId, now, rand, tier }
   → { item, tier, writes:[{pid, acorn}], events:[{ts,kind,icon,text}], result:{emoji,name,detail,sub,tone}, selfAfter } */
function acornApplyItem(opts) {
  const room = opts.room || {};
  const pid = opts.pid;
  const item = acornItemById(opts.itemId);
  const players = room.players || {};
  if (!item || !pid || !players[pid]) return null;
  const now = Number(opts.now) || Date.now();
  const rnd = (typeof opts.rand === 'function') ? opts.rand : Math.random;
  const states = {};
  const orig = {};
  Object.keys(players).forEach(function (id) {
    states[id] = acornNormalizeState(players[id] && players[id].acorn);
    orig[id] = acornClone(states[id]);
  });
  const me = states[pid];
  const nameOf = function (id) { return (players[id] && players[id].name) || '친구'; };
  const before = acornSortRows(players, states);
  const myIdx = acornRankIndex(before, pid);
  const events = [];
  const event = function (kind, icon, text) { events.push({ ts: now, kind: kind, icon: icon, text: String(text).slice(0, 120) }); };
  const cloverActive = me.cloverLeft > 0;
  let detail = '';
  let sub = '';
  let tone = 'neutral';

  me.correct = (Number(me.correct) || 0) + 1;

  const itemId = item.id;
  if (itemId === 'bundle') {
    const roll = acornRollBundle(rnd);
    const mult = cloverActive ? 2 : 1;
    const gain = roll.base * mult;
    me.basket = acornClampTotal(me.basket + gain);
    tone = 'good';
    detail = (roll.golden ? '황금 도토리 다발! ' : '도토리 다발! ') + '+' + fmtNum(gain) + '개 → 바구니';
    if (cloverActive) sub = '🍀 네잎클로버 2배 적용! (' + fmtNum(roll.base) + ' × 2)';
    event('bonus', '🌰', nameOf(pid) + '님이 ' + (roll.golden ? '황금 도토리 다발' : '도토리 다발') + '에서 도토리 ' + fmtNum(gain) + '개를 주웠어요!' + (cloverActive ? ' 🍀×2' : ''));
  } else if (itemId === 'clover') {
    tone = 'good';
    detail = '다음 3문제 도토리 획득 2배!';
    event('bonus', '🍀', nameOf(pid) + '님이 네잎클로버를 얻었어요! 다음 3문제 도토리 2배!');
  } else if (itemId === 'bug') {
    const loss = me.basket > 0 ? Math.min(me.basket, Math.max(1, Math.round(me.basket * 0.10))) : 0;
    me.basket = acornClampTotal(me.basket - loss);
    tone = 'bad';
    detail = loss > 0 ? ('바구니 -' + fmtNum(loss) + '개 (-10%)') : '바구니가 비어 있어 벌레가 먹을 도토리가 없었어요';
    event('bug', '🐛', nameOf(pid) + '님이 벌레 먹은 도토리를 먹었어요... 바구니 -10% (-' + fmtNum(loss) + '개)');
  } else if (itemId === 'leaf') {
    const gain = cloverActive ? 2 : 1;
    me.basket = acornClampTotal(me.basket + gain);
    tone = 'neutral';
    detail = '바구니 +' + gain + '개';
    if (cloverActive) sub = '🍀 네잎클로버 2배 적용! (+1 × 2)';
    event('bug', '🍃', nameOf(pid) + '님이 낙엽 한 장을 주웠어요... 바구니 +' + gain + '개');
  } else if (itemId === 'steal') {
    let targetRow = null;
    for (let i = myIdx - 1; i >= 0; i--) {
      const r = before[i];
      if (!r || r.id === pid) continue;
      if (states[r.id].cloakUntil > now) continue; // 은신 중인 앞 순위는 건너뛰기
      targetRow = r; break;
    }
    if (!targetRow) {
      tone = 'neutral';
      detail = '앞 순위가 없거나 모두 은신 중이라 빗나갔어요';
      event('attack', '🐿️', nameOf(pid) + '님의 도토리 서리 — 앞 순위가 없거나 🍂 은신 중이라 빗나갔어요!');
    } else {
      const target = states[targetRow.id];
      const res = acornResolveAttack({ actorId: pid, targetId: targetRow.id, states: states, nameOf: nameOf, event: event, allowTrap: true });
      if (res.blocked) {
        tone = 'bad'; detail = '🛡️ ' + nameOf(targetRow.id) + '님의 대나무 방패에 막혔어요!';
      } else if (res.trapped) {
        tone = 'bad'; detail = '🪤 ' + nameOf(targetRow.id) + '님의 밤송이 함정! 역으로 ' + fmtNum(res.counter) + '개를 털렸어요';
      } else {
        const amt = target.basket > 0 ? Math.min(target.basket, Math.max(1, Math.round(target.basket * 0.10))) : 0;
        if (amt > 0) {
          target.basket = acornClampTotal(target.basket - amt);
          me.basket = acornClampTotal(me.basket + amt);
          tone = 'good'; detail = nameOf(targetRow.id) + '님 바구니에서 ' + fmtNum(amt) + '개 훔쳤어요!';
        } else {
          tone = 'neutral'; detail = nameOf(targetRow.id) + '님 바구니가 비어 있어 훔칠 도토리가 없었어요';
        }
        event('attack', '🐿️', nameOf(pid) + '님이 ' + nameOf(targetRow.id) + '님 바구니에서 도토리 ' + fmtNum(amt) + '개를 훔쳤어요!');
      }
    }
  } else if (itemId === 'cone') {
    const cands = Object.keys(players).filter(function (id) { return id !== pid && states[id].cloakUntil <= now; });
    if (!cands.length) {
      tone = 'neutral'; detail = '던질 친구가 없거나 모두 은신 중이라 빗나갔어요';
      event('attack', '🌲', nameOf(pid) + '님의 솔방울 투척 — 던질 친구가 없거나 🍂 은신 중이라 빗나갔어요!');
    } else {
      const targetId = cands[Math.floor(rnd() * cands.length)] || cands[0];
      const target = states[targetId];
      const res = acornResolveAttack({ actorId: pid, targetId: targetId, states: states, nameOf: nameOf, event: event, allowTrap: true });
      if (res.blocked) {
        tone = 'bad'; detail = '🛡️ ' + nameOf(targetId) + '님의 대나무 방패에 막혔어요!';
      } else if (res.trapped) {
        tone = 'bad'; detail = '🪤 ' + nameOf(targetId) + '님의 밤송이 함정! 역으로 ' + fmtNum(res.counter) + '개를 털렸어요';
      } else {
        const amt = target.basket > 0 ? Math.min(target.basket, Math.max(1, Math.round(target.basket * 0.10))) : 0;
        if (amt > 0) {
          target.basket = acornClampTotal(target.basket - amt);
          me.basket = acornClampTotal(me.basket + amt);
          tone = 'good'; detail = nameOf(targetId) + '님에게서 ' + fmtNum(amt) + '개를 훔쳤어요!';
        } else {
          tone = 'neutral'; detail = nameOf(targetId) + '님 바구니가 비어 있어 훔칠 도토리가 없었어요';
        }
        event('attack', '🌲', nameOf(pid) + '님이 ' + nameOf(targetId) + '님에게 솔방울을 던져 도토리 ' + fmtNum(amt) + '개를 훔쳤어요!');
      }
    }
  } else if (itemId === 'magpie') {
    let targetRow = before[0] || null;
    if (targetRow && targetRow.id === pid) targetRow = null; // 내가 1위면 까치는 돌아갑니다
    if (!targetRow) {
      tone = 'neutral'; detail = '노릴 1위가 없어 까치가 돌아갔어요';
      event('attack', '🦅', nameOf(pid) + '님의 까치 습격 — 노릴 1위가 없어 돌아갔어요!');
    } else {
      const res = acornResolveAttack({ actorId: pid, targetId: targetRow.id, states: states, nameOf: nameOf, event: event, allowTrap: false });
      if (res.blocked) {
        tone = 'bad'; detail = '🛡️ ' + nameOf(targetRow.id) + '님의 대나무 방패가 까치를 막았어요!';
      } else {
        const target = states[targetRow.id];
        const amt = target.basket > 0 ? Math.min(target.basket, Math.max(1, Math.round(target.basket * 0.10))) : 0;
        target.basket = acornClampTotal(target.basket - amt);
        tone = 'good'; detail = '까치 습격! 1위 ' + nameOf(targetRow.id) + '님 바구니 -' + fmtNum(amt) + '개';
        event('attack', '🦅', '까치 습격! ' + nameOf(targetRow.id) + '님 바구니 -10% (-' + fmtNum(amt) + '개)');
      }
    }
  } else if (itemId === 'store') {
    const move = Math.floor(me.basket / 2);
    me.basket = acornClampTotal(me.basket - move);
    me.safe = acornClampTotal(me.safe + move);
    tone = 'good';
    detail = move > 0 ? ('바구니 절반 ' + fmtNum(move) + '개를 비밀 굴로 안전 보관!') : '바구니가 비어 있어 보관할 도토리가 없어요';
    event('defense', '🔒', nameOf(pid) + '님이 바구니 절반 ' + fmtNum(move) + '개를 비밀 굴에 안전 보관!');
  } else if (itemId === 'shield') {
    const used = me.shield + me.trap;
    if (used >= AC_SLOT_MAX) {
      tone = 'bad'; detail = '방어 칸이 가득 찼어요 (최대 2칸) — 방패는 그냥 지나갔어요';
      event('defense', '🛡️', nameOf(pid) + '님의 방어 칸이 가득 차서 대나무 방패를 쓸 수 없었어요');
    } else {
      me.shield += 1;
      tone = 'good'; detail = '대나무 방패를 챙겼어요! (' + (me.shield + me.trap) + '/2칸)';
      event('defense', '🛡️', nameOf(pid) + '님이 대나무 방패를 챙겼어요! 다음 공격 1회 자동 차단');
    }
  } else if (itemId === 'trap') {
    const used = me.shield + me.trap;
    if (used >= AC_SLOT_MAX) {
      tone = 'bad'; detail = '방어 칸이 가득 찼어요 (최대 2칸) — 함정은 그냥 지나갔어요';
      event('counter', '🪤', nameOf(pid) + '님의 방어 칸이 가득 차서 밤송이 함정을 설치하지 못했어요');
    } else {
      me.trap += 1;
      tone = 'good'; detail = '밤송이 함정을 설치했어요! (' + (me.shield + me.trap) + '/2칸)';
      event('counter', '🪤', nameOf(pid) + '님이 밤송이 함정을 설치했어요! 털러 오면 역공 -100');
    }
  } else if (itemId === 'cloak') {
    me.cloakUntil = now + AC_CLOAK_MS;
    tone = 'good'; detail = '낙엽 망토! 15초간 은신 (서리·투척 빗나감)';
    event('defense', '🍂', nameOf(pid) + '님이 낙엽 망토를 썼어요! 15초간 은신');
  }

  // 🍀 네잎클로버: 이번에 얻었으면 새로 3문제, 이미 갖고 있으면 이번 문제 1칸 차감
  if (itemId === 'clover') me.cloverLeft = 3;
  else if (cloverActive) me.cloverLeft = Math.max(0, me.cloverLeft - 1);
  if (itemId === 'clover') sub = '이번 문제부터 다음 3문제까지 2배!';

  // 달라진 사람만 서버에 쓸 상태로 정리
  const writes = [];
  Object.keys(states).forEach(function (id) {
    const st = states[id];
    const changed = id === pid || JSON.stringify(st) !== JSON.stringify(orig[id]);
    if (!changed) return;
    st.basket = acornClampTotal(st.basket);
    st.safe = acornClampTotal(st.safe);
    st.shield = clamp(Math.round(st.shield) || 0, 0, AC_SLOT_MAX);
    st.trap = clamp(Math.round(st.trap) || 0, 0, AC_SLOT_MAX);
    st.cloverLeft = clamp(Math.round(st.cloverLeft) || 0, 0, 3);
    st.updatedAt = now;
    st.buffs = acornBuffsStr(st, now);
    writes.push({ pid: id, acorn: acornClone(st) });
  });
  const selfWrite = writes.find(function (w) { return w.pid === pid; });
  return {
    item: item, tier: opts.tier || null,
    writes: writes, events: events,
    result: { emoji: item.emoji, name: item.name, detail: detail, sub: sub, tone: tone },
    selfAfter: selfWrite ? selfWrite.acorn : acornClone(me),
  };
}

function acornFmtClock(ms) {
  const s = Math.max(0, Math.ceil(Number(ms) / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function acornFmtAgo(ts, now) {
  const d = Math.max(0, now - (Number(ts) || 0));
  if (d < 5000) return '방금';
  if (d < 60000) return Math.floor(d / 1000) + '초 전';
  return Math.floor(d / 60000) + '분 전';
}
function acornFeedList(room) {
  const feed = (room && room.acornFeed) || {};
  const list = [];
  Object.keys(feed).forEach(function (k) {
    const e = feed[k];
    if (!e || typeof e !== 'object') return;
    list.push({ key: k, ts: Number(e.ts) || 0, kind: String(e.kind || 'bonus'), icon: String(e.icon || '🌰'), text: String(e.text || '') });
  });
  list.sort(function (a, b) { return (b.ts - a.ts) || (a.key < b.key ? 1 : (a.key > b.key ? -1 : 0)); });
  return list.slice(0, AC_FEED_MAX);
}

/* ═════════════════════ 방 판별 · 시작/종료 (교사) ═════════════════════ */
function isAcornRoom(room) {
  return !!(room && room.meta && normalizeTeacherMode(room.meta.mode) === 'acorn');
}
function acornStartKey(room) {
  const m = (room && room.meta) || {};
  return String(m.acornStartedAt || m.gameStartedAt || 0) + ':' + String(m.gameEndsAt || 0);
}
async function startAcornClass(room, quizView, active, shufQ, shufO) {
  const gmin = clampGameMinutes((room.meta && room.meta.gameMinutes) || T.gameMinutes || loadGameMinutes());
  const now = Date.now();
  const def = acornEmptyState(now);
  const patch = {
    quiz: { title: quizView.title || '퀴즈', questions: active },
    answers: {}, mini: null, acornFeed: null,
    'meta/state': 'question', 'meta/qIndex': 0, 'meta/total': active.length,
    'meta/quizTitle': quizView.title || '퀴즈', 'meta/mode': 'acorn',
    'meta/shuffleQuestions': shufQ, 'meta/shuffleOptions': shufO,
    'meta/gameMinutes': gmin, 'meta/acornStartedAt': now, 'meta/gameStartedAt': now,
    'meta/gameEndsAt': now + gmin * 60000, 'meta/acornEndedAt': 0, 'meta/endReason': null,
    'meta/questionStartedAt': 0, 'meta/questionEndsAt': 0, 'meta/updatedAt': now,
    'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null, 'meta/miniSeed': 0, 'meta/miniMode': 0,
  };
  Object.keys(room.players || {}).forEach(function (pid) { patch['players/' + pid + '/acorn'] = acornClone(def); });
  try {
    await adapter.update(T.pin, '', patch);
  } catch (e) {
    console.error(e);
    toast('도토리 대작전을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!Object.keys(room.players || {}).length) toast('입장한 친구가 없어요. 혼자서 테스트로 진행할게요.');
  T.acornLastSec = 0; T.acornEnding = false;
  audio.newRound(); audio.sfx('alarm');
}
async function finishAcornGame(reason) {
  const room = T.room;
  if (!room || !room.meta || room.meta.state !== 'question' || T.busy || T.acornEnding) return;
  T.acornEnding = true;
  T.busy = true;
  try {
    await adapter.update(T.pin, 'meta', { state: 'podium', endReason: reason || 'time', acornEndedAt: Date.now(), updatedAt: Date.now() });
  } catch (e) { console.error(e); T.acornEnding = false; }
  T.busy = false;
}

/* ═════════════════════ 교사 화면 — 2단 라이브 보드 ═════════════════════ */
function acornTeacherRankRowHTML(r, maxTotal, now, isMeNone) {
  const medal = r.rank === 1 ? '🥇' : (r.rank === 2 ? '🥈' : (r.rank === 3 ? '🥉' : String(r.rank)));
  const safeW = maxTotal > 0 ? Math.round(r.safe / maxTotal * 100) : 0;
  const basketW = maxTotal > 0 ? Math.round(r.basket / maxTotal * 100) : 0;
  const st = r.acorn;
  const pills = [];
  if (st.shield > 0) pills.push('<span class="ac-pill-buff def" data-ac-buff="shield">🛡️ 방패' + (st.shield > 1 ? ' ×' + st.shield : '') + '</span>');
  if (st.trap > 0) pills.push('<span class="ac-pill-buff ctr" data-ac-buff="trap">🪤 함정' + (st.trap > 1 ? ' ×' + st.trap : '') + '</span>');
  if (st.cloakUntil > now) pills.push('<span class="ac-pill-buff cloak" data-ac-buff="cloak">🍂 은신 ' + Math.ceil((st.cloakUntil - now) / 1000) + 's</span>');
  if (st.cloverLeft > 0) pills.push('<span class="ac-pill-buff clover" data-ac-buff="clover">🍀 ×2 (' + st.cloverLeft + ')</span>');
  return '<li class="ac-row r' + r.rank + (r.rank <= 3 ? ' top' : '') + '" data-ac-pid="' + esc(r.id) + '" data-ac-rank="' + r.rank + '" data-ac-total="' + r.total + '" data-ac-basket="' + r.basket + '" data-ac-safe="' + r.safe + '">' +
    '<span class="ac-medal" aria-label="' + r.rank + '위">' + medal + '</span>' +
    '<span class="ac-av">' + avatarNameHTML(r.avatar, r.name, 34, 'av-face') + '</span>' +
    '<div class="ac-who">' +
      '<div class="ac-who-top"><b class="ac-name">' + esc(r.name) + '</b><span class="ac-buffs">' + pills.join('') + '</span></div>' +
      '<div class="ac-bar" aria-hidden="true"><span class="ac-bar-safe" style="width:' + safeW + '%"></span><span class="ac-bar-basket" style="width:' + basketW + '%"></span></div>' +
      '<div class="ac-nums"><span class="ac-n-safe">🔒 ' + fmtNum(r.safe) + '</span><span class="ac-n-basket">🌰 ' + fmtNum(r.basket) + '</span></div>' +
    '</div>' +
    '<div class="ac-total"><b class="ac-total-num">' + fmtNum(r.total) + '</b><span>도토리</span></div>' +
    '</li>';
}
function acornRankListHTML(room) {
  const rows = acornRankRows(room);
  if (!rows.length) return '<li class="ac-empty">아직 입장한 친구가 없어요. 친구들이 들어오면 여기에 순위가 나타나요!</li>';
  const now = Date.now();
  let maxTotal = 1;
  rows.forEach(function (r) { if (r.total > maxTotal) maxTotal = r.total; });
  return rows.map(function (r) { return acornTeacherRankRowHTML(r, maxTotal, now, false); }).join('');
}
function acornFeedHTML(room) {
  const list = acornFeedList(room);
  if (!list.length) return '<div class="ac-feed-empty">📜 아직 아이템 기록이 없어요.<br>첫 정답이 나오면 여기에 바로 나타나요!</div>';
  const now = Date.now();
  return list.map(function (e, i) {
    return '<div class="ac-feed-item k-' + esc(e.kind) + (i === 0 ? ' new' : '') + '" data-ac-eid="' + esc(e.key) + '" data-kind="' + esc(e.kind) + '">' +
      '<span class="ac-feed-ico" aria-hidden="true">' + esc(e.icon) + '</span>' +
      '<span class="ac-feed-body">' + (i === 0 ? '<span class="ac-new">NEW</span>' : '') + esc(e.text) + '</span>' +
      '<span class="ac-feed-time">' + esc(acornFmtAgo(e.ts, now)) + '</span>' +
      '</div>';
  }).join('');
}
function acornBoardHTML(room) {
  const meta = room.meta || {};
  const count = Object.keys(room.players || {}).length;
  const pin = meta.pin || T.pin || '';
  const remain = Math.max(0, (Number(meta.gameEndsAt) || 0) - Date.now());
  return '<div class="ac-board" id="ac-board">' +
    '<div class="ac-topbar">' +
      '<span class="ac-brand"><span class="ac-brand-ico" aria-hidden="true">🌰</span><b>숲속 도토리 대작전</b><span class="ac-tag">시안 미리보기 · v1</span></span>' +
      '<span class="ac-top-chip ac-clock">⏱ <b data-ac-timer>' + acornFmtClock(remain) + '</b></span>' +
      '<span class="ac-top-chip ac-pin">PIN <b data-ac-pin>' + esc(pin) + '</b></span>' +
      '<span class="ac-top-chip ac-count">👥 <b data-ac-count>' + count + '</b>명 참여</span>' +
      '<button type="button" class="ac-top-chip ac-sound" id="btn-ac-sound" aria-label="배경음악 켜기/끄기">🔊</button>' +
      '<button type="button" class="ac-top-chip ac-end" id="btn-ac-end">종료</button>' +
    '</div>' +
    '<div class="ac-main">' +
      '<section class="ac-rank-card">' +
        '<div class="ac-card-head">' +
          '<h3>🏆 전체 순위 (1~' + Math.max(1, count) + '위)</h3>' +
          '<div class="ac-legend"><span class="ac-lg safe"><i></i> 비밀 굴</span><span class="ac-lg basket"><i></i> 바구니</span></div>' +
        '</div>' +
        '<div class="ac-rank-scroll" id="ac-rank-scroll"><ol class="ac-rank-list" id="ac-rank-list">' + acornRankListHTML(room) + '</ol></div>' +
      '</section>' +
      '<section class="ac-feed-card">' +
        '<div class="ac-card-head"><h3>📜 실시간 아이템 기록 (최신순)</h3><span class="ac-feed-dir">방금 일어남 ↑</span></div>' +
        '<div class="ac-feed-list" id="ac-feed-list">' + acornFeedHTML(room) + '</div>' +
        '<div class="ac-feed-note">※ 최근 20건만 유지 · 최신 사건이 맨 위에 팝인</div>' +
      '</section>' +
    '</div>' +
    '</div>';
}
function syncAcornSoundBtn(root) {
  const btn = (root || document).querySelector('#btn-ac-sound');
  if (!btn) return;
  const on = audio.isEnabled();
  btn.textContent = on ? '🔊' : '🔇';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = on ? '배경음악 끄기' : '배경음악 켜기';
}
/* v3.6.0: 교사 도토리 보드 상단 여백 — sticky 상단 바 높이를 재서 보드가 그 아래에 딱 맞게 시작하게 해요 (1위 가림 방지) */
function acornSyncTopbarHeight() {
  try {
    const tb = document.querySelector('.topbar');
    const h = (tb && tb.offsetHeight) ? tb.offsetHeight : 66;
    document.documentElement.style.setProperty('--ac-tb-h', h + 'px');
    document.body.style.setProperty('--ac-tb-h', h + 'px');
  } catch (e) {}
}
let acornTbBound = false;
function acornBindTopbarSync() {
  acornSyncTopbarHeight();
  if (acornTbBound) return;
  acornTbBound = true;
  window.addEventListener('resize', acornSyncTopbarHeight);
  window.addEventListener('orientationchange', acornSyncTopbarHeight);
}
function renderTeacherAcorn(room) {
  const root = $('#teacher-root');
  if (!root) return;
  acornBindTopbarSync();
  root.innerHTML = '<div class="stage ac-stage-teacher" id="ac-teacher">' + acornBoardHTML(room) + '</div>';
  const endBtn = root.querySelector('#btn-ac-end');
  if (endBtn) endBtn.addEventListener('click', async function () {
    const ok = await confirmDialog({ title: '도토리 대작전을 끝낼까요?', message: '지금 끝내면 바로 최종 결과(시상식)로 넘어가요.', okText: '게임 끝내기', cancelText: '계속하기' });
    if (ok) finishAcornGame('teacher');
  });
  const sndBtn = root.querySelector('#btn-ac-sound');
  if (sndBtn) sndBtn.addEventListener('click', function () { toggleBgm(); syncAcornSoundBtn(root); });
  syncAcornSoundBtn(root);
  patchAcornTeacher(room);
  ensureTeacherTimer();
}
function patchAcornTeacher(room) {
  const root = $('#teacher-root');
  if (!root || !root.querySelector('#ac-board')) return;
  const meta = room.meta || {};
  const now = Date.now();
  $$('[data-ac-timer]', root).forEach(function (el) { el.textContent = acornFmtClock(Math.max(0, (Number(meta.gameEndsAt) || 0) - now)); });
  const countEl = root.querySelector('[data-ac-count]');
  if (countEl) countEl.textContent = String(Object.keys(room.players || {}).length);
  const pinEl = root.querySelector('[data-ac-pin]');
  if (pinEl) pinEl.textContent = String(meta.pin || T.pin || '');
  const scroll = root.querySelector('#ac-rank-scroll');
  const list = root.querySelector('#ac-rank-list');
  if (list) {
    const top = scroll ? scroll.scrollTop : 0;
    list.innerHTML = acornRankListHTML(room);
    if (scroll) scroll.scrollTop = top;
  }
  const feed = root.querySelector('#ac-feed-list');
  if (feed) feed.innerHTML = acornFeedHTML(room);
  syncAcornSoundBtn(root);
}
function acornTeacherTick(room) {
  const meta = room.meta || {};
  if (meta.state !== 'question') return;
  const now = Date.now();
  const root = $('#teacher-root');
  if (root) $$('[data-ac-timer]', root).forEach(function (el) { el.textContent = acornFmtClock(Math.max(0, (Number(meta.gameEndsAt) || 0) - now)); });
  const sec = Math.floor(now / 1000);
  if (T.acornLastSec !== sec) {
    T.acornLastSec = sec;
    // 은신 남은 시간 등 1초마다 바뀌는 표시 갱신
    const list = root ? root.querySelector('#ac-rank-list') : null;
    if (list) {
      const scroll = root.querySelector('#ac-rank-scroll');
      const top = scroll ? scroll.scrollTop : 0;
      list.innerHTML = acornRankListHTML(room);
      if (scroll) scroll.scrollTop = top;
    }
  }
  if (Number(meta.gameEndsAt) && now >= Number(meta.gameEndsAt)) finishAcornGame('time');
}

/* ── 최종 결과 블록 (시상식 위에 얹는 도토리 순위) ── */
function acornResultBlockHTML(room) {
  const rows = acornRankRows(room).slice(0, 5);
  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const items = rows.map(function (r, i) {
    return '<li class="ac-res-row r' + (i + 1) + '">' +
      '<span class="ac-res-medal">' + medals[i] + '</span>' +
      avatarNameHTML(r.avatar, r.name, 28, 'av-face') +
      '<b class="ac-res-name">' + esc(r.name) + '</b>' +
      '<span class="ac-res-nums">🌰 ' + fmtNum(r.basket) + ' · 🔒 ' + fmtNum(r.safe) + '</span>' +
      '<span class="ac-res-total">' + fmtNum(r.total) + ' 도토리</span>' +
      '</li>';
  }).join('');
  return '<div class="card ac-result-top" id="ac-result-top">' +
    '<div class="card-head-row"><span class="card-label">🌰 도토리 최종 순위</span><span class="pill-soft">🥇 최종 점수 = 🌰 바구니 + 🔒 비밀 굴 · ' + (Number(room.meta.gameMinutes) || 0) + '분</span></div>' +
    '<ol class="ac-res-list">' + (items || '<li class="muted">참가자가 없어요</li>') + '</ol>' +
    '</div>';
}

/* ═════════════════════ 학생 화면 ═════════════════════ */
function isAcornActive() {
  return !!(S.acorn && S.room && isAcornRoom(S.room) && S.room.meta && S.room.meta.state === 'question' && currentScreen === 'student' && S.phase === 'in');
}
function acornMe(room) {
  const ac = S.acorn;
  if (ac && ac.writeBlocked && ac.localMe) return acornNormalizeState(ac.localMe);
  return acornStateOf(room, S.playerId);
}
function acornSlotsHTML(me, now) {
  const slots = [];
  for (let i = 0; i < AC_SLOT_MAX; i++) {
    if (i < me.shield) slots.push('<span class="ac-slot on shield" data-ac-slot="shield" title="대나무 방패 — 다음 공격 1회 자동 차단">🛡️</span>');
    else if (i < me.shield + me.trap) slots.push('<span class="ac-slot on trap" data-ac-slot="trap" title="밤송이 함정 — 털러 오면 역공 -100">🪤</span>');
    else slots.push('<span class="ac-slot" data-ac-slot="empty">＋</span>');
  }
  const cloakOn = me.cloakUntil > now;
  const cloakSec = cloakOn ? Math.ceil((me.cloakUntil - now) / 1000) : 0;
  const cloverOn = me.cloverLeft > 0;
  return '<div class="ac-slots" data-ac-slots data-ac-shield="' + me.shield + '" data-ac-trap="' + me.trap + '" data-ac-clover-left="' + me.cloverLeft + '">' +
    slots.join('') +
    '<span class="ac-buff cloak' + (cloakOn ? ' on' : '') + '" data-ac-cloak>' + (cloakOn ? ('🍂 은신 ' + cloakSec + 's') : '🍂 —') + '</span>' +
    '<span class="ac-buff clover' + (cloverOn ? ' on' : '') + '" data-ac-clover>' + (cloverOn ? ('🍀 ×2 (' + me.cloverLeft + ')') : '🍀 —') + '</span>' +
    '</div>';
}
function acornHudHTML(room) {
  const me = acornMe(room);
  const rows = acornRankRows(room);
  const myRank = acornRankIndex(rows, S.playerId) + 1;
  let maxTotal = 1;
  rows.forEach(function (r) { if (r.total > maxTotal) maxTotal = r.total; });
  const now = Date.now();
  return '<div class="ac-hud" id="ac-hud">' +
    '<div class="ac-hud-left">' +
      '<div class="ac-hud-bar" aria-hidden="true"><span class="ac-hud-safe" data-ac-safe-bar style="width:' + Math.round(me.safe / maxTotal * 100) + '%"></span><span class="ac-hud-basket" data-ac-basket-bar style="width:' + Math.round(me.basket / maxTotal * 100) + '%"></span></div>' +
      '<div class="ac-hud-nums"><span class="ac-n-safe">🔒 비밀 굴 <b data-ac-my-safe>' + fmtNum(me.safe) + '</b></span><span class="ac-n-basket">🌰 바구니 <b data-ac-my-basket>' + fmtNum(me.basket) + '</b></span></div>' +
    '</div>' +
    '<div class="ac-hud-right">' + acornSlotsHTML(me, now) + '</div>' +
    '<span class="ac-hud-rank">🏅 <b data-ac-my-rank>' + (myRank > 0 ? myRank : '-') + '</b>위 / <b data-ac-n>' + rows.length + '</b>명</span>' +
    '</div>';
}
function acornQuestionHTML(room, q, qn) {
  const ac = S.acorn;
  const me = acornMe(room);
  const remain = Math.max(0, (Number(room.meta.gameEndsAt) || 0) - Date.now());
  const d = getStudentDraft(ac.qn, q);
  const opt = studentAnswerOpts(q, null, d);
  return '<div class="student-stage ac-stage" id="ac-student" data-ac-phase="question">' +
    '<div class="ac-top">' +
      '<span class="ac-top-pill mode">🌰 숲속 도토리 대작전</span>' +
      '<span class="ac-top-pill timer">⏱ <b data-ac-timer>' + acornFmtClock(remain) + '</b></span>' +
      '<span class="ac-top-pill total">🌰 <b data-ac-my-total>' + fmtNum(me.basket + me.safe) + '</b></span>' +
    '</div>' +
    acornHudHTML(room) +
    '<div class="ac-qbar"><span class="ac-qnum">문제 <b data-ac-qn>' + (ac.qn + 1) + '</b></span>' + typePillHTML(q) +
      '<span class="ac-stat">정답 <b data-ac-correct>' + fmtNum(ac.correct || 0) + '</b> · 오답 <b data-ac-wrong>' + (ac.wrong || 0) + '</b></span></div>' +
    timerHTML() +
    questionCardHTML(q, true) +
    '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, opt) + '</div>' +
    '<div id="stu-status"><div class="wait-banner">' + studentAnswerHint(q) + ' · 정답을 맞히면 도토리 주머니 3개가 나와요!</div></div>' +
    '</div>';
}
function acornPickHTML(room, ac) {
  const me = acornMe(room);
  const remain = Math.max(0, (Number(room.meta.gameEndsAt) || 0) - Date.now());
  const pouches = [0, 1, 2].map(function (i) {
    return '<button type="button" class="ac-pouch" data-ac-pouch="' + i + '" aria-label="도토리 주머니 ' + (i + 1) + '">' +
      '<span class="ac-pouch-emoji" data-ac-pouch-emoji>❓</span>' +
      '<span class="ac-pouch-item" data-ac-pouch-item></span>' +
      '<span class="ac-pouch-label">주머니 ' + (i + 1) + '</span>' +
      '</button>';
  }).join('');
  return '<div class="student-stage ac-stage ac-pick-stage" id="ac-student" data-ac-phase="pick">' +
    '<div class="ac-top">' +
      '<span class="ac-top-pill mode">🌰 숲속 도토리 대작전</span>' +
      '<span class="ac-top-pill timer">⏱ <b data-ac-timer>' + acornFmtClock(remain) + '</b></span>' +
      '<span class="ac-top-pill total">🌰 <b data-ac-my-total>' + fmtNum(me.basket + me.safe) + '</b></span>' +
    '</div>' +
    '<div class="ac-pick-overlay" id="ac-pick" data-phase="pick" data-peek="0">' +
      '<div class="ac-pick-card">' +
        '<div class="ac-pick-badge">✅ 정답!</div>' +
        '<h2 class="ac-pick-title">도토리 주머니 <b>3개</b> 중 하나를 고르세요!</h2>' +
        '<p class="ac-pick-sub"><b data-ac-pick-count>3</b>초 안에 고르지 않으면 자동으로 열려요</p>' +
        '<div class="ac-pouches">' + pouches + '</div>' +
        '<div class="ac-pick-bar"><span class="ac-pick-bar-fill" data-ac-pick-bar></span></div>' +
      '</div>' +
    '</div>' +
    '</div>';
}
function acornRevealHTML(room, ac) {
  const res = ac.lastResult || { item: acornItemById(ac.pouches[ac.pickedIdx]) || ACORN_ITEMS[0], result: { detail: '', sub: '', tone: 'neutral' } };
  const item = res.item;
  const picked = ac.pickedIdx;
  const me = res.selfAfter ? acornNormalizeState(res.selfAfter) : acornMe(room);
  const remain = Math.max(0, (Number(room.meta.gameEndsAt) || 0) - Date.now());
  const pouch = function (i) {
    const it = acornItemById(ac.pouches[i]) || ACORN_ITEMS[0];
    const cls = 'ac-pouch open' + (i === picked ? ' picked' : ' peek');
    return '<div class="' + cls + '" data-ac-pouch="' + i + '" data-ac-item="' + it.id + '">' +
      '<span class="ac-pouch-emoji" data-ac-pouch-emoji>' + it.emoji + '</span>' +
      '<span class="ac-pouch-item" data-ac-pouch-item>' + esc(it.name) + '</span>' +
      '<span class="ac-pouch-label">' + (i === picked ? '내가 고른 주머니' : '다른 주머니') + '</span>' +
      '</div>';
  };
  return '<div class="student-stage ac-stage ac-pick-stage" id="ac-student" data-ac-phase="reveal">' +
    '<div class="ac-top">' +
      '<span class="ac-top-pill mode">🌰 숲속 도토리 대작전</span>' +
      '<span class="ac-top-pill timer">⏱ <b data-ac-timer>' + acornFmtClock(remain) + '</b></span>' +
      '<span class="ac-top-pill total">🌰 <b data-ac-my-total>' + fmtNum(me.basket + me.safe) + '</b></span>' +
    '</div>' +
    '<div class="ac-pick-overlay" id="ac-pick" data-phase="reveal" data-picked="' + picked + '" data-peek="1">' +
      '<div class="ac-pick-card">' +
        '<div class="ac-pick-badge ok">🎉 ' + esc(item.emoji + ' ' + item.name) + '</div>' +
        '<div class="ac-pouches">' + pouch(0) + pouch(1) + pouch(2) + '</div>' +
        '<div class="ac-result-card tone-' + esc(res.result.tone) + '" id="ac-result-card" data-ac-result="' + esc(item.id) + '" data-tone="' + esc(res.result.tone) + '">' +
          '<span class="ac-result-emoji" aria-hidden="true">' + item.emoji + '</span>' +
          '<div class="ac-result-body">' +
            '<b class="ac-result-name">' + esc(item.name) + '</b>' +
            '<div class="ac-result-detail" data-ac-result-detail>' + esc(res.result.detail || item.desc) + '</div>' +
            (res.result.sub ? '<div class="ac-result-sub">' + esc(res.result.sub) + '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="ac-pick-hint" data-ac-peek-hint>다른 주머니도 살짝 보기… (0.7초)</div>' +
        '<div class="ac-pick-next">곧 다음 문제로 이어져요 →</div>' +
      '</div>' +
    '</div>' +
    '</div>';
}
function acornEndedHTML(room) {
  const ac = S.acorn;
  const me = acornMe(room);
  const rows = acornRankRows(room);
  const myRank = acornRankIndex(rows, S.playerId) + 1;
  return '<div class="student-stage ac-stage ac-ended-stage" id="ac-student" data-ac-phase="ended">' +
    '<div class="ac-ended-card">' +
      '<div class="ac-ended-emoji" aria-hidden="true">⏰</div>' +
      '<h2>시간 종료!</h2>' +
      '<p class="ac-ended-sub">선생님이 결과를 열면 순위가 나타나요. 잠깐만 기다려 주세요!</p>' +
      '<div class="ac-ended-totals"><span>🌰 바구니 <b>' + fmtNum(me.basket) + '</b></span><span>🔒 비밀 굴 <b>' + fmtNum(me.safe) + '</b></span><span>합계 <b>' + fmtNum(me.basket + me.safe) + '</b> 도토리</span></div>' +
      (myRank > 0 ? '<div class="ac-ended-rank">현재 <b>' + myRank + '위</b> / ' + rows.length + '명</div>' : '') +
      '<div class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></div>' +
    '</div>' +
    '</div>';
}
function acornPatchHud(room) {
  const root = $('#student-root');
  const ac = S.acorn;
  if (!root || !ac || !room || !room.meta) return;
  const me = acornMe(room);
  const rows = acornRankRows(room);
  const myRank = acornRankIndex(rows, S.playerId) + 1;
  let maxTotal = 1;
  rows.forEach(function (r) { if (r.total > maxTotal) maxTotal = r.total; });
  const now = Date.now();
  const remain = Math.max(0, (Number(room.meta.gameEndsAt) || 0) - now);
  const setText = function (sel, txt) { root.querySelectorAll(sel).forEach(function (el) { el.textContent = txt; }); };
  setText('[data-ac-my-total]', fmtNum(me.basket + me.safe));
  setText('[data-ac-my-basket]', fmtNum(me.basket));
  setText('[data-ac-my-safe]', fmtNum(me.safe));
  setText('[data-ac-my-rank]', myRank > 0 ? String(myRank) : '-');
  setText('[data-ac-n]', String(rows.length));
  setText('[data-ac-timer]', acornFmtClock(remain));
  setText('[data-ac-correct]', fmtNum(ac.correct || 0));
  setText('[data-ac-wrong]', String(ac.wrong || 0));
  const sb = root.querySelector('[data-ac-safe-bar]');
  if (sb) sb.style.width = Math.round(me.safe / maxTotal * 100) + '%';
  const bb = root.querySelector('[data-ac-basket-bar]');
  if (bb) bb.style.width = Math.round(me.basket / maxTotal * 100) + '%';
  const slots = root.querySelector('[data-ac-slots]');
  if (slots) slots.outerHTML = acornSlotsHTML(me, now);
}
function acornUpdateSlotsOnly(room) {
  const root = $('#student-root');
  if (!root || !S.acorn) return;
  const slots = root.querySelector('[data-ac-slots]');
  if (slots) slots.outerHTML = acornSlotsHTML(acornMe(room), Date.now());
}

/* ── 학생: 타이머·문제 진행 ── */
function stopAcornTimer() { const ac = S.acorn; if (ac && ac.timerId) { clearInterval(ac.timerId); ac.timerId = null; } }
function acornTeardown() {
  const ac = S.acorn;
  if (ac) {
    ['timerId', 'pendingTimer', 'pickTimer', 'peekTimer', 'resultTimer'].forEach(function (k) {
      if (!ac[k]) return;
      try { if (k === 'timerId' || k === 'pickTimer') clearInterval(ac[k]); else clearTimeout(ac[k]); } catch (e) {}
      ac[k] = null;
    });
  }
  S.acorn = null;
}
function acornNextQuestion(room) {
  const ac = S.acorn;
  if (!ac || !isAcornRoom(room) || !room.meta || room.meta.state !== 'question') return;
  if (ac.timerId) { clearInterval(ac.timerId); ac.timerId = null; }
  if (ac.pendingTimer) { clearTimeout(ac.pendingTimer); ac.pendingTimer = null; }
  if (ac.pickTimer) { clearInterval(ac.pickTimer); ac.pickTimer = null; }
  ac.phase = 'question';
  ac.qn += 1;
  ac.lastTickSec = null;
  ac.lastCloakSec = null;
  const q = quizQuestionAt(room, ac.qn, S.playerId); // v3.7.0: 학생별 셔플 문제 순서(다시 입장해도 같은 pid → 같은 순서)
  if (!q) { ac.phase = 'idle'; return; }
  ac.q = q;
  ac.qShownAt = Date.now();
  ac.qEndsAt = ac.qShownAt + (Number(q.timeLimit) || 30) * 1000;
  // v3.1.0 연습장 규칙과 동일하게 다음 문제로 넘어가면 연습장을 비우고 닫아요
  if (typeof scratchReset === 'function') scratchReset(true);
  const root = $('#student-root');
  if (!root) return;
  try {
    root.innerHTML = acornQuestionHTML(room, q, ac.qn);
    bindBrokenImages(root);
    drawMatchLines(root);
    updateTimerUI(root, Math.max(0, ac.qEndsAt - Date.now()), Math.max(1, (Number(q.timeLimit) || 30) * 1000));
  } catch (e) {
    console.warn('도토리 문제 화면 오류', e);
    return;
  }
  ac.timerId = setInterval(acornTick, 100);
  audio.sfx('pop');
}
function acornTick() {
  const ac = S.acorn;
  if (!ac || !isAcornActive()) { if (ac && ac.timerId) { clearInterval(ac.timerId); ac.timerId = null; } return; }
  if (ac.phase !== 'question' || !ac.q) return;
  const room = S.room;
  const meta = room.meta || {};
  const now = Date.now();
  const remainGame = (Number(meta.gameEndsAt) || 0) - now;
  const root = $('#student-root');
  if (root) {
    const t = root.querySelector('[data-ac-timer]');
    if (t) t.textContent = acornFmtClock(Math.max(0, remainGame));
  }
  if (Number(meta.gameEndsAt) && remainGame <= 0) { acornLocalTimeUp(room); return; }
  const limitMs = Math.max(1, (Number(ac.q.timeLimit) || 30) * 1000);
  const remain = ac.qEndsAt - now;
  updateTimerUI(root, remain, limitMs);
  const sec = Math.ceil(Math.max(0, remain) / 1000);
  if (sec <= 5 && sec > 0 && sec !== ac.lastTickSec) { ac.lastTickSec = sec; audio.sfx('tick'); }
  const me = acornMe(room);
  const cloakSec = me.cloakUntil > now ? Math.ceil((me.cloakUntil - now) / 1000) : 0;
  if (cloakSec !== ac.lastCloakSec) { ac.lastCloakSec = cloakSec; acornUpdateSlotsOnly(room); }
  if (remain <= 0) acornTimeout();
}
function acornLocalTimeUp(room) {
  const ac = S.acorn;
  if (!ac || ac.phase === 'ended') return;
  acornTeardownTimersOnly(ac);
  ac.phase = 'ended';
  const root = $('#student-root');
  if (root) root.innerHTML = acornEndedHTML(room || S.room);
}
function acornTeardownTimersOnly(ac) {
  if (!ac) return;
  ['timerId', 'pendingTimer', 'pickTimer', 'peekTimer', 'resultTimer'].forEach(function (k) {
    if (!ac[k]) return;
    try { if (k === 'timerId' || k === 'pickTimer') clearInterval(ac[k]); else clearTimeout(ac[k]); } catch (e) {}
    ac[k] = null;
  });
}
function acornSubmitPayload(payload) {
  const ac = S.acorn;
  if (!isAcornActive() || !ac || ac.phase !== 'question' || !ac.q || !payload) return;
  if (Date.now() >= ac.qEndsAt) { acornTimeout(); return; }
  acornFinishAnswer(payload, false);
}
function acornHandleSubmit() {
  const ac = S.acorn;
  if (!isAcornActive() || !ac || ac.phase !== 'question' || !ac.q) return;
  const d = getStudentDraft(ac.qn, ac.q);
  const payload = buildAnswerPayload(ac.q, d, $('#student-root'));
  if (!payload) return;
  acornSubmitPayload(payload);
}
function acornMatchClick(leftIdx, rightIdx) {
  const ac = S.acorn;
  if (!isAcornActive() || !ac || ac.phase !== 'question' || !ac.q || ac.q.type !== 'match') return;
  const d = getStudentDraft(ac.qn, ac.q);
  applyMatchPick(d, ac.q, leftIdx, rightIdx);
  acornRefreshAnswerArea();
}
function acornOrderClick(idx) {
  const ac = S.acorn;
  if (!isAcornActive() || !ac || ac.phase !== 'question' || !ac.q || ac.q.type !== 'order') return;
  const d = getStudentDraft(ac.qn, ac.q);
  d.order = toggleSequence(d.order, idx);
  acornRefreshAnswerArea();
}
function acornRefreshAnswerArea() {
  const ac = S.acorn;
  const root = $('#student-root');
  if (!ac || !root || !ac.q) return;
  const area = root.querySelector('#answer-area');
  if (!area) return;
  const d = getStudentDraft(ac.qn, ac.q);
  area.innerHTML = answerAreaHTML(ac.q, studentAnswerOpts(ac.q, null, d));
  drawMatchLines(root);
}
function acornTimeout() {
  const ac = S.acorn;
  if (!ac || ac.phase !== 'question' || !ac.q) return;
  acornFinishAnswer({}, true);
}
function acornFinishAnswer(payload, isTimeout) {
  const ac = S.acorn;
  if (!ac || ac.phase !== 'question' || !ac.q) return;
  if (ac.timerId) { clearInterval(ac.timerId); ac.timerId = null; }
  const q = ac.q;
  const ans = isTimeout ? {} : payload;
  const detail = gradeDetail(q, ans);
  const correct = !!detail.correct;
  const root = $('#student-root');
  if (root) root.querySelectorAll('.answer-tile[data-choice], #answer-area button, #answer-area input').forEach(function (el) { el.disabled = true; });
  if (correct) {
    acornBeginPick(S.room);
    return;
  }
  ac.phase = 'flash';
  ac.wrong = (ac.wrong || 0) + 1;
  audio.sfx('wrong');
  if (isTimeout) answerFlash(false, '시간 초과! 정답: ' + correctAnswerLabel(q));
  else answerFlash(false, '정답: ' + correctAnswerLabel(q));
  acornPatchHud(S.room);
  ac.pendingTimer = setTimeout(function () {
    ac.pendingTimer = null;
    if (S.acorn !== ac || !isAcornActive()) return;
    const r = S.room;
    if (Number(r.meta.gameEndsAt || 0) && Date.now() >= Number(r.meta.gameEndsAt)) { acornLocalTimeUp(r); return; }
    acornNextQuestion(r);
  }, AC_WRONG_MS);
}

/* ── 주머니 3개 블라인드 선택 ── */
function acornBeginPick(room) {
  const ac = S.acorn;
  if (!ac || ac.phase !== 'question') return;
  ac.phase = 'pick';
  ac.pickedIdx = -1;
  ac.lastResult = null;
  ac.correct = (ac.correct || 0) + 1;
  const tier = acornTierOf(room, S.playerId);
  ac.tier = tier;
  ac.pouches = acornRollThree(tier);
  ac.pickDeadline = Date.now() + AC_PICK_MS;
  const root = $('#student-root');
  if (!root) return;
  root.innerHTML = acornPickHTML(room, ac);
  audio.sfx('correct');
  root.querySelectorAll('[data-ac-pouch]').forEach(function (btn) {
    btn.addEventListener('click', function () { acornPickPouch(Number(btn.dataset.acPouch), false); });
  });
  if (ac.pickTimer) clearInterval(ac.pickTimer);
  ac.pickTimer = setInterval(function () {
    const r = $('#student-root');
    if (!S.acorn || S.acorn !== ac || ac.phase !== 'pick') { clearInterval(ac.pickTimer); ac.pickTimer = null; return; }
    const remain = ac.pickDeadline - Date.now();
    if (r) {
      const cnt = r.querySelector('[data-ac-pick-count]');
      if (cnt) cnt.textContent = String(Math.max(0, Math.ceil(remain / 1000)));
      const bar = r.querySelector('[data-ac-pick-bar]');
      if (bar) bar.style.transform = 'scaleX(' + clamp(remain / AC_PICK_MS, 0, 1).toFixed(3) + ')';
    }
    // 게임 시간 종료가 더 먼저면 종료
    const meta = (S.room && S.room.meta) || {};
    if (Number(meta.gameEndsAt) && Date.now() >= Number(meta.gameEndsAt)) { acornLocalTimeUp(S.room); return; }
    if (remain <= 0) acornPickPouch(Math.floor(Math.random() * 3), true);
  }, 50);
}
function acornPickPouch(idx, auto) {
  const ac = S.acorn;
  if (!ac || ac.phase !== 'pick' || ac.pickedIdx >= 0 || !isAcornActive()) return;
  let pick = Number(idx);
  if (!(pick >= 0 && pick <= 2)) pick = Math.floor(Math.random() * 3);
  ac.pickedIdx = pick;
  ac.autoPicked = !!auto;
  ac.phase = 'reveal';
  if (ac.pickTimer) { clearInterval(ac.pickTimer); ac.pickTimer = null; }
  (async function () {
    const itemId = ac.pouches[pick];
    const now = Date.now();
    let fresh = S.room;
    try { const got = await adapter.get(S.pin); if (got && got.players) fresh = got; } catch (e) {}
    let res = null;
    try { res = acornApplyItem({ room: fresh, pid: S.playerId, itemId: itemId, now: now, tier: ac.tier }); } catch (e) { console.warn('도토리 아이템 적용 오류', e); }
    if (!res) {
      res = { item: acornItemById(itemId) || ACORN_ITEMS[0], writes: [], events: [], result: { emoji: '🌰', name: '도토리', detail: '', sub: '', tone: 'neutral' }, selfAfter: acornMe(fresh) };
    }
    ac.lastResult = res;
    if (S.acorn !== ac) return;
    const root = $('#student-root');
    if (root) {
      root.innerHTML = acornRevealHTML(fresh, ac);
      audio.sfx('chime');
    }
    acornCommitResult(res);
    // 0.7초 살짝 공개 → 나머지 2개 다시 닫기 → 결과 읽고 다음 문제
    ac.peekTimer = setTimeout(function () {
      ac.peekTimer = null;
      if (S.acorn !== ac) return;
      const r = $('#student-root');
      const ov = r ? r.querySelector('#ac-pick') : document.querySelector('#ac-pick');
      if (ov) ov.dataset.peek = '0';
      document.querySelectorAll('#ac-pick .ac-pouch.peek').forEach(function (p) {
        p.classList.remove('open');
        p.classList.remove('peek');
        p.classList.add('closed');
        const em = p.querySelector('[data-ac-pouch-emoji]'); if (em) em.textContent = '❓';
        const it = p.querySelector('[data-ac-pouch-item]'); if (it) it.textContent = '';
      });
      const hint = document.querySelector('[data-ac-peek-hint]');
      if (hint) hint.textContent = '다른 주머니는 다시 닫혔어요!';
    }, AC_PEEK_MS);
    ac.resultTimer = setTimeout(function () {
      ac.resultTimer = null;
      if (S.acorn !== ac || ac.phase !== 'reveal') return;
      const r = S.room;
      if (!r || !r.meta) return;
      if (Number(r.meta.gameEndsAt || 0) && Date.now() >= Number(r.meta.gameEndsAt)) { acornLocalTimeUp(r); return; }
      acornNextQuestion(r);
    }, AC_PEEK_MS + AC_RESULT_MS);
  })().catch(function (e) { console.warn('도토리 주머니 처리 오류', e); });
}

/* ── 서버에 반영 + 기록(최신 20건 유지) ── */
async function acornCommitResult(res) {
  if (!res) return;
  const pin = S.pin;
  try {
    for (let i = 0; i < res.writes.length; i++) {
      await adapter.set(pin, 'players/' + res.writes[i].pid + '/acorn', res.writes[i].acorn);
    }
    for (let i = 0; i < res.events.length; i++) {
      const ev = res.events[i];
      await adapter.push(pin, 'acornFeed', { ts: ev.ts, kind: ev.kind, icon: ev.icon, text: ev.text });
    }
    await acornTrimFeed(pin);
  } catch (err) {
    acornWriteFailed(err, res);
  }
}
async function acornTrimFeed(pin) {
  let room = null;
  try { room = await adapter.get(pin); } catch (e) { return; }
  const feed = (room && room.acornFeed) || {};
  const keys = Object.keys(feed).map(function (k) { return { k: k, ts: Number(feed[k] && feed[k].ts) || 0 }; });
  if (keys.length <= AC_FEED_MAX) return;
  keys.sort(function (a, b) { return (b.ts - a.ts) || (a.k < b.k ? 1 : -1); });
  const extra = keys.slice(AC_FEED_MAX);
  for (let i = 0; i < extra.length; i++) {
    try { await adapter.remove(pin, 'acornFeed/' + extra[i].k); } catch (e) {}
  }
}
function acornWriteFailed(err, res) {
  console.warn('도토리 기록을 저장하지 못했어요 (Firebase 규칙 확인)', err);
  const ac = S.acorn;
  if (ac) {
    ac.writeBlocked = true;
    if (res && res.selfAfter) ac.localMe = acornNormalizeState(res.selfAfter);
    if (!ac.writeWarned) {
      ac.writeWarned = true;
      const msg = isPermissionDeniedError(err)
        ? '⚠️ 실시간 저장이 막혀 있어요 (Firebase 규칙에 acorn 추가 필요). 이 기기에서만 계속 진행돼요.'
        : '⚠️ 도토리 기록을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
      try { toast(msg, 5200); } catch (e) {}
    }
    const notice = document.querySelector('#ac-student .ac-warn');
    if (!notice && res) {
      const root = $('#student-root');
      if (root) {
        const p = document.createElement('div');
        p.className = 'ac-warn';
        p.setAttribute('role', 'status');
        p.textContent = '⚠️ 실시간 저장이 막혀 이 기기에서만 기록 중이에요';
        root.appendChild(p);
      }
    }
  }
}

/* ── 교사 방 상태가 바뀔 때 학생 화면 분기 ── */
function handleStudentAcorn(room) {
  const meta = (room && room.meta) || {};
  const st = meta.state;
  if (st === 'lobby') {
    if (S.acorn) acornTeardown();
    if (S.viewKey !== 'ac-lobby') { S.viewKey = 'ac-lobby'; renderStudentView(room, 'lobby', 0); }
    else {
      const el = $('#student-root').querySelector('[data-stu-players]');
      if (el) el.textContent = String(Object.keys(room.players || {}).length);
    }
    return;
  }
  if (st === 'podium') {
    if (S.acorn) acornTeardown();
    const key = 'ac-podium:' + acornStartKey(room);
    if (S.viewKey !== key) { S.viewKey = key; renderAcornFinal(room); }
    return;
  }
  if (st !== 'question') return;
  let ac = S.acorn;
  const key = acornStartKey(room);
  if (!ac || ac.startKey !== key) {
    if (ac) acornTeardown();
    ac = S.acorn = {
      startKey: key, qn: -1, phase: 'idle', timerId: null, pendingTimer: null, pickTimer: null, peekTimer: null, resultTimer: null,
      q: null, qShownAt: 0, qEndsAt: 0, lastTickSec: null, lastCloakSec: null,
      correct: 0, wrong: 0, pickedIdx: -1, pouches: [], tier: null, lastResult: null,
      writeBlocked: false, writeWarned: false, localMe: null, autoPicked: false,
    };
    S.viewKey = 'ac-game';
    acornNextQuestion(room);
    return;
  }
  // 같은 게임 진행 중 — 화면은 유지하고 HUD만 조용히 최신으로
  if (ac.phase === 'question') {
    acornPatchHud(room);
    if (Number(meta.gameEndsAt) && Date.now() >= Number(meta.gameEndsAt)) acornLocalTimeUp(room);
  } else if (ac.phase === 'pick' || ac.phase === 'reveal' || ac.phase === 'flash') {
    acornPatchHud(room);
  }
}
function renderAcornFinal(room) {
  const root = $('#student-root');
  if (!root) return;
  root.innerHTML = studentFinalHTML(room);
  bindBrokenImages(root);
  const key = acornStartKey(room);
  if (S.acornFinalKey !== key) {
    S.acornFinalKey = key;
    audio.sfx('podium');
    const rows = acornRankRows(room);
    const myIdx = acornRankIndex(rows, S.playerId);
    if (myIdx >= 0 && myIdx < 3) launchConfetti();
  }
}
function stopStudentAcorn() {
  acornTeardown();
  S.acornFinalKey = null;
}

/* ═════════════════════ 모드 선택 · 시간 카드 (교사 픽커) ═════════════════════ */
function acornTimeCardHTML() {
  const mins = (typeof clampGameMinutes === 'function') ? clampGameMinutes(T.gameMinutes || loadGameMinutes()) : 5;
  const presets = [3, 5, 7, 10].map(function (m) {
    const on = m === mins;
    return '<button type="button" class="rc-time-preset ac-time-preset' + (on ? ' active' : '') + '" data-ac-min="' + m + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + m + '분</button>';
  }).join('');
  return '<div class="card picker-time-card ac-time-card" id="ac-time-card">' +
    '<div class="card-head"><h3>② 게임 제한시간</h3><span class="hint">3~10분 · 시간이 끝나면 시상식으로 이어져요</span></div>' +
    '<div class="rc-time-presets ac-time-presets" role="group" aria-label="도토리 대작전 제한시간 빠른 선택">' + presets + '</div>' +
    '<div class="rc-time-custom">' +
    '<input type="range" id="ac-time-range" min="3" max="10" step="1" value="' + mins + '" aria-label="도토리 대작전 제한시간 분 슬라이더">' +
    '<label class="rc-time-num-wrap">직접 지정 <input type="number" id="ac-time-num" class="input rc-time-num" min="3" max="10" step="1" inputmode="numeric" value="' + mins + '" aria-label="도토리 대작전 제한시간 직접 입력 (3~10분)">분</label>' +
    '</div>' +
    '<div class="rc-time-summary" id="ac-time-summary">' + esc(acornTimeSummary(mins)) + '</div>' +
    '<p class="helper">정답을 맞히면 <b>도토리 주머니 3개</b> 중 하나를 골라요. <b>🌰 바구니</b>는 뺏길 수 있고 <b>🔒 비밀 굴</b>은 영구히 안전해요!</p>' +
    '</div>';
}
function acornTimeSummary(min) {
  const m = clampGameMinutes(min);
  return m + '분 동안 연속으로 퀴즈를 풀어요 · 정답마다 도토리 주머니 3개! · 최종 점수 = 🌰 바구니 + 🔒 비밀 굴';
}
function bindAcornTimeControls() {
  const card = $('#ac-time-card');
  if (!card) return;
  const apply = function (v, fromEl) {
    const mins = clampGameMinutes(v);
    T.gameMinutes = mins;
    saveGameMinutes(mins);
    const range = $('#ac-time-range'), num = $('#ac-time-num');
    if (range && range.value !== String(mins)) range.value = String(mins);
    if (num && fromEl !== num) num.value = String(mins);
    const sum = $('#ac-time-summary'); if (sum) sum.textContent = acornTimeSummary(mins);
    $$('[data-ac-min]', card).forEach(function (b) {
      const on = Number(b.dataset.acMin) === mins;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  T.gameMinutes = clampGameMinutes(T.gameMinutes || loadGameMinutes());
  apply(T.gameMinutes);
  $$('[data-ac-min]', card).forEach(function (b) { b.addEventListener('click', function () { apply(Number(b.dataset.acMin)); audio.sfx('pop'); }); });
  const range = $('#ac-time-range');
  if (range) range.addEventListener('input', function () { apply(range.value, range); });
  const num = $('#ac-time-num');
  if (num) {
    num.addEventListener('input', function () { const v = Number(num.value); if (v >= CHASE_MIN_MINUTES && v <= CHASE_MAX_MINUTES) apply(v, num); });
    num.addEventListener('change', function () { apply(num.value, num); });
    num.addEventListener('blur', function () { apply(num.value, num); });
  }
}

/* ═════════════════════ 검증·테스트용 공개 ═════════════════════ */
if (window.Quizkiz) {
  window.Quizkiz.ACORN_ITEMS = ACORN_ITEMS;
  window.Quizkiz.ACORN_MODE_ID = ACORN_MODE_ID;
  window.Quizkiz.acornRollItem = acornRollItem;
  window.Quizkiz.acornRollThree = acornRollThree;
  window.Quizkiz.acornTierFor = acornTierFor;
  window.Quizkiz.acornTierOf = acornTierOf;
  window.Quizkiz.acornApplyItem = acornApplyItem;
  window.Quizkiz.acornRankRows = acornRankRows;
  window.Quizkiz.acornTotal = acornTotal;
  window.Quizkiz.acornNormalizeState = acornNormalizeState;
  window.Quizkiz.acornBuffsStr = acornBuffsStr;
  window.Quizkiz.AC_PICK_MS = AC_PICK_MS;
  window.Quizkiz.AC_PEEK_MS = AC_PEEK_MS;
  window.Quizkiz.AC_CLOAK_MS = AC_CLOAK_MS;
  window.Quizkiz.AC_COUNTER = AC_COUNTER;
}
