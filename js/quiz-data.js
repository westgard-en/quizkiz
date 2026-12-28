/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/quiz-data.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 퀴즈 데이터 정규화 · AI 출제 통로 · 붙여넣기/가져오기
   · detectQuestionType · normalizeQuestion / normalizeQuiz · buildActiveQuestions (모든 유형 공통 스키마)
   · buildAiPrompt · extractJsonText · parseAndValidateQuizText · toUniversalQuiz (AI 출제 프롬프트/검증)
   · applyImportedQuiz · openAiPasteModal · applyPastedQuiz · AI 문항 수 입력 UI
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


/* ───────────────────────── 퀴즈 데이터 정규화 ───────────────────────── */
function detectQuestionType(r) {
  const raw = String(r.type != null ? r.type : (r.kind != null ? r.kind : '')).trim().toLowerCase().replace(/\s+/g, '');
  if (raw) {
    let found = null;
    TYPE_ORDER.some(function (t) {
      if (TYPE_ALIASES[t].indexOf(raw) >= 0) { found = t; return true; }
      return false;
    });
    if (found) return found;
    const compact = raw.replace(/[\s_-]/g, '');
    TYPE_ORDER.some(function (t) {
      if (TYPE_ALIASES[t].indexOf(compact) >= 0) { found = t; return true; }
      return false;
    });
    if (found) return found;
  }
  // type 이 없거나 낯선 이름이면 구조로 추측
  if (Array.isArray(r.pairs) || Array.isArray(r.matches)) return 'match';
  if (Array.isArray(r.items) && (Array.isArray(r.answerOrder) || Array.isArray(r.correctOrder) || Array.isArray(r.order))) return 'order';
  if (r.acceptedAnswers != null || r.accept != null || r.correctAnswers != null) {
    const p = String(r.prompt != null ? r.prompt : (r.question != null ? r.question : (r.text || '')));
    return /\*+|[\u3131-\u318E]/.test(p) ? 'blank' : 'short';
  }
  if (typeof r.answer === 'boolean' && r.correctIndex == null && !Array.isArray(r.options)) return 'ox';
  return 'choice';
}

function collectAcceptedAnswers(r) {
  let src = null;
  const keys = ['acceptedAnswers', 'accept', 'correctAnswers', 'answers', 'correctAnswer'];
  for (let i = 0; i < keys.length; i++) {
    if (r[keys[i]] != null) { src = r[keys[i]]; break; }
  }
  if (src == null && typeof r.answer === 'string') src = r.answer;
  if (src == null && typeof r.acceptedAnswer === 'string') src = r.acceptedAnswer;
  let arr = [];
  if (Array.isArray(src)) {
    arr = src.map(function (x) {
      return (x && typeof x === 'object') ? String(x.text != null ? x.text : (x.answer != null ? x.answer : (x.value != null ? x.value : ''))) : x;
    });
  } else if (typeof src === 'string') {
    arr = src.split(/[\n,，、]+/);
  } else if (src != null) {
    arr = [src];
  }
  const out = [];
  const seen = {};
  arr.forEach(function (x) {
    const s = String(x == null ? '' : x).trim();
    if (!s) return;
    const k = normAnswerText(s);
    if (seen[k]) return;
    seen[k] = 1;
    out.push(s);
  });
  return out;
}

function collectMatchPairs(r) {
  const raw = Array.isArray(r.pairs) ? r.pairs
    : (Array.isArray(r.matches) ? r.matches
      : (Array.isArray(r.pairsList) ? r.pairsList
        : (Array.isArray(r.matchPairs) ? r.matchPairs : [])));
  const pairs = [];
  raw.forEach(function (p) {
    if (!p) return;
    let left = '', right = '';
    if (Array.isArray(p)) { left = p[0]; right = p[1]; }
    else if (typeof p === 'object') {
      left = p.left != null ? p.left : (p.l != null ? p.l : (p.from != null ? p.from : (p.term != null ? p.term : p.key)));
      right = p.right != null ? p.right : (p.r != null ? p.r : (p.to != null ? p.to : (p.definition != null ? p.definition : p.value)));
      if (left && typeof left === 'object') left = left.text != null ? left.text : (left.label || '');
      if (right && typeof right === 'object') right = right.text != null ? right.text : (right.label || '');
    }
    left = String(left == null ? '' : left).trim();
    right = String(right == null ? '' : right).trim();
    if (left || right) pairs.push({ left: left, right: right });
  });
  // { left: [...], right: [...] } 형태도 허용
  if (!pairs.length && Array.isArray(r.left) && Array.isArray(r.right)) {
    const m = Math.max(r.left.length, r.right.length);
    for (let i = 0; i < m; i++) {
      const l = String(r.left[i] == null ? '' : r.left[i]).trim();
      const rr = String(r.right[i] == null ? '' : r.right[i]).trim();
      if (l || rr) pairs.push({ left: l, right: rr });
    }
  }
  return pairs.slice(0, 5);
}

function collectOrderItems(r) {
  let raw = Array.isArray(r.items) ? r.items
    : (Array.isArray(r.orderItems) ? r.orderItems
      : (Array.isArray(r.options) ? r.options
        : (Array.isArray(r.choices) ? r.choices : [])));
  return raw.map(function (o) {
    const s = (o && typeof o === 'object') ? (o.text != null ? o.text : (o.label != null ? o.label : '')) : (o == null ? '' : o);
    return String(s).trim();
  }).slice(0, 6);
}

function collectOrderAnswer(r, items) {
  const src = r.answerOrder != null ? r.answerOrder
    : (r.correctOrder != null ? r.correctOrder
      : (r.order != null ? r.order : r.sequence));
  let arr = [];
  if (Array.isArray(src)) arr = src;
  else if (typeof src === 'string') arr = src.split(/[\n,，、→>]+/);
  else if (src != null) arr = [src];
  return arr.map(function (v) {
    if (typeof v === 'number' && Number.isFinite(v)) return Math.floor(v);
    const s = String(v == null ? '' : v).trim();
    if (/^\d+$/.test(s)) return Number(s);
    const f = items.findIndex(function (it) { return normAnswerText(it) === normAnswerText(s); });
    return f;
  }).filter(function (v) { return Number.isInteger(v) && v >= 0 && v < items.length; });
}

