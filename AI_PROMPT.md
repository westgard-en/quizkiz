# 🤖 Quizkiz AI 출제 프롬프트 (어느 AI나 OK) · v1.2

> PDF·교과서 페이지·전자책·수업 자료를 **ChatGPT, Claude, Gemini, Groq, 캔디스 등 어느 AI에든** 올리고
> 아래 프롬프트를 그대로 붙여넣으면, Quizkiz가 바로 읽을 수 있는 **JSON 퀴즈**를 만들어 줘요.
> AI가 만든 답변을 **통째로 복사**해서 Quizkiz 편집기의
> **[📥 JSON 붙여넣기 → 바로 불러오기]** 에 붙여넣으면 끝! (```json 코드 블록이 섞여 있어도 자동으로 정리돼요)

---

## 1. 바로 복사해서 쓰는 프롬프트 (기본: 10문제 · 초4 · 보통)

```
당신은 대한민국 초·중·고등학교 교실에서 쓸 퀴즈를 만드는 '출제 도우미'입니다.

첨부한 자료(교과서 PDF·전자책 페이지·수업 자료·그림)를 꼼꼼히 읽고, 아래 조건에 맞는 퀴즈를 만들어 주세요.

[출제 조건]
- 문제 수: 정확히 10문제
- 대상 학년: 초4 (선택 가능: 초1, 초2, 초3, 초4, 초5, 초6, 중1, 중2, 중3, 고1, 고2, 고3)
- 난이도: 보통 (선택 가능: 기초, 기본, 보통, 응용, 심화)
- 문제 유형: 아래 7가지 중 자료와 학년에 맞게 골라 섞어 주세요.
  · mc(선택형): 보기 4개 또는 5개 + answerIndex
  · ox(OX): 맞으면 O, 틀리면 X
  · match(선잇기형): pairs 3~5쌍 { "left": "...", "right": "..." }
  · short(서술형): 주관식 입력 + acceptedAnswers(정답으로 인정할 답 여러 개)
  · blank(빈칸형): 질문에 * (또는 초성 ㅅㄱㅅㄱ)로 빈칸을 두고 acceptedAnswers 여러 개
  · present(발표형): 정답·점수 없이 말로 발표·토의하는 문제
  · order(순서형): items 3~6개 + 정답 순서 answerOrder(항목 번호 0부터)
- 모든 문제는 첨부 자료에 근거해야 하며, 자료에 없는 내용을 지어내지 마세요.
- 자료 전체 범위에서 고르게 출제하고, 선택형 보기에는 그럴듯한 오답을 넣어 주세요.

[출력 형식 — 꼭 지켜 주세요]
- 오직 하나의 JSON 객체만 출력하세요. 인사말, 설명글, 마크다운 코드 블록(```)을 붙이지 마세요.
- 모든 글은 한국어로 쓰세요. 키 이름은 아래 예시와 똑같이 쓰세요.

{
  "title": "퀴즈 제목 (예: 4학년 과학 2단원 — 물의 상태 변화)",
  "description": "퀴즈 한 줄 소개",
  "grade": "초4",
  "difficulty": "보통",
  "questions": [
    {
      "type": "mc",
      "question": "질문 문장",
      "options": ["보기1", "보기2", "보기3", "보기4"],
      "answerIndex": 0,
      "timeLimit": 20,
      "points": 1000,
      "imageUrl": "",
      "youtubeUrl": "",
      "youtubeStart": 0,
      "explanation": "정답인 이유를 학생 눈높이로 2~3문장 설명",
      "explanationImageUrl": "",
      "explanationYoutubeUrl": "",
      "explanationYoutubeStart": 0
    },
    {
      "type": "mc",
      "question": "보기가 5개인 선택형 질문(선택)",
      "options": ["보기1", "보기2", "보기3", "보기4", "보기5"],
      "answerIndex": 4,
      "timeLimit": 20,
      "points": 1000,
      "explanation": "정답인 이유 설명"
    },
    {
      "type": "ox",
      "question": "맞으면 O, 틀리면 X인 문장",
      "options": ["O", "X"],
      "answerIndex": 0,
      "timeLimit": 10,
      "points": 1000,
      "explanation": "정답인 이유 설명"
    },
    {
      "type": "match",
      "question": "서로 알맞은 것을 선으로 이어 보세요.",
      "pairs": [
        { "left": "광합성", "right": "식물이 양분을 만드는 과정" },
        { "left": "증발", "right": "물이 수증기로 변하는 과정" },
        { "left": "응결", "right": "수증기가 물방울로 변하는 과정" }
      ],
      "timeLimit": 30,
      "points": 1000,
      "explanation": "각 낱말의 뜻을 떠올려 짝지어 보세요."
    },
    {
      "type": "short",
      "question": "우리나라에서 일어난 3·1 운동이 일어난 날짜를 쓰세요.",
      "acceptedAnswers": ["삼일운동", "31운동", "31 운동", "삼일 운동"],
      "timeLimit": 25,
      "points": 1000,
      "explanation": "여러 표현 중 하나만 써도 정답으로 인정해요."
    },
    {
      "type": "blank",
      "question": "김부식이 쓴 역사서는 ****이다.",
      "acceptedAnswers": ["삼국사기", "삼국 사기"],
      "timeLimit": 20,
      "points": 1000,
      "explanation": "빈칸에는 삼국사기가 들어가요."
    },
    {
      "type": "present",
      "question": "오늘 배운 내용 중 가장 인상 깊었던 것을 친구들에게 발표해 보세요.",
      "timeLimit": 0,
      "points": 0,
      "imageUrl": "",
      "youtubeUrl": "",
      "explanation": "정답이 없는 발표형 문제예요. 점수와 정답률에 포함되지 않아요."
    },
    {
      "type": "order",
      "question": "물의 상태 변화를 일어나는 순서대로 나열하세요.",
      "items": ["물", "수증기", "구름", "비"],
      "answerOrder": [0, 1, 2, 3],
      "timeLimit": 30,
      "points": 1000,
      "explanation": "물이 증발해 수증기가 되고, 구름이 되어 비로 내려와요."
    }
  ]
}

[규칙]
1. type 값은 "mc", "ox", "match", "short", "blank", "present", "order" 중 하나만 쓰세요.
2. mc(선택형): options는 4개 또는 5개이고 서로 다른 내용이어야 합니다. answerIndex는 0부터 시작하는 정답 보기 번호(0~3 또는 0~4)입니다.
3. ox: options는 ["O", "X"] 그대로. answerIndex는 0(O, 맞다) 또는 1(X, 아니다).
4. match(선잇기형): pairs는 3~5쌍이고 각 쌍은 { "left": "...", "right": "..." } 입니다.
5. short(서술형): acceptedAnswers에 정답으로 인정할 표현을 1개 이상(쉼표로 나열 가능한 변형까지) 넣으세요. 예: ["삼일운동", "31운동", "31 운동", "삼일 운동"].
6. blank(빈칸형): question 안에 빈칸 자리를 * 여러 개(예: ****) 또는 초성(예: ㅅㄱㅅㄱ)으로 표시하고, acceptedAnswers에 정답을 1개 이상 넣으세요.
7. present(발표형): 정답이 없는 문제입니다. acceptedAnswers·answerIndex를 넣지 말고, 시간 제한은 0으로 두세요. 점수에도 포함되지 않습니다.
8. order(순서형): items는 3~6개, answerOrder는 정답 순서대로 items의 번호(0부터 시작)를 나열합니다. 예: items ["물","수증기","구름","비"] → answerOrder [0,1,2,3].
9. timeLimit: mc는 15~25초, ox는 10초, match·order는 30초, short·blank는 20~25초를 권장합니다. points는 1000으로 통일하세요.
10. explanation에는 왜 정답인지, 헷갈리는 부분을 반드시 설명하세요.
11. imageUrl·explanationImageUrl은 정확하고 공개된 이미지 주소가 있을 때만 넣고, 없으면 ""로 두세요.
12. youtubeUrl·explanationYoutubeUrl은 정확한 유튜브 주소(https://www.youtube.com/watch?v=... 또는 https://youtu.be/...)가 있을 때만 넣고, 없으면 ""로 두세요. youtubeStart는 영상 시작 초(정수, 없으면 0)입니다.
13. 출력하기 전에 JSON이 유효한지(쉼표·따옴표·괄호) 다시 확인하세요.
```

> Quizkiz 편집기의 **[📋 어느 AI나 OK — 출제 프롬프트 복사]** 버튼을 쓰면
> **문제 수(5/10/15)** · **학년(초1~고3)** · **난이도(기초/기본/보통/응용/심화)** 가 자동으로 이 프롬프트에 들어가요.

### 조건 바꿔 쓰기
- **문제 수**: 위 프롬프트의 `정확히 10문제` 부분만 `정확히 5문제` / `정확히 15문제` 로 바꾸면 돼요.
- **학년**: `대상 학년:` 뒤를 `초1` ~ `고3` 중 하나로 바꿔 주세요.
- **난이도**: `난이도:` 뒤를 `기초` / `기본` / `보통` / `응용` / `심화` 중 하나로 바꿔 주세요.
- **자료가 여러 쪽일 때**: "자료의 1~10쪽에서 고르게" 처럼 범위를 적어 주면 더 좋아요.
- **결과가 10문제보다 적게 나올 때**: "문제가 부족해요. 정확히 10문제로 다시 출력해 주세요. JSON만!" 이라고 한 번 더 요청하세요.

---

## 2. Quizkiz JSON 스키마 (v1.2 · 범용 형식)

```json
{
  "title": "퀴즈 제목",
  "description": "퀴즈 소개 (선택)",
  "grade": "초4",
  "difficulty": "보통",
  "questions": [
    { "type": "mc", "question": "질문", "options": ["보기1","보기2","보기3","보기4"], "answerIndex": 0, "timeLimit": 20, "points": 1000 },
    { "type": "mc", "question": "5지 질문", "options": ["1","2","3","4","5"], "answerIndex": 4 },
    { "type": "ox", "question": "맞으면 O, 틀리면 X", "options": ["O","X"], "answerIndex": 0, "timeLimit": 10 },
    { "type": "match", "question": "짝을 이어 보세요", "pairs": [ { "left": "A", "right": "가" }, { "left": "B", "right": "나" }, { "left": "C", "right": "다" } ] },
    { "type": "short", "question": "주관식 질문", "acceptedAnswers": ["정답", "다른 정답 표현"] },
    { "type": "blank", "question": "빈칸 문제 ****", "acceptedAnswers": ["삼국사기", "삼국 사기"] },
    { "type": "present", "question": "발표·토의 질문", "timeLimit": 0, "points": 0 },
    { "type": "order", "question": "순서대로 나열하세요", "items": ["첫째","둘째","셋째"], "answerOrder": [0, 1, 2] }
  ]
}
```

| 키 | 필수 | 설명 |
|---|---|---|
| `title` | 권장 | 퀴즈 제목 |
| `description` | 선택 | 퀴즈 한 줄 소개 |
| `grade` | 선택 | 학년 — `초1`~`고3` (12단계) |
| `difficulty` | 선택 | 난이도 — `기초` / `기본` / `보통` / `응용` / `심화` (5단계) |
| `questions[]` | 필수 | 문제 배열 (1개 이상) |
| `type` | 필수 | `mc`(선택형) · `ox` · `match`(선잇기형) · `short`(서술형) · `blank`(빈칸형) · `present`(발표형) · `order`(순서형) |
| `question` | 필수 | 질문 문장 |
| `options` | mc 필수 | **4개 또는 5개**의 보기 (문자열 배열, 서로 다른 내용) |
| `answerIndex` | mc/ox 필수 | mc: `0`~(보기 수-1) 정답 보기 위치(0부터) · ox: `0`(O, 맞다) 또는 `1`(X, 아니다) |
| `pairs` | match 필수 | **3~5쌍** `{ "left": "...", "right": "..." }` |
| `acceptedAnswers` | short/blank 필수 | 정답으로 인정할 답 배열 (1개 이상 · 변형 포함) |
| `items` | order 필수 | 순서대로 나열할 항목 **3~6개** |
| `answerOrder` | order 필수 | 정답 순서대로 `items`의 번호(0부터) 나열. 모든 항목을 한 번씩 |
| `timeLimit` | 권장 | 제한 시간(초). mc 15~25, ox 10, match·order 30, short·blank 20~25 권장. 생략 시 20 (present는 0) |
| `points` | 권장 | 배점. 기본 `1000` (present는 `0`) |
| `imageUrl` | 선택 | 문제 화면 이미지 주소. 없으면 `""` |
| `youtubeUrl` | 선택 | 문제 화면 유튜브 주소. 없으면 `""` |
| `youtubeStart` | 선택 | 유튜브 시작 초(정수). 없으면 `0` |
| `explanation` | 권장 | 해설 텍스트 (학생 눈높이 2~3문장) |
| `explanationImageUrl` | 선택 | 해설 이미지 주소 |
| `explanationYoutubeUrl` | 선택 | 해설 유튜브 주소 |
| `explanationYoutubeStart` | 선택 | 해설 유튜브 시작 초(정수) |

### 유형별 동작 규칙 (중요)
- **mc(선택형)** — 보기 4개 또는 5개(5번째는 보라색 ★). 고르면 바로 제출, 빠를수록 점수가 높아요.
- **ox** — O/X 두 보기. `answerIndex: 0`이면 O(맞다), `1`이면 X(아니다).
- **match(선잇기형)** — 학생 화면에서 오른쪽 항목이 섞여 나와요. 왼쪽→오른쪽을 눌러 선을 잇고, **모든 쌍을 정확히** 이으면 정답!
- **short(서술형)** — 학생이 답을 입력해요. `acceptedAnswers` 중 **어느 하나와 같아도 정답** (앞뒤·중간 공백 정리, 영어 대소문자 무시). 예: `["삼일운동", "31운동", "31 운동", "삼일 운동"]`.
- **blank(빈칸형)** — 질문의 연속된 `*`는 같은 수의 `□`로 바뀌어 보여요(예: `****` → `□□□□`). 초성(예: `ㅅㄱㅅㄱ`)은 그대로 보여요. 채점은 서술형과 같은 `acceptedAnswers` 규칙.
- **present(발표형)** — **정답·점수·정오답 집계가 없어요.** 수업 중에는 타이머 대신 `💬 발표 · 토의 시간`이 뜨고 [해설 보기] / [다음 문제]로 진행해요. 점수·정답률 계산에서 제외돼요.
- **order(순서형)** — 학생 화면에서 항목이 섞여 나와요. 순서대로 눌러 1, 2, 3… 번호를 붙이고 제출. **전체 순서가 정확히 같아야** 정답!
- 선택형·OX·선잇기·서술형·빈칸·순서형은 모두 빠른 정답에 시간 가중 점수가 붙어요.

### 유튜브 주소로 쓸 수 있는 형식
- `https://www.youtube.com/watch?v=영상ID`
- `https://youtu.be/영상ID?t=30` (`t=` 값은 시작 초로 자동 인식)
- `https://www.youtube.com/shorts/영상ID`
- `https://www.youtube.com/live/영상ID`
- `https://www.youtube.com/embed/영상ID?start=45&end=80`

### 이미지 주소
- 외부 이미지 주소(`https://...`)를 그대로 넣거나,
- 저장소의 `images/` 폴더에 그림 파일을 올리고 `images/파일명.jpg` 처럼 상대 경로로 적어요.
- (Firebase Storage 같은 유료 저장소는 쓰지 않아요)

---

## 3. Quizkiz가 함께 읽는 다른 키 이름 (관대한 파서)

AI가 아래의 예전/다른 이름으로 만들어도 Quizkiz가 자동으로 알아서 변환해요.

| 범용 스키마 | 함께 허용되는 이름 |
|---|---|
| `type: "mc"` | `choice`, `multiple`, `4지선다`, `5지선다`, `선택형`, `객관식` |
| `type: "ox"` | `o/x`, `truefalse`, `tf`, `ox퀴즈`, `참거짓` |
| `type: "match"` | `matching`, `선잇기`, `선잇기형`, `연결`, `연결형`, `pair`, `pairs`, `짝짓기` |
| `type: "short"` | `shortanswer`, `주관식`, `서술형`, `단답형`, `text`, `input` |
| `type: "blank"` | `fillblank`, `fill_blank`, `빈칸`, `빈칸형`, `cloze` |
| `type: "present"` | `presentation`, `발표`, `발표형`, `discussion`, `토의`, `토의형` |
| `type: "order"` | `ordering`, `sequence`, `순서`, `순서형`, `나열` |
| `question` | `prompt`, `text` |
| `options` | `choices` |
| `answerIndex` | `correctIndex`, `correct`(번호·정답보기 문자열), `answer`(문자열) |
| ox 정답 | `answer: true/false`, `answerIndex: 0/1`, `correct: "O"/"X"` |
| `pairs` | `matches`, `matchPairs`, `pairsList` · 각 쌍은 `{left,right}`, `{l,r}`, `{from,to}`, `[left,right]` · `{left:[...], right:[...]}` 도 허용 |
| `acceptedAnswers` | `accept`, `correctAnswers`, `answers`, `correctAnswer`, `answer`(문자열) — 쉼표/줄바꿈으로 나눠도 인식 |
| `items` | `orderItems`, `options`, `choices` |
| `answerOrder` | `correctOrder`, `order`, `sequence` — 번호 배열 또는 항목 문자열 배열 |
| `grade` | `gradeLevel` |
| `difficulty` | `level` |
| `imageUrl` | `image` |
| `explanationImageUrl` | `explanationImage` |
| `explanation` | `{ "text": "...", "image": "...", "youtube": { "url": "...", "start": 5 } }` 객체도 가능 |

- 최상위가 배열만 있어도 문제 목록으로 인식해요: `[ {...}, {...} ]`
- AI 답변에 ```` ```json ... ``` ```` 코드 블록, 인사말, "여기 퀴즈입니다!" 같은 설명글이 섞여도 JSON 부분만 뽑아 써요.
- 문제가 빠졌거나 형식이 틀리면 **몇 번 문제의 무엇이 잘못됐는지 한국어로** 알려 줘요.
  - 예: `3번 문제: 선택형 보기(options)는 4개 또는 5개가 필요해요. (현재 3개)`
  - 예: `2번 문제(선잇기형): pairs는 3~5쌍이 필요해요. (현재 2쌍)`
  - 예: `4번 문제(순서형): answerOrder에는 0~2 범위의 항목 번호가 들어가야 해요.`

---

## 4. Quizkiz 편집기에서 하는 일

1. 홈 → **[퀴즈 만들기 · AI 출제 · 직접 편집]**
2. **AI 출제 통로**에서 문제 수 · 학년(초1~고3) · 난이도(기초~심화)를 고르고 **[📋 어느 AI나 OK — 출제 프롬프트 복사]**
3. AI 채팅에 프롬프트를 붙여넣고, 교과서 PDF·페이지 캡처·자료를 함께 올림
4. AI가 만든 JSON을 통째로 복사
5. **[📥 JSON 붙여넣기 → 바로 불러오기]** → (새 퀴즈로 보관함에 저장 / 현재 퀴즈에 추가 / 덮어쓰기 선택) 또는 **`.json` 파일 올리기**
6. 편집기에서 질문·유형(7종)·보기·정답·시간·배점·이미지·유튜브(미리보기 포함)·해설을 다듬고 **[🏫 이 퀴즈로 수업 시작]**

> 왜 사이트에서 AI API를 직접 부르지 않나요?
> Quizkiz는 GitHub Pages에 공개되는 정적 사이트라 브라우저에 AI API 키를 넣으면 누구나 키를 볼 수 있고 요금이 새어 나갈 수 있어요.
> 대신 **어느 AI의 결과든 받아오는 범용 JSON 출제 통로**를 두었어요. 평소 쓰는 AI 아무거나로 문제를 만들고 결과만 가져오면 돼요!
