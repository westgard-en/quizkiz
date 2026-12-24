# 🤖 Quizkiz AI 출제 프롬프트 (Gemini · ChatGPT · Claude · 캔디스 어느 AI나 OK) · v1.3

> PDF·교과서 페이지·주석교과서·전자책·수업 자료를 **Gemini, ChatGPT, Claude, Groq, 캔디스 등 어느 AI에든** 올리고
> 아래 프롬프트를 그대로 붙여넣으면, Quizkiz가 바로 읽을 수 있는 **JSON 퀴즈**를 만들어 줘요.
> AI가 만든 답변을 **통째로 복사**해서 Quizkiz 편집기의
> **[📥 JSON 붙여넣기 → 바로 불러오기]** 에 붙여넣으면 끝! (```json 코드 블록이 섞여 있어도 자동으로 정리돼요)
>
> **v1.3부터**: 문제 수를 **1~50문제 사이 직접 입력**(예: 7, 12, 16, 25)할 수 있고,
> 제한 시간은 **기본 30초 · 길거나 읽기 많은 문제 60초** 규칙으로 통일했어요.

---

## 1. 바로 복사해서 쓰는 프롬프트 (기본: 10문제 · 초4 · 보통)

````
당신은 대한민국 초·중·고등학교 교실에서 쓸 퀴즈를 만드는 '출제 도우미'입니다.

첨부한 자료(교과서 PDF·전자책 페이지·주석교과서·수업 자료·그림)를 꼼꼼히 읽고, 아래 조건에 맞는 퀴즈를 만들어 주세요.

[출제 조건]
- 문제 수: 정확히 10문제 (전체 문제가 딱 10개여야 합니다)
- 대상 학년: 초4 (선택 가능: 초1, 초2, 초3, 초4, 초5, 초6, 중1, 중2, 중3, 고1, 고2, 고3)
- 난이도: 보통 (선택 가능: 기초, 기본, 보통, 응용, 심화)
- 문제 유형: 아래 7가지 중 자료와 학년에 맞게 골라 섞어 주세요.
  · choice(선택형): 보기 4개 또는 5개 + answerIndex
  · ox(OX): 맞으면 O, 틀리면 X
  · match(선잇기형): pairs 3~5쌍 { "left": "...", "right": "..." }
  · short(서술형): 주관식 입력 + acceptedAnswers(정답으로 인정할 답 여러 개)
  · blank(빈칸형): 질문에 * (또는 초성 ㅅㄱㅅㄱ)로 빈칸을 두고 acceptedAnswers 여러 개
  · present(발표형): 정답·점수 없이 말로 발표·토의하는 문제
  · order(순서형): items 3~6개 + 정답 순서 answerOrder(항목 번호 0부터)
- 모든 문제는 첨부 자료(교과서·주석교과서)에 근거해야 하며, 자료에 없는 내용을 지어내지 마세요.
- 자료 전체 범위에서 고르게 출제하고, 선택형 보기에는 그럴듯한 오답을 넣어 주세요.

[제한 시간(timeLimit) 규칙 — 꼭 지켜 주세요]
- 기본 30초: OX, 짧은 선택형, 짧은 빈칸형·서술형
- 60초: 선지가 길거나 읽기·조작량이 많은 문제 — 긴 지문·긴 보기 선택형, 선잇기형(match), 순서형(order), 생각할 시간이 필요한 서술형
- 발표형(present)은 0

[출력 형식 — 꼭 지켜 주세요]
- JSON 코드 블록 1개만 출력하세요. 그 안에 JSON 객체 하나만 넣고, 앞뒤 인사말·설명은 최소화하세요(가능하면 쓰지 마세요).
- 모든 글은 한국어로 쓰세요. 키 이름은 아래 예시와 똑같이 쓰세요.

```json
{
  "title": "퀴즈 제목 (예: 4학년 과학 2단원 — 물의 상태 변화)",
  "description": "퀴즈 한 줄 소개",
  "grade": "초4",
  "difficulty": "보통",
  "questions": [
    {
      "type": "choice",
      "question": "질문 문장 (짧은 선택형 · 30초)",
      "options": ["보기1", "보기2", "보기3", "보기4"],
      "answerIndex": 0,
      "timeLimit": 30,
      "points": 1000,
      "imageUrl": "",
      "youtubeUrl": "",
      "youtubeStart": 0,
      "explanation": "정답인 이유를 학생 눈높이로 2~3문장 설명 (자료 근거)",
      "explanationImageUrl": "",
      "explanationYoutubeUrl": "",
      "explanationYoutubeStart": 0
    },
    {
      "type": "choice",
      "question": "보기가 5개이고 선지가 긴 선택형 질문 (60초)",
      "options": ["보기1", "보기2", "보기3", "보기4", "보기5"],
      "answerIndex": 4,
      "timeLimit": 60,
      "points": 1000,
      "explanation": "정답인 이유 설명"
    },
    {
      "type": "ox",
      "question": "맞으면 O, 틀리면 X인 문장",
      "options": ["O", "X"],
      "answerIndex": 0,
      "timeLimit": 30,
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
      "timeLimit": 60,
      "points": 1000,
      "explanation": "각 낱말의 뜻을 떠올려 짝지어 보세요."
    },
    {
      "type": "short",
      "question": "생각할 시간이 필요한 서술형 질문 (60초)",
      "acceptedAnswers": ["삼일운동", "31운동", "31 운동", "삼일 운동"],
      "timeLimit": 60,
      "points": 1000,
      "explanation": "여러 표현 중 하나만 써도 정답으로 인정해요."
    },
    {
      "type": "blank",
      "question": "김부식이 쓴 역사서는 ****이다.",
      "acceptedAnswers": ["삼국사기", "삼국 사기"],
      "timeLimit": 30,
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
      "timeLimit": 60,
      "points": 1000,
      "explanation": "물이 증발해 수증기가 되고, 구름이 되어 비로 내려와요."
    }
  ]
}
```

[규칙]
1. type 값은 "choice", "ox", "match", "short", "blank", "present", "order" 중 하나만 쓰세요. ("mc"도 선택형으로 인식돼요)
2. choice(선택형): options는 4개 또는 5개이고 서로 다른 내용이어야 합니다. answerIndex는 0부터 시작하는 정답 보기 번호(0~3 또는 0~4)입니다.
3. ox: options는 ["O", "X"] 그대로. answerIndex는 0(O, 맞다) 또는 1(X, 아니다).
4. match(선잇기형): pairs는 3~5쌍이고 각 쌍은 { "left": "...", "right": "..." } 입니다. timeLimit은 60입니다.
5. short(서술형): acceptedAnswers에 정답으로 인정할 표현을 1개 이상 넣고, 동의어·띄어쓰기 변형까지 여러 개 만들어 주세요. 예: ["삼일운동", "31운동", "31 운동", "삼일 운동"].
6. blank(빈칸형): question 안에 빈칸 자리를 * 여러 개(예: ****) 또는 초성(예: ㅅㄱㅅㄱ)으로 표시하고, acceptedAnswers에 정답과 변형을 여러 개 넣으세요.
7. present(발표형): 정답이 없는 문제입니다. acceptedAnswers·answerIndex를 넣지 말고, timeLimit은 0, points는 0으로 두세요.
8. order(순서형): items는 3~6개, answerOrder는 정답 순서대로 items의 번호(0부터 시작)를 나열합니다. 예: items ["물","수증기","구름","비"] → answerOrder [0,1,2,3]. timeLimit은 60입니다.
9. timeLimit: 기본 30초(OX, 짧은 choice, 짧은 blank·short) · 긴 지문이나 긴 보기 choice, match, order, 생각이 필요한 short는 60초 · present는 0. points는 1000으로 통일하세요(present는 0).
10. grade는 초1~고3 중 하나, difficulty는 기초·기본·보통·응용·심화 중 하나를 top-level에 꼭 넣으세요.
11. explanation은 교과서·주석교과서·첨부 자료에 근거해 반드시 작성하세요. 왜 정답인지와 헷갈리는 부분을 학생 눈높이로 2~3문장 설명합니다.
12. 정답 누출 금지: 문제 문장·보기 안에 정답을 그대로 알려 주거나 정답이 드러나는 힌트를 넣지 마세요. 정답과 정답인 이유는 explanation에만 쓰세요.
13. imageUrl·explanationImageUrl은 정확하고 공개된 이미지 주소가 있을 때만 넣고, 없으면 ""로 두세요.
14. youtubeUrl·explanationYoutubeUrl은 정확한 유튜브 주소(https://www.youtube.com/watch?v=... 또는 https://youtu.be/...)가 있을 때만 넣고, 없으면 ""로 두세요. youtubeStart는 영상 시작 초(정수, 없으면 0)입니다.
15. 출력하기 전에 문제 수가 정확히 10문제인지, timeLimit이 30/60 규칙에 맞는지, JSON이 유효한지(쉼표·따옴표·괄호) 다시 확인하세요.
````

> Quizkiz 편집기의 **[📋 어느 AI나 OK — 출제 프롬프트 복사]** 버튼을 쓰면
> **문제 수(빠른 선택 5/10/15 또는 1~50 직접 입력)** · **학년(초1~고3)** · **난이도(기초/기본/보통/응용/심화)** 가 자동으로 이 프롬프트에 들어가요.

### 조건 바꿔 쓰기
- **문제 수**: 위 프롬프트의 `정확히 10문제` 부분만 `정확히 7문제` / `정확히 12문제` / `정확히 16문제` / `정확히 25문제` 처럼 바꾸면 돼요. (앱에서는 1~50 사이 숫자를 직접 입력하면 자동으로 들어가요)
- **학년**: `대상 학년:` 뒤를 `초1` ~ `고3` 중 하나로 바꿔 주세요.
- **난이도**: `난이도:` 뒤를 `기초` / `기본` / `보통` / `응용` / `심화` 중 하나로 바꿔 주세요.
- **자료가 여러 쪽일 때**: "자료의 1~10쪽에서 고르게" 처럼 범위를 적어 주면 더 좋아요.
- **결과가 10문제보다 적게 나올 때**: "문제가 부족해요. 정확히 10문제로 다시 출력해 주세요. JSON 코드 블록 1개만!" 이라고 한 번 더 요청하세요.

### ⏱ 제한 시간(30초 / 60초) 규칙 한눈에 보기
| 유형 | 기본 | 60초로 올릴 때 |
|---|---|---|
| `ox` | **30초** | — |
| `choice` 선택형 | **30초** (짧은 문제·짧은 보기) | 긴 지문·긴 보기 (선지가 길거나 읽을 양이 많을 때) |
| `blank` 빈칸형 | **30초** (짧은 빈칸) | 빈칸이 여러 개거나 읽을 문장이 길 때 |
| `short` 서술형 | **30초** (짧은 답) | 생각할 시간이 필요한 서술형 |
| `match` 선잇기형 | **60초** | (기본 60초) |
| `order` 순서형 | **60초** | (기본 60초) |
| `present` 발표형 | **0** | — |

---

## 2. Quizkiz JSON 스키마 (v1.3 · 범용 형식)

```json
{
  "title": "퀴즈 제목",
  "description": "퀴즈 소개 (선택)",
  "grade": "초4",
  "difficulty": "보통",
  "questions": [
    { "type": "choice", "question": "질문", "options": ["보기1","보기2","보기3","보기4"], "answerIndex": 0, "timeLimit": 30, "points": 1000 },
    { "type": "choice", "question": "5지 질문", "options": ["보기1","보기2","보기3","보기4","보기5"], "answerIndex": 4, "timeLimit": 60 },
    { "type": "ox", "question": "맞으면 O, 틀리면 X", "options": ["O","X"], "answerIndex": 0, "timeLimit": 30 },
    { "type": "match", "question": "짝을 이어 보세요", "pairs": [ { "left": "A", "right": "가" }, { "left": "B", "right": "나" }, { "left": "C", "right": "다" } ], "timeLimit": 60 },
    { "type": "short", "question": "주관식 질문", "acceptedAnswers": ["정답", "다른 정답 표현"], "timeLimit": 30 },
    { "type": "blank", "question": "빈칸 문제 ****", "acceptedAnswers": ["삼국사기", "삼국 사기"], "timeLimit": 30 },
    { "type": "present", "question": "발표·토의 질문", "timeLimit": 0, "points": 0 },
    { "type": "order", "question": "순서대로 나열하세요", "items": ["첫째","둘째","셋째"], "answerOrder": [0, 1, 2], "timeLimit": 60 }
  ]
}
```

| 키 | 필수 | 설명 |
|---|---|---|
| `title` | 권장 | 퀴즈 제목 |
| `description` | 선택 | 퀴즈 한 줄 소개 |
| `grade` | 권장 | 학년 — `초1`~`고3` (12단계) |
| `difficulty` | 권장 | 난이도 — `기초` / `기본` / `보통` / `응용` / `심화` (5단계) |
| `questions[]` | 필수 | 문제 배열 (1개 이상) |
| `type` | 필수 | `choice`(선택형) · `ox` · `match`(선잇기형) · `short`(서술형) · `blank`(빈칸형) · `present`(발표형) · `order`(순서형) |
| `question` | 필수 | 질문 문장 (정답을 그대로 알려 주지 마세요) |
| `options` | choice 필수 | **4개 또는 5개**의 보기 (문자열 배열, 서로 다른 내용) |
| `answerIndex` | choice/ox 필수 | choice: `0`~(보기 수-1) 정답 보기 위치(0부터) · ox: `0`(O, 맞다) 또는 `1`(X, 아니다) |
| `pairs` | match 필수 | **3~5쌍** `{ "left": "...", "right": "..." }` |
| `acceptedAnswers` | short/blank 필수 | 정답으로 인정할 답 배열 (1개 이상 · 동의어·변형 포함) |
| `items` | order 필수 | 순서대로 나열할 항목 **3~6개** |
| `answerOrder` | order 필수 | 정답 순서대로 `items`의 번호(0부터) 나열. 모든 항목을 한 번씩 |
| `timeLimit` | 권장 | 제한 시간(초). **기본 30** (OX·짧은 선택형·짧은 빈칸/서술) · **60** (긴 지문·긴 보기 선택형, 선잇기, 순서, 고민 필요한 서술) · present는 `0`. 생략 시 30 |
| `points` | 권장 | 배점. 기본 `1000` (present는 `0`) |
| `imageUrl` | 선택 | 문제 화면 이미지 주소. 없으면 `""` |
| `youtubeUrl` | 선택 | 문제 화면 유튜브 주소. 없으면 `""` |
| `youtubeStart` | 선택 | 유튜브 시작 초(정수). 없으면 `0` |
| `explanation` | 필수 권장 | 해설 텍스트 — 교과서·주석교과서·자료 근거로 학생 눈높이 2~3문장 |
| `explanationImageUrl` | 선택 | 해설 이미지 주소 |
| `explanationYoutubeUrl` | 선택 | 해설 유튜브 주소 |
| `explanationYoutubeStart` | 선택 | 해설 유튜브 시작 초(정수) |

### 유형별 동작 규칙 (중요)
- **choice(선택형)** — 보기 4개 또는 5개. 화면에는 **숫자 배지 `1 · 2 · 3 · 4 · 5`** 로 보여요(5번은 보라색). 고르면 바로 제출, 빠를수록 점수가 높아요.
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
| `type: "choice"` | `mc`, `multiple`, `4지선다`, `5지선다`, `선택형`, `객관식` |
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
2. **AI 출제 통로**에서 문제 수(빠른 선택 `5 / 10 / 15` 또는 **직접 숫자 입력 1~50**) · 학년(초1~고3) · 난이도(기초~심화)를 고르고 **[📋 어느 AI나 OK — 출제 프롬프트 복사]**
3. AI 채팅에 프롬프트를 붙여넣고, 교과서 PDF·페이지 캡처·자료를 함께 올림
4. AI가 만든 JSON을 통째로 복사
5. **[📥 JSON 붙여넣기 → 바로 불러오기]** → (새 퀴즈로 보관함에 저장 / 현재 퀴즈에 추가 / 덮어쓰기 선택) 또는 **`.json` 파일 올리기**
6. 편집기에서 질문·유형(7종)·보기·정답·시간(기본 30초)·배점·이미지·유튜브(미리보기 포함)·해설을 다듬고 **[🏫 이 퀴즈로 수업 시작]**

> 왜 사이트에서 AI API를 직접 부르지 않나요?
> Quizkiz는 GitHub Pages에 공개되는 정적 사이트라 브라우저에 AI API 키를 넣으면 누구나 키를 볼 수 있고 요금이 새어 나갈 수 있어요.
> 대신 **어느 AI의 결과든 받아오는 범용 JSON 출제 통로**를 두었어요. 평소 쓰는 AI 아무거나로 문제를 만들고 결과만 가져오면 돼요!

---

## 5. ✨ Gemini(제미나이) 출제 최적화 · Gemini Gem 등록 팁 — Gem에 한 번 등록해 두고 PDF만 올리기

Gemini는 PDF·이미지를 통째로 읽고 **JSON 코드 블록**을 깔끔하게 뽑아 줘서 Quizkiz와 궁합이 좋아요.
매번 프롬프트를 붙여넣지 않으려면 **Gem(맞춤 Gemini)** 에 한 번만 저장해 두세요.

### Gem 등록 (1회, 3분)
1. Gemini 앱/웹에서 **Gem(맞춤 Gemini) → 새 Gem 만들기** (gemini.google.com → 왼쪽 `Gems` → `+ 새 Gem`)
2. **이름**: `Quizkiz 출제 도우미`
3. **지침(Instructions)** 칸에 위 **1번 프롬프트**를 그대로 붙여넣기
   - 조건을 바꾸고 싶으면 `정확히 10문제`, `대상 학년: 초4`, `난이도: 보통` 부분만 고쳐 저장하면 돼요. (예: `정확히 16문제`, `대상 학년: 초5`, `난이도: 응용`)
   - 여러 학년을 쓸 거라면 지침의 `정확히 10문제`는 그대로 두고, 대화할 때 **"이번엔 초5 · 응용 · 12문제로!"** 라고 한 줄만 덧붙여도 잘 따라와요.
4. 저장 후 그 Gem을 열고 **교과서 페이지 캡처·PDF를 첨부** → 질문 칸에 `이 자료로 퀴즈를 만들어 주세요.` 만 입력 → 전송
5. Gemini가 내놓은 **```json 코드 블록을 통째로 복사** → Quizkiz 편집기의 **[📥 JSON 붙여넣기 → 바로 불러오기]**

### 자주 쓰는 한 줄 요청 (Gem 대화창에 덧붙이기)
- `이번엔 초5 · 응용 · 16문제로, 선택형 8개 + OX 3개 + 빈칸 3개 + 순서형 2개로 섞어 주세요.`
- `선지가 긴 선택형과 선잇기형은 60초, 나머지는 30초로 해 주세요.`
- `문제가 12개보다 적어요. 정확히 12문제로 JSON 코드 블록 1개만 다시 출력해 주세요.`
- `해설은 주석교과서 표현을 살려 2~3문장으로, 문제 문장에는 정답이 드러나지 않게 써 주세요.`
- `정답이 여러 표현으로 인정되면 acceptedAnswers에 동의어·띄어쓰기 변형까지 넣어 주세요.`

### Gemini에서 잘 나오게 하는 작은 습관
- PDF는 **쪽수가 적은 단원 단위**로 올리면 문제가 자료 밖으로 새지 않아요. 여러 쪽이면 `1~10쪽에서 고르게` 처럼 범위를 말해 주세요.
- 답변이 코드 블록으로 안 나오면 `JSON 코드 블록 1개만 출력해 주세요.` 한 줄만 다시 요청하면 돼요.
- 사진·캡처가 흐리면 Gemini가 글자를 잘못 읽을 수 있어요. 글자가 또렷한 캡처를 쓰거나 PDF 원본을 올려 주세요.
- NotebookLM을 쓴다면 노트북에 자료를 올린 뒤 같은 프롬프트를 질문으로 붙여넣고, 답변의 JSON 코드 블록만 복사하면 돼요. (형식이 조금 틀려도 Quizkiz가 자동으로 정리하고, 잘못된 곳을 한국어로 알려 줘요)