function normalizeQuestion(raw, idx) {
  const r = (raw && typeof raw === 'object') ? raw : {};
  const type = detectQuestionType(r);

  // 해설 (문자열 또는 {text, image, youtube} 객체 모두 허용)
  const expRaw = r.explanation;
  let explanation = '', explanationImage = '', explanationYoutubeUrl = '';
  if (expRaw && typeof expRaw === 'object') {
    explanation = String(expRaw.text != null ? expRaw.text : (expRaw.content || ''));
    explanationImage = String(expRaw.image != null ? expRaw.image : (expRaw.imageUrl || ''));
    const ey = expRaw.youtube;
    explanationYoutubeUrl = String(expRaw.youtubeUrl != null ? expRaw.youtubeUrl
      : (expRaw.videoUrl != null ? expRaw.videoUrl : (typeof ey === 'string' ? ey : (ey && ey.url) || '')));
  } else {
    explanation = String(expRaw != null ? expRaw : '');
    explanationImage = String(r.explanationImage != null ? r.explanationImage : (r.explanationImageUrl || ''));
    const eyu = r.explanationYoutubeUrl != null ? r.explanationYoutubeUrl : r.explanationVideoUrl;
    if (typeof eyu === 'string') explanationYoutubeUrl = eyu;
    else if (r.explanationYoutube && typeof r.explanationYoutube === 'object') explanationYoutubeUrl = String(r.explanationYoutube.url || '');
    else if (typeof r.explanationYoutube === 'string') explanationYoutubeUrl = r.explanationYoutube;
  }
  const exYtObj = (r.explanationYoutube && typeof r.explanationYoutube === 'object') ? r.explanationYoutube
    : ((expRaw && typeof expRaw === 'object' && expRaw.youtube && typeof expRaw.youtube === 'object') ? expRaw.youtube : {});

  // 문제 유튜브
  const ytObj = (r.youtube && typeof r.youtube === 'object') ? r.youtube : {};
  const ytRaw = r.youtubeUrl != null ? r.youtubeUrl
    : (r.videoUrl != null ? r.videoUrl : (typeof r.youtube === 'string' ? r.youtube : ytObj.url));
  const youtubeUrl = String(ytRaw || '');

  // 유형별 데이터
  let options = [];
  let correctIndex = 0;
  let answer = true;
  let pairs = [];
  let acceptedAnswers = [];
  let items = [];
  let answerOrder = [];

  if (type === 'choice') {
    const rawOpts = Array.isArray(r.options) ? r.options : (Array.isArray(r.choices) ? r.choices : []);
    const optCount = rawOpts.length >= 5 ? 5 : 4;
    for (let i = 0; i < optCount; i++) {
      const o = rawOpts[i];
      options.push(o && typeof o === 'object' ? String(o.text != null ? o.text : (o.label || '')) : String(o == null ? '' : o));
    }
    const ci = r.correctIndex != null ? r.correctIndex
      : (r.answerIndex != null ? r.answerIndex
        : (r.correct != null ? r.correct : r.answer));
    if (typeof ci === 'number' && ci >= 0 && ci < optCount) correctIndex = Math.floor(ci);
    else if (typeof ci === 'string') {
      const s = ci.trim();
      if (/^\d+$/.test(s) && Number(s) < optCount) correctIndex = Number(s);
      else { const found = options.findIndex(function (o) { return o.trim() === s; }); if (found >= 0) correctIndex = found; }
    }
    if (r.correctAnswer != null) {
      const ca = r.correctAnswer;
      if (typeof ca === 'string') { const f = options.findIndex(function (o) { return o.trim() === ca.trim(); }); if (f >= 0) correctIndex = f; }
      if (typeof ca === 'number' && ca >= 0 && ca < optCount) correctIndex = Math.floor(ca);
    }
    if (correctIndex >= optCount) correctIndex = 0;
  } else if (type === 'ox') {
    options = ['O', 'X'];
    const ans = r.answer != null ? r.answer
      : (r.correct != null ? r.correct
        : (r.answerIndex != null ? r.answerIndex : r.correctIndex));
    if (typeof ans === 'string') {
      const t = ans.trim().toLowerCase();
      answer = ['true', 'o', 't', '1', 'yes', '맞다', '맞음', '정답'].indexOf(t) >= 0;
      if (['x', 'false', '0', '아니다', '아님'].indexOf(t) >= 0) answer = false;
    } else if (typeof ans === 'number') {
      answer = ans === 0;
    } else answer = ans !== false;
    correctIndex = answer ? 0 : 1;
  } else if (type === 'match') {
    pairs = collectMatchPairs(r);
  } else if (type === 'short' || type === 'blank') {
    acceptedAnswers = collectAcceptedAnswers(r);
  } else if (type === 'order') {
    items = collectOrderItems(r);
    answerOrder = collectOrderAnswer(r, items);
    // 중복 제거 (앞선 것 유지)
    const seen = {};
    answerOrder = answerOrder.filter(function (v) { if (seen[v]) return false; seen[v] = 1; return true; });
  }
  // present: 정답·점수 없음

  function num(v, def) { const n = Number(v); return Number.isFinite(n) ? n : def; }

  // 유튜브 주소에 ?t=30 처럼 시간이 들어 있으면 시작/종료 초가 비어 있을 때 자동으로 채워요
  const ytParsed = parseYoutube(youtubeUrl);
  const expYtParsed = parseYoutube(explanationYoutubeUrl);
  function ytStartVal(v, parsed) {
    const n = Math.max(0, Math.round(num(v, 0)));
    if (n > 0) return n;
    return parsed && parsed.start > 0 ? parsed.start : 0;
  }
  function ytEndVal(v, parsed) {
    const n = Math.max(0, Math.round(num(v, 0)));
    if (n > 0) return n;
    return parsed && parsed.end > 0 ? parsed.end : 0;
  }

  return {
    id: String(r.id || ('q_' + uid() + '_' + (idx || 0))),
    type: type,
    prompt: String(r.prompt != null ? r.prompt : (r.question != null ? r.question : (r.text || ''))).trim(),
    options: options,
    correctIndex: correctIndex,
    answer: answer,
    pairs: pairs,
    acceptedAnswers: acceptedAnswers,
    items: items,
    answerOrder: answerOrder,
    timeLimit: type === 'present' ? 0 : clamp(Math.round(num(r.timeLimit != null ? r.timeLimit : (r.time != null ? r.time : r.seconds), 30)), 5, 120),
    points: type === 'present' ? 0 : clamp(Math.round(num(r.points != null ? r.points : r.score, 1000) / 10) * 10, 100, 10000),
    image: String(r.image != null ? r.image : (r.imageUrl || '')).trim(),
    youtubeUrl: youtubeUrl.trim(),
    youtubeStart: ytStartVal(r.youtubeStart != null ? r.youtubeStart : ytObj.start, ytParsed),
    youtubeEnd: ytEndVal(r.youtubeEnd != null ? r.youtubeEnd : ytObj.end, ytParsed),
    explanation: explanation,
    explanationImage: explanationImage.trim(),
    explanationYoutubeUrl: explanationYoutubeUrl.trim(),
    explanationYoutubeStart: ytStartVal(r.explanationYoutubeStart != null ? r.explanationYoutubeStart : exYtObj.start, expYtParsed),
    explanationYoutubeEnd: ytEndVal(r.explanationYoutubeEnd != null ? r.explanationYoutubeEnd : exYtObj.end, expYtParsed),
  };
}

