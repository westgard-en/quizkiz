# 🤖 Quizkiz AI 출제 프롬프트 (어느 AI나 OK)

> PDF·교과서 페이지·전자책·수업 자료를 **ChatGPT, Claude, Gemini, Groq, 캔디스 등 어느 AI에든** 올리고
> 아래 프롬프트를 그대로 붙여넣으면, Quizkiz가 바로 읽을 수 있는 **JSON 퀴즈**를 만들어 줘요.
> AI가 만든 답변을 **통째로 복사**해서 Quizkiz 편집기의
> **[📥 JSON 붙여넣기 → 바로 불러오기]** 에 붙여넣으면 끝! (```json 코드 블록이 섞여 있어도 자동으로 정리돼요)

---

## 1. 바로 복사해서 쓰는 프롬프트 (기본: 10문제)

```
당신은 대한민국 초등학교 교실에서 쓸 퀴즈를 만드는 '출제 도우미'입니다.

첨부한 자료(교과서 PDF·전자책 페이지·수업 자료·그림)를 꼼꼼히 읽고, 아래 조건에 맞는 퀴즈를 만들어 주세요.

[출제 조건]
- 문제 수: 정확히 10문제
- 대상 학년/난이도: 초등학생 눈높이 · 보통 난이도
- 문제 유형: 4지선다(mc) 위주로, 필요하면 OX(ox) 문제를 1~2개 섞어 주세요.
- 모든 문제는 첨부 자료에 근거해야 하며, 자료에 없는 내용을 지어내지 마세요.
- 자료 전체 범위에서 고르게 출제하고, 보기에는 그럴듯한 오답을 넣어 주세요.

[출력 형식 — 꼭 지켜 주세요]
- 오직 하나의 JSON 객체만 출력하세요. 인사말, 설명글, 마크다운 코드 블록(```)을 붙이지 마세요.
- 모든 글은 한국어로 쓰세요. 키 이름은 아래 예시와 똑같이 쓰세요.

{
  "title": "퀴즈 제목 (예: 4학년 과학 2단원 — 물의 상태 변화)",
  "description": "퀴즈 한 줄 소개",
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
      "explanation": "정답인 이유를 초등학생 눈높이로 2~3문장 설명",
      "explanationImageUrl": "",
      "explanationYoutubeUrl": "",
      "explanationYoutubeStart": 0
    },
    {
      "type": "ox",
      "question": "맞으면 O, 틀리면 X인 문장",
      "options": ["O", "X"],
      "answerIndex": 0,
      "timeLimit": 10,
      "points": 1000,
      "explanation": "정답인 이유 설명",
      "explanationImageUrl": "",
      "explanationYoutubeUrl": "",
      "explanationYoutubeStart": 0
    }
  ]
}

[규칙]
1. type: 4지선다는 "mc", OX는 "ox".
2. mc: options는 정확히 4개이고 서로 다른 내용이어야 합니다. answerIndex는 0~3 중 정답 보기의 위치(0부터 시작)입니다.
3. ox: options는 ["O", "X"] 그대로. answerIndex는 0(O, 맞다) 또는 1(X, 아니다).
4. timeLimit: mc는 15~25초, ox는 10초를 권장합니다. points는 1000으로 통일하세요.
5. explanation에는 왜 정답인지, 헷갈리는 부분을 반드시 설명하세요.
6. imageUrl·explanationImageUrl은 정확하고 공개된 이미지 주소가 있을 때만 넣고, 없으면 ""로 두세요.
7. youtubeUrl·explanationYoutubeUrl은 정확한 유튜브 주소(https://www.youtube.com/watch?v=... 또는 https://youtu.be/...)가 있을 때만 넣고, 없으면 ""로 두세요. youtubeStart는 영상 시작 초(정수, 없으면 0)입니다.
8. 출력하기 전에 JSON이 유효한지(쉼표·따옴표·괄호) 다시 확인하세요.
```

> Quizkiz 편집기의 **[📋 어느 AI나 OK — 출제 프롬프트 복사]** 버튼을 쓰면
> **문제 수(5/10/15)** 와 **학년·난이도**가 자동으로 이 프롬프트에 들어가요.

### 조건 바꿔 쓰기
- **문제 수**: 위 프롬프트의 `정확히 10문제` 부분만 `정확히 5문제` / `정확히 15문제` 로 바꾸면 돼요.
- **학년·난이도**: `대상 학년/난이도:` 뒤를 `초등 3학년 · 쉬움` 처럼 바꿔 주세요.
- **자료가 여러 쪽일 때**: "자료의 1~10쪽에서 고르게" 처럼 범위를 적어 주면 더 좋아요.
- **결과가 10문제보다 적게 나올 때**: "문제가 부족해요. 정확히 10문제로 다시 출력해 주세요. JSON만!" 이라고 한 번 더 요청하세요.

---

## 2. Quizkiz JSON 스키마 (범용 형식)

```json
{
  "title": "퀴즈 제목",
  "description": "퀴즈 소개 (선택)",
  "questions": [
    {
      "type": "mc",
      "question": "질문",
      "options": ["보기1", "보기2", "보기3", "보기4"],
      "answerIndex": 0,
      "timeLimit": 20,
      "points": 1000,
      "imageUrl": "https://... 또는 images/파일명.jpg",
      "youtubeUrl": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
      "youtubeStart": 10,
      "explanation": "해설 텍스트",
      "explanationImageUrl": "https://... 또는 images/파일명.jpg",
      "explanationYoutubeUrl": "https://youtu.be/YYYYYYYYYYY?t=30",
      "explanationYoutubeStart": 30
    },
    {
      "type": "ox",
      "question": "맞으면 O, 틀리면 X인 문장",
      "options": ["O", "X"],
      "answerIndex": 0,
      "timeLimit": 10,
      "points": 1000,
      "explanation": "해설 텍스트"
    }
  ]
}
```

| 키 | 필수 | 설명 |
|---|---|---|
| `title` | 권장 | 퀴즈 제목 |
| `description` | 선택 | 퀴즈 한 줄 소개 |
| `questions[]` | 필수 | 문제 배열 (1개 이상) |
| `type` | 필수 | `"mc"`(4지선다) 또는 `"ox"`(참/거짓) |
| `question` | 필수 | 질문 문장 |
| `options` | mc 필수 | **정확히 4개**의 보기 (문자열 배열, 서로 다른 내용) |
| `answerIndex` | 필수 | mc: `0`~`3` 정답 보기 위치(0부터) · ox: `0`(O, 맞다) 또는 `1`(X, 아니다) |
| `timeLimit` | 권장 | 제한 시간(초). mc 15~25, ox 10 권장. 생략 시 20 |
| `points` | 권장 | 배점. 기본 `1000` |
| `imageUrl` | 선택 | 문제 화면 이미지 주소. 없으면 `""` |
| `youtubeUrl` | 선택 | 문제 화면 유튜브 주소. 없으면 `""` |
| `youtubeStart` | 선택 | 유튜브 시작 초(정수). 없으면 `0` |
| `explanation` | 권장 | 해설 텍스트 (초등학생 눈높이 2~3문장) |
| `explanationImageUrl` | 선택 | 해설 이미지 주소 |
| `explanationYoutubeUrl` | 선택 | 해설 유튜브 주소 |
| `explanationYoutubeStart` | 선택 | 해설 유튜브 시작 초(정수) |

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
| `type: "mc"` | `type: "choice"`, `"4지선다"` 등 (그 외는 4지선다로 처리) |
| `question` | `prompt`, `text` |
| `options` | `choices` |
| `answerIndex` | `correctIndex`, `correct`(번호·정답보기 문자열), `answer`(문자열) |
| ox 정답 | `answer: true/false`, `answerIndex: 0/1`, `correct: "O"/"X"` |
| `imageUrl` | `image` |
| `explanationImageUrl` | `explanationImage` |
| `explanation` | `{ "text": "...", "image": "...", "youtube": { "url": "...", "start": 5 } }` 객체도 가능 |

- 최상위가 배열만 있어도 문제 목록으로 인식해요: `[ {...}, {...} ]`
- AI 답변에 ```` ```json ... ``` ```` 코드 블록, 인사말, "여기 퀴즈입니다!" 같은 설명글이 섞여도 JSON 부분만 뽑아 써요.
- 문제가 빠졌거나 형식이 틀리면 **몇 번 문제의 무엇이 잘못됐는지 한국어로** 알려 줘요.
  (예: `3번 문제: 보기(options)는 정확히 4개가 필요해요. (현재 3개)`)

---

## 4. Quizkiz 편집기에서 하는 일

1. 홈 → **[퀴즈 만들기 · AI 출제 · 직접 편집]**
2. **AI 출제 통로**에서 문제 수·학년/난이도를 고르고 **[📋 어느 AI나 OK — 출제 프롬프트 복사]**
3. AI 채팅에 프롬프트를 붙여넣고, 교과서 PDF·페이지 캡처·자료를 함께 올림
4. AI가 만든 JSON을 통째로 복사
5. **[📥 JSON 붙여넣기 → 바로 불러오기]** → (기존 문제에 추가 / 이 퀴즈로 불러오기 선택) 또는 **`.json` 파일 올리기**
6. 편집기에서 질문·보기·정답·시간·배점·이미지·유튜브(미리보기 포함)·해설을 다듬고 **[🏫 이 퀴즈로 수업 시작]**

> 왜 사이트에서 AI API를 직접 부르지 않나요?
> Quizkiz는 GitHub Pages에 공개되는 정적 사이트라 브라우저에 AI API 키를 넣으면 누구나 키를 볼 수 있고 요금이 새어 나갈 수 있어요.
> 대신 **어느 AI의 결과든 받아오는 범용 JSON 출제 통로**를 두었어요. 평소 쓰는 AI 아무거나로 문제를 만들고 결과만 가져오면 돼요!
