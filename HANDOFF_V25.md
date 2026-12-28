# Quizkiz HANDOFF — v2.5.0 작업 지시서

| 기준 시각 | 라이브 버전 | 최신 커밋 | 저장소 퀴즈 | 열린 이슈 |
|---|---|---|---|---|
| 2026-12-28 15:15 KST | `v2.4.2` | `70ddfb3` | **24개** (`quizzes/index.json`) | **0개** (`#1`~`#8` 전부 CLOSED) |

- 라이브: https://westgard-en.github.io/quizkiz/ · 저장소: https://github.com/westgard-en/quizkiz
- 읽는 순서: `STATUS.md` → 이 문서. 이 문서 하나로 **v2.5.0을 한 번에** 패치할 수 있게 정리했어요.

---

## 1. 현재 상태 (2026-12-28 15:15 KST)

- 버전 표기: `js/utils.js` `APP_VERSION = '2.4.2'` · `index.html` `<meta name="quizkiz-version" content="2.4.2">` · `<body data-app-version="2.4.2">` · `.soon-badge` 문구.
- 오늘(2026-12-28) 직접 배포 완료:

| 버전 / 배포 | 커밋 | 내용 |
|---|---|---|
| `v2.3.0` | `933799b` | 개인 자유 속도 · 개인 미니게임 · 적응형 난이도 (#7·#8 마무리) |
| `v2.4.0` | `be13cb1` | 4배 오일파스텔 아바타 80/80/80 (524,880 조합, #2 CLOSED) |
| `v2.4.1` | `d3aa2d3` | `RF_MINI_MS` 미정의 수정 · `{학생N}` 치환 + 가상 이름 20종 · `avatarChoose` 기본 ON · 트랙 아바타 2배 + 달리기 모션 |
| `v2.4.2` | `0c97075` | 아바타 모자 착용 시 가로 중앙 정렬 수정 |
| `Q-014~Q-016` | `70ddfb3` | 겨울방학 안전교육 쉬움 3세트(각 30문항 = 90문항) 무인 배포 |

- 열린 GitHub Issue **0개** (`#1`~`#8` 모두 CLOSED). v2.5.0은 새 이슈 없이 **이 문서가 스펙 원본**입니다.

### 코드 지도 (v2.4.2 기준 · 전역 함수 공유 · 빌드 도구 없음)

| 파일 | 맡은 것 |
|---|---|
| `index.html` | 교사 홈 `#screen-home`(`data-class-cat="class\|game\|solo"` 3갈래 + 「퀴즈 저장소」), 화면 섹션 `#screen-*`, 스크립트 로드 순서 |
| `app.js` | `showScreen(name)` · `goHome()` · `handleGo(target)` · `startTeacherCategory(cat)` · `enterTeacherHome()` |
| `js/teacher-live.js` | `renderTeacherModePicker()` · `rcTimeCardHTML()` · `openTeacherRoom()` · 라운드 미니게임 선택(`raceV19MiniPick` 호출, 963행 부근) |
| `js/chase-v19.js` | 로봇 추격 규칙 — `chaseRobotAccel()` · `chaseRobotPos()` · `chaseTimeSummary()` · `chaseRoundVerdict()` |
| `js/race-mode.js` | 전자칠판 현황판 · `updateChaseClockUI()` · `chaseContact()` · `chaseEndRound()` · `raceV19MiniLabel` |
| `js/v23.js` | 개인 자유 속도 — `raceFreePickMini()`(보따리) · `raceFreeStartMini()` · watchdog |
| `js/spike-runner.js` | 「가시를 피해서」 미니게임 — `SPIKE_MODES` · `spikeMiniModeFor()` · `spikeMiniLabel()` · `raceV19MiniPick()` · `startSpikeGame()` · `spDraw*()` |
| `js/minigames-v2.js` | `startPoopGame()`(똥피하기) · `startMoleGame()`(두더지 팡팡) · `miniBanner()` |
| `js/student.js` | `miniShellHTML()` · `renderStudentMinigame()` · `renderSpikeDone()` · 결과 저장 |
| `js/coin-runner.js` | v1.8.1 8초 코인 러너(옛 엔진) — v2.4.2 현재 흐름에서 **호출 0회** (참고용) |
| `avatars.js` + `assets/avatars/v2/` | v2.4 레이어 아바타(캐릭터 80 · 악세서리 80 · 코스튬 80) |
| `style.css` | `.spike-runner` · `.sp-canvas`(2413행 부근) · `.dd-btns` · `.mole-*` · `.mg-banner` |

---

## 2. 다음 작업 스펙 — `v2.5.0` (Jwon님 확정 요청, 우선순위순)

**공통**: 버전 표기 3곳을 `2.5.0`으로(`js/utils.js` `APP_VERSION`, `index.html` `quizkiz-version` meta · `data-app-version` · `.soon-badge`), 새 js 파일을 만들면 `index.html`에서 `app.js` 앞에 `<script defer>` 추가. **보호 파일(4장)은 절대 수정 금지.** [1]~[7] 모두 반영이 목표입니다.

### [1] 로봇 추격 속도 고정 (최우선)

- **문제**: `chaseRobotAccel()`(js/chase-v19.js 71~78행)이 `0.86 + (round - 1) * 0.09 + gf * 0.10` 이라 라운드가 올라가고 게임 경과시간이 흐를수록 로봇이 빨라짐 → **2라운드 시작하자마자(3초 유예 뒤) 학생 위치 0에서 바로 잡혀 리셋**되는 문제.
- **변경**: 라운드 항(`round`)·게임 경과시간 항(`gf`)을 없애 **모든 라운드에서 같은 고정 배율**이 되게 통일. 기준값은 1라운드 초반이던 `0.86`(실제 체감을 해치지 않는 선에서 상수 하나로만 조정). `chaseRobotPos()`의 라운드 내 곡선(`Math.pow(t, 1.2)`)은 그대로 두되 **모든 라운드가 같은 곡선·같은 값**이 되게.
- **함께 고칠 문구**("라운드가 올라갈수록 로봇 가속" → "모든 라운드 같은 속도"):
  - `chaseTimeSummary()`(js/chase-v19.js 46행)
  - `rcTimeCardHTML()` 도움말(js/teacher-live.js "로봇은 라운드·시간이 지날수록 가속 🚀")
  - `TEACHER_PICKER_MODES` race `note`(js/teacher-live.js 207행 부근)
  - `race-mode.js` 주석(626행 부근 "다음 라운드 (로봇 가속)")
- **확인**: 같은 라운드 내 t에서 1라운드와 2라운드의 `chaseRobotPos` 값이 동일. `chaseContact`의 3초 유예는 유지.

### [2] 「가시를 피해서」 미니게임 원작 이식

지금은 파스텔 운동회 배경 + 학생 아바타(3층 레이어) + 4모드(기본·비행기·웨이브·화살표)입니다. 원작 「가시를 피해서」의 **네온 분위기 그대로** 돌아갑니다. **비행기·웨이브 모드는 제외**(실전은 기본 가시 피하기 1종).

- **캐릭터**: 학생 아바타 그리기(`spDrawAvatar`의 레이어 합성)를 쓰지 않고 **원작 캐릭터**를 재현 — 선택한 색(빨·주·노·초(기본)·파·남·보 7색)의 둥근 네모: 대각선 그라디언트 `light → main`, `stroke` 3px, 위쪽 흰 광택, 두 눈(어두운 사각형 + 흰 점). 색 값은 아래 원작 토큰 그대로.
- **분위기**: 원작 `THEMES` 6종 중 **매 판 랜덤**(직전 테마와 안 겹치게) — 하늘 3색 그라디언트, 지평선 글로우, 장식(stars/sun/city/clouds/bubbles/fireflies) 패럴랙스, 언덕 2겹, `groundTop/groundBody/groundLine` + 스크롤 바닥 눈금, `wallTop/wallBody/wallEdge`, `spikeFill/spikeShade/spikeOutline` 가시.
- **맵 항상 랜덤**: 지금 `spikeRunBasicLevel()`은 `miniSeed|mode|playerId`로 결정적(같은 판나 같은 시드는 같은 맵) → **매 판 새 랜덤 시드**(`Date.now()`+`Math.random()` 섞기)로. 가시·코인 배치가 매번 달라야 함. 단 `endX` 거리(8초에 닿는 길이)는 유지.
- **코인 → 네온 에너지 오브**: `spDrawCoins()`의 노란 원형(U×0.28)을 원작 **더블 점프 '햇빛 구슬'(`drawOrb`) 느낌**으로 교체: 바깥 노란 글로우(r×1.55), 천천히 도는 10줄기 광선(r×0.92~1.32), 진한 노랑 링(`#eab308`, r×0.82, 테두리 `#713f12`), 밝은 코어(`#fef08a`, r×0.56), 흰 중심(`#fff`, r×0.25), 은은한 맥동(±0.06). 크기는 대략 `U×0.30~0.34`. **먹으면 점수 +1** — 기존 `g.collected`·결과 저장 형식(`c|개수|스턴|2배|at|이름`)·`sparkle`·`pop` 사운드 그대로.
- **고정 비율 중앙 배치**(앞뒤로 길어짐 방지):
  ```css
  aspect-ratio: 16 / 9;
  max-width: min(96vw, 960px);
  max-height: 70dvh;
  ```
  `.sp-stage`/`.sp-canvas`를 이 비율로 고정하고 화면 가운데 정렬. 기존 `.sp-canvas { height: clamp(220px, 42vh, 420px); }`(2414행)와 모바일 미디어쿼리 `height: 80dvh`(2560행)는 제거/대체. 세로 화면(모바일)에서는 위아래가 **어두운 여백**(`#0f172a` 계열)으로 남고, **그 여백을 눌러도 점프 인식**돼야 함(터치 핸들러를 16:9 상자를 감싸는 바깥 래퍼에 걸기). 캔버스 내부는 `spMetrics()`가 실제 상자 크기로 계산 → 모든 기기에서 같은 `U/h` 체감.
- **문구 정리**: `spikeMiniLabel()`·`raceFreePickMini()` 제목·`miniShellHTML()` 라벨의 "🏃 아바타 대쉬" → **"🌵 가시를 피해서"**. HUD(모드·오브 개수)와 안내 문구는 16:9 상자 안/바로 위에 컴팩트하게.

<details>
<summary>원작 토큰 (원작 소스는 이 저장소에 없음 — 아래 값을 그대로 옮겨 쓰세요)</summary>

```js
const PLAYER_COLORS = [
  { id:'red',    light:'#f87171', main:'#ef4444', dark:'#b91c1c', stroke:'#450a0a', soft:'#fecaca', trail:'rgba(248,113,113,0.65)' },
  { id:'orange', light:'#fb923c', main:'#f97316', dark:'#c2410c', stroke:'#431407', soft:'#fed7aa', trail:'rgba(251,146,60,0.65)'  },
  { id:'yellow', light:'#fde047', main:'#eab308', dark:'#a16207', stroke:'#422006', soft:'#fef08a', trail:'rgba(253,224,71,0.65)'  },
  { id:'green',  light:'#4ade80', main:'#16a34a', dark:'#15803d', stroke:'#052e16', soft:'#86efac', trail:'rgba(134,239,172,0.55)' },
  { id:'blue',   light:'#60a5fa', main:'#2563eb', dark:'#1d4ed8', stroke:'#172554', soft:'#bfdbfe', trail:'rgba(96,165,250,0.65)'  },
  { id:'indigo', light:'#818cf8', main:'#4f46e5', dark:'#3730a3', stroke:'#1e1b4b', soft:'#c7d2fe', trail:'rgba(129,140,248,0.65)' },
  { id:'purple', light:'#c084fc', main:'#9333ea', dark:'#7e22ce', stroke:'#3b0764', soft:'#e9d5ff', trail:'rgba(192,132,252,0.65)' }
];
// 기본 초록(green)
const THEMES = [
  { name:'밤하늘 우주', skyTop:'#0b1026', skyMid:'#1e1b4b', skyBot:'#312e81', horizonGlow:'rgba(129,140,248,0.28)',
    hill1:'#17153a', hill2:'#0f1029', groundTop:'#4f46e5', groundBody:'#1e1b4b', groundLine:'#a5b4fc',
    wallTop:'#6366f1', wallBody:'#27245e', wallEdge:'#c7d2fe', spikeFill:'#e0e7ff', spikeShade:'#818cf8', spikeOutline:'#0f172a', deco:'stars' },
  { name:'노을 사막', skyTop:'#451a03', skyMid:'#c2410c', skyBot:'#fb923c', horizonGlow:'rgba(254,240,138,0.42)',
    hill1:'#9a3412', hill2:'#7c2d12', groundTop:'#f59e0b', groundBody:'#78350f', groundLine:'#fef08a',
    wallTop:'#fbbf24', wallBody:'#92400e', wallEdge:'#fef3c7', spikeFill:'#fef3c7', spikeShade:'#ea580c', spikeOutline:'#431407', deco:'sun' },
  { name:'네온 시티', skyTop:'#0f172a', skyMid:'#3b0764', skyBot:'#86198f', horizonGlow:'rgba(232,121,249,0.35)',
    hill1:'#1e1b4b', hill2:'#0f172a', groundTop:'#e879f9', groundBody:'#1e1033', groundLine:'#67e8f9',
    wallTop:'#22d3ee', wallBody:'#164e63', wallEdge:'#cffafe', spikeFill:'#fdf4ff', spikeShade:'#e879f9', spikeOutline:'#1e1033', deco:'city' },
  { name:'민트 초원', skyTop:'#0284c7', skyMid:'#38bdf8', skyBot:'#bae6fd', horizonGlow:'rgba(255,255,255,0.45)',
    hill1:'#34d399', hill2:'#10b981', groundTop:'#10b981', groundBody:'#065f46', groundLine:'#a7f3d0',
    wallTop:'#059669', wallBody:'#064e3b', wallEdge:'#d1fae5', spikeFill:'#f8fafc', spikeShade:'#94a3b8', spikeOutline:'#064e3b', deco:'clouds' },
  { name:'깊은 바다', skyTop:'#042f2e', skyMid:'#0f766e', skyBot:'#14b8a6', horizonGlow:'rgba(153,246,228,0.32)',
    hill1:'#115e59', hill2:'#083344', groundTop:'#2dd4bf', groundBody:'#042f2e', groundLine:'#ccfbf1',
    wallTop:'#0ea5e9', wallBody:'#0c4a6e', wallEdge:'#bae6fd', spikeFill:'#f0fdfa', spikeShade:'#5eead4', spikeOutline:'#042f2e', deco:'bubbles' },
  { name:'라벤더 숲', skyTop:'#2e1065', skyMid:'#6d28d9', skyBot:'#f0abfc', horizonGlow:'rgba(253,242,248,0.38)',
    hill1:'#4c1d95', hill2:'#3b0764', groundTop:'#c084fc', groundBody:'#3b0764', groundLine:'#f5d0fe',
    wallTop:'#a855f7', wallBody:'#4c1d95', wallEdge:'#f3e8ff', spikeFill:'#faf5ff', spikeShade:'#d8b4fe', spikeOutline:'#2e1065', deco:'fireflies' }
];
// 오브(더블 점프 '햇빛 구슬') 그리기 핵심: 글로우 → 10줄기 광선(회전) → #eab308 링 → #fef08a 코어 → #fff 중심
```
</details>

### [3] 두더지 팡팡 완전 제거

- 실전 미니게임 풀 = **① 「가시를 피해서」(네온 랜덤) · ② 「똥피하기」** 2종만.
- `raceV19MiniPick()`(js/spike-runner.js 34~39행): `s % 3` 3종 균등 → **2종**(똥피하기 laser / 가시를 피해서 coin)만 나오게. 두더지(mode 5) 등장 0.
- `raceFreePickMini()`(js/v23.js 414~430행): 보따리 `['poop','mole','dash']` → **`['poop','dash']`**(똥피하기·가시를 피해서 교대). `'mole'` 분기 삭제.
- `startMoleGame()` · `MOLE_MODE` · `MOLE_SVG` · `.mole-*` CSS · `spikeMiniModeFor()/spikeMiniLabel()`의 mole 분기 제거(또는 도달 불가로 정리). 교사 화면 안내 문구 `TEACHER_PICKER_MODES` note·`renderTeacherModePicker` 문구에서 "🔨 두더지 팡팡" 삭제 → "💩 똥피하기 · 🌵 가시를 피해서".
- 결과 저장 형식(`mini/c…` coin, `mini/l…` laser)은 그대로.

### [4] 똥피하기 화면 화살표 버튼 제거

- `startPoopGame()`(js/minigames-v2.js 13~26행) 마크업의 `<div class="dd-btns"><button data-dd="-1">◀</button><button data-dd="1">▶</button></div>` 삭제 → **터치 드래그 + PC ←/→ 방향키만** 유지(이미 동작).
- `$$('[data-dd]')` 바인딩 · `.dd-btns` CSS(2497~2498행) 정리. `js/v22.js` 61행의 `.dd-btns` 참조도 함께 확인.

### [5] 교사 메뉴 `🧪 미니게임 테스트` 전용 창구 신설

- 교사 홈(`#screen-home` `.teacher-home`)에 **`🧪 미니게임 테스트`** 버튼/카드 추가.
- **방 개설 없이**(교사 로그인 상태에서, Firebase·PIN 없이) 「가시를 피해서」·「똥피하기」를 골라 단독 실행 → 난이도·비율·터치감 즉시 확인. 끝내기 버튼(또는 8초 후 자동 종료) + "다시" 버튼.
- 구현 힌트: 새 화면 `#screen-minitest`(또는 홈 모달) + 새 파일(예: `js/mini-test.js`, `app.js` 앞에 `<script defer>`). `startSpikeGame`/`startPoopGame`이 기대하는 `room.meta`·`S` 전역에 맞춘 **테스트용 가짜 room/meta**(`freePersonal:true`, `miniKind:'laser'|'coin'`, `miniMode:1|0`, `miniStartedAt/EndsAt`)를 만들고, Firebase 저장(`adapter.set`)은 호출하지 않게 가드. 방이 열려 있으면 기존 `leaveCurrentScreen` 흐름으로 방 닫기 확인 후 진입.
- 같은 화면에 **"통과한 게임만 실전 투입"** 한 줄 안내. [2]의 16:9 중앙 배치를 그대로 써서 실전과 같은 비율로 보여 줄 것.

### [6] 교사 첫 화면 모드·퀴즈 분리 선택 (#18)

- 지금: 교사 홈 `수업하기` → `data-class-cat`(class/game/solo) → `renderTeacherModePicker()` 안에 현재 선택된 퀴즈가 붙어 있고 `방 열기 →` 버튼.
- 변경: 한 화면에서 **① `수업용 / 게임 / 반복` 선택**과 **② `퀴즈 선택`**을 분리 배치하고, **둘 다 고른 뒤 `시작하기`** 버튼으로 진입.
  - `수업용` = 일반 수업용(class) · `게임` = 로봇 추격(race) · `반복` = solo
  - 퀴즈 선택: 저장소 퀴즈 24개(+내 퀴즈) 목록에서 고르기. 선택 전에는 `시작하기` 비활성 + 안내, 이미 고른 퀴즈(`state.quiz`)가 있으면 기본 선택.
  - 게임 모드 진입 뒤의 [① 게임 선택=로봇 추격 모드] · [② 게임 제한시간] · [③ 기본 설정] 구조는 유지.
- `th-class-opt`·`startTeacherCategory`·`renderTeacherModePicker`·`openTeacherRoom` 흐름과 충돌 없이 정리. 모바일에서 목록·버튼이 한 손으로 누르기 쉽게(터치 44px 이상).

### [7] 바깥 `🧪 아바타 미리보기` 창구 준비

- 교사 홈에 **`🧪 아바타 미리보기`** 진입점(버튼/카드)을 만들어 두고, 지금은 v2.4 레이어 아바타(캐릭터·악세서리·코스튬) 1종/랜덤을 크게 보여 주는 간단한 화면으로.
- 목적: 추후 **v3 일체형 동물 애니메이션 WebP**를 이 창구에서 먼저 보고 통과하면 실전 아바타로 채택. 파일 규격(예: `assets/avatars/v3/<id>.webp`, 240×240, 4프레임, 투명)만 주석으로 적어 두고 **실제 연동은 v3에서**.
- 기존 `avatars.js` 로직·`assets/avatars/`는 건드리지 않기.

---

## 3. 아바타 방향 전환 (`v3` 예고 — 피클이 이미지 제작 중)

- v2.4.x의 **레이어 합성**(캐릭터 80 + 코스튬 80 + 악세서리 80, 남자·여자 포함 524,880 조합) 위에, **v3에서 다음 방향으로 전환 예정**:
  - **남자·여자 제외**, **`강도 6` 오일파스텔(색연필 그레인)** 일체형 동물 아바타.
  - **`→` 방향 달리기 투명 애니메이션 WebP** — 한 종 = 4프레임, 240×240 RGBA.
  - 샘플 완성: **노란 우비 곰돌이 4프레임** — 42,706 B(41.7 KB/종). 30종이면 약 **1.22 MB**.
  - 시안 25종(동물 5종 × 5가지 모자·코스튬) 완료.
- **아직 코드 미반영.** Jwon님 확정 후 피클이 WebP 에셋을 `assets/avatars/v3/`에 올리고, 그때 v3 작업에서 연동합니다.
- **v2.5.0에서는 아바타 파일(`avatars.js` · `assets/avatars/`)을 수정하지 마세요** (2장 [7] 미리보기 창구만 예외).

---

## 4. 퀴즈 정리 메모 (코드 패치에서 절대 건드리지 말 것)

- **보호 파일 — 수정·삭제·포맷 변경 금지**:
  - `quizzes/*.json` (전부)
  - `quizzes/index.json` (현재 **24개**)
  - `assets/avatars/robot-default.webp`
- 참고(보호 대상은 아니지만 **이번 패치에서 건드리지 않음**):
  - `safety-winter-01-02-easy.json` · `safety-winter-03-04-easy.json` · `safety-winter-05-06-easy.json` 3세트는 `difficulty: "쉬움"`인데, 난이도 칩 목록 `DIFFICULTIES = ['기초','기본','보통','응용','심화']`(js/utils.js 78행) 밖이라 **칩이 비어 보임**(플레이·채점은 정상).
  - 필요하면 패치 메모 `## 다음 요청(피클 피드백)`에 제안만: 추후 (a) `DIFFICULTIES`에 `쉬움` 추가 또는 (b) 해당 3세트를 `기본`으로 매핑.

---

## 5. 패치 제출 규칙 (피클 0토큰 자동 배포 라인)

- Claude는 GitHub에 직접 푸시하지 말고, **`.patch` 파일 + 같은 이름의 `.md` 메모**를 Google Drive **`Projects/Quizkiz/patches/`**에 올립니다.
  - `.patch`: 현재 기준 커밋 **`70ddfb3`**에 바로 `git am` 되는 형식(`git format-patch` / `git diff`).
  - 같은 이름 `.md` 메모: 아래 세 제목을 그대로 —
    `## 완료 항목` / `## 미완료 항목` / `## 다음 요청(피클 피드백)`
- 피클의 **30분 주기 0토큰 감시**가 자동 검증(`git am` → QuickJS 구문 검사 → 보호 파일 무변경 확인 → 푸시) 후 `STATUS.md`를 갱신합니다.
- [1]~[7] 전체를 한 커밋으로 내도, 항목별 여러 커밋으로 내도 됩니다. 빠진 항목은 반드시 `.md`의 `## 미완료 항목`에 적어 주세요. 막힌 점·질문은 `## 다음 요청(피클 피드백)`에 적으면 피클이 답합니다.