function normalizeMetaValue(v, list) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (list.indexOf(s) >= 0) return s;
  if (list === GRADES) {
    const m = s.match(/(초|중|고)\s*(?:등)?\s*(?:학[교년])?\s*([1-6])/);
    if (m) {
      const g = m[1] + m[2];
      if (GRADES.indexOf(g) >= 0) return g;
    }
  }
  for (let i = 0; i < list.length; i++) {
    if (s.indexOf(list[i]) >= 0) return list[i];
  }
  return '';
}

// 태그(선택): 문자열 '#초3, 수학' 또는 배열 → 중복 없는 배열 (최대 8개)
function parseTags(v) {
  const list = Array.isArray(v) ? v : String(v || '').split(/[,\s]+/);
  return Array.from(new Set(list.map(function (t) { return String(t).replace(/^#+/, '').trim().slice(0, 20); }).filter(Boolean))).slice(0, 8);
}
function normalizeQuiz(raw) {
  let src = raw;
  if (Array.isArray(src)) src = { questions: src };
  if (!src || typeof src !== 'object') throw new Error('퀴즈 JSON 형식이 아니에요.');
  const list = Array.isArray(src.questions) ? src.questions : (Array.isArray(src.items) ? src.items : null);
  if (!list) throw new Error('"questions" 문제 목록이 없어요.');
  const questions = list.map(function (q, i) { return normalizeQuestion(q, i); }).filter(function (q) { return q.prompt !== ''; });
  return {
    version: 1,
    title: String(src.title || (APP_NAME + ' 퀴즈')).trim() || (APP_NAME + ' 퀴즈'),
    description: String(src.description || '').trim(),
    grade: normalizeMetaValue(src.grade != null ? src.grade : src.gradeLevel, GRADES),
    difficulty: normalizeMetaValue(src.difficulty != null ? src.difficulty : src.level, DIFFICULTIES),
    subject: String(src.subject != null ? src.subject : (src.subjectName || '')).trim(),
    tags: parseTags(src.tags),
    questions: questions,
  };
}

// 실제 게임에 쓰는 문제 배열 만들기 (섞기 + OX 정답 인덱스 통일)
function buildActiveQuestions(questions, opts) {
  const o = opts || {};
  const list = [];
  (questions || []).forEach(function (raw, idx) {
    const nq = normalizeQuestion(raw, idx);
    if (!nq.prompt) return;
    if (nq.type === 'ox') {
      nq.options = ['O', 'X'];
      nq.correctIndex = nq.answer ? 0 : 1;
    } else if (nq.type === 'choice') {
      const n = nq.options.length >= 5 ? 5 : 4;
      nq.options = nq.options.slice(0, n);
      while (nq.options.length < n) nq.options.push('');
      if (nq.correctIndex >= n) nq.correctIndex = 0;
    }
    list.push(nq);
  });
  const ordered = o.shuffleQuestions ? shuffleArray(list) : list;
  const built = ordered.map(function (q) {
    if (q.type === 'choice' && o.shuffleOptions) {
      const pairs = q.options.map(function (text, i) { return { text: text, correct: i === q.correctIndex }; });
      shuffleArray(pairs);
      q.options = pairs.map(function (p) { return p.text; });
      q.correctIndex = Math.max(0, pairs.findIndex(function (p) { return p.correct; }));
    }
    return q;
  });
  // v2.4.1: {학생N} → 우리 반 이름(명단이 비면 가상 이름) 자동 치환 — 수업 · 로봇 추격 자유 속도 · 팀 · 혼자 반복 · ?solo= 모두 여기를 지나요
  return (typeof rosterApplyQuestions === 'function') ? rosterApplyQuestions(built) : built;
}

function choiceLabel(q, idx) {
  if (!q) return '';
  if (q.type === 'ox') return idx === 0 ? 'O' : 'X'; // v1.8: O / X 만 표시
  if (q.type === 'choice') return (q.options && q.options[idx]) || ('보기 ' + (idx + 1));
  return correctAnswerLabel(q);
}

/* ───────────────────────── AI 출제 통로 (PDF·자료 → Quizkiz) ───────────────────────── */
function buildAiPrompt(count, grade, difficulty) {
  const n = clamp(Math.round(Number(count) || 10), AI_COUNT_MIN, AI_COUNT_MAX);
  let g = '', d = '';
  const gRaw = String(grade == null ? '' : grade).trim();
  if (difficulty != null) {
    g = normalizeMetaValue(gRaw, GRADES);
    d = normalizeMetaValue(difficulty, DIFFICULTIES);
    if (!g && gRaw) g = gRaw;
    if (!d && String(difficulty).trim()) d = String(difficulty).trim();
  } else if (gRaw) {
    // 예전처럼 "초등 4학년 · 보통" 처럼 한 문자열로 들어온 경우도 알아서 나눠요
    const parts = gRaw.split(/[·,/|]/).map(function (s) { return s.trim(); }).filter(Boolean);
    parts.forEach(function (p) {
      const fg = normalizeMetaValue(p, GRADES);
      const fd = normalizeMetaValue(p, DIFFICULTIES);
      if (fg && !g) g = fg;
      else if (fd && !d) d = fd;
    });
    if (!g && !d) d = gRaw;
  }
  if (!g) g = '초4';
  if (!d) d = '보통';
  return [
    "당신은 대한민국 초·중·고등학교 교실에서 쓸 퀴즈를 만드는 '출제 도우미'입니다.",
    '',
    '첨부한 자료(교과서 PDF·전자책 페이지·주석교과서·수업 자료·그림)를 꼼꼼히 읽고, 아래 조건에 맞는 퀴즈를 만들어 주세요.',
    '',
    '[출제 조건]',
    '- 문제 수: 정확히 ' + n + '문제 (전체 문제가 딱 ' + n + '개여야 합니다)',
    '- 대상 학년: ' + g + ' (선택 가능: ' + GRADES.join(', ') + ')',
    '- 난이도: ' + d + ' (선택 가능: ' + DIFFICULTIES.join(', ') + ')',
    '- 문제 유형: 아래 7가지 중 자료와 학년에 맞게 골라 섞어 주세요.',
    '  · choice(선택형): 보기 4개 또는 5개 + answerIndex',
    '  · ox(OX): 맞으면 O, 틀리면 X',
    '  · match(선잇기형): pairs 3~5쌍 { "left": "...", "right": "..." }',
    '  · short(서술형): 주관식 입력 + acceptedAnswers(정답으로 인정할 답 여러 개)',
    '  · blank(빈칸형): 질문에 *로 빈칸을 두고(* 개수 = 첫 번째 정답의 글자 수, 공백 제외 · 예: 세시 → **풍속 → □□풍속) acceptedAnswers 여러 개',
    '  · present(발표형): 정답·점수 없이 말로 발표·토의하는 문제 — 선생님이 요청할 때만 넣으세요',
    '  · order(순서형): items 3~6개 + 정답 순서 answerOrder(항목 번호 0부터)',
    '- present(발표형)는 선생님이 명시적으로 요청할 때만 1~2문제 넣으세요. 요청이 없으면 넣지 마세요.',
    '- 모든 문제는 첨부 자료(교과서·주석교과서)에 근거해야 하며, 자료에 없는 내용을 지어내지 마세요.',
    '- 자료 전체 범위에서 고르게 출제하고, 선택형 보기에는 그럴듯한 오답을 넣어 주세요.',
    '',
    '[제한 시간(timeLimit) 규칙 — 꼭 지켜 주세요]',
    '- 기본 30초: OX, 짧은 선택형, 짧은 빈칸형·서술형',
    '- 60초: 선지가 길거나 읽기·조작량이 많은 문제 — 긴 지문·긴 보기 선택형, 선잇기형(match), 순서형(order), 생각할 시간이 필요한 서술형',
    '- 발표형(present)은 0',
    '',
    '[출력 형식 — 꼭 지켜 주세요]',
    '- JSON 코드 블록 1개만 출력하세요. 그 안에 JSON 객체 하나만 넣고, 앞뒤 인사말·설명은 최소화하세요(가능하면 쓰지 마세요).',
    '- 모든 글은 한국어로 쓰세요. 키 이름은 아래 예시와 똑같이 쓰세요.',
    '',
    '```json',
    '{',
    '  "title": "퀴즈 제목 (예: 4학년 과학 2단원 — 물의 상태 변화)",',
    '  "description": "퀴즈 한 줄 소개",',
    '  "grade": "' + g + '",',
    '  "difficulty": "' + d + '",',
    '  "questions": [',
    '    {',
    '      "type": "choice",',
    '      "question": "질문 문장 (짧은 선택형 · 30초)",',
    '      "options": ["보기1", "보기2", "보기3", "보기4"],',
    '      "answerIndex": 0,',
    '      "timeLimit": 30,',
    '      "points": 1000,',
    '      "imageUrl": "",',
    '      "youtubeUrl": "",',
    '      "youtubeStart": 0,',
    '      "explanation": "정답인 이유를 학생 눈높이로 2~3문장 설명 (자료 근거)",',
    '      "explanationImageUrl": "",',
    '      "explanationYoutubeUrl": "",',
    '      "explanationYoutubeStart": 0',
    '    },',
    '    {',
    '      "type": "choice",',
    '      "question": "보기가 5개이고 선지가 긴 선택형 질문 (60초)",',
    '      "options": ["보기1", "보기2", "보기3", "보기4", "보기5"],',
    '      "answerIndex": 4,',
    '      "timeLimit": 60,',
    '      "points": 1000,',
    '      "explanation": "정답인 이유 설명"',
    '    },',
    '    {',
    '      "type": "ox",',
    '      "question": "맞으면 O, 틀리면 X인 문장",',
    '      "options": ["O", "X"],',
    '      "answerIndex": 0,',
    '      "timeLimit": 30,',
    '      "points": 1000,',
    '      "explanation": "정답인 이유 설명"',
    '    },',
    '    {',
    '      "type": "match",',
    '      "question": "서로 알맞은 것을 선으로 이어 보세요.",',
    '      "pairs": [',
    '        { "left": "광합성", "right": "식물이 양분을 만드는 과정" },',
    '        { "left": "증발", "right": "물이 수증기로 변하는 과정" },',
    '        { "left": "응결", "right": "수증기가 물방울로 변하는 과정" }',
    '      ],',
    '      "timeLimit": 60,',
    '      "points": 1000,',
    '      "explanation": "각 낱말의 뜻을 떠올려 짝지어 보세요."',
    '    },',
    '    {',
    '      "type": "short",',
    '      "question": "생각할 시간이 필요한 서술형 질문 (60초)",',
    '      "acceptedAnswers": ["삼일운동", "31운동", "31 운동", "삼일 운동"],',
    '      "timeLimit": 60,',
    '      "points": 1000,',
    '      "explanation": "여러 표현 중 하나만 써도 정답으로 인정해요."',
    '    },',
    '    {',
    '      "type": "blank",',
    '      "question": "명절에 해마다 반복하는 풍습을 \'**풍속\'이라고 합니다.",',
    '      "acceptedAnswers": ["세시", "세시풍속", "세시 풍속"],',
    '      "timeLimit": 30,',
    '      "points": 1000,',
    '      "explanation": "빈칸에는 세시가 들어가요. 첫 번째 정답 세시가 2글자이므로 빈칸도 ** 2개(□□풍속)로 맞춥니다."',
    '    },',
    '    {',
    '      "type": "present",',
    '      "question": "오늘 배운 내용 중 가장 인상 깊었던 것을 친구들에게 발표해 보세요.",',
    '      "timeLimit": 0,',
    '      "points": 0,',
    '      "imageUrl": "",',
    '      "youtubeUrl": "",',
    '      "explanation": "정답이 없는 발표형 문제예요. 점수와 정답률에 포함되지 않아요."',
    '    },',
    '    {',
    '      "type": "order",',
    '      "question": "물의 상태 변화를 일어나는 순서대로 나열하세요.",',
    '      "items": ["물", "수증기", "구름", "비"],',
    '      "answerOrder": [0, 1, 2, 3],',
    '      "timeLimit": 60,',
    '      "points": 1000,',
    '      "explanation": "물이 증발해 수증기가 되고, 구름이 되어 비로 내려와요."',
    '    }',
    '  ]',
    '}',
    '```',
    '',
    '[규칙]',
    '1. type 값은 "choice", "ox", "match", "short", "blank", "present", "order" 중 하나만 쓰세요. ("mc"도 선택형으로 인식돼요)',
    '2. choice(선택형): options는 4개 또는 5개이고 서로 다른 내용이어야 합니다. answerIndex는 0부터 시작하는 정답 보기 번호(0~3 또는 0~4)입니다.',
    '3. ox: options는 ["O", "X"] 그대로. answerIndex는 0(O, 맞다) 또는 1(X, 아니다).',
    '4. match(선잇기형): pairs는 3~5쌍이고 각 쌍은 { "left": "...", "right": "..." } 입니다. 일부만 맞히면 맞은 쌍 수 비율만큼 부분 점수를 받아요. timeLimit은 60입니다.',
    '5. short(서술형): acceptedAnswers에 정답으로 인정할 표현을 1개 이상 넣고, 동의어·띄어쓰기 변형까지 여러 개 만들어 주세요. 예: ["삼일운동", "31운동", "31 운동", "삼일 운동"].',
    '6. blank(빈칸형): question 안에 빈칸 자리를 *로 표시하고, * 개수는 첫 번째 정답(acceptedAnswers[0])의 글자 수(공백 제외)와 정확히 맞추세요. 예: 정답 "세시" → "**풍속" → 화면에 "□□풍속", 정답 "한국광복군" → "*****". 초성(ㅅㄱㅅㄱ)도 쓸 수 있지만 기본은 *입니다. acceptedAnswers에 정답과 변형을 여러 개 넣으세요.',
    '7. present(발표형): 선생님이 명시적으로 요청할 때만 넣습니다. 요청이 없으면 넣지 마세요. 정답이 없는 문제입니다. acceptedAnswers·answerIndex를 넣지 말고, timeLimit은 0, points는 0으로 두세요.',
    '8. order(순서형): items는 3~6개, answerOrder는 정답 순서대로 items의 번호(0부터 시작)를 나열합니다. 예: items ["물","수증기","구름","비"] → answerOrder [0,1,2,3]. timeLimit은 60입니다.',
    '9. timeLimit: 기본 30초(OX, 짧은 choice, 짧은 blank·short) · 긴 지문이나 긴 보기 choice, match, order, 생각이 필요한 short는 60초 · present는 0. points는 1000으로 통일하세요(present는 0).',
    '10. grade는 초1~고3 중 하나, difficulty는 기초·기본·보통·응용·심화 중 하나를 top-level에 꼭 넣으세요.',
    '11. explanation은 교과서·주석교과서·첨부 자료에 근거해 반드시 작성하세요. 왜 정답인지와 헷갈리는 부분을 학생 눈높이로 2~3문장 설명합니다.',
    '12. 정답 누출 금지: 문제 문장·보기 안에 정답을 그대로 알려 주거나 정답이 드러나는 힌트를 넣지 마세요. 정답과 정답인 이유는 explanation에만 쓰세요.',
    '13. imageUrl·explanationImageUrl은 정확하고 공개된 이미지 주소가 있을 때만 넣고, 없으면 ""로 두세요.',
    '14. youtubeUrl·explanationYoutubeUrl은 정확한 유튜브 주소(https://www.youtube.com/watch?v=... 또는 https://youtu.be/...)가 있을 때만 넣고, 없으면 ""로 두세요. youtubeStart는 영상 시작 초(정수, 없으면 0)입니다.',
    '15. 출력하기 전에 문제 수가 정확히 ' + n + '문제인지, 빈칸의 * 개수가 첫 번째 정답 글자 수(공백 제외)와 맞는지, timeLimit이 30/60 규칙에 맞는지, JSON이 유효한지(쉼표·따옴표·괄호) 다시 확인하세요.',
  ].join('\n');
}
// AI 답변에서 JSON 부분만 안전하게 뽑아내기 (```json 코드 블록·앞뒤 설명글 제거)
function extractJsonText(input) {
  let s = String(input || '').trim();
  if (!s) return '';
  const fence = s.match(/```[a-zA-Z]*\s*([\s\S]*?)```/);
  if (fence && fence[1] && fence[1].trim()) {
    s = fence[1].trim();
  } else {
    const o = s.indexOf('{'), a = s.indexOf('[');
    let start = -1;
    if (o >= 0 && a >= 0) start = Math.min(o, a);
    else start = Math.max(o, a);
    if (start > 0) s = s.slice(start);
    const lo = s.lastIndexOf('}'), la = s.lastIndexOf(']');
    const end = Math.max(lo, la);
    if (end >= 0 && end < s.length - 1) s = s.slice(0, end + 1);
  }
  return s.trim();
}

function parseAndValidateQuizText(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) throw new Error('내용이 비어 있어요. AI가 만든 JSON을 붙여넣어 주세요.');
  const jsonText = extractJsonText(trimmed);
  if (!jsonText) throw new Error('JSON이 보이지 않아요. AI 답변에서 { 부터 } 까지 통째로 복사해 붙여넣어 주세요.');
  let raw;
  try { raw = JSON.parse(jsonText); }
  catch (e1) {
    let ok = false;
    try { raw = JSON.parse(jsonText.replace(/,\s*([}\]])/g, '$1')); ok = true; } catch (e2) {}
    if (!ok) throw new Error('JSON 형식을 읽지 못했어요. AI가 만든 결과를 처음({)부터 끝(})까지 그대로 복사했는지 확인해 주세요.');
  }
  if (raw && !Array.isArray(raw) && raw.quiz && typeof raw.quiz === 'object') raw = raw.quiz;
  const list = Array.isArray(raw) ? raw : (raw && (raw.questions || raw.items));
  if (!Array.isArray(list)) throw new Error('"questions" 문제 목록을 찾지 못했어요. AI에게 프롬프트를 다시 붙여넣어 받아 보세요.');
  if (!list.length) throw new Error('문제가 하나도 없어요.');

  list.forEach(function (r, i) {
    const n = i + 1;
    if (!r || typeof r !== 'object') throw new Error(n + '번 문제의 형식이 잘못됐어요.');
    const promptText = String(r.prompt != null ? r.prompt : (r.question != null ? r.question : (r.text || ''))).trim();
    if (!promptText) throw new Error(n + '번 문제: 질문(question)이 비어 있어요.');
    const type = detectQuestionType(r);

    if (type === 'choice') {
      const optsRaw = Array.isArray(r.options) ? r.options : (Array.isArray(r.choices) ? r.choices : []);
      const opts = optsRaw.map(function (o) {
        return String(o && typeof o === 'object' ? (o.text != null ? o.text : (o.label || '')) : (o == null ? '' : o)).trim();
      });
      if (opts.length < 4 || opts.length > 5) throw new Error(n + '번 문제: 선택형 보기(options)는 4개 또는 5개가 필요해요. (현재 ' + opts.length + '개)');
      if (opts.some(function (t) { return !t; })) throw new Error(n + '번 문제: 비어 있는 보기가 있어요. 보기를 모두 채워 주세요.');
      const ai = r.correctIndex != null ? r.correctIndex
        : (r.answerIndex != null ? r.answerIndex : (r.correct != null ? r.correct : r.answer));
      let ci = null;
      if (typeof ai === 'number' && Number.isFinite(ai)) ci = Math.floor(ai);
      else if (typeof ai === 'string') {
        if (/^\d+$/.test(ai.trim())) ci = Number(ai.trim());
        else { const f = opts.findIndex(function (t) { return t === ai.trim(); }); if (f >= 0) ci = f; }
      }
      if (ci == null) throw new Error(n + '번 문제: 정답 번호(answerIndex)가 없어요. 0부터 시작하는 정답 보기 번호를 넣어 주세요.');
      if (ci < 0 || ci >= opts.length) throw new Error(n + '번 문제: answerIndex(' + ci + ')는 0~' + (opts.length - 1) + ' 사이여야 해요.');
    } else if (type === 'ox') {
      const hasAns = (r.answer != null) || (r.correct != null) || (r.answerIndex != null) || (typeof r.correctIndex === 'number');
      if (!hasAns) throw new Error(n + '번 문제(OX): 정답(answer 또는 answerIndex)이 없어요.');
    } else if (type === 'match') {
      const rawPairs = Array.isArray(r.pairs) ? r.pairs : (Array.isArray(r.matches) ? r.matches : (Array.isArray(r.matchPairs) ? r.matchPairs : null));
      if (!rawPairs) throw new Error(n + '번 문제(선잇기형): pairs 배열이 없어요. { "left": "...", "right": "..." } 3~5쌍을 넣어 주세요.');
      if (rawPairs.length < 3 || rawPairs.length > 5) throw new Error(n + '번 문제(선잇기형): pairs는 3~5쌍이 필요해요. (현재 ' + rawPairs.length + '쌍)');
      const pairs = collectMatchPairs(r);
      if (pairs.length !== rawPairs.length) throw new Error(n + '번 문제(선잇기형): left 또는 right가 비어 있는 쌍이 있어요. (' + (rawPairs.length - pairs.length) + '쌍 비어 있음)');
      pairs.forEach(function (p, k) {
        if (!p.left || !p.right) throw new Error(n + '번 문제(선잇기형): ' + (k + 1) + '번째 쌍의 left/right가 비어 있어요.');
      });
    } else if (type === 'short') {
      const acc = collectAcceptedAnswers(r);
      if (!acc.length) throw new Error(n + '번 문제(서술형): acceptedAnswers에 정답으로 인정할 답이 1개 이상 필요해요. (예: ["삼일운동", "31운동", "31 운동"])');
    } else if (type === 'blank') {
      const acc = collectAcceptedAnswers(r);
      if (!acc.length) throw new Error(n + '번 문제(빈칸형): acceptedAnswers에 정답으로 인정할 답이 1개 이상 필요해요.');
      if (!/\*+|[\u3131-\u318E]/.test(promptText)) throw new Error(n + '번 문제(빈칸형): 질문(question)에 빈칸 표시 * 여러 개(예: ****)나 초성(예: ㅅㄱㅅㄱ)이 있어야 해요.');
    } else if (type === 'present') {
      // 정답·점수 없는 발표형 — 추가 검사 없음
    } else if (type === 'order') {
      const items = collectOrderItems(r);
      if (items.length < 3 || items.length > 6) throw new Error(n + '번 문제(순서형): items는 3~6개가 필요해요. (현재 ' + items.length + '개)');
      if (items.some(function (t) { return !t; })) throw new Error(n + '번 문제(순서형): 비어 있는 항목이 있어요. 항목을 모두 채워 주세요.');
      const aoRaw = r.answerOrder != null ? r.answerOrder : (r.correctOrder != null ? r.correctOrder : r.order);
      if (!Array.isArray(aoRaw)) throw new Error(n + '번 문제(순서형): answerOrder(정답 순서) 배열이 없어요. 항목 번호를 0부터 정답 순서대로 넣어 주세요.');
      if (aoRaw.length !== items.length) throw new Error(n + '번 문제(순서형): answerOrder는 items와 같은 ' + items.length + '개여야 해요. (현재 ' + aoRaw.length + '개)');
      const nums = aoRaw.map(function (v) {
        if (typeof v === 'number' && Number.isFinite(v)) return Math.floor(v);
        const s = String(v == null ? '' : v).trim();
        if (/^\d+$/.test(s)) return Number(s);
        return items.findIndex(function (it) { return normAnswerText(it) === normAnswerText(s); });
      });
      if (nums.some(function (v) { return !Number.isInteger(v) || v < 0 || v >= items.length; })) {
        throw new Error(n + '번 문제(순서형): answerOrder에는 0~' + (items.length - 1) + ' 범위의 항목 번호가 들어가야 해요.');
      }
      const sorted = nums.slice().sort(function (a, b) { return a - b; });
      if (sorted.some(function (v, k) { return v !== k; })) throw new Error(n + '번 문제(순서형): answerOrder에 같은 항목이 중복됐거나 빠진 항목이 있어요. 모든 항목을 한 번씩 넣어 주세요.');
    }
  });

  const quiz = normalizeQuiz(raw);
  if (!quiz.questions.length) throw new Error('문제가 하나도 없어요.');
  return quiz;
}

function applyImportedQuiz(quiz, mode) {
  if (mode === 'append') {
    const before = state.quiz.questions.length;
    quiz.questions.forEach(function (q) { q.id = 'q_' + uid(); state.quiz.questions.push(q); });
    if (!before) {
      state.quiz.title = quiz.title;
      state.quiz.description = quiz.description || state.quiz.description;
    }
    E.selectedId = state.quiz.questions[before] ? state.quiz.questions[before].id : E.selectedId;
    saveQuizNow(); setSaveChip('저장됨 ✓', true);
    if (currentScreen === 'editor') renderEditorAll();
    renderHomeQuizInfo(); renderLibraryPanel();
    toast(quiz.questions.length + '문제를 현재 퀴즈에 추가했어요! (총 ' + state.quiz.questions.length + '문제)');
  } else if (mode === 'new') {
    // v1.1: 새 퀴즈로 보관함에 저장 (기본 추천)
    const item = makeQuizItem(quiz);
    item.questions.forEach(function (q) { q.id = 'q_' + uid(); });
    library.quizzes.push(item);
    library.activeId = item.id;
    state.quiz = quizFromItem(item);
    E.selectedId = item.questions[0] ? item.questions[0].id : null;
    writeActiveQuizKey(); saveLibrary();
    if (currentScreen === 'editor') renderEditorAll();
    renderHomeQuizInfo(); renderLibraryPanel();
    toast('✨ 새 퀴즈로 보관함에 저장했어요! (' + item.questions.length + '문제)');
  } else {
    state.quiz = quiz;
    E.selectedId = quiz.questions[0] ? quiz.questions[0].id : null;
    saveQuizNow(); setSaveChip('저장됨 ✓', true);
    if (currentScreen === 'editor') renderEditorAll();
    renderHomeQuizInfo(); renderLibraryPanel();
    toast(quiz.questions.length + '문제를 현재 퀴즈에 덮어썼어요!');
  }
}

function openAiPasteModal() {
  const root = $('#modal-root');
  root.innerHTML =
    '<div class="modal-overlay" role="dialog" aria-modal="true" aria-label="AI가 만든 JSON 붙여넣기">' +
    '<div class="modal-card paste-modal">' +
    '<h3>📥 AI가 만든 JSON 붙여넣기</h3>' +
    '<p>AI 채팅에서 결과를 통째로 복사해 붙여넣으세요. <code>```json ... ```</code> 코드 블록이나 앞뒤 설명글이 있어도 괜찮아요!</p>' +
    '<textarea id="ai-paste-text" class="input textarea paste-area" spellcheck="false" placeholder=\'{"title": "...", "questions": [ ... ]}\'></textarea>' +
    '<div class="paste-error" id="ai-paste-error" hidden></div>' +
    '<div class="modal-actions">' +
    '<button type="button" class="btn ghost sm" data-paste="cancel">취소</button>' +
    '<button type="button" class="btn soft sm" data-paste="append">현재 퀴즈에 추가</button>' +
    '<button type="button" class="btn soft sm" data-paste="replace">현재 퀴즈 덮어쓰기</button>' +
    '<button type="button" class="btn primary sm" data-paste="new">✨ 새 퀴즈로 보관함에 저장</button>' +
    '</div>' +
    '<p class="paste-hint">✨ 추천: 새 퀴즈로 보관함에 저장 — 기존 퀴즈는 그대로 두고 보관함에 하나 더 쌓여요. (Ctrl+Enter)</p>' +
    '</div></div>';
  const ta = $('#ai-paste-text');
  function close() { root.innerHTML = ''; }
  root.querySelector('[data-paste="cancel"]').addEventListener('click', close);
  root.querySelector('.modal-overlay').addEventListener('click', function (e) {
    if (e.target.classList.contains('modal-overlay')) close();
  });
  root.querySelector('[data-paste="append"]').addEventListener('click', function () { applyPastedQuiz('append', close); });
  root.querySelector('[data-paste="replace"]').addEventListener('click', function () { applyPastedQuiz('replace', close); });
  root.querySelector('[data-paste="new"]').addEventListener('click', function () { applyPastedQuiz('new', close); });
  ta.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') applyPastedQuiz('new', close);
    if (e.key === 'Escape') close();
  });
  ta.focus();
}

// v1.1: 가져온 .json 파일을 어디에 저장할지 고르는 모달 (새 퀴즈로 보관함에 저장이 추천)
function openImportChoiceModal(quiz) {
  const root = $('#modal-root');
  root.innerHTML =
    '<div class="modal-overlay" role="dialog" aria-modal="true" aria-label="가져온 퀴즈 저장 방식 선택">' +
    '<div class="modal-card import-modal">' +
    '<h3>📥 가져온 퀴즈를 어디에 둘까요?</h3>' +
    '<p>‘' + esc(quiz.title || '퀴즈') + '’ · ' + quiz.questions.length + '문제를 어떻게 저장할지 골라 주세요.</p>' +
    '<div class="import-choice">' +
    '<button type="button" class="btn primary" data-import-mode="new">✨ 새 퀴즈로 보관함에 저장 <small>추천</small></button>' +
    '<button type="button" class="btn soft" data-import-mode="append">현재 퀴즈에 추가</button>' +
    '<button type="button" class="btn ghost" data-import-mode="replace">현재 퀴즈 덮어쓰기</button>' +
    '<button type="button" class="btn ghost sm" data-import-cancel>취소</button>' +
    '</div></div></div>';
  function close() { root.innerHTML = ''; }
  root.querySelector('.modal-overlay').addEventListener('click', function (e) {
    if (e.target.classList.contains('modal-overlay')) close();
  });
  root.querySelector('[data-import-cancel]').addEventListener('click', close);
  $$('[data-import-mode]', root).forEach(function (btn) {
    btn.addEventListener('click', function () {
      const mode = btn.dataset.importMode;
      close();
      applyImportedQuiz(quiz, mode);
    });
  });
  const first = root.querySelector('[data-import-mode="new"]');
  if (first) first.focus();
}

function applyPastedQuiz(mode, close) {
  const ta = $('#ai-paste-text');
  const errBox = $('#ai-paste-error');
  if (!ta) return;
  try {
    const quiz = parseAndValidateQuizText(ta.value);
    close();
    applyImportedQuiz(quiz, mode);
  } catch (err) {
    if (errBox) { errBox.hidden = false; errBox.textContent = '⚠️ ' + (err && err.message ? err.message : 'JSON을 읽지 못했어요.'); }
    toast('JSON에 문제가 있어요. 안내를 확인해 주세요.', 4000);
  }
}

/* ── v1.3: AI 출제 문항 수 직접 입력 (빠른 선택 5/10/15 + 1~50 직접 입력) ── */
function clampAiCount(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 10;
  return clamp(n, AI_COUNT_MIN, AI_COUNT_MAX);
}
function syncAiCountUI(opts) {
  const input = $('#ai-count-custom');
  const hint = $('#ai-count-hint');
  const chips = $$('[data-ai-count]');
  if (!input) return;
  const val = String(input.value).trim();
  const num = Number(val);
  const valid = val !== '' && Number.isFinite(num) && Math.floor(num) === num && num >= AI_COUNT_MIN && num <= AI_COUNT_MAX;
  if (chips.length) chips.forEach(function (b) { b.classList.toggle('active', valid && Number(b.dataset.aiCount) === num); });
  input.classList.toggle('invalid', !valid);
  if (hint) {
    hint.classList.toggle('warn', !valid);
    if (!valid) {
      hint.textContent = (val === '')
        ? '문제 수를 입력해 주세요. 1~50 사이 숫자로 넣을 수 있어요.'
        : '1~50 사이 숫자로 입력해 주세요. (예: 7, 12, 16, 25)';
    } else if (opts && opts.clamped) {
      hint.textContent = '1~50 사이로 맞췄어요 — 정확히 ' + num + '문제로 프롬프트를 만들어요.';
    } else {
      hint.textContent = '정확히 ' + num + '문제로 프롬프트를 만들어요. (1~50, 직접 입력 OK)';
    }
  }
}
function setAiCount(n) {
  const input = $('#ai-count-custom');
  if (!input) return;
  const v = clampAiCount(n);
  input.value = String(v);
  syncAiCountUI();
}
function readAiCount() {
  const input = $('#ai-count-custom');
  if (!input) return 10;
  const raw = String(input.value).trim();
  const num = Number(raw);
  const valid = raw !== '' && Number.isFinite(num) && num >= AI_COUNT_MIN && num <= AI_COUNT_MAX;
  if (!valid) {
    const fixed = clampAiCount(raw === '' ? 10 : num);
    input.value = String(fixed);
    syncAiCountUI({ clamped: true });
    return fixed;
  }
  const rounded = Math.round(num);
  if (rounded !== num) {
    const fixed = clampAiCount(rounded);
    input.value = String(fixed);
    syncAiCountUI({ clamped: true });
    return fixed;
  }
  return clamp(num, AI_COUNT_MIN, AI_COUNT_MAX);
}

function copyAiPrompt() {
  const count = readAiCount();
  const gradeEl = $('#ai-grade');
  const diffEl = $('#ai-difficulty');
  const grade = gradeEl ? gradeEl.value : '';
  const difficulty = diffEl ? diffEl.value : '';
  copyText(buildAiPrompt(count, grade, difficulty), '정확히 ' + count + '문제 출제 프롬프트를 복사했어요! AI 채팅에 붙여넣고 PDF·자료를 함께 올려 주세요.');
}

async function downloadPromptDoc() {
  let text = '';
  try {
    const res = await fetch('AI_PROMPT.md', { cache: 'no-store' });
    if (res.ok) text = await res.text();
  } catch (e) {}
  if (!text) text = '# Quizkiz AI 출제 프롬프트\n\n' + buildAiPrompt(10, '');
  downloadFile('quizkiz-AI_PROMPT.md', text, 'text/markdown;charset=utf-8');
  toast('AI_PROMPT.md 파일을 받았어요!');
}